"use server";

import { prisma } from "@/lib/prisma";
import { Difficulty } from "@prisma/client";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import { INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER, sanitizeQuestionRecord } from "@/lib/questionSanitizer";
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
      ? await prisma.examPhase.findUnique({ where: { id: resolvedPhase.id } })
      : await prisma.examPhase.findFirst({
          where: {
            OR: [
              { name: { equals: effectiveName, mode: "insensitive" } },
              { name: { contains: effectiveName, mode: "insensitive" } },
            ],
          },
        });

    if (!examPhase) {
      return { success: false, error: `Exam phase not found: ${examPhaseName}`, questions: [], examName: "" };
    }

    // Build Prisma where clause
    const whereClause: any = {
      examPhaseId: examPhase.id,
    };

    if (chapterIds && chapterIds.length > 0) {
      whereClause.chapterId = { in: chapterIds };
    } else if (subjectIds && subjectIds.length > 0) {
      whereClause.subjectId = { in: subjectIds };
    }

    if (years && years.length > 0) {
      whereClause.year = { in: years };
    }

    if (difficulty && difficulty !== "ALL") {
      whereClause.difficulty = difficulty as Difficulty;
    }
    whereClause.NOT = INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER;

    const limit = Math.max(5, Math.min(100, questionCount));

    // True stratified random sampling across the entire question bank (prevents repeating first 20 heap rows!)
    const totalMatching = await prisma.question.count({ where: whereClause });
    let questions: any[] = [];

    if (totalMatching > 0) {
      if (!shuffle || totalMatching <= limit * 3) {
        questions = await prisma.question.findMany({
          where: whereClause,
          include: { chapter: true, subject: true },
          take: Math.min(totalMatching, limit * 3),
        });
      } else {
        const slices = 4;
        const perSlice = Math.ceil((limit * 2) / slices);
        const bandSize = Math.floor(totalMatching / slices);
        const slicePromises = Array.from({ length: slices }, (_, sIdx) => {
          const bandStart = sIdx * bandSize;
          const maxOffsetInBand = Math.max(0, bandSize - perSlice);
          const randomSkip =
            bandStart + Math.floor(Math.random() * (maxOffsetInBand + 1));
          return prisma.question.findMany({
            where: whereClause,
            include: { chapter: true, subject: true },
            skip: randomSkip,
            take: perSlice,
          });
        });
        const chunks = await Promise.all(slicePromises);
        const seen = new Set<string>();
        for (const chunk of chunks) {
          for (const q of chunk) {
            if (!seen.has(q.id)) {
              seen.add(q.id);
              questions.push(q);
            }
          }
        }
      }
    }

    // Relax ONLY year/difficulty (never silently discard selected chapters!) if strict filter matched 0
    if (questions.length === 0 && (years?.length || (difficulty && difficulty !== "ALL"))) {
      const relaxedWhere: any = {
        examPhaseId: examPhase.id,
        ...(chapterIds?.length ? { chapterId: { in: chapterIds } } : {}),
        ...(subjectIds?.length ? { subjectId: { in: subjectIds } } : {}),
        NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
      };
      questions = await prisma.question.findMany({
        where: relaxedWhere,
        include: { chapter: true, subject: true },
        take: limit * 2,
      });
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
