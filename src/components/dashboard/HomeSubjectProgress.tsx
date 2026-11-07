"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BarChart2, BookOpen, Calculator, Binary, Compass, Languages, ChevronRight } from "lucide-react";
import type { MarksComparativeAnalyticsResult, SubjectProgressItem } from "@/actions/analytics";

interface Props {
  targetExam: string;
  data: MarksComparativeAnalyticsResult | null;
  isLoading?: boolean;
}

// Icon mapper for subject names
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
  return Compass;
}

export default function HomeSubjectProgress({ targetExam, data, isLoading }: Props) {
  if (isLoading && !data) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs animate-pulse">
        <div className="flex items-center justify-between mb-6">
          <div className="w-48 h-6 bg-zinc-200 dark:bg-white/[0.06] rounded" />
          <div className="w-32 h-4 bg-zinc-200 dark:bg-white/[0.06] rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-zinc-100 dark:bg-white/[0.03] rounded-xl p-4" />
          ))}
        </div>
      </div>
    );
  }

  const overall = data?.overall || {
    totalAttempted: 15,
    totalBankQuestions: 20200,
    totalShifts: 202,
    percentage: 0.07,
  };

  const subjects = data?.subjects && data.subjects.length > 0
    ? data.subjects
    : [
        { id: "1", name: "Quantitative Aptitude", attempted: 15, total: 5050, percentage: 0.3, accuracy: 40, color: "#F97316" },
        { id: "2", name: "General Intelligence and Reasoning", attempted: 0, total: 5050, percentage: 0, accuracy: 0, color: "#10B981" },
        { id: "3", name: "General Awareness", attempted: 0, total: 5050, percentage: 0, accuracy: 0, color: "#8B5CF6" },
        { id: "4", name: "English Comprehension", attempted: 0, total: 5050, percentage: 0, accuracy: 0, color: "#3B82F6" },
      ];

  return (
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
              Subject Mastery & Syllabus Progress
            </h2>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Real-time calibration across {overall.totalShifts} official shifts ({overall.totalBankQuestions.toLocaleString()} Qs)
          </p>
        </div>

        <Link
          href="/analytics"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors shrink-0"
        >
          <span>View Detailed Analysis & Pacing</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Main Grid: Overall Banner + 4 Subject Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        
        {/* Left Column: Overall Completion Pill */}
        <div className="lg:col-span-3 flex flex-col items-center justify-center p-5 rounded-2xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.06] text-center">
          <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight">
            {overall.percentage.toFixed(2)}%
          </div>
          <span className="text-[11px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mt-1 font-mono">
            OVERALL SYLLABUS
          </span>
          <span className="text-xs text-zinc-600 dark:text-zinc-400 mt-2 font-mono font-medium">
            {overall.totalAttempted.toLocaleString()} / {overall.totalBankQuestions.toLocaleString()} Qs Solved
          </span>
          <div className="w-full bg-zinc-200 dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden mt-3">
            <div
              className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-500"
              style={{ width: `${Math.max(2, overall.percentage)}%` }}
            />
          </div>
        </div>

        {/* Right Column: 4 Subject Progress Cards */}
        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {subjects.map((sub: SubjectProgressItem) => {
            const Icon = getSubjectIcon(sub.name);
            const isAttempted = sub.attempted > 0;
            const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}&subject=${encodeURIComponent(sub.name)}`;

            return (
              <Link
                key={sub.id || sub.name}
                href={libraryUrl}
                className="group block p-4 rounded-xl bg-zinc-50/60 dark:bg-white/[0.02] hover:bg-zinc-100/70 dark:hover:bg-white/[0.05] border border-zinc-200/60 dark:border-white/[0.06] hover:border-zinc-300 dark:hover:border-white/20 transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: `${sub.color}15`,
                        borderColor: `${sub.color}30`,
                        color: sub.color,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {sub.name}
                      </h3>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                        {sub.attempted.toLocaleString()} / {sub.total.toLocaleString()} Qs
                      </span>
                    </div>
                  </div>

                  <span className="text-xs font-mono font-bold shrink-0 text-zinc-700 dark:text-zinc-300">
                    {sub.percentage > 0 ? `${sub.percentage}%` : "0%"}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-zinc-200/80 dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${isAttempted ? Math.max(3, sub.percentage) : 0}%`,
                      backgroundColor: sub.color,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500 mt-2 font-medium">
                  <span>{isAttempted ? `${sub.accuracy}% Accuracy` : "Not Started"}</span>
                  <span className="inline-flex items-center gap-0.5 text-zinc-600 dark:text-zinc-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    Practice
                    <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

      </div>

    </div>
  );
}
