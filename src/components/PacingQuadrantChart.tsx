"use client";

import React, { useState } from "react";
import {
  Zap,
  Clock,
  AlertTriangle,
  Flame,
  ChevronDown,
  ChevronUp,
  HelpCircle,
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
    <div className="rounded-2xl glass-panel p-6 sm:p-8 shadow-2xl space-y-6 font-sans">
      
      {/* 1. HEADER & HIGH-LEVEL PACING SCORE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              Cognitive Time Telemetry
            </span>
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight mt-1">
            Cognitive Pacing & "Blind Guess" Radar
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Classifies every question into 4 behavioral speed & accuracy quadrants. Click any quadrant to inspect questions.
          </p>
        </div>

        {/* Pacing Score & Potential Boost */}
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-right">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
              Pacing Score
            </span>
            <div className="flex items-baseline gap-1 justify-end">
              <span className="text-2xl font-bold text-white font-mono">{pacingScore}</span>
              <span className="text-xs text-zinc-500 font-mono">/ 100</span>
            </div>
          </div>

          {netScoreImpact.potentialScoreBoost > 0 && (
            <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-right">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 block font-semibold">
                Potential Boost
              </span>
              <div className="flex items-baseline gap-1 justify-end">
                <span className="text-2xl font-bold text-emerald-300 font-mono">
                  +{netScoreImpact.potentialScoreBoost}
                </span>
                <span className="text-xs text-emerald-400 font-mono">marks</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. THE 2x2 COGNITIVE PACING MATRIX */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* QUADRANT 1: PACESETTER (Top Left: Fast & Correct) */}
        <button
          onClick={() => toggleQuadrant("PACESETTER")}
          className={`text-left p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            selectedQuadrant === "PACESETTER"
              ? "bg-gradient-to-br from-emerald-950/50 via-emerald-900/20 to-transparent border-emerald-400/80 shadow-[0_0_30px_rgba(16,185,129,0.25)] ring-1 ring-emerald-400/50"
              : "glass-panel glass-panel-hover border-white/[0.08] hover:border-emerald-500/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.15)]"
          }`}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                  🚀 Pacesetters
                </h4>
                <p className="text-[11px] text-zinc-400 font-mono">Fast & 100% Correct (≤ Ideal)</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-2xl font-black text-emerald-400 font-mono drop-shadow-[0_0_8px_rgba(52,211,153,0.4)]">
                {quadrants.pacesetter.count}
              </span>
              <span className="text-[11px] text-zinc-500 block font-mono">
                {quadrants.pacesetter.percentage}% of test
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Questions answered within the target timer. These create your strategic time cushion for hard sections.
          </p>

          <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-2.5 border-t border-white/[0.08]">
            <span>Total Time: {Math.round(quadrants.pacesetter.totalTimeSpent / 60)}m {quadrants.pacesetter.totalTimeSpent % 60}s</span>
            <span className="text-emerald-400 flex items-center gap-1 font-sans font-semibold">
              {selectedQuadrant === "PACESETTER" ? "Hide list" : "View questions"}
              {selectedQuadrant === "PACESETTER" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 2: STEADY SOLVER (Top Right: Slow & Correct) */}
        <button
          onClick={() => toggleQuadrant("STEADY_SOLVER")}
          className={`text-left p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            selectedQuadrant === "STEADY_SOLVER"
              ? "bg-gradient-to-br from-cyan-950/50 via-cyan-900/20 to-transparent border-cyan-400/80 shadow-[0_0_30px_rgba(6,182,212,0.25)] ring-1 ring-cyan-400/50"
              : "glass-panel glass-panel-hover border-white/[0.08] hover:border-cyan-500/40 hover:shadow-[0_0_20px_rgba(6,182,212,0.15)]"
          }`}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.25)]">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                  🧘 Steady Solvers
                </h4>
                <p className="text-[11px] text-zinc-400 font-mono">Correct but Overtime (&gt; Ideal)</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-2xl font-black text-cyan-400 font-mono drop-shadow-[0_0_8px_rgba(6,182,212,0.4)]">
                {quadrants.steadySolver.count}
              </span>
              <span className="text-[11px] text-zinc-500 block font-mono">
                {quadrants.steadySolver.percentage}% of test
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Sound conceptual understanding, but heavy execution time tax. Needs shortcut methods and formula drills.
          </p>

          <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-2.5 border-t border-white/[0.08]">
            <span>Total Time: {Math.round(quadrants.steadySolver.totalTimeSpent / 60)}m {quadrants.steadySolver.totalTimeSpent % 60}s</span>
            <span className="text-cyan-400 flex items-center gap-1 font-sans font-semibold">
              {selectedQuadrant === "STEADY_SOLVER" ? "Hide list" : "View questions"}
              {selectedQuadrant === "STEADY_SOLVER" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 3: BLIND / RUSHED GUESS (Bottom Left: Fast & Wrong) */}
        <button
          onClick={() => toggleQuadrant("BLIND_GUESS")}
          className={`text-left p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            selectedQuadrant === "BLIND_GUESS"
              ? "bg-gradient-to-br from-amber-950/50 via-amber-900/20 to-transparent border-amber-400/80 shadow-[0_0_30px_rgba(245,158,11,0.25)] ring-1 ring-amber-400/50"
              : "glass-panel glass-panel-hover border-white/[0.08] hover:border-amber-500/40 hover:shadow-[0_0_20px_rgba(245,158,11,0.15)]"
          }`}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.25)]">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                  ⚡ Blind / Rushed Guesses
                </h4>
                <p className="text-[11px] text-zinc-400 font-mono">Fast & Wrong (≤ 15s Panic)</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-2xl font-black text-amber-400 font-mono drop-shadow-[0_0_8px_rgba(245,158,11,0.4)]">
                {quadrants.blindGuess.count}
              </span>
              <span className="text-[11px] text-zinc-500 block font-mono">
                {quadrants.blindGuess.percentage}% of test
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Impulsive guesses made under time panic. Resulted in direct negative marking penalties.
          </p>

          <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-2.5 border-t border-white/[0.08]">
            <span>Penalty: -{netScoreImpact.negativeMarksFromRushedGuesses} marks lost</span>
            <span className="text-amber-400 flex items-center gap-1 font-sans font-semibold">
              {selectedQuadrant === "BLIND_GUESS" ? "Hide list" : "View questions"}
              {selectedQuadrant === "BLIND_GUESS" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </button>

        {/* QUADRANT 4: TIME SINK TRAP (Bottom Right: Slow & Wrong) */}
        <button
          onClick={() => toggleQuadrant("TIME_SINK")}
          className={`text-left p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group cursor-pointer ${
            selectedQuadrant === "TIME_SINK"
              ? "bg-gradient-to-br from-rose-950/50 via-rose-900/20 to-transparent border-rose-400/80 shadow-[0_0_30px_rgba(244,63,94,0.25)] ring-1 ring-rose-400/50"
              : "glass-panel glass-panel-hover border-white/[0.08] hover:border-rose-500/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)]"
          }`}
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.25)]">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover:text-rose-300 transition-colors">
                  🛑 Time Sink Traps
                </h4>
                <p className="text-[11px] text-zinc-400 font-mono">Slow & Wrong (&gt; 1.5x Ideal)</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-2xl font-black text-rose-400 font-mono drop-shadow-[0_0_8px_rgba(244,63,94,0.4)]">
                {quadrants.timeSink.count}
              </span>
              <span className="text-[11px] text-zinc-500 block font-mono">
                {quadrants.timeSink.percentage}% of test
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            The worst exam trap: high time investment with zero return and negative marking. Must be skipped early.
          </p>

          <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-2.5 border-t border-white/[0.08]">
            <span>Wasted: {Math.round(netScoreImpact.timeWastedOnTrapsSeconds / 60)}m ({netScoreImpact.marksLostToTimeSinks} marks lost)</span>
            <span className="text-rose-400 flex items-center gap-1 font-sans font-semibold">
              {selectedQuadrant === "TIME_SINK" ? "Hide list" : "View questions"}
              {selectedQuadrant === "TIME_SINK" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </button>

      </div>

      {/* 3. DRILL-DOWN EXPANDED QUESTION LIST */}
      {selectedQuadrant && (
        <div className="p-5 rounded-2xl glass-panel space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Questions in this category ({activeQuestions.length})</span>
            </h4>

            {attemptId && (
              <Link
                href={`/exam?mode=reattempt&attemptId=${attemptId}&filter=incorrect`}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium inline-flex items-center gap-1"
              >
                <span>Re-Attempt Weak Questions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {activeQuestions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2">No questions recorded in this quadrant.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-800">
              {activeQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:border-white/[0.12] transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[10px] text-zinc-500">Q#{idx + 1}</span>
                      {q.subjectName && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.05] text-zinc-300 font-mono">
                          {q.subjectName}
                        </span>
                      )}
                      {q.chapterName && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.05] text-zinc-300 font-mono">
                          {q.chapterName}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-200 truncate">
                      {q.questionText || `Question ID: ${q.questionId}`}
                    </p>
                  </div>

                  {/* Time vs Ideal Telemetry Pill */}
                  <div className="flex items-center gap-2.5 flex-shrink-0 font-mono text-[11px]">
                    <span className="text-zinc-400">
                      Spent: <strong className="text-white">{q.timeSpent}s</strong>
                    </span>
                    <span className="text-zinc-600">/</span>
                    <span className="text-zinc-400">
                      Ideal: <strong className="text-zinc-300">{q.idealTime}s</strong>
                    </span>

                    {q.timeDelta > 0 ? (
                      <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold">
                        +{q.timeDelta}s slow
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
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
        <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/60 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>AI Strategic Pacing Directives</span>
          </div>
          <div className="space-y-1.5">
            {coachingTips.map((tip, idx) => (
              <p key={idx} className="text-xs text-zinc-400 leading-relaxed pl-5 relative before:content-['•'] before:absolute before:left-1 before:text-zinc-600">
                {tip}
              </p>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
