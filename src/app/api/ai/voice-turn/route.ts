import { NextResponse } from "next/server";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
} from "@/lib/ai/indicLanguages";
import { callModelText, type ModelTurnMessage } from "@/lib/ai/modelGateway";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 25;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = String(body.message || "").trim();
    const domain = String(body.domain || "PRACTICE_DOUBT").toUpperCase();
    const contextTitle = String(body.contextTitle || "Exam Assistant").slice(0, 180);
    const contextData = String(body.contextData || "").slice(0, 3200);
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const rawHistory: ModelTurnMessage[] = Array.isArray(body.history)
      ? body.history.slice(-8).map((h: any) => ({
          role: h?.role === "model" ? "model" : "user",
          text: String(h?.text || "").slice(0, 700),
        }))
      : [];

    if (!message) {
      return NextResponse.json(
        { success: false, error: "Message is required." },
        { status: 400 }
      );
    }

    const baseLang = normalizeTutorLanguage(body.language);
    const detected = detectTargetLanguageFromUtterance({
      text: message,
      currentLanguage: baseLang,
    });
    const activeLang = detected.language;
    const langRule = buildLanguageRule(activeLang);

    const actor = await resolveAiActor(req, guestId);
    const [quota, dbUserId] = await Promise.all([
      checkAiQuota(actor),
      ensureActorUserRow(actor),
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

    const roleGuide =
      domain === "CITIZEN_NOTICE"
        ? "You are PrepPlatform's Voice Citizen Notice Agent helping an Indian aspirant understand an official government exam circular. Answer strictly from the provided circular context; if an exact detail (like fee or vacancy count) is not in the circular text, advise checking the official portal PDF."
        : domain === "PERFORMANCE_COACH"
        ? "You are PrepPlatform's Voice Score & Pacing Coach analyzing the student's real test telemetry, weak chapters, and negative-mark leaks. Give concrete, encouraging tactical advice."
        : "You are PrepPlatform's Live 2-Way Voice Exam Teacher helping a student solve the pinned PYQ question step-by-step with 30-second mental shortcuts, strictly respecting the official answer key.";

    const systemInstruction = `${roleGuide}
${langRule}
VOICE CONVERSATION STYLE:
- Keep every reply concise, conversational, and crystal-clear (2 to 4 short sentences max) so it sounds natural when spoken aloud in a 2-way voice call.
- Preserve LaTeX ($...$) for formulas so both visual display and math-to-speech stay accurate.
- End with a brief check-in or invitation only when helpful (never print numbered form headers).`;

    const prompt = `CONTEXT (${contextTitle}):
${contextData}

STUDENT SPOKEN / TYPED TURN:
${message}`;

    const res = await callModelText({
      prompt,
      systemInstruction,
      history: rawHistory,
      tier: "fast",
      temperature: 0.25,
      maxOutputTokens: 380,
    });

    await recordAiUsage({
      userId: dbUserId,
      endpoint:
        domain === "PERFORMANCE_COACH" || domain === "CITIZEN_NOTICE"
          ? "ANALYST"
          : "EXPLAIN_PYQ",
      model: res.modelUsed,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      latencyMs: res.latencyMs,
      status: "SUCCESS",
    });

    return NextResponse.json({
      success: true,
      language: activeLang,
      autoSwitched: detected.autoSwitched,
      replyMarkdown: res.text,
    });
  } catch (err: any) {
    console.error("[POST /api/ai/voice-turn] Error:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Voice agent took a moment — please ask again.",
      },
      { status: 500 }
    );
  }
}
