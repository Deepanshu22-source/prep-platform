"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Layers, Search, Sparkles } from "lucide-react";
import { AppleBadge, AppleCard } from "@/components/ui";
import type {
  ChapterRoiStatus,
  DeepScopeBundle,
} from "@/lib/analytics/deepAnalyticsEngine";

interface AnalyticsChaptersTabProps {
  bundle: DeepScopeBundle;
  targetExam: string;
}

const STATUS_BADGE_MAP: Record<
  ChapterRoiStatus,
  { label: string; variant: "rose" | "amber" | "emerald" | "sky" | "neutral" }
> = {
  FIX_FIRST: { label: "Fix First", variant: "rose" },
  SPEED_TRAP: { label: "Speed Trap", variant: "amber" },
  MASTERED: { label: "Mastered", variant: "emerald" },
  BUILDING: { label: "Improving", variant: "sky" },
  UNTOUCHED: { label: "Untouched", variant: "neutral" },
};

/**
 * Chapters & ROI Tab: Difficulty Ladder (Easy / Moderate / Tough) +
 * Official Exam Weightage vs Personal Accuracy Chapter Explorer.
 */
export default function AnalyticsChaptersTab({
  bundle,
  targetExam,
}: AnalyticsChaptersTabProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<"ALL" | ChapterRoiStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllRows, setShowAllRows] = useState(false);

  const { difficultyLadder, chapterRoi, marksComparative } = bundle;

  // Smart Difficulty Ladder Diagnosis
  const easyTier = difficultyLadder.find((d) => d.level === "EASY");
  const hardTier = difficultyLadder.find((d) => d.level === "HARD");
  let ladderTip =
    "Aim for 90%+ accuracy on Easy questions first—they represent guaranteed cutoff marks.";
  if (easyTier && easyTier.attempted >= 5 && easyTier.accuracy < 80) {
    ladderTip = `Easy tier accuracy is ${easyTier.accuracy}%. Eliminating silly mistakes on Easy Qs yields faster marks than grinding Tough problems.`;
  } else if (hardTier && hardTier.attempted >= 3 && hardTier.netMarks < 0) {
    ladderTip = `Tough tier is currently net negative (${hardTier.netMarks} marks). Skip stubborn Hard questions past 60s during live tests.`;
  } else if (easyTier && easyTier.attempted >= 5 && easyTier.accuracy >= 85) {
    ladderTip = `Strong Easy foundation (${easyTier.accuracy}% accuracy). Focus next on Moderate tier speed to break into top percentiles.`;
  }

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapterRoi.filter((ch) => {
      if (selectedSubjectId !== "ALL" && ch.subjectId !== selectedSubjectId) return false;
      if (selectedStatus !== "ALL" && ch.status !== selectedStatus) return false;
      if (q && !ch.chapterName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [chapterRoi, selectedSubjectId, selectedStatus, searchQuery]);

  const visibleChapters = showAllRows ? filteredChapters : filteredChapters.slice(0, 15);

  const statusCounts = useMemo(() => {
    const counts = { FIX_FIRST: 0, SPEED_TRAP: 0, MASTERED: 0, UNTOUCHED: 0 };
    for (const ch of chapterRoi) {
      if (ch.status === "FIX_FIRST") counts.FIX_FIRST++;
      else if (ch.status === "SPEED_TRAP") counts.SPEED_TRAP++;
      else if (ch.status === "MASTERED") counts.MASTERED++;
      else if (ch.status === "UNTOUCHED") counts.UNTOUCHED++;
    }
    return counts;
  }, [chapterRoi]);

  return (
    <div className="space-y-5">
      {/* ── 1. DIFFICULTY LADDER (EASY / MODERATE / TOUGH) ─────────────── */}
      <AppleCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
              Difficulty Ladder
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Accuracy, pacing, and net score contribution across difficulty tiers
            </p>
          </div>
          <AppleBadge variant="neutral">Question Tiers</AppleBadge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {difficultyLadder.map((tier) => {
            const accColor =
              tier.attempted === 0
                ? "text-zinc-400"
                : tier.accuracy >= 75
                ? "text-emerald-600 dark:text-emerald-400"
                : tier.accuracy >= 55
                ? "text-amber-600 dark:text-amber-400"
                : "text-rose-600 dark:text-rose-400";

            return (
              <div
                key={tier.level}
                className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-900 dark:text-white uppercase tracking-wider">
                    {tier.label}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {tier.attempted} Qs
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className={`text-2xl font-black font-mono ${accColor}`}>
                    {tier.accuracy}%
                  </span>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    {tier.avgTime}s / Q
                  </span>
                </div>

                <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono">
                  <span className="text-zinc-400">
                    {tier.correct}✓ • {tier.wrong}✗
                  </span>
                  <span
                    className={`font-bold ${
                      tier.netMarks >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {tier.netMarks >= 0 ? `+${tier.netMarks}` : tier.netMarks} marks
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/60 dark:border-white/[0.06] flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-300">
          <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{ladderTip}</span>
        </div>
      </AppleCard>

      {/* ── 2. HIGH-YIELD CHAPTER ROI MATRIX ───────────────────────────── */}
      <AppleCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-500" />
              <span>Chapter ROI &amp; Weightage Matrix</span>
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Priority-sorted by real {targetExam} PYQ exam weightage vs your performance
            </p>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chapter..."
              className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {/* Filter Bars */}
        <div className="space-y-2.5 mb-4">
          {/* Subject Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedSubjectId("ALL")}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
                selectedSubjectId === "ALL"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent font-bold"
                  : "bg-zinc-50 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
              }`}
            >
              All Subjects
            </button>
            {marksComparative.subjects.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSubjectId(sub.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 border ${
                  selectedSubjectId === sub.id
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent font-bold"
                    : "bg-zinc-50 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: sub.color }}
                />
                <span>{sub.name}</span>
              </button>
            ))}
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: "ALL", label: `All (${chapterRoi.length})` },
                { id: "FIX_FIRST", label: `Fix First (${statusCounts.FIX_FIRST})` },
                { id: "SPEED_TRAP", label: `Speed Traps (${statusCounts.SPEED_TRAP})` },
                { id: "MASTERED", label: `Mastered (${statusCounts.MASTERED})` },
                { id: "UNTOUCHED", label: `Untouched (${statusCounts.UNTOUCHED})` },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStatus(st.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer shrink-0 border ${
                  selectedStatus === st.id
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-bold"
                    : "bg-transparent text-zinc-500 dark:text-zinc-400 border-zinc-200/70 dark:border-white/[0.06] hover:bg-zinc-100/60 dark:hover:bg-white/[0.04]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chapter List */}
        {visibleChapters.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No chapters match your current filters.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
            {visibleChapters.map((ch) => {
              const badgeMeta = STATUS_BADGE_MAP[ch.status];
              return (
                <div
                  key={ch.chapterId}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: ch.subjectColor }}
                      />
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        {ch.subjectName}
                      </span>
                      <AppleBadge variant={badgeMeta.variant}>{badgeMeta.label}</AppleBadge>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {ch.examWeightagePct}% weight ({ch.bankQuestions} PYQs)
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                      {ch.chapterName}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    {ch.attempted > 0 ? (
                      <div className="flex items-center gap-3 font-mono text-xs">
                        <div className="text-right">
                          <span className="font-bold text-zinc-900 dark:text-white block">
                            {ch.accuracy}% acc
                          </span>
                          <span className="text-[10px] text-zinc-400 block">
                            {ch.attempted} solved
                          </span>
                        </div>
                        <div className="text-right border-l border-zinc-200 dark:border-white/[0.08] pl-3">
                          <span className="font-bold text-zinc-900 dark:text-white block">
                            {ch.avgTimeSpent}s
                          </span>
                          <span className="text-[10px] text-zinc-400 block">
                            ideal {ch.idealTime}s
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] font-mono text-zinc-400">
                        Not attempted yet
                      </span>
                    )}

                    <Link
                      href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                        ch.chapterId
                      )}&exam=${encodeURIComponent(targetExam)}`}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <span>Drill</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredChapters.length > 15 && (
          <div className="pt-4 mt-2 border-t border-zinc-100 dark:border-white/[0.06] text-center">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200/70 dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              {showAllRows
                ? "Show Top 15 Priority Chapters"
                : `Show All ${filteredChapters.length} Chapters`}
            </button>
          </div>
        )}
      </AppleCard>
    </div>
  );
}
