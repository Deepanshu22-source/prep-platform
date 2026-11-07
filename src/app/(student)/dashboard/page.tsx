"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Target,
  BookOpen,
  Layers,
  AlertCircle,
  Flame,
  Calendar,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getDashboardAnalytics,
  getMarksComparativeAnalytics,
  MarksComparativeAnalyticsResult,
} from "@/actions/analytics";
import {
  getUserDailyActivityAction,
  ActivityStats,
  ActivityDay,
} from "@/actions/userActivity";
import ResumePracticeCard from "@/components/dashboard/ResumePracticeCard";
import HomeSubjectProgress from "@/components/dashboard/HomeSubjectProgress";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v3";

export default function DashboardPage() {
  const { user, loading, targetExam } = useUser();
  const router = useRouter();

  const [dailyGoal, setDailyGoal] = useState<number>(30);
  const [hasCachedData, setHasCachedData] = useState(false);
  const [activityStats, setActivityStats] = useState<ActivityStats>({
    todayCount: 0,
    todayCorrect: 0,
    todayTimeSpent: 0,
    dailyGoal: 30,
    currentStreak: 0,
    longestStreak: 0,
    totalQuestionsYear: 0,
    totalCorrectYear: 0,
    activeDaysCount: 0,
    accuracyYear: 0,
    goalAchievedToday: false,
  });
  const [analytics, setAnalytics] = useState<any>(null);
  const [marksData, setMarksData] = useState<MarksComparativeAnalyticsResult | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // 1. Instant 0ms hydration from cache
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedGoal = localStorage.getItem("user_daily_goal");
      if (savedGoal) {
        const parsed = parseInt(savedGoal, 10);
        if (!isNaN(parsed) && parsed > 0) setDailyGoal(parsed);
      }

      try {
        const cachedRaw = localStorage.getItem(STATS_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached && typeof cached === "object") {
            if (cached.stats) setActivityStats(cached.stats);
            if (cached.analytics) setAnalytics(cached.analytics);
            if (cached.marksData) setMarksData(cached.marksData);
            setHasCachedData(true);
            setStatsLoading(false);
          }
        }
      } catch {}
    }
  }, []);

  // 2. Background fresh fetch
  const loadData = useCallback(
    async (userId: string, currentGoal: number, exam: string) => {
      try {
        const [activityRes, anly, comparative] = await Promise.all([
          getUserDailyActivityAction(userId, { dailyGoal: currentGoal }),
          getDashboardAnalytics(userId).catch(() => ({ success: false, stats: null })),
          getMarksComparativeAnalytics(userId, exam).catch(() => null),
        ]);

        if (activityRes.success && activityRes.stats) {
          setActivityStats(activityRes.stats);
        }

        if (anly.success && anly.stats) {
          setAnalytics(anly);
        }

        if (comparative && comparative.success) {
          setMarksData(comparative);
        }

        if (typeof window !== "undefined" && activityRes.stats) {
          try {
            localStorage.setItem(
              STATS_CACHE_KEY,
              JSON.stringify({
                timestamp: Date.now(),
                stats: activityRes.stats,
                analytics: anly.success ? anly : null,
                marksData: comparative?.success ? comparative : null,
              })
            );
          } catch {}
        }
      } catch (e) {
        console.error("Dashboard data load error:", e);
      } finally {
        setStatsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    } else if (user) {
      loadData(user.id, dailyGoal, targetExam);
    }
  }, [user, loading, router, dailyGoal, targetExam, loadData]);

  const handleGoalChange = (newGoal: number) => {
    setDailyGoal(newGoal);
    if (typeof window !== "undefined") {
      localStorage.setItem("user_daily_goal", String(newGoal));
    }
    if (user?.id) {
      loadData(user.id, newGoal, targetExam);
    }
  };

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Aspirant";
  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? (user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant")
    : rawName;

  const goalPercent = Math.min(100, Math.round((activityStats.todayCount / dailyGoal) * 100));

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-2 font-sans">
      
      {/* ── 1. QUIET HEADER ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
            Welcome back, {userName}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Targeting <span className="font-semibold text-zinc-700 dark:text-zinc-200">{targetExam}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-mono border border-zinc-200/80 dark:border-white/[0.08]">
            <span>{activityStats.todayCount} / {dailyGoal} Qs Today</span>
          </div>
        </div>
      </div>

      {/* ── 2. HERO: CONTINUE WHERE YOU LEFT OFF ───────────────────────── */}
      <ResumePracticeCard
        targetExam={targetExam}
        upNextFromAnalytics={analytics?.stats?.upNext}
      />

      {/* ── 3. PRACTICE MODES (4 MINIMAL TILES, ZERO TEXT CLUTTER) ─────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        
        {/* Full Mock */}
        <Link
          href="/exam?type=full"
          className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Target className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              Full Mock
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              60m • 100 Qs
            </div>
          </div>
        </Link>

        {/* Sectional Drill */}
        <Link
          href="/exam?type=subject"
          className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-500/40 transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              Sectional Drill
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              25m Speed
            </div>
          </div>
        </Link>

        {/* Chapter Practice */}
        <Link
          href={`/library?exam=${encodeURIComponent(targetExam)}`}
          className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-500/40 transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
              Chapter-Wise
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              NCERT Bank
            </div>
          </div>
        </Link>

        {/* My Mistakes */}
        <Link
          href="/mistakes"
          className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
              My Mistakes
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
              Error Vault
            </div>
          </div>
        </Link>

      </div>

      {/* ── 4. YOUR PROGRESS (MARKS-GRADE SYLLABUS OVERVIEW) ────────────── */}
      <HomeSubjectProgress
        targetExam={targetExam}
        data={marksData}
        isLoading={statsLoading && !hasCachedData}
      />

      {/* ── 5. TODAY'S TARGET & EXAM COUNTDOWN (COMPACT ROW) ───────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        
        {/* Card 1: Today's Practice Target */}
        <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
              Daily Practice Target
            </span>
            <span className="text-xs font-mono font-bold text-zinc-600 dark:text-zinc-300">
              {activityStats.todayCount} / {dailyGoal} Qs ({goalPercent}%)
            </span>
          </div>

          <div className="w-full bg-zinc-100 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden mb-3">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${Math.max(2, goalPercent)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span>Goal:</span>
              {[15, 30, 50].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGoalChange(g)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                    dailyGoal === g
                      ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold"
                      : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-white/[0.1]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <Link
              href="/analytics"
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              View Analytics ➔
            </Link>
          </div>
        </div>

        {/* Card 2: Exam Target Details */}
        <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
              Target Exam Session
            </span>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              TCS iON Shift
            </span>
          </div>

          <div>
            <div className="text-sm font-bold text-zinc-900 dark:text-white">
              {targetExam} 2026
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Sept 15, 2026 • ~312 days remaining
            </p>
          </div>

          <div className="pt-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 flex items-center justify-between border-t border-zinc-100 dark:border-white/[0.06] mt-3">
            <span>202 Official Shifts (20,200 Qs)</span>
            <Link
              href={`/library?exam=${encodeURIComponent(targetExam)}`}
              className="text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white font-sans font-medium"
            >
              Open Library ➔
            </Link>
          </div>
        </div>

      </div>

    </div>
  );
}
