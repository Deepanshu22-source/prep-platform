import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import { callModelJson, type ModelTurnMessage } from "@/lib/ai/modelGateway";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  OFFICIAL_EXAM_DOSSIERS,
  CAREER_ADVISOR_INTENT_REGEX,
  buildStateAndCareerExamAdvice,
  detectAcademicSubjectDoubt,
  resolveExamDossierFromText,
  type OfficialExamDossier,
} from "@/lib/ai/examKnowledgeBase";
import {
  extractAnyIndianExamTopic,
  fetchLiveExamPulseRss,
  fetchLiveVerifiedExamFacts,
} from "@/lib/ai/liveExamPulse";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 30;

interface ExamGuideModelResponse {
  isAcademicDoubt: boolean;
  spokenSummary: string;
  detailedMarkdown: string;
  showChecklistCard: boolean;
  followUpSuggestions: string[];
}

function buildAcademicRedirectMessage(
  lang: TutorLanguage,
  rawQuery: string
): { spokenSummary: string; detailedMarkdown: string } {
  const tutorUrl = `/tutor?q=${encodeURIComponent(rawQuery)}`;
  switch (lang) {
    case "Hindi":
      return {
        spokenSummary:
          "यह विषय या सवाल हल करने वाला डाउट है। Exam Guide केवल सरकारी परीक्षा की पात्रता, डॉक्यूमेंट्स, फॉर्म भरने और नोटिफिकेशन की जानकारी देता है। सवाल हल करने के लिए नीचे AI Tutor बटन दबाएँ।",
        detailedMarkdown: `यह एक **अकादमिक / सवाल हल करने वाला डाउट** है।\n\n**Exam Guide** केवल आधिकारिक परीक्षा नियमों — **पात्रता (Eligibility), आयु सीमा, ज़रूरी डॉक्यूमेंट्स, फीस रिफंड और फॉर्म भरने की प्रक्रिया** — के लिए समर्पित है।\n\nइस सवाल का स्टेप-बाय-स्टेप हल और 30-सेकंड शॉर्टकट देखने के लिए **[AI Tutor में खोलें →](${tutorUrl})** पर टैप करें।`,
      };
    case "Bhojpuri":
      return {
        spokenSummary:
          "ई पढ़ाई के सवाल हल करे वाला डाउट बा। Exam Guide खाली परीक्षा के योग्यता, डॉक्यूमेंट अउर फॉर्म भरे के नियम बतावेला। सवाल हल करे खातिर नीचे AI Tutor बटन दबाईं।",
        detailedMarkdown: `ई **सवाल हल करे वाला डाउट** बा।\n\n**Exam Guide** खाली सरकारी परीक्षा के **योग्यता (Eligibility), उम्र सीमा, डॉक्यूमेंट लिस्ट अउर फॉर्म भरे के प्रक्रिया** खातिर बा।\n\nएह सवाल के स्टेप-बाय-स्टेप हल खातिर **[AI Tutor में खोलीं →](${tutorUrl})** पर दबाईं।`,
      };
    case "Awadhi":
      return {
        spokenSummary:
          "ई पढ़ाई के सवाल हल करै वाला डाउट हवै। Exam Guide खाली सरकारी परीक्षा के योग्यता, डॉक्यूमेंट अउर फॉर्म भरै के जानकारी देत हवै। सवाल हल करै बरे नीचे AI Tutor बटन दबावा।",
        detailedMarkdown: `ई **सवाल हल करै वाला डाउट** हवै।\n\n**Exam Guide** खाली सरकारी परीक्षा के **योग्यता (Eligibility), उमिर सीमा, डॉक्यूमेंट लिस्ट अउर फॉर्म भरै के नियम** बरे हवै।\n\nएह सवाल का स्टेप-बाय-स्टेप समुझै बरे **[AI Tutor मा खोलीं →](${tutorUrl})** पर दबावा।`,
      };
    case "Urdu":
      return {
        spokenSummary:
          "یہ نصابی یا سوال حل کرنے سے متعلق ڈاؤٹ ہے۔ Exam Guide صرف سرکاری امتحان کی اہلیت، دستاویزات اور فارم بھرنے کے اصول بتاتا ہے۔ سوال حل کرنے کے لیے نیچے AI Tutor بٹن دبائیں۔",
        detailedMarkdown: `یہ ایک **نصابی / سوال حل کرنے والا ڈاؤٹ** ہے۔\n\n**Exam Guide** صرف سرکاری امتحان کی **اہلیت (Eligibility)، عمر کی حد، ضروری دستاویزات اور فارم بھرنے کے طریقہ کار** کے لیے مختص ہے۔\n\nاس سوال کا مرحلہ وار حل دیکھنے کے لیے **[AI Tutor میں کھولیں →](${tutorUrl})** پر ٹیپ کریں۔`,
      };
    case "Hinglish":
      return {
        spokenSummary:
          "Yeh ek subject problem-solving doubt hai. Exam Guide sirf exam eligibility, documents, form filling aur official notifications ke liye hai. Is question ko solve karne ke liye neeche AI Tutor par tap karein.",
        detailedMarkdown: `Yeh ek **subject / PYQ doubt** hai.\n\n**Exam Guide** strictly **Official Exam Eligibility, Age Relaxation, Document Checklist, Photo/Sign Specs aur Form Process** ke liye hai.\n\nIs question ko step-by-step solve karne ke liye **[AI Tutor mein kholein →](${tutorUrl})**.`,
      };
    default:
      return {
        spokenSummary:
          "That looks like a subject or problem-solving doubt. Exam Guide only handles official exam eligibility, documents, notifications, and application steps. Tap Open in AI Tutor below to solve this question.",
        detailedMarkdown: `That looks like a **subject / problem-solving doubt**.\n\n**Exam Guide** is strictly dedicated to **official exam eligibility, age limits, required documents, fee rules, and form-filling steps**.\n\nTap **[Solve in AI Tutor →](${tutorUrl})** for a PYQ-grounded step-by-step explanation.`,
      };
  }
}

const syllabusSnapshotCache = new Map<
  string,
  { text: string; expiresAt: number }
>();

async function buildDbSyllabusSnapshot(
  searchKeyword: string,
  fallbackExam: string
): Promise<string> {
  const key = `${searchKeyword.toLowerCase()}::${fallbackExam.toLowerCase()}`;
  const hit = syllabusSnapshotCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.text;

  const phase =
    (await resolveExamPhaseRecord(searchKeyword)) ||
    (await resolveExamPhaseRecord(fallbackExam));
  if (!phase) return "";

  const subjects = await prisma.subject.findMany({
    where: { examPhaseId: phase.id },
    select: {
      name: true,
      chapters: {
        where: { OR: [{ status: null }, { status: { not: "REMOVED" } }] },
        select: {
          name: true,
          _count: { select: { questions: true } },
        },
      },
    },
  });

  const lines: string[] = [];
  for (const subj of subjects) {
    const activeChapters = subj.chapters
      .filter((c) => c._count.questions > 0)
      .sort((a, b) => b._count.questions - a._count.questions);
    if (activeChapters.length === 0) continue;
    const totalSubjQs = activeChapters.reduce(
      (acc, c) => acc + c._count.questions,
      0
    );
    const topChapters = activeChapters
      .slice(0, 10)
      .map((c) => `${c.name} (${c._count.questions} PYQs)`)
      .join(", ");
    lines.push(
      `  - ${subj.name} (${activeChapters.length} chapters, ${totalSubjQs} official PYQs in archive): ${topChapters}${
        activeChapters.length > 10
          ? ` + ${activeChapters.length - 10} more chapters`
          : ""
      }`
    );
  }

  if (lines.length === 0) return "";
  const snapshot = `VERIFIED SUBJECT & HIGH-WEIGHTAGE CHAPTER SYLLABUS FROM PREPPLATFORM PYQ ARCHIVE (${phase.name}):\n${lines.join(
    "\n"
  )}`;
  syllabusSnapshotCache.set(key, {
    text: snapshot,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
  return snapshot;
}

function formatDossierContext(d: OfficialExamDossier): string {
  const docs = d.requiredDocuments
    .map(
      (doc, i) =>
        `  ${i + 1}. ${doc.label}${doc.categoryNote ? ` [${doc.categoryNote}]` : ""} — ${doc.spec}`
    )
    .join("\n");
  const steps = d.applicationSteps
    .map((s, i) => `  Step ${i + 1}: ${s}`)
    .join("\n");
  const traps = d.rejectionTraps.map((t) => `  - ${t}`).join("\n");

  return `VERIFIED OFFICIAL EXAM DOSSIER — ${d.shortName} (${d.officialTitle}):
- Conducting Body: ${d.conductingBody}
- Official Application Portal: ${d.officialPortal} (${d.officialPortalUrl})
- Educational Qualification: ${d.eligibility.education}
- Age Limit: ${d.eligibility.ageLimit}
- Category Age Relaxation: ${d.eligibility.ageRelaxation}
- Attempts & Special Norms: ${d.eligibility.attemptsAndNationality}
- Fee (Gen/OBC/EWS): ${d.feeAndRefund.generalObcEws}
- Fee (SC/ST/Female/PwBD): ${d.feeAndRefund.scStFemalePwbd}
- Fee Refund / Payment Rule: ${d.feeAndRefund.refundOrPaymentTip}
- Exam Pattern & Negative Marking: ${d.examPattern}
- Mandatory Documents & Upload Specs:
${docs}
- Official Step-by-Step Application Process:
${steps}
- Common Form Rejection Traps to Warn Student About:
${traps}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawMessage = String(body.message || "").trim();
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const activeExamSlugFromClient =
      typeof body.activeExamSlug === "string" ? body.activeExamSlug : null;
    const guestId = typeof body.guestId === "string" ? body.guestId : null;

    if (!rawMessage) {
      return NextResponse.json(
        { success: false, error: "Please ask an exam question." },
        { status: 400 }
      );
    }

    const baseLang = normalizeTutorLanguage(body.language);
    const detected = detectTargetLanguageFromUtterance({
      text: rawMessage,
      currentLanguage: baseLang,
    });
    const activeLang = detected.language;

    // 1. 0ms Deterministic Guardrail: Reject pure math/science problem-solving doubts immediately
    if (detectAcademicSubjectDoubt(rawMessage)) {
      const redirect = buildAcademicRedirectMessage(activeLang, rawMessage);
      return NextResponse.json({
        success: true,
        isAcademicDoubt: true,
        language: activeLang,
        autoSwitched: detected.autoSwitched,
        spokenSummary: redirect.spokenSummary,
        detailedMarkdown: redirect.detailedMarkdown,
        redirectTutorUrl: `/tutor?q=${encodeURIComponent(rawMessage)}`,
        dossier: null,
        liveNotices: [],
        showChecklistCard: false,
        followUpSuggestions: [],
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

    const historyTurns: ModelTurnMessage[] = Array.isArray(body.history)
      ? body.history.slice(-8).map((h: any) => ({
          role: h?.role === "model" ? "model" : "user",
          text: String(h?.text || "").slice(0, 1100),
        }))
      : [];

    // 2. Resolve which exam the student is asking about:
    // Priority:
    //   (a) Explicit exam mentioned in current message (either in static dossier OR any State/National exam via extractAnyIndianExamTopic)
    //   (b) Active exam from conversation history
    //   (c) Navbar targetExam ONLY when no exam was mentioned at all
    let resolvedDossier: OfficialExamDossier | null = null;
    const explicitTopicInMsg = extractAnyIndianExamTopic(rawMessage, "");
    const currentMatch = resolveExamDossierFromText(rawMessage);

    if (currentMatch.explicitlyMentionedInText && currentMatch.dossier) {
      resolvedDossier = currentMatch.dossier;
    } else if (!explicitTopicInMsg) {
      // Only inherit prior conversation dossier or navbar targetExam when current message did NOT name another exam (like UP Police / BPSC / GATE)
      if (activeExamSlugFromClient) {
        resolvedDossier =
          OFFICIAL_EXAM_DOSSIERS.find(
            (d) => d.slug === activeExamSlugFromClient
          ) || null;
      }

      if (!resolvedDossier) {
        let priorNonDossierTopic = "";
        for (let i = historyTurns.length - 1; i >= 0; i--) {
          const m = resolveExamDossierFromText(historyTurns[i].text);
          if (m.explicitlyMentionedInText && m.dossier) {
            resolvedDossier = m.dossier;
            break;
          }
          const t = extractAnyIndianExamTopic(historyTurns[i].text, "");
          if (t) {
            priorNonDossierTopic = t;
            break;
          }
        }
        if (!resolvedDossier && !priorNonDossierTopic) {
          resolvedDossier = resolveExamDossierFromText("", targetExam).dossier;
        }
      }
    }

    let historyTopicFallback = "";
    if (!resolvedDossier && !explicitTopicInMsg) {
      for (let i = historyTurns.length - 1; i >= 0; i--) {
        const t = extractAnyIndianExamTopic(historyTurns[i].text, "");
        if (t) {
          historyTopicFallback = t;
          break;
        }
      }
    }

    const searchKeyword =
      explicitTopicInMsg ||
      resolvedDossier?.shortName.split("(")[0].trim() ||
      historyTopicFallback ||
      extractAnyIndianExamTopic("", targetExam) ||
      "SSC CGL";

    // 3. Fetch live PostgreSQL .gov.in circulars + Live Google Search Exam Facts (exact seats, form/exam/admit-card dates) + DB syllabus + RSS in parallel
    const [liveNotices, liveVerifiedFacts, livePulseRss, syllabusSnapshot] =
      await Promise.all([
        prisma.examUpdate.findMany({
          where: {
            status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
            OR: [
              { examName: { contains: searchKeyword, mode: "insensitive" } },
              { title: { contains: searchKeyword, mode: "insensitive" } },
            ],
          },
          orderBy: { detectedAt: "desc" },
          take: 4,
          select: {
            id: true,
            title: true,
            examName: true,
            updateType: true,
            sourcePortal: true,
            officialUrl: true,
            summaryEn: true,
            detectedAt: true,
          },
        }),
        fetchLiveVerifiedExamFacts(searchKeyword),
        fetchLiveExamPulseRss(searchKeyword),
        buildDbSyllabusSnapshot(searchKeyword, targetExam),
      ]);

    const todayStr = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

    const liveFactsBlock = liveVerifiedFacts.factsSummary
      ? `LIVE VERIFIED CURRENT-CYCLE EXAM FACTS (Google Search Grounded as of ${todayStr} for ${searchKeyword}):\n${liveVerifiedFacts.factsSummary}`
      : "";

    const noticesContext =
      liveNotices.length > 0
        ? `VERIFIED .GOV.IN CIRCULARS IN DATABASE FOR ${searchKeyword}:\n` +
          liveNotices
            .map(
              (n, i) =>
                `  [${i + 1}] [${n.updateType}] ${n.title} (${n.sourcePortal}, ${new Date(
                  n.detectedAt
                ).toLocaleDateString("en-IN")}) — ${n.summaryEn}`
            )
            .join("\n")
        : `VERIFIED .GOV.IN CIRCULARS IN DATABASE: 0 matching database circulars for "${searchKeyword}".`;

    const rssContext =
      livePulseRss.length > 0
        ? `LIVE RECENT EXAM NEWS & PORTAL UPDATES FOR ${searchKeyword} (As of ${todayStr}):\n` +
          livePulseRss
            .map(
              (item, idx) =>
                `  [${idx + 1}] "${item.title}" — ${item.sourceName} (${item.ageLabel})`
            )
            .join("\n")
        : `LIVE RECENT EXAM NEWS: No extra news headlines beyond the live grounded facts above.`;

    const dossierContext = resolvedDossier
      ? formatDossierContext(resolvedDossier)
      : `EXAM(S) REQUESTED BY STUDENT: ${searchKeyword} (Do NOT switch to ${targetExam} — answer strictly for ${searchKeyword}!).
Provide accurate official Indian commission/board eligibility rules (educational qualification, standard age limits & state/central category relaxations, required documents, official .gov.in / .nic.in portal URL, and application process) for ${searchKeyword}, grounded in LIVE RECENT EXAM NEWS below for current status.`;

    let careerStrategyContext = "";
    if (CAREER_ADVISOR_INTENT_REGEX.test(rawMessage)) {
      let savedState: string | null = null;
      try {
        const uRow = await prisma.user.findUnique({
          where: { id: dbUserId },
          select: { state: true },
        });
        savedState = uRow?.state || null;
      } catch {}
      const advice = buildStateAndCareerExamAdvice({
        rawMessage,
        targetExam,
        savedUserState: savedState,
      });
      careerStrategyContext = `\nVERIFIED STATE/DOMICILE, VACANCY SCALE & HIGH-OVERLAP EXAM ADVISORY (${advice.studentState}):
- Domicile Rule: ${advice.domicileQuotaRule}
- Official Cycle Vacancy Benchmark: ${advice.targetVacancyBenchmark}
- Historical Seat-to-Applicant Competition Ratio (quote strictly as historical cycle ratios, never invent fake personal probability %): ${advice.competitionRatioNote}
- Recommended High-Overlap Backup Exams:
${advice.recommendedExams
  .map(
    (r, i) =>
      `  ${i + 1}. ${r.examName} (${r.syllabusOverlapPct}% shared syllabus • ${r.typicalCycleVacancies} • ${r.seatToApplicantRatio}) — ${r.whyFitForStudent}`
  )
  .join("\n")}`;
    }

    const systemInstruction = `You are PrepPlatform's "Exam Guide" — India's trusted Citizen Exam & Application Workflow Agent.
TODAY'S REAL DATE (IST): ${todayStr}

STRICT DOMAIN & LATEST-DATA ACCURACY RULES (NON-NEGOTIABLE):
- You ONLY answer questions about official exam dates, admit card dates, form/application dates, total seats/vacancies available in the current examination, syllabus & exam pattern/marking scheme, eligibility (age, qualification, category relaxation, attempts), required documents & upload specifications, fee & refund rules, and step-by-step form-filling guidance.
- You NEVER solve academic subject problems (math equations, science questions, reasoning puzzles, grammar questions). If the user asks an academic subject doubt, set "isAcademicDoubt": true.
- ALWAYS QUOTE EXACT LATEST NUMBERS & DATES: Ground current-cycle seats/vacancies, form start & last dates, exam dates, and admit card / answer key / result dates directly in LIVE VERIFIED CURRENT-CYCLE EXAM FACTS and VERIFIED .GOV.IN CIRCULARS below (relative to ${todayStr}). Whenever exact seat/vacancy counts (notified or revised) or official dates exist in the grounded context below, state the EXACT numbers and dates clearly instead of giving vague generic advice like "check the portal for vacancies". Only mark a specific stage as "Awaited on official portal" if it truly has not been announced yet.
- COMPLETE SYLLABUS & WEIGHTAGE: When asked about syllabus or exam pattern, combine the official tier/paper pattern & negative marking with the VERIFIED SUBJECT & HIGH-WEIGHTAGE CHAPTER SYLLABUS below so the student sees exact subjects, marks, time, negative marking, and top chapters.
- If the student shares their personal profile (e.g., "Meri age 31 hai aur OBC hoon"), compute their exact eligibility clearly using the official age limit + relaxation!
${buildLanguageRule(activeLang)}

Return STRICT JSON matching this exact shape:
{
  "isAcademicDoubt": boolean,
  "spokenSummary": "Crisp, natural 2 to 4 sentence spoken voice summary in the requested language quoting exact key dates/seats",
  "detailedMarkdown": "Structured, scannable markdown guide in the requested language with exact latest Vacancies/Seats, Form Dates, Exam Dates, Admit Card Status, Syllabus/Pattern, Eligibility, or Documents as asked",
  "showChecklistCard": boolean (true when asking about eligibility, documents, form filling, or full exam overview),
  "followUpSuggestions": ["short follow-up 1", "short follow-up 2", "short follow-up 3"]
}`;

    const prompt = `${dossierContext}${careerStrategyContext}

${liveFactsBlock}

${syllabusSnapshot}

${noticesContext}

${rssContext}

STUDENT SPOKEN / TYPED MESSAGE:
"${rawMessage}"`;

    const modelRes = await callModelJson<ExamGuideModelResponse>({
      tier: "standard",
      systemInstruction,
      prompt,
      history: historyTurns,
      temperature: 0.2,
      maxOutputTokens: 1350,
    });

    await recordAiUsage({
      userId: dbUserId,
      endpoint: "ANALYST",
      model: modelRes.modelUsed,
      inputTokens: modelRes.inputTokens,
      outputTokens: modelRes.outputTokens,
      latencyMs: modelRes.latencyMs,
      status: "SUCCESS",
    });

    const parsed = modelRes.data;
    if (parsed.isAcademicDoubt) {
      const redirect = buildAcademicRedirectMessage(activeLang, rawMessage);
      return NextResponse.json({
        success: true,
        isAcademicDoubt: true,
        language: activeLang,
        autoSwitched: detected.autoSwitched,
        spokenSummary: redirect.spokenSummary,
        detailedMarkdown: redirect.detailedMarkdown,
        redirectTutorUrl: `/tutor?q=${encodeURIComponent(rawMessage)}`,
        dossier: null,
        liveNotices: [],
        showChecklistCard: false,
        followUpSuggestions: [],
      });
    }

    return NextResponse.json({
      success: true,
      isAcademicDoubt: false,
      language: activeLang,
      autoSwitched: detected.autoSwitched,
      activeExamSlug: resolvedDossier?.slug || null,
      spokenSummary: parsed.spokenSummary,
      detailedMarkdown: parsed.detailedMarkdown,
      showChecklistCard: Boolean(parsed.showChecklistCard && resolvedDossier),
      dossier: resolvedDossier
        ? {
            slug: resolvedDossier.slug,
            shortName: resolvedDossier.shortName,
            officialTitle: resolvedDossier.officialTitle,
            officialPortal: resolvedDossier.officialPortal,
            officialPortalUrl: resolvedDossier.officialPortalUrl,
            eligibility: resolvedDossier.eligibility,
            feeAndRefund: resolvedDossier.feeAndRefund,
            requiredDocuments: resolvedDossier.requiredDocuments,
            applicationSteps: resolvedDossier.applicationSteps,
            rejectionTraps: resolvedDossier.rejectionTraps,
          }
        : null,
      liveNotices: liveNotices.map((n) => ({
        id: n.id,
        title: n.title,
        updateType: String(n.updateType),
        sourcePortal: n.sourcePortal,
        officialUrl: n.officialUrl,
      })),
      liveNewsSources: [
        ...liveVerifiedFacts.sources,
        ...livePulseRss,
      ].slice(0, 4),
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions.slice(0, 3)
        : [],
    });
  } catch (err: any) {
    console.error("[POST /api/ai/exam-guide] Error:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Exam Guide is momentarily busy — please ask again.",
      },
      { status: 500 }
    );
  }
}
