"use server";

import { prisma } from "@/lib/prisma";
import {
  INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
  isPseudoQuestion,
  sanitizeQuestionRecord,
  cleanBarcodeNoise,
  cleanTrailingPaperCodes,
} from "@/lib/questionSanitizer";

export type QuestionFormatTag =
  | "STATEMENT"
  | "DIAGRAM"
  | "NUMERICAL"
  | "MATCH_TABLE"
  | "PASSAGE"
  | "MCQ";

export interface WorkstationQuestionItem {
  id: string;
  practiceIndex: number;
  type: "MCQ" | "NUMERICAL" | "SUBJECTIVE";
  formatTag: QuestionFormatTag;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  text: string;
  passage: string | null;
  imageUrls: string[];
  year: number;
  shift: string | null;
  idealTime: number;
  hasSolution: boolean;
  isUnique?: boolean;
  isDuplicate?: boolean;
}

export interface ChapterAttemptHistoryItem {
  id: string;
  examName: string;
  createdAt: string;
  totalScore: number;
  totalTime: number;
  chapterQuestions: number;
  chapterCorrect: number;
  chapterAttempted: number;
}

export interface ChapterWorkstationResult {
  success: boolean;
  error?: string;
  questions: WorkstationQuestionItem[];
  totalCount: number;
  bookmarkedIds: string[];
  dbQuestionStatus: Record<
    string,
    { isCorrect: boolean; selectedOption: string | null; timestamp: number }
  >;
  testHistory: ChapterAttemptHistoryItem[];
  overview: {
    yearBreakdown: { year: number; count: number }[];
    difficultyBreakdown: { EASY: number; MEDIUM: number; HARD: number };
    formatCounts: Record<QuestionFormatTag | "ALL", number>;
    recentCount: number;
    uniqueCount?: number;
  };
}

function classifyQuestionFormat(q: {
  type?: string;
  imageUrls?: string[];
  passage?: string | null;
  text?: string;
}): QuestionFormatTag {
  const txt = q.text || "";
  if (q.type === "NUMERICAL") return "NUMERICAL";
  if (
    (q.imageUrls && q.imageUrls.length > 0) ||
    /\[IMAGE_|given figure|shown in the figure|in the figure|below diagram/i.test(txt)
  ) {
    return "DIAGRAM";
  }
  if (/match\s+(the\s+)?(list|column)|following table/i.test(txt)) {
    return "MATCH_TABLE";
  }
  if (/statement\s*[-–:]?\s*(i|1|ii|2)|assertion\s*\(a\)|reason\s*\(r\)/i.test(txt)) {
    return "STATEMENT";
  }
  if (Boolean(q.passage) || /read the passage|comprehension/i.test(txt)) {
    return "PASSAGE";
  }
  return "MCQ";
}

/**
 * Loads full chapter workstation data matching exact `getExamQuestions(..., count: "all")`
 * ordering & deduplication so clicking any row opens the identical question index in `/exam`.
 */
const globalForChapterWs = globalThis as unknown as {
  chapterWsStaticCache?: Map<
    string,
    {
      questions: WorkstationQuestionItem[];
      totalCount: number;
      overview: ChapterWorkstationResult["overview"];
      expiresAt: number;
    }
  >;
};
const chapterWsStaticCache =
  globalForChapterWs.chapterWsStaticCache || new Map();
globalForChapterWs.chapterWsStaticCache = chapterWsStaticCache;
const CHAPTER_WS_TTL_MS = 30 * 60 * 1000;

export async function getChapterWorkstationDataAction(options: {
  chapterId: string;
  userId?: string;
}): Promise<ChapterWorkstationResult> {
  const emptyResult: ChapterWorkstationResult = {
    success: false,
    questions: [],
    totalCount: 0,
    bookmarkedIds: [],
    dbQuestionStatus: {},
    testHistory: [],
    overview: {
      yearBreakdown: [],
      difficultyBreakdown: { EASY: 0, MEDIUM: 0, HARD: 0 },
      formatCounts: {
        ALL: 0,
        STATEMENT: 0,
        DIAGRAM: 0,
        NUMERICAL: 0,
        MATCH_TABLE: 0,
        PASSAGE: 0,
        MCQ: 0,
      },
      recentCount: 0,
    },
  };

  try {
    const { chapterId, userId } = options;
    if (!chapterId) {
      return { ...emptyResult, error: "chapterId is required" };
    }

    const staticHit = chapterWsStaticCache.get(chapterId);
    const hasFreshStatic = Boolean(
      staticHit && staticHit.expiresAt > Date.now()
    );

    const [rawQuestions, bookmarks, telemetryRows] = await Promise.all([
      hasFreshStatic
        ? Promise.resolve([])
        : prisma.question.findMany({
            where: {
              chapterId,
              NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
            },
            orderBy: [
              { year: "desc" },
              { id: "asc" }
            ],
            select: {
              id: true,
              type: true,
              passage: true,
              text: true,
              imageUrls: true,
              difficulty: true,
              year: true,
              shift: true,
              idealTime: true,
              aiExplanation: true,
            },
          }),
      userId
        ? prisma.bookmark.findMany({
            where: {
              userId,
              question: { chapterId },
            },
            select: { questionId: true },
          })
        : Promise.resolve([]),
      userId
        ? prisma.telemetry.findMany({
            where: {
              attempt: { userId },
              question: { chapterId },
            },
            orderBy: { attempt: { createdAt: "desc" } },
            take: 1500,
            select: {
              questionId: true,
              isCorrect: true,
              studentAnswer: true,
              attempt: {
                select: {
                  id: true,
                  examName: true,
                  totalScore: true,
                  totalTime: true,
                  createdAt: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    let displayOrdered: WorkstationQuestionItem[];
    let totalCountVal: number;
    let overviewPayload: ChapterWorkstationResult["overview"];

    if (hasFreshStatic && staticHit) {
      displayOrdered = staticHit.questions;
      totalCountVal = staticHit.totalCount;
      overviewPayload = staticHit.overview;
    } else {
      // 1. Filter & sort: Year Descending (2026, 2025, 2024...) then qNum ascending
      const valid = rawQuestions.filter((rawQ) => !isPseudoQuestion(rawQ.text));
      const sorted = valid.sort((a, b) => {
        const yearA = a.year ?? 0;
        const yearB = b.year ?? 0;
        if (yearA !== yearB) return yearB - yearA; // descending

        const qNumA =
          (a.aiExplanation as any)?.qNum ??
          (a.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
        const qNumB =
          (b.aiExplanation as any)?.qNum ??
          (b.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
        if (qNumA !== qNumB) return qNumA - qNumB;
        return a.id.localeCompare(b.id);
      });

      // 2. Identify unique questions vs set duplicates across the paper bank
      const seen = new Set<string>();
      const uniqueIds = new Set<string>();
      for (const q of sorted) {
        const cleanText = cleanTrailingPaperCodes(cleanBarcodeNoise(q.text || ""));
        const firstBranch = cleanText.split(/(?:^|\n)\s*(?:\*\*OR\*\*|\bOR\b)\s*(?:\n|$)/)[0] || cleanText;
        const normKey = `${q.year ?? ""}_${firstBranch.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80)}`;
        if (normKey && !seen.has(normKey)) {
          seen.add(normKey);
          uniqueIds.add(q.id);
        }
      }

      const yearMap = new Map<number, number>();
      const difficultyBreakdown = { EASY: 0, MEDIUM: 0, HARD: 0 };
      const formatCounts: Record<QuestionFormatTag | "ALL", number> = {
        ALL: sorted.length,
        STATEMENT: 0,
        DIAGRAM: 0,
        NUMERICAL: 0,
        MATCH_TABLE: 0,
        PASSAGE: 0,
        MCQ: 0,
      };
      let recentCount = 0;

      const workstationItems: WorkstationQuestionItem[] = sorted.map((rawQ, idx) => {
        const sanitized = sanitizeQuestionRecord(rawQ);
        const formatTag = classifyQuestionFormat(sanitized);

        formatCounts[formatTag] += 1;
        difficultyBreakdown[sanitized.difficulty] =
          (difficultyBreakdown[sanitized.difficulty] || 0) + 1;
        if (sanitized.year) {
          yearMap.set(sanitized.year, (yearMap.get(sanitized.year) || 0) + 1);
          if (sanitized.year >= 2024) recentCount += 1;
        }

        const expObj = rawQ.aiExplanation as Record<string, any> | null;
        const hasSolution = Boolean(
          expObj &&
            (expObj.stepByStep || expObj.solutionHtml || expObj.text || expObj.concept)
        );

        return {
          id: sanitized.id,
          practiceIndex: idx,
          type: sanitized.type,
          formatTag,
          difficulty: sanitized.difficulty,
          text: sanitized.text,
          passage: sanitized.passage || null,
          imageUrls: sanitized.imageUrls || [],
          year: sanitized.year,
          shift: sanitized.shift || null,
          idealTime: sanitized.idealTime || 60,
          hasSolution,
          isUnique: uniqueIds.has(sanitized.id),
          isDuplicate: !uniqueIds.has(sanitized.id),
        };
      });

      displayOrdered = [...workstationItems].sort((a, b) => {
        if (b.year !== a.year) return (b.year || 0) - (a.year || 0);
        return a.practiceIndex - b.practiceIndex;
      });
      totalCountVal = workstationItems.length;

      const yearBreakdown = Array.from(yearMap.entries())
        .map(([year, count]) => ({ year, count }))
        .sort((a, b) => b.year - a.year);

      overviewPayload = {
        yearBreakdown,
        difficultyBreakdown,
        formatCounts,
        recentCount,
        uniqueCount: uniqueIds.size,
      };

      if (chapterWsStaticCache.size >= 80) {
        const oldest = chapterWsStaticCache.keys().next().value;
        if (oldest) chapterWsStaticCache.delete(oldest);
      }
      chapterWsStaticCache.set(chapterId, {
        questions: displayOrdered,
        totalCount: totalCountVal,
        overview: overviewPayload,
        expiresAt: Date.now() + CHAPTER_WS_TTL_MS,
      });
    }

    const dbQuestionStatus: ChapterWorkstationResult["dbQuestionStatus"] = {};
    const attemptBuckets = new Map<
      string,
      {
        id: string;
        examName: string;
        createdAt: Date;
        totalScore: number;
        totalTime: number;
        chapterQuestions: number;
        chapterCorrect: number;
        chapterAttempted: number;
      }
    >();

    for (const row of telemetryRows) {
      if (!dbQuestionStatus[row.questionId]) {
        dbQuestionStatus[row.questionId] = {
          isCorrect: row.isCorrect,
          selectedOption: row.studentAnswer,
          timestamp: row.attempt.createdAt.getTime(),
        };
      }
      const existingAttempt = attemptBuckets.get(row.attempt.id) || {
        id: row.attempt.id,
        examName: row.attempt.examName,
        createdAt: row.attempt.createdAt,
        totalScore: row.attempt.totalScore,
        totalTime: row.attempt.totalTime,
        chapterQuestions: 0,
        chapterCorrect: 0,
        chapterAttempted: 0,
      };
      existingAttempt.chapterQuestions += 1;
      if (row.studentAnswer !== null && row.studentAnswer !== "") {
        existingAttempt.chapterAttempted += 1;
      }
      if (row.isCorrect) existingAttempt.chapterCorrect += 1;
      attemptBuckets.set(row.attempt.id, existingAttempt);
    }

    const testHistory: ChapterAttemptHistoryItem[] = Array.from(attemptBuckets.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 20)
      .map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }));

    return {
      success: true,
      questions: displayOrdered,
      totalCount: totalCountVal,
      bookmarkedIds: bookmarks.map((b) => b.questionId),
      dbQuestionStatus,
      testHistory,
      overview: overviewPayload,
    };
  } catch (err: any) {
    console.error("getChapterWorkstationDataAction Error:", err);
    return {
      ...emptyResult,
      error: err?.message || "Failed to load chapter workstation",
    };
  }
}
