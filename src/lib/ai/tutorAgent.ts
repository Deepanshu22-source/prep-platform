import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import { BookmarkTag } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "./examResolver";
import { callGeminiText, GeminiTurnMessage } from "./geminiClient";
import { searchRelevantPyqs, PyqSource } from "./pyqSearch";
import { getStudentTelemetrySummary } from "./telemetrySummary";

export interface AgentTraceStep {
  step: number;
  tool: string;
  label: string;
  argsSummary: string;
  resultSummary: string;
  durationMs: number;
  selfCorrected?: boolean;
}

export type AgentWidgetPayload =
  | {
      type: "INLINE_QUIZ";
      title: string;
      examName: string;
      topic: string;
      questions: Array<{
        id: string;
        year: number;
        chapter: string;
        text: string;
        options: { label: string; text: string }[];
        correctAnswer: string;
        shortcutHint?: string | null;
      }>;
    }
  | {
      type: "VAULT_SAVED";
      questionId: string;
      chapter: string;
      tag: string;
      note?: string | null;
    };

export interface BoundedAgentResult {
  answer: string;
  userPrompt: string;
  sources: PyqSource[];
  contextSufficient: boolean;
  resolvedExamName: string;
  agentTrace: AgentTraceStep[];
  widgets: AgentWidgetPayload[];
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_pyq_archive",
    description:
      "Search the 262,559 official Previous Year Questions (PYQs) database by topic, concept, or question text to ground teaching, formulas, and shortcuts.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "English search topic, chapter name, or concept keywords.",
        },
        year: {
          type: Type.INTEGER,
          description:
            "Optional specific exam year (e.g. 2024) ONLY if explicitly requested.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "inspect_student_telemetry",
    description:
      "Read this student's real mock/practice attempts, accuracy %, rushed mistakes, overtime traps, and weak chapters from PostgreSQL so you can personalize teaching or target their #1 weak chapter in an inline quiz.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeLowSample: {
          type: Type.BOOLEAN,
          description: "Include chapters with fewer than 3 attempted questions.",
        },
      },
    },
  },
  {
    name: "launch_inline_pyq_quiz",
    description:
      "Generate an interactive playable MCQ PYQ mini-quiz widget directly inside the chat stream (2 to 4 official PYQs). Call whenever the student asks for a quiz, test, practice questions, or when mode is PRACTICE.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description:
            "Target chapter/topic for the quiz, or 'WEAKEST' to target the student's #1 weak/priority topic.",
        },
        questionCount: {
          type: Type.INTEGER,
          description: "Number of questions in the inline quiz (2 to 4, default 3).",
        },
      },
      required: ["topic"],
    },
  },
  {
    name: "save_to_revision_vault",
    description:
      "Bookmark an official PYQ into the student's Revision Hub (Saved tab) in PostgreSQL with a smart revision tag.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tag: {
          type: Type.STRING,
          description:
            "One of: CALCULATION_TRAP, FORMULA_TO_MEMORIZE, REVISE_BEFORE_EXAM, CONCEPT_DOUBT",
        },
        note: {
          type: Type.STRING,
          description: "Short takeaway note to attach to the saved question.",
        },
      },
      required: ["tag"],
    },
  },
];

import { getVernacularLanguageMeta, VERNACULAR_LANGUAGES } from "@/lib/vernacularLanguages";

function buildLanguageRule(language: string): string {
  const lower = language.trim().toLowerCase();
  const matched = VERNACULAR_LANGUAGES.find(
    (l) => l.code === lower || l.englishName.toLowerCase() === lower || l.nativeName === language.trim()
  );
  if (matched) {
    return `LANGUAGE RULE: ${matched.geminiPromptInstruction}`;
  }
  const fallback = getVernacularLanguageMeta(lower);
  return `LANGUAGE RULE: ${fallback.geminiPromptInstruction}`;
}

export interface InlineTutorQuestion {
  id: string;
  text: string;
  chapter?: string;
  subject?: string;
  exam?: string;
  year?: number;
  correctAnswer?: string;
  options?: { label: string; text: string }[];
}

export async function runBoundedTutorAgent(params: {
  rawMessage: string;
  mode: "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
  language: string;
  targetExam: string;
  actorUserId: string;
  dbUserId: string;
  questionId?: string;
  inlineQuestion?: InlineTutorQuestion;
  studentAnswer?: string;
  historyTurns: GeminiTurnMessage[];
}): Promise<BoundedAgentResult> {
  const overallStart = Date.now();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const phase = await resolveExamPhaseRecord(params.targetExam);
  const resolvedExamName = phase?.name || params.targetExam || "SSC CGL (Tier 1)";

  const agentTrace: AgentTraceStep[] = [];
  const widgets: AgentWidgetPayload[] = [];
  let collectedPyqs: PyqSource[] = [];
  let telemetrySummaryBlock = "";
  let quizSummaryBlock = "";
  let vaultSummaryBlock = "";

  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  // ── PATH A: Direct PYQ Doubt Shortcut (0 extra planner tokens!) ──
  if (params.inlineQuestion && params.inlineQuestion.text) {
    const iq = params.inlineQuestion;
    collectedPyqs = [
      {
        id: iq.id || "inline",
        type: "MCQ",
        exam: iq.exam || resolvedExamName,
        year: iq.year || new Date().getFullYear(),
        shift: null,
        subject: iq.subject || "General",
        chapterId: "inline",
        chapter: iq.chapter || "Practice Question",
        difficulty: "MEDIUM",
        text: iq.text,
        options: Array.isArray(iq.options) ? iq.options : [],
        correctAnswer: iq.correctAnswer || "",
        verifiedSolution: null,
      },
    ];
    agentTrace.push({
      step: 1,
      tool: "search_pyq_archive",
      label: "Loaded Active Practice Question Context",
      argsSummary: `inlineId=${iq.id || "practice"}`,
      resultSummary: `1 active question (${iq.chapter || "Practice"})`,
      durationMs: 0,
    });
  } else if (params.questionId) {
    const t0 = Date.now();
    const rag = await searchRelevantPyqs({
      questionId: params.questionId,
      targetExam: resolvedExamName,
      limit: 4,
    });
    collectedPyqs = rag.sources;
    agentTrace.push({
      step: 1,
      tool: "search_pyq_archive",
      label: "Loaded Exact Official PYQ & Siblings",
      argsSummary: `questionId=${params.questionId.slice(0, 8)}...`,
      resultSummary: `${rag.sources.length} verified PYQs (${
        rag.sources[0]?.chapter || "Topic"
      })`,
      durationMs: Date.now() - t0,
    });
  } else {
    // ── STAGE 1: Ultra-Fast Agent Planner & Parallel Function Caller (`gemini-3.5-flash-lite`) ──
    const ai = new GoogleGenAI({ apiKey });
    let plannedCalls: Array<{ name: string; args: Record<string, any> }> = [];

    try {
      const plannerPrompt = `Target Exam: ${resolvedExamName}
Selected Mode: ${params.mode}
Student Message: "${params.rawMessage}"

Decide which tool(s) to call right now (you may call 1 to 3 tools in parallel in this single turn):
- Call "inspect_student_telemetry" if the student asks about their weak areas, mistakes, or wants a personalized topic/quiz recommendation.
- Call "launch_inline_pyq_quiz" if the student asks for a quiz, test, mini-drill, practice questions, OR if Selected Mode is PRACTICE (unless the student is simply replying A/B/C/D to a previous question).
- Call "save_to_revision_vault" if the student asks to bookmark or save a question to their Revision Hub.
- Call "search_pyq_archive" whenever teaching a concept, formula, shortcut, or solving a doubt.`;

      const planRes = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [{ role: "user", parts: [{ text: plannerPrompt }] }],
        config: {
          tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
          temperature: 0.1,
          maxOutputTokens: 350,
        },
      });

      const u = (planRes as any).usageMetadata || {};
      totalInputTokens += Number(u.promptTokenCount || 0);
      totalOutputTokens += Number(u.candidatesTokenCount || 0);

      if (Array.isArray(planRes.functionCalls) && planRes.functionCalls.length > 0) {
        plannedCalls = planRes.functionCalls.slice(0, 3).map((fc) => ({
          name: fc.name || "search_pyq_archive",
          args: (fc.args as Record<string, any>) || {},
        }));
      }
    } catch (err) {
      console.warn("[TutorAgent] Planner fallback to default PYQ search:", err);
    }

    if (plannedCalls.length === 0) {
      if (
        params.mode === "PRACTICE" &&
        !/^[A-Da-d][\s\.\)]*$/.test(params.rawMessage.trim())
      ) {
        plannedCalls.push({
          name: "launch_inline_pyq_quiz",
          args: { topic: params.rawMessage, questionCount: 3 },
        });
      } else {
        plannedCalls.push({
          name: "search_pyq_archive",
          args: { query: params.rawMessage },
        });
      }
    }

    // Order execution so `inspect_student_telemetry` runs FIRST — allowing downstream
    // `launch_inline_pyq_quiz` to auto-target the student's #1 weak chapter!
    plannedCalls.sort((a, b) =>
      a.name === "inspect_student_telemetry"
        ? -1
        : b.name === "inspect_student_telemetry"
        ? 1
        : 0
    );

    let discoveredPriorityChapter: string | null = null;

    // ── STAGE 2: Bounded Tool Execution + Self-Correction ──
    for (const call of plannedCalls) {
      const stepNum = agentTrace.length + 1;
      const tStart = Date.now();

      if (call.name === "inspect_student_telemetry") {
        const diag = await getStudentTelemetrySummary({
          userId: params.actorUserId,
          examPhaseId: phase?.id,
          examName: resolvedExamName,
          takeAttempts: 30,
        });
        discoveredPriorityChapter = diag.priorityFocusChapter;

        agentTrace.push({
          step: stepNum,
          tool: "inspect_student_telemetry",
          label: "Inspected Student Telemetry Context",
          argsSummary: `exam="${resolvedExamName}"`,
          resultSummary:
            diag.attemptsCount > 0
              ? `${diag.attemptsCount} attempts • ${diag.overallAccuracyPct}% acc • ${diag.overtimeMistakes} overtime / ${diag.rushedMistakes} rushed errors`
              : `0 attempts yet — using high-weightage syllabus baseline`,
          durationMs: Date.now() - tStart,
        });

        telemetrySummaryBlock = `LIVE STUDENT TELEMETRY CONTEXT (FROM POSTGRESQL):
- Attempts: ${diag.attemptsCount}, Answered: ${diag.totalAnswered}, Accuracy: ${diag.overallAccuracyPct}%
- Behavioral Errors: ${diag.rushedMistakes} rushed (<=10s), ${diag.overtimeMistakes} overtime wrong
- Verified Weak Chapters (>=3 Qs, <60% acc): ${
          diag.weakTopics
            .map((w) => `${w.chapterName} (${w.accuracyPct}%, ${w.attempted} Qs)`)
            .join(", ") || "None yet"
        }
- Low-Sample Chapters (<3 Qs): ${
          diag.lowSampleTopics
            .map((l) => `${l.chapterName} (${l.attempted} Qs)`)
            .join(", ") || "None"
        }`;
      } else if (call.name === "launch_inline_pyq_quiz") {
        const rawTopic = String(call.args.topic || "").trim();
        const resolvedTopic =
          !rawTopic || rawTopic.toUpperCase() === "WEAKEST"
            ? discoveredPriorityChapter || "Profit, Loss & Discount"
            : rawTopic;
        const qCount = Math.min(Math.max(Number(call.args.questionCount) || 3, 2), 4);

        let quizSearch = await searchRelevantPyqs({
          query: resolvedTopic,
          targetExam: resolvedExamName,
          limit: qCount + 3,
        });

        let didSelfCorrect = false;
        if (quizSearch.sources.filter((s) => s.options.length >= 2).length === 0) {
          didSelfCorrect = true;
          quizSearch = await searchRelevantPyqs({
            query: "high weightage important concepts",
            targetExam: resolvedExamName,
            limit: qCount + 3,
          });
        }

        const mcqPyqs = quizSearch.sources
          .filter((s) => s.options.length >= 2 && s.correctAnswer)
          .slice(0, qCount);

        if (mcqPyqs.length > 0) {
          for (const p of mcqPyqs) {
            if (!collectedPyqs.some((x) => x.id === p.id)) collectedPyqs.push(p);
          }

          const topicLabel = mcqPyqs[0].chapter || resolvedTopic;
          agentTrace.push({
            step: stepNum,
            tool: "launch_inline_pyq_quiz",
            label: didSelfCorrect
              ? "Self-Corrected & Built Live PYQ Quiz"
              : "Built Interactive PYQ Quiz Widget",
            argsSummary: `topic="${resolvedTopic}", count=${mcqPyqs.length}`,
            resultSummary: `${mcqPyqs.length} verified MCQ PYQs ready in chat (${topicLabel})`,
            durationMs: Date.now() - tStart,
            selfCorrected: didSelfCorrect,
          });

          widgets.push({
            type: "INLINE_QUIZ",
            title: `${topicLabel} — ${mcqPyqs.length}-Q Official PYQ Drill`,
            examName: resolvedExamName,
            topic: topicLabel,
            questions: mcqPyqs.map((q) => ({
              id: q.id,
              year: q.year,
              chapter: q.chapter,
              text: q.text,
              options: q.options,
              correctAnswer: q.correctAnswer,
              shortcutHint: q.verifiedSolution
                ? q.verifiedSolution.slice(0, 220)
                : null,
            })),
          });

          quizSummaryBlock = `INTERACTIVE QUIZ WIDGET RENDERED IN CHAT:
- ${mcqPyqs.length} real official MCQ PYQs on "${topicLabel}" are now displayed as an interactive card directly below your message. Do NOT repeat all 4 option lists in markdown text or spoil their answers—invite the student to tap their answers directly on the interactive quiz card!`;
        }
      } else if (call.name === "save_to_revision_vault") {
        const validTags: BookmarkTag[] = [
          "CALCULATION_TRAP",
          "FORMULA_TO_MEMORIZE",
          "REVISE_BEFORE_EXAM",
          "CONCEPT_DOUBT",
          "GENERAL",
        ];
        const chosenTag = validTags.includes(call.args.tag as BookmarkTag)
          ? (call.args.tag as BookmarkTag)
          : "CONCEPT_DOUBT";

        let targetQId = params.questionId || collectedPyqs[0]?.id;
        let targetChapter = collectedPyqs[0]?.chapter || "Official PYQ";

        if (!targetQId) {
          const fallbackRag = await searchRelevantPyqs({
            query: params.rawMessage,
            targetExam: resolvedExamName,
            limit: 1,
          });
          if (fallbackRag.sources[0]) {
            targetQId = fallbackRag.sources[0].id;
            targetChapter = fallbackRag.sources[0].chapter;
            collectedPyqs.push(fallbackRag.sources[0]);
          }
        }

        if (targetQId) {
          await prisma.bookmark.upsert({
            where: {
              userId_questionId: {
                userId: params.dbUserId,
                questionId: targetQId,
              },
            },
            update: {
              tag: chosenTag,
              notes: call.args.note ? String(call.args.note) : undefined,
            },
            create: {
              userId: params.dbUserId,
              questionId: targetQId,
              tag: chosenTag,
              notes: call.args.note ? String(call.args.note) : null,
            },
          });

          agentTrace.push({
            step: stepNum,
            tool: "save_to_revision_vault",
            label: "Saved PYQ to Revision Hub",
            argsSummary: `tag=${chosenTag}`,
            resultSummary: `Bookmarked ${targetChapter} PYQ to /revision?tab=saved`,
            durationMs: Date.now() - tStart,
          });

          widgets.push({
            type: "VAULT_SAVED",
            questionId: targetQId,
            chapter: targetChapter,
            tag: chosenTag,
            note: call.args.note ? String(call.args.note) : null,
          });

          vaultSummaryBlock = `EXECUTED DATABASE ACTION — SAVED TO REVISION HUB:
- Bookmarked ${targetChapter} PYQ under tag "${chosenTag}".`;
        }
      } else if (call.name === "search_pyq_archive") {
        const searchQ =
          String(call.args.query || "").trim() ||
          discoveredPriorityChapter ||
          params.rawMessage;
        const yearArg = call.args.year ? Number(call.args.year) : undefined;

        let rag = await searchRelevantPyqs({
          query: yearArg ? `${searchQ} ${yearArg}` : searchQ,
          targetExam: resolvedExamName,
          questionId: params.questionId,
          limit: 5,
        });

        let selfCorrected = false;
        if (rag.sources.length === 0) {
          selfCorrected = true;
          const broaderQuery =
            discoveredPriorityChapter ||
            searchQ.replace(/\b20\d{2}\b/g, "").trim() ||
            "important concepts";
          rag = await searchRelevantPyqs({
            query: broaderQuery,
            targetExam: resolvedExamName,
            limit: 5,
          });
        }

        for (const s of rag.sources) {
          if (!collectedPyqs.some((x) => x.id === s.id)) {
            collectedPyqs.push(s);
          }
        }

        agentTrace.push({
          step: stepNum,
          tool: "search_pyq_archive",
          label: selfCorrected
            ? "Self-Corrected PYQ Archive Search"
            : "Searched Official PYQ Archive",
          argsSummary: `query="${searchQ.slice(0, 42)}"${
            yearArg ? `, year=${yearArg}` : ""
          }`,
          resultSummary:
            rag.sources.length > 0
              ? `${rag.sources.length} verified PYQs (${rag.matchedChapters
                  .slice(0, 2)
                  .join(", ")})`
              : "0 exact matches — using standard syllabus concepts",
          durationMs: Date.now() - tStart,
          selfCorrected,
        });
      }
    }
  }

  collectedPyqs = collectedPyqs.slice(0, 5);

  const effectiveUserPrompt =
    params.rawMessage ||
    (collectedPyqs[0]
      ? `Explain this ${collectedPyqs[0].exam} (${collectedPyqs[0].year}) question from ${
          collectedPyqs[0].chapter
        }${
          params.studentAnswer ? ` — my answer was "${params.studentAnswer}"` : ""
        }:\n\n${collectedPyqs[0].text.slice(0, 300)}`
      : "Explain this question step by step.");

  // ── STAGE 3: Grounded Master Educator Synthesis (`gemini-3.8-flash`) ──
  const pyqBlock =
    collectedPyqs.length > 0
      ? `RETRIEVED OFFICIAL PYQs (${collectedPyqs.length} Verified Questions):\n` +
        collectedPyqs
          .map((s, idx) => {
            const opts =
              s.options.length > 0
                ? s.options.map((o) => `  (${o.label}) ${o.text}`).join("\n")
                : "  [Numerical / Subjective]";
            return `[PYQ #${idx + 1}] ${s.exam} (${s.year}) • ${s.chapter}\nQuestion: ${
              s.text
            }\nOptions:\n${opts}\nOfficial Verified Key: ${s.correctAnswer}${
              s.verifiedSolution ? `\nVerified Notes: ${s.verifiedSolution}` : ""
            }`;
          })
          .join("\n\n---\n\n")
      : `RETRIEVED OFFICIAL PYQs: None matched directly. Teach using verified standard fundamentals without inventing fake shift years.`;

  const modeGuidance =
    params.mode === "EXPLAIN_PYQ" || params.questionId
      ? `State the Official Correct Answer first, ${
          params.studentAnswer
            ? `diagnose why the student's choice "${params.studentAnswer}" trapped them (or confirm if right), `
            : ""
        }answer the student's exact doubt directly, show a ⚡ 30-Second Topper Shortcut, and give a clean step-by-step LaTeX derivation.`
      : quizSummaryBlock
      ? `Briefly summarize what the quiz tests (and any telemetry insight if inspected) in 2-4 encouraging lines, and invite the student to solve the interactive PYQ quiz card rendered right below! NEVER reveal the quiz answers upfront.`
      : `Teach clearly: (1) Simple Intuition, (2) Key Formula in $$...$$, (3) 1 Solved Official PYQ Walkthrough with shortcut (unless an interactive quiz widget was already rendered), and (4) 1 quick follow-up check.`;

  const systemInstruction = `You are PrepPlatform Agentic AI Tutor — a dedicated PYQ-grounded doubt solver and concept coach for Indian competitive & board exams (${resolvedExamName}).
${buildLanguageRule(params.language)}
${modeGuidance}

FORMATTING & GROUNDING RULES:
- Never contradict any Official Verified Key or deterministic telemetry figure provided below.
- Put multi-step algebraic equations inside $$...$$ on separate lines so derivations read like a clean textbook.
- Keep your markdown response concise, structured, and scannable.`;

  const synthesisPrompt = `${[
    telemetrySummaryBlock,
    vaultSummaryBlock,
    quizSummaryBlock,
    pyqBlock,
  ]
    .filter(Boolean)
    .join("\n\n")}

STUDENT TARGET EXAM: ${resolvedExamName}
STUDENT MESSAGE:
${effectiveUserPrompt}`;

  const synthesis = await callGeminiText({
    tier: "standard",
    systemInstruction,
    prompt: synthesisPrompt,
    history: params.historyTurns,
    temperature: 0.25,
    maxOutputTokens: 3600,
  });

  totalInputTokens += synthesis.inputTokens;
  totalOutputTokens += synthesis.outputTokens;

  return {
    answer: synthesis.text,
    userPrompt: effectiveUserPrompt,
    sources: collectedPyqs,
    contextSufficient: collectedPyqs.length > 0 || widgets.length > 0,
    resolvedExamName,
    agentTrace,
    widgets,
    modelUsed: synthesis.modelUsed,
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    latencyMs: Date.now() - overallStart,
  };
}
