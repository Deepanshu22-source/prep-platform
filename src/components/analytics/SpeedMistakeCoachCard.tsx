"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { AppleButton, AppleCard } from "@/components/ui";
import type {
  CognitivePacingReport,
  PacingQuadrant,
  PacingQuestionTelemetry,
} from "@/lib/analytics/pacing";
import type { ScoreTruthSummary } from "@/lib/analytics/deepAnalyticsEngine";

interface SpeedMistakeCoachCardProps {
  pacingReport: CognitivePacingReport | null;
  scoreTruth?: ScoreTruthSummary;
  scopeLabel?: string;
  attemptId?: string;
}

/**
 * Unified Plain-English Speed & Mistake Coach (2x2 Pacing Quadrant).
 * Shared across /results ("This Paper's Pacing") and /analytics ("Overall Pacing Habit").
 */
export default function SpeedMistakeCoachCard({
  pacingReport,
  scoreTruth,
  scopeLabel = "Overall Pacing Habit",
  attemptId,
}: SpeedMistakeCoachCardProps) {
  const [selectedBucket, setSelectedBucket] = useState<PacingQuadrant | null>(null);

  const toggleBucket = (q: PacingQuadrant) => {
    setSelectedBucket((prev) => (prev === q ? null : q));
  };

  const qData = pacingReport?.quadrants;
  const impact = pacingReport?.netScoreImpact;
  const behavior = pacingReport?.behaviorStats;

  const activeQuestions: PacingQuestionTelemetry[] = !qData || !selectedBucket
    ? []
    : selectedBucket === "PACESETTER"
    ? qData.pacesetter.questions
    : selectedBucket === "STEADY_SOLVER"
    ? qData.steadySolver.questions
    : selectedBucket === "BLIND_GUESS"
    ? qData.blindGuess.questions
    : selectedBucket === "TIME_SINK"
    ? qData.timeSink.questions
    : [];

  const buckets = [
    {
      id: "PACESETTER" as PacingQuadrant,
      title: "Fast & Right",
      count: qData?.pacesetter.count ?? 0,
      sub: "Solved within target time",
      tint:
        "bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-500/25 text-emerald-950 dark:text-emerald-100",
      activeRing: "ring-2 ring-emerald-500/40",
      numColor: "text-emerald-700 dark:text-emerald-300",
    },
    {
      id: "STEADY_SOLVER" as PacingQuadrant,
      title: "Slow & Right",
      count: qData?.steadySolver.count ?? 0,
      sub: "Correct but overtime",
      tint:
        "bg-sky-50/90 dark:bg-sky-500/15 border-sky-200/80 dark:border-sky-500/25 text-sky-950 dark:text-sky-100",
      activeRing: "ring-2 ring-sky-500/40",
      numColor: "text-sky-700 dark:text-sky-300",
    },
    {
      id: "BLIND_GUESS" as PacingQuadrant,
      title: "Rushed Guesses",
      count: qData?.blindGuess.count ?? 0,
      sub: `${
        impact && impact.negativeMarksFromRushedGuesses > 0
          ? `-${impact.negativeMarksFromRushedGuesses}m lost`
          : "Answered ≤ 10s wrong"
      }`,
      tint:
        "bg-rose-50/90 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-500/25 text-rose-950 dark:text-rose-100",
      activeRing: "ring-2 ring-rose-500/40",
      numColor: "text-rose-700 dark:text-rose-300",
    },
    {
      id: "TIME_SINK" as PacingQuadrant,
      title: "Time Traps",
      count: qData?.timeSink.count ?? 0,
      sub: `${
        impact && impact.marksLostToTimeSinks > 0
          ? `-${impact.marksLostToTimeSinks}m lost`
          : "Slow & got wrong"
      }`,
      tint:
        "bg-amber-50/90 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-500/25 text-amber-950 dark:text-amber-100",
      activeRing: "ring-2 ring-amber-500/40",
      numColor: "text-amber-700 dark:text-amber-300",
    },
  ];

  const wrongCount =
    scoreTruth?.totalWrong ??
    ((qData?.blindGuess.count ?? 0) +
      (qData?.timeSink.count ?? 0) +
      (qData?.normalIncorrect.count ?? 0));

  const reattemptHref = attemptId
    ? `/exam?mode=reattempt&attemptId=${encodeURIComponent(attemptId)}&filter=incorrect`
    : wrongCount > 0
    ? "/revision?tab=mistakes"
    : "/library";

  return (
    <AppleCard className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-emerald-600 dark:text-emerald-400 block mb-0.5">
            {scopeLabel}
          </span>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            Speed &amp; Mistake Coach
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Plain-English breakdown of your pacing &amp; lost marks. Tap any card to inspect questions.
          </p>
        </div>

        {pacingReport && (
          <div className="px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-right shrink-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">
              Pacing Score
            </span>
            <span className="text-base font-black font-mono text-zinc-900 dark:text-white">
              {pacingReport.pacingScore}/100
            </span>
          </div>
        )}
      </div>

      {/* 2x2 Plain-Language Buckets */}
      <div className="grid grid-cols-2 gap-3">
        {buckets.map((b) => {
          const isOpen = selectedBucket === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => toggleBucket(b.id)}
              aria-expanded={isOpen}
              className={`p-4 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 min-h-[104px] ${
                b.tint
              } ${isOpen ? b.activeRing : "hover:brightness-97 dark:hover:brightness-110"}`}
            >
              <span className="text-xs font-semibold opacity-90">{b.title}</span>
              <span className={`text-2xl sm:text-3xl font-black font-mono leading-tight ${b.numColor}`}>
                {b.count}
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium opacity-75 inline-flex items-center gap-1">
                <span>{b.sub}</span>
                {isOpen ? (
                  <ChevronUp className="w-3 h-3 shrink-0" />
                ) : (
                  <ChevronDown className="w-3 h-3 shrink-0" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional Plain-English Option Switching Note */}
      {behavior && behavior.totalSwappedQuestions > 0 && (
        <p className="text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] rounded-xl px-3.5 py-2.5">
          <strong className="text-zinc-900 dark:text-white">Answer Switching:</strong>{" "}
          You changed your choice on {behavior.totalSwappedQuestions} question
          {behavior.totalSwappedQuestions > 1 ? "s" : ""} ({behavior.swappedCorrect} right,{" "}
          {behavior.swappedWrong} wrong).
        </p>
      )}

      {/* Expandable Question Inspection List */}
      {selectedBucket && (
        <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/[0.08] space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-900 dark:text-white">
            <span>
              {buckets.find((x) => x.id === selectedBucket)?.title} ({activeQuestions.length})
            </span>
            <button
              type="button"
              onClick={() => setSelectedBucket(null)}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white text-[11px] font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>

          {activeQuestions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2 text-center">
              No questions in this bucket for the active scope.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {activeQuestions.map((q, idx) => (
                <div
                  key={`${q.questionId}-${idx}`}
                  className="p-3 rounded-xl bg-white dark:bg-[#181924] border border-zinc-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-400 mb-0.5 flex-wrap">
                      <span className="font-bold">Q#{idx + 1}</span>
                      {q.subjectName && <span>• {q.subjectName}</span>}
                      {q.chapterName && <span className="truncate">• {q.chapterName}</span>}
                    </div>
                    <p className="text-zinc-800 dark:text-zinc-200 truncate font-medium">
                      {q.questionText || `Question ${q.questionId}`}
                    </p>
                  </div>

                  <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                    Spent <strong className="text-zinc-900 dark:text-white">{q.timeSpent}s</strong> /{" "}
                    {q.idealTime}s
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Primary Action CTA */}
      <Link href={reattemptHref} className="block pt-1">
        <AppleButton
          variant="emerald"
          size="lg"
          iconRight={<ArrowRight className="w-4 h-4" />}
          className="w-full min-h-[48px] rounded-full"
        >
          {wrongCount > 0
            ? `Re-attempt ${wrongCount} Wrong Question${wrongCount === 1 ? "" : "s"}`
            : "Start Practice Sprint"}
        </AppleButton>
      </Link>
    </AppleCard>
  );
}
