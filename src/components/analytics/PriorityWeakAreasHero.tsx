"use client";

import React from "react";
import Link from "next/link";
import { AppleCard, AppleBadge } from "@/components/ui";
import { 
  Zap, 
  Target, 
  Flame, 
  TrendingUp,
  ChevronRight,
  AlertCircle
} from "lucide-react";
import type { ChapterRoiItem } from "@/lib/analytics/deepAnalyticsEngine";

interface PriorityWeakAreasHeroProps {
  chapterRoi: ChapterRoiItem[];
  targetExam: string;
}

export default function PriorityWeakAreasHero({
  chapterRoi,
  targetExam,
}: PriorityWeakAreasHeroProps) {
  if (!chapterRoi || chapterRoi.length === 0) return null;

  // 1. Find attempted chapters with poor accuracy (< 70%), sorted by lowest accuracy
  const weakChapters = chapterRoi
    .filter((c) => c.attempted > 0 && c.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);

  // 2. If no weak chapters yet, fallback to top high-yield unattempted chapters
  const fallbackHighYield =
    weakChapters.length === 0
      ? chapterRoi
          .filter((c) => c.attempted === 0 && c.bankQuestions > 0)
          .sort((a, b) => b.bankQuestions - a.bankQuestions)
          .slice(0, 3)
      : [];

  const displayList = weakChapters.length > 0 ? weakChapters : fallbackHighYield;
  const isWeakMode = weakChapters.length > 0;

  if (displayList.length === 0) return null;

  return (
    <AppleCard className="space-y-4 font-sans">
      {/* ── Header Row ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-white/[0.08] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            {isWeakMode ? <Flame className="w-4 h-4 fill-amber-500" /> : <Target className="w-4 h-4 text-amber-500" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
                {isWeakMode ? "Priority Weak Areas" : "High-Yield Starter Chapters"}
              </h2>
              <AppleBadge variant={isWeakMode ? "amber" : "neutral"} size="sm">
                {isWeakMode ? "SCORE LEAKS" : "HIGH WEIGHTAGE"}
              </AppleBadge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {isWeakMode
                ? "Focused 1-tap practice drills targeted at your highest negative-marking chapters"
                : "Highest-weightage syllabus topics to build your baseline score fast"}
            </p>
          </div>
        </div>
      </div>

      {/* ── 3 Actionable Cards Grid (MARKS App Style) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {displayList.map((ch, idx) => {
          const rankLabel = `#${idx + 1} ${isWeakMode ? "Score Leak" : "High Yield"}`;
          const isCriticallyWeak = isWeakMode && ch.accuracy < 50;

          return (
            <div
              key={ch.chapterId}
              className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 shadow-2xs ${
                isCriticallyWeak
                  ? "bg-rose-500/[0.03] dark:bg-rose-500/10 border-rose-500/20 text-rose-950 dark:text-rose-100"
                  : "bg-zinc-50/70 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.06] text-zinc-900 dark:text-white"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: `${ch.subjectColor}15`,
                      color: ch.subjectColor,
                    }}
                  >
                    {ch.subjectName}
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-zinc-400">
                    {rankLabel}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-1">
                  {ch.chapterName}
                </h3>

                <div className="flex items-center gap-2 text-xs font-mono">
                  {isWeakMode ? (
                    <>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        {ch.accuracy}% Acc.
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">•</span>
                      <span className="text-zinc-500">
                        {ch.wrong} Wrong ({ch.attempted} Qs)
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {ch.bankQuestions} Available PYQs
                      </span>
                      {ch.examWeightagePct > 0 && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span className="text-zinc-500">{ch.examWeightagePct}% Weight</span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* High-Contrast Immediate Drill + Revision Hub Link */}
              <div className="space-y-1.5">
                <Link
                  href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                    ch.chapterId
                  )}&exam=${encodeURIComponent(targetExam)}&count=15`}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95 bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>{isWeakMode ? "Fix Weak Area (15 Qs)" : "Practice Topic (15 Qs)"}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
                {isWeakMode && ch.wrong > 0 && (
                  <Link
                    href={`/revision?tab=mistakes&chapter=${encodeURIComponent(ch.chapterName)}`}
                    className="block text-center text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    Review {ch.wrong} Mistake{ch.wrong > 1 ? "s" : ""} in Revision Hub →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AppleCard>
  );
}
