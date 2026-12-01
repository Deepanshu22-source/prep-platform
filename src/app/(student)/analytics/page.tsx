"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { 
  BarChart3, 
  BookOpen, 
  Zap, 
  History, 
  ChevronRight, 
  ArrowRight,
  BarChart2,
  Flame,
  Target,
  FileText,
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  Compass
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { getDeepAnalyticsAction } from "@/actions/analytics";
import { AppleCard } from "@/components/ui";
import ScoreboardHeroCard from "@/components/analytics/ScoreboardHeroCard";
import PriorityWeakAreasHero from "@/components/analytics/PriorityWeakAreasHero";
import ScoreProgressionCard from "@/components/analytics/ScoreProgressionCard";
import SubjectChapterTreeCard from "@/components/analytics/SubjectChapterTreeCard";
import SpeedMistakeCoachCard from "@/components/analytics/SpeedMistakeCoachCard";
import TestHistoryLayer from "@/components/analytics/TestHistoryLayer";
import AiPerformanceAnalystCard from "@/components/analytics/AiPerformanceAnalystCard";
import type {
  DeepAnalyticsResponse,
} from "@/lib/analytics/deepAnalyticsEngine";

const DEEP_CACHE_PREFIX = "prepplatform_deep_analytics_v4_";

export type AnalyticsPillar = "FULL_PAPER" | "CHAPTER_WISE";
export type FullPaperSubLayer = "overview" | "progression" | "history";
export type ChapterSubLayer = "leaks" | "syllabus" | "history";

/**
 * Modern Web SaaS Analytics Dashboard (/analytics):
 * Structured strictly around two preparation pillars:
 * 1. 🎯 Full Paper-wise: Official TCS iON shifts & full mocks, total UR cutoff clearance,
 *    net scores, penalty drain, score progression trajectory, and completed shifts history.
 * 2. 📚 Chapter-wise: High-yield weak area leak detection, complete syllabus tree progress,
 *    and 2x2 cognitive mistake & speed coaching.
 * (Zero sectional cutoff noise — non-banking competitive exams don't have sectional cutoffs).
 */
export default function AnalyticsPage() {
  const { user, activeUserId, targetExam, loading: userLoading } = useUser();

  const [deepData, setDeepData] = useState<DeepAnalyticsResponse | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(
          `${DEEP_CACHE_PREFIX}${targetExam || "SSC CGL (Tier 1)"}`
        );
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return null;
  });

  const [loading, setLoading] = useState<boolean>(() => !deepData);
  const [pillar, setPillar] = useState<AnalyticsPillar>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("pillar") || new URLSearchParams(window.location.search).get("mode");
      if (p === "chapter" || p === "CHAPTER_WISE" || p === "chapters") return "CHAPTER_WISE";
    }
    return "FULL_PAPER";
  });
  const [fullPaperLayer, setFullPaperLayer] = useState<FullPaperSubLayer>("overview");
  const [chapterLayer, setChapterLayer] = useState<ChapterSubLayer>("leaks");
  const [selectedYear, setSelectedYear] = useState<string>("All Years");

  const handlePillarChange = (newPillar: AnalyticsPillar) => {
    setPillar(newPillar);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("pillar", newPillar === "CHAPTER_WISE" ? "chapter" : "fullpaper");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const resolvedExam = targetExam || "SSC CGL (Tier 1)";

  useEffect(() => {
    if (userLoading || !activeUserId) return;

    let isMounted = true;

    if (!deepData || deepData.targetExam !== resolvedExam) {
      try {
        const cached = localStorage.getItem(`${DEEP_CACHE_PREFIX}${resolvedExam}`);
        if (cached) {
          setDeepData(JSON.parse(cached));
          setLoading(false);
        } else {
          setLoading(true);
        }
      } catch {
        setLoading(true);
      }
    }

    getDeepAnalyticsAction(activeUserId, resolvedExam)
      .then((res) => {
        if (!isMounted) return;
        if (res.success) {
          setDeepData(res);
          try {
            localStorage.setItem(
              `${DEEP_CACHE_PREFIX}${resolvedExam}`,
              JSON.stringify(res)
            );
          } catch {}
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch analytics:", err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userLoading, activeUserId, resolvedExam]);

  const counts = deepData?.countsByScope || { ALL: 0, MOCK: 0, DRILL: 0 };
  const mockBundle = deepData?.scopes?.MOCK || deepData?.scopes?.ALL;
  const drillBundle = deepData?.scopes?.DRILL || deepData?.scopes?.ALL;

  const isFullPaper = pillar === "FULL_PAPER";

  if (loading || !deepData || !mockBundle || !drillBundle) {
    return (
      <div className="min-h-full pb-16 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-6 sm:py-6 font-sans space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              <Link href="/dashboard" className="hover:text-zinc-900 dark:hover:text-white transition-colors">
                Dashboard
              </Link>
              <span>/</span>
              <span className="text-zinc-900 dark:text-white font-semibold">Performance Analytics</span>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                Performance Analytics
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {resolvedExam}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
              {isFullPaper
                ? "Official TCS iON full mock diagnostics, aggregate UR cutoff benchmarks, and shift score progression."
                : "Chapter-wise mastery breakdown, high-yield leak detection, and cognitive speed mistake coaching."}
            </p>
          </div>
        </div>

        {/* Render AI Performance Analyst immediately without waiting on full syllabus tree */}
        {activeUserId && (
          <AiPerformanceAnalystCard activeUserId={activeUserId} targetExam={resolvedExam} />
        )}

        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-zinc-200/60 dark:bg-white/[0.04]" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-zinc-200/60 dark:bg-white/[0.04]" />
        </div>
      </div>
    );
  }

  const activeBundle = isFullPaper ? mockBundle : drillBundle;

  const weakChaptersCount = drillBundle.chapterRoi?.filter(
    (c) => c.status === "FIX_FIRST" || c.status === "SPEED_TRAP"
  ).length || 0;

  const mockAttempts = mockBundle.recentAttempts?.filter((a) => a.mode === "MOCK") || [];
  const drillAttempts = drillBundle.recentAttempts?.filter((a) => a.mode === "DRILL") || [];

  return (
    <div className="min-h-full pb-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 font-sans space-y-6">
      {/* ── 1. MODERN WEB SAAS HEADER ──── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            <Link href="/dashboard" className="hover:text-zinc-900 dark:hover:text-white transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-zinc-900 dark:text-white font-semibold">Performance Analytics</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Performance Analytics
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {resolvedExam}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
            {isFullPaper
              ? "Official TCS iON full mock diagnostics, aggregate UR cutoff benchmarks, and shift score progression."
              : "Chapter-wise mastery breakdown, high-yield leak detection, and cognitive speed mistake coaching."}
          </p>
        </div>

        {/* ── TWO PRIMARY PILLARS SWITCHER ──── */}
        <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
          <div className="flex p-1 bg-zinc-100 dark:bg-white/[0.06] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs text-xs font-medium">
            <button
              type="button"
              onClick={() => handlePillarChange("FULL_PAPER")}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl transition-all cursor-pointer ${
                isFullPaper
                  ? "bg-white dark:bg-[#1A1C26] text-zinc-950 dark:text-white font-bold shadow-xs border border-black/5 dark:border-white/10"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
              }`}
            >
              <Target className={`w-4 h-4 ${isFullPaper ? "text-purple-600 dark:text-purple-400" : "text-zinc-400"}`} />
              <span>Full Paper-wise</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  isFullPaper
                    ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 font-bold"
                    : "bg-zinc-200/60 dark:bg-white/5 text-zinc-500"
                }`}
              >
                {counts.MOCK} Shifts
              </span>
            </button>

            <button
              type="button"
              onClick={() => handlePillarChange("CHAPTER_WISE")}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl transition-all cursor-pointer ${
                !isFullPaper
                  ? "bg-white dark:bg-[#1A1C26] text-zinc-950 dark:text-white font-bold shadow-xs border border-black/5 dark:border-white/10"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
              }`}
            >
              <BookOpen className={`w-4 h-4 ${!isFullPaper ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-400"}`} />
              <span>Chapter-wise</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  !isFullPaper
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold"
                    : "bg-zinc-200/60 dark:bg-white/5 text-zinc-500"
                }`}
              >
                {counts.DRILL} Drills
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── 2. METRIC TICKER BAR (SAAS BENTO CARDS) ──── */}
      {isFullPaper ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              Official Shifts Solved
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {counts.MOCK}
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                / 202 Shifts
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              {mockBundle?.scoreTruth?.totalAttempted || 0} Questions attempted
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              UR Benchmark Cutoff
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {mockBundle?.scoreTruth?.cutoffMarks || 142}m
              </span>
              {mockBundle?.scoreTruth?.attemptsCount ? (
                <span className={`text-[11px] font-mono font-bold ${
                  mockBundle.scoreTruth.cutoffCleared ? "text-emerald-500" : "text-rose-500"
                }`}>
                  {mockBundle.scoreTruth.cutoffCleared
                    ? `+${Math.abs(mockBundle.scoreTruth.cutoffDelta)}m`
                    : `-${Math.abs(mockBundle.scoreTruth.cutoffDelta)}m`}
                </span>
              ) : null}
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              Target for {resolvedExam} Tier 1
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              Aggregate Accuracy
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {mockBundle?.scoreTruth?.accuracy || 0}%
              </span>
              <span className="text-[11px] text-emerald-500 font-mono">
                {mockBundle?.scoreTruth?.totalCorrect || 0} Correct
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              Target &gt; 80% for Tier 1 selection
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 block">
              Penalty Lost to Negatives
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                -{mockBundle?.scoreTruth?.negativeMarksLost || 0}m
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                {mockBundle?.scoreTruth?.totalWrong || 0} errors
              </span>
            </div>
            <p className="text-[10px] text-rose-500/80 truncate">
              Reclaimable via mistake review
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              PYQs Practiced
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {drillBundle?.scoreTruth?.totalAttempted || 0}
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                in {counts.DRILL} Sprints
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              {drillBundle?.scoreTruth?.totalCorrect || 0} mastered correctly
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 block">
              Priority Leaks to Fix
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
                {weakChaptersCount}
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                Chapters
              </span>
            </div>
            <p className="text-[10px] text-amber-600/80 truncate">
              High weightage + low accuracy
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              Chapter Accuracy
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {drillBundle?.scoreTruth?.accuracy || 0}%
              </span>
              <span className="text-[11px] text-emerald-500 font-mono">
                {drillBundle?.scoreTruth?.totalCorrect || 0} Correct
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              Across all practiced topics
            </p>
          </div>

          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
              Average Pace
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {drillBundle?.scoreTruth?.avgTimePerQ ? `${drillBundle.scoreTruth.avgTimePerQ}s` : "--"}
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                / Question
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 truncate">
              Target: 45s-60s per question
            </p>
          </div>
        </div>
      )}

      {/* ── 2B. AI PERFORMANCE ANALYST (DETERMINISTIC STATS + GEMINI COACHING) ──── */}
      <AiPerformanceAnalystCard activeUserId={activeUserId} targetExam={resolvedExam} />

      {/* ── 3. SUB-LAYER HORIZONTAL TABS ──── */}
      <div className="flex items-center gap-1 border-b border-zinc-200/80 dark:border-white/[0.08] overflow-x-auto no-scrollbar pt-1">
        {isFullPaper ? (
          // Full Paper-wise Sub-layers
          [
            {
              id: "overview" as FullPaperSubLayer,
              label: "Executive Scoreboard & Reality",
              icon: Target,
              badge: mockBundle?.scoreTruth?.attemptsCount ? `${mockBundle.scoreTruth.attemptsCount} Mocks` : null,
            },
            {
              id: "progression" as FullPaperSubLayer,
              label: "Score Progression Trajectory",
              icon: TrendingUp,
              badge: null,
            },
            {
              id: "history" as FullPaperSubLayer,
              label: "Completed Shifts & Papers",
              icon: History,
              badge: mockAttempts.length > 0 ? `${mockAttempts.length}` : null,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = fullPaperLayer === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFullPaperLayer(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap -mb-[2px] ${
                  isActive
                    ? "border-purple-600 text-purple-700 dark:border-purple-400 dark:text-purple-400"
                    : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-purple-600 dark:text-purple-400" : "text-zinc-400"}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive
                        ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 font-bold"
                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })
        ) : (
          // Chapter-wise Sub-layers
          [
            {
              id: "leaks" as ChapterSubLayer,
              label: "High-Yield Leaks & Pacing",
              icon: Zap,
              badge: weakChaptersCount > 0 ? `${weakChaptersCount} Leaks` : null,
            },
            {
              id: "syllabus" as ChapterSubLayer,
              label: "Complete Syllabus & Chapters",
              icon: BookOpen,
              badge: drillBundle?.chapterRoi?.length ? `${drillBundle.chapterRoi.length} Ch` : null,
            },
            {
              id: "history" as ChapterSubLayer,
              label: "Practice Sprints History",
              icon: History,
              badge: drillAttempts.length > 0 ? `${drillAttempts.length}` : null,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = chapterLayer === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChapterLayer(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap -mb-[2px] ${
                  isActive
                    ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                    : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-emerald-500" : "text-zinc-400"}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold"
                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* ── 4. PILLAR CONTENT RENDERING ──── */}
      {isFullPaper ? (
        /* ═══════════════════════════════════════════════════
           PILLAR 1: FULL PAPER-WISE (MOCKS & SHIFTS)
           ═══════════════════════════════════════════════════ */
        <div className="space-y-6 animate-in fade-in duration-150">
          {fullPaperLayer === "overview" && (
            <div className="space-y-6">
              {/* Executive Scoreboard & UR Cutoff Reality */}
              <ScoreboardHeroCard
                scoreTruth={mockBundle.scoreTruth}
                targetExam={resolvedExam}
                mode="MOCK"
              />

              {/* Full-Width Progression Area Trend & Velocity */}
              <ScoreProgressionCard
                bundle={mockBundle}
                selectedYear={selectedYear}
              />

              {/* Completed Shifts Table Preview if attempts exist */}
              {mockAttempts.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                      Recent Shift Attempts
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFullPaperLayer("history")}
                      className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>View All ({mockAttempts.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <TestHistoryLayer
                    attempts={mockAttempts}
                    targetExam={resolvedExam}
                    cutoffMarks={mockBundle.scoreTruth.cutoffMarks}
                    initialFilter="MOCK"
                    hideFilterTabs={true}
                  />
                </div>
              )}
            </div>
          )}

          {fullPaperLayer === "progression" && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <ScoreProgressionCard
                bundle={mockBundle}
                selectedYear={selectedYear}
              />
            </div>
          )}

          {fullPaperLayer === "history" && (
            <div className="animate-in fade-in duration-150">
              <TestHistoryLayer
                attempts={mockAttempts}
                targetExam={resolvedExam}
                cutoffMarks={mockBundle.scoreTruth.cutoffMarks}
                initialFilter="MOCK"
                hideFilterTabs={true}
              />
            </div>
          )}
        </div>
      ) : (
        /* ═══════════════════════════════════════════════════
           PILLAR 2: CHAPTER-WISE (SYLLABUS & MASTERY)
           ═══════════════════════════════════════════════════ */
        <div className="space-y-6 animate-in fade-in duration-150">
          {chapterLayer === "leaks" && (
            <div className="space-y-6">
              {/* 2-Column Responsive Bento: Priority Weak Chapters + Speed/Cognitive Coach */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  <PriorityWeakAreasHero
                    chapterRoi={drillBundle.chapterRoi}
                    targetExam={resolvedExam}
                  />
                </div>

                <div className="lg:col-span-7">
                  <SpeedMistakeCoachCard
                    pacingReport={drillBundle.pacingReport}
                    scoreTruth={drillBundle.scoreTruth}
                  />
                </div>
              </div>

              {/* High-Yield Chapter Tree Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                      Curriculum Syllabus & Progress
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Explore all subjects and chapters calibrated to {resolvedExam}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChapterLayer("syllabus")}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Full Syllabus Tree</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <SubjectChapterTreeCard
                  bundle={drillBundle}
                  targetExam={resolvedExam}
                  selectedYear={selectedYear}
                  onSelectYear={setSelectedYear}
                />
              </div>
            </div>
          )}

          {chapterLayer === "syllabus" && (
            <div className="animate-in fade-in duration-150">
              <SubjectChapterTreeCard
                bundle={drillBundle}
                targetExam={resolvedExam}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
              />
            </div>
          )}

          {chapterLayer === "history" && (
            <div className="animate-in fade-in duration-150">
              <TestHistoryLayer
                attempts={drillAttempts}
                targetExam={resolvedExam}
                cutoffMarks={drillBundle.scoreTruth.cutoffMarks}
                initialFilter="DRILL"
                hideFilterTabs={true}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}