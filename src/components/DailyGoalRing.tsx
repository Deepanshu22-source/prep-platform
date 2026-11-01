"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { Flame, CheckCircle2, Trophy, ArrowRight, Settings2, Sparkles, Zap } from "lucide-react";
import { ActivityStats, ActivityDay, claimDailyGoalRewardAction } from "@/actions/userActivity";

interface DailyGoalRingProps {
  stats: ActivityStats;
  activityMap?: Record<string, ActivityDay>;
  userId?: string;
  onGoalChange?: (newGoal: number) => void;
  onRewardClaimed?: (bonus: number) => void;
}

export default function DailyGoalRing({
  stats,
  activityMap,
  userId,
  onGoalChange,
  onRewardClaimed
}: DailyGoalRingProps) {
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState(false);

  const radius = 54;
  const strokeWidth = 9;
  const circumference = 2 * Math.PI * radius; // ~339.29

  const currentGoal = stats.dailyGoal || 30;
  const percentage = Math.min(100, Math.round((stats.todayCount / currentGoal) * 100));
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  const isGoalReached = stats.todayCount >= currentGoal;
  const remainingQuestions = Math.max(0, currentGoal - stats.todayCount);

  const goalOptions = [15, 30, 50, 100];

  // Compute current week days (Mon - Sun)
  const weekDays = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday...
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMonday);

    const days = [];
    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const isToday = d.toDateString() === now.toDateString();
      const isFuture = d > now && !isToday;
      const dayData = activityMap ? activityMap[dateKey] : null;
      const count = dayData ? dayData.count : 0;
      const isDone = count >= currentGoal || (isToday && stats.todayCount >= currentGoal);

      days.push({
        label: dayLabels[i],
        dateKey,
        count: isToday ? stats.todayCount : count,
        isToday,
        isFuture,
        isDone,
      });
    }
    return days;
  }, [activityMap, stats.todayCount, currentGoal]);

  const handleSelectGoal = (goal: number) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("user_daily_goal", String(goal));
    }
    if (onGoalChange) {
      onGoalChange(goal);
    }
    setIsEditingGoal(false);
  };

  const handleClaimReward = async () => {
    if (!userId || claiming || claimedReward) return;
    setClaiming(true);
    try {
      const res = await claimDailyGoalRewardAction(userId);
      if (res.success) {
        setClaimedReward(true);
        // Celebration fireworks!
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#fbbf24", "#f59e0b", "#10b981", "#34d399", "#22d3ee"],
        });
        if (onRewardClaimed) {
          onRewardClaimed(res.bonus || 50);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="apple-card p-6 flex flex-col justify-between h-full relative overflow-hidden">
      {/* Background subtle tint when target achieved */}
      {isGoalReached && (
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#30D158]/10 rounded-full blur-3xl pointer-events-none" />
      )}

      <div className="space-y-5">
        {/* Top Badges: Streak & Target Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-[#FF9F0A]">
              <Flame className="w-3.5 h-3.5 fill-[#FF9F0A] text-[#FF9F0A]" />
              <span>{stats.currentStreak} Day Streak</span>
            </span>

            {stats.longestStreak > stats.currentStreak && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400 dark:text-white/40">
                <Trophy className="w-3 h-3 text-zinc-400 dark:text-white/40" />
                Best: {stats.longestStreak}d
              </span>
            )}
          </div>

          {/* Goal Customizer Button */}
          <button
            onClick={() => setIsEditingGoal(!isEditingGoal)}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-white/60 hover:text-black dark:hover:text-white px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] transition-colors cursor-pointer"
            title="Change daily question target"
          >
            <Settings2 className="w-3.5 h-3.5 text-zinc-400 dark:text-white/50" />
            <span>Target: {currentGoal} Qs</span>
          </button>
        </div>

        {/* Inline Goal Selector if editing */}
        {isEditingGoal && (
          <div className="p-3 bg-zinc-100 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
            <span className="text-xs text-zinc-700 dark:text-white/70 font-medium">Daily Target:</span>
            <div className="flex items-center gap-1.5">
              {goalOptions.map(opt => (
                <button
                  key={opt}
                  onClick={() => handleSelectGoal(opt)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    opt === currentGoal
                      ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                      : "bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-white/60 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] hover:text-black dark:hover:text-white"
                  }`}
                >
                  {opt} Qs
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Middle: Apple Fitness-Style Progress Ring + Details */}
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
          {/* SVG Circular Progress Ring */}
          <div className="relative flex-shrink-0 flex items-center justify-center">
            <svg
              width="130"
              height="130"
              viewBox="0 0 140 140"
              className="transform -rotate-90"
            >
              <defs>
                <linearGradient id="appleGreenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#30D158" />
                  <stop offset="100%" stopColor="#25A244" />
                </linearGradient>
                <linearGradient id="appleGoldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFD60A" />
                  <stop offset="100%" stopColor="#30D158" />
                </linearGradient>
              </defs>

              {/* Background Recessed Track */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-zinc-200 dark:text-white/[0.08] fill-none"
              />

              {/* Animated Progress Indicator */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke={`url(#${isGoalReached ? "appleGoldGradient" : "appleGreenGradient"})`}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                className="transition-all duration-1000 ease-out"
              />
            </svg>

            {/* Centered Number Counter */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {stats.todayCount}
              </span>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-white/50">
                / {currentGoal} Qs
              </span>
            </div>
          </div>

          {/* Headline & Description */}
          <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
                {isGoalReached ? "Daily Goal Crushed! 🎉" : "Daily Practice Target"}
              </h3>
              {isGoalReached && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#30D158]/20 text-[#30D158] border border-[#30D158]/30">
                  100% Done
                </span>
              )}
            </div>

            <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
              {isGoalReached ? (
                <>
                  You solved <span className="text-zinc-900 dark:text-white font-medium">{stats.todayCount} questions</span> today ({stats.todayCorrect} correct). Outstanding discipline!
                </>
              ) : (
                <>
                  <span className="text-zinc-900 dark:text-white font-medium">{remainingQuestions} more questions</span> needed to reach today's target and maintain your daily streak.
                </>
              )}
            </p>

            {/* 7-Day Habit Momentum Strip */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-1">
                <span>THIS WEEK&apos;S CADENCE</span>
                <span>{isGoalReached ? "Target Met" : `${stats.todayCount}/${currentGoal} Qs`}</span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {weekDays.map(day => (
                  <div
                    key={day.dateKey}
                    className={`flex flex-col items-center justify-center py-1 rounded-lg border text-center transition-all ${
                      day.isToday
                        ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-bold ring-1 ring-emerald-500/30"
                        : day.isDone
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : day.isFuture
                        ? "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.04] dark:border-white/[0.04] text-zinc-300 dark:text-zinc-600"
                        : "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.06] text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    <span className="text-[9px] font-medium uppercase">{day.label}</span>
                    <div className="mt-0.5">
                      {day.isDone ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shadow-xs" />
                      ) : day.isToday ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
                      ) : day.count > 0 ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700 inline-block" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions Bar */}
      <div className="pt-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.08] dark:border-white/[0.08]">
        {/* Today's accuracy stat */}
        <div className="text-xs text-zinc-500 dark:text-white/50">
          Today&apos;s Accuracy:{" "}
          <span className="text-zinc-900 dark:text-white font-semibold">
            {stats.todayCount > 0 ? Math.round((stats.todayCorrect / stats.todayCount) * 100) : 0}%
          </span>
        </div>

        {/* CTAs */}
        <div className="flex items-center gap-2">
          {isGoalReached && !claimedReward && (
            <button
              onClick={handleClaimReward}
              disabled={claiming}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#FF9F0A] hover:bg-[#FFAE26] text-black transition-transform active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{claiming ? "Claiming..." : "Claim +50 Coins 🪙"}</span>
            </button>
          )}

          {claimedReward && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF9F0A] bg-black/[0.04] dark:bg-white/[0.06] px-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.08]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              +50 Coins Claimed!
            </span>
          )}

          <Link
            href="/exam?type=chapter&submode=drill"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-[#E5E5EA] transition-all active:scale-[0.97] shadow-sm cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 fill-current text-emerald-400 dark:text-emerald-600" />
            <span>{isGoalReached ? "Keep Practicing" : "Continue Practice Sprint"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
