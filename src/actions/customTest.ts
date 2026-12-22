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

// Warm-instance RAM pool cache (30m TTL) for instant <15ms 5Q/10Q mixed drills & AI Tour Step 6
const globalForCustomDrillPool = globalThis as unknown as {
  customDrillPoolLru?: Map<
    string,
    { examPhaseId: string; examPhaseName: string; pool: any[]; expiresAt: number }
  >;
};
const customDrillPoolLru =
  globalForCustomDrillPool.customDrillPoolLru ||
  new Map<
    string,
    { examPhaseId: string; examPhaseName: string; pool: any[]; expiresAt: number }
  >();
globalForCustomDrillPool.customDrillPoolLru = customDrillPoolLru;
const CUSTOM_POOL_TTL_MS = 30 * 60 * 1000;

const LIGHTWEIGHT_QUESTION_SELECT = {
  id: true,
  type: true,
  passage: true,
  text: true,
  imageUrls: true,
  optA: true,
  optB: true,
  optC: true,
  optD: true,
  optE: true,
  passage_hi: true,
  text_hi: true,
  optA_hi: true,
  optB_hi: true,
  optC_hi: true,
  optD_hi: true,
  optE_hi: true,
  correctAnswer: true,
  idealTime: true,
  difficulty: true,
  examPhaseId: true,
  subjectId: true,
  sectionId: true,
  chapterId: true,
  year: true,
  shift: true,
  chapter: { select: { id: true, name: true, subjectId: true, sectionId: true } },
  subject: { select: { id: true, name: true, examPhaseId: true } },
} as const;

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

    const limit = Math.max(5, Math.min(100, questionCount));
    const hasExplicitChapters = Boolean(chapterIds && chapterIds.length > 0);
    const hasExplicitSubjects = Boolean(subjectIds && subjectIds.length > 0);
    const hasYearFilter = Boolean(years && years.length > 0);
    const hasDiffFilter = Boolean(difficulty && difficulty !== "ALL");

    // Fast path: check warm RAM pool cache for standard mixed exam drills (e.g. 5Q AI Tour & 10Q Daily Sprint)
    const poolKey = `${examPhaseName.trim().toLowerCase()}::${
      hasExplicitChapters ? [...(chapterIds || [])].sort().join(",") : "ALL_CH"
    }::${
      hasExplicitSubjects ? [...(subjectIds || [])].sort().join(",") : "ALL_SUB"
    }::${hasYearFilter ? [...(years || [])].sort().join(",") : "ALL_YR"}::${difficulty}`;

    const cachedEntry = customDrillPoolLru.get(poolKey);
    if (
      cachedEntry &&
      cachedEntry.expiresAt > Date.now() &&
      cachedEntry.pool.length >= limit
    ) {
      const copy = [...cachedEntry.pool];
      if (shuffle && copy.length > 1) {
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
      }
      let fastQuestions = copy.slice(0, limit);
      if (mode === "exam") {
        fastQuestions = sortFullPaperQuestions(
          fastQuestions,
          cachedEntry.examPhaseName
        );
      }
      const titlePrefix = mode === "drill" ? "Custom Drill" : "Custom Mock";
      const examTitle = `${cachedEntry.examPhaseName} • ${titlePrefix} (${fastQuestions.length} Qs)`;
      return {
        success: true,
        questions: fastQuestions,
        examName: examTitle,
        totalQuestions: fastQuestions.length,
        mode,
        examPhaseId: cachedEntry.examPhaseId,
      };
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

    // Build indexed Prisma where clause
    const baseWhere: any = {
      examPhaseId: examPhase.id,
    };

    if (hasExplicitChapters) {
      baseWhere.chapterId = { in: chapterIds };
    } else if (hasExplicitSubjects) {
      baseWhere.subjectId = { in: subjectIds };
    }

    if (hasYearFilter) {
      baseWhere.year = { in: years };
    }

    if (hasDiffFilter) {
      baseWhere.difficulty = difficulty as Difficulty;
    }

    // 2-Stage Primary-Key Lookup:
    // Stage 1 fetches ONLY 36-byte UUIDs (skips heavy text + multi-KB aiExplanation JSON blobs!)
    const idCandidates = await prisma.question.findMany({
      where: baseWhere,
      select: { id: true },
      orderBy: { year: "desc" },
      take: Math.max(300, limit * 8),
    });

    let candidateIds = idCandidates.map((r) => r.id);

    // Relax ONLY year/difficulty if strict filter matched 0
    if (candidateIds.length === 0 && (hasYearFilter || hasDiffFilter)) {
      const relaxedIds = await prisma.question.findMany({
        where: {
          examPhaseId: examPhase.id,
          ...(hasExplicitChapters ? { chapterId: { in: chapterIds } } : {}),
          ...(hasExplicitSubjects ? { subjectId: { in: subjectIds } } : {}),
        },
        select: { id: true },
        orderBy: { year: "desc" },
        take: Math.max(200, limit * 5),
      });
      candidateIds = relaxedIds.map((r) => r.id);
    }

    if (shuffle && candidateIds.length > 1) {
      for (let i = candidateIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidateIds[i], candidateIds[j]] = [candidateIds[j], candidateIds[i]];
      }
    }

    // Stage 2 fetches lightweight question columns (omitting heavy aiExplanation JSON!) for a 45-row pool via Primary Key B-Tree!
    const poolTargetSize = Math.min(candidateIds.length, Math.max(40, limit + 10));
    const sampledIds = candidateIds.slice(0, poolTargetSize);

    const rawQuestions =
      sampledIds.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: sampledIds } },
            select: LIGHTWEIGHT_QUESTION_SELECT,
          })
        : [];

    let questions: any[] = rawQuestions
      .filter((q) => !isPseudoQuestion(q.text))
      .map(sanitizeQuestionRecord);

    if (questions.length >= 5) {
      if (customDrillPoolLru.size > 60) {
        const oldest = customDrillPoolLru.keys().next().value;
        if (oldest) customDrillPoolLru.delete(oldest);
      }
      customDrillPoolLru.set(poolKey, {
        examPhaseId: examPhase.id,
        examPhaseName: examPhase.name,
        pool: questions,
        expiresAt: Date.now() + CUSTOM_POOL_TTL_MS,
      });
    }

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
