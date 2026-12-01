"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  Circle,
  BookOpen,
  Target,
  RotateCcw,
  RefreshCw,
  ArrowRight,
  Layers,
  Loader2,
} from "lucide-react";
import { useUser } from "@/context/UserContext";

interface StudyPlanTaskItem {
  id: string;
  dayOffset: number;
  subjectName: string;
  chapterId: string | null;
  chapterName: string;
  taskType: "LEARN" | "PRACTICE" | "REVISION" | "MOCK" | string;
  title: string;
  reason: string | null;
  priorityScore: number;
  allocatedMinutes: number;
  questionCount: number;
  actionUrl: string;
  completed: boolean;
}

interface StudyPlanRecord {
  id: string;
  targetExam: string;
  dailyMinutes: number;
  examDate: string | null;
  language: string;
  aiSummary: string | null;
  createdAt: string;
  tasks: StudyPlanTaskItem[];
}

const DAILY_TIME_OPTIONS = [
  { minutes: 60, label: "1 hr / day" },
  { minutes: 120, label: "2 hrs / day" },
  { minutes: 180, label: "3 hrs / day" },
  { minutes: 240, label: "4 hrs / day" },
];

const LANG_OPTIONS = [
  { id: "English", label: "English" },
  { id: "Hindi", label: "हिंदी" },
  { id: "Hinglish", label: "Hinglish" },
];

export default function StudyPlanPage() {
  const { targetExam, activeUserId } = useUser();

  const [plan, setPlan] = useState<StudyPlanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(0);

  const [dailyMinutes, setDailyMinutes] = useState<number>(120);
  const [language, setLanguage] = useState<string>("English");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    setLoading(true);

    fetch(
      `/api/ai/study-plan?targetExam=${encodeURIComponent(
        targetExam
      )}&guestId=${encodeURIComponent(activeUserId)}`,
      { headers: { "x-guest-uid": activeUserId } }
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.plan) {
          setPlan(data.plan);
          setDailyMinutes(data.plan.dailyMinutes || 120);
          setLanguage(data.plan.language || "English");
        } else {
          setPlan(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUserId, targetExam]);

  const handleGeneratePlan = async () => {
    if (!activeUserId || generating) return;
    setGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          targetExam,
          dailyMinutes,
          language,
          guestId: activeUserId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Could not generate study plan.");
        return;
      }
      setPlan(data.plan);
      setSelectedDay(0);
    } catch {
      setErrorMsg("Network error while generating your study plan.");
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (taskId: string, nextCompleted: boolean) => {
    if (!plan || !activeUserId) return;

    // Optimistic UI update
    setPlan((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, completed: nextCompleted } : t
            ),
          }
        : prev
    );

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          taskId,
          completed: nextCompleted,
          guestId: activeUserId,
        }),
      });
      if (!res.ok) {
        throw new Error("Update failed");
      }
    } catch {
      // Revert on failure
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === taskId ? { ...t, completed: !nextCompleted } : t
              ),
            }
          : prev
      );
    }
  };

  const progressStats = useMemo(() => {
    if (!plan?.tasks?.length) {
      return { completed: 0, total: 0, pct: 0 };
    }
    const total = plan.tasks.length;
    const completed = plan.tasks.filter((t) => t.completed).length;
    return {
      completed,
      total,
      pct: Math.round((completed / total) * 100),
    };
  }, [plan]);

  const activeDayTasks = useMemo(() => {
    if (!plan?.tasks) return [];
    return plan.tasks.filter((t) => t.dayOffset === selectedDay);
  }, [plan, selectedDay]);

  const activeDayMinutes = useMemo(
    () => activeDayTasks.reduce((acc, t) => acc + t.allocatedMinutes, 0),
    [activeDayTasks]
  );

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-6 px-2 sm:px-4 space-y-4 animate-pulse">
        <div className="h-8 w-64 bg-zinc-200 dark:bg-white/10 rounded-xl" />
        <div className="h-32 w-full bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08]" />
        <div className="h-64 w-full bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08]" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-2 sm:py-4 space-y-5 font-sans">
      {/* ── 1. HEADER & ADAPTIVE CONTROLS ── */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-zinc-900 dark:text-white">
                  AI Personal Study Plan
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                  Adaptive 7-Day Loop
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Weighted by your real accuracy, PYQ chapter weightage, and spaced-repetition recency for{" "}
                <strong className="text-zinc-800 dark:text-zinc-200">{targetExam}</strong>.
              </p>
            </div>
          </div>

          <Link
            href="/analytics"
            className="self-start sm:self-center text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>View Performance Analyst</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Time Budget + Language + Generate Bar */}
        <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              Daily Budget:
            </span>
            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-white/[0.05] p-1 rounded-xl border border-zinc-200 dark:border-white/[0.08]">
              {DAILY_TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => setDailyMinutes(opt.minutes)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    dailyMinutes === opt.minutes
                      ? "bg-white dark:bg-emerald-500 text-zinc-950 dark:text-zinc-950 font-bold shadow-2xs"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-white/[0.05] p-1 rounded-xl border border-zinc-200 dark:border-white/[0.08]">
              {LANG_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLanguage(l.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    language === l.id
                      ? "bg-white dark:bg-[#1E2233] text-zinc-950 dark:text-white font-bold shadow-2xs"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleGeneratePlan}
            disabled={generating}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 text-white text-xs font-bold shadow-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Building 7-Day Plan...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{plan ? "Regenerate Plan" : "Generate My 7-Day Plan"}</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
      </div>

      {/* ── 2. EMPTY STATE OR ACTIVE 7-DAY SCHEDULE ── */}
      {!plan ? (
        <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
              Ready to build your personalized {targetExam} roadmap
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Select your daily study budget above and tap{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">
                Generate My 7-Day Plan
              </strong>
              . Every day mixes AI Tutor concept sessions, high-weightage PYQ sprints, and mistake revision.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGeneratePlan}
            disabled={generating}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? "Generating..." : "Generate My 7-Day Plan"}</span>
          </button>
        </div>
      ) : (
        <>
          {/* AI Coach Strategy Summary + Weekly Completion Bar */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                AI Study Coach Brief
              </span>
              <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-200">
                {progressStats.completed}/{progressStats.total} Tasks Done ({progressStats.pct}%)
              </span>
            </div>

            {plan.aiSummary && (
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
                {plan.aiSummary}
              </p>
            )}

            <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${Math.max(3, progressStats.pct)}%` }}
              />
            </div>
          </div>

          {/* 7-Day Selector Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 7 }, (_, dayIdx) => {
              const dayTasks = plan.tasks.filter((t) => t.dayOffset === dayIdx);
              const doneCount = dayTasks.filter((t) => t.completed).length;
              const allDone = dayTasks.length > 0 && doneCount === dayTasks.length;
              const active = selectedDay === dayIdx;

              return (
                <button
                  key={dayIdx}
                  type="button"
                  onClick={() => setSelectedDay(dayIdx)}
                  className={`px-3.5 py-2 rounded-xl border text-left shrink-0 transition-all cursor-pointer min-w-[104px] ${
                    active
                      ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 border-zinc-900 dark:border-emerald-500 font-bold shadow-xs"
                      : "bg-white dark:bg-[#12131A] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {dayIdx === 0 ? "Today" : `Day ${dayIdx + 1}`}
                    </span>
                    {allDone && (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          active ? "text-emerald-300 dark:text-zinc-950" : "text-emerald-500"
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-mono block mt-0.5 ${
                      active
                        ? "text-zinc-300 dark:text-zinc-900"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    {doneCount}/{dayTasks.length} tasks
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Task Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                {selectedDay === 0 ? "Today's Study Blocks" : `Day ${selectedDay + 1} Study Blocks`}
              </h2>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                Total Scheduled: <strong>{activeDayMinutes} mins</strong>
              </span>
            </div>

            {activeDayTasks.map((task) => {
              const badgeStyle =
                task.taskType === "LEARN"
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                  : task.taskType === "MOCK"
                  ? "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25"
                  : task.taskType === "REVISION"
                  ? "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25"
                  : "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25";

              const TaskIcon =
                task.taskType === "LEARN"
                  ? BookOpen
                  : task.taskType === "MOCK"
                  ? Layers
                  : task.taskType === "REVISION"
                  ? RotateCcw
                  : Target;

              return (
                <div
                  key={task.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                    task.completed
                      ? "bg-zinc-50/80 dark:bg-white/[0.02] border-emerald-500/30 opacity-80"
                      : "bg-white dark:bg-[#12131A] border-zinc-200/80 dark:border-white/[0.08] shadow-2xs"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task.id, !task.completed)}
                      aria-label={
                        task.completed ? "Mark task incomplete" : "Mark task completed"
                      }
                      className="mt-0.5 text-zinc-400 hover:text-emerald-500 transition-colors cursor-pointer shrink-0"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${badgeStyle}`}
                        >
                          <TaskIcon className="w-3 h-3" />
                          {task.taskType}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                          {task.subjectName}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">•</span>
                        <span className="text-[11px] font-mono font-bold text-zinc-700 dark:text-zinc-300">
                          {task.allocatedMinutes}m
                        </span>
                      </div>

                      <h3
                        className={`text-sm sm:text-[15px] font-bold ${
                          task.completed
                            ? "line-through text-zinc-500 dark:text-zinc-400"
                            : "text-zinc-900 dark:text-white"
                        }`}
                      >
                        {task.title}
                      </h3>

                      {task.reason && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {task.reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0 pl-8 sm:pl-0">
                    <Link
                      href={task.actionUrl}
                      className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <span>
                        {task.taskType === "LEARN"
                          ? "Open AI Tutor"
                          : task.taskType === "MOCK"
                          ? "Pick Shift"
                          : "Start Practice"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
