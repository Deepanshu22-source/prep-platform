"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ShieldCheck,
  CalendarCheck,
  BarChart2,
  ArrowRight,
  CheckCircle2,
  Volume2,
  Square,
  Globe,
} from "lucide-react";
import {
  INDIC_LANGUAGES,
  buildDailyBriefScript,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
} from "@/lib/ai/speechClient";

interface AiCopilotLoopCardProps {
  activeUserId: string;
  targetExam: string;
  urgentNoticeTitle?: string | null;
}

export default function AiCopilotLoopCard({
  activeUserId,
  targetExam,
  urgentNoticeTitle = null,
}: AiCopilotLoopCardProps) {
  const [nextTask, setNextTask] = useState<{
    title: string;
    allocatedMinutes: number;
    actionUrl: string;
    completedCount: number;
    totalToday: number;
  } | null>(null);
  const [playingBrief, setPlayingBrief] = useState(false);
  const [briefLang, setBriefLang] = useState<TutorLanguage>("English");

  useEffect(() => {
    setBriefLang(getSavedTutorLanguage());
    return () => {
      stopActiveSpeech();
    };
  }, []);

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
          const createdMs = data.plan.createdAt
            ? new Date(data.plan.createdAt).getTime()
            : Date.now();
          const todayDayOffset = Math.min(
            6,
            Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000))
          );
          const todayTasks = data.plan.tasks.filter(
            (t: any) => t.dayOffset === todayDayOffset
          );
          const pending =
            todayTasks.find((t: any) => !t.completed) || todayTasks[0];
          if (pending) {
            const rawUrl = String(pending.actionUrl || "/study-plan");
            const sep = rawUrl.includes("?") ? "&" : "?";
            const trackedUrl = rawUrl.includes("planTaskId=")
              ? rawUrl
              : `${rawUrl}${sep}planTaskId=${encodeURIComponent(
                  pending.id
                )}&targetCount=${pending.questionCount || 15}`;
            setNextTask({
              title: pending.title,
              allocatedMinutes: pending.allocatedMinutes,
              actionUrl: trackedUrl,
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

  const handleToggleDailyBrief = async () => {
    if (playingBrief) {
      stopActiveSpeech();
      setPlayingBrief(false);
      return;
    }

    const lang = normalizeTutorLanguage(briefLang);

    const script = buildDailyBriefScript({
      language: lang,
      targetExam,
      nextTaskTitle: nextTask?.title || null,
      allocatedMinutes: nextTask?.allocatedMinutes || null,
      completedCount: nextTask?.completedCount,
      totalToday: nextTask?.totalToday,
      urgentNoticeTitle,
    });

    setPlayingBrief(true);
    await speakVernacularText({
      text: script,
      language: lang,
      pace: 1.05,
      guestId: activeUserId,
      onEnd: () => setPlayingBrief(false),
    });
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 shadow-2xs space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
            AI Copilot
          </span>
        </div>

        <div className="flex items-center gap-2">
          {nextTask && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {nextTask.completedCount}/{nextTask.totalToday} done
            </span>
          )}

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[10.5px] font-bold text-zinc-700 dark:text-zinc-200">
            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <select
              aria-label="Daily voice briefing language"
              value={briefLang}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                stopActiveSpeech();
                setPlayingBrief(false);
                setBriefLang(next);
                setSavedTutorLanguage(next);
              }}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleToggleDailyBrief}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
              playingBrief
                ? "bg-emerald-500 text-zinc-950 border-emerald-500"
                : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/30"
            }`}
          >
            {playingBrief ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>Brief</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Centered 4-System AI Copilot Hub */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Link
          href="/tutor"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">AI Tutor</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Voice &amp; PYQ doubts
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href="/exam-guide"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">Exam Guide</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Eligibility &amp; forms
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href={nextTask ? nextTask.actionUrl : "/study-plan"}
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 truncate">
              <CalendarCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                {nextTask ? nextTask.title : "Study Plan"}
              </span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {nextTask
                ? `${nextTask.allocatedMinutes}m today`
                : "7-day schedule"}
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href="/analytics"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <BarChart2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">Mistake Audit</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Accuracy &amp; cutoff
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
