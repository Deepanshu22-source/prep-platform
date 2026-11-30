"use client";

import React from "react";
import Link from "next/link";
import { AppleCard, AppleBadge } from "@/components/ui";
import { 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ChevronRight, 
  Layers, 
  Atom, 
  FlaskConical, 
  Calculator, 
  Brain, 
  BookA, 
  Globe, 
  Dna, 
  Leaf, 
  ShieldCheck 
} from "lucide-react";
import type { 
  SectionalPerformanceItem, 
  ScoreTruthSummary 
} from "@/lib/analytics/deepAnalyticsEngine";

interface SectionalMatrixCardProps {
  sectionalMatrix: SectionalPerformanceItem[];
  scoreTruth: ScoreTruthSummary;
  targetExam: string;
}

function getSubjectIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("chem")) return FlaskConical;
  if (lower.includes("phys")) return Atom;
  if (lower.includes("math") || lower.includes("quant")) return Calculator;
  if (lower.includes("reason") || lower.includes("intel")) return Brain;
  if (lower.includes("eng") || lower.includes("comprehension")) return BookA;
  if (lower.includes("aware") || lower.includes("general") || lower.includes("gk")) return Globe;
  if (lower.includes("botan")) return Leaf;
  if (lower.includes("zool")) return Dna;
  return Layers;
}

export default function SectionalMatrixCard({
  sectionalMatrix,
  scoreTruth,
  targetExam,
}: SectionalMatrixCardProps) {
  if (!sectionalMatrix || sectionalMatrix.length === 0) return null;

  const totalAttempted = sectionalMatrix.reduce((acc, s) => acc + s.attempted, 0);
  const clearedSectionsCount = sectionalMatrix.filter((s) => s.cutoffCleared).length;
  const isOverallCleared = scoreTruth.netScore >= scoreTruth.cutoffMarks;

  return (
    <AppleCard className="space-y-4 font-sans">
      {/* ── 1. Header Row ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-white/[0.08] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
              Sectional Performance Matrix
            </h2>
            <AppleBadge variant="neutral" size="sm">
              Official Pattern
            </AppleBadge>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Testbook-standard sectional cutoffs, accuracy, and negative marking penalty
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {totalAttempted > 0 ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                clearedSectionsCount === sectionalMatrix.length
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                  : clearedSectionsCount > 0
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {clearedSectionsCount} of {sectionalMatrix.length} Cutoffs Cleared
              </span>
            </span>
          ) : (
            <span className="text-xs text-zinc-400 font-mono">Unattempted</span>
          )}
        </div>
      </div>

      {/* ── 2. Desktop Table & Mobile Cards ── */}
      <div className="space-y-2.5">
        {sectionalMatrix.map((section) => {
          const Icon = getSubjectIcon(section.subjectName);
          const hasAttempts = section.attempted > 0;
          const displayNet = section.netScore > 0 ? `+${section.netScore}` : `${section.netScore}`;

          // Status Badge Variant
          const accVariant =
            !hasAttempts
              ? ("neutral" as const)
              : section.accuracy >= 75
              ? ("emerald" as const)
              : section.accuracy >= 55
              ? ("amber" as const)
              : ("rose" as const);

          return (
            <div
              key={section.subjectId}
              className="p-3.5 rounded-2xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] transition-all hover:border-zinc-300 dark:hover:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
            >
              {/* Subject Info */}
              <div className="flex items-center gap-3 min-w-0 md:w-56 shrink-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
                  style={{
                    backgroundColor: `${section.subjectColor}15`,
                    color: section.subjectColor,
                    borderColor: `${section.subjectColor}30`,
                    borderWidth: 1,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white block truncate">
                    {section.subjectName}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 block mt-0.5">
                    {section.bankQuestions > 0
                      ? `${section.bankQuestions} Available PYQs`
                      : "Syllabus Core"}
                  </span>
                </div>
              </div>

              {/* Score & Negative Penalty */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 flex-1 items-center text-center sm:text-left">
                {/* Metric A: Score */}
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-medium">
                    Score
                  </span>
                  <span className="text-sm sm:text-base font-extrabold font-mono text-zinc-900 dark:text-white mt-0.5 block">
                    {hasAttempts ? displayNet : "—"}
                    {section.maxPossibleMarks > 0 && (
                      <span className="text-[10px] text-zinc-400 font-normal">
                        {" "}
                        / {section.maxPossibleMarks}
                      </span>
                    )}
                  </span>
                  {section.negativeMarksLost > 0 && (
                    <span className="text-[10px] font-mono text-rose-500 dark:text-rose-400 block">
                      -{section.negativeMarksLost}m penalty
                    </span>
                  )}
                </div>

                {/* Metric B: Attempt Rate */}
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-medium">
                    Attempted
                  </span>
                  <span className="text-xs sm:text-sm font-bold font-mono text-zinc-800 dark:text-zinc-200 mt-0.5 block">
                    {section.attempted} Qs
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 block">
                    {section.correct} Right • {section.wrong} Wrong
                  </span>
                </div>

                {/* Metric C: Accuracy */}
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-medium">
                    Accuracy
                  </span>
                  <div className="mt-1">
                    <AppleBadge variant={accVariant} size="sm">
                      {hasAttempts ? `${section.accuracy}%` : "No Data"}
                    </AppleBadge>
                  </div>
                </div>

                {/* Metric D: Cutoff Status (Hidden on very small screens, visible on sm+) */}
                <div className="hidden sm:block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-medium">
                    Cutoff Benchmark
                  </span>
                  <div className="mt-1">
                    {hasAttempts ? (
                      section.cutoffCleared ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Cleared ({section.cutoffScore}m)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 font-mono">
                          <AlertTriangle className="w-3 h-3 text-rose-500" />
                          <span>Needs Focus ({section.cutoffScore}m)</span>
                        </span>
                      )
                    ) : (
                      <span className="text-[11px] text-zinc-400 font-mono">
                        Target: {section.cutoffScore}m
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 1-Click Action Button */}
              <div className="shrink-0 flex items-center justify-end">
                <Link
                  href={
                    section.firstChapterId
                      ? `/exam?type=chapter&chapterId=${encodeURIComponent(
                          section.firstChapterId
                        )}&exam=${encodeURIComponent(targetExam)}`
                      : `/library`
                  }
                  className="w-full sm:w-auto px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                >
                  <span>Practice Section</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 3. Bottom Summary Row (Testbook Cumulative Audit) ── */}
      <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 font-mono text-[11px] sm:text-xs">
          <span>Total Net: <strong className="text-zinc-900 dark:text-white font-bold">{scoreTruth.netScore > 0 ? `+${scoreTruth.netScore}` : scoreTruth.netScore}</strong></span>
          <span>•</span>
          <span>Gross: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">+{scoreTruth.grossEarnedMarks}</strong></span>
          <span>•</span>
          <span>Penalty: <strong className="text-rose-600 dark:text-rose-400 font-bold">-{scoreTruth.negativeMarksLost}</strong></span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] sm:text-xs text-zinc-500">
          <span>Overall Cutoff: <strong className="text-zinc-900 dark:text-white font-bold">{scoreTruth.cutoffMarks} Marks</strong></span>
          <span className={`font-bold px-2 py-0.5 rounded-md ${
            isOverallCleared 
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20"
          }`}>
            {isOverallCleared ? "QUALIFIED ✓" : "BORDERLINE ⚠️"}
          </span>
        </div>
      </div>
    </AppleCard>
  );
}
