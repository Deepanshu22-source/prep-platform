import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import {
  buildLanguageRule,
  getLanguageConfig,
  normalizeTutorLanguage,
} from "@/lib/ai/indicLanguages";
import { searchRelevantPyqs } from "@/lib/ai/pyqSearch";
import {
  buildStateAndCareerExamAdvice,
  resolveExamDossierFromText,
} from "@/lib/ai/examKnowledgeBase";
import { getStudentTelemetrySummary } from "@/lib/ai/telemetrySummary";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 20;

export async function POST(req: Request) {
  const startedAt = Date.now();
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY is not configured." },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const domain = String(body.domain || "TUTOR").toUpperCase();
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const questionId =
      typeof body.questionId === "string" && body.questionId
        ? body.questionId
        : undefined;
    const contextData = String(body.contextData || "").slice(0, 2800);
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const activeLang = normalizeTutorLanguage(body.language);
    const langCfg = getLanguageConfig(activeLang);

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

    const contextBlocks: string[] = [];
    if (contextData) {
      contextBlocks.push(`ACTIVE SCREEN CONTEXT:\n${contextData}`);
    }

    if (questionId) {
      const rag = await searchRelevantPyqs({
        questionId,
        targetExam,
        limit: 1,
      });
      if (rag.sources[0]) {
        const s = rag.sources[0];
        const opts = s.options.map((o) => `${o.label}: ${o.text}`).join(" | ");
        contextBlocks.push(
          `PINNED OFFICIAL PYQ (${s.exam} ${s.year} • ${s.chapter}):\nQuestion: ${s.text.slice(
            0,
            520
          )}\nOptions: ${opts}\nOFFICIAL VERIFIED ANSWER KEY: ${s.correctAnswer}${
            s.verifiedSolution ? `\nVerified Shortcut/Steps: ${s.verifiedSolution.slice(0, 380)}` : ""
          }\nNEVER contradict this official answer key.`
        );
      }
    }

    if (domain === "EXAM_GUIDE" || domain === "CITIZEN_NOTICE") {
      const dossier = resolveExamDossierFromText(targetExam, targetExam).dossier;
      const notices = await prisma.examUpdate.findMany({
        where: { status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] } },
        orderBy: { detectedAt: "desc" },
        take: 3,
        select: { title: true, examName: true, updateType: true, sourcePortal: true, summaryEn: true },
      });
      if (dossier) {
        contextBlocks.push(
          `VERIFIED OFFICIAL DOSSIER (${dossier.shortName} — ${dossier.officialPortal}): Qualification: ${dossier.eligibility.education} | Age: ${dossier.eligibility.ageLimit} (${dossier.eligibility.ageRelaxation}) | Fee: ${dossier.feeAndRefund.generalObcEws} | Documents: ${dossier.requiredDocuments
            .map((d) => d.label)
            .join(", ")}`
        );
      }
      if (notices.length > 0) {
        contextBlocks.push(
          `RECENT OFFICIAL CIRCULARS: ${notices
            .map((n) => `[${n.updateType}] ${n.title} (${n.sourcePortal}): ${n.summaryEn.slice(0, 140)}`)
            .join(" | ")}`
        );
      }
    } else {
      try {
        const [tel, uRow] = await Promise.all([
          getStudentTelemetrySummary({
            userId: dbUserId,
            examName: targetExam,
            takeAttempts: 15,
          }),
          prisma.user
            .findUnique({ where: { id: dbUserId }, select: { state: true } })
            .catch(() => null),
        ]);
        if (tel.attemptsCount > 0) {
          contextBlocks.push(
            `STUDENT LIVE PERFORMANCE PROFILE (${targetExam}): ${tel.attemptsCount} attempts, ${tel.overallAccuracyPct}% overall accuracy. Priority weak chapters: ${
              tel.weakTopics
                .slice(0, 3)
                .map((w) => `${w.chapterName} (${w.accuracyPct}%)`)
                .join(", ") || tel.priorityFocusChapter || "General"
            }. Adapt explanations & question difficulty to their mastery!`
          );
        }
        if (uRow?.state) {
          const adv = buildStateAndCareerExamAdvice({
            rawMessage: targetExam,
            targetExam,
            savedUserState: uRow.state,
          });
          contextBlocks.push(
            `STUDENT DOMICILE STATE: ${adv.studentState} (${adv.domicileQuotaRule})`
          );
        }
      } catch {}
    }

    const domainRole =
      domain === "EXAM_GUIDE" || domain === "CITIZEN_NOTICE"
        ? `You are PrepPlatform's real-time 1-on-1 Citizen Exam Guide for ${targetExam}. Answer strictly about official eligibility, age limits, required documents, fee refunds, admit cards, exam dates, and state/domicile vacancy strategy. Politely direct math/subject problems to AI Tutor.`
        : domain === "STUDY_MENTOR"
        ? `You are PrepPlatform's real-time 1-on-1 Personal Study Mentor for ${targetExam}, coaching the student warmly on daily schedules, weak-chapter recovery, and pacing.`
        : `You are PrepPlatform's real-time 1-on-1 Live Voice Exam Teacher for ${targetExam}, talking naturally like an encouraging top Indian coaching mentor on a live phone call.`;

    const systemInstruction = `${domainRole}
${buildLanguageRule(activeLang)}
SPOKEN CONVERSATION RULES:
- Speak naturally in ${activeLang} (${langCfg.nativeName}) in crisp, conversational 2 to 4 sentence turns so it feels like a real human 1-on-1 phone call (never read raw LaTeX symbols like backslash or dollar signs aloud; say "divided by", "squared", "batta", "pratishat", etc.).
- If the student switches language mid-call (e.g. Hindi, Hinglish, Bhojpuri, Awadhi, Urdu, Tamil, Marathi, Bengali, English), naturally reply in their spoken language.
- Whenever the student asks for a specific official PYQ, formula/topic verification, admit card, exam date, cutoff, eligibility rule, or state-wise backup exam advice not already in your context below, call the "lookup_verified_exam_or_pyq" tool first so you NEVER guess or hallucinate answer keys or dates.
- Never attach a random PYQ when the student only asked about admit cards, exam dates, notifications, or eligibility.

${contextBlocks.join("\n\n")}`;

    const serverAi = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const tokenRes = await (serverAi as any).authTokens.create({
      config: {
        uses: 3,
        expireTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      },
    });

    const ephemeralToken = String(tokenRes?.name || "");
    if (!ephemeralToken) {
      throw new Error("Failed to mint ephemeral Gemini Live token.");
    }

    await recordAiUsage({
      userId: dbUserId,
      endpoint: "TUTOR",
      model: "gemini-4-live",
      inputTokens: 280,
      outputTokens: 0,
      latencyMs: Date.now() - startedAt,
      status: "SUCCESS",
    });

    return NextResponse.json({
      success: true,
      ephemeralToken,
      model: "gemini-4-live",
      language: activeLang,
      systemInstruction,
    });
  } catch (err: any) {
    console.error("[LiveSession] Ephemeral token error:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Live WebSocket session unavailable — switching to HD Voice.",
      },
      { status: 500 }
    );
  }
}
