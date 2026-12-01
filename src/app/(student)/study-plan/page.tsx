"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Sparkles,
  CheckCircle2,
  Circle,
  BookOpen,
  Target,
  RotateCcw,
  SlidersHorizontal,
  ArrowRight,
  Layers,
  Loader2,
  X,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import type {
  PrepStage,
  ExamTimeline,
  ScoreBlocker,
  MockPreference,
  StudyPlannerIntake,
} from "@/lib/ai/studyPlannerEngine";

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

const STAGE_OPTIONS: Array<{ id: PrepStage; label: string; desc: string }> = [
  { id: "BEGINNER", label: "Starting Basics", desc: "<20% syllabus done" },
  { id: "BUILDING", label: "Building Base", desc: "20–50% done" },
  { id: "INTERMEDIATE", label: "Mid-Prep", desc: "50–80% • need speed" },
  { id: "REVISION", label: "Final Revision", desc: "80%+ • mock phase" },
];

const TIMELINE_OPTIONS: Array<{ id: ExamTimeline; label: string }> = [
  { id: "UNDER_30_DAYS", label: "< 30 Days (Crash)" },
  { id: "1_TO_3_MONTHS", label: "1 – 3 Months" },
  { id: "3_TO_6_MONTHS", label: "3 – 6 Months" },
  { id: "OVER_6_MONTHS", label: "6+ Months" },
];

const BLOCKER_OPTIONS: Array<{ id: ScoreBlocker; label: string; desc: string }> = [
  { id: "CONCEPTS", label: "Weak Concepts", desc: "Unsure how to start Qs" },
  { id: "SPEED", label: "Time Runs Out", desc: "Need <40s shortcuts" },
  { id: "ACCURACY_TRAPS", label: "Negative Marks", desc: "Silly & 50/50 traps" },
  { id: "RETENTION", label: "Forgetting Old Topics", desc: "Need spaced revision" },
];

const DAILY_TIME_OPTIONS = [
  { minutes: 60, label: "1 hr" },
  { minutes: 90, label: "1.5 hrs" },
  { minutes: 120, label: "2 hrs" },
  { minutes: 180, label: "3 hrs" },
  { minutes: 240, label: "4 hrs" },
  { minutes: 360, label: "6 hrs" },
];

const MOCK_OPTIONS: Array<{ id: MockPreference; label: string }> = [
  { id: "AUTO", label: "Smart Auto" },
  { id: "YES", label: "1 Mock / Wk" },
  { id: "TWO_PER_WEEK", label: "2 Mocks / Wk" },
  { id: "NO", label: "Skip Mocks (Topics Only)" },
];

const LANG_OPTIONS = [
  { id: "English", label: "English" },
  { id: "Hindi", label: "हिंदी" },
  { id: "Hinglish", label: "Hinglish" },
];

const INTAKE_STORAGE_PREFIX = "pp_planner_intake_v2_";

export default function StudyPlanPage() {
  const { targetExam, activeUserId } = useUser();

  const [plan, setPlan] = useState<StudyPlanRecord | null>(null);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showIntakeForm, setShowIntakeForm] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 6-Dimension Diagnostic Intake State
  const [prepStage, setPrepStage] = useState<PrepStage>("INTERMEDIATE");
  const [examTimeline, setExamTimeline] = useState<ExamTimeline>("1_TO_3_MONTHS");
  const [weakSubjects, setWeakSubjects] = useState<string[]>([]);
  const [strongSubjects, setStrongSubjects] = useState<string[]>([]);
  const [primaryBlocker, setPrimaryBlocker] = useState<ScoreBlocker>("CONCEPTS");
  const [dailyMinutes, setDailyMinutes] = useState<number>(120);
  const [mockPreference, setMockPreference] = useState<MockPreference>("AUTO");
  const [language, setLanguage] = useState<string>("English");

  // Restore saved diagnostic answers per exam from localStorage (₹0 cost)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${INTAKE_STORAGE_PREFIX}${targetExam}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StudyPlannerIntake>;
        if (parsed.prepStage) setPrepStage(parsed.prepStage);
        if (parsed.examTimeline) setExamTimeline(parsed.examTimeline);
        if (Array.isArray(parsed.weakSubjects)) setWeakSubjects(parsed.weakSubjects);
        if (Array.isArray(parsed.strongSubjects)) setStrongSubjects(parsed.strongSubjects);
        if (parsed.primaryBlocker) setPrimaryBlocker(parsed.primaryBlocker);
        if (parsed.dailyMinutes) setDailyMinutes(parsed.dailyMinutes);
        if (parsed.mockPreference) setMockPreference(parsed.mockPreference);
        if (parsed.language) setLanguage(parsed.language);
      } else {
        setWeakSubjects([]);
        setStrongSubjects([]);
      }
    } catch {}
  }, [targetExam]);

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
        if (Array.isArray(data.examSubjects)) {
          setExamSubjects(data.examSubjects);
        }
        if (data.success && data.plan) {
          setPlan(data.plan);
          setDailyMinutes(data.plan.dailyMinutes || 120);
          setLanguage(data.plan.language || "English");
          setShowIntakeForm(false);
        } else {
          setPlan(null);
          setShowIntakeForm(true);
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

  const toggleWeakSubject = (subj: string) => {
    setStrongSubjects((prev) => prev.filter((s) => s !== subj));
    setWeakSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const toggleStrongSubject = (subj: string) => {
    setWeakSubjects((prev) => prev.filter((s) => s !== subj));
    setStrongSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleGeneratePlan = async () => {
    if (!activeUserId || generating) return;
    setGenerating(true);
    setErrorMsg(null);

    const payload: StudyPlannerIntake = {
      prepStage,
      examTimeline,
      weakSubjects,
      strongSubjects,
      primaryBlocker,
      dailyMinutes,
      mockPreference,
      language,
    };

    try {
      localStorage.setItem(
        `${INTAKE_STORAGE_PREFIX}${targetExam}`,
        JSON.stringify(payload)
      );
    } catch {}

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          targetExam,
          ...payload,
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
      setShowIntakeForm(false);
    } catch {
      setErrorMsg("Network error while generating your study plan.");
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (taskId: string, nextCompleted: boolean) => {
    if (!plan || !activeUserId) return;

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
      if (!res.ok) throw new Error("Update failed");
    } catch {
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
    if (!plan?.tasks?.length) return { completed: 0, total: 0, pct: 0 };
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
      <div className="max-w-4xl mx-auto py-6 px-2 sm:px-4 space-y-4 animate-pulse">
        <div className="h-8 w-64 bg-zinc-200 dark:bg-white/10 rounded-xl" />
        <div className="h-64 w-full bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08]" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-2 sm:py-4 space-y-5 font-sans">
      {/* ── 1. HEADER ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white truncate">
              AI Personal Study Mentor
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              Tailored 7-day plan for{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">{targetExam}</strong>
            </p>
          </div>
        </div>

        {plan && !showIntakeForm && (
          <button
            type="button"
            onClick={() => setShowIntakeForm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#12131A] hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-500" />
            <span>Edit Answers &amp; Rebuild</span>
          </button>
        )}
      </div>

      {/* ── 2. 6-QUESTION CONVERSATIONAL MENTOR DIAGNOSTIC INTAKE (₹0 TOKEN COST!) ── */}
      {(showIntakeForm || !plan) && (
        <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/30 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.07]">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                Mentor Diagnostic Check-In
              </span>
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
                Answer 6 quick questions so I build the right plan for you
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Every choice directly adjusts your concept-to-PYQ ratio, subject priority, and mock frequency.
              </p>
            </div>

            {plan && (
              <button
                type="button"
                onClick={() => setShowIntakeForm(false)}
                aria-label="Close diagnostic form"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Q1: Current Preparation Stage */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-900 dark:text-white block">
              1. Where are you in your {targetExam} syllabus right now?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STAGE_OPTIONS.map((opt) => {
                const active = prepStage === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrepStage(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500/12 border-emerald-500/50 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/30"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-xs font-bold block">{opt.label}</span>
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block mt-0.5">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q2: Exam Window / Timeline */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-900 dark:text-white block">
              2. How much time is left until your exam?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TIMELINE_OPTIONS.map((opt) => {
                const active = examTimeline === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExamTimeline(opt.id)}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500/12 border-emerald-500/50 text-emerald-900 dark:text-emerald-200 font-bold"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q3: Weak & Strong Subjects (Dynamic from Real Exam Syllabus!) */}
          {examSubjects.length > 0 && (
            <div className="space-y-2.5">
              <div>
                <label className="text-xs font-bold text-zinc-900 dark:text-white block">
                  3. Which subject(s) feel toughest right now?{" "}
                  <span className="font-normal text-zinc-500">(Tap 1 or more — gets 60% priority)</span>
                </label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {examSubjects.map((subj) => {
                    const isWeak = weakSubjects.includes(subj);
                    return (
                      <button
                        key={`weak-${subj}`}
                        type="button"
                        onClick={() => toggleWeakSubject(subj)}
                        className={`px-3 py-1.5 rounded-full border text-xs transition-all cursor-pointer ${
                          isWeak
                            ? "bg-rose-500/15 border-rose-500/50 text-rose-800 dark:text-rose-200 font-bold"
                            : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {isWeak ? `🎯 Weak: ${subj}` : subj}
                      </button>
                    );
                  })}
                </div>
              </div>

              {examSubjects.length > 1 && (
                <div>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                    Optional — Any strong subject you only want light maintenance on?
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {examSubjects
                      .filter((s) => !weakSubjects.includes(s))
                      .map((subj) => {
                        const isStrong = strongSubjects.includes(subj);
                        return (
                          <button
                            key={`strong-${subj}`}
                            type="button"
                            onClick={() => toggleStrongSubject(subj)}
                            className={`px-2.5 py-1 rounded-full border text-[11px] transition-all cursor-pointer ${
                              isStrong
                                ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-800 dark:text-emerald-200 font-bold"
                                : "bg-transparent border-zinc-200 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400"
                            }`}
                          >
                            {isStrong ? `✓ Strong: ${subj}` : subj}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Q4: Biggest Score Blocker */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-900 dark:text-white block">
              4. What is holding your marks back the most?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BLOCKER_OPTIONS.map((opt) => {
                const active = primaryBlocker === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrimaryBlocker(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500/12 border-emerald-500/50 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/30"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <span className="text-xs font-bold block">{opt.label}</span>
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block mt-0.5">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Q5: Daily Time Budget & Weekly Mock Preference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-900 dark:text-white block">
                5. Realistic daily study hours?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {DAILY_TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setDailyMinutes(opt.minutes)}
                    className={`py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      dailyMinutes === opt.minutes
                        ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 border-zinc-900 dark:border-emerald-500 font-bold"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-900 dark:text-white block">
                6. Full-Length Shift Mocks &amp; Language
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MOCK_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMockPreference(m.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                      mockPreference === m.id
                        ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:text-emerald-200 font-bold"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                {LANG_OPTIONS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLanguage(l.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                      language === l.id
                        ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-zinc-900 dark:border-white font-bold"
                        : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            {plan && (
              <button
                type="button"
                onClick={() => setShowIntakeForm(false)}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={handleGeneratePlan}
              disabled={generating}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 text-white text-xs sm:text-sm font-bold shadow-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Designing Your Tailored 7-Day Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Build My Personalized 7-Day Plan →</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── 3. ACTIVE PERSONALIZED 7-DAY SCHEDULE ── */}
      {plan && !showIntakeForm && (
        <>
          {/* Profile Summary Chips + AI Mentor Strategy Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                Personal Mentor Strategy
              </span>
              <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-200">
                {progressStats.completed}/{progressStats.total} Done ({progressStats.pct}%)
              </span>
            </div>

            {/* Active Diagnostic Tags */}
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {STAGE_OPTIONS.find((s) => s.id === prepStage)?.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {TIMELINE_OPTIONS.find((t) => t.id === examTimeline)?.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {BLOCKER_OPTIONS.find((b) => b.id === primaryBlocker)?.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                {plan.dailyMinutes} mins/day
              </span>
              {weakSubjects.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300">
                  Focus: {weakSubjects.join(", ")}
                </span>
              )}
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
                  className={`px-3.5 py-2 rounded-xl border text-left shrink-0 transition-all cursor-pointer min-w-[100px] ${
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
                          active
                            ? "text-emerald-300 dark:text-zinc-950"
                            : "text-emerald-500"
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
                    {doneCount}/{dayTasks.length} blocks
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Task Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                {selectedDay === 0
                  ? "Today's Personalized Study Blocks"
                  : `Day ${selectedDay + 1} Study Blocks`}
              </h2>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                Total: <strong>{activeDayMinutes} mins</strong>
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
                        className={`text-sm sm:text-[15px] font-bold leading-snug ${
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
