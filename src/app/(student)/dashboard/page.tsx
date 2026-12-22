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
  Sparkles,
  Play,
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
import ActivityHeatmap from "@/components/ActivityHeatmap";
import ResumePracticeCard from "@/components/dashboard/ResumePracticeCard";
import AiCopilotLoopCard from "@/components/dashboard/AiCopilotLoopCard";
import {
  startBharatVaaniAiTour,
  TOUR_BANNER_DISMISSED_KEY,
} from "@/components/ai/BharatVaaniAiTour";
import { getExamScopedUpdatesAction } from "@/actions/examUpdates";
import { getOfficialExamDurationMinutes } from "@/lib/analytics/examBenchmarks";
import { AppleSegmentedControl, SegmentOption } from "@/components/ui";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v5";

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
  const [tourBannerDismissed, setTourBannerDismissed] = useState<boolean>(false);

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

      if (localStorage.getItem(TOUR_BANNER_DISMISSED_KEY) === "1") {
        setTourBannerDismissed(true);
      }

      const scopedCacheKey = `${STATS_CACHE_KEY}_${activeUserId || "guest"}_${targetExam}`;
      const cachedRaw = localStorage.getItem(scopedCacheKey);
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
  }, [activeUserId, targetExam]);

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
              `${STATS_CACHE_KEY}_${userId}_${exam}`,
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
  const totalBankQs = summary?.totalBankQuestions || 0;
  const showUrgentBanner =
    urgentNotice && urgentNotice.id !== dismissedNoticeId;

  return (
    <div className="space-y-5 max-w-4xl mx-auto py-1 font-sans">
      {/* ── 0. OPTIONAL 1-LINE CRITICAL EXAM NOTICE BANNER (LINKS TO /updates) ── */}
      {showUrgentBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-xs">
          <Link
            href={
              urgentNotice.id
                ? `/updates/${urgentNotice.id}`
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

      {/* ── 1. UNIFIED HEADER (IDENTICAL ON MOBILE & DESKTOP) ─────────────── */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight truncate">
          Welcome back, {userName}
        </h1>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
          <Flame className="w-3.5 h-3.5 fill-current text-amber-500" />
          <span>{activityStats.currentStreak}d Streak</span>
        </div>
      </div>

      {/* ── 1B. DISMISSIBLE 1-LINE BHARAT VAANI INTERACTIVE AI TOUR LAUNCHER ── */}
      {!tourBannerDismissed && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500/12 via-teal-500/10 to-cyan-500/12 border border-emerald-500/30 flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/18 border border-emerald-500/35 flex items-center justify-center text-emerald-600 dark:text-emerald-300 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                Bharat Vaani AI — 60-Second Interactive Feature Tour
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                Test 1-on-1 Live Voice, Rough-Sheet Photo Check, 10-Q Mixed Quiz &amp; Live Exam Seats in 1 click
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => startBharatVaaniAiTour(0)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-extrabold shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Start Guided Tour</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss AI tour strip"
              onClick={() => {
                setTourBannerDismissed(true);
                try {
                  localStorage.setItem(TOUR_BANNER_DISMISSED_KEY, "1");
                } catch {}
              }}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ── 2. 2-TAB SEGMENTED DOCK (PRACTICE HUB | HABITS & HEATMAP) ─────── */}
      <div className="border-b border-zinc-200/80 dark:border-white/[0.06] pb-3">
        <AppleSegmentedControl
          options={dashboardTabs}
          activeId={activeTab}
          onChange={setActiveTab}
          size="md"
          className="w-full sm:w-auto"
        />
      </div>

      {/* ── 3. TAB VIEWS (100% PARITY BETWEEN MOBILE & DESKTOP) ───────────── */}
      <AnimatePresence mode="wait">
        {activeTab === "practice" && (
          <motion.div
            key="tab-practice"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-4 sm:space-y-5"
          >
            <ResumePracticeCard
              targetExam={targetExam}
              upNextFromAnalytics={summary?.upNext}
            />

            {/* Unified Cupertino Focus Card (Mobile + Desktop Parity) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-[#30D158] flex items-center justify-center font-bold font-mono text-xs shrink-0 border border-emerald-500/20">
                    {Math.min(
                      100,
                      Math.round((activityStats.todayCount / dailyGoal) * 100)
                    )}
                    %
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
                      Today&apos;s Target: {activityStats.todayCount} / {dailyGoal} Qs
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {activityStats.todayCount >= dailyGoal
                        ? "Daily Goal Achieved! 🎯"
                        : `${dailyGoal - activityStats.todayCount} questions remaining`}
                    </div>
                  </div>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/70 dark:border-white/[0.08] shrink-0">
                  {[20, 30, 50].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleGoalChange(g)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold transition-all cursor-pointer ${
                        dailyGoal === g
                          ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs"
                          : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                      }`}
                    >
                      {g}Q
                    </button>
                  ))}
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
            </div>

            {/* Quick Practice Mode Tiles (2x2 on mobile, 4-col on sm+) */}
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
              urgentNoticeTitle={urgentNotice?.title || null}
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
            className="space-y-5"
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
