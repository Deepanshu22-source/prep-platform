"use server";

import { prisma } from "@/lib/prisma";

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  count: number; // Questions attempted
  correct: number; // Questions answered correctly
  timeSpent: number; // Seconds spent
  accuracy: number; // Percentage (0 - 100)
  level: number; // 0, 1, 2, 3, 4 (for heatmap color tiers)
}

export interface ActivityStats {
  todayCount: number;
  todayCorrect: number;
  todayTimeSpent: number;
  dailyGoal: number;
  currentStreak: number;
  longestStreak: number;
  totalQuestionsYear: number;
  totalCorrectYear: number;
  activeDaysCount: number;
  accuracyYear: number;
  goalAchievedToday: boolean;
}

export interface UserDailyActivityResponse {
  success: boolean;
  error?: string;
  activityMap: Record<string, ActivityDay>;
  activityList: ActivityDay[];
  stats: ActivityStats;
}

/**
 * Format a Date object to YYYY-MM-DD string
 */
function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Map question count to intensity level (0-4)
 */
function calculateLevel(count: number): number {
  if (count === 0) return 0;
  if (count < 10) return 1;
  if (count < 20) return 2;
  if (count < 40) return 3;
  return 4;
}

/**
 * PHASE 2 KILLER FEATURE: 365-Day Activity Heatmap & Habit Engine
 * Aggregates all question attempts and telemetry by calendar date.
 */
export async function getUserDailyActivityAction(
  userId: string,
  options?: { year?: number; dailyGoal?: number }
): Promise<UserDailyActivityResponse> {
  try {
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        activityMap: {},
        activityList: [],
        stats: getEmptyStats(options?.dailyGoal || 30)
      };
    }

    const dailyGoal = options?.dailyGoal && options.dailyGoal > 0 ? options.dailyGoal : 30;

    // Calculate rolling 365 days range up to end of today
    const now = new Date();
    const todayKey = formatDateKey(now);

    const startDate = new Date(now);
    startDate.setDate(now.getDate() - 364);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(now);
    endDate.setHours(23, 59, 59, 999);

    // Fetch attempts within the 365-day window for this user (optimized field selection)
    const attempts = await prisma.attempt.findMany({
      where: {
        userId,
        createdAt: {
          gte: startDate,
          lte: endDate
        }
      },
      select: {
        createdAt: true,
        telemetry: {
          select: {
            timeSpent: true,
            answerSwaps: true,
            studentAnswer: true,
            isCorrect: true
          }
        }
      },
      orderBy: {
        createdAt: "asc"
      }
    });

    // Initialize the complete 365-day date map
    const activityMap: Record<string, ActivityDay> = {};
    const cur = new Date(startDate);
    while (cur <= endDate) {
      const key = formatDateKey(cur);
      activityMap[key] = {
        date: key,
        count: 0,
        correct: 0,
        timeSpent: 0,
        accuracy: 0,
        level: 0
      };
      cur.setDate(cur.getDate() + 1);
    }

    // Populate data from attempts & telemetry
    attempts.forEach(attempt => {
      const key = formatDateKey(new Date(attempt.createdAt));
      if (!activityMap[key]) {
        activityMap[key] = {
          date: key,
          count: 0,
          correct: 0,
          timeSpent: 0,
          accuracy: 0,
          level: 0
        };
      }

      attempt.telemetry.forEach(t => {
        // Count ONLY genuinely answered questions so viewing/skipping unanswered questions never inflates daily streak
        const hasValidAnswer =
          t.studentAnswer !== null &&
          t.studentAnswer !== undefined &&
          String(t.studentAnswer).trim() !== "";
        if (hasValidAnswer || t.isCorrect) {
          activityMap[key].count += 1;
          activityMap[key].timeSpent += t.timeSpent || 0;
          if (t.isCorrect) {
            activityMap[key].correct += 1;
          }
        }
      });
    });

    // Recompute accuracies and color levels
    let totalQuestionsYear = 0;
    let totalCorrectYear = 0;
    let activeDaysCount = 0;

    const activityList: ActivityDay[] = Object.values(activityMap).map(day => {
      const accuracy = day.count > 0 ? Math.round((day.correct / day.count) * 100) : 0;
      const level = calculateLevel(day.count);

      totalQuestionsYear += day.count;
      totalCorrectYear += day.correct;
      if (day.count > 0) activeDaysCount++;

      day.accuracy = accuracy;
      day.level = level;
      return day;
    });

    // Sort list chronologically
    activityList.sort((a, b) => a.date.localeCompare(b.date));

    // Calculate Streaks
    // 1. Current Streak: count backwards from today (or yesterday if today hasn't been active yet)
    let currentStreak = 0;
    const checkDate = new Date(now);
    const todayEntry = activityMap[todayKey];
    
    // If today has count > 0, streak includes today
    // If today is 0, check if yesterday was active to keep streak alive
    let startCheckFromToday = todayEntry && todayEntry.count > 0;
    if (!startCheckFromToday) {
      checkDate.setDate(checkDate.getDate() - 1);
    }

    while (true) {
      const dKey = formatDateKey(checkDate);
      const dayData = activityMap[dKey];
      if (dayData && dayData.count > 0) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    // 2. Longest Streak over the 365-day window
    let longestStreak = 0;
    let runningStreak = 0;

    activityList.forEach(day => {
      if (day.count > 0) {
        runningStreak++;
        if (runningStreak > longestStreak) {
          longestStreak = runningStreak;
        }
      } else {
        runningStreak = 0;
      }
    });

    const todayCount = todayEntry?.count || 0;
    const todayCorrect = todayEntry?.correct || 0;
    const todayTimeSpent = todayEntry?.timeSpent || 0;
    const goalAchievedToday = todayCount >= dailyGoal;

    const accuracyYear =
      totalQuestionsYear > 0 ? Math.round((totalCorrectYear / totalQuestionsYear) * 100) : 0;

    return {
      success: true,
      activityMap,
      activityList,
      stats: {
        todayCount,
        todayCorrect,
        todayTimeSpent,
        dailyGoal,
        currentStreak,
        longestStreak: Math.max(longestStreak, currentStreak),
        totalQuestionsYear,
        totalCorrectYear,
        activeDaysCount,
        accuracyYear,
        goalAchievedToday
      }
    };
  } catch (error: any) {
    console.error("getUserDailyActivityAction Error:", error);
    return {
      success: false,
      error: error?.message || "Failed to load daily activity",
      activityMap: {},
      activityList: [],
      stats: getEmptyStats(options?.dailyGoal || 30)
    };
  }
}

/**
 * Claim Daily Goal Bonus Reward (50 Prep Coins)
 */
export async function claimDailyGoalRewardAction(userId: string) {
  try {
    if (!userId) return { success: false, error: "User ID required" };

    // Update wallet coins by +50
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        walletCoins: { increment: 50 }
      },
      select: { walletCoins: true }
    });

    return { success: true, coins: updated.walletCoins, bonus: 50 };
  } catch (error: any) {
    console.error("claimDailyGoalRewardAction Error:", error);
    return { success: false, error: error?.message || "Failed to claim reward" };
  }
}

function getEmptyStats(dailyGoal: number): ActivityStats {
  return {
    todayCount: 0,
    todayCorrect: 0,
    todayTimeSpent: 0,
    dailyGoal,
    currentStreak: 0,
    longestStreak: 0,
    totalQuestionsYear: 0,
    totalCorrectYear: 0,
    activeDaysCount: 0,
    accuracyYear: 0,
    goalAchievedToday: false
  };
}
