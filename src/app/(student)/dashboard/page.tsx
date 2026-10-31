"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Target,
  BookOpen,
  Layers,
  ArrowRight,
  RotateCcw,
  Bookmark,
  Sliders,
  Sparkles,
  Flame,
  Brain,
  ShieldCheck,
  Zap,
  TrendingUp,
  Clock,
  Compass,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getDashboardAnalytics } from "@/actions/analytics";
import {
  getUserDailyActivityAction,
  ActivityStats,
  ActivityDay,
} from "@/actions/userActivity";
import DailyGoalRing from "@/components/DailyGoalRing";
import ActivityHeatmap from "@/components/ActivityHeatmap";
import SpotlightCard from "@/components/motion/SpotlightCard";
import ExamReadinessCard from "@/components/dashboard/ExamReadinessCard";
import SubjectMasteryGrid from "@/components/dashboard/SubjectMasteryGrid";
import ExamPulseWidget from "@/components/dashboard/ExamPulseWidget";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v1";

function DailyGoalRingSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] p-6 shadow-md animate-pulse h-[220px]">
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="w-[130px] h-[130px] rounded-full border-8 border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center">
          <div className="w-12 h-6 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
        </div>
        <div className="flex-1 w-full space-y-4">
          <div className="w-28 h-6 bg-black/[0.06] dark:bg-white/[0.08] rounded-full" />
          <div className="w-48 h-6 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
          <div className="w-full max-w-md h-4 bg-black/[0.04] dark:bg-white/[0.05] rounded" />
        </div>
      </div>
    </div>
  );
}

function ActivityHeatmapSkeleton() {
  return (
    <div className="relative rounded-[24px] bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] p-6 shadow-md space-y-6 animate-pulse">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="space-y-2">
          <div className="w-48 h-5 bg-black/[0.06] dark:bg-white/[0.08] rounded" />
          <div className="w-72 h-3.5 bg-black/[0.04] dark:bg-white/[0.05] rounded" />
        </div>
      </div>
      <div className="h-32 bg-black/[0.02] dark:bg-white/[0.02] rounded-xl border border-black/[0.06] dark:border-white/[0.06] flex items-center justify-center">
        <div className="flex items-center gap-2 text-zinc-500 dark:text-white/40 font-mono text-xs">
          <span className="w-2 h-2 rounded-full bg-[#30D158] animate-ping" />
          <span>Loading practice consistency matrix...</span>
        </div>
      </div>
    </div>
  );
}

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
  const [activityMap, setActivityMap] = useState<Record<string, ActivityDay>>({});
  const [analytics, setAnalytics] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // 1. Instant 0ms hydration from localStorage cache
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedGoal = localStorage.getItem("user_daily_goal");
      if (savedGoal) {
        const parsed = parseInt(savedGoal, 10);
        if (!isNaN(parsed) && parsed > 0) {
          setDailyGoal(parsed);
        }
      }

      try {
        const cached = localStorage.getItem(STATS_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.stats) {
            setActivityStats(parsed.stats);
            if (parsed.activityMap) setActivityMap(parsed.activityMap);
            if (parsed.analytics) setAnalytics(parsed.analytics);
            setHasCachedData(true);
            setStatsLoading(false);
          }
        }
      } catch {
        // Fallback
      }
    }
  }, []);

  const loadData = useCallback(
    async (userId: string, currentGoal: number) => {
      try {
        const [activityRes, anly] = await Promise.all([
          getUserDailyActivityAction(userId, { dailyGoal: currentGoal }),
          getDashboardAnalytics(userId),
        ]);

        if (activityRes.success) {
          setActivityStats(activityRes.stats);
          setActivityMap(activityRes.activityMap);
        }
        if (anly.success) {
          setAnalytics(anly);
        }

        // Cache for 0ms subsequent renders
        if (typeof window !== "undefined" && activityRes.success) {
          try {
            localStorage.setItem(
              STATS_CACHE_KEY,
              JSON.stringify({
                stats: activityRes.stats,
                activityMap: activityRes.activityMap,
                analytics: anly.success ? anly : null,
              })
            );
          } catch {
            // Ignore quota errors
          }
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
      loadData(user.id, dailyGoal);
    }
  }, [user, loading, router, dailyGoal, loadData]);

  const handleGoalChange = (newGoal: number) => {
    setDailyGoal(newGoal);
    if (user?.id) {
      loadData(user.id, newGoal);
    }
  };

  const showSkeleton = statsLoading && !hasCachedData;

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Aspirant";

  // Prevent database roll numbers / IDs like 25F2006508 from appearing as a greeting name
  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? (user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant")
    : rawName;

  return (
    <div className="space-y-7 max-w-6xl mx-auto py-2 font-sans">
      
      {/* ── 1. UNIFIED APPLE HERO ────────────────────────────────────────────── */}
      <div className="apple-card p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#30D158]/10 border border-[#30D158]/20 text-xs font-semibold text-[#30D158]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] animate-pulse" />
            <span>Target: {targetExam}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
            Welcome back, {userName}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
            Jump straight into your daily 25-question practice sprint or pick an authentic CBT simulation below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
          <Link
            href="/exam?type=chapter&submode=drill"
            className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-[#E5E5EA] font-semibold text-xs sm:text-sm shadow-sm transition-all active:scale-[0.97] cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Start Practice Sprint</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/library"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-white/80 font-medium text-xs transition-all active:scale-[0.97] cursor-pointer"
          >
            <span>All Chapters</span>
          </Link>
        </div>
      </div>

      {/* ── 2. DUAL PILLAR BENTO ROW: HABIT FORGE + EXAM READINESS ───────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* Pillar 1: Daily Target & Streak Ring (Cols 1-7) */}
        <div className="lg:col-span-7 h-full">
          {showSkeleton ? (
            <DailyGoalRingSkeleton />
          ) : (
            <DailyGoalRing
              stats={activityStats}
              userId={user?.id}
              onGoalChange={handleGoalChange}
            />
          )}
        </div>

        {/* Pillar 2: Target Exam Readiness & Countdown (Cols 8-12) */}
        <div className="lg:col-span-5 h-full">
          <ExamReadinessCard
            targetExam={targetExam}
            totalQuestionsSolved={activityStats.totalQuestionsYear}
            accuracy={activityStats.accuracyYear}
            predictedPercentile={analytics?.stats?.probability}
          />
        </div>

      </div>

      {/* ── 2.5 EXAM PULSE: STREAM-SCOPED BULLETINS ─────────────────────────── */}
      <ExamPulseWidget targetExam={targetExam} />

      {/* ── 3. INTERACTIVE PRACTICE MODES (APPLE BENTO) ───────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-[#30D158]" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              Choose How You Want to Practice
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-white/40">
            Official NTA & TCS Pattern
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Mode 1: Full Mock */}
          <Link href="/exam?type=full" className="block h-full group">
            <div className="apple-card apple-card-hover p-5 sm:p-6 flex flex-col justify-between h-full min-h-[180px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                  <Target className="w-5 h-5 text-zinc-800 dark:text-white" />
                </div>
                <span className="text-xs text-zinc-400 dark:text-white/40 font-medium">01</span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1">
                  Full Mock Test
                </h3>
                <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                  Full-length official pattern timed simulation with AI percentile ranking.
                </p>
              </div>
              <div className="pt-4 text-xs font-medium text-zinc-700 dark:text-white/70 group-hover:text-black dark:group-hover:text-white flex items-center gap-1 transition-colors">
                <span>Start CBT Mock</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Mode 2: Subject-Wise */}
          <Link href="/exam?type=subject" className="block h-full group">
            <div className="apple-card apple-card-hover p-5 sm:p-6 flex flex-col justify-between h-full min-h-[180px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                  <BookOpen className="w-5 h-5 text-zinc-800 dark:text-white" />
                </div>
                <span className="text-xs text-zinc-400 dark:text-white/40 font-medium">02</span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1">
                  Subject-Wise Drill
                </h3>
                <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                  Sectional test timer to build speed and accuracy in weak subjects.
                </p>
              </div>
              <div className="pt-4 text-xs font-medium text-zinc-700 dark:text-white/70 group-hover:text-black dark:group-hover:text-white flex items-center gap-1 transition-colors">
                <span>Sectional Drill</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Mode 3: Chapter Test */}
          <Link href="/exam?type=chapter" className="block h-full group">
            <div className="apple-card apple-card-hover p-5 sm:p-6 flex flex-col justify-between h-full min-h-[180px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                  <Layers className="w-5 h-5 text-zinc-800 dark:text-white" />
                </div>
                <span className="text-xs text-zinc-400 dark:text-white/40 font-medium">03</span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1">
                  Chapter Test
                </h3>
                <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                  Target specific 2026 NCERT topics to solidify foundational concepts.
                </p>
              </div>
              <div className="pt-4 text-xs font-medium text-zinc-700 dark:text-white/70 group-hover:text-black dark:group-hover:text-white flex items-center gap-1 transition-colors">
                <span>Chapter Test</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Mode 4: Custom PYQ Builder */}
          <Link href="/practice/custom" className="block h-full group">
            <div className="apple-card apple-card-hover p-5 sm:p-6 flex flex-col justify-between h-full min-h-[180px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                  <Sliders className="w-5 h-5 text-zinc-800 dark:text-white" />
                </div>
                <span className="text-xs text-zinc-400 dark:text-white/40 font-medium">04</span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white mb-1">
                  Custom PYQ Builder
                </h3>
                <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                  Filter by shift years, multiple chapters, and Drill vs CBT dual mode.
                </p>
              </div>
              <div className="pt-4 text-xs font-medium text-zinc-700 dark:text-white/70 group-hover:text-black dark:group-hover:text-white flex items-center gap-1 transition-colors">
                <span>Build Custom Test</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* ── 4. SUBJECT MASTERY & WEAK-ZONE RADAR ──────────────────────────────── */}
      <SubjectMasteryGrid targetExam={targetExam} />

      {/* ── 5. PERFORMANCE & PRACTICE CONSISTENCY ─────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-4 h-4 text-[#30D158]" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              Practice Consistency & Telemetry
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-white/40">
            365-Day Activity Matrix
          </span>
        </div>

        {/* 3 Unified Apple Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="apple-card p-5">
            <span className="text-[11px] text-zinc-500 dark:text-white/50 uppercase tracking-wider font-semibold block mb-1">
              Questions Solved
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {activityStats.totalQuestionsYear || analytics?.stats?.totalQuestions || 0}
              </span>
              <span className="text-xs text-zinc-400 dark:text-white/40">questions</span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/40 mt-1">
              Total questions practiced in past 365 days
            </p>
          </div>

          <div className="apple-card p-5">
            <span className="text-[11px] text-zinc-500 dark:text-white/50 uppercase tracking-wider font-semibold block mb-1">
              Average Accuracy
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#30D158] tracking-tight">
                {analytics?.stats?.accuracy || activityStats.accuracyYear || 0}%
              </span>
              <span className="text-xs text-zinc-400 dark:text-white/40">clean answers</span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/40 mt-1">
              High accuracy reduces negative marking risk
            </p>
          </div>

          <div className="apple-card p-5">
            <span className="text-[11px] text-zinc-500 dark:text-white/50 uppercase tracking-wider font-semibold block mb-1">
              Active Study Days
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#0A84FF] tracking-tight">
                {activityStats.activeDaysCount || analytics?.stats?.totalAttempts || 0}
              </span>
              <span className="text-xs text-zinc-400 dark:text-white/40">days logged</span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/40 mt-1">
              Consistent daily practice builds long-term recall
            </p>
          </div>
        </div>

        {/* 365-Day Activity Heatmap */}
        {showSkeleton ? (
          <ActivityHeatmapSkeleton />
        ) : (
          <ActivityHeatmap
            activityMap={activityMap}
            stats={activityStats}
          />
        )}
      </div>

    </div>
  );
}
