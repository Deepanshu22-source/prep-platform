"use server";

import fs from "fs";
import path from "path";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

export interface SubjectProgressItem {
  id: string;
  name: string;
  attempted: number;
  total: number;
  chaptersCount: number;
  percentage: number;
  accuracy: number;
  color: string;
}

export interface MetricPeriodItem {
  label: string;
  attempted: number;
  timePerQ: number; // in seconds
  accuracy: number; // percentage
  isCurrent: boolean;
}

export interface YearProgressData {
  overall: {
    totalAttempted: number;
    totalBankQuestions: number;
    totalShifts: number;
    percentage: number;
  };
  subjects: SubjectProgressItem[];
  detailedAnalysis: {
    weekly: Record<string, MetricPeriodItem[]>;
    monthly: Record<string, MetricPeriodItem[]>;
    currentWeeklyHighlight: {
      attempted: number;
      timePerQ: number;
      accuracy: number;
    };
    currentMonthlyHighlight: {
      attempted: number;
      timePerQ: number;
      accuracy: number;
    };
  };
}

export interface MarksComparativeAnalyticsResult {
  success: boolean;
  hasData: boolean;
  targetExam: string;
  availableYears: string[];
  progressByYear: Record<string, YearProgressData>;
  overall: {
    totalAttempted: number;
    totalBankQuestions: number;
    totalShifts: number;
    percentage: number;
  };
  subjects: SubjectProgressItem[];
  detailedAnalysis: {
    weekly: Record<string, MetricPeriodItem[]>;
    monthly: Record<string, MetricPeriodItem[]>;
    currentWeeklyHighlight: {
      attempted: number;
      timePerQ: number;
      accuracy: number;
    };
    currentMonthlyHighlight: {
      attempted: number;
      timePerQ: number;
      accuracy: number;
    };
  };
}

interface PhaseBankCache {
  timestamp: number;
  phase: any;
  chapters: any[];
  questionYearCounts: any[];
  distinctShifts: any[];
}

const phaseBankCache = new Map<string, PhaseBankCache>();
const PHASE_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24-hour cache for static exam phase metadata

function getPhaseDiskCachePath(normalizedTarget: string): string {
  const safe = normalizedTarget.toLowerCase().replace(/[^a-z0-9]/g, "_");
  return path.join("/tmp", `prep_phase_meta_${safe}.json`);
}

async function loadCachedPhaseMetadata(rawTarget: string) {
  const safeRaw = rawTarget || "SSC CGL (Tier 1)";
  const normalizedTarget = decodeURIComponent(safeRaw).replace(/_/g, " ").trim();

  let phaseData = phaseBankCache.get(normalizedTarget);
  if (phaseData && Date.now() - phaseData.timestamp < PHASE_CACHE_TTL_MS) {
    return { normalizedTarget, ...phaseData };
  }

  const cachePath = getPhaseDiskCachePath(normalizedTarget);
  try {
    if (fs.existsSync(cachePath)) {
      const raw = fs.readFileSync(cachePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed.phase &&
        Date.now() - (parsed.timestamp || 0) < PHASE_CACHE_TTL_MS
      ) {
        phaseBankCache.set(normalizedTarget, parsed);
        return { normalizedTarget, ...parsed };
      }
    }
  } catch (err) {
    console.warn("Analytics phase disk cache read warning:", err);
  }

  const fetchFromDb = unstable_cache(
    async (norm: string, raw: string) => {
      const foundPhase = await prisma.examPhase.findFirst({
        where: {
          OR: [
            { name: { equals: norm, mode: "insensitive" } },
            { name: { contains: norm, mode: "insensitive" } },
            { name: { contains: raw, mode: "insensitive" } },
          ],
        },
        include: {
          subjects: {
            include: {
              _count: { select: { questions: true, chapters: true } },
            },
          },
        },
      });

      if (!foundPhase) {
        return {
          phase: null,
          chapters: [] as any[],
          questionYearCounts: [] as any[],
          distinctShifts: [] as any[],
        };
      }

      const subjectIds = foundPhase.subjects.map((s: any) => s.id);
      const [qYearCounts, dShifts, chList] = await Promise.all([
        (prisma.question as any).groupBy({
          by: ["year", "subjectId"],
          where: { examPhaseId: foundPhase.id },
          _count: { id: true },
        }),
        (prisma.question as any).groupBy({
          by: ["year", "shift"],
          where: { examPhaseId: foundPhase.id },
        }),
        subjectIds.length > 0
          ? prisma.chapter.findMany({
              where: {
                subjectId: { in: subjectIds },
                OR: [{ status: null }, { status: { not: "REMOVED" } }],
              },
              select: {
                id: true,
                name: true,
                subjectId: true,
                _count: { select: { questions: true } },
              },
            })
          : Promise.resolve([]),
      ]);

      return {
        phase: foundPhase,
        chapters: chList,
        questionYearCounts: qYearCounts,
        distinctShifts: dShifts,
      };
    },
    ["prep-phase-analytics-meta-v2", normalizedTarget],
    { revalidate: 3600 }
  );

  const { phase, chapters, questionYearCounts, distinctShifts } =
    await fetchFromDb(normalizedTarget, safeRaw);

  phaseData = {
    timestamp: Date.now(),
    phase,
    chapters,
    questionYearCounts,
    distinctShifts,
  };

  phaseBankCache.set(normalizedTarget, phaseData);
  try {
    fs.writeFileSync(cachePath, JSON.stringify(phaseData));
  } catch (err) {
    console.warn("Analytics phase disk cache write warning:", err);
  }

  return { normalizedTarget, ...phaseData };
}

export interface DashboardSummaryPayload {
  success: boolean;
  hasData: boolean;
  totalAttempts: number;
  totalQuestions: number;
  accuracy: number;
  probability: string;
  totalBankQuestions: number;
  totalShifts: number;
  upNext: {
    subject: string;
    subjectId?: string;
    chapter: string;
    chapterId?: string;
    totalInChapter: number;
    solvedInChapter: number;
  };
}

/**
 * Single consolidated Dashboard summary action:
 * Shares `loadCachedPhaseMetadata` with `/analytics` and fetches user attempts in 1 query.
 */
export async function getDashboardSummaryAction(
  userId: string,
  targetExam: string = "SSC CGL (Tier 1)"
): Promise<DashboardSummaryPayload> {
  try {
    const [phaseMeta, attempts] = await Promise.all([
      loadCachedPhaseMetadata(targetExam),
      prisma.attempt.findMany({
        where: { userId },
        select: {
          id: true,
          createdAt: true,
          telemetry: {
            select: {
              timeSpent: true,
              isCorrect: true,
              studentAnswer: true,
              question: {
                select: {
                  idealTime: true,
                  subject: { select: { id: true, name: true } },
                  chapter: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
    ]);

    const subjects = phaseMeta.phase?.subjects || [];
    const phaseSubjectIds = new Set<string>(subjects.map((s: any) => s.id));
    const totalBankQuestions = subjects.reduce(
      (sum: number, s: any) => sum + (s._count?.questions || 0),
      0
    );
    const totalShifts = Array.isArray(phaseMeta.distinctShifts)
      ? phaseMeta.distinctShifts.length
      : 0;
    const firstSub = subjects[0];
    const firstCh = firstSub
      ? (phaseMeta.chapters || []).find((c: any) => c.subjectId === firstSub.id)
      : undefined;

    const defaultUpNext = {
      subject: firstSub?.name || "General Intelligence",
      subjectId: firstSub?.id,
      chapter: firstCh?.name || "Topic Practice",
      chapterId: firstCh?.id,
      totalInChapter: firstCh?._count?.questions || 0,
      solvedInChapter: 0,
    };

    const scopedAttempts =
      phaseSubjectIds.size > 0
        ? attempts.filter((att) =>
            att.telemetry.some(
              (t) => t.question?.subject?.id && phaseSubjectIds.has(t.question.subject.id)
            )
          )
        : attempts;

    if (scopedAttempts.length === 0) {
      return {
        success: true,
        hasData: false,
        totalAttempts: 0,
        totalQuestions: 0,
        accuracy: 0,
        probability: "0.0",
        totalBankQuestions,
        totalShifts,
        upNext: defaultUpNext,
      };
    }

    let totalQuestions = 0;
    let totalCorrect = 0;
    let wasted = 0;
    let blindGuess = 0;

    for (const attempt of scopedAttempts) {
      for (const log of attempt.telemetry) {
        if (
          phaseSubjectIds.size > 0 &&
          (!log.question?.subject?.id || !phaseSubjectIds.has(log.question.subject.id))
        ) {
          continue;
        }
        const isAnswered =
          log.isCorrect ||
          (log.studentAnswer !== null &&
            log.studentAnswer !== undefined &&
            String(log.studentAnswer).trim() !== "");
        if (!isAnswered) continue;

        totalQuestions++;
        const idealTime = log.question?.idealTime || 60;
        const blindThreshold = Math.max(3, idealTime * 0.2);

        if (log.isCorrect) {
          totalCorrect++;
        } else {
          if (log.timeSpent <= blindThreshold || log.timeSpent <= 3) {
            blindGuess++;
          } else if (log.timeSpent > idealTime) {
            wasted++;
          }
        }
      }
    }

    if (totalQuestions === 0) {
      return {
        success: true,
        hasData: false,
        totalAttempts: scopedAttempts.length,
        totalQuestions: 0,
        accuracy: 0,
        probability: "0.0",
        totalBankQuestions,
        totalShifts,
        upNext: defaultUpNext,
      };
    }

    const rawAccuracy = (totalCorrect / totalQuestions) * 100;
    const wastedPenalty = (wasted / totalQuestions) * 10;
    const blindPenalty = (blindGuess / totalQuestions) * 20;
    const rawReadiness = Math.max(5, Math.min(96, rawAccuracy - wastedPenalty - blindPenalty));
    const sampleConfidence = Math.min(1, totalQuestions / 60);
    let probability = 10 * (1 - sampleConfidence) + rawReadiness * sampleConfidence;
    if (!Number.isFinite(probability)) {
      probability = 5;
    } else {
      probability = Math.max(5, Math.min(97, probability));
    }

    let upNext = defaultUpNext;
    const lastScopedTelemetry = scopedAttempts[0]?.telemetry?.find((t) =>
      phaseSubjectIds.size > 0
        ? Boolean(t.question?.subject?.id && phaseSubjectIds.has(t.question.subject.id))
        : Boolean(t.question?.subject && t.question?.chapter)
    );
    const lastQ = lastScopedTelemetry?.question;
    if (lastQ?.subject && lastQ?.chapter) {
      const chapterId = lastQ.chapter.id;
      const cachedChapter = (phaseMeta.chapters || []).find(
        (c: any) => c.id === chapterId
      );
      const [totalInChapter, solvedInChapter] = await Promise.all([
        cachedChapter
          ? Promise.resolve(cachedChapter._count?.questions || 0)
          : prisma.question.count({ where: { chapterId } }),
        prisma.telemetry.count({
          where: {
            attempt: { userId },
            question: { chapterId },
            studentAnswer: { not: null },
          },
        }),
      ]);
      upNext = {
        subject: lastQ.subject.name,
        subjectId: lastQ.subject.id,
        chapter: lastQ.chapter.name,
        chapterId,
        totalInChapter,
        solvedInChapter,
      };
    }

    return {
      success: true,
      hasData: true,
      totalAttempts: scopedAttempts.length,
      totalQuestions,
      accuracy: Math.round(rawAccuracy) || 0,
      probability: probability.toFixed(1),
      totalBankQuestions,
      totalShifts,
      upNext,
    };
  } catch (error) {
    console.error("getDashboardSummaryAction Error:", error);
    return {
      success: false,
      hasData: false,
      totalAttempts: 0,
      totalQuestions: 0,
      accuracy: 0,
      probability: "0.0",
      totalBankQuestions: 0,
      totalShifts: 0,
      upNext: {
        subject: "Quantitative Aptitude",
        chapter: "Topic Practice",
        totalInChapter: 0,
        solvedInChapter: 0,
      },
    };
  }
}

// In-memory cache for computed deep analytics (TTL: 45s) for instant tab switching
const USER_ANALYTICS_CACHE = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL_MS = 45 * 1000;

export async function invalidateUserAnalyticsCache(userId?: string) {
  if (!userId) {
    USER_ANALYTICS_CACHE.clear();
    return;
  }
  for (const key of USER_ANALYTICS_CACHE.keys()) {
    if (key.startsWith(`${userId}:`)) {
      USER_ANALYTICS_CACHE.delete(key);
    }
  }
}

/**
 * Unified single-round-trip Deep Diagnostics Action for /analytics.
 * Computes ALL, MOCK, and DRILL scope bundles in memory using cached exam taxonomy.
 */
export async function getDeepAnalyticsAction(
  userId: string,
  targetExam: string = "SSC CGL (Tier 1)"
): Promise<import("@/lib/analytics/deepAnalyticsEngine").DeepAnalyticsResponse> {
  const cacheKey = `${userId}:${targetExam}`;
  const cached = USER_ANALYTICS_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const { computeDeepAnalyticsBundles } = await import(
    "@/lib/analytics/deepAnalyticsEngine"
  );

  try {
    const {
      normalizedTarget,
      phase,
      chapters,
      questionYearCounts,
      distinctShifts,
    } = await loadCachedPhaseMetadata(targetExam);

    const attempts = await prisma.attempt.findMany({
      where: { userId },
      select: {
        id: true,
        examName: true,
        totalScore: true,
        totalTime: true,
        createdAt: true,
        telemetry: {
          select: {
            questionId: true,
            timeSpent: true,
            visits: true,
            answerSwaps: true,
            isCorrect: true,
            isMarkedReview: true,
            studentAnswer: true,
            question: {
              select: {
                id: true,
                text: true,
                idealTime: true,
                difficulty: true,
                year: true,
                subjectId: true,
                chapterId: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    const result = computeDeepAnalyticsBundles(
      {
        phaseName: phase?.name || normalizedTarget,
        subjects: phase?.subjects || [],
        chapters: chapters || [],
        questionYearCounts,
        distinctShifts,
      },
      attempts as any,
      phase?.name || normalizedTarget
    );

    USER_ANALYTICS_CACHE.set(cacheKey, { timestamp: Date.now(), data: result });
    return result;
  } catch (error) {
    console.error("getDeepAnalyticsAction Error:", error);
    return computeDeepAnalyticsBundles(
      {
        phaseName: targetExam,
        subjects: [],
        chapters: [],
        questionYearCounts: [],
        distinctShifts: [],
      },
      [],
      targetExam
    );
  }
}
