"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  FlaskConical,
  Atom,
  Dna,
  Binary,
  Compass,
  Calculator,
  Languages,
  BookOpen,
  ArrowRight,
  TrendingUp,
  Brain,
  ChevronRight,
} from "lucide-react";
import type { SubjectMasteryStat, SubjectProgressItem } from "@/actions/analytics";

interface SubjectMasteryGridProps {
  targetExam: string;
  subjectStats?: Record<string, SubjectMasteryStat> | null;
  subjectsData?: SubjectProgressItem[] | null;
  isLoading?: boolean;
}

// Icon mapper based on real subject name
function getSubjectIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("math") || lower.includes("quant") || lower.includes("aptitude") || lower.includes("calcul")) {
    return Calculator;
  }
  if (lower.includes("reason") || lower.includes("intell") || lower.includes("logic")) {
    return Binary;
  }
  if (lower.includes("english") || lower.includes("verbal") || lower.includes("language") || lower.includes("comprehen")) {
    return Languages;
  }
  if (lower.includes("physic")) {
    return Atom;
  }
  if (lower.includes("chem")) {
    return FlaskConical;
  }
  if (lower.includes("bio") || lower.includes("botany") || lower.includes("zoology")) {
    return Dna;
  }
  if (lower.includes("polity") || lower.includes("govern") || lower.includes("history")) {
    return BookOpen;
  }
  if (lower.includes("econom")) {
    return TrendingUp;
  }
  return Compass;
}

export default function SubjectMasteryGrid({
  targetExam,
  subjectStats,
  subjectsData,
  isLoading = false,
}: SubjectMasteryGridProps) {
  const subjects = useMemo(() => {
    if (subjectsData && subjectsData.length > 0) {
      return subjectsData;
    }
    return [];
  }, [subjectsData]);

  if (isLoading && subjects.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-5" />
        ))}
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div className="apple-card p-6 text-center">
        <Brain className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
          No Subjects Configured for {targetExam}
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Please select an active exam with official syllabus data in PostgreSQL.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans">
      
      {/* ── 1. CLEAN APPLE HEADER ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2">
            <span>Subject Mastery</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-white/[0.08]">
              {subjects.length} Subjects
            </span>
          </h2>
        </div>

        <Link
          href={`/library?exam=${encodeURIComponent(targetExam)}`}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 inline-flex items-center gap-1 transition-colors shrink-0"
        >
          <span>Full Syllabus</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* ── 2. MOBILE INSET GROUPED LIST (< sm screens) ─────────────────── */}
      <div className="sm:hidden rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] divide-y divide-zinc-100 dark:divide-white/[0.05] overflow-hidden shadow-xs">
        {subjects.map((sub) => {
          const Icon = getSubjectIcon(sub.name);

          // Resolve matching telemetry stat from database
          let stat: SubjectMasteryStat | null = null;
          if (subjectStats) {
            if (subjectStats[sub.name]) {
              stat = subjectStats[sub.name];
            } else {
              const sLower = sub.name.toLowerCase();
              for (const [key, value] of Object.entries(subjectStats)) {
                const kLower = key.toLowerCase();
                if (kLower === sLower || kLower.includes(sLower) || sLower.includes(kLower)) {
                  stat = value;
                  break;
                }
              }
            }
          }

          const hasAttempted = (sub.attempted > 0) || Boolean(stat && stat.totalAttempted > 0);
          const masteryPercent = stat ? stat.accuracy : sub.accuracy;
          const attemptedCount = stat ? stat.totalAttempted : sub.attempted;

          let statusBadge = {
            label: "Not Started",
            color: "text-zinc-500 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/20",
          };

          if (hasAttempted) {
            if (masteryPercent >= 75) {
              statusBadge = {
                label: "Strong",
                color: "text-emerald-600 dark:text-[#30D158] bg-emerald-500/10 border-emerald-500/20",
              };
            } else if (masteryPercent >= 45) {
              statusBadge = {
                label: "Developing",
                color: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
              };
            } else {
              statusBadge = {
                label: "Focus Area",
                color: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
              };
            }
          }

          const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}&subject=${encodeURIComponent(sub.name)}`;

          return (
            <Link
              key={`mob-${sub.id || sub.name}`}
              href={libraryUrl}
              className="p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 group-hover:scale-105 transition-transform"
                  style={{
                    backgroundColor: `${sub.color}15`,
                    borderColor: `${sub.color}30`,
                    color: sub.color,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-white text-xs truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {sub.name}
                    </span>
                    <span className="text-xs font-mono font-bold text-zinc-900 dark:text-white shrink-0">
                      {hasAttempted ? `${masteryPercent}%` : "0%"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                    <span>
                      {sub.chaptersCount} Ch • {sub.total.toLocaleString()} Qs
                    </span>
                    <span className={`text-[10px] font-medium border px-1.5 py-0.2 rounded-md ${statusBadge.color}`}>
                      {statusBadge.label}
                    </span>
                  </div>

                  {/* Micro Progress Bar */}
                  <div className="w-full bg-zinc-100 dark:bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${hasAttempted ? Math.max(5, masteryPercent) : 0}%`,
                        backgroundColor: sub.color || undefined,
                      }}
                    />
                  </div>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
            </Link>
          );
        })}
      </div>

      {/* ── 3. DESKTOP BENTO GRID (sm+ screens) ─────────────────────────── */}
      <div
        className={`hidden sm:grid gap-4 ${
          subjects.length === 5
            ? "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            : subjects.length === 3
            ? "sm:grid-cols-3"
            : "sm:grid-cols-2 lg:grid-cols-4"
        }`}
      >
        {subjects.map((sub) => {
          const Icon = getSubjectIcon(sub.name);

          // Resolve matching telemetry stat from database if available
          let stat: SubjectMasteryStat | null = null;
          if (subjectStats) {
            if (subjectStats[sub.name]) {
              stat = subjectStats[sub.name];
            } else {
              const sLower = sub.name.toLowerCase();
              for (const [key, value] of Object.entries(subjectStats)) {
                const kLower = key.toLowerCase();
                if (kLower === sLower || kLower.includes(sLower) || sLower.includes(kLower)) {
                  stat = value;
                  break;
                }
              }
            }
          }

          const hasAttempted = (sub.attempted > 0) || Boolean(stat && stat.totalAttempted > 0);
          const masteryPercent = stat ? stat.accuracy : sub.accuracy;
          const attemptedCount = stat ? stat.totalAttempted : sub.attempted;
          const correctCount = stat ? stat.correct : Math.round((sub.accuracy / 100) * sub.attempted);

          let statusBadge = {
            label: "Not Started",
            color: "text-zinc-500 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/20",
          };

          if (hasAttempted) {
            if (masteryPercent >= 75) {
              statusBadge = {
                label: "Strong",
                color: "text-emerald-600 dark:text-[#30D158] bg-emerald-500/10 border-emerald-500/20",
              };
            } else if (masteryPercent >= 45) {
              statusBadge = {
                label: "Developing",
                color: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
              };
            } else {
              statusBadge = {
                label: "Focus Area",
                color: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
              };
            }
          }

          const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}&subject=${encodeURIComponent(sub.name)}`;

          return (
            <div
              key={sub.id || sub.name}
              className="p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] flex flex-col justify-between group transition-all duration-200 shadow-xs"
            >
              <div>
                {/* Header: Real DB Chapters Count & Icon */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: `${sub.color}15`,
                      borderColor: `${sub.color}30`,
                      color: sub.color,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {sub.chaptersCount > 0 && (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] font-mono font-medium">
                      {sub.chaptersCount} Ch
                    </span>
                  )}
                </div>

                {/* Real Subject Title */}
                <h3 className="font-semibold text-zinc-900 dark:text-white text-sm transition-colors truncate">
                  {sub.name}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">
                  {sub.total.toLocaleString()} Shift Questions
                </p>
              </div>

              {/* Mastery Bar from Database Telemetry */}
              <div className="mt-5 pt-3.5 border-t border-zinc-100 dark:border-white/[0.06]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-zinc-500 dark:text-zinc-400 font-medium">Mastery</span>
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono">
                      {hasAttempted ? `(${correctCount}/${attemptedCount} Qs)` : "(0 Qs)"}
                    </span>
                  </div>
                  <span className="font-bold text-zinc-900 dark:text-white font-mono">
                    {hasAttempted ? `${masteryPercent}%` : "0%"}
                  </span>
                </div>

                <div className="w-full bg-zinc-100 dark:bg-white/[0.06] h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${hasAttempted ? Math.max(5, masteryPercent) : 0}%`,
                      backgroundColor: sub.color || undefined,
                    }}
                  />
                </div>

                <div className="mt-3.5 flex items-center justify-between">
                  <Link
                    href={libraryUrl}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{hasAttempted ? "Practice" : "Start Practice"}</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                  <span className={`text-[10px] font-medium border px-2 py-0.5 rounded-full ${statusBadge.color}`}>
                    {statusBadge.label}
                  </span>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
