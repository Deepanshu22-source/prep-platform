"use server";

import { prisma } from "@/lib/prisma";
import { Difficulty } from "@prisma/client";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import { INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER, isPseudoQuestion, sanitizeQuestionRecord } from "@/lib/questionSanitizer";
import { sortFullPaperQuestions } from "@/lib/examUtils";

export interface CustomExamOptions {
  userId?: string;
  examPhaseName: string;
  subjectIds?: string[];
  chapterIds?: string[];
  years?: number[];
  difficulty?: "EASY" | "MEDIUM" | "HARD" | "ALL";
  questionCount?: number;
  mode?: "drill" | "exam";
  shuffle?: boolean;
}

export interface ChapterWithCount {
  id: string;
  name: string;
  questionCount: number;
}

export interface SubjectWithChapters {
  id: string;
  name: string;
  chapters: ChapterWithCount[];
  totalQuestionCount: number;
}

export interface CustomTestTaxonomyResponse {
  success: boolean;
  error?: string;
  availableExams: Array<{ id: string; name: string; category: string }>;
  currentExam: { id: string; name: string } | null;
  subjects: SubjectWithChapters[];
  availableYears: number[];
  difficultyCounts: {
    EASY: number;
    MEDIUM: number;
    HARD: number;
    ALL: number;
  };
  totalQuestions: number;
}

const ALIAS_MAP: Record<string, string> = {
  "NEET": "NEET UG",
  "SSC CGL": "SSC CGL (Tier 1)",
  "SSC CHSL": "SSC CHSL (Tier 1)",
  "Railway NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Graduate": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Undergraduate": "RRB NTPC Undergraduate (CBT 1)",
  "Railway Group D": "RRB Group D",
  "RRB Group D": "RRB Group D",
  "SBI Clerk": "SBI Clerk (Prelims)",
  "IBPS Clerk": "IBPS Clerk (Prelims)",
  "SBI PO": "SBI PO (Prelims)",
  "IBPS PO": "IBPS PO (Prelims)",
  "NDA": "NDA (Paper 1 - Mathematics)",
  "UPSC": "UPSC Civil Services (Prelims - Paper 1)",
  "UPSC CSE": "UPSC Civil Services (Prelims - Paper 1)"
};

/**
 * PHASE 5 KILLER FEATURE: Generate Custom PYQ Exam Session
 * Supports chapter multi-selection, year filtering, difficulty filters, and Dual Mode (Drill vs CBT Exam)
 */
export async function generateCustomExamAction(options: CustomExamOptions) {
  try {
    const {
      examPhaseName,
      subjectIds,
      chapterIds,
      years,
      difficulty = "ALL",
      questionCount = 25,
      mode = "exam",
      shuffle = true
    } = options;

    if (!examPhaseName) {
      return { success: false, error: "Exam phase name is required", questions: [], examName: "" };
    }

    const resolvedPhase = await resolveExamPhaseRecord(examPhaseName);
    const effectiveName = ALIAS_MAP[examPhaseName] || examPhaseName;
    const examPhase = resolvedPhase
      ? { id: resolvedPhase.id, name: resolvedPhase.name }
      : await prisma.examPhase.findFirst({
          where: {
            OR: [
              { name: { equals: effectiveName, mode: "insensitive" } },
              { name: { contains: effectiveName, mode: "insensitive" } },
            ],
          },
          select: { id: true, name: true },
        });

    if (!examPhase) {
      return { success: false, error: `Exam phase not found: ${examPhaseName}`, questions: [], examName: "" };
    }

    const limit = Math.max(5, Math.min(100, questionCount));
    const hasExplicitChapters = Boolean(chapterIds && chapterIds.length > 0);
    const hasExplicitSubjects = Boolean(subjectIds && subjectIds.length > 0);

    // Build indexed Prisma where clause (filter pseudo-questions in JS to avoid 60x unindexed NOT LIKE text scans!)
    const baseWhere: any = {
      examPhaseId: examPhase.id,
    };

    if (hasExplicitChapters) {
      baseWhere.chapterId = { in: chapterIds };
    } else if (hasExplicitSubjects) {
      baseWhere.subjectId = { in: subjectIds };
    } else if (shuffle) {
      // Fast stratified syllabus sampling via tiny Chapter lookup (~40-80 rows) + indexed chapterId IN (...)
      const examChapters = await prisma.chapter.findMany({
        where: {
          subject: { examPhaseId: examPhase.id },
          name: { not: "Archived Marking Guidelines" },
        },
        select: { id: true },
      });
      if (examChapters.length > 0) {
        const shuffledCh = [...examChapters];
        for (let i = shuffledCh.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffledCh[i], shuffledCh[j]] = [shuffledCh[j], shuffledCh[i]];
        }
        const targetBucketCount = Math.min(
          shuffledCh.length,
          Math.max(6, Math.min(16, Math.ceil(limit * 1.2)))
        );
        baseWhere.chapterId = {
          in: shuffledCh.slice(0, targetBucketCount).map((c) => c.id),
        };
      }
    }

    if (years && years.length > 0) {
      baseWhere.year = { in: years };
    }

    if (difficulty && difficulty !== "ALL") {
      baseWhere.difficulty = difficulty as Difficulty;
    }

    const candidateTake = Math.min(240, Math.max(limit * 3, 30));
    const randomUuidPivot = shuffle
      ? `${Math.floor(Math.random() * 14).toString(16)}0000000-0000-0000-0000-000000000000`
      : null;

    let rawQuestions = await prisma.question.findMany({
      where: randomUuidPivot
        ? { ...baseWhere, id: { gte: randomUuidPivot } }
        : baseWhere,
      include: { chapter: true, subject: true },
      orderBy: shuffle ? { id: "asc" } : [{ year: "desc" }, { id: "asc" }],
      take: candidateTake,
    });

    if (rawQuestions.length < limit * 2 && randomUuidPivot) {
      const wrapAround = await prisma.question.findMany({
        where: { ...baseWhere, id: { lt: randomUuidPivot } },
        include: { chapter: true, subject: true },
        orderBy: { id: "asc" },
        take: candidateTake - rawQuestions.length,
      });
      rawQuestions = [...rawQuestions, ...wrapAround];
    }

    // If random chapter bucket had sparse questions for strict year/difficulty filter, widen across full examPhase
    if (
      rawQuestions.length < limit &&
      !hasExplicitChapters &&
      !hasExplicitSubjects &&
      baseWhere.chapterId
    ) {
      const widerWhere = { ...baseWhere };
      delete widerWhere.chapterId;
      rawQuestions = await prisma.question.findMany({
        where: widerWhere,
        include: { chapter: true, subject: true },
        take: candidateTake,
      });
    }

    let questions: any[] = rawQuestions.filter((q) => !isPseudoQuestion(q.text));

    // Relax ONLY year/difficulty (never silently discard selected chapters!) if strict filter matched 0
    if (questions.length === 0 && (years?.length || (difficulty && difficulty !== "ALL"))) {
      const relaxedWhere: any = {
        examPhaseId: examPhase.id,
        ...(hasExplicitChapters ? { chapterId: { in: chapterIds } } : {}),
        ...(hasExplicitSubjects ? { subjectId: { in: subjectIds } } : {}),
      };
      const fallbackRaw = await prisma.question.findMany({
        where: relaxedWhere,
        include: { chapter: true, subject: true },
        take: limit * 3,
      });
      questions = fallbackRaw.filter((q) => !isPseudoQuestion(q.text));
    }

    questions = questions.map(sanitizeQuestionRecord);

    // Shuffle if requested (Fisher-Yates)
    if (shuffle && questions.length > 1) {
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }
    }

    let finalQuestions = questions.slice(0, limit);
    if (mode === "exam") {
      finalQuestions = sortFullPaperQuestions(finalQuestions, examPhase.name);
    }

    // Preserve canonical examPhase.name in examTitle so official marking schemes (+4/-1, +2/-0.5, +1/-0.33, 0 neg) always resolve!
    const titlePrefix = mode === "drill" ? "Custom Drill" : "Custom Mock";
    let scopeDesc = "";

    if (chapterIds && chapterIds.length === 1 && finalQuestions[0]?.chapter?.name) {
      scopeDesc = ` • ${finalQuestions[0].chapter.name}`;
    } else if (chapterIds && chapterIds.length > 1) {
      scopeDesc = ` • ${chapterIds.length} Chapters`;
    } else if (subjectIds && subjectIds.length === 1 && finalQuestions[0]?.subject?.name) {
      scopeDesc = ` • ${finalQuestions[0].subject.name}`;
    }

    const examTitle = `${examPhase.name} • ${titlePrefix}${scopeDesc} (${finalQuestions.length} Qs)`;

    return {
      success: true,
      questions: finalQuestions,
      examName: examTitle,
      totalQuestions: finalQuestions.length,
      mode,
      examPhaseId: examPhase.id
    };
  } catch (error: any) {
    console.error("generateCustomExamAction Error:", error);
    return {
      success: false,
      error: error?.message || "Failed to generate custom exam",
      questions: [],
      examName: ""
    };
  }
}
