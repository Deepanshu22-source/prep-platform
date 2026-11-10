"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart2,
  BookmarkCheck,
  Clock,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { AppleBadge, AppleCard, AppleSegmentedControl } from "@/components/ui";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import type { DeepScopeBundle } from "@/lib/analytics/deepAnalyticsEngine";

interface AnalyticsBehaviorTabProps {
  bundle: DeepScopeBundle;
  selectedYear: string;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0m 0s";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

/**
 * Speed & Behavior Tab: Option-Swap Psychology, Revisit Efficiency,
 * 2-Axis Cognitive Pacing Radar, and Unified Weekly/Monthly Velocity Trend.
 */
export default function AnalyticsBehaviorTab({
  bundle,
  selectedYear,
}: AnalyticsBehaviorTabProps) {
  const [activeMetric, setActiveMetric] = useState<"ATTEMPTED" | "TIME" | "ACCURACY">("ATTEMPTED");
  const [timeframe, setTimeframe] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const [difficulty, setDifficulty] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");

  const { pacingReport, marksComparative } = bundle;
  const behavior = pacingReport?.behaviorStats;

  const activeYearData =
    marksComparative.progressByYear?.[selectedYear] ||
    marksComparative.progressByYear?.["All Years"] || {
      detailedAnalysis: marksComparative.detailedAnalysis,
    };

  const activeDetailedAnalysis =
    activeYearData.detailedAnalysis || marksComparative.detailedAnalysis;

  const periods =
    timeframe === "WEEKLY"
      ? activeDetailedAnalysis.weekly[difficulty] || []
      : activeDetailedAnalysis.monthly[difficulty] || [];

  const highlight =
    timeframe === "WEEKLY"
      ? activeDetailedAnalysis.currentWeeklyHighlight
      : activeDetailedAnalysis.currentMonthlyHighlight;

  const maxAttempted = Math.max(...periods.map((p) => p.attempted), 10);
  const maxTime = Math.max(...periods.map((p) => p.timePerQ), 60);
  const totalAttemptedInPeriod = periods.reduce((sum, p) => sum + p.attempted, 0);

  const swapTotal = behavior?.totalSwappedQuestions || 0;
  const swapAcc = swapTotal > 0 ? Math.round(((behavior?.swappedCorrect || 0) / swapTotal) * 100) : 0;

  const revTotal = behavior?.revisitedQuestions || 0;
  const revAcc = revTotal > 0 ? Math.round(((behavior?.revisitedCorrect || 0) / revTotal) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* ── 1. CBT PSYCHOLOGY: OPTION SWAPS & REVISIT EFFICIENCY ───────── */}
      <AppleCard>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
              Exam-Hall Psychology &amp; Habits
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Second-guessing rate and second-pass review accuracy captured during live tests
            </p>
          </div>
          <AppleBadge variant="purple">Live Telemetry</AppleBadge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option-Switch Regret */}
          <div className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </span>
                <div>
                  <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                    Option-Switch Tendency
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    answerSwaps &gt; 0
                  </span>
                </div>
              </div>
              <AppleBadge
                variant={
                  swapTotal === 0
                    ? "neutral"
                    : (behavior?.swappedWrong || 0) > (behavior?.swappedCorrect || 0)
                    ? "rose"
                    : "emerald"
                }
              >
                {swapTotal === 0 ? "No Data" : `${swapAcc}% Swap Acc`}
              </AppleBadge>
            </div>

            <div className="flex items-baseline gap-4 font-mono">
              <div>
                <span className="text-2xl font-black text-zinc-900 dark:text-white">
                  {swapTotal}
                </span>
                <span className="text-[11px] text-zinc-400 ml-1">flipped Qs</span>
              </div>
              {swapTotal > 0 && (
                <div className="text-xs space-x-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    {behavior?.swappedCorrect}✓ right
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">
                    {behavior?.swappedWrong}✗ wrong
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {swapTotal === 0
                ? "When you switch answers during tests, we evaluate whether changing options helped or hurt."
                : (behavior?.swappedWrong || 0) > (behavior?.swappedCorrect || 0)
                ? "Most answer flips ended wrong. Avoid doubting your initial calculation under timer stress."
                : "Your careful option reviews improved net accuracy on flipped questions."}
            </p>
          </div>

          {/* Review & Revisit Pass Efficiency */}
          <div className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <BookmarkCheck className="w-4 h-4" />
                </span>
                <div>
                  <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                    Revisit &amp; Review Efficiency
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    visits &gt; 1 • marked review
                  </span>
                </div>
              </div>
              <AppleBadge variant={revTotal === 0 ? "neutral" : revAcc >= 60 ? "emerald" : "amber"}>
                {revTotal === 0 ? "No Data" : `${revAcc}% Revisit Acc`}
              </AppleBadge>
            </div>

            <div className="flex items-baseline gap-4 font-mono">
              <div>
                <span className="text-2xl font-black text-zinc-900 dark:text-white">
                  {revTotal}
                </span>
                <span className="text-[11px] text-zinc-400 ml-1">revisited</span>
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                <strong className="text-zinc-800 dark:text-zinc-200">
                  {behavior?.reviewMarkedCount || 0}
                </strong>{" "}
                marked ({behavior?.reviewMarkedCorrect || 0}✓)
              </div>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {revTotal === 0
                ? "Shows accuracy on questions you returned to on a second pass or marked for review."
                : revAcc >= 60
                ? "Strong 2-pass strategy! Flagging doubtful questions and revisiting later yielded solid points."
                : "Second-pass accuracy is low—focus more on skipping truly unfamiliar questions cleanly."}
            </p>
          </div>
        </div>
      </AppleCard>

      {/* ── 2. COGNITIVE PACING RADAR MATRIX ───────────────────────────── */}
      {pacingReport ? (
        <PacingQuadrantChart report={pacingReport} />
      ) : (
        <AppleCard className="text-center py-8 border-dashed">
          <Activity className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
          <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium mb-3">
            No pacing telemetry found for this scope yet. Complete a test or drill to calibrate Speed vs. Accuracy.
          </p>
          <Link
            href="/library"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold"
          >
            Browse PYQ Tests
          </Link>
        </AppleCard>
      )}

      {/* ── 3. UNIFIED VELOCITY TREND GRAPH ────────────────────────────── */}
      <AppleCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
              Multi-Week Velocity Trend
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {selectedYear !== "All Years"
                ? `Filtered by ${selectedYear} PYQ pool`
                : `Track improvement across 4 ${timeframe === "WEEKLY" ? "weeks" : "months"}`}
            </p>
          </div>

          <AppleSegmentedControl
            size="sm"
            activeId={timeframe}
            onChange={(id) => setTimeframe(id as "WEEKLY" | "MONTHLY")}
            options={[
              { id: "WEEKLY", label: "Weekly" },
              { id: "MONTHLY", label: "Monthly" },
            ]}
          />
        </div>

        {/* Metric Switcher & Difficulty Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <AppleSegmentedControl
            size="sm"
            activeId={activeMetric}
            onChange={(id) => setActiveMetric(id as "ATTEMPTED" | "TIME" | "ACCURACY")}
            options={[
              { id: "ATTEMPTED", label: "Volume", icon: <BarChart2 className="w-3.5 h-3.5" /> },
              { id: "TIME", label: "Speed", icon: <Clock className="w-3.5 h-3.5" /> },
              { id: "ACCURACY", label: "Accuracy", icon: <TrendingUp className="w-3.5 h-3.5" /> },
            ]}
          />

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "EASY", label: "Easy" },
                { id: "MEDIUM", label: "Moderate" },
                { id: "HARD", label: "Tough" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setDifficulty(chip.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
                  difficulty === chip.id
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-bold"
                    : "bg-zinc-50 dark:bg-white/[0.02] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-zinc-50/70 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-zinc-900 dark:text-white uppercase tracking-wider block">
                {activeMetric === "ATTEMPTED" && "Solved Volume"}
                {activeMetric === "TIME" && "Average Time per Q"}
                {activeMetric === "ACCURACY" && "Precision Rate"}
              </span>
              <span className="text-[11px] text-zinc-400">
                {activeMetric === "ATTEMPTED" && `${totalAttemptedInPeriod} Qs total across 4 periods`}
                {activeMetric === "TIME" && "Lower bar means faster solving"}
                {activeMetric === "ACCURACY" && "Target cutoff zone ≥ 80%"}
              </span>
            </div>

            <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
              {activeMetric === "ATTEMPTED" && `${highlight.attempted} Qs`}
              {activeMetric === "TIME" && formatDuration(highlight.timePerQ)}
              {activeMetric === "ACCURACY" && `${highlight.accuracy}%`}
            </span>
          </div>

          <div className="h-36 relative flex items-end justify-between gap-4 px-3 pt-4 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
            <div className="absolute inset-x-0 top-3 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

            {periods.map((p, idx) => {
              let heightPct = 8;
              let tooltipText = "";
              let barColor = "bg-emerald-500";

              if (activeMetric === "ATTEMPTED") {
                heightPct = maxAttempted > 0 ? Math.max(8, (p.attempted / maxAttempted) * 100) : 8;
                tooltipText = `${p.attempted} Qs`;
                barColor = p.isCurrent
                  ? "bg-violet-600 dark:bg-violet-500"
                  : "bg-violet-400/80 dark:bg-violet-700/60";
              } else if (activeMetric === "TIME") {
                heightPct = maxTime > 0 ? Math.max(8, (p.timePerQ / maxTime) * 100) : 8;
                tooltipText = formatDuration(p.timePerQ);
                barColor = p.isCurrent
                  ? "bg-pink-500 dark:bg-pink-400"
                  : "bg-pink-400/80 dark:bg-pink-700/60";
              } else {
                heightPct = Math.max(8, Math.min(100, p.accuracy));
                tooltipText = `${p.accuracy}%`;
                barColor = p.isCurrent
                  ? "bg-emerald-500 dark:bg-emerald-400"
                  : "bg-emerald-400/75 dark:bg-emerald-700/60";
              }

              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                >
                  <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 bg-zinc-900 text-white text-[10px] px-2 py-0.5 rounded shadow-lg transition-opacity font-mono z-10 whitespace-nowrap">
                    {tooltipText}
                  </div>
                  <div
                    className={`w-5 sm:w-6 rounded-t-sm transition-all duration-300 ${barColor}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex justify-between gap-1 px-1">
            {periods.map((p, idx) => (
              <span
                key={idx}
                className={`flex-1 text-center text-[10px] font-mono leading-none ${
                  p.isCurrent
                    ? "text-zinc-900 dark:text-zinc-100 font-bold"
                    : "text-zinc-400 dark:text-zinc-500"
                }`}
              >
                {p.label}
              </span>
            ))}
          </div>
        </div>
      </AppleCard>
    </div>
  );
}
