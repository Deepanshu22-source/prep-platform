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
  ArrowRight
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

  return (
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-5 font-sans">
      
      {/* 1. HEADER & HIGH-LEVEL PACING SCORE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
              Cognitive Telemetry
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight mt-1">
            Cognitive Pacing Radar
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Speed vs. accuracy calibration against exam benchmarks. Tap any quadrant to inspect questions.
          </p>
        </div>

        {/* Pacing Score & Potential Boost */}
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

      {/* 2. THE 2x2 COGNITIVE PACING MATRIX */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* QUADRANT 1: PACESETTER (Fast & Correct) */}
        <button
          type="button"
          onClick={() => toggleQuadrant("PACESETTER")}
          className={`text-left p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
            selectedQuadrant === "PACESETTER"
              ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-500/20"
              : "bg-zinc-50/50 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Zap className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Pacesetter
                </span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold hidden sm:inline-block">
                Fast & Correct
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 my-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                {quadrants.pacesetter.count}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                {quadrants.pacesetter.percentage}%
              </span>
            </div>
            
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
              Solved ≤ Ideal timer
            </p>
          </div>

          <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>{Math.round(quadrants.pacesetter.totalTimeSpent / 60)}m spent</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold flex items-center gap-0.5">
              {selectedQuadrant === "PACESETTER" ? "Hide" : "Inspect"}
              {selectedQuadrant === "PACESETTER" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 2: STEADY SOLVER (Slow & Correct) */}
        <button
          type="button"
          onClick={() => toggleQuadrant("STEADY_SOLVER")}
          className={`text-left p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
            selectedQuadrant === "STEADY_SOLVER"
              ? "bg-sky-50/80 dark:bg-sky-950/30 border-sky-500 ring-2 ring-sky-500/20"
              : "bg-zinc-50/50 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Steady Solver
                </span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold hidden sm:inline-block">
                Overtime
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 my-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-sky-600 dark:text-sky-400 font-mono">
                {quadrants.steadySolver.count}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                {quadrants.steadySolver.percentage}%
              </span>
            </div>
            
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
              Correct &gt; Ideal timer
            </p>
          </div>

          <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>{Math.round(quadrants.steadySolver.totalTimeSpent / 60)}m spent</span>
            <span className="text-sky-600 dark:text-sky-400 font-sans font-semibold flex items-center gap-0.5">
              {selectedQuadrant === "STEADY_SOLVER" ? "Hide" : "Inspect"}
              {selectedQuadrant === "STEADY_SOLVER" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 3: BLIND GUESS (Fast & Wrong) */}
        <button
          type="button"
          onClick={() => toggleQuadrant("BLIND_GUESS")}
          className={`text-left p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
            selectedQuadrant === "BLIND_GUESS"
              ? "bg-amber-50/80 dark:bg-amber-950/30 border-amber-500 ring-2 ring-amber-500/20"
              : "bg-zinc-50/50 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Blind Guess
                </span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold hidden sm:inline-block">
                Rush Panic
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 my-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">
                {quadrants.blindGuess.count}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                {quadrants.blindGuess.percentage}%
              </span>
            </div>
            
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
              Wrong ≤ 15s Panic
            </p>
          </div>

          <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>-{netScoreImpact.negativeMarksFromRushedGuesses}m penalty</span>
            <span className="text-amber-600 dark:text-amber-400 font-sans font-semibold flex items-center gap-0.5">
              {selectedQuadrant === "BLIND_GUESS" ? "Hide" : "Inspect"}
              {selectedQuadrant === "BLIND_GUESS" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 4: TIME SINK (Slow & Wrong) */}
        <button
          type="button"
          onClick={() => toggleQuadrant("TIME_SINK")}
          className={`text-left p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
            selectedQuadrant === "TIME_SINK"
              ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-500 ring-2 ring-rose-500/20"
              : "bg-zinc-50/50 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Time Sink
                </span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold hidden sm:inline-block">
                Exam Trap
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 my-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400 font-mono">
                {quadrants.timeSink.count}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                {quadrants.timeSink.percentage}%
              </span>
            </div>
            
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
              Wrong &gt; 1.5x Ideal
            </p>
          </div>

          <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>{Math.round(netScoreImpact.timeWastedOnTrapsSeconds / 60)}m wasted</span>
            <span className="text-rose-600 dark:text-rose-400 font-sans font-semibold flex items-center gap-0.5">
              {selectedQuadrant === "TIME_SINK" ? "Hide" : "Inspect"}
              {selectedQuadrant === "TIME_SINK" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </span>
          </div>
        </button>

      </div>

      {/* 3. DRILL-DOWN EXPANDED QUESTION LIST */}
      {selectedQuadrant && (
        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/[0.08] space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
              <span>{selectedQuadrant.replace("_", " ")} Questions ({activeQuestions.length})</span>
            </h4>

            {attemptId && (
              <Link
                href={`/exam?mode=reattempt&attemptId=${attemptId}&filter=incorrect`}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold inline-flex items-center gap-1"
              >
                <span>Re-Attempt Weak Questions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {activeQuestions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2">No questions recorded in this quadrant.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
              {activeQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-white dark:bg-[#181924] border border-zinc-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-2xs"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <span className="font-mono text-[10px] text-zinc-400 font-semibold">Q#{idx + 1}</span>
                      {q.subjectName && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-medium">
                          {q.subjectName}
                        </span>
                      )}
                      {q.chapterName && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-medium truncate max-w-[140px]">
                          {q.chapterName}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-800 dark:text-zinc-200 truncate">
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
                      <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold text-[10px]">
                        +{q.timeDelta}s slow
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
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

      {/* 4. AI COACHING STRATEGIC ADVICE */}
      {coachingTips.length > 0 && (
        <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>AI Strategic Directives</span>
          </div>
          <div className="space-y-1">
            {coachingTips.map((tip, idx) => (
              <p key={idx} className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed pl-4 relative before:content-['•'] before:absolute before:left-1 before:text-zinc-400">
                {tip}
              </p>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
