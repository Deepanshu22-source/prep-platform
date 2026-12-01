"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  CalendarCheck,
  BarChart2,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

interface AiCopilotLoopCardProps {
  activeUserId: string;
  targetExam: string;
}

export default function AiCopilotLoopCard({
  activeUserId,
  targetExam,
}: AiCopilotLoopCardProps) {
  const [nextTask, setNextTask] = useState<{
    title: string;
    allocatedMinutes: number;
    actionUrl: string;
    completedCount: number;
    totalToday: number;
  } | null>(null);

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;

    fetch(
      `/api/ai/study-plan?targetExam=${encodeURIComponent(
        targetExam
      )}&guestId=${encodeURIComponent(activeUserId)}`,
      { headers: { "x-guest-uid": activeUserId } }
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.plan?.tasks?.length) {
          const todayTasks = data.plan.tasks.filter(
            (t: any) => t.dayOffset === 0
          );
          const pending =
            todayTasks.find((t: any) => !t.completed) || todayTasks[0];
          if (pending) {
            setNextTask({
              title: pending.title,
              allocatedMinutes: pending.allocatedMinutes,
              actionUrl: pending.actionUrl,
              completedCount: todayTasks.filter((t: any) => t.completed).length,
              totalToday: todayTasks.length,
            });
          } else {
            setNextTask(null);
          }
        } else {
          setNextTask(null);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeUserId, targetExam]);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 shadow-2xs space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
            AI Exam Copilot
          </span>
        </div>

        {nextTask ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Today&apos;s Plan: {nextTask.completedCount}/{nextTask.totalToday} done
          </span>
        ) : (
          <span className="text-[11px] font-mono text-zinc-400">
            Tutor • Analyst • Adaptive Plan
          </span>
        )}
      </div>

      {/* Connected 3-System Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Link
          href="/tutor"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
              Ask AI Tutor (PYQ RAG)
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Concepts & 30s shortcuts in EN/HI
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href={nextTask ? nextTask.actionUrl : "/study-plan"}
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2 min-h-[56px]"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-zinc-900 dark:text-white flex items-start gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span className="line-clamp-2 leading-snug">
                {nextTask ? nextTask.title : "Generate 7-Day Study Plan"}
              </span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {nextTask
                ? `${nextTask.allocatedMinutes}m scheduled • /study-plan`
                : `Daily adaptive schedule for ${targetExam}`}
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href="/analytics"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1">
              <BarChart2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>AI Performance Analyst</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Weak-topic & negative-mark audit
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
