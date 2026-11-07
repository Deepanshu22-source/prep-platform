"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  BarChart2,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  TrendingUp,
  Zap,
  ArrowRight,
  ShieldAlert,
  AlertTriangle,
  RotateCcw,
  Target,
  Sparkles
} from "lucide-react";
import type { MarksComparativeAnalyticsResult } from "@/actions/analytics";
import type { CognitivePacingReport } from "@/lib/analytics/pacing";

interface Props {
  data: MarksComparativeAnalyticsResult;
  targetExam: string;
  pacingReport?: CognitivePacingReport | null;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0m 0s";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

export default function MarksDetailedAnalysis({ data, targetExam, pacingReport }: Props) {
  const [activeMetric, setActiveMetric] = useState<"ATTEMPTED" | "TIME" | "ACCURACY">("ATTEMPTED");
  const [timeframe, setTimeframe] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const [difficulty, setDifficulty] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("All Years");
  const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsYearDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Available years dynamically supplied by database for this exam
  const years = data.availableYears && data.availableYears.length > 0
    ? data.availableYears
    : ["All Years"];

  // Active progress and analysis dataset according to the selected year
  const activeYearData = data.progressByYear?.[selectedYear] || data.progressByYear?.["All Years"] || {
    overall: data.overall,
    subjects: data.subjects,
    detailedAnalysis: data.detailedAnalysis
  };

  const activeOverall = activeYearData.overall;
  const activeSubjects = activeYearData.subjects;
  const activeDetailedAnalysis = activeYearData.detailedAnalysis || data.detailedAnalysis;

  // Active dataset according to timeframe & difficulty
  const periods = timeframe === "WEEKLY"
    ? activeDetailedAnalysis.weekly[difficulty] || []
    : activeDetailedAnalysis.monthly[difficulty] || [];

  // Current highlights
  const highlight = timeframe === "WEEKLY"
    ? activeDetailedAnalysis.currentWeeklyHighlight
    : activeDetailedAnalysis.currentMonthlyHighlight;

  // Metric helpers for unified chart
  const maxAttempted = Math.max(...periods.map(p => p.attempted), 10);
  const maxTime = Math.max(...periods.map(p => p.timePerQ), 60);
  const totalAttemptedInPeriod = periods.reduce((sum, p) => sum + p.attempted, 0);

  // Exam Target Benchmarks
  const examLower = (targetExam || "").toLowerCase();
  let maxExamMarks = 200;
  let targetCutoff = 135;

  if (examLower.includes("tier 2") || examLower.includes("tier-2")) {
    maxExamMarks = 390;
    targetCutoff = 295;
  } else if (examLower.includes("ntpc")) {
    maxExamMarks = 100;
    targetCutoff = 76;
  } else if (examLower.includes("neet")) {
    maxExamMarks = 720;
    targetCutoff = 610;
  } else if (examLower.includes("jee")) {
    maxExamMarks = 300;
    targetCutoff = 180;
  }

  // Calculate weighted overall accuracy
  let totalAttempted = 0;
  let totalCorrect = 0;
  for (const s of activeSubjects) {
    totalAttempted += s.attempted;
    totalCorrect += Math.round(s.attempted * (s.accuracy / 100));
  }
  const computedAccuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const isCalibrating = totalAttempted < 5;

  // Projected score calculation
  const pacingScore = pacingReport?.pacingScore || 70;
  const projectedScore = isCalibrating
    ? Math.round(targetCutoff * 0.95)
    : Math.min(maxExamMarks, Math.max(0, Math.round((computedAccuracy / 100) * maxExamMarks * (0.85 + (pacingScore / 100) * 0.15))));
  const scoreDelta = projectedScore - targetCutoff;

  // Mark leak calculation
  const marksLostToTraps = pacingReport?.netScoreImpact?.marksLostToTimeSinks || 0;
  const marksLostToGuesses = pacingReport?.netScoreImpact?.negativeMarksFromRushedGuesses || 0;
  const totalMarksBleeding = marksLostToTraps + marksLostToGuesses;

  // Find top leaking subject from pacing telemetry
  const mistakeQuestions = [
    ...(pacingReport?.quadrants?.timeSink?.questions || []),
    ...(pacingReport?.quadrants?.blindGuess?.questions || [])
  ];
  const leakSubjectCounts: Record<string, number> = {};
  for (const q of mistakeQuestions) {
    const sName = q.subjectName || "Core Topics";
    leakSubjectCounts[sName] = (leakSubjectCounts[sName] || 0) + 1;
  }
  const topLeakEntry = Object.entries(leakSubjectCounts).sort((a, b) => b[1] - a[1])[0];
  const topLeakSubjectName = topLeakEntry ? topLeakEntry[0] : (activeSubjects[0]?.name || "Quant");

  // SVG Gauge calculations (Score dial)
  const dialRadius = 38;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const dialScorePct = Math.min(100, Math.max(0, (projectedScore / maxExamMarks) * 100));
  const dialStrokeOffset = dialCircumference - (dialCircumference * dialScorePct) / 100;

  return (
    <div className="space-y-6 font-sans">
      
      {/* ── 1. EXAM READINESS & DIAGNOSTIC HERO CARD (CONCEPT 1) ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs">
        
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
              Exam Readiness Calibrator
            </span>
          </div>

          {/* Year Filter Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsYearDropdownOpen(!isYearDropdownOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer bg-zinc-50/50 dark:bg-white/[0.02]"
            >
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>{selectedYear}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${isYearDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {isYearDropdownOpen && (
              <div className="absolute right-0 mt-1 w-36 max-h-64 overflow-y-auto bg-white dark:bg-[#181924] rounded-xl border border-zinc-200 dark:border-white/10 shadow-2xl py-1 z-30">
                {years.map(yr => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => { setSelectedYear(yr); setIsYearDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium transition-colors flex items-center justify-between ${
                      selectedYear === yr
                        ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 font-bold"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <span>{yr}</span>
                    {selectedYear === yr && <Check className="w-3.5 h-3.5 text-blue-500" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Hero Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Left Column: Readiness Score Gauge */}
          <div className="md:col-span-5 flex items-center gap-5 border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06] pb-5 md:pb-0 md:pr-6">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Background Ring */}
                <circle
                  cx="50"
                  cy="50"
                  r={dialRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-zinc-100 dark:text-white/[0.06]"
                />
                {/* Progress Ring */}
                <circle
                  cx="50"
                  cy="50"
                  r={dialRadius}
                  fill="none"
                  stroke={scoreDelta >= 0 ? "#10B981" : "#F59E0B"}
                  strokeWidth="8"
                  strokeDasharray={dialCircumference}
                  strokeDashoffset={dialStrokeOffset}
                  strokeLinecap="round"
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-zinc-900 dark:text-white font-mono leading-none">
                  {projectedScore}
                </span>
                <span className="text-[10px] font-mono text-zinc-400 mt-0.5">
                  / {maxExamMarks}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Projected Score
                </span>
                {scoreDelta >= 0 ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    +{scoreDelta} Safe
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    {scoreDelta} Margin
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-tight">
                {isCalibrating
                  ? `Target Cutoff: ${targetCutoff} marks. Complete tests to sharpen precision.`
                  : `Calibrated against official ${targetExam} cutoff threshold of ${targetCutoff} marks.`}
              </p>
              <div className="pt-1 flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                <span>Pacing Index: <strong className="text-zinc-800 dark:text-zinc-200">{pacingScore}/100</strong></span>
              </div>
            </div>
          </div>

          {/* Right Column: 1-Click Mark Leak Action Banner */}
          <div className="md:col-span-7 bg-zinc-50/80 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                <span>Primary Mark Leak Detected</span>
              </div>
              <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
                {totalMarksBleeding > 0
                  ? `-${totalMarksBleeding.toFixed(1)} Marks Bleeding in ${topLeakSubjectName}`
                  : `0 Critical Leaks • Ready for Sprints`}
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {totalMarksBleeding > 0
                  ? "Lost to time sinks and panic guesses. Recover them in an adaptive drill."
                  : "Solve chapter sprint questions to uncover and patch high-risk traps."}
              </p>
            </div>

            <Link
              href="/error-log"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400 dark:text-amber-600 dark:fill-amber-600" />
              <span>Patch Leaks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

        </div>

      </div>

      {/* ── 2. SYLLABUS MASTERY WITH ACTIVITY RINGS (CONCEPT 2) ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-5">
        
        <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
              Syllabus Coverage & Mastery
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Verified question bank completion across all tested subjects
            </p>
          </div>

          <div className="text-right">
            <span className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">
              {activeOverall.percentage}%
            </span>
            <span className="text-[10px] text-zinc-400 block font-mono">
              {activeOverall.totalAttempted} / {activeOverall.totalBankQuestions} Qs
            </span>
          </div>
        </div>

        {/* Concentric Ring & Subject Bars Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Apple-Style Concentric Rings */}
          <div className="md:col-span-4 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06] pb-5 md:pb-0 md:pr-6">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
                {activeSubjects.slice(0, 4).map((subject, idx) => {
                  const r = 48 - idx * 10;
                  const circ = 2 * Math.PI * r;
                  const pct = Math.min(100, Math.max(0, subject.percentage));
                  const strokeOffset = circ - (circ * pct) / 100;
                  return (
                    <React.Fragment key={subject.id}>
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        className="text-zinc-100 dark:text-white/[0.04]"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="none"
                        stroke={subject.color}
                        strokeWidth="5"
                        strokeDasharray={circ}
                        strokeDashoffset={strokeOffset}
                        strokeLinecap="round"
                        className="transition-all duration-700 ease-out opacity-90"
                      />
                    </React.Fragment>
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <Target className="w-4 h-4 text-zinc-400 mb-0.5" />
                <span className="text-xs font-bold text-zinc-900 dark:text-white font-mono">
                  {activeSubjects.length} Areas
                </span>
                <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-wider">
                  Audited
                </span>
              </div>
            </div>

            {activeOverall.totalShifts > 0 && (
              <span className="text-[10px] font-mono text-zinc-400 mt-2">
                Across {activeOverall.totalShifts} Official Shifts
              </span>
            )}
          </div>

          {/* Subject Progress Items */}
          <div className="md:col-span-8 space-y-3.5">
            {activeSubjects.length === 0 ? (
              <p className="text-xs text-zinc-400">No subjects found for active exam target.</p>
            ) : (
              activeSubjects.map(subject => {
                const barWidth = Math.min(100, subject.percentage);
                return (
                  <div key={subject.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subject.color }}
                        />
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {subject.name}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-zinc-400">
                          {subject.attempted} / {subject.total}
                        </span>
                        {subject.attempted > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 font-bold">
                            {subject.accuracy}% acc
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: subject.color
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

      </div>

      {/* ── 3. UNIFIED VELOCITY GRAPH (SINGLE INTERACTIVE APPLE CARD) ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-5">
        
        {/* Header & Metric Switcher Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-bold">
                Velocity Telemetry
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight mt-1">
              Performance Velocity
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Inspect your attempt volume, solving speed, or accuracy over time
            </p>
          </div>

          {/* Timeframe Switcher */}
          <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setTimeframe("WEEKLY")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                timeframe === "WEEKLY"
                  ? "bg-white dark:bg-[#1C1E2D] text-zinc-900 dark:text-white shadow-xs font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("MONTHLY")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                timeframe === "MONTHLY"
                  ? "bg-white dark:bg-[#1C1E2D] text-zinc-900 dark:text-white shadow-xs font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {/* Metric Segmented Control & Difficulty Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* 3 Metric Pills */}
          <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveMetric("ATTEMPTED")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMetric === "ATTEMPTED"
                  ? "bg-white dark:bg-[#1C1E2D] text-violet-600 dark:text-violet-400 shadow-xs font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Volume</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMetric("TIME")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMetric === "TIME"
                  ? "bg-white dark:bg-[#1C1E2D] text-pink-600 dark:text-pink-400 shadow-xs font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Speed (Pace)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMetric("ACCURACY")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMetric === "ACCURACY"
                  ? "bg-white dark:bg-[#1C1E2D] text-teal-600 dark:text-teal-400 shadow-xs font-bold"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Accuracy</span>
            </button>
          </div>

          {/* Difficulty Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {(
              [
                { id: "ALL", label: "All Tiers" },
                { id: "EASY", label: "Easy" },
                { id: "MEDIUM", label: "Moderate" },
                { id: "HARD", label: "Tough" },
              ] as const
            ).map(chip => {
              const isActive = difficulty === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setDifficulty(chip.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-bold shadow-xs"
                      : "bg-zinc-50/70 dark:bg-white/[0.02] text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span>{chip.label}</span>
                  {isActive && <Check className="w-3 h-3 text-blue-500" />}
                </button>
              );
            })}
          </div>

        </div>

        {/* Dynamic Metric Canvas Card */}
        <div className="bg-zinc-50/70 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-5 space-y-4">
          
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-zinc-900 dark:text-white uppercase tracking-wider block">
                {activeMetric === "ATTEMPTED" && "Weekly Solved Volume"}
                {activeMetric === "TIME" && "Solving Speed per Question"}
                {activeMetric === "ACCURACY" && "Precision & Accuracy Percentage"}
              </span>
              <span className="text-[11px] text-zinc-400">
                {activeMetric === "ATTEMPTED" && `Current: ${highlight.attempted} Qs solved`}
                {activeMetric === "TIME" && `Current: ${formatDuration(highlight.timePerQ)} average pace`}
                {activeMetric === "ACCURACY" && `Current: ${highlight.accuracy}% accuracy rate`}
              </span>
            </div>

            <div className="text-right">
              <span className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {activeMetric === "ATTEMPTED" && `${highlight.attempted} Qs`}
                {activeMetric === "TIME" && formatDuration(highlight.timePerQ)}
                {activeMetric === "ACCURACY" && `${highlight.accuracy}%`}
              </span>
              <span className="text-[10px] text-zinc-400 block font-mono">
                {timeframe === "WEEKLY" ? "This Week" : "This Month"}
              </span>
            </div>
          </div>

          {/* Canvas */}
          <div className="h-36 relative flex items-end justify-between gap-4 px-3 pt-4 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
            {/* Dashed Gridlines */}
            <div className="absolute inset-x-0 top-3 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

            {periods.map((p, idx) => {
              let heightPct = 8;
              let tooltipText = "";
              let barColorClass = "bg-violet-600 dark:bg-violet-500";

              if (activeMetric === "ATTEMPTED") {
                heightPct = maxAttempted > 0 ? Math.max(8, (p.attempted / maxAttempted) * 100) : 8;
                tooltipText = `${p.attempted} Qs`;
                barColorClass = p.isCurrent
                  ? "bg-violet-600 dark:bg-violet-500 shadow-xs shadow-violet-500/20"
                  : "bg-violet-400/80 dark:bg-violet-700/60 group-hover:bg-violet-500";
              } else if (activeMetric === "TIME") {
                heightPct = maxTime > 0 ? Math.max(8, (p.timePerQ / maxTime) * 100) : 8;
                tooltipText = formatDuration(p.timePerQ);
                barColorClass = p.isCurrent
                  ? "bg-pink-500 dark:bg-pink-400 shadow-xs shadow-pink-500/20"
                  : "bg-pink-400/80 dark:bg-pink-700/60 group-hover:bg-pink-400";
              } else {
                heightPct = Math.max(8, Math.min(100, p.accuracy));
                tooltipText = `${p.accuracy}%`;
                barColorClass = p.isCurrent
                  ? "bg-teal-500 dark:bg-teal-400 shadow-xs shadow-teal-500/20"
                  : "bg-teal-400/80 dark:bg-teal-700/60 group-hover:bg-teal-400";
              }

              return (
                <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                  <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 bg-zinc-900 text-white text-[10px] px-2 py-0.5 rounded shadow-lg transition-opacity font-mono z-10 whitespace-nowrap">
                    {tooltipText}
                  </div>

                  <div
                    className={`w-5 sm:w-6 rounded-t-sm transition-all duration-300 ${barColorClass}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Timeline Date Labels */}
          <div className="flex justify-between gap-1 px-1">
            {periods.map((p, idx) => (
              <span
                key={idx}
                className={`flex-1 text-center text-[10px] font-mono leading-none ${
                  p.isCurrent
                    ? "text-zinc-900 dark:text-zinc-100 font-bold"
                    : "text-zinc-400 dark:text-zinc-500"
                }`}
              >
                {p.label}
              </span>
            ))}
          </div>

          {/* Benchmark Insight Footer */}
          <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-zinc-400 gap-1">
            <span>
              {activeMetric === "ATTEMPTED" && `Total Solved: ${totalAttemptedInPeriod} Qs in this 4-${timeframe === "WEEKLY" ? "week" : "month"} window`}
              {activeMetric === "TIME" && "TCS iON Standard Benchmark: ≤ 60s per Question"}
              {activeMetric === "ACCURACY" && "Cutoff Safe Zone Threshold: ≥ 80% Precision"}
            </span>
            <span className="text-zinc-500 font-sans">
              Filter: {difficulty === "ALL" ? "All Difficulties" : `${difficulty} Tier`}
            </span>
          </div>

        </div>

      </div>

      {/* ── 4. OFFICIAL EXAM TIMELINE STATUS CARD ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              {targetExam} Official Calibration
            </h4>
            <p className="text-xs text-zinc-500">
              NCERT rationalized syllabus active • 100% verified question bank
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <span>Practice Chapter</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

    </div>
  );
}
