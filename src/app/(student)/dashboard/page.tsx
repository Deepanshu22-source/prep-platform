"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Target,
  BookOpen,
  Layers,
  AlertCircle,
  Flame,
  Calendar,
  ArrowRight,
  Brain,
  TrendingUp,
  Radio,
  Compass,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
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
import SubjectMasteryGrid from "@/components/dashboard/SubjectMasteryGrid";
import ExamPulseWidget from "@/components/dashboard/ExamPulseWidget";
import ResumePracticeCard from "@/components/dashboard/ResumePracticeCard";
import { getExamScopedUpdatesAction } from "@/actions/examUpdates";
import { AppleCard, AppleSegmentedControl, SegmentOption } from "@/components/ui";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v4";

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

  const [activeTab, setActiveTab] = useState<string>("practice");
  const [dailyGoal, setDailyGoal] = useState<number>(30);
  const [hasCachedData, setHasCachedData] = useState(false);
  const [hasUnreadPulse, setHasUnreadPulse] = useState(false);
  const [urgentNotice, setUrgentNotice] = useState<any>(null);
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
            if (cached.activityMap) setActivityMap(cached.activityMap);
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
          getDashboardAnalytics(userId, exam).catch(() => ({ success: false, stats: null })),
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
    if (!loading) {
      const activeId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
      loadData(activeId, dailyGoal, targetExam);
    }
  }, [user, loading, dailyGoal, targetExam, loadData]);

  const handleGoalChange = (newGoal: number) => {
    setDailyGoal(newGoal);
    if (typeof window !== "undefined") {
      localStorage.setItem("user_daily_goal", String(newGoal));
    }
    const activeId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
    loadData(activeId, newGoal, targetExam);
  };

  // Check for unread exam pulse notices and urgent events
  useEffect(() => {
    let active = true;
    getExamScopedUpdatesAction(targetExam, 5)
      .then((res) => {
        if (!active || !res.success || !res.data || res.data.length === 0) return;
        const latest = res.data;

        let readSet = new Set<string>();
        try {
          const stored = localStorage.getItem("prepplatform_read_notices");
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) readSet = new Set(parsed);
          }
        } catch {}

        const unread = latest.filter((n: any) => !readSet.has(n.id));
        if (unread.length > 0) {
          setHasUnreadPulse(true);
        }

        const critical = latest.find((n: any) => 
          n.updateType === "ADMIT_CARD" || 
          n.updateType === "RESULT" || 
          n.updateType === "EXAM_DATE"
        );
        if (critical) {
          setUrgentNotice(critical);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [targetExam]);

  const handleTabChange = useCallback((id: string) => {
    setActiveTab(id);
    if (id === "pulse") {
      setHasUnreadPulse(false);
      try {
        getExamScopedUpdatesAction(targetExam, 5).then((res) => {
          if (res.success && res.data) {
            const ids = res.data.map((n: any) => n.id);
            const stored = localStorage.getItem("prepplatform_read_notices");
            let existing: string[] = [];
            if (stored) {
              try { existing = JSON.parse(stored); } catch {}
            }
            const combined = Array.from(new Set([...existing, ...ids]));
            localStorage.setItem("prepplatform_read_notices", JSON.stringify(combined));
          }
        });
      } catch {}
    }
  }, [targetExam]);

  const dashboardTabs: SegmentOption[] = useMemo(() => [
    { id: "practice", label: "Practice Hub", shortLabel: "Practice", icon: <Compass className="w-3.5 h-3.5" /> },
    { id: "mastery", label: "Subject Mastery", shortLabel: "Mastery", icon: <Brain className="w-3.5 h-3.5" /> },
    { id: "habits", label: "Habits & Heatmap", shortLabel: "Habits", icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: "pulse", label: "Exam Pulse", shortLabel: "Pulse", icon: <Radio className="w-3.5 h-3.5" />, hasDot: hasUnreadPulse },
  ], [hasUnreadPulse]);

  const showSkeleton = statsLoading && !hasCachedData;

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Deepanshu";
  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? (user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant")
    : rawName;

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-2 font-sans">
      
      {/* ── 1. QUIET, CLEAN HEADER ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight truncate">
            Welcome back, {userName}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
            Targeting <span className="font-semibold text-zinc-700 dark:text-zinc-200">{targetExam}</span>
            <span className="hidden sm:inline"> • 202 Official Shifts</span>
          </p>
        </div>

        {/* Desktop Badges */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-mono border border-zinc-200/80 dark:border-white/[0.08]">
            <span>{activityStats.todayCount} / {dailyGoal} Qs Today</span>
          </div>
        </div>

        {/* Mobile Quick Streak Pill */}
        <div className="sm:hidden flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
          <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
          <span>{activityStats.currentStreak}d</span>
        </div>
      </div>

      {/* ── 2. APPLE PROGRESSIVE DISCLOSURE SEGMENTED DOCK ───────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.06] pb-3">
        <AppleSegmentedControl
          options={dashboardTabs}
          activeId={activeTab}
          onChange={handleTabChange}
          size="md"
          className="w-full sm:w-auto"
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

      {/* ── 3. TAB VIEWS (EACH SECTION GETS DEDICATED, UNCLUTTERED BREATHING ROOM) ── */}
      <AnimatePresence mode="wait">
        
        {/* TAB 1: PRACTICE HUB (DEFAULT FOCUSED VIEW) */}
        {activeTab === "practice" && (
          <motion.div
            key="tab-practice"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            {/* Urgent Bulletin Notice Banner if breaking event detected */}
            {urgentNotice && hasUnreadPulse && (
              <button
                type="button"
                onClick={() => handleTabChange("pulse")}
                className="w-full p-2.5 sm:p-3 rounded-2xl bg-amber-500/10 dark:bg-amber-500/10 border border-amber-500/20 text-left flex items-center justify-between gap-3 group transition-all hover:border-amber-500/40 cursor-pointer shadow-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0">
                    {urgentNotice.updateType.replace("_", " ")}
                  </span>
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                    {urgentNotice.title}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform shrink-0 flex items-center gap-1">
                  <span>View in Pulse</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            )}

            {/* 1-Click Resume Practice Hero */}
            <ResumePracticeCard
              targetExam={targetExam}
              upNextFromAnalytics={analytics?.stats?.upNext}
            />

            {/* Habit Ring + Exam Readiness Bento Row (Desktop md+ only) */}
            <div className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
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
                  totalBankQuestions={marksData?.overall?.totalBankQuestions}
                  totalShifts={marksData?.overall?.totalShifts}
                />
              </div>
            </div>

            {/* Mobile Serene Cupertino Focus Card (< md screens) */}
            <div className="md:hidden p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-[#30D158] flex items-center justify-center font-bold font-mono text-xs shrink-0">
                    {Math.min(100, Math.round((activityStats.todayCount / dailyGoal) * 100))}%
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">
                      Today&apos;s Target: {activityStats.todayCount} / {dailyGoal} Qs
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {activityStats.todayCount >= dailyGoal ? "Daily Goal Achieved! 🎯" : `${dailyGoal - activityStats.todayCount} questions remaining`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    {analytics?.stats?.probability || "5%"} Prob.
                  </span>
                </div>
              </div>

              {/* Linear Progress Bar */}
              <div className="w-full bg-zinc-100 dark:bg-white/[0.06] h-2 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(4, (activityStats.todayCount / dailyGoal) * 100))}%` }}
                />
              </div>

              {/* Subtle Exam Info Line */}
              <div className="pt-2 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-blue-500" />
                  <span>{targetExam}</span>
                </div>
                <div className="flex items-center gap-1 font-mono">
                  <span>202 Official Shifts</span>
                </div>
              </div>
            </div>

            {/* Quick Practice Mode Tiles (Clean, Tight 2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <Link
                href="/exam?type=full"
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                    Full Mock
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    60m • 100 Qs
                  </div>
                </div>
              </Link>

              <Link
                href="/exam?type=subject"
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40 dark:hover:border-emerald-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                    Sectional Drill
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    25m Speed
                  </div>
                </div>
              </Link>

              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}`}
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors truncate">
                    Chapter-Wise
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    NCERT Bank
                  </div>
                </div>
              </Link>

              <Link
                href="/error-log"
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                    My Mistakes
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    Error Vault
                  </div>
                </div>
              </Link>
            </div>
          </motion.div>
        )}

        {/* TAB 2: SUBJECT MASTERY & WEAK-ZONE RADAR */}
        {activeTab === "mastery" && (
          <motion.div
            key="tab-mastery"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            <SubjectMasteryGrid
              targetExam={targetExam}
              subjectStats={analytics?.stats?.subjectStats}
              subjectsData={marksData?.subjects}
              isLoading={statsLoading}
            />
          </motion.div>
        )}

        {/* TAB 3: HABITS, CONSISTENCY & 365-DAY HEATMAP */}
        {activeTab === "habits" && (
          <motion.div
            key="tab-habits"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            {/* 3 Unified Apple Metrics Strip */}
            <div className="rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs p-3.5 sm:p-5">
              <div className="grid grid-cols-3 divide-x divide-zinc-100 dark:divide-white/[0.06] text-center items-center">
                
                {/* Metric 1: Solved */}
                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Questions
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-zinc-900 dark:text-white tracking-tight">
                      {activityStats.totalQuestionsYear || analytics?.stats?.totalQuestions || 0}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Past 365 Days
                  </span>
                </div>

                {/* Metric 2: Accuracy */}
                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Accuracy
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-emerald-600 dark:text-[#30D158] tracking-tight">
                      {analytics?.stats?.accuracy || activityStats.accuracyYear || 0}%
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Clean Answers
                  </span>
                </div>

                {/* Metric 3: Active Days */}
                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Study Days
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-blue-600 dark:text-[#0A84FF] tracking-tight">
                      {activityStats.activeDaysCount || analytics?.stats?.totalAttempts || 0}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Days Logged
                  </span>
                </div>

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
          </motion.div>
        )}

        {/* TAB 4: EXAM PULSE (LIVE OFFICIAL BULLETINS) */}
        {activeTab === "pulse" && (
          <motion.div
            key="tab-pulse"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            <ExamPulseWidget targetExam={targetExam} />
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
