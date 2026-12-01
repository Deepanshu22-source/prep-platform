"use server";

import { prisma } from "@/lib/prisma";
import { Difficulty } from "@prisma/client";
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

    const effectiveName = ALIAS_MAP[examPhaseName] || examPhaseName;
    const examPhase = await prisma.examPhase.findFirst({
      where: {
        OR: [
          { name: { equals: effectiveName, mode: "insensitive" } },
          { name: { contains: effectiveName, mode: "insensitive" } }
        ]
      }
    });

    if (!examPhase) {
      return { success: false, error: `Exam phase not found: ${examPhaseName}`, questions: [], examName: "" };
    }

    // Build Prisma where clause
    const whereClause: any = {
      examPhaseId: examPhase.id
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

    // Fetch questions
    let questions = await prisma.question.findMany({
      where: whereClause,
      include: {
        chapter: true,
        subject: true
      },
      take: limit * 2 // Overfetch slightly so we can randomize
    });

    // Fallback if strict filter yields too few questions
    if (questions.length === 0) {
      questions = await prisma.question.findMany({
        where: { examPhaseId: examPhase.id, NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER },
        include: {
          chapter: true,
          subject: true
        },
        take: limit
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

    // Generate Human-friendly title
    let titlePrefix = mode === "drill" ? "Custom Drill" : "Custom Mock";
    let scopeDesc = "";

    if (chapterIds && chapterIds.length === 1 && finalQuestions[0]?.chapter?.name) {
      scopeDesc = `: ${finalQuestions[0].chapter.name}`;
    } else if (chapterIds && chapterIds.length > 1) {
      scopeDesc = `: ${chapterIds.length} Chapters (${examPhase.name.split("(")[0].trim()})`;
    } else if (subjectIds && subjectIds.length === 1 && finalQuestions[0]?.subject?.name) {
      scopeDesc = `: ${finalQuestions[0].subject.name}`;
    } else {
      scopeDesc = `: ${examPhase.name.split("(")[0].trim()}`;
    }

    const examTitle = `${titlePrefix}${scopeDesc} (${finalQuestions.length} Qs)`;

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
