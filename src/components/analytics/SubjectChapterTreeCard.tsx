"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { Calendar, Check, ChevronDown, ChevronRight } from "lucide-react";
import { AppleBadge, AppleCard } from "@/components/ui";
import type {
  ChapterRoiItem,
  DeepScopeBundle,
} from "@/lib/analytics/deepAnalyticsEngine";

interface SubjectChapterTreeCardProps {
  bundle: DeepScopeBundle;
  targetExam: string;
  selectedYear: string;
  onSelectYear: (year: string) => void;
}

/**
 * MARKS App-inspired expandable Subject -> Chapter Accordion Tree.
 * Tapping any subject expands its chapters with Green/Amber/Red mastery dots
 * and direct Practice action pills.
 */
export default function SubjectChapterTreeCard({
  bundle,
  targetExam,
  selectedYear,
  onSelectYear,
}: SubjectChapterTreeCardProps) {
  const { marksComparative, chapterRoi } = bundle;
  const [yearOpen, setYearOpen] = useState(false);
  const yearRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!yearOpen) return;
    function handleOutside(e: MouseEvent) {
      if (yearRef.current && !yearRef.current.contains(e.target as Node)) {
        setYearOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [yearOpen]);

  const years =
    marksComparative.availableYears.length > 0
      ? marksComparative.availableYears
      : ["All Years"];

  const activeYearData =
    marksComparative.progressByYear?.[selectedYear] ||
    marksComparative.progressByYear?.["All Years"] || {
      overall: marksComparative.overall,
      subjects: marksComparative.subjects,
    };

  const activeSubjects = activeYearData.subjects;

  // Smart default expansion: first subject with attempts, or first subject in list
  const defaultExpandedId = useMemo(() => {
    const withAttempts = activeSubjects.find((s) => s.attempted > 0);
    return withAttempts?.id || activeSubjects[0]?.id || null;
  }, [activeSubjects]);

  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(defaultExpandedId);
  const [expandedAllChaptersMap, setExpandedAllChaptersMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!expandedSubjectId && defaultExpandedId) {
      setExpandedSubjectId(defaultExpandedId);
    }
  }, [defaultExpandedId, expandedSubjectId]);

  // Group chapters cleanly by subjectId (attempted chapters first, then highest PYQ bank weightage)
  const chaptersBySubject = useMemo(() => {
    const map = new Map<string, ChapterRoiItem[]>();
    for (const ch of chapterRoi) {
      if (!map.has(ch.subjectId)) map.set(ch.subjectId, []);
      map.get(ch.subjectId)!.push(ch);
    }
    for (const [, list] of map) {
      list.sort((a, b) => {
        if (a.attempted > 0 && b.attempted === 0) return -1;
        if (a.attempted === 0 && b.attempted > 0) return 1;
        if (a.attempted > 0 && b.attempted > 0) return a.accuracy - b.accuracy;
        return b.bankQuestions - a.bankQuestions;
      });
    }
    return map;
  }, [chapterRoi]);

  const getStatusMeta = (attempted: number, accuracy: number) => {
    if (attempted === 0) return { label: "Start", variant: "neutral" as const };
    if (accuracy >= 75) return { label: `${accuracy}% • Strong`, variant: "emerald" as const };
    if (accuracy >= 55) return { label: `${accuracy}% • Moderate`, variant: "amber" as const };
    return { label: `${accuracy}% • Weak`, variant: "rose" as const };
  };

  return (
    <AppleCard className="space-y-4">
      {/* Header + Year Picker */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            Subjects &amp; Chapters
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Tap a subject to inspect chapter accuracy and start practice
          </p>
        </div>

        <div className="relative" ref={yearRef}>
          <button
            type="button"
            onClick={() => setYearOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] py-1 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer bg-zinc-50/60 dark:bg-white/[0.02]"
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
            <div className="absolute right-0 mt-1 w-36 max-h-60 overflow-y-auto bg-white dark:bg-[#181924] rounded-xl border border-zinc-200 dark:border-white/10 shadow-2xl py-1 z-30">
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

      {/* Expandable Subject Accordion Tree */}
      {activeSubjects.length === 0 ? (
        <p className="text-xs text-zinc-500 py-4 text-center">
          No subjects found for {targetExam}.
        </p>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-white/[0.06] border-t border-zinc-100 dark:border-white/[0.06]">
          {activeSubjects.map((subject) => {
            const isExpanded = expandedSubjectId === subject.id;
            const status = getStatusMeta(subject.attempted, subject.accuracy);
            const allSubjectChapters = chaptersBySubject.get(subject.id) || [];
            const showAllCh = Boolean(expandedAllChaptersMap[subject.id]);
            const visibleChapters = showAllCh
              ? allSubjectChapters
              : allSubjectChapters.slice(0, 5);

            return (
              <div key={subject.id} className="py-1">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSubjectId((prev) => (prev === subject.id ? null : subject.id))
                  }
                  aria-expanded={isExpanded}
                  className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-white block truncate">
                        {subject.name}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 block">
                        {subject.attempted} / {subject.total.toLocaleString()} PYQs
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <AppleBadge variant={status.variant}>{status.label}</AppleBadge>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {/* Nested Chapters Accordion Content */}
                {isExpanded && (
                  <div className="mt-1 mb-3 p-2.5 rounded-xl bg-zinc-50/80 dark:bg-white/[0.03] border border-zinc-200/60 dark:border-white/[0.06] divide-y divide-zinc-200/60 dark:divide-white/[0.06] animate-in fade-in slide-in-from-top-1 duration-150">
                    {visibleChapters.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-3 text-center">
                        Chapters are synced under Library for this subject.
                      </p>
                    ) : (
                      visibleChapters.map((ch) => {
                        const dotColor =
                          ch.attempted === 0
                            ? "bg-zinc-300 dark:bg-zinc-600"
                            : ch.accuracy >= 75
                            ? "bg-emerald-500"
                            : ch.accuracy >= 55
                            ? "bg-amber-500"
                            : "bg-rose-500";

                        return (
                          <div
                            key={ch.chapterId}
                            className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <span
                                className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${dotColor}`}
                              />
                              <div className="min-w-0">
                                <span className="text-xs sm:text-[13px] font-semibold text-zinc-900 dark:text-white block truncate">
                                  {ch.chapterName}
                                </span>
                                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 block mt-0.5">
                                  {ch.attempted > 0
                                    ? `${ch.accuracy}% Acc • ${ch.attempted} / ${ch.bankQuestions} Solved (${ch.avgTimeSpent}s/Q)`
                                    : `${ch.bankQuestions} Available PYQs • ${ch.examWeightagePct}% Weight`}
                                </span>
                              </div>
                            </div>

                            <Link
                              href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                ch.chapterId
                              )}&exam=${encodeURIComponent(targetExam)}`}
                              className={`min-h-[34px] px-3.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-all shrink-0 active:scale-95 ${
                                ch.attempted > 0 && ch.accuracy < 60
                                  ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold"
                                  : "bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-zinc-900 dark:text-white"
                              }`}
                            >
                              <span>{ch.attempted > 0 && ch.accuracy < 60 ? "⚡ Boost" : "Practice"}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        );
                      })
                    )}

                    {allSubjectChapters.length > 5 && (
                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAllChaptersMap((prev) => ({
                              ...prev,
                              [subject.id]: !showAllCh,
                            }))
                          }
                          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline py-1 px-2 cursor-pointer"
                        >
                          {showAllCh
                            ? "Show Top 5 Chapters"
                            : `Show all ${allSubjectChapters.length} chapters`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppleCard>
  );
}
