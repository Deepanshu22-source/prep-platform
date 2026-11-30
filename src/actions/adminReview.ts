"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession } from "@/utils/auth";
import { revalidatePath } from "next/cache";
import { StagedShiftStatus, StagedQuestionStatus, QuestionType, Difficulty } from "@prisma/client";
import { resolveBatchToCanonicalPhaseTaxonomy } from "@/lib/ingestion/adminTaxonomyNormalizer";

export interface StagedShiftSummary {
  id: string;
  examName: string;
  category: string;
  year: number;
  shiftName: string;
  totalQuestions: number;
  status: StagedShiftStatus;
  source: string | null;
  notes: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  flaggedCount: number;
  numericalCount: number;
  mcqCount: number;
}

/**
 * Fetch all staged shifts with aggregated quality metrics
 */
export async function getStagedShiftsAction(): Promise<{ success: boolean; shifts: StagedShiftSummary[]; error?: string }> {
  try {
    await assertAdminSession();

    const shifts = await prisma.stagedShift.findMany({
      include: {
        questions: {
          select: {
            id: true,
            isFlagged: true,
            type: true,
          },
        },
      },
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    });

    const formatted: StagedShiftSummary[] = shifts.map((s) => ({
      id: s.id,
      examName: s.examName,
      category: s.category,
      year: s.year,
      shiftName: s.shiftName,
      totalQuestions: s.questions.length,
      status: s.status,
      source: s.source,
      notes: s.notes,
      publishedAt: s.publishedAt,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      flaggedCount: s.questions.filter((q) => q.isFlagged).length,
      numericalCount: s.questions.filter((q) => q.type === QuestionType.NUMERICAL).length,
      mcqCount: s.questions.filter((q) => q.type === QuestionType.MCQ).length,
    }));

    return { success: true, shifts: formatted };
  } catch (err: any) {
    console.error("[adminReview] getStagedShiftsAction error:", err);
    return { success: false, shifts: [], error: err.message || "Failed to fetch staged shifts" };
  }
}

/**
 * Fetch full staged shift data including all questions
 */
export async function getStagedShiftDetailsAction(shiftId: string) {
  try {
    await assertAdminSession();

    const shift = await prisma.stagedShift.findUnique({
      where: { id: shiftId },
      include: {
        questions: {
          orderBy: [
            { questionNumber: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
    });

    if (!shift) {
      return { success: false, error: "Staged shift not found." };
    }

    return { success: true, shift };
  } catch (err: any) {
    console.error("[adminReview] getStagedShiftDetailsAction error:", err);
    return { success: false, error: err.message || "Failed to load shift details." };
  }
}

/**
 * Update an individual staged question's attributes
 */
export async function updateStagedQuestionAction(
  questionId: string,
  data: {
    text?: string;
    text_hi?: string | null;
    passage?: string | null;
    passage_hi?: string | null;
    optA?: string | null;
    optB?: string | null;
    optC?: string | null;
    optD?: string | null;
    optE?: string | null;
    optA_hi?: string | null;
    optB_hi?: string | null;
    optC_hi?: string | null;
    optD_hi?: string | null;
    optE_hi?: string | null;
    correctAnswer?: string;
    type?: QuestionType;
    subject?: string;
    chapter?: string;
    section?: string | null;
    idealTime?: number;
    difficulty?: Difficulty;
    isFlagged?: boolean;
    flagReason?: string | null;
    status?: StagedQuestionStatus;
  }
) {
  try {
    await assertAdminSession();

    const updated = await prisma.stagedQuestion.update({
      where: { id: questionId },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });

    return { success: true, question: updated };
  } catch (err: any) {
    console.error("[adminReview] updateStagedQuestionAction error:", err);
    return { success: false, error: err.message || "Failed to update staged question." };
  }
}

/**
 * Quick toggle flag on a staged question
 */
export async function toggleFlagStagedQuestionAction(
  questionId: string,
  isFlagged: boolean,
  flagReason?: string
) {
  try {
    await assertAdminSession();

    const updated = await prisma.stagedQuestion.update({
      where: { id: questionId },
      data: {
        isFlagged,
        flagReason: isFlagged ? flagReason || "Flagged for verification" : null,
        status: isFlagged ? StagedQuestionStatus.FLAGGED : StagedQuestionStatus.VERIFIED,
      },
    });

    return { success: true, question: updated };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to toggle flag." };
  }
}

/**
 * Delete a single staged question
 */
export async function deleteStagedQuestionAction(questionId: string) {
  try {
    await assertAdminSession();

    const deleted = await prisma.stagedQuestion.delete({
      where: { id: questionId },
      select: { stagedShiftId: true },
    });

    // Update total count
    const count = await prisma.stagedQuestion.count({
      where: { stagedShiftId: deleted.stagedShiftId },
    });
    await prisma.stagedShift.update({
      where: { id: deleted.stagedShiftId },
      data: { totalQuestions: count },
    });

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete question." };
  }
}

/**
 * Publish Staged Shift to Live Production Database
 * Copies all questions into live `Question` table, mapped to proper ExamPhase, Subject, Chapter
 */
export async function publishStagedShiftAction(shiftId: string) {
  try {
    await assertAdminSession();

    const shift = await prisma.stagedShift.findUnique({
      where: { id: shiftId },
      include: {
        questions: {
          orderBy: [
            { questionNumber: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
    });

    if (!shift) {
      return { success: false, error: "Staged shift not found." };
    }

    if (shift.questions.length === 0) {
      return { success: false, error: "Cannot publish an empty shift." };
    }

    // 1. Ensure ExamPhase exists
    let examPhase = await prisma.examPhase.findFirst({
      where: {
        OR: [
          { name: shift.examName },
          { name: { equals: shift.examName, mode: "insensitive" } },
        ],
      },
    });

    if (!examPhase) {
      examPhase = await prisma.examPhase.create({
        data: {
          name: shift.examName,
          category: shift.category || "Competitive Exams",
        },
      });
    }

    let publishedCount = 0;

    // 2. Canonical Taxonomy Resolution + Question Publish
    const resolvedTax = await resolveBatchToCanonicalPhaseTaxonomy(
      prisma,
      examPhase.id,
      shift.questions.map((q) => ({
        subject: q.subject?.trim() || "General",
        section: q.section?.trim() || "Section A",
        chapter: q.chapter?.trim() || "General Practice",
        text: q.text,
        passage: q.passage,
        optA: q.optA,
        optB: q.optB,
        optC: q.optC,
        optD: q.optD,
      })),
      { verifyAll: true }
    );

    for (let qIdx = 0; qIdx < shift.questions.length; qIdx++) {
      const q = shift.questions[qIdx];
      const tax = resolvedTax[qIdx];
      let targetSubjectId = tax?.subjectId || "";
      let targetSectionId = tax?.sectionId || null;
      let targetChapterId = tax?.chapterId || "";

      if (!targetSubjectId || !targetChapterId) {
        const subjectName = q.subject?.trim() || "General";
        let subject = await prisma.subject.findFirst({
          where: { examPhaseId: examPhase.id, name: subjectName },
        });
        if (!subject) {
          subject = await prisma.subject.create({
            data: { name: subjectName, examPhaseId: examPhase.id },
          });
        }

        const sectionName = q.section?.trim() || "Section A";
        let section = await prisma.section.findFirst({
          where: { subjectId: subject.id, name: sectionName },
        });
        if (!section) {
          section = await prisma.section.create({
            data: { name: sectionName, subjectId: subject.id },
          });
        }

        const chapterName = q.chapter?.trim() || "General Practice";
        let chapter = await prisma.chapter.findFirst({
          where: {
            subjectId: subject.id,
            name: chapterName,
          },
        });
        if (!chapter) {
          chapter = await prisma.chapter.create({
            data: {
              name: chapterName,
              subjectId: subject.id,
              sectionId: section.id,
            },
          });
        }

        targetSubjectId = subject.id;
        targetSectionId = section.id;
        targetChapterId = chapter.id;
      }

      // Resolve final answer
      // For numerical, preserve exact value string (e.g. "24")
      // For MCQ, preserve option text or mapped letter
      let finalCorrectAnswer = q.correctAnswer?.trim() || "";
      if (q.type === QuestionType.MCQ) {
        if (finalCorrectAnswer === "A" && q.optA) finalCorrectAnswer = q.optA;
        else if (finalCorrectAnswer === "B" && q.optB) finalCorrectAnswer = q.optB;
        else if (finalCorrectAnswer === "C" && q.optC) finalCorrectAnswer = q.optC;
        else if (finalCorrectAnswer === "D" && q.optD) finalCorrectAnswer = q.optD;
      }

      await prisma.question.create({
        data: {
          type: q.type,
          text: q.text,
          text_hi: q.text_hi,
          passage: q.passage,
          passage_hi: q.passage_hi,
          optA: q.type === QuestionType.NUMERICAL ? null : q.optA || "",
          optB: q.type === QuestionType.NUMERICAL ? null : q.optB || "",
          optC: q.type === QuestionType.NUMERICAL ? null : q.optC || "",
          optD: q.type === QuestionType.NUMERICAL ? null : q.optD || "",
          optA_hi: q.type === QuestionType.NUMERICAL ? null : q.optA_hi,
          optB_hi: q.type === QuestionType.NUMERICAL ? null : q.optB_hi,
          optC_hi: q.type === QuestionType.NUMERICAL ? null : q.optC_hi,
          optD_hi: q.type === QuestionType.NUMERICAL ? null : q.optD_hi,
          correctAnswer: finalCorrectAnswer,
          idealTime: q.idealTime || 60,
          difficulty: q.difficulty || Difficulty.MEDIUM,
          imageUrls: q.imageUrls || [],
          year: shift.year,
          shift: shift.shiftName,
          examPhaseId: examPhase.id,
          subjectId: targetSubjectId,
          sectionId: targetSectionId,
          chapterId: targetChapterId,
        },
      });

      publishedCount++;
    }

    // 3. Mark StagedShift as PUBLISHED
    await prisma.stagedShift.update({
      where: { id: shiftId },
      data: {
        status: StagedShiftStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });

    // Revalidate library and practice routes
    try {
      revalidatePath("/library");
      revalidatePath("/practice/custom");
      revalidatePath("/exam");
      revalidatePath("/admin/review");
    } catch {
      // Ignored when called outside Next.js request context
    }

    return {
      success: true,
      publishedCount,
      shiftName: shift.shiftName,
      examName: shift.examName,
    };
  } catch (err: any) {
    console.error("[adminReview] publishStagedShiftAction error:", err);
    return { success: false, error: err.message || "Failed to publish staged shift." };
  }
}

/**
 * Delete an entire staged shift
 */
export async function deleteStagedShiftAction(shiftId: string) {
  try {
    await assertAdminSession();

    await prisma.stagedShift.delete({
      where: { id: shiftId },
    });

    try {
      revalidatePath("/admin/review");
    } catch {
      // Ignored outside Next.js request context
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete shift." };
  }
}

/**
 * Stage shift data (called by ingestion engine or API)
 */
export async function stageShiftDataAction(
  meta: {
    examName: string;
    category: string;
    year: number;
    shiftName: string;
    source?: string;
    notes?: string;
  },
  questions: Array<{
    questionNumber?: number;
    type?: "MCQ" | "NUMERICAL" | "SUBJECTIVE";
    subject?: string;
    section?: string;
    chapter?: string;
    text: string;
    text_hi?: string | null;
    passage?: string | null;
    passage_hi?: string | null;
    optA?: string | null;
    optB?: string | null;
    optC?: string | null;
    optD?: string | null;
    optA_hi?: string | null;
    optB_hi?: string | null;
    optC_hi?: string | null;
    optD_hi?: string | null;
    correctAnswer: string;
    idealTime?: number;
    difficulty?: "EASY" | "MEDIUM" | "HARD";
    imageUrls?: string[];
    isFlagged?: boolean;
    flagReason?: string;
  }>
) {
  try {
    await assertAdminSession();

    // Check if shift already exists
    let existingShift = await prisma.stagedShift.findUnique({
      where: {
        examName_year_shiftName: {
          examName: meta.examName,
          year: meta.year,
          shiftName: meta.shiftName,
        },
      },
    });

    if (existingShift) {
      // Delete existing questions so we can refresh
      await prisma.stagedQuestion.deleteMany({
        where: { stagedShiftId: existingShift.id },
      });

      // Update meta
      existingShift = await prisma.stagedShift.update({
        where: { id: existingShift.id },
        data: {
          category: meta.category,
          source: meta.source || existingShift.source,
          notes: meta.notes || existingShift.notes,
          totalQuestions: questions.length,
          status: StagedShiftStatus.PENDING,
          updatedAt: new Date(),
        },
      });
    } else {
      existingShift = await prisma.stagedShift.create({
        data: {
          examName: meta.examName,
          category: meta.category,
          year: meta.year,
          shiftName: meta.shiftName,
          totalQuestions: questions.length,
          status: StagedShiftStatus.PENDING,
          source: meta.source || "OFFICIAL_INGESTION",
          notes: meta.notes || null,
        },
      });
    }

    // Insert staged questions
    const createdQuestions = await prisma.stagedQuestion.createMany({
      data: questions.map((q, idx) => ({
        stagedShiftId: existingShift!.id,
        questionNumber: q.questionNumber || idx + 1,
        type: q.type === "NUMERICAL" ? QuestionType.NUMERICAL : QuestionType.MCQ,
        subject: q.subject?.trim() || "General",
        section: q.section?.trim() || "Section A",
        chapter: q.chapter?.trim() || "General Practice",
        text: q.text,
        text_hi: q.text_hi || null,
        passage: q.passage || null,
        passage_hi: q.passage_hi || null,
        optA: q.type === "NUMERICAL" ? null : q.optA || "",
        optB: q.type === "NUMERICAL" ? null : q.optB || "",
        optC: q.type === "NUMERICAL" ? null : q.optC || "",
        optD: q.type === "NUMERICAL" ? null : q.optD || "",
        optA_hi: q.type === "NUMERICAL" ? null : q.optA_hi || null,
        optB_hi: q.type === "NUMERICAL" ? null : q.optB_hi || null,
        optC_hi: q.type === "NUMERICAL" ? null : q.optC_hi || null,
        optD_hi: q.type === "NUMERICAL" ? null : q.optD_hi || null,
        correctAnswer: q.correctAnswer || "",
        idealTime: q.idealTime || 60,
        difficulty: (q.difficulty as Difficulty) || Difficulty.MEDIUM,
        imageUrls: q.imageUrls || [],
        isFlagged: q.isFlagged || false,
        flagReason: q.flagReason || null,
        status: q.isFlagged ? StagedQuestionStatus.FLAGGED : StagedQuestionStatus.PENDING,
      })),
    });

    return {
      success: true,
      shiftId: existingShift.id,
      count: createdQuestions.count,
    };
  } catch (err: any) {
    console.error("[adminReview] stageShiftDataAction error:", err);
    return { success: false, error: err.message || "Failed to stage shift data." };
  }
}

/**
 * Scan detected shift files from local Downloads folder (JEE Main or NEET UG)
 */
export async function getDetectedShiftFilesAction(examType: "JEE" | "NEET" = "JEE") {
  try {
    await assertAdminSession();
    let allFiles: any[] = [];
    if (examType === "NEET") {
      const { scanNeetShiftFiles } = await import("@/lib/ingestion/neetBatchIngestor");
      allFiles = scanNeetShiftFiles();
    } else {
      const { scanJeeShiftFiles } = await import("@/lib/ingestion/jeeBatchIngestor");
      allFiles = scanJeeShiftFiles();
    }

    // Group by year
    const byYear: Record<string, { year: number; shifts: any[]; totalQuestions: number }> = {};
    for (const f of allFiles) {
      const yKey = String(f.year);
      if (!byYear[yKey]) {
        byYear[yKey] = { year: f.year, shifts: [], totalQuestions: 0 };
      }
      byYear[yKey].shifts.push(f);
      byYear[yKey].totalQuestions += f.questionCount;
    }

    const yearGroups = Object.values(byYear).sort((a, b) => b.year - a.year);

    return {
      success: true,
      totalFiles: allFiles.length,
      yearGroups,
      examType,
    };
  } catch (err: any) {
    console.error("[adminReview] getDetectedShiftFilesAction error:", err);
    return { success: false, totalFiles: 0, yearGroups: [], error: err.message };
  }
}

/**
 * Run batch ingestion for a specific year or shift file (JEE Main or NEET UG)
 */
export async function ingestShiftBatchAction(options: {
  examType?: "JEE" | "NEET";
  year?: number;
  fileName?: string;
  dryRun?: boolean;
  limitShifts?: number;
}) {
  try {
    await assertAdminSession();
    const { examType = "JEE", ...rest } = options;
    let result: any;
    if (examType === "NEET") {
      const { runNeetBatchIngestion } = await import("@/lib/ingestion/neetBatchIngestor");
      result = await runNeetBatchIngestion(rest);
    } else {
      const { runJeeBatchIngestion } = await import("@/lib/ingestion/jeeBatchIngestor");
      result = await runJeeBatchIngestion(rest);
    }

    try {
      revalidatePath("/library");
      revalidatePath("/practice/custom");
      revalidatePath("/admin/review");
    } catch {}

    return { success: true, ...result, examType };
  } catch (err: any) {
    console.error("[adminReview] ingestShiftBatchAction error:", err);
    return { success: false, totalShifts: 0, totalQuestions: 0, error: err.message };
  }
}

