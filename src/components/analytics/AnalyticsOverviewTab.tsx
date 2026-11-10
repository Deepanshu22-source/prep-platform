"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Flame,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import { AppleBadge, AppleButton, AppleCard } from "@/components/ui";
import type {
  ChapterRoiItem,
  DeepScopeBundle,
} from "@/lib/analytics/deepAnalyticsEngine";

interface AnalyticsOverviewTabProps {
  bundle: DeepScopeBundle;
  targetExam: string;
  selectedYear: string;
  onSelectYear: (year: string) => void;
  onOpenChaptersTab: () => void;
}

/**
 * Overview Tab: Projected Score vs Cutoff, Negative-Mark Leakage Truth,
 * Top 3 High-ROI Priority Chapters, and Syllabus Mastery Rings.
 */
export default function AnalyticsOverviewTab({
  bundle,
  targetExam,
  selectedYear,
  onSelectYear,
  onOpenChaptersTab,
}: AnalyticsOverviewTabProps) {
  const [yearOpen, setYearOpen] = useState(false);
  const yearRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!yearOpen) return;
    function onOutside(e: MouseEvent) {
      if (yearRef.current && !yearRef.current.contains(e.target as Node)) {
        setYearOpen(false);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [yearOpen]);

  const { scoreTruth, chapterRoi, pacingReport, marksComparative } = bundle;
  const years =
    marksComparative.availableYears.length > 0
      ? marksComparative.availableYears
      : ["All Years"];

  const activeYearData =
    marksComparative.progressByYear?.[selectedYear] ||
    marksComparative.progressByYear?.["All Years"] || {
      overall: marksComparative.overall,
      subjects: marksComparative.subjects,
      detailedAnalysis: marksComparative.detailedAnalysis,
    };

  const activeOverall = activeYearData.overall;
  const activeSubjects = activeYearData.subjects;

  const isCalibrating = scoreTruth.totalAttempted < 10;
  const displayedScore = isCalibrating
    ? Math.round(scoreTruth.cutoffMarks * 0.9)
    : scoreTruth.projectedScore;
  const scoreDelta = displayedScore - scoreTruth.cutoffMarks;
  const pacingScore = pacingReport?.pacingScore ?? 70;

  // Dial SVG Geometry
  const dialRadius = 40;
  const dialCirc = 2 * Math.PI * dialRadius;
  const dialPct = Math.min(
    100,
    Math.max(4, (displayedScore / Math.max(1, scoreTruth.maxMarks)) * 100)
  );
  const dialOffset = dialCirc - (dialCirc * dialPct) / 100;

  // Top 3 Actionable Priorities (prioritize FIX_FIRST / SPEED_TRAP, fallback to high-weightage starter chapters)
  const weakOrSlowChapters = chapterRoi.filter(
    (c) => c.status === "FIX_FIRST" || c.status === "SPEED_TRAP"
  );
  const priorityChapters: ChapterRoiItem[] = (
    weakOrSlowChapters.length > 0 ? weakOrSlowChapters : chapterRoi
  ).slice(0, 3);

  return (
    <div className="space-y-5">
      {/* ── 1. CUTOFF PROJECTION & NEGATIVE-MARK TRUTH ─────────────────── */}
      <AppleCard>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-5">
          <div className="flex items-center gap-2">
            <AppleBadge variant={isCalibrating ? "amber" : scoreDelta >= 0 ? "emerald" : "rose"} dot>
              {isCalibrating
                ? "Calibrating Cutoff Model"
                : scoreDelta >= 0
                ? "Cutoff Safe Zone"
                : "Below Safe Cutoff"}
            </AppleBadge>
            <span className="text-[11px] font-mono text-zinc-400 hidden sm:inline">
              Marking: +{scoreTruth.posMarksPerQ} / -{Number(scoreTruth.negMarksPerQ.toFixed(2))}
            </span>
          </div>

          <span className="text-[11px] font-mono text-zinc-400">
            {scoreTruth.attemptsCount} Test{scoreTruth.attemptsCount === 1 ? "" : "s"} •{" "}
            {scoreTruth.totalAttempted} Qs
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Score Arc Dial */}
          <div className="md:col-span-5 flex items-center gap-4 sm:gap-5 pb-5 md:pb-0 md:pr-6 border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06]">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={dialRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-zinc-100 dark:text-white/[0.06]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={dialRadius}
                  fill="none"
                  stroke={isCalibrating ? "#F59E0B" : scoreDelta >= 0 ? "#10B981" : "#F43F5E"}
                  strokeWidth="8"
                  strokeDasharray={dialCirc}
                  strokeDashoffset={dialOffset}
                  strokeLinecap="round"
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-zinc-900 dark:text-white font-mono leading-none">
                  {isCalibrating ? "--" : displayedScore}
                </span>
                <span className="text-[10px] font-mono text-zinc-400 mt-1">
                  / {scoreTruth.maxMarks}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-zinc-900 dark:text-white">
                  Projected Score
                </span>
                {!isCalibrating && (
                  <AppleBadge variant={scoreDelta >= 0 ? "emerald" : "rose"}>
                    {scoreDelta >= 0 ? `+${scoreDelta} Safe` : `${scoreDelta} Short`}
                  </AppleBadge>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {isCalibrating
                  ? `Solve ${Math.max(1, 10 - scoreTruth.totalAttempted)} more questions to unlock projection vs ${scoreTruth.cutoffMarks} cutoff.`
                  : `Target cutoff for ${targetExam} is ${scoreTruth.cutoffMarks} marks. Accuracy: ${scoreTruth.accuracy}%.`}
              </p>
              <div className="pt-1 flex items-center gap-3 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                <span>
                  Pacing:{" "}
                  <strong className="text-zinc-900 dark:text-white">{pacingScore}/100</strong>
                </span>
                <span>•</span>
                <span>
                  Acc:{" "}
                  <strong className="text-zinc-900 dark:text-white">{scoreTruth.accuracy}%</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Negative-Mark Leakage Truth Panel */}
          <div className="md:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900 dark:text-white uppercase tracking-wider">
                Score &amp; Penalty Breakdown
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                Net: {scoreTruth.netScore >= 0 ? `+${scoreTruth.netScore}` : scoreTruth.netScore} marks
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-500/20">
                <span className="text-[10px] font-mono uppercase text-emerald-700 dark:text-emerald-400 block font-semibold">
                  Earned
                </span>
                <span className="text-lg sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-300 mt-0.5 block">
                  +{scoreTruth.grossEarnedMarks}
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {scoreTruth.totalCorrect} right Qs
                </span>
              </div>

              <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-500/20">
                <span className="text-[10px] font-mono uppercase text-rose-700 dark:text-rose-400 block font-semibold">
                  Penalty Lost
                </span>
                <span className="text-lg sm:text-xl font-black font-mono text-rose-600 dark:text-rose-300 mt-0.5 block">
                  -{scoreTruth.negativeMarksLost}
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {scoreTruth.totalWrong} wrong Qs
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-500/20">
                <span className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400 block font-semibold">
                  Unlockable
                </span>
                <span className="text-lg sm:text-xl font-black font-mono text-amber-600 dark:text-amber-300 mt-0.5 block">
                  +{scoreTruth.unlockableMarks}
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  skip traps &amp; rush
                </span>
              </div>
            </div>

            {scoreTruth.totalWrong > 0 && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>
                    Re-attempting your {scoreTruth.totalWrong} wrong Qs recovers lost marks fastest.
                  </span>
                </p>
                <Link href="/error-log" className="shrink-0">
                  <AppleButton
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5 text-rose-500" />}
                    className="min-h-[36px]"
                  >
                    Mistake Vault
                  </AppleButton>
                </Link>
              </div>
            )}
          </div>
        </div>
      </AppleCard>

      {/* ── 2. TOP 3 HIGH-ROI "FIX FIRST" CHAPTERS ─────────────────────── */}
      <AppleCard>
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>
                {weakOrSlowChapters.length > 0
                  ? "Top Rank-Jump Chapters (Fix First)"
                  : "Highest-Weightage PYQ Chapters to Start"}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Ranked by official {targetExam} exam frequency × your accuracy &amp; time leakage
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenChaptersTab}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 min-h-[44px] px-1"
          >
            <span>All {chapterRoi.length}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {priorityChapters.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4 text-center">
            No chapters found for {targetExam}. Switch goal exam to calibrate chapter priorities.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {priorityChapters.map((ch) => (
              <div
                key={ch.chapterId}
                className="p-4 rounded-xl bg-zinc-50/70 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: ch.subjectColor }}
                      />
                      <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 truncate">
                        {ch.subjectName}
                      </span>
                    </div>
                    <AppleBadge
                      variant={
                        ch.status === "FIX_FIRST"
                          ? "rose"
                          : ch.status === "SPEED_TRAP"
                          ? "amber"
                          : "sky"
                      }
                    >
                      {ch.examWeightagePct}% weight
                    </AppleBadge>
                  </div>

                  <h4 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-2 leading-snug">
                    {ch.chapterName}
                  </h4>

                  <div className="mt-2.5 flex items-center gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    {ch.attempted > 0 ? (
                      <>
                        <span>
                          Acc:{" "}
                          <strong className="text-zinc-900 dark:text-white">{ch.accuracy}%</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Avg:{" "}
                          <strong className="text-zinc-900 dark:text-white">{ch.avgTimeSpent}s</strong>
                        </span>
                      </>
                    ) : (
                      <span>{ch.bankQuestions} Official PYQs Ready</span>
                    )}
                  </div>
                </div>

                <Link
                  href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                    ch.chapterId
                  )}&exam=${encodeURIComponent(targetExam)}`}
                  className="w-full min-h-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  <span>{ch.attempted > 0 ? "Drill & Fix Now" : "Start Chapter"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </AppleCard>

      {/* ── 3. SYLLABUS MASTERY WITH CONCENTRIC RINGS & YEAR FILTER ────── */}
      <AppleCard>
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-5">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
              Official PYQ Bank Coverage
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Unique official questions solved across {activeOverall.totalShifts} shifts
            </p>
          </div>

          <div className="relative" ref={yearRef}>
            <button
              type="button"
              onClick={() => setYearOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] py-1.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer bg-zinc-50/50 dark:bg-white/[0.02]"
            >
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>{selectedYear}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                  yearOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {yearOpen && (
              <div className="absolute right-0 mt-1 w-36 max-h-64 overflow-y-auto bg-white dark:bg-[#181924] rounded-xl border border-zinc-200 dark:border-white/10 shadow-2xl py-1 z-30">
                {years.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      onSelectYear(yr);
                      setYearOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                      selectedYear === yr
                        ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 font-bold"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <span>{yr}</span>
                    {selectedYear === yr && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Concentric Subject Activity Rings */}
          <div className="md:col-span-4 flex flex-col items-center justify-center pb-5 md:pb-0 md:pr-6 border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06]">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                {activeSubjects.slice(0, 4).map((subject, idx) => {
                  const r = 48 - idx * 10;
                  const circ = 2 * Math.PI * r;
                  const pct = Math.min(100, Math.max(0, subject.percentage));
                  const offset = circ - (circ * pct) / 100;
                  return (
                    <React.Fragment key={subject.id}>
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        className="text-zinc-100 dark:text-white/[0.05]"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="none"
                        stroke={subject.color}
                        strokeWidth="5"
                        strokeDasharray={circ}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        className="transition-all duration-700 ease-out"
                      />
                    </React.Fragment>
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <Target className="w-3.5 h-3.5 text-zinc-400 mb-0.5" />
                <span className="text-lg font-black text-zinc-900 dark:text-white font-mono leading-none">
                  {activeOverall.percentage}%
                </span>
                <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-wider mt-0.5">
                  Covered
                </span>
              </div>
            </div>

            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-2">
              {activeOverall.totalAttempted.toLocaleString()} /{" "}
              {activeOverall.totalBankQuestions.toLocaleString()} Unique Qs
            </span>
          </div>

          {/* Subject Breakdown Rows */}
          <div className="md:col-span-8 space-y-3.5">
            {activeSubjects.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No subjects calibrated for this exam phase yet.
              </p>
            ) : (
              activeSubjects.map((subject) => (
                <div key={subject.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                      />
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                        {subject.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                      <span className="text-zinc-400">
                        {subject.attempted} / {subject.total}
                      </span>
                      {subject.attempted > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-bold">
                          {subject.accuracy}% acc
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${Math.min(100, subject.percentage)}%`,
                        backgroundColor: subject.color,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </AppleCard>
    </div>
  );
}
