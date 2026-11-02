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
