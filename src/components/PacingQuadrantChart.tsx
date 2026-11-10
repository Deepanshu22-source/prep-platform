"use client";

import React, { useState } from "react";
import {
  Zap,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  Crosshair,
  Sparkles,
  Info
} from "lucide-react";
import {
  CognitivePacingReport,
  PacingQuadrant,
  PacingQuestionTelemetry
} from "@/lib/analytics/pacing";
import Link from "next/link";

interface PacingQuadrantChartProps {
  report: CognitivePacingReport;
  examId?: string;
  attemptId?: string;
}

export default function PacingQuadrantChart({
  report,
  attemptId
}: PacingQuadrantChartProps) {
  const [selectedQuadrant, setSelectedQuadrant] = useState<PacingQuadrant | null>(null);

  const { quadrants, netScoreImpact, coachingTips, pacingScore } = report;

  const toggleQuadrant = (q: PacingQuadrant) => {
    setSelectedQuadrant(prev => (prev === q ? null : q));
  };

  const getActiveQuadrantQuestions = (): PacingQuestionTelemetry[] => {
    if (!selectedQuadrant) return [];
    switch (selectedQuadrant) {
      case "PACESETTER":
        return quadrants.pacesetter.questions;
      case "STEADY_SOLVER":
        return quadrants.steadySolver.questions;
      case "BLIND_GUESS":
        return quadrants.blindGuess.questions;
      case "TIME_SINK":
        return quadrants.timeSink.questions;
      case "NORMAL_INCORRECT":
        return quadrants.normalIncorrect.questions;
      case "UNATTEMPTED":
        return quadrants.unattempted.questions;
      default:
        return [];
    }
  };

  const activeQuestions = getActiveQuadrantQuestions();

  // Dynamic Executive Diagnosis
  const blindCount = quadrants.blindGuess.count;
  const sinkCount = quadrants.timeSink.count;
  const paceCount = quadrants.pacesetter.count;

  let diagnosisHeadline = "Balanced Cognitive Rhythm";
  let diagnosisText = "Your time allocation across question difficulty tiers is well-calibrated against official TCS & NTA speed standards.";
  let diagnosisType: "healthy" | "panic" | "trap" = "healthy";

  if (blindCount > 10 || (blindCount > paceCount && blindCount > 0)) {
    diagnosisType = "panic";
    diagnosisHeadline = `Impulsive Rushing Detected (${blindCount} Panic Guesses)`;
    diagnosisText = `You attempted ${blindCount} questions under the 10-second cognitive floor, sacrificing ${netScoreImpact.negativeMarksFromRushedGuesses.toFixed(1)} marks to negative marking penalties. Enforce a 5-second verification pause before locking options.`;
  } else if (sinkCount > 5 || netScoreImpact.timeWastedOnTrapsSeconds > 300) {
    diagnosisType = "trap";
    diagnosisHeadline = `Exam Trap Vulnerability (${sinkCount} Time Sinks)`;
    diagnosisText = `You sank ${Math.round(netScoreImpact.timeWastedOnTrapsSeconds / 60)} minutes into questions that ended up wrong. Skip high-friction questions after 60 seconds to unlock up to +${netScoreImpact.potentialScoreBoost} bonus marks.`;
  }

  return (
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-6 font-sans">
      
      {/* ── 1. HEADER & EFFICIENCY INDEX ────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-bold">
              Cognitive Time Telemetry
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight mt-1 flex items-center gap-2">
            <span>Cognitive Pacing Radar</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400">
              Speed vs. Accuracy
            </span>
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            2-Axis Cartesian calibration: question execution time vs. accuracy standard
          </p>
        </div>

        {/* Pacing Score & Potential Boost Gauges */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-right">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
              Pacing Score
            </span>
            <div className="flex items-baseline gap-1 justify-end">
              <span className="text-xl font-bold text-zinc-900 dark:text-white font-mono">{pacingScore}</span>
              <span className="text-xs text-zinc-400 font-mono">/100</span>
            </div>
          </div>

          {netScoreImpact.potentialScoreBoost > 0 && (
            <div className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/20 text-right">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block font-semibold">
                Potential Boost
              </span>
              <div className="flex items-baseline gap-1 justify-end">
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-300 font-mono">
                  +{netScoreImpact.potentialScoreBoost}
                </span>
                <span className="text-xs text-emerald-600/80 dark:text-emerald-400 font-mono">marks</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── SLEEK 4-SEGMENT PACING DISTRIBUTION BAR ────── */}
      {(() => {
        const totalQuad =
          quadrants.pacesetter.count +
          quadrants.steadySolver.count +
          quadrants.blindGuess.count +
          quadrants.timeSink.count;
        if (totalQuad === 0) return null;
        const pPct = (quadrants.pacesetter.count / totalQuad) * 100;
        const sPct = (quadrants.steadySolver.count / totalQuad) * 100;
        const bPct = (quadrants.blindGuess.count / totalQuad) * 100;
        const tPct = (quadrants.timeSink.count / totalQuad) * 100;
        return (
          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-zinc-100 dark:bg-white/[0.06] gap-0.5">
              {pPct > 0 && <div className="bg-emerald-500 transition-all" style={{ width: `${pPct}%` }} title={`Pacesetters: ${Math.round(pPct)}%`} />}
              {sPct > 0 && <div className="bg-sky-500 transition-all" style={{ width: `${sPct}%` }} title={`Steady: ${Math.round(sPct)}%`} />}
              {bPct > 0 && <div className="bg-amber-500 transition-all" style={{ width: `${bPct}%` }} title={`Blind Guesses: ${Math.round(bPct)}%`} />}
              {tPct > 0 && <div className="bg-rose-500 transition-all" style={{ width: `${tPct}%` }} title={`Time Sinks: ${Math.round(tPct)}%`} />}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Pacesetter {Math.round(pPct)}%</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" />Overtime {Math.round(sPct)}%</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />Blind Guess {Math.round(bPct)}%</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Time Sink {Math.round(tPct)}%</span>
            </div>
          </div>
        );
      })()}

      {/* ── 2. THE 2-AXIS SPEED-ACCURACY CARTESIAN MATRIX ────── */}
      <div className="relative pt-6 pb-2">
        
        {/* Top/Bottom Y-Axis Coordinate Labels */}
        <div className="absolute top-0 inset-x-0 flex items-center justify-center gap-1.5 text-[10px] font-mono font-bold tracking-widest uppercase text-emerald-600 dark:text-emerald-400">
          <span>▲ 100% Correct (High Accuracy)</span>
        </div>

        {/* The 2x2 Grid with Crosshairs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 relative">
          
          {/* QUADRANT 1 (Top-Left): PACESETTER (Fast & Correct) */}
          <button
            type="button"
            onClick={() => toggleQuadrant("PACESETTER")}
            className={`text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-between ${
              selectedQuadrant === "PACESETTER"
                ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm"
                : "bg-white dark:bg-[#151722] border-zinc-200/80 dark:border-white/[0.06] hover:border-emerald-500/40 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/10"
            }`}
          >
            {/* Corner Coordinate Tag */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    Pacesetters
                  </h4>
                  <span className="text-[10px] font-mono text-zinc-400 block">
                    Fast & Correct (≤ Ideal)
                  </span>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                Quadrant I
              </span>
            </div>

            <div className="my-2 flex items-baseline justify-between">
              <div>
                <span className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
                  {quadrants.pacesetter.count}
                </span>
                <span className="text-xs font-mono text-zinc-400 ml-1.5">
                  questions
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600/80 dark:text-emerald-400/80">
                {quadrants.pacesetter.percentage}% of test
              </span>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-3">
              Solved within target benchmark. These generate your strategic time cushion for tough questions.
            </p>

            <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>{Math.round(quadrants.pacesetter.totalTimeSpent / 60)}m {quadrants.pacesetter.totalTimeSpent % 60}s spent</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold flex items-center gap-0.5">
                {selectedQuadrant === "PACESETTER" ? "Collapse" : "Inspect Qs"}
                {selectedQuadrant === "PACESETTER" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
          </button>

          {/* QUADRANT 2 (Top-Right): STEADY SOLVER (Slow & Correct) */}
          <button
            type="button"
            onClick={() => toggleQuadrant("STEADY_SOLVER")}
            className={`text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-between ${
              selectedQuadrant === "STEADY_SOLVER"
                ? "bg-sky-50/90 dark:bg-sky-950/40 border-sky-500 ring-2 ring-sky-500/30 shadow-sm"
                : "bg-white dark:bg-[#151722] border-zinc-200/80 dark:border-white/[0.06] hover:border-sky-500/40 hover:bg-sky-50/30 dark:hover:bg-sky-950/10"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                    Steady Solvers
                  </h4>
                  <span className="text-[10px] font-mono text-zinc-400 block">
                    Correct but Overtime (&gt; Ideal)
                  </span>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 shrink-0">
                Quadrant II
              </span>
            </div>

            <div className="my-2 flex items-baseline justify-between">
              <div>
                <span className="text-3xl sm:text-4xl font-black text-sky-600 dark:text-sky-400 font-mono tracking-tight">
                  {quadrants.steadySolver.count}
                </span>
                <span className="text-xs font-mono text-zinc-400 ml-1.5">
                  questions
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-sky-600/80 dark:text-sky-400/80">
                {quadrants.steadySolver.percentage}% of test
              </span>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-3">
              Strong concept mastery, but heavy execution time tax. Needs shortcut methods and formula drills.
            </p>

            <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>{Math.round(quadrants.steadySolver.totalTimeSpent / 60)}m {quadrants.steadySolver.totalTimeSpent % 60}s spent</span>
              <span className="text-sky-600 dark:text-sky-400 font-sans font-semibold flex items-center gap-0.5">
                {selectedQuadrant === "STEADY_SOLVER" ? "Collapse" : "Inspect Qs"}
                {selectedQuadrant === "STEADY_SOLVER" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
          </button>

          {/* QUADRANT 3 (Bottom-Left): BLIND GUESS (Fast & Wrong) */}
          <button
            type="button"
            onClick={() => toggleQuadrant("BLIND_GUESS")}
            className={`text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-between ${
              selectedQuadrant === "BLIND_GUESS"
                ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30 shadow-sm"
                : "bg-white dark:bg-[#151722] border-zinc-200/80 dark:border-white/[0.06] hover:border-amber-500/40 hover:bg-amber-50/30 dark:hover:bg-amber-950/10"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    Blind Guesses
                  </h4>
                  <span className="text-[10px] font-mono text-zinc-400 block">
                    Fast &amp; Wrong (≤ 10s Panic)
                  </span>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                Quadrant III
              </span>
            </div>

            <div className="my-2 flex items-baseline justify-between">
              <div>
                <span className="text-3xl sm:text-4xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight">
                  {quadrants.blindGuess.count}
                </span>
                <span className="text-xs font-mono text-zinc-400 ml-1.5">
                  questions
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-amber-600/80 dark:text-amber-400/80">
                {quadrants.blindGuess.percentage}% of test
              </span>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-3">
              Impulsive guesses made under timer panic. Resulted in direct negative marking deduction.
            </p>

            <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span className="text-amber-600 dark:text-amber-400 font-bold">-{netScoreImpact.negativeMarksFromRushedGuesses.toFixed(1)} marks penalty</span>
              <span className="text-amber-600 dark:text-amber-400 font-sans font-semibold flex items-center gap-0.5">
                {selectedQuadrant === "BLIND_GUESS" ? "Collapse" : "Inspect Qs"}
                {selectedQuadrant === "BLIND_GUESS" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
          </button>

          {/* QUADRANT 4 (Bottom-Right): TIME SINK TRAP (Slow & Wrong) */}
          <button
            type="button"
            onClick={() => toggleQuadrant("TIME_SINK")}
            className={`text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-between ${
              selectedQuadrant === "TIME_SINK"
                ? "bg-rose-50/90 dark:bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/30 shadow-sm"
                : "bg-white dark:bg-[#151722] border-zinc-200/80 dark:border-white/[0.06] hover:border-rose-500/40 hover:bg-rose-50/30 dark:hover:bg-rose-950/10"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    Time Sink Traps
                  </h4>
                  <span className="text-[10px] font-mono text-zinc-400 block">
                    Slow & Wrong (&gt; 1.5x Ideal)
                  </span>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
                Quadrant IV
              </span>
            </div>

            <div className="my-2 flex items-baseline justify-between">
              <div>
                <span className="text-3xl sm:text-4xl font-black text-rose-600 dark:text-rose-400 font-mono tracking-tight">
                  {quadrants.timeSink.count}
                </span>
                <span className="text-xs font-mono text-zinc-400 ml-1.5">
                  questions
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-rose-600/80 dark:text-rose-400/80">
                {quadrants.timeSink.percentage}% of test
              </span>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-3">
              The worst exam trap: massive time investment with zero return and negative marking penalty.
            </p>

            <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span className="text-rose-600 dark:text-rose-400 font-bold">{Math.round(netScoreImpact.timeWastedOnTrapsSeconds / 60)}m wasted ({netScoreImpact.marksLostToTimeSinks}m lost)</span>
              <span className="text-rose-600 dark:text-rose-400 font-sans font-semibold flex items-center gap-0.5">
                {selectedQuadrant === "TIME_SINK" ? "Collapse" : "Inspect Qs"}
                {selectedQuadrant === "TIME_SINK" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
          </button>

        </div>

        {/* Bottom X-Axis Axis Coordinate Labels */}
        <div className="mt-3 flex items-center justify-between text-[10px] font-mono font-semibold text-zinc-400 px-2">
          <span>◀ FAST (≤ Target Time)</span>
          <span className="uppercase text-rose-600 dark:text-rose-400 font-bold">▼ 0% Accuracy (Incorrect)</span>
          <span>SLOW (&gt; Target Time) ▶</span>
        </div>

      </div>

      {/* ── 3. STRATEGIC EXECUTIVE TAKEAWAY STRIP ────── */}
      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        diagnosisType === "panic"
          ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-500/30 text-amber-950 dark:text-amber-200"
          : diagnosisType === "trap"
          ? "bg-rose-50/60 dark:bg-rose-950/20 border-rose-500/30 text-rose-950 dark:text-rose-200"
          : "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-500/30 text-emerald-950 dark:text-emerald-200"
      }`}>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span>AI Executive Pacing Directive: {diagnosisHeadline}</span>
          </div>
          <p className="text-xs opacity-90 leading-relaxed">
            {diagnosisText}
          </p>
        </div>

        <Link
          href="/error-log"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold shadow-xs hover:opacity-90 transition-opacity shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <span>Fix Traps</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* ── 4. DRILL-DOWN EXPANDED QUESTION TELEMETRY LIST ────── */}
      {selectedQuadrant && (
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/[0.08] space-y-3.5 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-blue-500" />
                <span>Quadrant Questions: {selectedQuadrant.replace("_", " ")} ({activeQuestions.length})</span>
              </h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Click any question to inspect its time-spend delta against the ideal cognitive threshold.
              </p>
            </div>

            {attemptId && (
              <Link
                href={`/exam?mode=reattempt&attemptId=${attemptId}&filter=incorrect`}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <span>Re-Attempt Weak Questions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {activeQuestions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-3 text-center">
              No questions recorded in this quadrant. Keep solving to build telemetry.
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
              {activeQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#181924] border border-zinc-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs hover:border-zinc-300 dark:hover:border-white/10 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <span className="font-mono text-[10px] text-zinc-400 font-bold">Q#{idx + 1}</span>
                      {q.subjectName && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-medium">
                          {q.subjectName}
                        </span>
                      )}
                      {q.chapterName && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-medium truncate max-w-[160px]">
                          {q.chapterName}
                        </span>
                      )}
                      {q.answerSwaps !== undefined && q.answerSwaps > 0 && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-500/20 font-mono">
                          Flipped {q.answerSwaps}x
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-800 dark:text-zinc-200 truncate font-medium">
                      {q.questionText || `Question ID: ${q.questionId}`}
                    </p>
                  </div>

                  {/* Time vs Ideal Telemetry Pill */}
                  <div className="flex items-center gap-2 flex-shrink-0 font-mono text-[11px]">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Spent: <strong className="text-zinc-900 dark:text-white">{q.timeSpent}s</strong>
                    </span>
                    <span className="text-zinc-300 dark:text-zinc-700">/</span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Ideal: <strong className="text-zinc-700 dark:text-zinc-300">{q.idealTime}s</strong>
                    </span>

                    {q.timeDelta > 0 ? (
                      <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold text-[10px]">
                        +{q.timeDelta}s slow
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
                        {Math.abs(q.timeDelta)}s fast
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 5. AI COACHING STRATEGIC ADVICE ────── */}
      {coachingTips.length > 0 && (
        <div className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>AI Strategic Pacing Directives</span>
          </div>
          <div className="space-y-1.5">
            {coachingTips.map((tip, idx) => (
              <p key={idx} className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed pl-4 relative before:content-['•'] before:absolute before:left-1 before:text-zinc-400">
                {tip}
              </p>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
