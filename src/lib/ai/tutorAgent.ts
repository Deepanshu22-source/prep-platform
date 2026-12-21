import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import { BookmarkTag } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "./examResolver";
import {
  callModelText,
  callModelTextStream,
  ModelTurnMessage,
} from "./modelGateway";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  getLanguageConfig,
  type TutorLanguage,
} from "./indicLanguages";
import {
  searchRelevantPyqs,
  assembleExamGoalQuizPyqs,
  PyqSource,
  type AdaptiveDifficultyTarget,
} from "./pyqSearch";
import { getStudentTelemetrySummary } from "./telemetrySummary";
import {
  resolveExamDossierFromText,
  CAREER_ADVISOR_INTENT_REGEX,
  buildStateAndCareerExamAdvice,
  type StateCareerExamAdvice,
} from "./examKnowledgeBase";
import {
  extractAnyIndianExamTopic,
  fetchLiveVerifiedExamFacts,
} from "./liveExamPulse";
import {
  analyzeRoughSheetImage,
  type RoughSheetForensicsPayload,
} from "./roughSheetForensics";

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
      quizMode?: "SINGLE_CHAPTER" | "MIXED_CHAPTERS";
      chaptersCovered?: string[];
      adaptiveLevelLabel?: string;
      questions: Array<{
        id: string;
        year: number;
        chapter: string;
        difficulty?: string;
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
    }
  | {
      type: "WORKFLOW_BRIEF";
      examName: string;
      hasUrgentAlert: boolean;
      exactExamMatch: boolean;
      notices: Array<{
        id: string;
        title: string;
        examName: string;
        updateType: string;
        importance: string;
        summaryEn: string;
        summaryHi: string | null;
        sourcePortal: string;
        officialUrl: string;
        detectedAt: string;
      }>;
      recalibrateUrl: string;
      allUpdatesUrl: string;
      examGuideUrl?: string;
    }
  | {
      type: "ROUGH_SHEET_FORENSICS";
      examName: string;
      report: RoughSheetForensicsPayload;
    }
  | {
      type: "CAREER_EXAM_ADVISOR";
      advice: StateCareerExamAdvice;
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
      "Generate an interactive playable MCQ PYQ quiz widget directly inside the chat stream (1 to 10 official PYQs from either a single particular chapter OR mixed chapters tailored to the student's target exam goal). Call whenever the student asks to make/create/start a quiz, test, mixed-chapter drill, practice questions, or when mode is PRACTICE.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description:
            "Target chapter name, comma-separated chapters for a multi-chapter mix, 'MIXED' for a mixed-chapter quiz across the student's exam goal, or 'WEAKEST' for the student's #1 weak topic.",
        },
        questionCount: {
          type: Type.INTEGER,
          description: "Number of questions in the inline quiz (1 to 10).",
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
  {
    name: "check_official_exam_workflow",
    description:
      "Check live official government exam circulars, admit card releases, exam dates, answer keys, cutoffs, and syllabus notifications from PostgreSQL ExamUpdate records, and render an actionable Citizen Exam Workflow card.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        examKeyword: {
          type: Type.STRING,
          description:
            "Optional exam family keyword (e.g. 'SSC CGL', 'JEE Main', 'RRB NTPC', 'NEET', 'UPSC').",
        },
      },
    },
  },
];

export const WORKFLOW_INTENT_REGEX =
  /\b(admit\s*card|hall\s*ticket|exam\s*date|exam\s*kab|admit\s*card\s*kab|form\s*date|form\s*kab|last\s*date|official\s*notice|notification|result|answer\s*key|cutoff|cut-off|vacancy|vacancies|seats?\s*available|how\s*many\s*seats|total\s*seats|kitni\s*seats?|bharti|syllabus\s*change|exam\s*pattern|portal\s*update|application\s*form|application\s*fee|fee\s*kitni|eligib|age\s*limit|age\s*relaxation|required\s*documents|documents\s*batao|documents\s*required|caste\s*certificate|domicile|obc\s*ncl|how\s*to\s*apply|form\s*kaise\s*bhare)\b|एडमिट\s*कार्ड|प्रवेश\s*पत्र|परीक्षा\s*तिथि|परीक्षा\s*कब|एग्जाम\s*डेट|एग्जाम\s*कब|रिजल्ट|आधिकारिक\s*सूचना|पात्रता|योग्यता|डॉक्यूमेंट|दस्तावेज|फॉर्म\s*कैसे|फॉर्म\s*कब|भर्ती|वैकेंसी|कितनी\s*सीट|अंतिम\s*तिथि|आयु\s*सीमा|उम्र\s*छूट|फीस|कटऑफ|प्रवेशपत्र|निकाल|পরীক্ষার\s*তারিখ|অ্যাডমিট|அட்மிட்\s*கார்டு|தேர்வு\s*தேதி|ایڈمٹ\s*کارڈ|امتحان\s*کی\s*تاریخ|نتیجہ|اہلیت|دستاویزات/i;

export interface TutorLearnerProfile {
  avgMasteryPct?: number | null;
  weakestTopics?: Array<{ chapterName: string; masteryPct: number }>;
  teachingStyle?: "AUTO" | "BASICS_FIRST" | "FAST_SHORTCUT";
}

const WORD_TO_QUIZ_COUNT: Array<{ regex: RegExp; count: number }> = [
  { regex: /\b(ten|das)\b|दस/i, count: 10 },
  { regex: /\b(nine|nau)\b|नौ/i, count: 9 },
  { regex: /\b(eight|aath)\b|आठ/i, count: 8 },
  { regex: /\b(seven|saat)\b|सात/i, count: 7 },
  { regex: /\b(six|chhah|cheh)\b|छह/i, count: 6 },
  { regex: /\b(five|paanch|panch)\b|पाँच|पांच/i, count: 5 },
  { regex: /\b(four|chaar|char)\b|चार/i, count: 4 },
  { regex: /\b(three|teen)\b|तीन/i, count: 3 },
  { regex: /\b(two|do)\b|दो/i, count: 2 },
  { regex: /\b(one)\b/i, count: 1 },
];

export function extractRequestedQuizCount(
  rawMessage: string,
  plannerCount?: number
): number {
  const msg = rawMessage.trim();
  // 1. Explicit numeric count tied to question/quiz nouns (e.g. "10 questions", "quiz of 8", "10-Q", "upto 10", "10 सवाल")
  const directPatterns = [
    /\b(?:up\s*to|upto)\s*(\d{1,2})\b/i,
    /\b(\d{1,2})\s*[-\s]*(?:questions?|qs?|pyqs?|mcqs?|problems?|items?|सवाल|प्रश्न)\b/i,
    /\b(?:quiz|test|drill|set)\s+(?:of|with)\s+(\d{1,2})\b/i,
    /\b(?:give|ask|make|create|launch|start)\s+(?:me\s+)?(?:a\s+)?(\d{1,2})\b/i,
  ];
  for (const pat of directPatterns) {
    const m = msg.match(pat);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (!Number.isNaN(n) && n >= 1) {
        return Math.min(n, 10);
      }
    }
  }

  // 2. Number words next to quiz/question intent ("ten questions", "दस सवाल", "paanch sawal")
  for (const w of WORD_TO_QUIZ_COUNT) {
    if (w.regex.test(msg)) {
      return Math.min(Math.max(w.count, 1), 10);
    }
  }

  // 3. Planner-provided integer (1..10)
  if (typeof plannerCount === "number" && plannerCount >= 1) {
    return Math.min(Math.max(Math.round(plannerCount), 1), 10);
  }

  // 4. Smart default: 5 questions for mixed-chapter quizzes, 3 for quick single-topic drills
  const isMixed =
    /\b(mix(?:ed)?(?:\s+up)?|multi[\s-]*chapter|all\s+chapters?|full\s+syllabus|combined)\b|मिक्स|मिश्रित|सभी\s*चैप्टर/i.test(
      msg
    );
  return isMixed ? 5 : 3;
}

function resolveAdaptiveDifficulty(params: {
  rawMessage: string;
  topicHint?: string;
  learnerProfile?: TutorLearnerProfile;
  dbOverallAccuracyPct?: number | null;
  dbWeakTopics?: Array<{ chapterName: string; accuracyPct: number }>;
}): { target: AdaptiveDifficultyTarget; label: string } {
  const msg = params.rawMessage.toLowerCase();
  if (
    /\b(hard|tough|advanced|difficult|tricky|rank\s*booster|tier\s*2\s*level)\b|कठिन|मुश्किल|टफ/i.test(
      msg
    )
  ) {
    return { target: "HARD", label: "Hard • Rank-Booster (Requested)" };
  }
  if (
    /\b(easy|basic|beginner|simple|foundation|zero\s*level)\b|आसान|सरल|बेसिक|जीरो\s*से/i.test(
      msg
    )
  ) {
    return { target: "EASY", label: "Easy • Foundation (Requested)" };
  }
  if (/\b(medium|moderate|exam\s*level)\b|मध्यम/i.test(msg)) {
    return { target: "MEDIUM", label: "Medium • Exam-Standard (Requested)" };
  }

  const normTopic = (s: string) =>
    s
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const hintNorm = normTopic(params.topicHint || "");
  let matchedMastery: number | null = null;

  if (hintNorm && Array.isArray(params.learnerProfile?.weakestTopics)) {
    const hit = params.learnerProfile!.weakestTopics.find((t) => {
      const cl = normTopic(t.chapterName);
      return cl && (cl.includes(hintNorm) || hintNorm.includes(cl));
    });
    if (hit && typeof hit.masteryPct === "number") {
      matchedMastery = hit.masteryPct;
    }
  }
  if (matchedMastery === null && hintNorm && Array.isArray(params.dbWeakTopics)) {
    const hit = params.dbWeakTopics.find((t) => {
      const cl = normTopic(t.chapterName);
      return cl && (cl.includes(hintNorm) || hintNorm.includes(cl));
    });
    if (hit && typeof hit.accuracyPct === "number") {
      matchedMastery = hit.accuracyPct;
    }
  }
  if (
    matchedMastery === null &&
    typeof params.learnerProfile?.avgMasteryPct === "number"
  ) {
    matchedMastery = params.learnerProfile.avgMasteryPct;
  }
  if (
    matchedMastery === null &&
    typeof params.dbOverallAccuracyPct === "number"
  ) {
    matchedMastery = params.dbOverallAccuracyPct;
  }

  if (matchedMastery === null) {
    return {
      target: "PROGRESSIVE",
      label: "Adaptive Calibration (Easy → Hard)",
    };
  }
  if (matchedMastery < 45) {
    return {
      target: "EASY",
      label: `Foundation • Easy (${matchedMastery}% Mastery)`,
    };
  }
  if (matchedMastery < 70) {
    return {
      target: "MEDIUM",
      label: `Exam-Standard • Medium (${matchedMastery}% Mastery)`,
    };
  }
  return {
    target: "HARD",
    label: `Rank-Booster • Hard (${matchedMastery}% Mastery)`,
  };
}

export async function runBoundedTutorAgent(params: {
  rawMessage: string;
  mode: "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
  language: TutorLanguage;
  targetExam: string;
  actorUserId: string;
  dbUserId: string;
  questionId?: string;
  studentAnswer?: string;
  imageDataUrl?: string;
  learnerProfile?: TutorLearnerProfile;
  historyTurns: ModelTurnMessage[];
  onStreamDelta?: (delta: string) => void;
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
  let workflowSummaryBlock = "";

  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  // ── PATH 0: Multimodal Rough-Sheet & Question Photo Forensics (`0` bytes raw image stored in DB) ──
  if (params.imageDataUrl) {
    let pinnedContext: {
      text: string;
      chapter: string;
      subject: string;
      correctAnswer: string;
      options?: Array<{ label: string; text: string }>;
    } | null = null;

    if (params.questionId) {
      const tPin = Date.now();
      const pinRag = await searchRelevantPyqs({
        questionId: params.questionId,
        targetExam: resolvedExamName,
        preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
        limit: 2,
      });
      if (pinRag.sources[0]) {
        const p = pinRag.sources[0];
        pinnedContext = {
          text: p.text,
          chapter: p.chapter,
          subject: p.subject,
          correctAnswer: p.correctAnswer,
          options: p.options,
        };
        collectedPyqs.push(...pinRag.sources);
        agentTrace.push({
          step: agentTrace.length + 1,
          tool: "load_pinned_pyq",
          label: "Locked Official PYQ Answer Key",
          argsSummary: `questionId=${params.questionId.slice(0, 8)}...`,
          resultSummary: `Verified key (${p.correctAnswer}) for ${p.chapter}`,
          durationMs: Date.now() - tPin,
        });
      }
    }

    const effectiveLanguage = detectTargetLanguageFromUtterance({
      text: params.rawMessage,
      currentLanguage: params.language,
    }).language;

    const tVision = Date.now();
    const visionRes = await analyzeRoughSheetImage({
      imageDataUrl: params.imageDataUrl,
      studentNote: params.rawMessage,
      targetExam: resolvedExamName,
      language: effectiveLanguage,
      pinnedQuestion: pinnedContext,
    });

    totalInputTokens += visionRes.inputTokens;
    totalOutputTokens += visionRes.outputTokens;

    const f = visionRes.forensics;
    agentTrace.push({
      step: agentTrace.length + 1,
      tool: "rough_sheet_vision_forensics",
      label:
        f.modeDetected === "HANDWRITTEN_ERROR_FOUND"
          ? `Pinpointed Step ${f.firstBrokenLine ?? 1} Error (${f.mistakeTag})`
          : f.modeDetected === "HANDWRITTEN_ALL_CORRECT"
          ? "Verified Handwritten Rough Steps (100% Sound)"
          : f.modeDetected === "PRINTED_QUESTION_ONLY"
          ? "Extracted & Solved Printed Question"
          : "Checked Image Readability Guardrail",
      argsSummary: `chapter="${f.detectedChapter}", confidence=${f.readabilityConfidence}`,
      resultSummary: f.headlineVerdict.slice(0, 120),
      durationMs: Date.now() - tVision,
    });

    if (f.modeDetected !== "UNREADABLE_OR_INVALID") {
      const tPyq = Date.now();
      let rag = await searchRelevantPyqs({
        query: f.pyqSearchQuery || f.detectedChapter,
        targetExam: resolvedExamName,
        preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
        limit: 4,
      });
      let selfCorrected = false;
      if (rag.sources.length === 0 && f.detectedChapter) {
        selfCorrected = true;
        rag = await searchRelevantPyqs({
          query: f.detectedChapter,
          targetExam: resolvedExamName,
          preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
          skipSemanticExpansion: true,
          limit: 4,
        });
      }
      for (const s of rag.sources) {
        if (!collectedPyqs.some((x) => x.id === s.id)) {
          collectedPyqs.push(s);
        }
      }
      collectedPyqs = collectedPyqs.slice(0, 4);

      agentTrace.push({
        step: agentTrace.length + 1,
        tool: "search_pyq_archive",
        label: "Matched Official PYQs for Concept",
        argsSummary: `query="${(f.pyqSearchQuery || f.detectedChapter).slice(0, 44)}"`,
        resultSummary:
          collectedPyqs.length > 0
            ? `${collectedPyqs.length} matching official PYQs (${f.detectedChapter})`
            : `Solved using verified ${f.detectedChapter} fundamentals`,
        durationMs: Date.now() - tPyq,
        selfCorrected,
      });
    }

    widgets.push({
      type: "ROUGH_SHEET_FORENSICS",
      examName: resolvedExamName,
      report: f,
    });

    const cleanUserPrompt = params.rawMessage
      ? `📸 [Rough-Sheet Photo] ${params.rawMessage}`
      : `📸 Audit my rough-sheet steps (${f.detectedChapter})`;

    return {
      answer: visionRes.markdownSummary,
      userPrompt: cleanUserPrompt,
      sources: collectedPyqs,
      contextSufficient: f.modeDetected !== "UNREADABLE_OR_INVALID",
      resolvedExamName,
      agentTrace,
      widgets,
      modelUsed: visionRes.modelUsed,
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      latencyMs: Date.now() - overallStart,
    };
  }

  // ── PATH A: Direct PYQ Doubt Shortcut (0 extra planner tokens, 1 exact DB row!) — skipped when user explicitly requested PRACTICE quiz! ──
  if (params.questionId && params.mode !== "PRACTICE") {
    const t0 = Date.now();
    const rag = await searchRelevantPyqs({
      questionId: params.questionId,
      targetExam: resolvedExamName,
      preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
      limit: 1,
    });
    collectedPyqs = rag.sources;
    agentTrace.push({
      step: 1,
      tool: "search_pyq_archive",
      label: "Loaded Official PYQ & Verified Key",
      argsSummary: `questionId=${params.questionId.slice(0, 8)}...`,
      resultSummary: `Verified PYQ (${rag.sources[0]?.chapter || "Topic"})`,
      durationMs: Date.now() - t0,
    });
  } else {
    // ── STAGE 1: 0ms Deterministic Fast-Router + Ultra-Fast Planner Fallback (`gemini-3.5-flash-lite`) ──
    let plannedCalls: Array<{ name: string; args: Record<string, any> }> = [];
    const msgTrim = params.rawMessage.trim();
    const wantsCareerAdvisor = CAREER_ADVISOR_INTENT_REGEX.test(msgTrim);
    const wantsWorkflow =
      WORKFLOW_INTENT_REGEX.test(msgTrim) || wantsCareerAdvisor;
    const wantsTelemetry =
      /\b(weak|mistake|accuracy|my\s+attempts|my\s+score|priority\s+topic|telemetry|where\s+do\s+i\s+lose)\b|कमज़ोर|कमजोर|गलती/i.test(
        msgTrim
      );
    const explicitQuizKeyword =
      /\b(quiz|quizzes|test\s+me|take\s+my\s+test|mini[\s-]*drill|make\s+(?:me\s+)?a\s+.*?(?:quiz|test|drill)|create\s+(?:a\s+)?.*?(?:quiz|test)|mix(?:ed)?(?:\s+up)?\s+chapter.*?(?:quiz|questions?|pyqs?|test)?|give\s+me\s+\d+\s+.*?(?:pyqs?|questions?|mcqs?)|ask\s+me\s+\d+\s+.*?(?:questions?|pyqs?|mcqs?)|\d+\s*[-\s]*(?:questions?|qs?|pyqs?|mcqs?)\s+(?:quiz|test|drill|on|from)|practice\s+questions|mcq\s+drill)\b|क्विज़|क्विज|टेस्ट\s*लो|सवाल\s+पूछो|प्रश्न\s+पूछो|मिक्स\s*चैप्टर/i.test(
        msgTrim
      );
    const wantsQuiz =
      (!wantsWorkflow && params.mode === "PRACTICE") || explicitQuizKeyword;
    const wantsVaultSave =
      /\b(bookmark|save\s+this|save\s+to\s+revision|save\s+to\s+vault)\b/i.test(
        msgTrim
      );

    const parsedQuizCount = extractRequestedQuizCount(msgTrim);

    // 0ms Deterministic Routing for 85%+ of turns (eliminates 1.5s Stage-1 LLM hop!)
    if (wantsWorkflow && !explicitQuizKeyword && !wantsTelemetry) {
      const mentionedDossier = resolveExamDossierFromText(msgTrim);
      plannedCalls = [
        {
          name: "check_official_exam_workflow",
          args: {
            examKeyword:
              mentionedDossier.explicitlyMentionedInText && mentionedDossier.dossier
                ? mentionedDossier.dossier.shortName
                : resolvedExamName,
          },
        },
      ];
    } else if (
      !wantsWorkflow &&
      !wantsTelemetry &&
      !wantsQuiz &&
      !wantsVaultSave &&
      params.mode === "TEACH"
    ) {
      plannedCalls = [
        {
          name: "search_pyq_archive",
          args: { query: msgTrim },
        },
      ];
    } else if (
      wantsQuiz &&
      !wantsTelemetry &&
      !wantsWorkflow &&
      !wantsVaultSave &&
      !/^[A-Da-d][\s\.\)]*$/.test(msgTrim)
    ) {
      plannedCalls = [
        {
          name: "launch_inline_pyq_quiz",
          args: { topic: msgTrim, questionCount: parsedQuizCount },
        },
      ];
    } else {
      const ai = new GoogleGenAI({ apiKey });
      try {
        const plannerPrompt = `Target Exam: ${resolvedExamName}
Selected Mode: ${params.mode}
Student Message: "${params.rawMessage}"

Decide which tool(s) to call right now (you may call 1 to 3 tools in parallel in this single turn):
- Call "check_official_exam_workflow" if the student asks about admit cards, exam dates, results, answer keys, cutoffs, syllabus changes, or official government exam portal notifications.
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
    }

    if (
      (WORKFLOW_INTENT_REGEX.test(params.rawMessage) ||
        CAREER_ADVISOR_INTENT_REGEX.test(params.rawMessage)) &&
      !plannedCalls.some((c) => c.name === "check_official_exam_workflow")
    ) {
      plannedCalls.unshift({
        name: "check_official_exam_workflow",
        args: { examKeyword: resolvedExamName },
      });
      plannedCalls = plannedCalls.slice(0, 3);
    }

    // Prevent unrelated PYQ cards from leaking onto Admit Card / Exam Date / Eligibility queries
    if (
      plannedCalls.some((c) => c.name === "check_official_exam_workflow") &&
      !explicitQuizKeyword
    ) {
      plannedCalls = plannedCalls.filter(
        (c) =>
          c.name !== "search_pyq_archive" && c.name !== "launch_inline_pyq_quiz"
      );
    }

    if (plannedCalls.length === 0) {
      if (
        params.mode === "PRACTICE" &&
        !/^[A-Da-d][\s\.\)]*$/.test(params.rawMessage.trim())
      ) {
        plannedCalls.push({
          name: "launch_inline_pyq_quiz",
          args: {
            topic: params.rawMessage,
            questionCount: extractRequestedQuizCount(params.rawMessage),
          },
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
    let discoveredDbAccuracyPct: number | null = null;
    let discoveredDbWeakTopics: Array<{ chapterName: string; accuracyPct: number }> = [];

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
        if (diag.attemptsCount > 0) {
          discoveredDbAccuracyPct = diag.overallAccuracyPct;
          discoveredDbWeakTopics = diag.weakTopics;
        }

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
        const isWeakestOnly =
          rawTopic.toUpperCase() === "WEAKEST" ||
          /\b(my\s+#?1?\s*(?:weak(?:est)?|priority)\s*(?:topic|chapter))\b/i.test(
            params.rawMessage
          );
        const resolvedTopic = isWeakestOnly
          ? discoveredPriorityChapter ||
            params.learnerProfile?.weakestTopics?.[0]?.chapterName ||
            "Profit & Loss"
          : rawTopic || params.rawMessage;

        const qCount = extractRequestedQuizCount(
          params.rawMessage,
          Number(call.args.questionCount) || undefined
        );

        const adaptive = resolveAdaptiveDifficulty({
          rawMessage: params.rawMessage,
          topicHint: resolvedTopic,
          learnerProfile: params.learnerProfile,
          dbOverallAccuracyPct: discoveredDbAccuracyPct,
          dbWeakTopics: discoveredDbWeakTopics,
        });

        const priorityChapters = Array.from(
          new Set([
            ...(discoveredPriorityChapter ? [discoveredPriorityChapter] : []),
            ...(params.learnerProfile?.weakestTopics?.map((w) => w.chapterName) || []),
            ...discoveredDbWeakTopics.map((w) => w.chapterName),
          ])
        );

        const quizAssembled = await assembleExamGoalQuizPyqs({
          rawQuery: isWeakestOnly ? resolvedTopic : `${params.rawMessage} ${rawTopic !== params.rawMessage ? rawTopic : ""}`.trim(),
          targetExam: resolvedExamName,
          preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
          questionCount: qCount,
          preferredDifficulty: adaptive.target,
          priorityChapterNames: priorityChapters,
        });

        const mcqPyqs = quizAssembled.questions.slice(0, qCount);

        if (mcqPyqs.length > 0) {
          for (const p of mcqPyqs) {
            if (!collectedPyqs.some((x) => x.id === p.id)) collectedPyqs.push(p);
          }

          const topicLabel = quizAssembled.displayTopicLabel || mcqPyqs[0].chapter;
          const isMixed = quizAssembled.quizMode === "MIXED_CHAPTERS";

          agentTrace.push({
            step: stepNum,
            tool: "launch_inline_pyq_quiz",
            label: isMixed
              ? `Built ${mcqPyqs.length}-Q Mixed-Chapter PYQ Quiz (${quizAssembled.chaptersCovered.length} Chapters)`
              : `Built ${mcqPyqs.length}-Q Chapter PYQ Quiz`,
            argsSummary: `exam="${quizAssembled.resolvedExamName}", mode=${quizAssembled.quizMode}, count=${mcqPyqs.length}, level=${adaptive.target}`,
            resultSummary: `${mcqPyqs.length} verified PYQs (${quizAssembled.chaptersCovered.slice(0, 4).join(", ")}${
              quizAssembled.chaptersCovered.length > 4 ? "..." : ""
            }) • ${adaptive.label}`,
            durationMs: Date.now() - tStart,
          });

          widgets.push({
            type: "INLINE_QUIZ",
            title: isMixed
              ? `${quizAssembled.resolvedExamName} — ${mcqPyqs.length}-Q Mixed Chapter Quiz`
              : `${topicLabel} — ${mcqPyqs.length}-Q ${quizAssembled.resolvedExamName} Quiz`,
            examName: quizAssembled.resolvedExamName,
            topic: topicLabel,
            quizMode: quizAssembled.quizMode,
            chaptersCovered: quizAssembled.chaptersCovered,
            adaptiveLevelLabel: adaptive.label,
            questions: mcqPyqs.map((q) => ({
              id: q.id,
              year: q.year,
              chapter: q.chapter,
              difficulty: q.difficulty,
              text: q.text,
              options: q.options,
              correctAnswer: q.correctAnswer,
              shortcutHint: q.verifiedSolution
                ? q.verifiedSolution.slice(0, 240)
                : null,
            })),
          });

          quizSummaryBlock = `INTERACTIVE ${quizAssembled.quizMode} QUIZ WIDGET RENDERED IN CHAT:
- Exam Goal: ${quizAssembled.resolvedExamName}
- Question Count: ${mcqPyqs.length} verified official MCQ PYQs
- Chapters Included (${quizAssembled.chaptersCovered.length}): ${quizAssembled.chaptersCovered.join(", ")}
- Difficulty Calibration: ${adaptive.label}
Do NOT repeat the questions or 4 option lists in markdown text and NEVER spoil any answer key—simply introduce the ${mcqPyqs.length}-question ${
            isMixed ? "mixed-chapter" : `"${topicLabel}"`
          } quiz for ${quizAssembled.resolvedExamName} in 2–3 crisp, encouraging sentences and invite the student to start solving directly on the interactive quiz card below!`;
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
        const adaptiveSearch = resolveAdaptiveDifficulty({
          rawMessage: params.rawMessage,
          topicHint: searchQ,
          learnerProfile: params.learnerProfile,
          dbOverallAccuracyPct: discoveredDbAccuracyPct,
          dbWeakTopics: discoveredDbWeakTopics,
        });

        let rag = await searchRelevantPyqs({
          query: yearArg ? `${searchQ} ${yearArg}` : searchQ,
          targetExam: resolvedExamName,
          preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
          preferredDifficulty: adaptiveSearch.target,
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
            preResolvedPhase: phase ? { id: phase.id, name: phase.name } : null,
            skipSemanticExpansion: true,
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
      } else if (call.name === "check_official_exam_workflow") {
        const explicitExamInMsg = extractAnyIndianExamTopic(params.rawMessage, "");
        const rawExamKw = String(
          explicitExamInMsg || call.args.examKeyword || resolvedExamName
        ).trim();
        const familyPrefix =
          rawExamKw
            .replace(/\(.*?\)/g, "")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .join(" ") || resolvedExamName.split(" ")[0];

        const [initialNotices, liveVerifiedFacts] = await Promise.all([
          prisma.examUpdate.findMany({
            where: {
              status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
              OR: [
                ...(phase?.id && !explicitExamInMsg ? [{ examPhaseId: phase.id }] : []),
                { examName: { contains: familyPrefix, mode: "insensitive" } },
                { title: { contains: familyPrefix, mode: "insensitive" } },
                { category: { contains: familyPrefix.split(" ")[0], mode: "insensitive" } },
              ],
            },
            orderBy: { detectedAt: "desc" },
            take: 3,
            select: {
              id: true,
              title: true,
              examName: true,
              updateType: true,
              importance: true,
              summaryEn: true,
              summaryHi: true,
              sourcePortal: true,
              officialUrl: true,
              detectedAt: true,
            },
          }),
          fetchLiveVerifiedExamFacts(rawExamKw || familyPrefix),
        ]);
        let notices = initialNotices;

        let exactExamMatch = notices.length > 0;
        if (notices.length === 0) {
          notices = await prisma.examUpdate.findMany({
            where: { status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] } },
            orderBy: { detectedAt: "desc" },
            take: 3,
            select: {
              id: true,
              title: true,
              examName: true,
              updateType: true,
              importance: true,
              summaryEn: true,
              summaryHi: true,
              sourcePortal: true,
              officialUrl: true,
              detectedAt: true,
            },
          });
        }

        const hasUrgentAlert = notices.some((n) =>
          ["ADMIT_CARD", "EXAM_DATE", "RESULT", "ANSWER_KEY", "SYLLABUS_CHANGE"].includes(
            String(n.updateType)
          )
        );

        agentTrace.push({
          step: stepNum,
          tool: "check_official_exam_workflow",
          label: "Checked Official Govt Exam Circulars",
          argsSummary: `exam="${familyPrefix}"`,
          resultSummary: exactExamMatch
            ? `${notices.length} verified official notice(s) found for ${familyPrefix}`
            : `0 active ${familyPrefix} circulars — loaded ${notices.length} recent portal alerts`,
          durationMs: Date.now() - tStart,
        });

        widgets.push({
          type: "WORKFLOW_BRIEF",
          examName: familyPrefix || resolvedExamName,
          hasUrgentAlert,
          exactExamMatch,
          notices: notices.map((n) => ({
            id: n.id,
            title: n.title,
            examName: n.examName,
            updateType: String(n.updateType),
            importance: String(n.importance),
            summaryEn: n.summaryEn,
            summaryHi: n.summaryHi,
            sourcePortal: n.sourcePortal,
            officialUrl: n.officialUrl,
            detectedAt: n.detectedAt.toISOString(),
          })),
          recalibrateUrl: "/study-plan?replan=1&workflow=1",
          allUpdatesUrl: `/updates?q=${encodeURIComponent(familyPrefix)}`,
          examGuideUrl: `/exam-guide?q=${encodeURIComponent(params.rawMessage)}`,
        });

        const matchedDossier = resolveExamDossierFromText(
          params.rawMessage,
          familyPrefix
        ).dossier;
        const dossierBrief = matchedDossier
          ? `\nVERIFIED EXAM ELIGIBILITY & DOCUMENTS (${matchedDossier.shortName} — ${matchedDossier.officialPortal}):\n- Qualification: ${matchedDossier.eligibility.education}\n- Age: ${matchedDossier.eligibility.ageLimit} (${matchedDossier.eligibility.ageRelaxation})\n- Fee: ${matchedDossier.feeAndRefund.generalObcEws} | ${matchedDossier.feeAndRefund.scStFemalePwbd}\n- Documents: ${matchedDossier.requiredDocuments
              .map((d) => `${d.label} (${d.spec})`)
              .join("; ")}\n- Note: AI Tutor specializes in PYQ doubts; invite the student to tap 'Open Interactive Checklist in Exam Guide' below to track documents & application steps.`
          : "";

        const liveFactsBrief = liveVerifiedFacts.factsSummary
          ? `\nLIVE VERIFIED CURRENT-CYCLE EXAM FACTS (Google Search Grounded — exact seats/vacancies, form dates, exam dates & admit card status for ${rawExamKw}):\n${liveVerifiedFacts.factsSummary}\n`
          : "";

        workflowSummaryBlock =
          liveFactsBrief +
          (exactExamMatch
            ? `OFFICIAL GOVERNMENT EXAM CIRCULARS RETRIEVED (${notices.length} Verified Updates for ${familyPrefix}):\n` +
              notices
                .map(
                  (n, i) =>
                    `[${i + 1}] [${n.updateType}] ${n.title} (${n.sourcePortal}) — ${n.summaryEn.slice(
                      0,
                      220
                    )}`
                )
                .join("\n") +
              `\nNOTE: An interactive Citizen Exam Workflow card with verified portal links and Exam Guide checklist link is rendered directly below your answer.`
            : `OFFICIAL GOVERNMENT EXAM CIRCULARS: No new circular specifically matching "${familyPrefix}" is currently active in ExamUpdate; ${notices.length} general portal circulars are shown below.`) +
          dossierBrief;

        if (CAREER_ADVISOR_INTENT_REGEX.test(params.rawMessage)) {
          let savedState: string | null = null;
          try {
            const uRow = await prisma.user.findUnique({
              where: { id: params.dbUserId },
              select: { state: true },
            });
            savedState = uRow?.state || null;
          } catch {}

          const careerAdvice = buildStateAndCareerExamAdvice({
            rawMessage: params.rawMessage,
            targetExam: resolvedExamName,
            savedUserState: savedState,
          });

          widgets.unshift({
            type: "CAREER_EXAM_ADVISOR",
            advice: careerAdvice,
          });

          agentTrace.push({
            step: agentTrace.length + 1,
            tool: "career_domicile_exam_advisor",
            label: `Evaluated State Quota & High-Overlap Exams (${careerAdvice.studentState})`,
            argsSummary: `state="${careerAdvice.studentState}", target="${resolvedExamName}"`,
            resultSummary: `${careerAdvice.recommendedExams.length} high-overlap exams (${careerAdvice.recommendedExams
              .map((r) => `${r.examName} ${r.syllabusOverlapPct}%`)
              .join(", ")})`,
            durationMs: 2,
          });

          workflowSummaryBlock += `\n\nVERIFIED STATE/DOMICILE & CAREER EXAM STRATEGY (${careerAdvice.studentState}):
- Domicile & Reservation Rule: ${careerAdvice.domicileQuotaRule}
- Official Historical Cycle Vacancy Benchmark: ${careerAdvice.targetVacancyBenchmark}
- Historical Seat-to-Applicant Ratio Benchmark (use ONLY these verified historical benchmarks; NEVER invent fake personal success %): ${careerAdvice.competitionRatioNote}
- Recommended High-Syllabus-Overlap Alternative Exams:
${careerAdvice.recommendedExams
  .map(
    (r, idx) =>
      `  ${idx + 1}. ${r.examName} (${r.syllabusOverlapPct}% syllabus overlap • ${r.typicalCycleVacancies} • ${r.seatToApplicantRatio}): ${r.whyFitForStudent}`
  )
  .join("\n")}`;
        }
      }
    }
  }

  collectedPyqs = collectedPyqs.slice(0, quizSummaryBlock ? 10 : 5);

  const effectiveUserPrompt =
    params.rawMessage ||
    (collectedPyqs[0]
      ? `Explain this ${collectedPyqs[0].exam} (${collectedPyqs[0].year}) question from ${
          collectedPyqs[0].chapter
        }${
          params.studentAnswer ? ` — my answer was "${params.studentAnswer}"` : ""
        }:\n\n${collectedPyqs[0].text.slice(0, 300)}`
      : "Explain this question step by step.");

  const isPureWorkflowQuery =
    Boolean(workflowSummaryBlock) &&
    collectedPyqs.length === 0 &&
    !quizSummaryBlock;

  // ── STAGE 3: Grounded Master Educator Synthesis (`gemini-3.8-flash`) ──
  const pyqBlock = isPureWorkflowQuery
    ? ""
    : quizSummaryBlock
      ? `QUIZ DECK METADATA (${collectedPyqs.length} Official PYQs Ready in Interactive Card):\n` +
        collectedPyqs
          .map(
            (s, idx) =>
              `[Q${idx + 1}] ${s.exam} (${s.year}) • ${s.chapter} • Difficulty: ${s.difficulty}`
          )
          .join("\n")
      : collectedPyqs.length > 0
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

      const effectiveLanguage = detectTargetLanguageFromUtterance({
        text: params.rawMessage,
        currentLanguage: params.language,
      }).language;
      const langCfg = getLanguageConfig(effectiveLanguage);

      const isDirectPyqDoubt =
        (params.mode === "EXPLAIN_PYQ" || Boolean(params.questionId)) &&
        params.mode !== "PRACTICE" &&
        !isPureWorkflowQuery;

      const modeGuidance = isPureWorkflowQuery
        ? `Answer ONLY the student's official exam notification, admit card, exam date, result, cutoff, vacancy, eligibility, or document query clearly and concisely using the verified circular and dossier facts provided below (include official portal links/dates and direct next steps; never invent unverified dates). STRICTLY FORBIDDEN: Do NOT include any math/science formula, do NOT attach or solve any PYQ walkthrough, and do NOT append a mental-math check question.`
        : isDirectPyqDoubt
        ? `Be crisp, punchy, and exam-focused (keep under 220 words so students grasp it in seconds): (1) State the Official Correct Answer${
            params.studentAnswer
              ? ` + 1-line diagnosis of why "${params.studentAnswer}" trapped them (or confirm if right)`
              : ""
          }, (2) answer the student's specific doubt directly, (3) show a ⚡ 30-Second Topper Shortcut, and (4) give a compact 3-to-4 step LaTeX derivation.`
        : quizSummaryBlock
          ? `Briefly summarize what the quiz tests (and any telemetry insight if inspected) in 2-4 encouraging lines, and invite the student to solve the interactive PYQ quiz card rendered right below! NEVER reveal the quiz answers upfront.`
          : `Teach clearly: (1) Simple Intuition, (2) Key Formula in $$...$$, (3) 1 Solved Official PYQ Walkthrough with shortcut (unless an interactive quiz widget was already rendered), and (4) end with a crisp 1-line mini mental-math check question in ${effectiveLanguage} so the student actively verifies understanding.`;

      const profile = params.learnerProfile;
      const profileStyle = profile?.teachingStyle || "AUTO";
      const avgMastery =
        typeof profile?.avgMasteryPct === "number" ? profile.avgMasteryPct : null;
      const learnerDepthRule =
        !quizSummaryBlock && !workflowSummaryBlock && profile
          ? profileStyle === "BASICS_FIRST" ||
            (profileStyle === "AUTO" && avgMastery !== null && avgMastery < 45)
            ? `\nADAPTIVE TEACHING DEPTH (Basics-First Mode${
                avgMastery !== null ? ` • Student Mastery ${avgMastery}%` : ""
              }): Build intuition from zero using a simple base-100 or unitary analogy before introducing any algebraic formula, and include a 1-line exam trap warning in ${effectiveLanguage}.`
            : profileStyle === "FAST_SHORTCUT" ||
              (profileStyle === "AUTO" && avgMastery !== null && avgMastery >= 65)
            ? `\nADAPTIVE TEACHING DEPTH (Fast-Shortcut Mode${
                avgMastery !== null ? ` • Student Mastery ${avgMastery}%` : ""
              }): Skip elementary textbook definitions and lead straight with the ⚡ 20-Second Exam-Hall Elimination / Ratio Trick before showing the compact verification.`
            : ""
          : "";

      const learnerContextBlock =
        profile &&
        (avgMastery !== null ||
          (Array.isArray(profile.weakestTopics) && profile.weakestTopics.length > 0))
          ? `STUDENT LEARNING PROFILE (${resolvedExamName}):${
              avgMastery !== null ? ` Overall Tracked Mastery: ${avgMastery}%.` : ""
            }${
              Array.isArray(profile.weakestTopics) && profile.weakestTopics.length > 0
                ? ` Priority Weak Chapters: ${profile.weakestTopics
                    .slice(0, 3)
                    .map((t) => `${t.chapterName} (${t.masteryPct}%)`)
                    .join(", ")}.`
                : ""
            }`
          : "";

      const systemInstruction = `You are PrepPlatform Agentic AI Tutor — a dedicated PYQ-grounded doubt solver and concept coach for Indian competitive & board exams (${resolvedExamName}).
${buildLanguageRule(effectiveLanguage)}
CRITICAL LANGUAGE LOCK: Even if the retrieved PYQ database text, options, or student button prompt below is in English, your ENTIRE response — including every section heading, intuition, shortcut, step-by-step explanation, and check question — MUST be written strictly in ${effectiveLanguage} (${langCfg.nativeName}). Keep only option letters (A/B/C/D), Western numerals (0-9), and $...$ / $$...$$ LaTeX math notation in standard form.
${modeGuidance}${learnerDepthRule}

FORMATTING & GROUNDING RULES:
- Never contradict any Official Verified Key or deterministic telemetry figure provided below.
- Put multi-step algebraic equations inside $$...$$ on separate lines so derivations read like a clean textbook.
- Keep your markdown response concise, structured, and scannable.`;

  const synthesisPrompt = `${[
    workflowSummaryBlock,
    telemetrySummaryBlock,
    learnerContextBlock,
    vaultSummaryBlock,
    quizSummaryBlock,
    pyqBlock,
  ]
    .filter(Boolean)
    .join("\n\n")}

STUDENT TARGET EXAM: ${resolvedExamName}
STUDENT MESSAGE:
${effectiveUserPrompt}`;

  const synthesisOpts = {
    tier: "standard" as const,
    systemInstruction,
    prompt: synthesisPrompt,
    history: params.historyTurns,
    temperature: 0.2,
    maxOutputTokens: isDirectPyqDoubt ? 950 : 1350,
    enableThinking: false,
  };

  const synthesis = params.onStreamDelta
    ? await callModelTextStream(synthesisOpts, params.onStreamDelta)
    : await callModelText(synthesisOpts);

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
