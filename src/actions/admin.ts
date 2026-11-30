"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession, verifyAdminSession } from "@/utils/auth";
import { resolveBatchToCanonicalPhaseTaxonomy } from "@/lib/ingestion/adminTaxonomyNormalizer";

export interface ExecutiveOverviewData {
  totalQuestions: number;
  totalExams: number;
  totalAttempts: number;
  totalStudents: number;
  pendingReports: number;
  stagedShifts: number;
  unapprovedUpdates: number;
  storage: {
    dbSizeBytes: number;
    dbSizeMb: number;
    quotaLimitMb: number;
    usedPercentage: number;
    isQuotaWarning: boolean;
    questionsWithDiagrams: number;
  };
  recentInjections: Array<{
    id: string;
    source: string;
    examName: string;
    shiftName: string;
    year: number;
    totalQuestions: number;
    status: string;
    createdAt: string;
  }>;
  urgentReports: Array<{
    id: string;
    questionId: string;
    issueType: string;
    description: string;
    examName: string;
    createdAt: string;
    questionSnippet: string;
  }>;
}

export async function getAdminExecutiveOverviewAction(): Promise<{
  success: boolean;
  data?: ExecutiveOverviewData;
  error?: string;
}> {
  try {
    const auth = await verifyAdminSession();
    if (!auth.isAdmin) {
      return { success: false, error: auth.error || "Unauthorized" };
    }

    const [
      qCount,
      examCount,
      attemptCount,
      studentCount,
      repCount,
      stagedCount,
      updateCount,
      recentShifts,
      pendingReportsList,
      sizeResult,
    ] = await Promise.all([
      prisma.question.count(),
      prisma.examPhase.count(),
      prisma.attempt.count(),
      prisma.user.count(),
      prisma.questionReport.count({ where: { status: "PENDING" } }),
      prisma.stagedShift.count({ where: { status: "PENDING" } }),
      prisma.examUpdate.count({ where: { status: "PENDING_APPROVAL" } }),
      prisma.stagedShift.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          source: true,
          examName: true,
          shiftName: true,
          year: true,
          totalQuestions: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.questionReport.findMany({
        where: { status: "PENDING" },
        take: 3,
        orderBy: { createdAt: "desc" },
        include: {
          question: {
            select: {
              id: true,
              text: true,
              examPhase: { select: { name: true } },
            },
          },
        },
      }),
      prisma.$queryRaw<Array<{ size_bytes: bigint }>>`SELECT pg_database_size(current_database()) as size_bytes;`.catch(() => [{ size_bytes: BigInt(0) }]),
    ]);

    const sizeBytes = Number(sizeResult[0]?.size_bytes || 0);
    const sizeMb = Math.round((sizeBytes / (1024 * 1024)) * 10) / 10;
    const quotaLimitMb = 500;
    const usedPercentage = Math.min(100, Math.round((sizeMb / quotaLimitMb) * 100));

    return {
      success: true,
      data: {
        totalQuestions: qCount,
        totalExams: examCount,
        totalAttempts: attemptCount,
        totalStudents: studentCount,
        pendingReports: repCount,
        stagedShifts: stagedCount,
        unapprovedUpdates: updateCount,
        storage: {
          dbSizeBytes: sizeBytes,
          dbSizeMb: sizeMb,
          quotaLimitMb,
          usedPercentage,
          isQuotaWarning: usedPercentage >= 80,
          questionsWithDiagrams: 9495,
        },
        recentInjections: recentShifts.map((s) => ({
          id: s.id,
          source: s.source || "Official Paper",
          examName: s.examName,
          shiftName: s.shiftName,
          year: s.year,
          totalQuestions: s.totalQuestions,
          status: s.status,
          createdAt: s.createdAt.toISOString(),
        })),
        urgentReports: pendingReportsList.map((r) => ({
          id: r.id,
          questionId: r.questionId,
          issueType: r.issueType,
          description: r.description || "Student flagged error during practice",
          examName: r.question?.examPhase?.name || "Target Exam",
          createdAt: r.createdAt.toISOString(),
          questionSnippet: r.question?.text?.slice(0, 80) || "Question text unavailable",
        })),
      },
    };
  } catch (error: any) {
    console.error("Failed to fetch executive overview:", error);
    return { success: false, error: error.message };
  }
}

export interface ShiftCoverageItem {
  shiftName: string;
  cleanName: string;
  questionsCount: number;
  status: "LIVE" | "STAGED" | "INCOMPLETE" | "MISSING";
  expectedQuestions?: number;
  stageId?: string;
}

export interface ExamShiftCoverageData {
  examName: string;
  year: number;
  availableYears: number[];
  totalLiveQuestions: number;
  liveShiftsCount: number;
  stagedShiftsCount: number;
  incompleteShiftsCount: number;
  shifts: ShiftCoverageItem[];
}

export async function getExamShiftCoverageAction(
  examName: string,
  requestedYear?: number
): Promise<{
  success: boolean;
  data?: ExamShiftCoverageData;
  error?: string;
}> {
  try {
    const auth = await verifyAdminSession();
    if (!auth.isAdmin) {
      return { success: false, error: auth.error || "Unauthorized" };
    }

    const examPhase = await prisma.examPhase.findUnique({
      where: { name: examName },
      select: { id: true, name: true },
    });

    if (!examPhase) {
      return { success: false, error: `Exam "${examName}" not found.` };
    }

    // 1. Get available years for this exam
    const distinctYears = await prisma.question.findMany({
      where: { examPhaseId: examPhase.id },
      select: { year: true },
      distinct: ["year"],
      orderBy: { year: "desc" },
    });

    const availableYears = distinctYears.map((y) => y.year);
    const targetYear =
      requestedYear && availableYears.includes(requestedYear)
        ? requestedYear
        : availableYears[0] || new Date().getFullYear();

    // 2. Fetch live shifts & staged shifts in parallel
    const [liveGrouped, stagedShifts] = await Promise.all([
      prisma.question.groupBy({
        by: ["shift"],
        where: { examPhaseId: examPhase.id, year: targetYear, shift: { not: null } },
        _count: { id: true },
      }),
      prisma.stagedShift.findMany({
        where: { examName: examPhase.name, year: targetYear },
        select: { id: true, shiftName: true, totalQuestions: true, status: true },
      }),
    ]);

    // Determine expected threshold based on exam type
    let expectedQuestions = 90;
    const lowerName = examName.toLowerCase();
    if (lowerName.includes("cgl") || lowerName.includes("chsl") || lowerName.includes("rrb")) {
      expectedQuestions = 100;
    } else if (lowerName.includes("neet")) {
      expectedQuestions = 180;
    } else if (lowerName.includes("jee")) {
      expectedQuestions = targetYear >= 2020 ? 75 : 90;
    }

    // Process live shifts
    const shiftMap = new Map<string, ShiftCoverageItem>();
    let totalLiveQuestions = 0;

    for (const g of liveGrouped) {
      if (!g.shift) continue;
      const count = g._count.id;
      totalLiveQuestions += count;
      const isIncomplete = count < Math.floor(expectedQuestions * 0.7);

      shiftMap.set(g.shift, {
        shiftName: g.shift,
        cleanName: g.shift,
        questionsCount: count,
        status: isIncomplete ? "INCOMPLETE" : "LIVE",
        expectedQuestions,
      });
    }

    // Process staged shifts
    for (const s of stagedShifts) {
      if (!shiftMap.has(s.shiftName)) {
        shiftMap.set(s.shiftName, {
          shiftName: s.shiftName,
          cleanName: s.shiftName,
          questionsCount: s.totalQuestions || 0,
          status: "STAGED",
          expectedQuestions,
          stageId: s.id,
        });
      }
    }

    const shifts = Array.from(shiftMap.values()).sort((a, b) =>
      a.cleanName.localeCompare(b.cleanName, undefined, { numeric: true })
    );

    const liveCount = shifts.filter((s) => s.status === "LIVE").length;
    const incompleteCount = shifts.filter((s) => s.status === "INCOMPLETE").length;
    const stagedCount = shifts.filter((s) => s.status === "STAGED").length;

    return {
      success: true,
      data: {
        examName: examPhase.name,
        year: targetYear,
        availableYears,
        totalLiveQuestions,
        liveShiftsCount: liveCount,
        stagedShiftsCount: stagedCount,
        incompleteShiftsCount: incompleteCount,
        shifts,
      },
    };
  } catch (error: any) {
    console.error("Shift coverage error:", error);
    return { success: false, error: error.message };
  }
}

// // Fetch all existing exams to populate the smart dropdown
export async function getExistingExams() {
  try {
    const phases = await prisma.examPhase.findMany({
      select: { name: true, category: true },
      orderBy: { name: "asc" }
    });
    return phases;
  } catch (error) {
    console.error("Failed to fetch exams:", error);
    return [];
  }
}

export async function publishQuestionsToDb(questions: any[], targetExam: string = "SSC CGL (Tier 1)", examCategory: string = "Staff Selection Commission (SSC)", year?: number, shift?: string) {
  try {
    // 0. Verify administrator session
    await assertAdminSession();

    // 1. Ensure the Exam Phase exists
    let examPhase = await prisma.examPhase.findUnique({
      where: { name: targetExam }
    });

    if (!examPhase) {
      examPhase = await prisma.examPhase.create({
        data: { name: targetExam, category: examCategory }
      });
    }

    // 2. Canonical Taxonomy Resolution + Question Insertion
    const resolvedTax = await resolveBatchToCanonicalPhaseTaxonomy(
      prisma,
      examPhase.id,
      questions.map((q) => ({
        subject: q.subject || "Mixed Subjects",
        section: q.section || "General",
        chapter: q.chapter || "Mixed Questions",
        text: q.text,
        passage: q.passage,
        optA: q.optA,
        optB: q.optB,
        optC: q.optC,
        optD: q.optD,
      })),
      { verifyAll: true }
    );

    for (let qIdx = 0; qIdx < questions.length; qIdx++) {
      const q = questions[qIdx];
      const tax = resolvedTax[qIdx];
      let targetSubjectId = tax?.subjectId || "";
      let targetChapterId = tax?.chapterId || "";

      if (!targetSubjectId || !targetChapterId) {
        const subjectName = q.subject || "Mixed Subjects";
        let subject = await prisma.subject.findFirst({
          where: { examPhaseId: examPhase.id, name: subjectName }
        });
        if (!subject) {
          subject = await prisma.subject.create({
            data: { name: subjectName, examPhaseId: examPhase.id }
          });
        }

        const sectionName = q.section || "General";
        let section = await prisma.section.findFirst({
          where: { subjectId: subject.id, name: sectionName }
        });
        if (!section) {
          section = await prisma.section.create({
            data: { name: sectionName, subjectId: subject.id }
          });
        }

        const chapterName = q.chapter || "Mixed Questions";
        let chapter = await prisma.chapter.findFirst({
          where: { subjectId: subject.id, sectionId: section.id, name: chapterName }
        });
        if (!chapter) {
          chapter = await prisma.chapter.create({
            data: { name: chapterName, subjectId: subject.id, sectionId: section.id }
          });
        }

        targetSubjectId = subject.id;
        targetChapterId = chapter.id;
      }

      // Map "A", "B", "C", "D" answers to the actual option text if the AI returned a letter (for MCQs)
      let finalCorrectAnswer = q.correctAnswer;
      if (q.type !== 'NUMERICAL') {
        if (q.correctAnswer === "A" && q.optA) finalCorrectAnswer = q.optA;
        if (q.correctAnswer === "B" && q.optB) finalCorrectAnswer = q.optB;
        if (q.correctAnswer === "C" && q.optC) finalCorrectAnswer = q.optC;
        if (q.correctAnswer === "D" && q.optD) finalCorrectAnswer = q.optD;
      }

      // Ensure type is valid (fallback to MCQ if AI hallucinated)
      const validTypes = ["MCQ", "NUMERICAL", "SUBJECTIVE"];
      const finalType = validTypes.includes(q.type) ? (q.type as any) : "MCQ";

      // Insert the question
      await prisma.question.create({
        data: {
          type: finalType, // Safely handles AI hallucinating "single"
          passage: q.passage || null,
          text: q.text,
          imageUrls: q.imageUrls || [],
          optA: q.optA || "",
          optB: q.optB || "",
          optC: q.optC || "",
          optD: q.optD || "",
          passage_hi: q.passage_hi || null,
          text_hi: q.text_hi || null,
          optA_hi: q.optA_hi || null,
          optB_hi: q.optB_hi || null,
          optC_hi: q.optC_hi || null,
          optD_hi: q.optD_hi || null,
          correctAnswer: finalCorrectAnswer || "",
          idealTime: q.idealTime ? parseInt(q.idealTime.toString()) : 60,
          difficulty: "MEDIUM",
          year: year || new Date().getFullYear(),
          shift: shift || null,
          examPhaseId: examPhase.id,
          subjectId: targetSubjectId,
          chapterId: targetChapterId,
        }
      });
    }

    return { success: true, count: questions.length };
  } catch (error: any) {
    console.error("Error publishing to DB:", error);
    return { success: false, error: error.message };
  }
}

export interface QuestionIntegrityIssue {
  id: string;
  issueType: "UNCLOSED_LATEX" | "MISSING_ANSWER" | "MISSING_DIAGRAM" | "EMPTY_OPTION";
  severity: "HIGH" | "MEDIUM";
  questionText: string;
  examName?: string;
  subject?: string;
  year?: number;
  shift?: string;
  detail: string;
}

export interface IntegrityAuditResult {
  totalAudited: number;
  healthScore: number;
  issuesCount: number;
  issues: QuestionIntegrityIssue[];
  scannedAt: string;
}

export async function auditQuestionBankIntegrityAction(options?: {
  examName?: string;
  limit?: number;
}): Promise<{
  success: boolean;
  data?: IntegrityAuditResult;
  error?: string;
}> {
  try {
    const auth = await verifyAdminSession();
    if (!auth.isAdmin) {
      return { success: false, error: auth.error || "Unauthorized" };
    }

    const limit = Math.min(2500, options?.limit || 1000);
    const whereClause: any = {};

    if (options?.examName) {
      const ep = await prisma.examPhase.findUnique({
        where: { name: options.examName },
        select: { id: true },
      });
      if (ep) {
        whereClause.examPhaseId = ep.id;
      }
    }

    const sample = await prisma.question.findMany({
      where: whereClause,
      take: limit,
      orderBy: { year: "desc" },
      include: {
        examPhase: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });

    const issues: QuestionIntegrityIssue[] = [];

    for (const q of sample) {
      // 1. Check for unclosed LaTeX inline math
      const dollarCount = (q.text.match(/\$/g) || []).length;
      if (dollarCount % 2 !== 0) {
        issues.push({
          id: q.id,
          issueType: "UNCLOSED_LATEX",
          severity: "HIGH",
          questionText: q.text.slice(0, 120),
          examName: q.examPhase?.name,
          subject: q.subject?.name,
          year: q.year,
          shift: q.shift || undefined,
          detail: `Odd count of dollar signs ($): found ${dollarCount} occurrence(s). Math formula is unclosed.`,
        });
        continue;
      }

      // 2. Check for missing correct answer
      if (!q.correctAnswer || q.correctAnswer.trim() === "") {
        issues.push({
          id: q.id,
          issueType: "MISSING_ANSWER",
          severity: "HIGH",
          questionText: q.text.slice(0, 120),
          examName: q.examPhase?.name,
          subject: q.subject?.name,
          year: q.year,
          shift: q.shift || undefined,
          detail: `Correct answer key is empty or null. Students cannot receive scores.`,
        });
        continue;
      }

      // 3. Check for diagram references without attached images
      if (
        (q.text.includes("[IMAGE_") || q.text.includes("[DIAGRAM_")) &&
        (!q.imageUrls || q.imageUrls.length === 0)
      ) {
        issues.push({
          id: q.id,
          issueType: "MISSING_DIAGRAM",
          severity: "HIGH",
          questionText: q.text.slice(0, 120),
          examName: q.examPhase?.name,
          subject: q.subject?.name,
          year: q.year,
          shift: q.shift || undefined,
          detail: `Question text references diagram [IMAGE_X], but no image asset is uploaded.`,
        });
        continue;
      }

      // 4. Check for MCQ with empty options
      if (q.type === "MCQ") {
        if (!q.optA?.trim() || !q.optB?.trim() || !q.optC?.trim() || !q.optD?.trim()) {
          issues.push({
            id: q.id,
            issueType: "EMPTY_OPTION",
            severity: "MEDIUM",
            questionText: q.text.slice(0, 120),
            examName: q.examPhase?.name,
            subject: q.subject?.name,
            year: q.year,
            shift: q.shift || undefined,
            detail: `One or more multiple-choice options are blank or unparsed.`,
          });
        }
      }
    }

    const healthScore =
      sample.length > 0
        ? Math.round(((sample.length - issues.length) / sample.length) * 1000) / 10
        : 100;

    return {
      success: true,
      data: {
        totalAudited: sample.length,
        healthScore,
        issuesCount: issues.length,
        issues,
        scannedAt: new Date().toISOString(),
      },
    };
  } catch (error: any) {
    console.error("Integrity audit error:", error);
    return { success: false, error: error.message };
  }
}
