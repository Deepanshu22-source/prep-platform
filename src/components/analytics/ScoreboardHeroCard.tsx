"use client";

import React from "react";
import { AppleCard } from "@/components/ui";
import type { ScoreTruthSummary } from "@/lib/analytics/deepAnalyticsEngine";

interface ScoreboardHeroCardProps {
  scoreTruth: ScoreTruthSummary;
  targetExam: string;
}

function formatPace(seconds: number): string {
  if (!seconds || seconds <= 0) return "0s/Q";
  if (seconds < 60) return `${seconds}s/Q`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

/**
 * Testbook-inspired Scoreboard Hero:
 * Real Score, Accuracy, Speed, Percentile, 3-color Question Distribution bar,
 * and horizontal "Where You Stand" benchmark comparison bars.
 */
export default function ScoreboardHeroCard({
  scoreTruth,
  targetExam,
}: ScoreboardHeroCardProps) {
  const {
    attemptsCount,
    totalAttempted,
    totalCorrect,
    totalWrong,
    totalSkipped,
    accuracy,
    avgTimePerQ,
    estimatedPercentile,
    netScore,
    maxAttemptedMarks,
    normalizedYouMarks,
    avgBenchmarkMarks,
    cutoffMarks,
    topperBenchmarkMarks,
    maxMarks,
  } = scoreTruth;

  const totalQsSeen = totalCorrect + totalWrong + totalSkipped;
  const correctPct = totalQsSeen > 0 ? (totalCorrect / totalQsSeen) * 100 : 0;
  const wrongPct = totalQsSeen > 0 ? (totalWrong / totalQsSeen) * 100 : 0;
  const skippedPct = totalQsSeen > 0 ? (totalSkipped / totalQsSeen) * 100 : 0;

  const youBarPct = Math.min(100, Math.max(0, (normalizedYouMarks / Math.max(1, maxMarks)) * 100));
  const avgBarPct = Math.min(100, Math.max(0, (avgBenchmarkMarks / Math.max(1, maxMarks)) * 100));
  const cutoffBarPct = Math.min(100, Math.max(0, (cutoffMarks / Math.max(1, maxMarks)) * 100));
  const topperBarPct = Math.min(100, Math.max(0, (topperBenchmarkMarks / Math.max(1, maxMarks)) * 100));

  const displayNetScore = netScore > 0 ? `+${netScore}` : `${netScore}`;

  return (
    <AppleCard className="space-y-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
          Your Scoreboard
        </h2>
        <span className="text-[11px] font-mono text-zinc-400">
          {attemptsCount} {attemptsCount === 1 ? "Test" : "Tests"} • {totalAttempted} Solved
        </span>
      </div>

      {/* 4 Key Stats Grid */}
      <div className="grid grid-cols-4 gap-2 py-3 px-2 rounded-2xl bg-zinc-50/80 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-center">
        <div>
          <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
            Score
          </span>
          <span className="text-base sm:text-xl font-black text-zinc-900 dark:text-white font-mono tracking-tight mt-0.5 block">
            {totalAttempted > 0 ? displayNetScore : "0"}
          </span>
          {maxAttemptedMarks > 0 && (
            <span className="text-[9px] font-mono text-zinc-400 block">
              / {maxAttemptedMarks}
            </span>
          )}
        </div>

        <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
          <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
            Accuracy
          </span>
          <span className="text-base sm:text-xl font-black text-zinc-900 dark:text-white font-mono tracking-tight mt-0.5 block">
            {accuracy}%
          </span>
        </div>

        <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
          <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
            Speed
          </span>
          <span className="text-base sm:text-xl font-black text-zinc-900 dark:text-white font-mono tracking-tight mt-0.5 block">
            {formatPace(avgTimePerQ)}
          </span>
        </div>

        <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
          <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
            Percentile
          </span>
          <span className="text-base sm:text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight mt-0.5 block">
            {totalAttempted > 0 ? `${estimatedPercentile}%` : "0%"}
          </span>
        </div>
      </div>

      {/* Question Distribution (Correct / Wrong / Skipped) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-zinc-800 dark:text-zinc-200">
            Question Distribution
          </span>
          <span className="text-[11px] font-mono text-zinc-400">
            {totalQsSeen} Total Qs
          </span>
        </div>

        {totalQsSeen > 0 ? (
          <>
            <div className="h-6 w-full rounded-full overflow-hidden flex bg-zinc-100 dark:bg-white/[0.06] text-[11px] font-mono font-bold text-white">
              {totalCorrect > 0 && (
                <div
                  className="bg-emerald-500 flex items-center justify-center transition-all duration-500"
                  style={{ width: `${correctPct}%` }}
                >
                  {correctPct >= 10 ? totalCorrect : ""}
                </div>
              )}
              {totalWrong > 0 && (
                <div
                  className="bg-rose-500 flex items-center justify-center transition-all duration-500"
                  style={{ width: `${wrongPct}%` }}
                >
                  {wrongPct >= 10 ? totalWrong : ""}
                </div>
              )}
              {totalSkipped > 0 && (
                <div
                  className="bg-zinc-300 dark:bg-zinc-600 text-zinc-800 dark:text-white flex items-center justify-center transition-all duration-500"
                  style={{ width: `${skippedPct}%` }}
                >
                  {skippedPct >= 10 ? totalSkipped : ""}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] font-medium pt-0.5">
              <span className="text-emerald-600 dark:text-emerald-400">
                {totalCorrect} Correct
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                {totalWrong} Wrong
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {totalSkipped} Skipped
              </span>
            </div>
          </>
        ) : (
          <div className="h-5 w-full rounded-full bg-zinc-100 dark:bg-white/[0.05] flex items-center justify-center text-[10px] font-mono text-zinc-400">
            Attempt a mock or sprint to populate distribution
          </div>
        )}
      </div>

      {/* Where You Stand (You vs Avg Student vs Cutoff vs Topper) */}
      <div className="space-y-2.5 pt-1 border-t border-zinc-100 dark:border-white/[0.06]">
        <div className="flex items-center justify-between gap-2 pt-2">
          <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
            Where You Stand
          </span>
          <span className="text-[10px] font-mono text-zinc-400">
            {targetExam} ({maxMarks}-mark scale)
          </span>
        </div>

        <div className="space-y-2.5 text-xs">
          {/* You */}
          <div className="grid grid-cols-12 items-center gap-3">
            <span className="col-span-5 sm:col-span-4 font-semibold text-zinc-900 dark:text-white font-mono truncate">
              You ({normalizedYouMarks})
            </span>
            <div className="col-span-7 sm:col-span-8 h-2.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                style={{ width: `${Math.max(youBarPct > 0 ? 4 : 0, youBarPct)}%` }}
              />
            </div>
          </div>

          {/* Avg Student */}
          <div className="grid grid-cols-12 items-center gap-3">
            <span className="col-span-5 sm:col-span-4 text-zinc-500 dark:text-zinc-400 font-mono truncate">
              Avg ({avgBenchmarkMarks})
            </span>
            <div className="col-span-7 sm:col-span-8 h-2.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-zinc-400 dark:bg-zinc-500 transition-all duration-700"
                style={{ width: `${avgBarPct}%` }}
              />
            </div>
          </div>

          {/* Cutoff Marker */}
          <div className="grid grid-cols-12 items-center gap-3">
            <span className="col-span-5 sm:col-span-4 text-amber-600 dark:text-amber-400 font-semibold font-mono truncate">
              Cutoff ({cutoffMarks})
            </span>
            <div className="col-span-7 sm:col-span-8 h-2.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] relative">
              <div
                className="absolute top-1/2 -translate-y-1/2 w-1.5 h-4 rounded-full bg-amber-500 shadow-xs"
                style={{ left: `calc(${cutoffBarPct}% - 3px)` }}
              />
            </div>
          </div>

          {/* Topper */}
          <div className="grid grid-cols-12 items-center gap-3">
            <span className="col-span-5 sm:col-span-4 text-blue-600 dark:text-blue-400 font-semibold font-mono truncate">
              Topper ({topperBenchmarkMarks})
            </span>
            <div className="col-span-7 sm:col-span-8 h-2.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-500 transition-all duration-700"
                style={{ width: `${topperBarPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </AppleCard>
  );
}
