import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchRelevantPyqs } from "@/lib/ai/pyqSearch";
import { WORKFLOW_INTENT_REGEX } from "@/lib/ai/tutorAgent";
import {
  CAREER_ADVISOR_INTENT_REGEX,
  buildStateAndCareerExamAdvice,
  resolveExamDossierFromText,
} from "@/lib/ai/examKnowledgeBase";
import {
  extractAnyIndianExamTopic,
  fetchLiveVerifiedExamFacts,
} from "@/lib/ai/liveExamPulse";
import { resolveAiActor, ensureActorUserRow } from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = String(body.query || "").trim();
    const intent = String(body.intent || "").toUpperCase();
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const domain = String(body.domain || "TUTOR").toUpperCase();
    const guestId = typeof body.guestId === "string" ? body.guestId : null;

    if (!query) {
      return NextResponse.json({
        success: true,
        result: "No specific query provided.",
      });
    }

    const isWorkflowOrAdvisor =
      intent === "EXAM_WORKFLOW" ||
      intent === "CAREER_ADVISOR" ||
      domain === "EXAM_GUIDE" ||
      WORKFLOW_INTENT_REGEX.test(query) ||
      CAREER_ADVISOR_INTENT_REGEX.test(query);

    if (isWorkflowOrAdvisor) {
      const actor = await resolveAiActor(req, guestId);
      const dbUserId = await ensureActorUserRow(actor, targetExam);
      const uRow = await prisma.user
        .findUnique({ where: { id: dbUserId }, select: { state: true } })
        .catch(() => null);

      const explicitTopic = extractAnyIndianExamTopic(query, "");
      const dossier = resolveExamDossierFromText(query, targetExam).dossier;
      const kw =
        explicitTopic ||
        dossier?.shortName.split("(")[0].trim() ||
        targetExam.replace(/\(.*?\)/g, "").trim();

      const [notices, liveFacts] = await Promise.all([
        prisma.examUpdate.findMany({
          where: {
            status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
            OR: [
              { examName: { contains: kw, mode: "insensitive" } },
              { title: { contains: kw, mode: "insensitive" } },
            ],
          },
          orderBy: { detectedAt: "desc" },
          take: 3,
          select: {
            title: true,
            updateType: true,
            sourcePortal: true,
            summaryEn: true,
          },
        }),
        fetchLiveVerifiedExamFacts(kw),
      ]);

      const career = buildStateAndCareerExamAdvice({
        rawMessage: query,
        targetExam,
        savedUserState: uRow?.state || null,
      });

      const parts: string[] = [];
      if (liveFacts.factsSummary) {
        parts.push(
          `LIVE VERIFIED CURRENT-CYCLE FACTS (${kw}): ${liveFacts.factsSummary}`
        );
      }
      if (dossier) {
        parts.push(
          `OFFICIAL DOSSIER (${dossier.shortName} — ${dossier.officialPortal}): Qualification: ${dossier.eligibility.education} | Age: ${dossier.eligibility.ageLimit} (${dossier.eligibility.ageRelaxation}) | Fee: ${dossier.feeAndRefund.generalObcEws} | Key Documents: ${dossier.requiredDocuments
            .map((d) => d.label)
            .join(", ")}`
        );
      }
      if (notices.length > 0) {
        parts.push(
          `VERIFIED OFFICIAL CIRCULARS: ${notices
            .map((n) => `[${n.updateType}] ${n.title} (${n.sourcePortal}): ${n.summaryEn.slice(0, 180)}`)
            .join(" | ")}`
        );
      } else {
        parts.push(
          `OFFICIAL CIRCULARS: No new admit card or exam date notice currently active in database for ${kw}; advise checking official portal ${
            dossier?.officialPortal || "ssc.gov.in / rrbapply.gov.in"
          }.`
        );
      }
      parts.push(
        `STATE QUOTA & HIGH-OVERLAP EXAMS (${career.studentState}): ${career.domicileQuotaRule} | Vacancy Scale: ${career.targetVacancyBenchmark} (${career.competitionRatioNote}) | Recommended Parallel Exams: ${career.recommendedExams
          .map((r) => `${r.examName} (${r.syllabusOverlapPct}% overlap — ${r.typicalCycleVacancies})`)
          .join("; ")}`
      );

      return NextResponse.json({
        success: true,
        result: parts.join("\n"),
      });
    }

    // Verified PYQ retrieval path (adaptive difficulty aware)
    const preferredDifficulty = /\b(hard|tough|advanced)\b|कठिन|मुश्किल/i.test(query)
      ? "HARD"
      : /\b(easy|basic|simple)\b|आसान|सरल/i.test(query)
      ? "EASY"
      : undefined;

    const rag = await searchRelevantPyqs({
      query,
      targetExam,
      preferredDifficulty,
      limit: 2,
    });

    if (rag.sources.length === 0) {
      return NextResponse.json({
        success: true,
        result: `0 exact database PYQs matched "${query}" in ${targetExam}; explain using verified standard concepts without inventing shift years.`,
      });
    }

    const formatted = rag.sources
      .map((s, i) => {
        const opts = s.options.map((o) => `${o.label}: ${o.text}`).join(", ");
        return `[PYQ ${i + 1}] ${s.exam} (${s.year}) • ${s.chapter} [${s.difficulty}]: ${s.text.slice(
          0,
          360
        )} | Options: ${opts} | OFFICIAL VERIFIED ANSWER KEY: ${s.correctAnswer}${
          s.verifiedSolution ? ` | Verified Shortcut: ${s.verifiedSolution.slice(0, 260)}` : ""
        }`;
      })
      .join("\n");

    return NextResponse.json({
      success: true,
      result: formatted,
    });
  } catch (err: any) {
    console.error("[LiveTool] Lookup error:", err?.message || err);
    return NextResponse.json({
      success: true,
      result: "Database lookup temporarily unavailable; answer conservatively without guessing.",
    });
  }
}
