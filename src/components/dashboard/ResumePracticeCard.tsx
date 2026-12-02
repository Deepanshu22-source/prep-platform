"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play, Layers } from "lucide-react";

export interface LastPracticedSession {
  examName: string;
  type?: string;
  chapterId: string;
  chapterName: string;
  subjectName: string;
  subjectId?: string;
  totalCount: number;
  solved: number;
  lastQuestionIndex: number;
  timestamp: number;
}

interface ResumePracticeCardProps {
  targetExam: string;
  upNextFromAnalytics?: {
    subject: string;
    chapter: string;
    chapterId?: string;
    subjectId?: string;
    totalInChapter?: number;
    solvedInChapter?: number;
  } | null;
}

export default function ResumePracticeCard({
  targetExam,
  upNextFromAnalytics,
}: ResumePracticeCardProps) {
  const [session, setSession] = useState<LastPracticedSession | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      // 1. Try reading the real last practiced session from local storage ledger (strictly matching targetExam!)
      const raw = localStorage.getItem("pp_last_practiced");
      if (raw) {
        const parsed: LastPracticedSession = JSON.parse(raw);
        if (parsed.chapterId && (!parsed.examName || parsed.examName === targetExam)) {
          const rawP = localStorage.getItem(`pp_ch_progress_${parsed.chapterId}`);
          if (rawP) {
            const prog = JSON.parse(rawP);
            parsed.solved = typeof prog.solved === "number" ? prog.solved : parsed.solved;
            if (typeof prog.lastQuestionIndex === "number") {
              parsed.lastQuestionIndex = prog.lastQuestionIndex;
            }
          }
          setSession(parsed);
          setIsHydrated(true);
          return;
        }
      }

      // 2. Use real database analytics "upNext"
      if (upNextFromAnalytics && upNextFromAnalytics.chapterId) {
        setSession({
          examName: targetExam,
          type: "chapter",
          chapterId: upNextFromAnalytics.chapterId,
          chapterName: upNextFromAnalytics.chapter,
          subjectName: upNextFromAnalytics.subject,
          totalCount: upNextFromAnalytics.totalInChapter || 0,
          solved: upNextFromAnalytics.solvedInChapter || 0,
          lastQuestionIndex: upNextFromAnalytics.solvedInChapter || 0,
          timestamp: Date.now(),
        });
        setIsHydrated(true);
        return;
      }

      setSession(null);
      setIsHydrated(true);
    } catch {
      setIsHydrated(true);
    }
  }, [targetExam, upNextFromAnalytics]);

  if (!isHydrated) {
    return (
      <div className="h-24 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs animate-pulse" />
    );
  }

  // If no practice session exists yet in DB or localStorage
  if (!session || !session.chapterId) {
    const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}`;
    return (
      <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Start Your Preparation
          </span>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white mt-0.5">
            Begin Chapter Practice for {targetExam}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Select any chapter from the syllabus library to start solving authentic shift questions.
          </p>
        </div>
        <Link
          href={libraryUrl}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Explore Chapters</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  const solved = session.solved || 0;
  const total = session.totalCount || 0;
  const percentage = total > 0 ? Math.min(100, Math.round((solved / total) * 100 * 10) / 10) : 0;
  const baseZeroBasedIdx =
    typeof session.lastQuestionIndex === "number" && session.lastQuestionIndex >= 0
      ? session.lastQuestionIndex
      : solved;
  const nextQNum = total > 0 ? Math.min(total, Math.max(1, baseZeroBasedIdx + 1)) : 1;

  const practiceUrl = `/exam?type=chapter&chapterId=${encodeURIComponent(session.chapterId)}&exam=${encodeURIComponent(targetExam)}&startIndex=${Math.max(0, nextQNum - 1)}`;
  const libraryUrl = `/library?exam=${encodeURIComponent(targetExam)}&chapterId=${encodeURIComponent(session.chapterId)}`;

  return (
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        
        {/* Left: Real Topic Info from DB */}
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Continue Practice
            </span>
            <span>•</span>
            <span className="truncate">{session.subjectName}</span>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white tracking-tight truncate">
            {session.chapterName}
          </h2>

          <div className="flex items-center gap-3 pt-0.5">
            <div className="w-32 sm:w-48 bg-zinc-100 dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden shrink-0">
              <div
                className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-500"
                style={{ width: `${Math.max(3, percentage)}%` }}
              />
            </div>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
              {solved} / {total} Qs ({percentage}%)
            </span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          <Link
            href={libraryUrl}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors inline-flex items-center gap-1 shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden xs:inline">Chapter</span> Index
          </Link>

          <Link
            href={practiceUrl}
            className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Resume (Q#{nextQNum})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
}
