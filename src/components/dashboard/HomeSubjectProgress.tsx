"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { MarksComparativeAnalyticsResult, SubjectProgressItem } from "@/actions/analytics";

interface Props {
  targetExam: string;
  data: MarksComparativeAnalyticsResult | null;
  isLoading?: boolean;
}

export default function HomeSubjectProgress({ targetExam, data, isLoading }: Props) {
  if (isLoading && !data) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs animate-pulse h-48" />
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
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight">
            Your Progress
          </h2>
          <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
            • {overall.totalShifts} Shifts ({overall.totalBankQuestions.toLocaleString()} Qs)
          </span>
        </div>

        <Link
          href="/analytics"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
        >
          <span>Detailed Analysis</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Main Grid: Overall % on left, Subject bars on right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        
        {/* Left: Overall Percentage */}
        <div className="md:col-span-3 flex flex-col justify-center border-b md:border-b-0 md:border-r border-zinc-100 dark:border-white/[0.06] pb-4 md:pb-0 md:pr-6">
          <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight">
            {overall.percentage.toFixed(2)}%
          </div>
          <span className="text-[11px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mt-1 font-mono">
            OVERALL
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
            {overall.totalAttempted.toLocaleString()} / {overall.totalBankQuestions.toLocaleString()} Qs Solved
          </span>
        </div>

        {/* Right: Subject Bars in a 2x2 Clean Grid */}
        <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
          {subjects.map((sub: SubjectProgressItem) => {
            const isAttempted = sub.attempted > 0;
            const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}&subject=${encodeURIComponent(sub.name)}`;

            return (
              <Link
                key={sub.id || sub.name}
                href={libraryUrl}
                className="group block space-y-1.5 hover:opacity-80 transition-opacity"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {sub.name}
                  </span>
                  <span className="font-mono text-zinc-500 dark:text-zinc-400 shrink-0 ml-2">
                    {sub.attempted.toLocaleString()} / {sub.total.toLocaleString()}
                  </span>
                </div>

                <div className="w-full bg-zinc-100 dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${isAttempted ? Math.max(3, sub.percentage) : 0}%`,
                      backgroundColor: sub.color,
                    }}
                  />
                </div>
              </Link>
            );
          })}
        </div>

      </div>

    </div>
  );
}
