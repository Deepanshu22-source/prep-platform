"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  History,
  ArrowRight,
  Target,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { getDeepAnalyticsAction } from "@/actions/analytics";
import ScoreboardHeroCard from "@/components/analytics/ScoreboardHeroCard";
import PriorityWeakAreasHero from "@/components/analytics/PriorityWeakAreasHero";
import ScoreProgressionCard from "@/components/analytics/ScoreProgressionCard";
import SpeedMistakeCoachCard from "@/components/analytics/SpeedMistakeCoachCard";
import TestHistoryLayer from "@/components/analytics/TestHistoryLayer";
import AiPerformanceAnalystCard from "@/components/analytics/AiPerformanceAnalystCard";
import type { DeepAnalyticsResponse } from "@/lib/analytics/deepAnalyticsEngine";

const DEEP_CACHE_PREFIX = "prepplatform_deep_analytics_v4_";

export type AnalyticsPillar = "FULL_PAPER" | "CHAPTER_WISE" | "HISTORY";

/**
 * Streamlined Zero-Redundancy Performance Analytics (/analytics):
 * 1. Full Paper-wise: Official shift scoreboard, UR cutoff benchmark, and score progression.
 * 2. Chapter-wise: Priority weak-chapter leaks + plain-English 2x2 Speed & Mistake Coach
 *    (full chapter syllabus tree lives in /library).
 * 3. Attempt History: Single unified history table with All | Full Mocks | Practice Drills filter.
 */
export default function AnalyticsPage() {
  const { activeUserId, targetExam, loading: userLoading } = useUser();

  // Deterministic SSR-safe initial state
  const [deepData, setDeepData] = useState<DeepAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pillar, setPillar] = useState<AnalyticsPillar>("FULL_PAPER");
  const [selectedYear] = useState<string>("All Years");

  const resolvedExam = targetExam || "SSC CGL (Tier 1)";

  // Hydrate URL pillar query param on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const p = (params.get("pillar") || params.get("mode") || "").toLowerCase();
      if (p === "chapter" || p === "chapter_wise" || p === "chapters") {
        setPillar("CHAPTER_WISE");
      } else if (p === "history" || p === "attempts") {
        setPillar("HISTORY");
      }
    } catch {}
  }, []);

  const handlePillarChange = (newPillar: AnalyticsPillar) => {
    setPillar(newPillar);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set(
          "pillar",
          newPillar === "CHAPTER_WISE"
            ? "chapter"
            : newPillar === "HISTORY"
            ? "history"
            : "fullpaper"
        );
        window.history.replaceState({}, "", url.toString());
      } catch {}
    }
  };

  useEffect(() => {
    if (userLoading || !activeUserId) return;

    let isMounted = true;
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
  const allBundle = deepData?.scopes?.ALL;
  const mockBundle = deepData?.scopes?.MOCK || allBundle;
  const drillBundle = deepData?.scopes?.DRILL || allBundle;

  if (loading || !deepData || !mockBundle || !drillBundle) {
    return (
      <div className="min-h-full w-full overflow-x-hidden pb-16 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:py-6 font-sans space-y-6">
        <div className="border-b border-zinc-200/80 dark:border-white/[0.08] pb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Performance Analytics
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Official {resolvedExam} score diagnostics, weak-area leaks, and attempt history.
          </p>
        </div>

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

  const weakChaptersCount =
    drillBundle.chapterRoi?.filter(
      (c) => c.status === "FIX_FIRST" || c.status === "SPEED_TRAP"
    ).length || 0;

  const allAttempts = allBundle?.recentAttempts || [];

  return (
    <div className="min-h-full w-full overflow-x-hidden pb-16 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 font-sans space-y-6">
      {/* ── 1. HEADER & 3-PILLAR SWITCHER ─────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Performance Analytics
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {resolvedExam}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {pillar === "FULL_PAPER"
              ? "Official shift mock diagnostics, UR cutoff clearance, and score progression."
              : pillar === "CHAPTER_WISE"
              ? "High-yield weak chapter leaks and plain-English speed vs. mistake coaching."
              : "Unified log of every full shift paper and chapter practice sprint."}
          </p>
        </div>

        {/* 3 Clean Non-Overlapping Pillars */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-white/[0.06] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] text-xs font-medium w-full lg:w-auto">
          <button
            type="button"
            onClick={() => handlePillarChange("FULL_PAPER")}
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-xl transition-all cursor-pointer ${
              pillar === "FULL_PAPER"
                ? "bg-white dark:bg-[#1A1C26] text-zinc-950 dark:text-white font-bold shadow-xs"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <Target className="w-3.5 h-3.5 text-purple-500 shrink-0" />
            <span className="truncate">Full Mocks</span>
            <span className="hidden sm:inline text-[10px] font-mono opacity-75">
              ({counts.MOCK})
            </span>
          </button>

          <button
            type="button"
            onClick={() => handlePillarChange("CHAPTER_WISE")}
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-xl transition-all cursor-pointer ${
              pillar === "CHAPTER_WISE"
                ? "bg-white dark:bg-[#1A1C26] text-zinc-950 dark:text-white font-bold shadow-xs"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">Weak Leaks</span>
            {weakChaptersCount > 0 && (
              <span className="hidden sm:inline text-[10px] font-mono text-rose-500 font-bold">
                ({weakChaptersCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handlePillarChange("HISTORY")}
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-xl transition-all cursor-pointer ${
              pillar === "HISTORY"
                ? "bg-white dark:bg-[#1A1C26] text-zinc-950 dark:text-white font-bold shadow-xs"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <History className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="truncate">History</span>
            <span className="hidden sm:inline text-[10px] font-mono opacity-75">
              ({allAttempts.length})
            </span>
          </button>
        </div>
      </div>

      {/* ── 2. AI PERFORMANCE ANALYST (SINGLE VISUAL AI REPORT HOME) ─────── */}
      <AiPerformanceAnalystCard activeUserId={activeUserId} targetExam={resolvedExam} />

      {/* ── 3. PILLAR VIEWS ──────────────────────────────────────────────── */}
      {pillar === "FULL_PAPER" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                Official Shifts Solved
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {counts.MOCK}
              </span>
              <p className="text-[10px] text-zinc-400 truncate">
                {mockBundle.scoreTruth?.totalAttempted || 0} Qs attempted
              </p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                UR Benchmark Cutoff
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {mockBundle.scoreTruth?.cutoffMarks || 142}m
              </span>
              <p className="text-[10px] text-zinc-400 truncate">Official target</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                Mock Accuracy
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {mockBundle.scoreTruth?.accuracy || 0}%
              </span>
              <p className="text-[10px] text-zinc-400 truncate">
                {mockBundle.scoreTruth?.totalCorrect || 0} correct
              </p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-1">
              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 block">
                Negative Penalty Lost
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                -{mockBundle.scoreTruth?.negativeMarksLost || 0}m
              </span>
              <p className="text-[10px] text-rose-500/80 truncate">
                {mockBundle.scoreTruth?.totalWrong || 0} wrong attempts
              </p>
            </div>
          </div>

          <ScoreboardHeroCard
            scoreTruth={mockBundle.scoreTruth}
            targetExam={resolvedExam}
            mode="MOCK"
          />

          <ScoreProgressionCard bundle={mockBundle} selectedYear={selectedYear} />
        </div>
      ) : pillar === "CHAPTER_WISE" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 min-w-0">
              <PriorityWeakAreasHero
                chapterRoi={drillBundle.chapterRoi}
                targetExam={resolvedExam}
              />
            </div>

            <div className="lg:col-span-7 min-w-0">
              <SpeedMistakeCoachCard
                pacingReport={drillBundle.pacingReport}
                scoreTruth={drillBundle.scoreTruth}
                scopeLabel="Overall Pacing Habit"
              />
            </div>
          </div>

          {/* Direct Pointer to Single Syllabus Tree in /library */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Looking for Chapter-by-Chapter Syllabus Completion?
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Track live mastery bars, unattempted counts, and resume any chapter directly in the Practice Library.
              </p>
            </div>
            <Link
              href={`/library?exam=${encodeURIComponent(resolvedExam)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs shrink-0"
            >
              <span>Open Chapter Library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        /* PILLAR 3: SINGLE UNIFIED ATTEMPT HISTORY */
        <TestHistoryLayer
          attempts={allAttempts}
          targetExam={resolvedExam}
          cutoffMarks={mockBundle.scoreTruth.cutoffMarks}
          initialFilter="ALL"
          hideFilterTabs={false}
        />
      )}
    </div>
  );
}
