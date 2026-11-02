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
  Flame,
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
      
      {/* ── 1. OPEN APPLE PAGE HEADER (AIRY, FOCUSED, ZERO CARD FATIGUE) ─────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1 pb-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-600 dark:text-[#30D158]">
              Official CBT Engine
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              {activityStats.todayCount}/{dailyGoal} Qs Target
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
            Welcome back, {userName}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
            Focused on authentic TCS iON shifts, NCERT syllabus, and speed pacing.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="w-4 h-4 fill-current text-amber-500 dark:text-amber-400" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
          >
            <span>Practice Library</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ── 2. APPLE PROGRESSIVE DISCLOSURE SEGMENTED DOCK ───────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.06] pb-3 overflow-x-auto scrollbar-none">
        <AppleSegmentedControl
          options={DASHBOARD_TABS}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id)}
          size="md"
        />

        <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>
            {activityStats.totalQuestionsYear > 0
              ? `${activityStats.totalQuestionsYear.toLocaleString()} Qs Practiced`
              : "Calibrated to TCS iON Shifts"}
          </span>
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
                    activityMap={activityMap}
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

            {/* Choose How You Want to Practice (4 Apple Cards with Intentional Color Tokens) */}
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
                {/* Mode 1: Full Mock (Blue / Indigo Accent) */}
                <Link href="/exam?type=full" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                          <Target className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                          Full CBT
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        Full Mock Test
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Full-length official pattern timed simulation with AI percentile ranking.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                      <span>Start CBT Mock</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 2: Subject-Wise Drill (Emerald Accent) */}
                <Link href="/exam?type=subject" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-500/40 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          Sectional
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        Subject-Wise Drill
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Sectional test timer to build speed and accuracy in weak subjects.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>Sectional Drill</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 3: Chapter Test (Amber Accent) */}
                <Link href="/library" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-500/40 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                          <Layers className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          Chapter
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        Chapter Test
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Target specific NCERT topics to solidify foundational concepts.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <span>Topic Test</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </AppleCard>
                </Link>

                {/* Mode 4: Custom PYQ Builder (Purple Accent) */}
                <Link href="/practice/custom" className="block h-full group">
                  <AppleCard variant="interactive" padding="md" className="flex flex-col justify-between h-full min-h-[175px] border-zinc-200/80 dark:border-white/[0.08] hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-purple-500/10 dark:bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
                          <Sliders className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400">
                          Custom
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                        Custom PYQ Builder
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-white/60 leading-relaxed">
                        Filter by shift years, multiple chapters, and dual mode.
                      </p>
                    </div>
                    <div className="pt-3 text-xs font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                      <span>Build Custom Test</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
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
            <SubjectMasteryGrid
              targetExam={targetExam}
              subjectStats={analytics?.stats?.subjectStats}
              isLoading={statsLoading}
            />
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
