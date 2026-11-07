"use server";

import { prisma } from "@/lib/prisma";

export interface SubjectMasteryStat {
  totalAttempted: number;
  correct: number;
  accuracy: number;
}

export async function getDashboardAnalytics(userId: string) {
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
                subject: { select: { name: true } },
                chapter: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    if (attempts.length === 0) {
      return { success: true, hasData: false };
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
    let upNext = {
      subject: "Quantitative Aptitude", // Fallback
      chapter: "Geometry & Mensuration" // Fallback
    };
    
    if (attempts[0] && attempts[0].telemetry.length > 0) {
      const lastQ = attempts[0].telemetry[0].question;
      if (lastQ.subject && lastQ.chapter) {
        upNext = {
          subject: lastQ.subject.name,
          chapter: lastQ.chapter.name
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
      include: {
        telemetry: {
          include: {
            question: {
              include: { chapter: true, subject: true }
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

export interface MarksComparativeAnalyticsResult {
  success: boolean;
  hasData: boolean;
  targetExam: string;
  overall: {
    totalAttempted: number;
    totalBankQuestions: number;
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

export async function getMarksComparativeAnalytics(
  userId: string,
  targetExam: string = "SSC CGL (Tier 1)"
): Promise<MarksComparativeAnalyticsResult> {
  try {
    const rawTarget = targetExam || "SSC CGL (Tier 1)";
    const normalizedTarget = decodeURIComponent(rawTarget).replace(/_/g, " ").trim();

    // 1. Resolve Exam Phase & Subjects
    const phase = await prisma.examPhase.findFirst({
      where: {
        OR: [
          { name: { equals: normalizedTarget, mode: "insensitive" } },
          { name: { contains: normalizedTarget, mode: "insensitive" } },
          { name: { contains: rawTarget, mode: "insensitive" } }
        ]
      },
      include: {
        subjects: {
          include: {
            _count: { select: { questions: true } }
          }
        }
      }
    });

    const subjects = phase?.subjects || [];
    const subjectIds = new Set(subjects.map(s => s.id));

    // 2. Fetch User Attempts & Telemetry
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
                difficulty: true,
                subjectId: true,
                subject: { select: { id: true, name: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // 3. Calculate Subject Mastery & Overall Progress
    const subjectStats: Record<string, { attempted: number; correct: number }> = {};
    for (const s of subjects) {
      subjectStats[s.id] = { attempted: 0, correct: 0 };
    }

    let totalAttempted = 0;
    const totalBankQuestions = subjects.reduce((sum, s) => sum + s._count.questions, 0);

    for (const a of attempts) {
      for (const t of a.telemetry) {
        const sId = t.question?.subjectId;
        if (sId && subjectStats[sId]) {
          subjectStats[sId].attempted++;
          if (t.isCorrect) subjectStats[sId].correct++;
          totalAttempted++;
        }
      }
    }

    const defaultColors = ["#F97316", "#10B981", "#3B82F6", "#8B5CF6", "#EC4899"];
    const subjectsResult: SubjectProgressItem[] = subjects.map((s, idx) => {
      const stats = subjectStats[s.id] || { attempted: 0, correct: 0 };
      const pct = s._count.questions > 0 ? (stats.attempted / s._count.questions) * 100 : 0;
      const acc = stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
      
      let color = defaultColors[idx % defaultColors.length];
      const lower = s.name.toLowerCase();
      if (lower.includes("physic") || lower.includes("quant")) color = "#F97316"; // Orange
      else if (lower.includes("chem") || lower.includes("reason")) color = "#10B981"; // Green
      else if (lower.includes("math") || lower.includes("comprehension") || lower.includes("english")) color = "#3B82F6"; // Blue
      else if (lower.includes("aware") || lower.includes("general")) color = "#8B5CF6"; // Purple

      return {
        id: s.id,
        name: s.name,
        attempted: stats.attempted,
        total: s._count.questions,
        percentage: Number(pct.toFixed(2)),
        accuracy: acc,
        color
      };
    });

    const overallPercentage = totalBankQuestions > 0 ? Number(((totalAttempted / totalBankQuestions) * 100).toFixed(2)) : 0;

    // 4. Calculate 4-Week and 4-Month Temporal Comparisons
    const now = new Date();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    // 4 Weekly intervals ending today
    const weeklyIntervals: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
    for (let i = 3; i >= 0; i--) {
      const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      const label = `${start.getDate()} ${monthNames[start.getMonth()]}-${end.getDate()} ${monthNames[end.getMonth()]}`;
      weeklyIntervals.push({ label, start, end, isCurrent: i === 0 });
    }

    // 4 Monthly intervals ending current month
    const monthlyIntervals: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
    for (let i = 3; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
      const label = `${monthNames[d.getMonth()]}`;
      monthlyIntervals.push({ label, start, end, isCurrent: i === 0 });
    }

    const difficulties = ["ALL", "EASY", "MEDIUM", "HARD"];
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
              if (diff === "ALL" || t.question.difficulty === diff) {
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
              if (diff === "ALL" || t.question.difficulty === diff) {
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

    // Determine current highlights (fallback to last active period if current week is zero)
    const currentWeekItem = weeklyResult["ALL"][3];
    const prevActiveWeek = [...weeklyResult["ALL"]].reverse().find(w => w.attempted > 0) || currentWeekItem;
    
    const currentMonthItem = monthlyResult["ALL"][3];
    const prevActiveMonth = [...monthlyResult["ALL"]].reverse().find(m => m.attempted > 0) || currentMonthItem;

    return {
      success: true,
      hasData: attempts.length > 0 || totalBankQuestions > 0,
      targetExam: phase?.name || normalizedTarget,
      overall: {
        totalAttempted,
        totalBankQuestions,
        percentage: overallPercentage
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
  } catch (error: any) {
    console.error("getMarksComparativeAnalytics Error:", error);
    return {
      success: false,
      hasData: false,
      targetExam,
      overall: { totalAttempted: 0, totalBankQuestions: 0, percentage: 0 },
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
