import { NextResponse } from "next/server";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { callModelJson, type ModelTurnMessage } from "@/lib/ai/modelGateway";
import type {
  ExamTimeline,
  MockPreference,
  PrepStage,
  ScoreBlocker,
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
    merged.dailyMinutes = Math.min(Math.max(Math.round(incoming.dailyMinutes), 60), 360);
  }

  const normalizeSubjectList = (rawList?: string[] | null): string[] | undefined => {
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
  if (incoming.strongSubjects !== undefined && incoming.strongSubjects !== null) {
    const normStrong = normalizeSubjectList(incoming.strongSubjects);
    if (normStrong !== undefined) merged.strongSubjects = normStrong;
  }

  return merged;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const examSubjects: string[] = Array.isArray(body.examSubjects)
      ? body.examSubjects.map((s: any) => String(s))
      : [];
    const userMessage = String(body.message || "").trim();
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const prevSlots: MentorDraftSlots =
      body.draftSlots && typeof body.draftSlots === "object" ? body.draftSlots : {};
    const rawHistory: ModelTurnMessage[] = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .map((h: any) => ({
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
    const missingEssentials: string[] = [];
    if (!prevSlots.examTimeline) missingEssentials.push("examTimeline (when is the exam)");
    if (!prevSlots.prepStage) missingEssentials.push("prepStage (syllabus completion level)");
    if (examSubjects.length > 1 && prevSlots.weakSubjects === undefined) {
      missingEssentials.push("weakSubjects (which syllabus subject feels toughest)");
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
    console.error("[POST /api/ai/study-plan/chat] Error:", error?.message || error);
    return NextResponse.json(
      {
        success: false,
        error: "Mentor took a moment — please send your reply again.",
      },
      { status: 500 }
    );
  }
}
