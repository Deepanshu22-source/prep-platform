"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Target,
  BookOpen,
  Layers,
  ArrowRight,
  Brain,
  Zap,
  Flame,
  Calendar,
  Sparkles,
  AlertCircle,
  TrendingUp,
  Radio,
  Sliders,
  Compass,
} from "lucide-react";
import { motion } from "framer-motion";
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
import DailyGoalRing from "@/components/DailyGoalRing";
import ActivityHeatmap from "@/components/ActivityHeatmap";
import ExamReadinessCard from "@/components/dashboard/ExamReadinessCard";
import ResumePracticeCard from "@/components/dashboard/ResumePracticeCard";
import HomeSubjectProgress from "@/components/dashboard/HomeSubjectProgress";
import ExamPulseWidget from "@/components/dashboard/ExamPulseWidget";
import { AppleCard } from "@/components/ui";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v2";

function DailyGoalRingSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs animate-pulse h-[220px]">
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
    <div className="relative rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs space-y-6 animate-pulse">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-white/[0.08]">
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
  const [marksData, setMarksData] = useState<MarksComparativeAnalyticsResult | null>(null);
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
        const cachedRaw = localStorage.getItem(STATS_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached && typeof cached === "object") {
            if (cached.stats) setActivityStats(cached.stats);
            if (cached.activityMap) setActivityMap(cached.activityMap);
            if (cached.analytics) setAnalytics(cached.analytics);
            if (cached.marksData) setMarksData(cached.marksData);
            setHasCachedData(true);
            setStatsLoading(false);
          }
        }
      } catch (err) {
        console.warn("Could not read dashboard cache:", err);
      }
    }
  }, []);

  // 2. Fetch fresh analytics in background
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
          setActivityMap(activityRes.activityMap || {});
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
                activityMap: activityRes.activityMap,
                analytics: anly.success ? anly : null,
                marksData: comparative?.success ? comparative : null,
              })
            );
          } catch {
            // Ignore storage errors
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
      loadData(user.id, dailyGoal, targetExam);
    }
  }, [user, loading, router, dailyGoal, targetExam, loadData]);

  const handleGoalChange = (newGoal: number) => {
    setDailyGoal(newGoal);
    if (user?.id) {
      loadData(user.id, newGoal, targetExam);
    }
  };

  const showSkeleton = statsLoading && !hasCachedData;

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Aspirant";

  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? (user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant")
    : rawName;

  return (
    <div className="space-y-7 max-w-6xl mx-auto py-3 font-sans">
      
      {/* ── 1. APPLE PAGE HEADER (AIRY, FOCUSED, ZERO CARD FATIGUE) ─────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-[#30D158]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              TCS iON CBT Engine
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="text-xs font-mono font-medium text-zinc-500 dark:text-zinc-400">
              {targetExam}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
            Welcome back, {userName}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Authentic PYQ shift papers, NCERT rationalized syllabus, and real-time pacing telemetry.
          </p>
        </div>

        {/* Top Badges & Library CTA */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="w-4 h-4 fill-current text-amber-500 dark:text-amber-400" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 font-mono">
            <span>{activityStats.todayCount}/{dailyGoal} Qs Target</span>
          </div>

          <Link
            href={`/library?exam=${encodeURIComponent(targetExam)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
          >
            <span>Practice Library</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ── 2. HERO: "RESUME PRACTICE" (1-CLICK CONTINUATION OF LATEST SESSION) ─────── */}
      <ResumePracticeCard
        targetExam={targetExam}
        upNextFromAnalytics={analytics?.stats?.upNext}
      />

      {/* ── 3. DUAL HABIT & EXAM READINESS BENTO ROW ───────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* Left 7 cols: Daily Goal Ring */}
        <div className="lg:col-span-7 h-full">
          {showSkeleton ? (
            <DailyGoalRingSkeleton />
          ) : (
            <DailyGoalRing
              stats={activityStats}
              activityMap={activityMap}
              userId={user?.id}
              onGoalChange={handleGoalChange}
            />
          )}
        </div>

        {/* Right 5 cols: Exam Readiness Card */}
        <div className="lg:col-span-5 h-full">
          <ExamReadinessCard
            targetExam={targetExam}
            totalQuestionsSolved={activityStats.totalQuestionsYear}
            accuracy={activityStats.accuracyYear}
            predictedPercentile={analytics?.stats?.probability}
          />
        </div>

      </div>

      {/* ── 4. PRIMARY PRACTICE MODES (4 APPLE INTERACTIVE CARDS) ────────────── */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-600 dark:text-[#30D158]" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              Choose How You Want to Practice
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-white/40">
            Official TCS iON & NTA Pattern
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Mode 1: Full Mock */}
          <Link href="/exam?type=full" className="block h-full group">
            <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                    <Target className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    60m • 100 Qs
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  Full Mock Test
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Full-length official pattern timed simulation with AI percentile ranking.
                </p>
              </div>
              <div className="pt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                <span>Start CBT Mock</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </AppleCard>
          </Link>

          {/* Mode 2: Sectional Drill */}
          <Link href="/exam?type=subject" className="block h-full group">
            <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-500/40 transition-all">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    25m • Sectional
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  Sectional Drill
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Sectional timer to build speed, eliminate hesitation, and master weak topics.
                </p>
              </div>
              <div className="pt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <span>Sectional Drill</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </AppleCard>
          </Link>

          {/* Mode 3: Chapter Practice */}
          <Link href={`/library?exam=${encodeURIComponent(targetExam)}`} className="block h-full group">
            <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-500/40 transition-all">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                    <Layers className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    Chapter-Wise
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                  Chapter Practice
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Target specific NCERT chapters with instant solutions and shift breakdown.
                </p>
              </div>
              <div className="pt-3 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <span>Browse Chapters</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </AppleCard>
          </Link>

          {/* Mode 4: My Mistakes & Vault */}
          <Link href="/mistakes" className="block h-full group">
            <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/10 dark:bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    Error Vault
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                  My Mistakes
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Re-attempt incorrectly answered and bookmarked questions with explanations.
                </p>
              </div>
              <div className="pt-3 text-xs font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                <span>Open Error Vault</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </AppleCard>
          </Link>

        </div>
      </div>

      {/* ── 5. SUBJECT MASTERY & SYLLABUS PROGRESS (MARKS-GRADE DIRECT OVERVIEW) ── */}
      <HomeSubjectProgress
        targetExam={targetExam}
        data={marksData}
        isLoading={statsLoading}
      />

      {/* ── 6. CONSISTENCY MATRIX & 365-DAY ACTIVITY HEATMAP ────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-[#30D158]" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              Practice Consistency & Daily Activity
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
            {activityStats.activeDaysCount} Days Active This Year
          </span>
        </div>

        {/* 3 Unified Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <AppleCard variant="default" padding="md">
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
          </AppleCard>

          <AppleCard variant="default" padding="md">
            <span className="text-[11px] text-zinc-500 dark:text-white/50 uppercase tracking-wider font-semibold block mb-1">
              Average Accuracy
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-[#30D158] tracking-tight">
                {analytics?.stats?.accuracy || activityStats.accuracyYear || 0}%
              </span>
              <span className="text-xs text-zinc-400 dark:text-white/40">clean answers</span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/40 mt-1">
              High accuracy reduces negative marking risk
            </p>
          </AppleCard>

          <AppleCard variant="default" padding="md">
            <span className="text-[11px] text-zinc-500 dark:text-white/50 uppercase tracking-wider font-semibold block mb-1">
              Active Study Days
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-bold text-blue-600 dark:text-[#0A84FF] tracking-tight">
                {activityStats.activeDaysCount || analytics?.stats?.totalAttempts || 0}
              </span>
              <span className="text-xs text-zinc-400 dark:text-white/40">days logged</span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/40 mt-1">
              Consistent daily practice builds long-term recall
            </p>
          </AppleCard>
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

      {/* ── 7. EXAM PULSE (LIVE OFFICIAL NOTIFICATIONS & BULLETINS) ─────────── */}
      <div className="space-y-3.5 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              Official Exam Pulse & Notifications
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            TCS iON / SSC Official Feeds
          </span>
        </div>

        <ExamPulseWidget targetExam={targetExam} />
      </div>

    </div>
  );
}
