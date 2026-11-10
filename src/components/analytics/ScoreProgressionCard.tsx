"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppleCard, AppleSegmentedControl } from "@/components/ui";
import type {
  AttemptHistoryItem,
  DeepScopeBundle,
} from "@/lib/analytics/deepAnalyticsEngine";

interface ScoreProgressionCardProps {
  bundle: DeepScopeBundle;
  selectedYear: string;
}

/**
 * Score Progression Card:
 * Toggles cleanly between Last Tests (smooth area trend curve + clickable review rows)
 * and Weekly Volume/Accuracy bars.
 */
export default function ScoreProgressionCard({
  bundle,
  selectedYear,
}: ScoreProgressionCardProps) {
  const [viewMode, setViewMode] = useState<"TESTS" | "WEEKLY">("TESTS");
  const [difficulty, setDifficulty] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");
  const [showAllAttempts, setShowAllAttempts] = useState(false);

  const { recentAttempts, marksComparative } = bundle;

  // Chronological order for left-to-right trend plotting
  const chronoAttempts: AttemptHistoryItem[] = [...recentAttempts].reverse().slice(-6);
  const visibleAttempts = showAllAttempts ? recentAttempts : recentAttempts.slice(0, 3);

  const activeYearData =
    marksComparative.progressByYear?.[selectedYear] ||
    marksComparative.progressByYear?.["All Years"] || {
      detailedAnalysis: marksComparative.detailedAnalysis,
    };

  const weeklyPeriods =
    (activeYearData.detailedAnalysis || marksComparative.detailedAnalysis).weekly[difficulty] || [];
  const maxAttempted = Math.max(...weeklyPeriods.map((p) => p.attempted), 10);

  // Build smooth SVG points (0..300 x 0..84)
  const chartW = 300;
  const chartH = 84;
  const padX = 16;
  const padY = 12;

  const plotPoints = chronoAttempts.map((att, idx) => {
    const x =
      chronoAttempts.length === 1
        ? chartW / 2
        : padX + (idx / (chronoAttempts.length - 1)) * (chartW - padX * 2);
    const val = Math.min(100, Math.max(0, att.accuracy));
    const y = chartH - padY - (val / 100) * (chartH - padY * 2);
    return { x, y, label: `${att.netScore >= 0 ? `+${att.netScore}` : att.netScore}`, acc: att.accuracy };
  });

  const linePath =
    plotPoints.length > 1
      ? plotPoints
          .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(" ")
      : "";

  const areaPath =
    plotPoints.length > 1
      ? `${linePath} L ${plotPoints[plotPoints.length - 1].x.toFixed(1)} ${chartH} L ${plotPoints[0].x.toFixed(1)} ${chartH} Z`
      : "";

  return (
    <AppleCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
          Score Progression
        </h2>

        <AppleSegmentedControl
          size="sm"
          activeId={viewMode}
          onChange={(id) => setViewMode(id as "TESTS" | "WEEKLY")}
          options={[
            { id: "TESTS", label: "Last Tests" },
            { id: "WEEKLY", label: "Weekly" },
          ]}
        />
      </div>

      {viewMode === "TESTS" ? (
        <div className="space-y-4">
          {/* Trend Chart Canvas */}
          {chronoAttempts.length === 0 ? (
            <div className="py-6 text-center rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-dashed border-zinc-200 dark:border-white/[0.08]">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Complete a test or chapter sprint to plot your score trend.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="w-full h-24 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] p-2 overflow-hidden relative">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  preserveAspectRatio="none"
                  className="w-full h-full overflow-visible"
                >
                  <defs>
                    <linearGradient id="scoreProgGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                    <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {plotPoints.length === 1 ? (
                    <>
                      <line
                        x1={padX}
                        y1={plotPoints[0].y}
                        x2={chartW - padX}
                        y2={plotPoints[0].y}
                        stroke="url(#scoreProgGrad)"
                        strokeWidth="2.5"
                        strokeDasharray="4 4"
                        opacity="0.7"
                      />
                      <circle
                        cx={plotPoints[0].x}
                        cy={plotPoints[0].y}
                        r="5"
                        fill="#10B981"
                      />
                    </>
                  ) : (
                    <>
                      <path d={areaPath} fill="url(#scoreAreaGrad)" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="url(#scoreProgGrad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {plotPoints.map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r="3.5"
                          fill="#ffffff"
                          stroke="#10B981"
                          strokeWidth="2"
                        />
                      ))}
                    </>
                  )}
                </svg>
              </div>

              {/* Arrow Score Progression Strip */}
              <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200">
                {chronoAttempts.map((att, idx) => (
                  <React.Fragment key={att.id}>
                    <span className={idx === chronoAttempts.length - 1 ? "text-emerald-600 dark:text-emerald-400" : ""}>
                      {att.netScore >= 0 ? `+${att.netScore}` : att.netScore} ({att.accuracy}%)
                    </span>
                    {idx < chronoAttempts.length - 1 && (
                      <span className="text-zinc-400 font-sans">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Clickable Recent Attempts Rows */}
          {visibleAttempts.length > 0 && (
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.06] border-t border-zinc-100 dark:border-white/[0.06]">
              {visibleAttempts.map((att) => (
                <Link
                  key={att.id}
                  href={`/results?attemptId=${encodeURIComponent(att.id)}`}
                  className="py-3 min-h-[44px] flex items-center justify-between gap-2 text-xs hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-zinc-900 dark:text-white truncate">
                      {att.title}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {att.netScore >= 0 ? `+${att.netScore}` : att.netScore} / {att.maxPossibleMarks} • {att.accuracy}% Acc • {att.dateLabel}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <span>Review</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </Link>
              ))}
            </div>
          )}

          {recentAttempts.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllAttempts((prev) => !prev)}
              className="w-full min-h-[40px] rounded-xl bg-zinc-100 dark:bg-white/[0.04] hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
            >
              {showAllAttempts ? "Show Latest 3 Tests" : `View All ${recentAttempts.length} Recent Tests`}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Difficulty Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "ALL", label: "All Qs" },
                { id: "EASY", label: "Easy" },
                { id: "MEDIUM", label: "Moderate" },
                { id: "HARD", label: "Tough" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setDifficulty(chip.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
                  difficulty === chip.id
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-bold"
                    : "bg-zinc-50 dark:bg-white/[0.02] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06]">
            <div className="h-32 relative flex items-end justify-between gap-4 px-2 pt-3 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
              <div className="absolute inset-x-0 top-3 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
              <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

              {weeklyPeriods.map((p, idx) => {
                const heightPct = maxAttempted > 0 ? Math.max(8, (p.attempted / maxAttempted) * 100) : 8;
                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center h-full justify-end group relative"
                  >
                    <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mb-1">
                      {p.attempted > 0 ? `${p.attempted}` : ""}
                    </span>
                    <div
                      className={`w-6 rounded-t-md transition-all duration-300 ${
                        p.isCurrent
                          ? "bg-emerald-500 dark:bg-emerald-400"
                          : "bg-emerald-400/65 dark:bg-emerald-700/60"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between gap-1 mt-2">
              {weeklyPeriods.map((p, idx) => (
                <span
                  key={idx}
                  className={`flex-1 text-center text-[10px] font-mono ${
                    p.isCurrent
                      ? "text-zinc-900 dark:text-white font-bold"
                      : "text-zinc-400 dark:text-zinc-500"
                  }`}
                >
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppleCard>
  );
}
