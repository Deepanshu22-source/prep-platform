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
      const raw = localStorage.getItem("pp_last_practiced");
      if (raw) {
        const parsed: LastPracticedSession = JSON.parse(raw);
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

  if (!isHydrated || !session) return null;

  const solved = session.solved || 0;
  const total = session.totalCount || 475;
  const percentage = Math.min(100, Math.round((solved / total) * 100 * 10) / 10);
  const nextQNum = Math.min(total, (session.lastQuestionIndex || solved) + 1);

  const practiceUrl = session.chapterId
    ? `/exam?type=chapter&chapterId=${encodeURIComponent(session.chapterId)}&startIndex=${Math.max(0, nextQNum - 1)}`
    : `/library?exam=${encodeURIComponent(targetExam)}`;

  const libraryUrl = session.chapterId
    ? `/library?exam=${encodeURIComponent(targetExam)}&chapterId=${encodeURIComponent(session.chapterId)}`
    : `/library?exam=${encodeURIComponent(targetExam)}`;

  return (
    <div className="bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* Left: Topic Info */}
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
            <div className="w-48 bg-zinc-100 dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-500"
                style={{ width: `${Math.max(3, percentage)}%` }}
              />
            </div>
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              {solved} / {total} Qs ({percentage}%)
            </span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href={libraryUrl}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors inline-flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span>Chapter Index</span>
          </Link>

          <Link
            href={practiceUrl}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-colors inline-flex items-center gap-1.5"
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
