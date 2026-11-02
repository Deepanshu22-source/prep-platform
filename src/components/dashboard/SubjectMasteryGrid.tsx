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
} from "lucide-react";
import type { SubjectMasteryStat } from "@/actions/analytics";

interface SubjectMeta {
  name: string;
  icon: React.ElementType;
  color: string;
  borderColor: string;
  progressColor: string;
  targetMarks: string;
  chaptersCount: number;
}

const EXAM_SUBJECT_CONFIGS: Record<string, SubjectMeta[]> = {
  // UPSC Civil Services
  upsc: [
    { name: "Indian Polity & Governance", icon: BookOpen, color: "text-blue-400", borderColor: "border-blue-500/30", progressColor: "from-blue-500 to-indigo-500", targetMarks: "GS Paper 1 (25 Qs)", chaptersCount: 22 },
    { name: "History & Indian Heritage", icon: Compass, color: "text-amber-400", borderColor: "border-amber-500/30", progressColor: "from-amber-500 to-orange-500", targetMarks: "GS Paper 1 (20 Qs)", chaptersCount: 26 },
    { name: "Geography & Environment", icon: Atom, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "GS Paper 1 (22 Qs)", chaptersCount: 24 },
    { name: "Indian Economy & Current Affairs", icon: TrendingUp, color: "text-purple-400", borderColor: "border-purple-500/30", progressColor: "from-purple-500 to-pink-500", targetMarks: "GS Paper 1 (18 Qs)", chaptersCount: 20 },
    { name: "CSAT Aptitude & Reasoning", icon: Calculator, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-teal-500", targetMarks: "Paper 2 Qualifying", chaptersCount: 16 },
  ],
  // Medical
  medical: [
    { name: "Physics", icon: Atom, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-blue-500", targetMarks: "180 Marks (45 Qs)", chaptersCount: 28 },
    { name: "Chemistry", icon: FlaskConical, color: "text-amber-400", borderColor: "border-amber-500/30", progressColor: "from-amber-500 to-orange-500", targetMarks: "180 Marks (45 Qs)", chaptersCount: 30 },
    { name: "Botany", icon: Dna, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "180 Marks (45 Qs)", chaptersCount: 22 },
    { name: "Zoology", icon: Dna, color: "text-rose-400", borderColor: "border-rose-500/30", progressColor: "from-rose-500 to-pink-500", targetMarks: "180 Marks (45 Qs)", chaptersCount: 22 },
  ],
  // Engineering
  engineering: [
    { name: "Physics", icon: Atom, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-blue-500", targetMarks: "100 Marks (25 Qs)", chaptersCount: 30 },
    { name: "Chemistry", icon: FlaskConical, color: "text-amber-400", borderColor: "border-amber-500/30", progressColor: "from-amber-500 to-orange-500", targetMarks: "100 Marks (25 Qs)", chaptersCount: 32 },
    { name: "Mathematics", icon: Calculator, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "100 Marks (25 Qs)", chaptersCount: 32 },
  ],
  // SSC
  ssc: [
    { name: "Quantitative Aptitude", icon: Calculator, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "50 Marks (25 Qs)", chaptersCount: 18 },
    { name: "Reasoning & Intelligence", icon: Binary, color: "text-violet-400", borderColor: "border-violet-500/30", progressColor: "from-violet-500 to-purple-500", targetMarks: "50 Marks (25 Qs)", chaptersCount: 16 },
    { name: "English Comprehension", icon: Languages, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-blue-500", targetMarks: "50 Marks (25 Qs)", chaptersCount: 14 },
    { name: "General Awareness (GS)", icon: Compass, color: "text-amber-400", borderColor: "border-amber-500/30", progressColor: "from-amber-500 to-orange-500", targetMarks: "50 Marks (25 Qs)", chaptersCount: 20 },
  ],
  // Railways
  railways: [
    { name: "General Awareness & Current", icon: Compass, color: "text-amber-400", borderColor: "border-amber-500/30", progressColor: "from-amber-500 to-orange-500", targetMarks: "40 Qs (TCS iON)", chaptersCount: 24 },
    { name: "Mathematics", icon: Calculator, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "30 Qs (TCS iON)", chaptersCount: 18 },
    { name: "General Intelligence & Reasoning", icon: Binary, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-blue-500", targetMarks: "30 Qs (TCS iON)", chaptersCount: 16 },
  ],
  // Banking
  banking: [
    { name: "Quantitative Aptitude", icon: Calculator, color: "text-emerald-400", borderColor: "border-emerald-500/30", progressColor: "from-emerald-500 to-teal-500", targetMarks: "35 Qs (20 Min Sectional)", chaptersCount: 18 },
    { name: "Reasoning Ability", icon: Binary, color: "text-violet-400", borderColor: "border-violet-500/30", progressColor: "from-violet-500 to-purple-500", targetMarks: "35 Qs (20 Min Sectional)", chaptersCount: 16 },
    { name: "English Language", icon: Languages, color: "text-cyan-400", borderColor: "border-cyan-500/30", progressColor: "from-cyan-500 to-blue-500", targetMarks: "30 Qs (20 Min Sectional)", chaptersCount: 14 },
  ],
};

export interface SubjectMasteryGridProps {
  targetExam: string;
  subjectStats?: Record<string, SubjectMasteryStat> | null;
  isLoading?: boolean;
}

export default function SubjectMasteryGrid({
  targetExam,
  subjectStats,
  isLoading = false,
}: SubjectMasteryGridProps) {
  const subjects = useMemo(() => {
    const lower = targetExam.toLowerCase();
    if (lower.includes("upsc") || lower.includes("civil") || lower.includes("ias") || lower.includes("cse")) {
      return EXAM_SUBJECT_CONFIGS.upsc;
    }
    if (lower.includes("neet") || lower.includes("medical") || lower.includes("aiims")) {
      return EXAM_SUBJECT_CONFIGS.medical;
    }
    if (lower.includes("jee") || lower.includes("engineering") || lower.includes("bitsat")) {
      return EXAM_SUBJECT_CONFIGS.engineering;
    }
    if (lower.includes("ssc") || lower.includes("cgl") || lower.includes("chsl")) {
      return EXAM_SUBJECT_CONFIGS.ssc;
    }
    if (lower.includes("rrb") || lower.includes("railway") || lower.includes("ntpc") || lower.includes("alp")) {
      return EXAM_SUBJECT_CONFIGS.railways;
    }
    if (lower.includes("bank") || lower.includes("ibps") || lower.includes("sbi") || lower.includes("clerk") || lower.includes("po")) {
      return EXAM_SUBJECT_CONFIGS.banking;
    }
    // Default to Medical or SSC
    return EXAM_SUBJECT_CONFIGS.medical;
  }, [targetExam]);

  return (
    <div className="space-y-4">
      
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Brain className="w-4 h-4 text-[#30D158]" />
          <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
            Subject Mastery & Weak-Zone Radar
          </h2>
        </div>

        <Link
          href={`/library?exam=${encodeURIComponent(targetExam)}`}
          className="text-xs text-zinc-500 dark:text-white/50 hover:text-black dark:hover:text-white flex items-center gap-1 transition-colors"
        >
          <span>Chapter-Wise Syllabus (100% NCERT)</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Grid */}
      <div
        className={`grid gap-4 ${
          subjects.length === 5
            ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            : subjects.length === 3
            ? "grid-cols-1 sm:grid-cols-3"
            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        }`}
      >
        {subjects.map((sub, idx) => {
          const Icon = sub.icon;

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

          const hasAttempted = Boolean(stat && stat.totalAttempted > 0);
          const masteryPercent = hasAttempted ? stat!.accuracy : 0;
          const attemptedCount = hasAttempted ? stat!.totalAttempted : 0;
          const correctCount = hasAttempted ? stat!.correct : 0;

          // Status Badges conforming to Apple HIG & Truthful Telemetry
          let statusBadge = {
            label: "Not Started",
            color: "text-zinc-500 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/20",
            barColor: "bg-zinc-300 dark:bg-zinc-700",
          };

          if (hasAttempted) {
            if (masteryPercent >= 75) {
              statusBadge = {
                label: "Strong",
                color: "text-emerald-600 dark:text-[#30D158] bg-emerald-500/10 border-emerald-500/20",
                barColor: "bg-[#30D158]",
              };
            } else if (masteryPercent >= 45) {
              statusBadge = {
                label: "Developing",
                color: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
                barColor: "bg-amber-500 dark:bg-amber-400",
              };
            } else {
              statusBadge = {
                label: "Focus Area",
                color: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
                barColor: "bg-rose-500 dark:bg-rose-400",
              };
            }
          }

          return (
            <div
              key={idx}
              className="apple-card p-5 flex flex-col justify-between group transition-all duration-200 shadow-sm"
            >
              <div>
                {/* Header: Icon & Marks */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-[12px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
                    <Icon className="w-4 h-4 text-zinc-800 dark:text-white" />
                  </div>
                  <span className="text-[11px] text-zinc-500 dark:text-white/50 px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] font-medium">
                    {sub.chaptersCount} Ch
                  </span>
                </div>

                {/* Subject Title */}
                <h3 className="font-semibold text-zinc-900 dark:text-white text-sm transition-colors">
                  {sub.name}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-white/50 mt-0.5">
                  {sub.targetMarks}
                </p>
              </div>

              {/* Mastery Bar */}
              <div className="mt-5 pt-3.5 border-t border-black/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-zinc-500 dark:text-white/50 font-medium">Mastery</span>
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono">
                      {hasAttempted ? `(${correctCount}/${attemptedCount} Qs)` : "(0 Qs)"}
                    </span>
                  </div>
                  <span className="font-bold text-zinc-900 dark:text-white font-mono">
                    {hasAttempted ? `${masteryPercent}%` : "0%"}
                  </span>
                </div>

                <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${statusBadge.barColor}`}
                    style={{ width: `${hasAttempted ? Math.max(5, masteryPercent) : 0}%` }}
                  />
                </div>

                <div className="mt-3.5 flex items-center justify-between">
                  <Link
                    href={`/library?exam=${encodeURIComponent(targetExam)}`}
                    className="text-xs font-medium text-zinc-700 dark:text-white/70 hover:text-black dark:hover:text-white inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{hasAttempted ? "Practice Questions" : "Start Practice"}</span>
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
