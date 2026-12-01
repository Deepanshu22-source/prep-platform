"use server";

import fs from "fs";
import path from "path";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

export interface SubjectMasteryStat {
  totalAttempted: number;
  correct: number;
  accuracy: number;
}

export async function getDashboardAnalytics(userId: string, targetExam: string = "SSC CGL (Tier 1)") {
  try {
    // 1. Fetch all attempts and telemetry for the user (optimized light selection)
    const attempts = await prisma.attempt.findMany({
      where: { userId },
      select: {
        id: true,
        totalScore: true,
        createdAt: true,
        telemetry: {
          select: {
            timeSpent: true,
            isCorrect: true,
            question: {
              select: {
                idealTime: true,
                subject: { select: { id: true, name: true } },
                chapter: { select: { id: true, name: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    if (attempts.length === 0) {
      const normalizedTarget = decodeURIComponent(targetExam).replace(/_/g, " ").trim();
      const phase = await prisma.examPhase.findFirst({
        where: {
          OR: [
            { name: { equals: normalizedTarget, mode: "insensitive" } },
            { name: { contains: normalizedTarget, mode: "insensitive" } }
          ]
        },
        include: {
          subjects: {
            include: {
              chapters: {
                include: {
                  _count: { select: { questions: true } }
                },
                take: 1
              }
            },
            take: 1
          }
        }
      });

      const firstSub = phase?.subjects[0];
      const firstCh = firstSub?.chapters[0];

      return {
        success: true,
        hasData: false,
        stats: {
          totalAttempts: 0,
          totalQuestions: 0,
          accuracy: 0,
          probability: "0.0",
          buckets: { perfect: 0, overtime: 0, wasted: 0, blindGuess: 0, normalIncorrect: 0 },
          recentScores: [],
          upNext: {
            subject: firstSub?.name || "General Intelligence",
            subjectId: firstSub?.id,
            chapter: firstCh?.name || "Topic Practice",
            chapterId: firstCh?.id,
            totalInChapter: firstCh?._count?.questions || 0,
            solvedInChapter: 0
          },
          subjectStats: {}
        }
      };
    }

    // 2. Initialize Behavioral Buckets
    let totalQuestions = 0;
    let totalCorrect = 0;
    let perfect = 0;
    let overtime = 0;
    let wasted = 0;
    let blindGuess = 0;
    let normalIncorrect = 0;

    // 3. Process every single answered question
    attempts.forEach(attempt => {
      attempt.telemetry.forEach(log => {
        totalQuestions++;
        const idealTime = log.question.idealTime || 60;
        
        // Dynamic threshold: At least 20% of ideal time, but ALWAYS at least 3 seconds (Human Cognitive Floor)
        const calculatedBlindThreshold = idealTime * 0.2;
        const blindThreshold = Math.max(3, calculatedBlindThreshold); 

        if (log.isCorrect) {
          totalCorrect++;
          if (log.timeSpent <= idealTime) {
            perfect++;
          } else {
            overtime++;
          }
        } else {
          // Absolute Human Limit: If you answer wrong in under 3 seconds, it's always a blind guess regardless of ideal time.
          if (log.timeSpent <= blindThreshold || log.timeSpent <= 3) {
            blindGuess++;
          } else if (log.timeSpent > idealTime) {
            wasted++;
          } else {
            normalIncorrect++;
          }
        }
      });
    });

    if (totalQuestions === 0) {
      return { success: true, hasData: false };
    }

    // 4. Calculate Predictive Selection Probability Algorithm
    // Base: Pure Accuracy Percentage
    const rawAccuracy = (totalCorrect / totalQuestions) * 100;
    
    // 5. Aggregate Real Subject Mastery Telemetry
    const subjectStats: Record<string, SubjectMasteryStat> = {};
    attempts.forEach(attempt => {
      attempt.telemetry.forEach(log => {
        const subjName = log.question?.subject?.name;
        if (subjName) {
          if (!subjectStats[subjName]) {
            subjectStats[subjName] = { totalAttempted: 0, correct: 0, accuracy: 0 };
          }
          subjectStats[subjName].totalAttempted++;
          if (log.isCorrect) {
            subjectStats[subjName].correct++;
          }
        }
      });
    });

    for (const key of Object.keys(subjectStats)) {
      const s = subjectStats[key];
      s.accuracy = s.totalAttempted > 0 ? Math.round((s.correct / s.totalAttempted) * 100) : 0;
    }
    
    // Penalties: 
    // Wasted Time indicates poor exam strategy (-0.5% per wasted question)
    // Blind Guesses indicate lack of knowledge (-1% per blind guess)
    const wastedPenalty = (wasted / totalQuestions) * 10;
    const blindPenalty = (blindGuess / totalQuestions) * 20;
    
    // Calculate final probability (bounded between 5% and 99%)
    let probability = rawAccuracy - wastedPenalty - blindPenalty;
    // Add a slight "curve" based on volume (more questions answered = higher confidence/bonus)
    const volumeBonus = Math.min((totalQuestions / 100) * 5, 5);
    probability += volumeBonus;

    if (isNaN(probability) || !Number.isFinite(probability)) {
      probability = 0;
    } else {
      probability = Math.max(5, Math.min(99, probability));
    }

    // Determine "Up Next" based on the last question they interacted with
    let upNext: {
      subject: string;
      chapter: string;
      chapterId?: string;
      subjectId?: string;
      totalInChapter: number;
      solvedInChapter: number;
    } = {
      subject: "Quantitative Aptitude",
      chapter: "Profit, Loss & Discount",
      totalInChapter: 0,
      solvedInChapter: 0
    };
    
    if (attempts[0] && attempts[0].telemetry.length > 0) {
      const lastQ = attempts[0].telemetry[0].question;
      if (lastQ.subject && lastQ.chapter) {
        const chapterId = lastQ.chapter.id;
        const totalInChapter = await prisma.question.count({ where: { chapterId } });
        const solvedInChapter = await prisma.telemetry.count({
          where: {
            attempt: { userId },
            question: { chapterId }
          }
        });

        upNext = {
          subject: lastQ.subject.name,
          subjectId: lastQ.subject.id,
          chapter: lastQ.chapter.name,
          chapterId,
          totalInChapter,
          solvedInChapter
        };
      }
    }

    return {
      success: true,
      hasData: true,
      stats: {
        totalAttempts: attempts.length,
        totalQuestions,
        accuracy: Math.round(rawAccuracy) || 0,
        probability: Number.isFinite(probability) ? probability.toFixed(1) : "0.0",
        buckets: {
          perfect,
          overtime,
          wasted,
          blindGuess,
          normalIncorrect
        },
        recentScores: attempts.slice(0, 5).map(a => a.totalScore).reverse(),
        upNext,
        subjectStats
      }
    };

  } catch (error) {
    console.error("Analytics Error:", error);
    return { success: false, error: "Failed to load analytics" };
  }
}

export async function getDailyGamificationStats(userId: string) {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todayAttempts = await prisma.attempt.findMany({
      where: {
        userId,
        createdAt: { gte: startOfDay }
      },
      include: {
        telemetry: true
      }
    });

    let questionsAttemptedToday = 0;
    let questionsCorrectToday = 0;

    todayAttempts.forEach(attempt => {
      attempt.telemetry.forEach(t => {
        // Filter out completely untouched questions (0 seconds spent and 0 swaps)
        if (t.timeSpent > 0 || t.answerSwaps > 0 || t.isCorrect) {
          questionsAttemptedToday++;
          if (t.isCorrect) {
            questionsCorrectToday++;
          }
        }
      });
    });

    // Hybrid Gamification Logic:
    // Progress Bar = Effort (questionsAttemptedToday)
    // Points = Accuracy (questionsCorrectToday * 10 coins)
    const pointsEarnedToday = questionsCorrectToday * 10;

    return {
      success: true,
      questionsAttemptedToday,
      pointsEarnedToday,
      dailyGoal: 30
    };
  } catch (error) {
    console.error("Daily Stats Error:", error);
    return { success: false, questionsAttemptedToday: 0, pointsEarnedToday: 0, dailyGoal: 30 };
  }
}

/**
 * PHASE 3 KILLER FEATURE: Aggregated Cognitive Pacing Matrix
 * Analyzes telemetry across all attempts to power the radar chart and AI coaching.
 */
export async function getUserPacingAnalyticsAction(userId: string) {
  try {
    const attempts = await prisma.attempt.findMany({
      where: { userId },
      select: {
        telemetry: {
          select: {
            questionId: true,
            timeSpent: true,
            isCorrect: true,
            studentAnswer: true,
            question: {
              select: { idealTime: true }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" },
      take: 20
    });

    const allLogs = attempts.flatMap(a => a.telemetry);
    if (allLogs.length === 0) {
      return { success: true, hasData: false, report: null };
    }

    const { generateCognitivePacingReport } = await import("@/lib/analytics/pacing");
    const report = generateCognitivePacingReport(allLogs);

    return {
      success: true,
      hasData: true,
      totalAttemptsAnalyzed: attempts.length,
      report
    };
  } catch (error: any) {
    console.error("getUserPacingAnalyticsAction Error:", error);
    return { success: false, hasData: false, error: error?.message || "Failed to load pacing analytics", report: null };
  }
}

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

  // 1. In-memory check
  let phaseData = phaseBankCache.get(normalizedTarget);
  if (phaseData && Date.now() - phaseData.timestamp < PHASE_CACHE_TTL_MS) {
    return { normalizedTarget, ...phaseData };
  }

  // 2. Persistent disk check
  const cachePath = getPhaseDiskCachePath(normalizedTarget);
  try {
    if (fs.existsSync(cachePath)) {
      const raw = fs.readFileSync(cachePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && parsed.phase && Date.now() - (parsed.timestamp || 0) < PHASE_CACHE_TTL_MS) {
        phaseBankCache.set(normalizedTarget, parsed);
        return { normalizedTarget, ...parsed };
      }
    }
  } catch (err) {
    console.warn("Analytics phase disk cache read warning:", err);
  }

  // 3. Database fetch (cached across serverless instances via Next.js Data Cache + parallelized)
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
              where: { subjectId: { in: subjectIds } },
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

  const { phase, chapters, questionYearCounts, distinctShifts } = await fetchFromDb(
    normalizedTarget,
    safeRaw
  );

  phaseData = {
    timestamp: Date.now(),
    phase,
    chapters,
    questionYearCounts,
    distinctShifts
  };

  phaseBankCache.set(normalizedTarget, phaseData);
  try {
    fs.writeFileSync(cachePath, JSON.stringify(phaseData));
  } catch (err) {
    console.warn("Analytics phase disk cache write warning:", err);
  }

  return { normalizedTarget, ...phaseData };
}

export async function getMarksComparativeAnalytics(
  userId: string,
  targetExam: string = "SSC CGL (Tier 1)"
): Promise<MarksComparativeAnalyticsResult> {
  try {
    const {
      normalizedTarget,
      phase,
      questionYearCounts,
      distinctShifts
    } = await loadCachedPhaseMetadata(targetExam);

    const subjects = phase?.subjects || [];
    const subjectIds = new Set(subjects.map((s: any) => s.id));

    const distinctYears = Array.from(
      new Set(
        questionYearCounts
          .map((q: any) => q.year)
          .filter((y: any): y is number => typeof y === "number" && !isNaN(y) && y > 1990)
      )
    ).sort((a: any, b: any) => Number(b) - Number(a));

    const availableYears = ["All Years", ...distinctYears.map(String)];

    // Bank map by year and subjectId: bankMap[yearStr][subjectId] = count
    const bankMap: Record<string, Record<string, number>> = {};
    for (const q of questionYearCounts) {
      const yr = String(q.year || "Unknown");
      if (!bankMap[yr]) bankMap[yr] = {};
      bankMap[yr][q.subjectId] = q._count.id;
    }

    const shiftsPerYear: Record<string, number> = {};
    for (const s of distinctShifts) {
      const yr = String(s.year || "Unknown");
      shiftsPerYear[yr] = (shiftsPerYear[yr] || 0) + 1;
    }
    shiftsPerYear["All Years"] = distinctShifts.length;

    // 3. Fetch User Attempts & Telemetry (including question.year)
    const attempts = await prisma.attempt.findMany({
      where: { userId },
      select: {
        createdAt: true,
        telemetry: {
          select: {
            timeSpent: true,
            isCorrect: true,
            question: {
              select: {
                id: true,
                year: true,
                difficulty: true,
                subjectId: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // 4. Build User Solved & Accuracy Maps (Both Year-wise and All-years)
    const userYearMap: Record<string, Record<string, { attempted: number; correct: number }>> = {};
    const userAllYearsMap: Record<string, { attempted: number; correct: number }> = {};
    for (const s of subjects) {
      userAllYearsMap[s.id] = { attempted: 0, correct: 0 };
    }

    for (const a of attempts) {
      for (const t of a.telemetry) {
        const yr = String(t.question?.year || "Unknown");
        const sId = t.question?.subjectId;
        if (sId && subjectIds.has(sId)) {
          // By year
          if (!userYearMap[yr]) userYearMap[yr] = {};
          if (!userYearMap[yr][sId]) userYearMap[yr][sId] = { attempted: 0, correct: 0 };
          userYearMap[yr][sId].attempted++;
          if (t.isCorrect) userYearMap[yr][sId].correct++;

          // All years
          if (!userAllYearsMap[sId]) userAllYearsMap[sId] = { attempted: 0, correct: 0 };
          userAllYearsMap[sId].attempted++;
          if (t.isCorrect) userAllYearsMap[sId].correct++;
        }
      }
    }

    // 5. Build Temporal Windows (Weekly & Monthly)
    const now = new Date();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const weeklyIntervals: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
    for (let i = 3; i >= 0; i--) {
      const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      const label = i === 0 
        ? "Current" 
        : `${start.getDate()}-${end.getDate()} ${monthNames[end.getMonth()]}`;
      weeklyIntervals.push({ label, start, end, isCurrent: i === 0 });
    }

    const monthlyIntervals: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
    for (let i = 3; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      const label = `${monthNames[d.getMonth()]}`;
      monthlyIntervals.push({ label, start, end, isCurrent: i === 0 });
    }

    const difficulties = ["ALL", "EASY", "MEDIUM", "HARD"];
    const defaultColors = ["#F97316", "#10B981", "#3B82F6", "#8B5CF6", "#EC4899"];

    // 6. Precompute Data For Each Year in availableYears
    const progressByYear: Record<string, YearProgressData> = {};

    for (const yr of availableYears) {
      let yrAttempted = 0;
      let yrBank = 0;

      const subjectsResult: SubjectProgressItem[] = subjects.map((s: any, idx: number) => {
        let total = 0;
        let attempted = 0;
        let correct = 0;

        if (yr === "All Years") {
          total = s._count.questions;
          attempted = userAllYearsMap[s.id]?.attempted || 0;
          correct = userAllYearsMap[s.id]?.correct || 0;
        } else {
          total = bankMap[yr]?.[s.id] || 0;
          attempted = userYearMap[yr]?.[s.id]?.attempted || 0;
          correct = userYearMap[yr]?.[s.id]?.correct || 0;
        }

        yrAttempted += attempted;
        yrBank += total;

        const pct = total > 0 ? (attempted / total) * 100 : 0;
        const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

        let color = defaultColors[idx % defaultColors.length];
        const lower = s.name.toLowerCase();
        if (lower.includes("physic") || lower.includes("quant")) color = "#F97316";
        else if (lower.includes("chem") || lower.includes("reason")) color = "#10B981";
        else if (lower.includes("math") || lower.includes("comprehension") || lower.includes("english")) color = "#3B82F6";
        else if (lower.includes("aware") || lower.includes("general")) color = "#8B5CF6";

        return {
          id: s.id,
          name: s.name,
          attempted,
          total,
          chaptersCount: s._count?.chapters || 0,
          percentage: Number(pct.toFixed(2)),
          accuracy: acc,
          color
        };
      });

      const overallPct = yrBank > 0 ? Number(((yrAttempted / yrBank) * 100).toFixed(2)) : 0;

      // Temporal attempt analysis for this year (or all years)
      const weeklyResult: Record<string, MetricPeriodItem[]> = {};
      const monthlyResult: Record<string, MetricPeriodItem[]> = {};

      for (const diff of difficulties) {
        weeklyResult[diff] = weeklyIntervals.map(interval => {
          let count = 0;
          let totalTime = 0;
          let correct = 0;

          for (const a of attempts) {
            const aDate = new Date(a.createdAt);
            if (aDate >= interval.start && aDate <= interval.end) {
              for (const t of a.telemetry) {
                const matchSubject = Boolean(t.question?.subjectId && subjectIds.has(t.question.subjectId));
                const matchYear = yr === "All Years" || String(t.question.year) === yr;
                const matchDiff = diff === "ALL" || t.question.difficulty === diff;
                if (matchSubject && matchYear && matchDiff) {
                  count++;
                  totalTime += t.timeSpent || 0;
                  if (t.isCorrect) correct++;
                }
              }
            }
          }

          return {
            label: interval.label,
            attempted: count,
            timePerQ: count > 0 ? Math.round(totalTime / count) : 0,
            accuracy: count > 0 ? Math.round((correct / count) * 100) : 0,
            isCurrent: interval.isCurrent
          };
        });

        monthlyResult[diff] = monthlyIntervals.map(interval => {
          let count = 0;
          let totalTime = 0;
          let correct = 0;

          for (const a of attempts) {
            const aDate = new Date(a.createdAt);
            if (aDate >= interval.start && aDate <= interval.end) {
              for (const t of a.telemetry) {
                const matchSubject = Boolean(t.question?.subjectId && subjectIds.has(t.question.subjectId));
                const matchYear = yr === "All Years" || String(t.question.year) === yr;
                const matchDiff = diff === "ALL" || t.question.difficulty === diff;
                if (matchSubject && matchYear && matchDiff) {
                  count++;
                  totalTime += t.timeSpent || 0;
                  if (t.isCorrect) correct++;
                }
              }
            }
          }

          return {
            label: interval.label,
            attempted: count,
            timePerQ: count > 0 ? Math.round(totalTime / count) : 0,
            accuracy: count > 0 ? Math.round((correct / count) * 100) : 0,
            isCurrent: interval.isCurrent
          };
        });
      }

      const currentWeekItem = weeklyResult["ALL"][3];
      const prevActiveWeek = [...weeklyResult["ALL"]].reverse().find(w => w.attempted > 0) || currentWeekItem;

      const currentMonthItem = monthlyResult["ALL"][3];
      const prevActiveMonth = [...monthlyResult["ALL"]].reverse().find(m => m.attempted > 0) || currentMonthItem;

      progressByYear[yr] = {
        overall: {
          totalAttempted: yrAttempted,
          totalBankQuestions: yrBank,
          totalShifts: shiftsPerYear[yr] || 0,
          percentage: overallPct
        },
        subjects: subjectsResult,
        detailedAnalysis: {
          weekly: weeklyResult,
          monthly: monthlyResult,
          currentWeeklyHighlight: {
            attempted: currentWeekItem.attempted > 0 ? currentWeekItem.attempted : prevActiveWeek.attempted,
            timePerQ: currentWeekItem.attempted > 0 ? currentWeekItem.timePerQ : prevActiveWeek.timePerQ,
            accuracy: currentWeekItem.attempted > 0 ? currentWeekItem.accuracy : prevActiveWeek.accuracy
          },
          currentMonthlyHighlight: {
            attempted: currentMonthItem.attempted > 0 ? currentMonthItem.attempted : prevActiveMonth.attempted,
            timePerQ: currentMonthItem.attempted > 0 ? currentMonthItem.timePerQ : prevActiveMonth.timePerQ,
            accuracy: currentMonthItem.attempted > 0 ? currentMonthItem.accuracy : prevActiveMonth.accuracy
          }
        }
      };
    }

    const defaultYearData = progressByYear["All Years"] || {
      overall: { totalAttempted: 0, totalBankQuestions: 0, totalShifts: 0, percentage: 0 },
      subjects: [],
      detailedAnalysis: {
        weekly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
        monthly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
        currentWeeklyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 },
        currentMonthlyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 }
      }
    };

    return {
      success: true,
      hasData: attempts.length > 0 || defaultYearData.overall.totalBankQuestions > 0,
      targetExam: phase?.name || normalizedTarget,
      availableYears,
      progressByYear,
      overall: defaultYearData.overall,
      subjects: defaultYearData.subjects,
      detailedAnalysis: defaultYearData.detailedAnalysis
    };
  } catch (error: any) {
    console.error("getMarksComparativeAnalytics Error:", error);
    return {
      success: false,
      hasData: false,
      targetExam,
      availableYears: ["All Years"],
      progressByYear: {},
      overall: { totalAttempted: 0, totalBankQuestions: 0, totalShifts: 0, percentage: 0 },
      subjects: [],
      detailedAnalysis: {
        weekly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
        monthly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
        currentWeeklyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 },
        currentMonthlyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 }
      }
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

  const {
    computeDeepAnalyticsBundles,
  } = await import("@/lib/analytics/deepAnalyticsEngine");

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
