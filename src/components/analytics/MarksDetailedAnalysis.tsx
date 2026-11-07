"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  BarChart2,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Layers,
  Sparkles,
  TrendingUp,
  Zap,
  ArrowRight,
  ExternalLink
} from "lucide-react";
import type { MarksComparativeAnalyticsResult } from "@/actions/analytics";

interface Props {
  data: MarksComparativeAnalyticsResult;
  targetExam: string;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0m 0s";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

export default function MarksDetailedAnalysis({ data, targetExam }: Props) {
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

  // Max values for auto-scaling bar charts
  const maxAttempted = Math.max(...periods.map(p => p.attempted), 10);
  const maxTime = Math.max(...periods.map(p => p.timePerQ), 60);
  const totalAttemptedInPeriod = periods.reduce((sum, p) => sum + p.attempted, 0);

  return (
    <div className="space-y-6">
      
      {/* ── 1. YOUR PROGRESS CARD (IDENTICAL TO MARKS APP, REAL-TIME YEAR CALIBRATED) ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs">
        
        {/* Card Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            Your Progress
          </h2>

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

        {/* Card Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          
          {/* Left: Overall Completion Circle / Big Percentage */}
          <div className="md:col-span-3 flex flex-col justify-center border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06] pb-5 md:pb-0 md:pr-6">
            <div className="flex items-baseline gap-1">
              <span className="text-5xl font-black text-blue-600 dark:text-blue-400 font-mono tracking-tight transition-all">
                {activeOverall.percentage}%
              </span>
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mt-1">
              Overall
            </span>
            <p className="text-[11px] text-zinc-400 mt-2 font-mono">
              {activeOverall.totalAttempted.toLocaleString()} / {activeOverall.totalBankQuestions.toLocaleString()} Qs Solved
            </p>
            {activeOverall.totalShifts > 0 && (
              <p className="text-[10px] text-zinc-500 font-mono mt-0.5">
                Across {activeOverall.totalShifts} Official Shifts
              </p>
            )}
          </div>

          {/* Right: Subject Progress Bars */}
          <div className="md:col-span-9 space-y-4">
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
                      <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {subject.attempted.toLocaleString()} / {subject.total.toLocaleString()}
                      </span>
                    </div>

                    {/* Progress Track */}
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

      {/* ── 2. PERFORMANCE TRENDS MASTER CARD ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-xs space-y-5">
        
        {/* Section Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-bold">
                Performance Telemetry
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight mt-1">
              Performance Trends
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {selectedYear !== "All Years"
                ? `Filtered by ${selectedYear} official paper callset`
                : `Attempt velocity, speed, and accuracy tracked over 4 ${timeframe === "WEEKLY" ? "weeks" : "months"}`}
            </p>
          </div>

          {/* Weekly vs Monthly Segmented Toggle */}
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

        {/* Difficulty Filter Chips */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mr-1 hidden sm:inline">
              Difficulty:
            </span>
            {(
              [
                { id: "ALL", label: "All" },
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
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-500/30 font-bold shadow-xs"
                      : "bg-zinc-50/70 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span>{chip.label}</span>
                  {isActive && <Check className="w-3 h-3 text-blue-500" />}
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
            4-{timeframe === "WEEKLY" ? "Week" : "Month"} Window
          </span>
        </div>

        {/* ── 3. THREE STRUCTURED METRIC CARDS ────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          
          {/* Card 1: Qs Attempted */}
          <div className="bg-zinc-50/70 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-4 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/10 transition-colors">
            <div>
              <div className="flex items-start justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <BarChart2 className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                      Qs Attempted
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      Volume per {timeframe === "WEEKLY" ? "week" : "month"}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-base font-bold text-zinc-900 dark:text-white font-mono">
                    {highlight.attempted} Qs
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    solved current
                  </div>
                </div>
              </div>

              {/* Chart Canvas */}
              <div className="h-28 relative flex items-end justify-between gap-3 px-2 pt-3 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
                <div className="absolute inset-x-0 top-2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
                <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

                {periods.map((p, idx) => {
                  const heightPct = maxAttempted > 0 ? Math.max(8, (p.attempted / maxAttempted) * 100) : 8;
                  const isCurrent = p.isCurrent;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                      <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 bg-zinc-900 text-white text-[10px] px-2 py-0.5 rounded shadow-lg transition-opacity font-mono z-10 whitespace-nowrap">
                        {p.attempted} Qs
                      </div>

                      <div
                        className={`w-3.5 sm:w-4 rounded-t-sm transition-all duration-300 ${
                          isCurrent
                            ? "bg-violet-600 dark:bg-violet-500 shadow-xs shadow-violet-500/20"
                            : "bg-violet-400/80 dark:bg-violet-700/60 group-hover:bg-violet-500"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="flex justify-between gap-0.5 mt-2 px-0.5">
                {periods.map((p, idx) => (
                  <span
                    key={idx}
                    className={`flex-1 text-center text-[9px] sm:text-[10px] font-mono leading-none ${
                      p.isCurrent
                        ? "text-zinc-900 dark:text-zinc-200 font-bold"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <span>Window Total</span>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                {totalAttemptedInPeriod} Qs solved
              </span>
            </div>
          </div>

          {/* Card 2: Time Per Qs */}
          <div className="bg-zinc-50/70 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-4 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/10 transition-colors">
            <div>
              <div className="flex items-start justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                      Time Per Qs
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      Pacing velocity
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-base font-bold text-zinc-900 dark:text-white font-mono">
                    {formatDuration(highlight.timePerQ)}
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    current avg
                  </div>
                </div>
              </div>

              {/* Chart Canvas */}
              <div className="h-28 relative flex items-end justify-between gap-3 px-2 pt-3 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
                <div className="absolute inset-x-0 top-2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
                <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

                {periods.map((p, idx) => {
                  const heightPct = maxTime > 0 ? Math.max(8, (p.timePerQ / maxTime) * 100) : 8;
                  const isCurrent = p.isCurrent;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                      <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 bg-zinc-900 text-white text-[10px] px-2 py-0.5 rounded shadow-lg transition-opacity font-mono z-10 whitespace-nowrap">
                        {formatDuration(p.timePerQ)}
                      </div>

                      <div
                        className={`w-3.5 sm:w-4 rounded-t-sm transition-all duration-300 ${
                          isCurrent
                            ? "bg-pink-500 dark:bg-pink-400 shadow-xs shadow-pink-500/20"
                            : "bg-pink-400/80 dark:bg-pink-700/60 group-hover:bg-pink-400"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="flex justify-between gap-0.5 mt-2 px-0.5">
                {periods.map((p, idx) => (
                  <span
                    key={idx}
                    className={`flex-1 text-center text-[9px] sm:text-[10px] font-mono leading-none ${
                      p.isCurrent
                        ? "text-zinc-900 dark:text-zinc-200 font-bold"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <span>Benchmark Target</span>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                ≤ 60s per Q
              </span>
            </div>
          </div>

          {/* Card 3: Accuracy */}
          <div className="bg-zinc-50/70 dark:bg-white/[0.02] rounded-xl border border-zinc-200/70 dark:border-white/[0.06] p-4 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/10 transition-colors">
            <div>
              <div className="flex items-start justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                      Accuracy Rate
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      Precision metric
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-base font-bold text-zinc-900 dark:text-white font-mono">
                    {highlight.accuracy}%
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    current avg
                  </div>
                </div>
              </div>

              {/* Chart Canvas */}
              <div className="h-28 relative flex items-end justify-between gap-3 px-2 pt-3 pb-1 border-b border-zinc-200/60 dark:border-white/[0.06]">
                <div className="absolute inset-x-0 top-2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />
                <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-zinc-200/60 dark:border-white/[0.06] pointer-events-none" />

                {periods.map((p, idx) => {
                  const heightPct = Math.max(8, Math.min(100, p.accuracy));
                  const isCurrent = p.isCurrent;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                      <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-7 bg-zinc-900 text-white text-[10px] px-2 py-0.5 rounded shadow-lg transition-opacity font-mono z-10 whitespace-nowrap">
                        {p.accuracy}%
                      </div>

                      <div
                        className={`w-3.5 sm:w-4 rounded-t-sm transition-all duration-300 ${
                          isCurrent
                            ? "bg-teal-500 dark:bg-teal-400 shadow-xs shadow-teal-500/20"
                            : "bg-teal-400/80 dark:bg-teal-700/60 group-hover:bg-teal-400"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="flex justify-between gap-0.5 mt-2 px-0.5">
                {periods.map((p, idx) => (
                  <span
                    key={idx}
                    className={`flex-1 text-center text-[9px] sm:text-[10px] font-mono leading-none ${
                      p.isCurrent
                        ? "text-zinc-900 dark:text-zinc-200 font-bold"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-zinc-400">
              <span>Cutoff Standard</span>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                ≥ 80% accuracy
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* ── 4. TARGET EXAM MILESTONE & TRACKER CARD ────── */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              {targetExam} Official Timeline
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