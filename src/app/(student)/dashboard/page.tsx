"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Target,
  BookOpen,
  Layers,
  ArrowRight,
  Sliders,
  Sparkles,
  Brain,
  Zap,
  TrendingUp,
  Compass,
  Radio,
  Calendar,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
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
import ExamReadinessCard from "@/components/dashboard/ExamReadinessCard";
import SubjectMasteryGrid from "@/components/dashboard/SubjectMasteryGrid";
import ExamPulseWidget from "@/components/dashboard/ExamPulseWidget";
import { AppleCard, AppleBadge, AppleSegmentedControl, SegmentOption } from "@/components/ui";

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

const DASHBOARD_TABS: SegmentOption[] = [
  { id: "practice", label: "Practice Hub", icon: <Compass className="w-3.5 h-3.5" /> },
  { id: "mastery", label: "Subject Mastery", icon: <Brain className="w-3.5 h-3.5" /> },
  { id: "analytics", label: "Analytics & Habits", icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: "pulse", label: "Exam Pulse", icon: <Radio className="w-3.5 h-3.5" /> },
];

export default function DashboardPage() {
  const { user, loading, targetExam } = useUser();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<string>("practice");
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
        const cachedRaw = localStorage.getItem(STATS_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached && typeof cached === "object") {
            if (cached.stats) setActivityStats(cached.stats);
            if (cached.activityMap) setActivityMap(cached.activityMap);
            if (cached.analytics) setAnalytics(cached.analytics);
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
    async (userId: string, currentGoal: number) => {
      try {
        const [activityRes, anly] = await Promise.all([
          getUserDailyActivityAction(userId, { dailyGoal: currentGoal }),
          getDashboardAnalytics(userId).catch(() => ({ success: false, stats: null })),
        ]);

        if (activityRes.success && activityRes.stats) {
          setActivityStats(activityRes.stats);
          setActivityMap(activityRes.activityMap || {});
        }

        if (anly.success && anly.stats) {
          setAnalytics(anly);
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

  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? (user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant")
    : rawName;

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-2 font-sans">
      
      {/* ── 1. UNIFIED APPLE HERO (COMPACT, CALM, ZERO CLUTTER) ──────────────── */}
      <AppleCard variant="default" padding="lg" className="border border-zinc-200/90 dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] dark:shadow-none">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2 flex-wrap">
              <AppleBadge variant="emerald" size="sm" dot>
                Target: {targetExam}
              </AppleBadge>
              <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
                Daily Goal: {activityStats.todayCount}/{dailyGoal} Qs
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
              Welcome back, {userName}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
              Your official CBT preparation engine. Focused on authentic TCS iON shifts, NCERT syllabus, and speed pacing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
            <Link
              href="/exam?type=chapter&submode=drill"
              className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-current text-emerald-400 dark:text-emerald-600" />
              <span>Start Daily Sprint</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/library"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-white/80 font-medium text-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <span>PYQ Library</span>
            </Link>
          </div>
        </div>
      </AppleCard>

      {/* ── 2. APPLE PROGRESSIVE DISCLOSURE SEGMENTED DOCK ───────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.06] pb-3 overflow-x-auto scrollbar-none">
        <AppleSegmentedControl
          options={DASHBOARD_TABS}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id)}
          size="md"
        />

        <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500 font-mono shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Active Stream: {targetExam}</span>
        </div>
      </div>

      {/* ── 3. TAB CONTENT VIEWS (SMOOTH ANIMATED SWITCH) ────────────────────── */}
      <AnimatePresence mode="wait">
        
        {/* TAB 1: PRACTICE HUB (DEFAULT CLEAN VIEW) */}
        {activeTab === "practice" && (
          <motion.div
            key="tab-practice"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="space-y-6"
          >
            {/* Dual Pillar Bento Row: Habit Ring + Exam Readiness */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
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

              <div className="lg:col-span-5 h-full">
                <ExamReadinessCard
                  targetExam={targetExam}
                  totalQuestionsSolved={activityStats.totalQuestionsYear}
                  accuracy={activityStats.accuracyYear}
                  predictedPercentile={analytics?.stats?.probability}
                />
              </div>
            </div>

            {/* Choose How You Want to Practice (4 Apple Cards) */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-emerald-600 dark:text-[#30D158]" />
                  <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
                    Select Practice Mode
                  </h2>
                </div>
                <span className="text-xs text-zinc-500 dark:text-white/40">
                  Official TCS iON & NTA Pattern
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Mode 1: Full Mock */}
                <Link href="/exam?type=full" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[170px]">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                        <Target className="w-4 h-4 text-zinc-800 dark:text-white" />
                      </div>
                      <span className="text-xs text-zinc-400 dark:text-white/40 font-mono font-medium">01</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                        Full Mock Test
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Full-length official pattern timed simulation with AI percentile ranking.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>Start CBT Mock</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 2: Subject-Wise */}
                <Link href="/exam?type=subject" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[170px]">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                        <BookOpen className="w-4 h-4 text-zinc-800 dark:text-white" />
                      </div>
                      <span className="text-xs text-zinc-400 dark:text-white/40 font-mono font-medium">02</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                        Subject-Wise Drill
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Sectional test timer to build speed and accuracy in weak subjects.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>Sectional Drill</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 3: Chapter Test */}
                <Link href="/library" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[170px]">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                        <Layers className="w-4 h-4 text-zinc-800 dark:text-white" />
                      </div>
                      <span className="text-xs text-zinc-400 dark:text-white/40 font-mono font-medium">03</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                        Chapter Test
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Target specific NCERT topics to solidify foundational concepts.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>Chapter Test</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 4: Custom PYQ Builder */}
                <Link href="/practice/custom" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[170px]">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-800 dark:text-white group-hover:scale-105 transition-transform">
                        <Sliders className="w-4 h-4 text-zinc-800 dark:text-white" />
                      </div>
                      <span className="text-xs text-zinc-400 dark:text-white/40 font-mono font-medium">04</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                        Custom PYQ Builder
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Filter by shift years, multiple chapters, and dual mode.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>Build Custom Test</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 2: SUBJECT MASTERY & WEAK-ZONE RADAR */}
        {activeTab === "mastery" && (
          <motion.div
            key="tab-mastery"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <SubjectMasteryGrid targetExam={targetExam} />
          </motion.div>
        )}

        {/* TAB 3: PERFORMANCE, ACCURACY & HEATMAP */}
        {activeTab === "analytics" && (
          <motion.div
            key="tab-analytics"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="space-y-6"
          >
            {/* 3 Unified Apple Metrics */}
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
          </motion.div>
        )}

        {/* TAB 4: EXAM PULSE (STREAM-SCOPED BULLETINS) */}
        {activeTab === "pulse" && (
          <motion.div
            key="tab-pulse"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <ExamPulseWidget targetExam={targetExam} />
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
