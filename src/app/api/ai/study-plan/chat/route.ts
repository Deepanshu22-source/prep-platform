import { NextResponse } from "next/server";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { callModelJson, type ModelTurnMessage } from "@/lib/ai/modelGateway";
import {
  mutateActiveStudyPlan,
  type ExamTimeline,
  type MentorPlanActionType,
  type MockPreference,
  type PrepStage,
  type ScoreBlocker,
} from "@/lib/ai/studyPlannerEngine";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 25;

export interface MentorDraftSlots {
  prepStage?: PrepStage | null;
  examTimeline?: ExamTimeline | null;
  weakSubjects?: string[] | null;
  strongSubjects?: string[] | null;
  primaryBlocker?: ScoreBlocker | null;
  dailyMinutes?: number | null;
  mockPreference?: MockPreference | null;
}

interface MentorTurnModelResponse {
  replyMarkdown: string;
  extractedSlots: {
    prepStage?: PrepStage | null;
    examTimeline?: ExamTimeline | null;
    weakSubjects?: string[] | null;
    strongSubjects?: string[] | null;
    primaryBlocker?: ScoreBlocker | null;
    dailyMinutes?: number | null;
    mockPreference?: MockPreference | null;
  };
  readyToGenerate: boolean;
  suggestions: string[];
}

interface MentorCoachTurnResponse {
  replyMarkdown: string;
  planAction: MentorPlanActionType;
  remedialChapterName?: string | null;
  suggestions: string[];
}

const VALID_STAGES = new Set<PrepStage>([
  "BEGINNER",
  "BUILDING",
  "INTERMEDIATE",
  "REVISION",
]);
const VALID_TIMELINES = new Set<ExamTimeline>([
  "UNDER_30_DAYS",
  "1_TO_3_MONTHS",
  "3_TO_6_MONTHS",
  "OVER_6_MONTHS",
]);
const VALID_BLOCKERS = new Set<ScoreBlocker>([
  "CONCEPTS",
  "SPEED",
  "ACCURACY_TRAPS",
  "RETENTION",
]);
const VALID_MOCKS = new Set<MockPreference>([
  "AUTO",
  "YES",
  "TWO_PER_WEEK",
  "NO",
]);
const VALID_PLAN_ACTIONS = new Set<MentorPlanActionType>([
  "NONE",
  "REBALANCE_BACKLOG",
  "CRUNCH_TODAY",
  "INJECT_REMEDIAL",
  "CONVERT_HARD_TO_LEARN",
]);

function mergeAndSanitizeSlots(
  prev: MentorDraftSlots,
  incoming: MentorTurnModelResponse["extractedSlots"] | undefined,
  examSubjects: string[]
): MentorDraftSlots {
  const merged: MentorDraftSlots = { ...prev };
  if (!incoming) return merged;

  if (incoming.prepStage && VALID_STAGES.has(incoming.prepStage)) {
    merged.prepStage = incoming.prepStage;
  }
  if (incoming.examTimeline && VALID_TIMELINES.has(incoming.examTimeline)) {
    merged.examTimeline = incoming.examTimeline;
  }
  if (incoming.primaryBlocker && VALID_BLOCKERS.has(incoming.primaryBlocker)) {
    merged.primaryBlocker = incoming.primaryBlocker;
  }
  if (incoming.mockPreference && VALID_MOCKS.has(incoming.mockPreference)) {
    merged.mockPreference = incoming.mockPreference;
  }
  if (
    typeof incoming.dailyMinutes === "number" &&
    Number.isFinite(incoming.dailyMinutes) &&
    incoming.dailyMinutes >= 30
  ) {
    merged.dailyMinutes = Math.min(
      Math.max(Math.round(incoming.dailyMinutes), 60),
      360
    );
  }

  const normalizeSubjectList = (
    rawList?: string[] | null
  ): string[] | undefined => {
    if (!Array.isArray(rawList)) return undefined;
    if (rawList.length === 0) return [];
    const matched: string[] = [];
    for (const item of rawList) {
      const lower = String(item || "").trim().toLowerCase();
      if (!lower) continue;
      if (lower === "balanced" || lower === "none" || lower === "all") {
        return [];
      }
      const exactOrPartial = examSubjects.find(
        (s) =>
          s.toLowerCase() === lower ||
          s.toLowerCase().includes(lower) ||
          lower.includes(s.toLowerCase())
      );
      if (exactOrPartial && !matched.includes(exactOrPartial)) {
        matched.push(exactOrPartial);
      }
    }
    return matched;
  };

  if (incoming.weakSubjects !== undefined && incoming.weakSubjects !== null) {
    const normWeak = normalizeSubjectList(incoming.weakSubjects);
    if (normWeak !== undefined) merged.weakSubjects = normWeak;
  }
  if (
    incoming.strongSubjects !== undefined &&
    incoming.strongSubjects !== null
  ) {
    const normStrong = normalizeSubjectList(incoming.strongSubjects);
    if (normStrong !== undefined) merged.strongSubjects = normStrong;
  }

  return merged;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const mode =
      String(body.mode || "INTAKE").toUpperCase() === "COACH"
        ? "COACH"
        : "INTAKE";
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const examSubjects: string[] = Array.isArray(body.examSubjects)
      ? body.examSubjects.map((s: any) => String(s))
      : [];
    const userMessage = String(body.message || "").trim();
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const rawHistory: ModelTurnMessage[] = Array.isArray(body.history)
      ? body.history.slice(-8).map((h: any) => ({
          role: h?.role === "model" ? "model" : "user",
          text: String(h?.text || "").slice(0, 800),
        }))
      : [];

    if (!userMessage) {
      return NextResponse.json(
        { success: false, error: "Message is required." },
        { status: 400 }
      );
    }

    const baseLang = normalizeTutorLanguage(body.language);
    const detected = detectTargetLanguageFromUtterance({
      text: userMessage,
      currentLanguage: baseLang,
    });
    const activeLanguage: TutorLanguage = detected.language;
    const langRule = buildLanguageRule(activeLanguage);

    const actor = await resolveAiActor(req, guestId);
    const [quota, dbUserId] = await Promise.all([
      checkAiQuota(actor),
      ensureActorUserRow(actor, targetExam),
    ]);

    if (!quota.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Daily AI limit reached (${quota.dailyLimit}/day). Sign in or try again tomorrow.`,
          quota,
        },
        { status: 429 }
      );
    }

    const telemetry = body.telemetrySnapshot || {};

    // ═════════════════════════════════════════════════════════════════════════
    // BRANCH 1: PERSISTENT ACTIVE-PLAN PERSONAL MENTOR COACHING MODE
    // Knows latest test result, panic swaps, slow questions, absence gap,
    // Bayesian Topic Mastery %, & active tasks — and mutates PostgreSQL plan!
    // ═════════════════════════════════════════════════════════════════════════
    if (mode === "COACH") {
      const mentorPulse = body.mentorPulse || {};
      const activePlanSummary = body.activePlanSummary || {};
      const masterySummary = body.masterySummary || {};
      const planId =
        typeof body.planId === "string" && body.planId ? body.planId : undefined;

      const coachSystemInstruction = `You are the student's personal, deeply invested 1-on-1 Indian competitive exam mentor for ${targetExam} (like a trusted senior coaching mentor who tracks their tests, notices when they skip a day, and adapts their daily plan).
${langRule}

HOW TO ACT LIKE A REAL HUMAN MENTOR:
1. Reference SPECIFIC facts from their data (exact test score/accuracy, option-swaps, >90s slow questions, Bayesian topic mastery %, overdue blocks, or today's tasks) whenever relevant — NEVER give vague generic motivational quotes.
2. Keep "replyMarkdown" crisp, warm, and actionable (2 to 4 short sentences max; bold key numbers or chapter names).
3. EMPATHETIC ABSENCE & REAL-LIFE HANDLING:
   - If they missed yesterday / were absent due to **college, work, family, or illness/health**, validate them warmly without guilt and set "planAction": "REBALANCE_BACKLOG" so their missed blocks spread evenly across upcoming days.
   - If they skipped or stalled because **a chapter/topic felt too tough or confusing**, reassure them and set "planAction": "CONVERT_HARD_TO_LEARN" so their hard drill converts into a 20-min step-by-step AI Tutor concept session first.
   - If they are **short on time today / busy today / feeling distracted or overwhelmed** ("only 30 mins today", "got distracted"), give them a sharp "No-Zero-Day" pep talk and set "planAction": "CRUNCH_TODAY" to compress today down to 1 single 25-minute high-ROI block.
4. POST-TEST RESULT DEBRIEF & REMEDIATION:
   - If they ask about their last test result, mock score drop, negative marking, or ask to fix their weak chapter from the test, cite their exact latest attempt stats (correct/answered, panic answer-swaps, >90s slow questions, worstChapter) and set "planAction": "INJECT_REMEDIAL" (with "remedialChapterName" set to the exact weak chapter) ONLY if they want a fix added to today's plan or clearly need an immediate remedial block today.
5. For pure strategy Q&A where no schedule change is needed (e.g. "How to avoid negative marking in exam hall?"), set "planAction": "NONE".
6. Return 2 to 3 short, natural follow-up chips in "suggestions" (written in ${activeLanguage}, max 6 words each).`;

      const coachPrompt = `TARGET EXAM: ${targetExam}
ACTIVE 7-DAY PLAN SNAPSHOT: ${JSON.stringify(activePlanSummary)}
LATEST TEST & ABSENCE PULSE (PostgreSQL): ${JSON.stringify(mentorPulse)}
TOPIC MASTERY SNAPSHOT (Bayesian %): ${JSON.stringify(masterySummary)}
OVERALL TELEMETRY: ${JSON.stringify(telemetry)}

STUDENT'S MESSAGE TO MENTOR:
"${userMessage}"

Respond as their personal mentor and choose whether to mutate their active study plan right now. Return strict JSON:
{
  "replyMarkdown": "2-4 sharp, warm mentor sentences in ${activeLanguage}",
  "planAction": "NONE" | "REBALANCE_BACKLOG" | "CRUNCH_TODAY" | "INJECT_REMEDIAL" | "CONVERT_HARD_TO_LEARN",
  "remedialChapterName": "exact chapter name if planAction is INJECT_REMEDIAL, else null",
  "suggestions": ["short follow-up 1", "short follow-up 2", "short follow-up 3"]
}`;

      const aiRes = await callModelJson<MentorCoachTurnResponse>({
        prompt: coachPrompt,
        systemInstruction: coachSystemInstruction,
        history: rawHistory,
        tier: "fast",
        temperature: 0.25,
        maxOutputTokens: 700,
      });

      await recordAiUsage({
        userId: dbUserId,
        endpoint: "STUDY_PLAN",
        model: aiRes.modelUsed,
        inputTokens: aiRes.inputTokens,
        outputTokens: aiRes.outputTokens,
        latencyMs: aiRes.latencyMs,
        status: "SUCCESS",
      });

      const rawAction = String(
        aiRes.data?.planAction || "NONE"
      ).toUpperCase() as MentorPlanActionType;
      const chosenAction: MentorPlanActionType = VALID_PLAN_ACTIONS.has(
        rawAction
      )
        ? rawAction
        : "NONE";

      let updatedPlan: any = null;
      let actionApplied: MentorPlanActionType = "NONE";
      let actionSummary: string | null = null;

      if (chosenAction !== "NONE") {
        try {
          const fallbackWorstChap =
            mentorPulse?.latestAttempt?.worstChapter?.chapterName ||
            telemetry?.weakChapters?.[0]?.chapterName ||
            masterySummary?.weakestTopics?.[0]?.chapterName ||
            null;

          const mut = await mutateActiveStudyPlan({
            userId: actor.userId,
            planId,
            targetExam,
            action: chosenAction,
            todayOffsetOverride:
              typeof body.todayOffset === "number"
                ? body.todayOffset
                : undefined,
            remedialChapterName:
              aiRes.data?.remedialChapterName || fallbackWorstChap,
          });
          updatedPlan = mut.updatedPlan;
          actionApplied = mut.actionApplied;
          actionSummary = mut.actionSummary;
        } catch (mutErr) {
          console.warn("[MentorCoach] Schedule mutation skipped:", mutErr);
        }
      }

      const cleanSuggestions = Array.isArray(aiRes.data?.suggestions)
        ? aiRes.data.suggestions
            .map((s) => String(s || "").trim())
            .filter((s) => s.length > 0 && s.length <= 68)
            .slice(0, 3)
        : [];

      return NextResponse.json({
        success: true,
        mode: "COACH",
        language: activeLanguage,
        autoSwitchedLanguage: detected.autoSwitched,
        replyMarkdown:
          aiRes.data?.replyMarkdown?.trim() ||
          "I checked your progress — focus on your top priority block today before taking another full test.",
        actionApplied,
        actionSummary,
        updatedPlan,
        suggestions: cleanSuggestions,
      });
    }

    // ═════════════════════════════════════════════════════════════════════════
    // BRANCH 2: INITIAL / REBUILD 7-DAY PLAN INTAKE MODE
    // ═════════════════════════════════════════════════════════════════════════
    const prevSlots: MentorDraftSlots =
      body.draftSlots && typeof body.draftSlots === "object"
        ? body.draftSlots
        : {};

    const missingEssentials: string[] = [];
    if (!prevSlots.examTimeline)
      missingEssentials.push("examTimeline (when is the exam)");
    if (!prevSlots.prepStage)
      missingEssentials.push("prepStage (syllabus completion level)");
    if (examSubjects.length > 1 && prevSlots.weakSubjects === undefined) {
      missingEssentials.push(
        "weakSubjects (which syllabus subject feels toughest)"
      );
    }
    if (!prevSlots.dailyMinutes) {
      missingEssentials.push("dailyMinutes (realistic daily study hours)");
    }
    if (!prevSlots.primaryBlocker) {
      missingEssentials.push(
        "primaryBlocker (main challenge: CONCEPTS, SPEED, ACCURACY_TRAPS, or RETENTION)"
      );
    }

    const systemInstruction = `You are a warm, sharp, deeply experienced Indian competitive exam mentor having a natural 1-on-1 chat to design a personalized 7-day study plan for ${targetExam}.
${langRule}

CRITICAL CONVERSATION DESIGN RULES:
1. Sound like an intelligent, empathetic human mentor in a modern AI chat — NEVER print form-like headers such as "Question 1 of 7", "Step 2:", or numbered questionnaires!
2. Extract ALL planning details the student just shared at once (even if they shared 3-4 details in a single message!).
3. If the student asks a genuine preparation question (e.g., "Should I take mocks right now?", "How to handle negative marking?"), answer it briefly and smartly FIRST, then smoothly ask at most ONE natural follow-up question.
4. Keep "replyMarkdown" concise (2 to 3 short sentences max). Ask ONLY ONE clear question at a time for the most important still-missing slot.
5. Set "readyToGenerate": true ONLY when at least (examTimeline + dailyMinutes + prepStage + weakSubjects [if multi-subject]) are known OR if the student explicitly asks to generate/build the plan right now ("build it now", "bas bana do", "generate plan"). When readyToGenerate is true, do NOT ask another question — instead write an excited 1-2 sentence confirmation summarizing what you're locking in!
6. Provide 2 to 3 short, natural first-person reply phrases in "suggestions" (written in ${activeLanguage}, max 5 words each, NO emojis needed) that directly answer the single question you just asked (return [] if readyToGenerate is true).`;

    const prompt = `EXAM: ${targetExam}
OFFICIAL SYLLABUS SUBJECTS: ${JSON.stringify(examSubjects)}
STUDENT TELEMETRY SNAPSHOT: ${JSON.stringify(telemetry)}
ALREADY KNOWN SLOTS SO FAR: ${JSON.stringify(prevSlots)}
STILL MISSING SLOTS BEFORE THIS MESSAGE: ${JSON.stringify(missingEssentials)}

STUDENT'S LATEST MESSAGE:
"${userMessage}"

Analyze the student's message, update any newly revealed slots, and return strict JSON matching this exact schema:
{
  "replyMarkdown": "your natural 2-3 sentence mentor reply in ${activeLanguage}",
  "extractedSlots": {
    "prepStage": "BEGINNER" | "BUILDING" | "INTERMEDIATE" | "REVISION" | null,
    "examTimeline": "UNDER_30_DAYS" | "1_TO_3_MONTHS" | "3_TO_6_MONTHS" | "OVER_6_MONTHS" | null,
    "weakSubjects": ["exact subject name from OFFICIAL SYLLABUS SUBJECTS, or 'balanced' if student says all equal"] | null,
    "strongSubjects": ["exact subject name from OFFICIAL SYLLABUS SUBJECTS"] | null,
    "primaryBlocker": "CONCEPTS" | "SPEED" | "ACCURACY_TRAPS" | "RETENTION" | null,
    "dailyMinutes": 120 | null,
    "mockPreference": "AUTO" | "YES" | "TWO_PER_WEEK" | "NO" | null
  },
  "readyToGenerate": false,
  "suggestions": ["short natural reply 1", "short natural reply 2", "short natural reply 3"]
}`;

    const aiRes = await callModelJson<MentorTurnModelResponse>({
      prompt,
      systemInstruction,
      history: rawHistory,
      tier: "fast",
      temperature: 0.25,
      maxOutputTokens: 700,
    });

    await recordAiUsage({
      userId: dbUserId,
      endpoint: "STUDY_PLAN",
      model: aiRes.modelUsed,
      inputTokens: aiRes.inputTokens,
      outputTokens: aiRes.outputTokens,
      latencyMs: aiRes.latencyMs,
      status: "SUCCESS",
    });

    const updatedSlots = mergeAndSanitizeSlots(
      prevSlots,
      aiRes.data?.extractedSlots,
      examSubjects
    );

    const hasCoreSlots =
      Boolean(updatedSlots.examTimeline) &&
      Boolean(updatedSlots.dailyMinutes) &&
      Boolean(updatedSlots.prepStage) &&
      (examSubjects.length <= 1 || updatedSlots.weakSubjects !== undefined);

    const explicitBuildNow =
      /\b(build\s+(it|now|plan)|generate\s+(now|plan)|create\s+plan\s+now|ab\s+plan\s+banao|bas\s+banao)\b/i.test(
        userMessage
      ) && rawHistory.length >= 2;

    const finalReady =
      Boolean(aiRes.data?.readyToGenerate && hasCoreSlots) ||
      (hasCoreSlots && Boolean(updatedSlots.primaryBlocker)) ||
      explicitBuildNow;

    const cleanSuggestions = finalReady
      ? []
      : Array.isArray(aiRes.data?.suggestions)
      ? aiRes.data.suggestions
          .map((s) => String(s || "").trim())
          .filter((s) => s.length > 0 && s.length <= 64)
          .slice(0, 3)
      : [];

    return NextResponse.json({
      success: true,
      mode: "INTAKE",
      language: activeLanguage,
      autoSwitchedLanguage: detected.autoSwitched,
      replyMarkdown:
        aiRes.data?.replyMarkdown?.trim() ||
        "Got it! How many hours can you realistically study each day?",
      updatedSlots,
      readyToGenerate: finalReady,
      suggestions: cleanSuggestions,
    });
  } catch (error: any) {
    console.error(
      "[POST /api/ai/study-plan/chat] Error:",
      error?.message || error
    );
    return NextResponse.json(
      {
        success: false,
        error: "Mentor took a moment — please send your reply again.",
      },
      { status: 500 }
    );
  }
}
