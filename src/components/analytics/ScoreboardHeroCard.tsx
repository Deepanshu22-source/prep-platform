"use client";

import React from "react";
import { AppleCard } from "@/components/ui";
import type { ScoreTruthSummary } from "@/lib/analytics/deepAnalyticsEngine";
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  Flame, 
  TrendingUp, 
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  Target
} from "lucide-react";
import Link from "next/link";

interface ScoreboardHeroCardProps {
  scoreTruth: ScoreTruthSummary;
  targetExam: string;
  mode?: "ALL" | "MOCK" | "CHAPTERS" | "DRILL";
}

function formatPace(seconds: number): string {
  if (!seconds || seconds <= 0) return "0s/Q";
  if (seconds < 60) return `${seconds}s/Q`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

/**
 * Scoreboard Hero Card (Apple HIG + Testbook / MARKS Gold Standard):
 * - ALL (Unified): Overall Exam Readiness, UR Cutoff delta, Net Score, Penalty Drain, and Re-attempt Errors CTA.
 * - MOCK: Strict Full Shift Simulation Diagnostics.
 * - CHAPTERS / DRILL: Focused Syllabus Mastery and Error Reduction.
 */
export default function ScoreboardHeroCard({
  scoreTruth,
  targetExam,
  mode = "ALL",
}: ScoreboardHeroCardProps) {
  const {
    attemptsCount,
    totalAttempted,
    totalCorrect,
    totalWrong,
    totalSkipped,
    accuracy,
    avgTimePerQ,
    grossEarnedMarks,
    negativeMarksLost,
    netScore,
    maxAttemptedMarks,
    cutoffMarks,
    maxMarks,
    wastedTimeSeconds = 0,
    overtimeQuestionsCount = 0,
    swappedToWrongCount = 0,
    cutoffDelta = 0,
    cutoffCleared = false,
  } = scoreTruth;

  const totalQsSeen = totalCorrect + totalWrong + totalSkipped;
  const correctPct = totalQsSeen > 0 ? (totalCorrect / totalQsSeen) * 100 : 0;
  const wrongPct = totalQsSeen > 0 ? (totalWrong / totalQsSeen) * 100 : 0;
  const skippedPct = totalQsSeen > 0 ? (totalSkipped / totalQsSeen) * 100 : 0;

  const displayNetScore = netScore > 0 ? `+${netScore}` : `${netScore}`;
  const hasData = attemptsCount > 0 && totalAttempted > 0;

  const isMockOnly = mode === "MOCK";
  const isChapterOnly = mode === "CHAPTERS" || mode === "DRILL";

  const title = isMockOnly 
    ? "Mock Exam Reality Check" 
    : isChapterOnly 
    ? "Syllabus Practice Bank" 
    : "Exam Readiness & Score Truth";

  const subtitle = isMockOnly
    ? `${attemptsCount} ${attemptsCount === 1 ? "Mock Paper" : "Mock Papers"} Solved`
    : isChapterOnly
    ? `${attemptsCount} Practice Sprints (${totalAttempted} Qs)`
    : `${attemptsCount} ${attemptsCount === 1 ? "Session" : "Sessions"} (${totalAttempted} Qs Attempted)`;

  return (
    <AppleCard className="space-y-4 font-sans">
      {/* ── 1. Header Row ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span 
            className={`w-2.5 h-2.5 rounded-full ${
              !hasData
                ? "bg-zinc-400"
                : cutoffCleared
                ? "bg-emerald-500 animate-pulse"
                : "bg-amber-500"
            }`} 
          />
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            {title}
          </h2>
        </div>
        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          {subtitle}
        </span>
      </div>

      {/* ── 2. Official Cutoff Delta Banner ── */}
      {hasData ? (
        cutoffCleared ? (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/30 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider font-mono">
                  ✓ Official Cutoff Cleared
                </span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                  +{Math.abs(cutoffDelta)}m Ahead
                </span>
              </div>
              <p className="text-[12px] text-emerald-950/80 dark:text-emerald-200/90 leading-relaxed">
                Your Net Score of <strong className="font-mono font-bold text-emerald-950 dark:text-white">{netScore}</strong> surpasses the official {targetExam} UR Benchmark of <span className="font-mono font-semibold">{cutoffMarks}</span>.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/30 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider font-mono">
                  ⚠️ Need +{Math.abs(cutoffDelta)} Marks to Clear Cutoff
                </span>
                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                  UR Cutoff: {cutoffMarks} • Net: {netScore}
                </span>
              </div>
              <p className="text-[12px] text-rose-950/80 dark:text-rose-200/90 leading-relaxed">
                You lost <strong className="font-mono text-rose-600 dark:text-rose-400 font-bold">-{negativeMarksLost}m</strong> to negative marking on {totalWrong} wrong guesses. Re-attempting them without blind guessing would close <span className="font-mono font-semibold text-rose-900 dark:text-rose-100">+{negativeMarksLost}m</span> of the gap!
              </p>
            </div>
          </div>
        )
      ) : (
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08] text-center space-y-2">
          <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
            {isMockOnly ? "No Full Mock Tests Recorded Yet" : "No Test Telemetry Recorded Yet"}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            {isMockOnly
              ? "Complete an official TCS iON shift paper to unlock your Net Score, UR Cutoff benchmark clearance, and Time Wastage diagnostics."
              : "Solve a chapter practice set or mock paper to calculate your Net Score, Cutoff Clearance, and Subject Mastery."}
          </p>
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-bold hover:opacity-90 transition-opacity"
          >
            <span>Start Practice</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* ── 3. 4 Key Stats Grid ── */}
      {hasData && (
        <div className="grid grid-cols-4 gap-2 py-3 px-2 rounded-2xl bg-zinc-50/80 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-center">
          <div>
            <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
              {isMockOnly && attemptsCount > 1 ? "Avg Mock Score" : "Net Score"}
            </span>
            <span className="text-base sm:text-xl font-black text-zinc-900 dark:text-white font-mono tracking-tight mt-0.5 block">
              {displayNetScore}
            </span>
            <span className="text-[9px] font-mono text-zinc-400 block">
              Gross: +{grossEarnedMarks}m
            </span>
          </div>

          <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
            <span className="text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
              Accuracy
            </span>
            <span className="text-base sm:text-xl font-black text-zinc-900 dark:text-white font-mono tracking-tight mt-0.5 block">
              {accuracy}%
            </span>
            <span className="text-[9px] font-mono text-zinc-400 block">
              {totalCorrect}/{totalAttempted || 1} Solved
            </span>
          </div>

          <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
            <span className="text-[10px] sm:text-[11px] text-rose-600 dark:text-rose-400 block font-medium">
              Penalty Lost
            </span>
            <span className="text-base sm:text-xl font-black text-rose-600 dark:text-rose-400 font-mono tracking-tight mt-0.5 block">
              -{negativeMarksLost}m
            </span>
            <span className="text-[9px] font-mono text-rose-500/80 block">
              {totalWrong} Errors
            </span>
          </div>

          <div className="border-l border-zinc-200/80 dark:border-white/[0.06]">
            <span className="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 block font-medium">
              Avg Pace
            </span>
            <span className="text-base sm:text-xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight mt-0.5 block">
              {formatPace(avgTimePerQ)}
            </span>
            <span className="text-[9px] font-mono text-amber-600/80 block">
              Target: 60s/Q
            </span>
          </div>
        </div>
      )}

      {/* ── 4. Question Retention / Distribution Bar (Clean No-Overlap) ── */}
      {hasData && totalQsSeen > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-800 dark:text-zinc-200">
              Question Performance Breakdown
            </span>
            <span className="text-[11px] font-mono text-zinc-400">
              {totalQsSeen} Questions Processed
            </span>
          </div>

          {/* Clean Segmented Bar — Only numbers rendered inside when wide enough */}
          <div className="h-5 w-full rounded-full overflow-hidden flex bg-zinc-100 dark:bg-white/[0.06] text-[10px] font-mono font-bold text-white shadow-2xs">
            {totalCorrect > 0 && (
              <div
                className="bg-emerald-500 flex items-center justify-center transition-all duration-500"
                style={{ width: `${correctPct}%` }}
              >
                {correctPct >= 8 ? totalCorrect : ""}
              </div>
            )}
            {totalWrong > 0 && (
              <div
                className="bg-rose-500 flex items-center justify-center transition-all duration-500"
                style={{ width: `${wrongPct}%` }}
              >
                {wrongPct >= 8 ? totalWrong : ""}
              </div>
            )}
            {totalSkipped > 0 && (
              <div
                className="bg-zinc-300 dark:bg-zinc-600 text-zinc-800 dark:text-white flex items-center justify-center transition-all duration-500"
                style={{ width: `${skippedPct}%` }}
              >
                {skippedPct >= 8 ? totalSkipped : ""}
              </div>
            )}
          </div>

          {/* Clean Bulleted Labels Below Bar — Prevents any text truncation */}
          <div className="flex items-center justify-between text-[11px] font-medium pt-0.5 font-mono flex-wrap gap-1">
            <span className="text-emerald-600 dark:text-emerald-400">
              ● {totalCorrect} Correct (+{grossEarnedMarks}m)
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              ● {totalWrong} Wrong (-{negativeMarksLost}m)
            </span>
            {totalSkipped > 0 && (
              <span className="text-zinc-500 dark:text-zinc-400">
                ● {totalSkipped} Skipped (0m)
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── 5. High-Impact Action: 1-Tap Re-Attempt Errors ── */}
      {hasData && totalWrong > 0 && (
        <Link
          href="/revision?tab=mistakes"
          className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-bold text-xs flex items-center justify-between shadow-xs transition-all active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-rose-400 dark:text-rose-600 shrink-0" />
            <span>Re-Attempt {totalWrong} Errors to Reclaim +{negativeMarksLost} Marks</span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] opacity-80">
            <span>Fix Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </Link>
      )}

      {/* ── 6. Time & Trap Diagnostic Alert ── */}
      {hasData && (wastedTimeSeconds > 0 || swappedToWrongCount > 0) && (
        <div className="p-3 rounded-xl bg-amber-500/[0.06] dark:bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider text-[10px]">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Pacing & Trap Diagnostic</span>
          </div>
          <p className="leading-relaxed text-[11.5px]">
            You spent <strong className="font-mono">{formatPace(wastedTimeSeconds)}</strong> on {totalWrong} questions that ended up wrong.
            {swappedToWrongCount > 0 && (
              <span> You also second-guessed and changed <strong className="font-mono">{swappedToWrongCount}</strong> answers from correct to wrong. Trust your initial instinct!</span>
            )}
          </p>
        </div>
      )}
    </AppleCard>
  );
}
