"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Target,
  BookOpen,
  Layers,
  Bookmark,
  Flame,
  TrendingUp,
  Compass,
  ChevronRight,
  BellRing,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useUser } from "@/context/UserContext";
import Link from "next/link";
import {
  getDashboardSummaryAction,
  type DashboardSummaryPayload,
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
import AiCopilotLoopCard from "@/components/dashboard/AiCopilotLoopCard";
import { getExamScopedUpdatesAction } from "@/actions/examUpdates";
import { getOfficialExamDurationMinutes } from "@/lib/analytics/examBenchmarks";
import { AppleSegmentedControl, SegmentOption } from "@/components/ui";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v5";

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
  const { user, activeUserId, loading, targetExam } = useUser();

  const [activeTab, setActiveTab] = useState<string>("practice");
  const [dailyGoal, setDailyGoal] = useState<number>(30);
  const [hasCachedData, setHasCachedData] = useState(false);
  const [urgentNotice, setUrgentNotice] = useState<any>(null);
  const [dismissedNoticeId, setDismissedNoticeId] = useState<string | null>(null);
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
  const [summary, setSummary] = useState<DashboardSummaryPayload | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [storedFirstName, setStoredFirstName] = useState<string | null>(null);

  // 1. Instant client hydration from cache (SSR-safe)
  useEffect(() => {
    try {
      const savedName = localStorage.getItem("pp_user_name");
      if (savedName) setStoredFirstName(savedName.split(" ")[0]);

      const savedGoal = localStorage.getItem("user_daily_goal");
      if (savedGoal) {
        const parsed = parseInt(savedGoal, 10);
        if (!isNaN(parsed) && parsed > 0) setDailyGoal(parsed);
      }

      const dismissed = sessionStorage.getItem("pp_dismissed_urgent_notice");
      if (dismissed) setDismissedNoticeId(dismissed);

      const cachedRaw = localStorage.getItem(STATS_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && typeof cached === "object") {
          if (cached.stats) setActivityStats(cached.stats);
          if (cached.activityMap) setActivityMap(cached.activityMap);
          if (cached.summary) setSummary(cached.summary);
          setHasCachedData(true);
          setStatsLoading(false);
        }
      }
    } catch {}
  }, []);

  // 2. Single consolidated background fetch
  const loadData = useCallback(
    async (userId: string, currentGoal: number, exam: string) => {
      try {
        const [activityRes, summaryRes] = await Promise.all([
          getUserDailyActivityAction(userId, { dailyGoal: currentGoal }),
          getDashboardSummaryAction(userId, exam).catch(() => null),
        ]);

        if (activityRes.success && activityRes.stats) {
          setActivityStats(activityRes.stats);
          setActivityMap(activityRes.activityMap || {});
        }

        if (summaryRes && summaryRes.success) {
          setSummary(summaryRes);
        }

        if (activityRes.stats) {
          try {
            localStorage.setItem(
              STATS_CACHE_KEY,
              JSON.stringify({
                timestamp: Date.now(),
                stats: activityRes.stats,
                activityMap: activityRes.activityMap,
                summary: summaryRes?.success ? summaryRes : null,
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
    if (!loading && activeUserId) {
      loadData(activeUserId, dailyGoal, targetExam);
    }
  }, [activeUserId, loading, dailyGoal, targetExam, loadData]);

  const handleGoalChange = (newGoal: number) => {
    setDailyGoal(newGoal);
    try {
      localStorage.setItem("user_daily_goal", String(newGoal));
    } catch {}
    if (activeUserId) {
      loadData(activeUserId, newGoal, targetExam);
    }
  };

  // Surface ONLY critical official alerts (Admit Card / Result / Exam Date) as a 1-line banner linking to /updates
  useEffect(() => {
    let active = true;
    getExamScopedUpdatesAction(targetExam, 4)
      .then((res) => {
        if (!active || !res.success || !res.data || res.data.length === 0) {
          if (active) setUrgentNotice(null);
          return;
        }
        const critical = res.data.find(
          (n: any) =>
            n.updateType === "ADMIT_CARD" ||
            n.updateType === "RESULT" ||
            n.updateType === "EXAM_DATE"
        );
        setUrgentNotice(critical || null);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [targetExam]);

  const dashboardTabs: SegmentOption[] = useMemo(
    () => [
      {
        id: "practice",
        label: "Practice Hub",
        shortLabel: "Practice",
        icon: <Compass className="w-3.5 h-3.5" />,
      },
      {
        id: "habits",
        label: "Habits & Heatmap",
        shortLabel: "Heatmap",
        icon: <TrendingUp className="w-3.5 h-3.5" />,
      },
    ],
    []
  );

  const showSkeleton = statsLoading && !hasCachedData;

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    storedFirstName ||
    "Aspirant";
  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant"
    : rawName;

  const totalShifts = summary?.totalShifts || 0;
  const showUrgentBanner =
    urgentNotice && urgentNotice.id !== dismissedNoticeId;

  return (
    <div className="space-y-5 max-w-6xl mx-auto py-2 font-sans">
      {/* ── 0. OPTIONAL 1-LINE CRITICAL EXAM NOTICE BANNER (LINKS TO /updates) ── */}
      {showUrgentBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-xs">
          <Link
            href={
              urgentNotice.slug
                ? `/updates/${urgentNotice.slug}`
                : `/updates?category=${encodeURIComponent(targetExam)}`
            }
            className="flex items-center gap-2 min-w-0 flex-1 text-amber-800 dark:text-amber-200 font-semibold hover:underline"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">
              [{String(urgentNotice.updateType).replace(/_/g, " ")}]{" "}
              {urgentNotice.title}
            </span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
          <button
            type="button"
            aria-label="Dismiss alert"
            onClick={() => {
              setDismissedNoticeId(urgentNotice.id);
              try {
                sessionStorage.setItem(
                  "pp_dismissed_urgent_notice",
                  urgentNotice.id
                );
              } catch {}
            }}
            className="p-1 rounded-md text-amber-700/70 dark:text-amber-300/70 hover:text-amber-950 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── 1. QUIET, CLEAN HEADER ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight truncate">
            Welcome back, {userName}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
            Targeting{" "}
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              {targetExam}
            </span>
            {totalShifts > 0 ? (
              <span className="hidden sm:inline">
                {" "}
                • {totalShifts} Official Shifts
              </span>
            ) : null}
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] text-xs font-semibold text-zinc-700 dark:text-zinc-300 font-mono border border-zinc-200/80 dark:border-white/[0.08]">
            <span>
              {activityStats.todayCount} / {dailyGoal} Qs Today
            </span>
          </div>
        </div>

        <div className="sm:hidden flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
          <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
          <span>{activityStats.currentStreak}d</span>
        </div>
      </div>

      {/* ── 2. 2-TAB SEGMENTED DOCK (PRACTICE HUB | HABITS & HEATMAP) ─────── */}
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.06] pb-3">
        <AppleSegmentedControl
          options={dashboardTabs}
          activeId={activeTab}
          onChange={setActiveTab}
          size="md"
          className="w-full sm:w-auto min-w-0 flex-1 sm:flex-initial"
        />

        <div className="hidden sm:flex items-center gap-3 text-xs font-mono shrink-0">
          <Link
            href="/analytics"
            className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-sans font-semibold transition-colors"
          >
            <span>Full Analytics</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700">•</span>
          <Link
            href="/updates"
            className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-sans font-semibold transition-colors"
          >
            <span>Exam Updates</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ── 3. TAB VIEWS ──────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {activeTab === "practice" && (
          <motion.div
            key="tab-practice"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            <ResumePracticeCard
              targetExam={targetExam}
              upNextFromAnalytics={summary?.upNext}
            />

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
                  predictedPercentile={summary?.probability}
                  totalBankQuestions={summary?.totalBankQuestions}
                  totalShifts={summary?.totalShifts}
                />
              </div>
            </div>

            {/* Mobile Focus Card */}
            <div className="md:hidden p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-[#30D158] flex items-center justify-center font-bold font-mono text-xs shrink-0">
                    {Math.min(
                      100,
                      Math.round((activityStats.todayCount / dailyGoal) * 100)
                    )}
                    %
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">
                      Today&apos;s Target: {activityStats.todayCount} / {dailyGoal} Qs
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {activityStats.todayCount >= dailyGoal
                        ? "Daily Goal Achieved! 🎯"
                        : `${dailyGoal - activityStats.todayCount} questions remaining`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    {summary?.probability || "5%"} Prob.
                  </span>
                </div>
              </div>

              <div className="w-full bg-zinc-100 dark:bg-white/[0.06] h-2 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(4, (activityStats.todayCount / dailyGoal) * 100)
                    )}%`,
                  }}
                />
              </div>

              <div className="pt-2 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Target className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="truncate">{targetExam}</span>
                </div>
                <div className="flex items-center gap-1 font-mono shrink-0">
                  <span>
                    {totalShifts > 0
                      ? `${totalShifts} Official Shifts`
                      : "Official Shift Bank"}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Practice Mode Tiles (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}&tab=full`}
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                    Full Mock
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    {totalShifts > 0
                      ? `${totalShifts} Shifts • ${getOfficialExamDurationMinutes(targetExam)}m`
                      : `${getOfficialExamDurationMinutes(targetExam)}m • Pick Shift`}
                  </div>
                </div>
              </Link>

              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}&tab=sectional`}
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                    Sectional Drill
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    Pick Subject
                  </div>
                </div>
              </Link>

              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}`}
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-amber-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors truncate">
                    Chapter-Wise
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    Mastery Bank
                  </div>
                </div>
              </Link>

              <Link
                href="/revision"
                className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] hover:border-purple-500/40 transition-all flex items-center gap-2.5 sm:gap-3 group active:scale-[0.98]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                    Revision Hub
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    Mistakes &amp; Saved
                  </div>
                </div>
              </Link>
            </div>

            <AiCopilotLoopCard
              activeUserId={activeUserId}
              targetExam={targetExam}
            />
          </motion.div>
        )}

        {activeTab === "habits" && (
          <motion.div
            key="tab-habits"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            <div className="rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs p-3.5 sm:p-5">
              <div className="grid grid-cols-3 divide-x divide-zinc-100 dark:divide-white/[0.06] text-center items-center">
                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Questions
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-zinc-900 dark:text-white tracking-tight">
                      {activityStats.totalQuestionsYear || summary?.totalQuestions || 0}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Past 365 Days
                  </span>
                </div>

                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Accuracy
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-emerald-600 dark:text-[#30D158] tracking-tight">
                      {summary?.accuracy || activityStats.accuracyYear || 0}%
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Clean Answers
                  </span>
                </div>

                <div className="px-1 sm:px-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                    Study Days
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5 sm:mt-1">
                    <span className="text-xl sm:text-3xl font-bold font-mono text-blue-600 dark:text-[#0A84FF] tracking-tight">
                      {activityStats.activeDaysCount || summary?.totalAttempts || 0}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5 block truncate">
                    Days Logged
                  </span>
                </div>
              </div>
            </div>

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
      </AnimatePresence>
    </div>
  );
}
