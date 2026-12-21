import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
} from "@/lib/ai/indicLanguages";
import { callModelText, type ModelTurnMessage } from "@/lib/ai/modelGateway";
import { searchRelevantPyqs } from "@/lib/ai/pyqSearch";
import { WORKFLOW_INTENT_REGEX } from "@/lib/ai/tutorAgent";
import {
  detectAcademicSubjectDoubt,
  resolveExamDossierFromText,
} from "@/lib/ai/examKnowledgeBase";
import {
  extractAnyIndianExamTopic,
  fetchLiveExamPulseRss,
  fetchLiveVerifiedExamFacts,
} from "@/lib/ai/liveExamPulse";
import { getStudentTelemetrySummary } from "@/lib/ai/telemetrySummary";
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
    const contextTitle = String(body.contextTitle || "Voice Assistant").slice(
      0,
      180
    );
    const contextData = String(body.contextData || "").slice(0, 3200);
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const questionId =
      typeof body.questionId === "string" && body.questionId
        ? body.questionId
        : undefined;
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const rawHistory: ModelTurnMessage[] = Array.isArray(body.history)
      ? body.history.slice(-8).map((h: any) => ({
          role: h?.role === "model" ? "model" : "user",
          text: String(h?.text || "").slice(0, 600),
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

    // Domain guardrail for EXAM_GUIDE in Live Voice Mode: redirect academic subject doubts politely
    if (domain === "EXAM_GUIDE" && detectAcademicSubjectDoubt(message)) {
      const refusal =
        activeLang === "Hindi"
          ? "Exam Guide केवल सरकारी परीक्षा की पात्रता, डॉक्यूमेंट्स और फॉर्म भरने की जानकारी देता है। पढ़ाई के सवाल हल करने के लिए कृपया AI Tutor खोलें।"
          : activeLang === "Bhojpuri"
          ? "Exam Guide खाली परीक्षा के योग्यता अउर डॉक्यूमेंट बतावेला। सवाल हल करे खातिर AI Tutor खोलीं।"
          : activeLang === "Awadhi"
          ? "Exam Guide खाली परीक्षा के योग्यता अउर डॉक्यूमेंट बतावत हवै। सवाल हल करै बरे AI Tutor खोलीं।"
          : activeLang === "Urdu"
          ? "Exam Guide صرف امتحان کی اہلیت اور ضروری دستاویزات بتاتا ہے۔ سوالات حل کرنے کے لیے براہ کرم AI Tutor کھولیں۔"
          : activeLang === "Hinglish"
          ? "Exam Guide sirf official exam eligibility, documents aur form filling ke liye hai. Subject questions solve karne ke liye AI Tutor use karein."
          : "Exam Guide only covers official exam eligibility, documents, and application rules. Please switch to AI Tutor to solve subject questions.";
      return NextResponse.json({
        success: true,
        language: activeLang,
        autoSwitched: detected.autoSwitched,
        replyMarkdown: refusal,
      });
    }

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

    let groundedContext = contextData;
    let roleGuide =
      "You are PrepPlatform's Live Voice Exam Teacher speaking naturally in a live voice call.";

    const effectiveDomain =
      domain === "TUTOR" &&
      !questionId &&
      WORKFLOW_INTENT_REGEX.test(message) &&
      !detectAcademicSubjectDoubt(message)
        ? "EXAM_GUIDE"
        : domain;

    if (effectiveDomain === "TUTOR") {
      roleGuide = `You are PrepPlatform's Live Voice PYQ Teacher for ${targetExam}, talking naturally to a student in a phone-call style session.`;
      const rag = await searchRelevantPyqs({
        query: message,
        questionId,
        targetExam,
        limit: 2,
      });
      if (rag.sources.length > 0) {
        const s = rag.sources[0];
        groundedContext = `OFFICIAL PYQ REFERENCE (${s.exam} ${s.year} • ${s.chapter}):
Question: ${s.text.slice(0, 420)}
Official Answer Key: ${s.correctAnswer}
${s.verifiedSolution ? `Shortcut/Solution: ${s.verifiedSolution.slice(0, 350)}` : ""}`;
      }
    } else if (effectiveDomain === "EXAM_GUIDE") {
      const explicitTopic = extractAnyIndianExamTopic(message, "");
      const dossierMatch = resolveExamDossierFromText(
        message,
        explicitTopic ? undefined : targetExam
      );
      const dossier = dossierMatch.dossier;
      const searchKw =
        explicitTopic ||
        dossier?.shortName.split("(")[0].trim() ||
        targetExam.replace(/\(.*?\)/g, "").trim();

      const [liveNotices, liveFacts, liveRss] = await Promise.all([
        prisma.examUpdate.findMany({
          where: {
            status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
            OR: [
              { examName: { contains: searchKw, mode: "insensitive" } },
              { title: { contains: searchKw, mode: "insensitive" } },
            ],
          },
          orderBy: { detectedAt: "desc" },
          take: 2,
          select: { title: true, sourcePortal: true, summaryEn: true },
        }),
        fetchLiveVerifiedExamFacts(searchKw),
        fetchLiveExamPulseRss(searchKw),
      ]);

      roleGuide = `You are PrepPlatform's Live Voice Exam Guide answering strictly about official exam dates, admit card dates, form dates, current available seats/vacancies, syllabus, eligibility, age limits, required documents, and fee refunds for ${searchKw}. Quote exact verified numbers and dates from the live context.`;
      groundedContext = [
        liveFacts.factsSummary
          ? `LIVE CURRENT-CYCLE EXAM FACTS (${searchKw}): ${liveFacts.factsSummary}`
          : "",
        dossier
          ? `OFFICIAL DOSSIER (${dossier.shortName} — ${dossier.officialPortal}): Qualification: ${dossier.eligibility.education} | Age: ${dossier.eligibility.ageLimit} (${dossier.eligibility.ageRelaxation}) | Fee: ${dossier.feeAndRefund.generalObcEws}; ${dossier.feeAndRefund.refundOrPaymentTip} | Documents: ${dossier.requiredDocuments
              .map((d) => d.label)
              .join(", ")}`
          : `REQUESTED EXAM: ${searchKw}`,
        liveNotices.length > 0
          ? `LIVE .GOV.IN CIRCULARS: ${liveNotices
              .map((n) => `${n.title} (${n.sourcePortal}): ${n.summaryEn}`)
              .join(" | ")}`
          : "",
        liveRss.length > 0
          ? `RECENT NEWS: ${liveRss
              .slice(0, 3)
              .map((r) => `${r.title} (${r.sourceName}, ${r.ageLabel})`)
              .join(" | ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    } else if (domain === "STUDY_MENTOR") {
      roleGuide = `You are PrepPlatform's Live Voice Study Mentor helping the student plan their daily ${targetExam} preparation warmly and practically.`;
      if (!groundedContext) {
        try {
          const tel = await getStudentTelemetrySummary({
            userId: dbUserId,
            examName: targetExam,
          });
          if (tel.totalAnswered >= 3) {
            groundedContext = `STUDENT TELEMETRY: Accuracy ${tel.overallAccuracyPct}%, Top Weak Chapters: ${tel.weakTopics
              .slice(0, 2)
              .map((w) => `${w.chapterName} (${w.accuracyPct}%)`)
              .join(", ")}`;
          }
        } catch {}
      }
    } else if (domain === "CITIZEN_NOTICE") {
      roleGuide =
        "You are PrepPlatform's Live Voice Notice Assistant explaining an official government exam circular clearly.";
    } else if (domain === "PERFORMANCE_COACH") {
      roleGuide =
        "You are PrepPlatform's Live Voice Performance Coach giving sharp, encouraging advice from the student's mock telemetry.";
    }

    const systemInstruction = `${roleGuide}
${langRule}
LIVE VOICE CALL RULES (CRITICAL — LIKE GEMINI LIVE / CHATGPT VOICE):
- Speak in 1 to 3 short, natural, conversational sentences ONLY (under 55 words total!).
- NEVER output markdown headings, bullet lists, tables, or walls of text — output pure natural spoken sentences that sound effortless when spoken out loud.
- Explain math intuition verbally in plain words instead of long symbol strings.`;

    const prompt = `${
      groundedContext ? `CONTEXT (${contextTitle}):\n${groundedContext}\n\n` : ""
    }STUDENT SPOKEN TURN:\n${message}`;

    const res = await callModelText({
      prompt,
      systemInstruction,
      history: rawHistory,
      tier: "fast",
      temperature: 0.25,
      maxOutputTokens: 220,
    });

    await recordAiUsage({
      userId: dbUserId,
      endpoint:
        domain === "TUTOR" || domain === "PRACTICE_DOUBT"
          ? "EXPLAIN_PYQ"
          : "ANALYST",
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
        error: "Voice agent took a moment — tap orb to speak again.",
      },
      { status: 500 }
    );
  }
}
