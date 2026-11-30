"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession } from "@/utils/auth";
import { revalidatePath } from "next/cache";
import { QuestionType, Difficulty, StagedQuestionStatus } from "@prisma/client";
import { resolveBatchToCanonicalPhaseTaxonomy } from "@/lib/ingestion/adminTaxonomyNormalizer";

export interface AdminQuestionItem {
  id: string;
  type: QuestionType;
  text: string;
  text_hi?: string | null;
  passage?: string | null;
  passage_hi?: string | null;
  imageUrls: string[];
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
  correctAnswer: string;
  idealTime: number;
  difficulty: Difficulty;
  aiExplanation?: any;
  year: number;
  shift?: string | null;
  // Taxonomy
  examPhaseId?: string;
  examName: string;
  subjectId?: string;
  subjectName: string;
  chapterId?: string;
  chapterName: string;
  sectionId?: string | null;
  sectionName?: string | null;
  isStaged?: boolean;
  isFlagged?: boolean;
  flagReason?: string | null;
  questionNumber?: number | null;
}

export interface AdminQuestionFilterParams {
  mode?: "LIVE" | "STAGED";
  examPhaseId?: string;
  subjectId?: string;
  chapterId?: string;
  year?: number | string;
  shift?: string;
  type?: string;
  difficulty?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

let cachedTaxonomy: any = null;
let taxonomyCachedAt = 0;
const TAXONOMY_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Invalidate cached taxonomy after creates/deletes
 */
export async function invalidateAdminTaxonomyCache() {
  cachedTaxonomy = null;
  taxonomyCachedAt = 0;
}

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Graceful no-op outside Next.js request context
  }
}

/**
 * Fetch taxonomy list for the filters: exams with live counts, and distinct years
 */
export async function getAdminTaxonomyAction() {
  try {
    await assertAdminSession();

    const now = Date.now();
    if (cachedTaxonomy && now - taxonomyCachedAt < TAXONOMY_CACHE_TTL_MS) {
      return cachedTaxonomy;
    }

    // 1. Live Exams with count of questions
    const [liveExams, distinctYearRows, stagedShifts, liveTotal, stagedTotal] = await Promise.all([
      prisma.examPhase.findMany({
        select: {
          id: true,
          name: true,
          category: true,
          _count: {
            select: { questions: true }
          }
        },
        orderBy: { name: "asc" }
      }),
      prisma.$queryRaw<{ year: number }[]>`SELECT DISTINCT year FROM "Question" WHERE year IS NOT NULL ORDER BY year DESC;`,
      prisma.stagedShift.findMany({
        select: {
          id: true,
          examName: true,
          year: true,
          shiftName: true,
          totalQuestions: true,
          status: true
        },
        orderBy: [{ year: "desc" }, { createdAt: "desc" }]
      }),
      prisma.question.count(),
      prisma.stagedQuestion.count()
    ]);

    const result = {
      success: true,
      liveExams: liveExams.map(e => ({
        id: e.id,
        name: e.name,
        category: e.category,
        questionCount: e._count.questions
      })),
      years: distinctYearRows.map(y => y.year),
      stagedShifts,
      stats: {
        liveTotal,
        stagedTotal
      }
    };

    cachedTaxonomy = result;
    taxonomyCachedAt = now;
    return result;
  } catch (err: any) {
    console.error("[adminQuestions] getAdminTaxonomyAction error:", err);
    return {
      success: false,
      liveExams: [],
      years: [],
      stagedShifts: [],
      stats: { liveTotal: 0, stagedTotal: 0 },
      error: err.message || "Failed to fetch taxonomy"
    };
  }
}

/**
 * Fetch subjects & chapters for a selected examPhase to populate cascading dropdowns
 */
export async function getExamHierarchyAction(examPhaseId: string) {
  try {
    await assertAdminSession();

    if (!examPhaseId || examPhaseId === "ALL") {
      return { success: true, subjects: [], chapters: [] };
    }

    const subjects = await prisma.subject.findMany({
      where: { examPhaseId },
      select: {
        id: true,
        name: true,
        chapters: {
          select: {
            id: true,
            name: true,
            _count: { select: { questions: true } }
          },
          orderBy: { name: "asc" }
        },
        _count: { select: { questions: true } }
      },
      orderBy: { name: "asc" }
    });

    return { success: true, subjects };
  } catch (err: any) {
    console.error("[adminQuestions] getExamHierarchyAction error:", err);
    return { success: false, subjects: [], error: err.message };
  }
}

/**
 * Unified search & paginated retrieval of Live or Staged questions
 */
export async function searchQuestionsAction(params: AdminQuestionFilterParams) {
  try {
    await assertAdminSession();

    const mode = params.mode || "LIVE";
    const page = Math.max(1, Number(params.page) || 1);
    const pageSize = Math.min(50, Math.max(10, Number(params.pageSize) || 20));
    const skip = (page - 1) * pageSize;

    const searchTrimmed = params.search?.trim();

    // ==========================================
    // 1. LIVE QUESTIONS MODE
    // ==========================================
    if (mode === "LIVE") {
      const where: any = {};

      if (params.examPhaseId && params.examPhaseId !== "ALL") {
        where.examPhaseId = params.examPhaseId;
      }

      if (params.subjectId && params.subjectId !== "ALL") {
        where.subjectId = params.subjectId;
      }

      if (params.chapterId && params.chapterId !== "ALL") {
        where.chapterId = params.chapterId;
      }

      if (params.year && params.year !== "ALL") {
        where.year = Number(params.year);
      }

      if (params.shift && params.shift !== "ALL" && params.shift.trim()) {
        where.shift = { contains: params.shift.trim(), mode: "insensitive" };
      }

      if (params.type && params.type !== "ALL") {
        where.type = params.type as QuestionType;
      }

      if (params.difficulty && params.difficulty !== "ALL") {
        where.difficulty = params.difficulty as Difficulty;
      }

      if (searchTrimmed) {
        // Direct UUID exact match
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(searchTrimmed);
        if (isUuid) {
          where.id = searchTrimmed;
        } else {
          where.OR = [
            { text: { contains: searchTrimmed, mode: "insensitive" } },
            { text_hi: { contains: searchTrimmed, mode: "insensitive" } },
            { passage: { contains: searchTrimmed, mode: "insensitive" } },
            { chapter: { name: { contains: searchTrimmed, mode: "insensitive" } } },
            { subject: { name: { contains: searchTrimmed, mode: "insensitive" } } }
          ];
        }
      }

      const hasFilter = Object.keys(where).length > 0;
      const countPromise = hasFilter
        ? prisma.question.count({ where })
        : (cachedTaxonomy?.stats?.liveTotal ? Promise.resolve(cachedTaxonomy.stats.liveTotal) : prisma.question.count());

      const [totalCount, rows] = await Promise.all([
        countPromise,
        prisma.question.findMany({
          where,
          take: pageSize,
          skip,
          orderBy: [{ year: "desc" }, { id: "desc" }],
          include: {
            examPhase: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true } },
            chapter: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } }
          }
        })
      ]);

      const formatted: AdminQuestionItem[] = rows.map((q) => ({
        id: q.id,
        type: q.type,
        text: q.text,
        text_hi: q.text_hi,
        passage: q.passage,
        passage_hi: q.passage_hi,
        imageUrls: q.imageUrls || [],
        optA: q.optA,
        optB: q.optB,
        optC: q.optC,
        optD: q.optD,
        optE: q.optE,
        optA_hi: q.optA_hi,
        optB_hi: q.optB_hi,
        optC_hi: q.optC_hi,
        optD_hi: q.optD_hi,
        optE_hi: q.optE_hi,
        correctAnswer: q.correctAnswer,
        idealTime: q.idealTime,
        difficulty: q.difficulty,
        aiExplanation: q.aiExplanation,
        year: q.year,
        shift: q.shift,
        examPhaseId: q.examPhaseId,
        examName: q.examPhase.name,
        subjectId: q.subjectId,
        subjectName: q.subject.name,
        chapterId: q.chapterId,
        chapterName: q.chapter.name,
        sectionId: q.sectionId,
        sectionName: q.section?.name || null,
        isStaged: false
      }));

      return {
        success: true,
        mode: "LIVE" as const,
        questions: formatted,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
        currentPage: page,
        pageSize
      };
    }

    // ==========================================
    // 2. STAGED QUESTIONS MODE
    // ==========================================
    const whereStaged: any = {};

    if (params.year && params.year !== "ALL") {
      whereStaged.stagedShift = { year: Number(params.year) };
    }

    if (params.shift && params.shift !== "ALL" && params.shift.trim()) {
      whereStaged.stagedShift = {
        ...whereStaged.stagedShift,
        shiftName: { contains: params.shift.trim(), mode: "insensitive" }
      };
    }

    if (params.type && params.type !== "ALL") {
      whereStaged.type = params.type as QuestionType;
    }

    if (params.difficulty && params.difficulty !== "ALL") {
      whereStaged.difficulty = params.difficulty as Difficulty;
    }

    if (searchTrimmed) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(searchTrimmed);
      if (isUuid) {
        whereStaged.id = searchTrimmed;
      } else {
        whereStaged.OR = [
          { text: { contains: searchTrimmed, mode: "insensitive" } },
          { text_hi: { contains: searchTrimmed, mode: "insensitive" } },
          { passage: { contains: searchTrimmed, mode: "insensitive" } },
          { chapter: { contains: searchTrimmed, mode: "insensitive" } },
          { subject: { contains: searchTrimmed, mode: "insensitive" } }
        ];
      }
    }

    const [totalCount, rows] = await Promise.all([
      prisma.stagedQuestion.count({ where: whereStaged }),
      prisma.stagedQuestion.findMany({
        where: whereStaged,
        take: pageSize,
        skip,
        orderBy: [{ createdAt: "desc" }],
        include: {
          stagedShift: {
            select: {
              id: true,
              examName: true,
              year: true,
              shiftName: true
            }
          }
        }
      })
    ]);

    const formatted: AdminQuestionItem[] = rows.map((q) => ({
      id: q.id,
      type: q.type,
      text: q.text,
      text_hi: q.text_hi,
      passage: q.passage,
      passage_hi: q.passage_hi,
      imageUrls: q.imageUrls || [],
      optA: q.optA,
      optB: q.optB,
      optC: q.optC,
      optD: q.optD,
      optE: null,
      optA_hi: q.optA_hi,
      optB_hi: q.optB_hi,
      optC_hi: q.optC_hi,
      optD_hi: q.optD_hi,
      optE_hi: null,
      correctAnswer: q.correctAnswer,
      idealTime: q.idealTime,
      difficulty: q.difficulty,
      aiExplanation: null,
      year: q.stagedShift.year,
      shift: q.stagedShift.shiftName,
      examName: q.stagedShift.examName,
      subjectName: q.subject,
      chapterName: q.chapter,
      sectionName: q.section || null,
      isStaged: true,
      isFlagged: q.isFlagged,
      flagReason: q.flagReason,
      questionNumber: q.questionNumber
    }));

    return {
      success: true,
      mode: "STAGED" as const,
      questions: formatted,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
      currentPage: page,
      pageSize
    };
  } catch (err: any) {
    console.error("[adminQuestions] searchQuestionsAction error:", err);
    return {
      success: false,
      mode: params.mode || "LIVE",
      questions: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      pageSize: 20,
      error: err.message || "Failed to search questions"
    };
  }
}

/**
 * Fetch a single live or staged question by ID
 */
export async function getQuestionDetailAction(questionId: string, mode: "LIVE" | "STAGED" = "LIVE") {
  try {
    await assertAdminSession();

    if (mode === "LIVE") {
      const q = await prisma.question.findUnique({
        where: { id: questionId },
        include: {
          examPhase: { select: { id: true, name: true, category: true } },
          subject: { select: { id: true, name: true } },
          chapter: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } }
        }
      });

      if (!q) return { success: false, error: "Live question not found" };

      // Also get available subjects and chapters for this exam to enable re-tagging
      const examSubjects = await prisma.subject.findMany({
        where: { examPhaseId: q.examPhaseId },
        select: {
          id: true,
          name: true,
          chapters: {
            select: { id: true, name: true },
            orderBy: { name: "asc" }
          }
        },
        orderBy: { name: "asc" }
      });

      return {
        success: true,
        mode: "LIVE" as const,
        question: {
          ...q,
          examName: q.examPhase.name,
          subjectName: q.subject.name,
          chapterName: q.chapter.name,
          sectionName: q.section?.name || null
        },
        availableTaxonomy: examSubjects
      };
    } else {
      const q = await prisma.stagedQuestion.findUnique({
        where: { id: questionId },
        include: {
          stagedShift: true
        }
      });

      if (!q) return { success: false, error: "Staged question not found" };

      return {
        success: true,
        mode: "STAGED" as const,
        question: {
          ...q,
          examName: q.stagedShift.examName,
          year: q.stagedShift.year,
          shift: q.stagedShift.shiftName,
          subjectName: q.subject,
          chapterName: q.chapter,
          sectionName: q.section
        },
        availableTaxonomy: []
      };
    }
  } catch (err: any) {
    console.error("[adminQuestions] getQuestionDetailAction error:", err);
    return { success: false, error: err.message || "Failed to fetch question details" };
  }
}

/**
 * Update an existing LIVE Question
 */
export async function updateLiveQuestionAction(
  questionId: string,
  data: {
    text: string;
    text_hi?: string | null;
    passage?: string | null;
    passage_hi?: string | null;
    type?: QuestionType;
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
    correctAnswer: string;
    idealTime?: number;
    difficulty?: Difficulty;
    imageUrls?: string[];
    aiExplanation?: any;
    year?: number;
    shift?: string | null;
    examPhaseId?: string;
    subjectId?: string;
    chapterId?: string;
    sectionId?: string | null;
  }
) {
  try {
    await assertAdminSession();

    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    if (!data.text || !data.text.trim()) {
      return { success: false, error: "Question text cannot be empty" };
    }

    if (!data.correctAnswer || !data.correctAnswer.trim()) {
      return { success: false, error: "Correct answer must be specified" };
    }

    const updatePayload: any = {
      text: data.text.trim(),
      text_hi: data.text_hi ? data.text_hi.trim() : null,
      passage: data.passage ? data.passage.trim() : null,
      passage_hi: data.passage_hi ? data.passage_hi.trim() : null,
      correctAnswer: data.correctAnswer.trim(),
      idealTime: data.idealTime ? Number(data.idealTime) : 60,
      difficulty: data.difficulty || Difficulty.MEDIUM,
      type: data.type || QuestionType.MCQ,
      imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : []
    };

    if (data.type === QuestionType.NUMERICAL) {
      // In numerical, clear options
      updatePayload.optA = null;
      updatePayload.optB = null;
      updatePayload.optC = null;
      updatePayload.optD = null;
      updatePayload.optE = null;
      updatePayload.optA_hi = null;
      updatePayload.optB_hi = null;
      updatePayload.optC_hi = null;
      updatePayload.optD_hi = null;
      updatePayload.optE_hi = null;
    } else {
      updatePayload.optA = data.optA || null;
      updatePayload.optB = data.optB || null;
      updatePayload.optC = data.optC || null;
      updatePayload.optD = data.optD || null;
      updatePayload.optE = data.optE || null;
      updatePayload.optA_hi = data.optA_hi || null;
      updatePayload.optB_hi = data.optB_hi || null;
      updatePayload.optC_hi = data.optC_hi || null;
      updatePayload.optD_hi = data.optD_hi || null;
      updatePayload.optE_hi = data.optE_hi || null;
    }

    if (data.aiExplanation !== undefined) {
      updatePayload.aiExplanation = data.aiExplanation;
    }

    if (data.year) updatePayload.year = Number(data.year);
    if (data.shift !== undefined) updatePayload.shift = data.shift ? data.shift.trim() : null;

    if (data.examPhaseId) updatePayload.examPhaseId = data.examPhaseId;
    if (data.subjectId) updatePayload.subjectId = data.subjectId;
    if (data.chapterId) updatePayload.chapterId = data.chapterId;
    if (data.sectionId !== undefined) updatePayload.sectionId = data.sectionId || null;

    const updated = await prisma.question.update({
      where: { id: questionId },
      data: updatePayload,
      include: {
        examPhase: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        chapter: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } }
      }
    });

    safeRevalidate("/admin/questions");
    safeRevalidate("/exam");
    safeRevalidate("/library");

    return {
      success: true,
      question: {
        ...updated,
        examName: updated.examPhase.name,
        subjectName: updated.subject.name,
        chapterName: updated.chapter.name,
        sectionName: updated.section?.name || null
      }
    };
  } catch (err: any) {
    console.error("[adminQuestions] updateLiveQuestionAction error:", err);
    return { success: false, error: err.message || "Failed to update live question" };
  }
}

/**
 * Delete a question (Live or Staged)
 */
export async function deleteQuestionAction(questionId: string, mode: "LIVE" | "STAGED" = "LIVE") {
  try {
    await assertAdminSession();

    if (mode === "LIVE") {
      // First delete associated bookmarks and telemetry to prevent foreign key errors
      await prisma.bookmark.deleteMany({ where: { questionId } });
      await prisma.telemetry.deleteMany({ where: { questionId } });

      await prisma.question.delete({
        where: { id: questionId }
      });
      invalidateAdminTaxonomyCache();
      safeRevalidate("/admin/questions");
    } else {
      await prisma.stagedQuestion.delete({
        where: { id: questionId }
      });
      invalidateAdminTaxonomyCache();
      safeRevalidate("/admin/review");
      safeRevalidate("/admin/questions");
    }

    return { success: true };
  } catch (err: any) {
    console.error("[adminQuestions] deleteQuestionAction error:", err);
    return { success: false, error: err.message || "Failed to delete question" };
  }
}

/**
 * Create a new question directly (Live or Staged)
 */
export async function createNewQuestionAction(
  mode: "LIVE" | "STAGED",
  data: {
    examPhaseId: string;
    subjectId: string;
    chapterId: string;
    sectionId?: string | null;
    year: number;
    shift?: string | null;
    type: QuestionType;
    text: string;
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
    correctAnswer: string;
    idealTime?: number;
    difficulty?: Difficulty;
    imageUrls?: string[];
  }
) {
  try {
    await assertAdminSession();

    if (!data.text || !data.text.trim()) {
      return { success: false, error: "Question text is required" };
    }
    if (!data.correctAnswer || !data.correctAnswer.trim()) {
      return { success: false, error: "Correct answer is required" };
    }

    if (mode === "LIVE") {
      if (!data.examPhaseId || !data.subjectId || !data.chapterId) {
        return { success: false, error: "Exam, Subject, and Chapter are required for live questions." };
      }

      const created = await prisma.question.create({
        data: {
          type: data.type || QuestionType.MCQ,
          text: data.text.trim(),
          text_hi: data.text_hi ? data.text_hi.trim() : null,
          passage: data.passage ? data.passage.trim() : null,
          passage_hi: data.passage_hi ? data.passage_hi.trim() : null,
          optA: data.optA || null,
          optB: data.optB || null,
          optC: data.optC || null,
          optD: data.optD || null,
          optE: data.optE || null,
          optA_hi: data.optA_hi || null,
          optB_hi: data.optB_hi || null,
          optC_hi: data.optC_hi || null,
          optD_hi: data.optD_hi || null,
          optE_hi: data.optE_hi || null,
          correctAnswer: data.correctAnswer.trim(),
          idealTime: data.idealTime ? Number(data.idealTime) : 60,
          difficulty: data.difficulty || Difficulty.MEDIUM,
          imageUrls: data.imageUrls || [],
          year: Number(data.year) || new Date().getFullYear(),
          shift: data.shift ? data.shift.trim() : null,
          examPhaseId: data.examPhaseId,
          subjectId: data.subjectId,
          chapterId: data.chapterId,
          sectionId: data.sectionId || null
        }
      });

      invalidateAdminTaxonomyCache();
      safeRevalidate("/admin/questions");
      return { success: true, questionId: created.id };
    } else {
      // Find or create a default staged shift if needed
      return { success: false, error: "Creating staged questions directly is not supported yet. Use batch ingestion or create as live question." };
    }
  } catch (err: any) {
    console.error("[adminQuestions] createNewQuestionAction error:", err);
    return { success: false, error: err.message || "Failed to create question" };
  }
}

/**
 * Classifies a single draft question (manual admin creation/editing) using the
 * canonical 4-stage taxonomy normalizer + Gemini verification against the exam's syllabus.
 */
export async function detectQuestionTaxonomyAction(input: {
  examPhaseId: string;
  text: string;
  passage?: string | null;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
}) {
  try {
    await assertAdminSession();
    if (!input.examPhaseId || !input.text?.trim()) {
      return { success: false, error: "Select an Exam and enter Question Text first." };
    }
    const resolved = await resolveBatchToCanonicalPhaseTaxonomy(
      prisma,
      input.examPhaseId,
      [
        {
          subject: null,
          section: null,
          chapter: null,
          text: input.text.trim(),
          passage: input.passage || null,
          optA: input.optA || null,
          optB: input.optB || null,
          optC: input.optC || null,
          optD: input.optD || null,
        },
      ],
      { verifyAll: true }
    );
    const hit = resolved[0];
    if (!hit) return { success: false, error: "Could not resolve taxonomy." };
    return {
      success: true,
      subjectId: hit.subjectId,
      subjectName: hit.subjectName,
      chapterId: hit.chapterId,
      chapterName: hit.chapterName,
      sectionId: hit.sectionId,
    };
  } catch (err: any) {
    console.error("[adminQuestions] detectQuestionTaxonomyAction error:", err);
    return { success: false, error: err.message || "Auto-detection failed" };
  }
}
