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
import ExamVisualCards, {
  resolveExamStreamMeta,
} from "@/components/dashboard/ExamVisualCards";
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
  const [timeGreeting, setTimeGreeting] = useState<string>("Welcome back");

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

      const hr = new Date().getHours();
      setTimeGreeting(
        hr < 12 ? "Good Morning" : hr < 17 ? "Good Afternoon" : "Good Evening"
      );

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
        label: "Study Workspace",
        shortLabel: "Study",
        icon: <Compass className="w-3.5 h-3.5" />,
      },
      {
        id: "habits",
        label: "Consistency & Stats",
        shortLabel: "Progress",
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
  const totalSolvedYear =
    activityStats.totalQuestionsYear || summary?.totalQuestions || 0;
  const liveAccuracy = summary?.accuracy || activityStats.accuracyYear || 0;
  const officialDurationMin = getOfficialExamDurationMinutes(targetExam);
  const streamMeta = useMemo(
    () => resolveExamStreamMeta(targetExam),
    [targetExam]
  );
  const StreamIcon = streamMeta.StreamIcon;
  const showUrgentBanner =
    urgentNotice && urgentNotice.id !== dismissedNoticeId;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl mx-auto py-1 font-sans">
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

      {/* ── 1. WARM BHARAT VAANI HERO GREETING + EXAM STREAM BADGE ────────── */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-50/90 via-orange-50/60 to-white dark:from-[#131522] dark:via-[#12131A] dark:to-[#12131A] border border-orange-200/70 dark:border-white/[0.08] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold border ${streamMeta.accentPill}`}
            >
              <StreamIcon className="w-3 h-3 shrink-0" />
              <span>{streamMeta.badgeLabel}</span>
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
              Target: <strong className="text-zinc-800 dark:text-zinc-200">{targetExam}</strong>
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-white tracking-tight truncate">
            {timeGreeting}, {userName}!
          </h1>
          <p className="text-xs sm:text-[13px] text-zinc-600 dark:text-zinc-400">
            Continue your <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{targetExam}</strong> preparation with Bharat Vaani.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 text-xs font-extrabold text-amber-800 dark:text-amber-300 border border-amber-500/30">
            <Flame className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
            <span>{activityStats.currentStreak} Day Streak</span>
          </div>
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
            {/* ── A. AT-A-GLANCE PROGRESS & EXAM OVERVIEW STRIP (100% REAL METRICS) ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {/* Tile 1: Daily Goal Progress */}
              <div className="col-span-2 sm:col-span-2 lg:col-span-2 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] shadow-2xs flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/12 text-orange-700 dark:text-amber-300 flex items-center justify-center font-extrabold font-mono text-xs shrink-0 border border-orange-500/25">
                      {Math.min(
                        100,
                        Math.round((activityStats.todayCount / dailyGoal) * 100)
                      )}
                      %
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-[13px] font-extrabold text-zinc-900 dark:text-white truncate">
                        Daily Goal: {activityStats.todayCount} / {dailyGoal} Questions
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {activityStats.todayCount >= dailyGoal
                          ? "Today's goal completed! 🎯"
                          : `${dailyGoal - activityStats.todayCount} more to hit today's target`}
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
                            ? "bg-white dark:bg-emerald-500 text-zinc-900 dark:text-zinc-950 shadow-2xs"
                            : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        {g}Q
                      </button>
                    ))}
                  </div>
                </div>

                <div className="w-full bg-zinc-100 dark:bg-white/[0.06] h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(4, (activityStats.todayCount / dailyGoal) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Tile 2: Real Accuracy / Readiness */}
              <Link
                href="/analytics"
                className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] hover:border-emerald-500/40 transition-all shadow-2xs flex flex-col justify-between"
              >
                <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Accuracy
                </span>
                <div className="text-lg sm:text-2xl font-extrabold font-mono text-emerald-600 dark:text-[#30D158] mt-1">
                  {totalSolvedYear > 0 ? `${liveAccuracy}%` : "Start Set"}
                </div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {totalSolvedYear > 0
                    ? `${totalSolvedYear} PYQs solved`
                    : "Solve Qs to see score"}
                </span>
              </Link>

              {/* Tile 3: Verified Exam Bank & Shifts */}
              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}`}
                className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] hover:border-orange-500/40 transition-all shadow-2xs flex flex-col justify-between"
              >
                <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Official PYQ Bank
                </span>
                <div className="text-lg sm:text-2xl font-extrabold font-mono text-zinc-900 dark:text-white mt-1 truncate">
                  {totalBankQs > 0
                    ? totalBankQs.toLocaleString("en-IN")
                    : "2.62L+"}
                </div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {totalShifts > 0
                    ? `${totalShifts} Official Shifts`
                    : `${officialDurationMin}m Exam Pattern`}
                </span>
              </Link>
            </div>

            {/* ── B. 4 VISUAL EXAM-RELEVANT FEATURE CARDS (PRACTICE, MOCKS, AI TUTOR, PLAN) ── */}
            <ExamVisualCards
              targetExam={targetExam}
              totalBankQuestions={totalBankQs}
              totalShifts={totalShifts}
              officialDurationMin={officialDurationMin}
            />

            {/* ── C. CONTINUE LEARNING + QUICK SECTIONAL / REVISION SHORTCUTS ── */}
            <ResumePracticeCard
              targetExam={targetExam}
              upNextFromAnalytics={summary?.upNext}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}&tab=sectional`}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] hover:border-emerald-500/40 transition-all flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-bold text-zinc-900 dark:text-white truncate">
                      Subject-Wise Sectional Tests
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      Practice one subject at a time (Quant, Reasoning, GK, English)
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
              </Link>

              <Link
                href="/revision"
                className="p-3.5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] hover:border-rose-500/40 transition-all flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Bookmark className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-bold text-zinc-900 dark:text-white truncate">
                      Mistakes &amp; Saved Revision Vault
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      Re-solve past mistakes &amp; 1–3–7 day bookmarked PYQs
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-rose-500 shrink-0" />
              </Link>
            </div>

            {/* ── D. BHARAT VAANI AI COPILOT & 5-Q SPOKEN ORAL VIVA ── */}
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
