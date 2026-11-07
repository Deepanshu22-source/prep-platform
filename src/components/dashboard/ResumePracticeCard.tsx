"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play, BookOpen, Layers, CheckCircle2, Sparkles, Compass } from "lucide-react";
import { motion } from "framer-motion";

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
      // 1. Try reading the exact last practiced session
      const raw = localStorage.getItem("pp_last_practiced");
      if (raw) {
        const parsed: LastPracticedSession = JSON.parse(raw);
        // Refresh with latest chapter ledger if available
        if (parsed.chapterId) {
          const rawP = localStorage.getItem(`pp_ch_progress_${parsed.chapterId}`);
          if (rawP) {
            const prog = JSON.parse(rawP);
            parsed.solved = prog.solved || parsed.solved || 0;
            if (prog.lastQuestionIndex) {
              parsed.lastQuestionIndex = prog.lastQuestionIndex;
            }
          }
        }
        setSession(parsed);
        setIsHydrated(true);
        return;
      }

      // 2. Fall back to analytics upNext if available
      if (upNextFromAnalytics?.chapter) {
        setSession({
          examName: targetExam,
          type: "chapter",
          chapterId: upNextFromAnalytics.chapterId || "",
          chapterName: upNextFromAnalytics.chapter,
          subjectName: upNextFromAnalytics.subject || "Quantitative Aptitude",
          totalCount: 475,
          solved: 15,
          lastQuestionIndex: 16,
          timestamp: Date.now(),
        });
        setIsHydrated(true);
        return;
      }

      // 3. Fallback default for SSC CGL or target exam
      setSession({
        examName: targetExam,
        type: "chapter",
        chapterId: "",
        chapterName: "Profit, Loss & Discount",
        subjectName: "Quantitative Aptitude",
        totalCount: 475,
        solved: 15,
        lastQuestionIndex: 16,
        timestamp: Date.now(),
      });
      setIsHydrated(true);
    } catch {
      setIsHydrated(true);
    }
  }, [targetExam, upNextFromAnalytics]);

  if (!isHydrated || !session) {
    return (
      <div className="h-[148px] rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] p-6 shadow-xs animate-pulse" />
    );
  }

  const solved = session.solved || 0;
  const total = session.totalCount || 475;
  const percentage = Math.min(100, Math.round((solved / total) * 100 * 10) / 10);
  const nextQNum = Math.min(total, (session.lastQuestionIndex || solved) + 1);
  const remaining = Math.max(0, total - solved);

  const practiceUrl = session.chapterId
    ? `/exam?type=chapter&chapterId=${encodeURIComponent(session.chapterId)}&startIndex=${Math.max(0, nextQNum - 1)}`
    : `/library?exam=${encodeURIComponent(targetExam)}`;

  const libraryUrl = session.chapterId
    ? `/library?exam=${encodeURIComponent(targetExam)}&chapterId=${encodeURIComponent(session.chapterId)}`
    : `/library?exam=${encodeURIComponent(targetExam)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-500/[0.05] via-indigo-500/[0.03] to-emerald-500/[0.04] dark:from-blue-950/25 dark:via-indigo-950/20 dark:to-emerald-950/15 border border-blue-500/20 dark:border-blue-500/30 p-5 sm:p-6 shadow-xs"
    >
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
        
        {/* Left Info Column */}
        <div className="space-y-2.5 flex-1 min-w-0">
          
          {/* Metadata Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/25 text-[11px] font-mono font-bold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              Resume Practice
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {session.subjectName}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              {session.examName || targetExam}
            </span>
          </div>

          {/* Chapter Title */}
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white tracking-tight truncate">
              {session.chapterName}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {solved > 0
                ? `${solved} of ${total} questions completed • ${remaining} remaining in this topic`
                : `Start practicing official PYQ shift questions for this chapter`}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="max-w-md space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-600 dark:text-zinc-400 font-semibold">
                Progress: {solved} / {total} Qs
              </span>
              <span className="text-blue-600 dark:text-blue-400 font-bold">
                {percentage}%
              </span>
            </div>
            <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                style={{ width: `${Math.max(3, percentage)}%` }}
              />
            </div>
          </div>

        </div>

        {/* Right Action Buttons */}
        <div className="flex sm:flex-col md:flex-row items-center gap-2.5 shrink-0 pt-2 md:pt-0">
          <Link
            href={practiceUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume (Q#{nextQNum})</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href={libraryUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white dark:bg-white/[0.06] hover:bg-zinc-50 dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4 text-zinc-400" />
            <span>Chapter Index</span>
          </Link>
        </div>

      </div>
    </motion.div>
  );
}
