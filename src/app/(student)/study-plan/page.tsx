"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Sparkles,
  CheckCircle2,
  Circle,
  BookOpen,
  Target,
  RotateCcw,
  ArrowRight,
  ArrowUp,
  Layers,
  Loader2,
  MessageSquare,
  X,
  Check,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import AiMarkdown from "@/components/ai/AiMarkdown";
import type { StudyPlannerIntake } from "@/lib/ai/studyPlannerEngine";
import {
  createInitialMentorDraft,
  finalizeDraftToIntake,
  getMentorPromptForStep,
  getNextMentorStep,
  getWelcomeMentorPrompt,
  processStudentTurn,
  type MentorLanguage,
  type MentorQuickChip,
  type MentorSessionDraft,
  type MentorStepId,
} from "@/lib/ai/conversationalMentorFlow";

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

interface MentorChatBubble {
  id: string;
  role: "mentor" | "user";
  markdown: string;
  isPlanReveal?: boolean;
}

const LANG_OPTIONS: Array<{ id: MentorLanguage; shortLabel: string }> = [
  { id: "English", shortLabel: "EN" },
  { id: "Hindi", shortLabel: "हिं" },
  { id: "Hinglish", shortLabel: "Hinglish" },
];

const INTAKE_STORAGE_PREFIX = "pp_planner_intake_v2_";

function parsePlanSummaryAndIntake(rawSummary: string | null | undefined): {
  cleanSummary: string | null;
  embeddedIntake: Partial<StudyPlannerIntake> | null;
} {
  if (!rawSummary) return { cleanSummary: null, embeddedIntake: null };
  const match = rawSummary.match(/<!--INTAKE:([\s\S]*?)-->/);
  let embeddedIntake: Partial<StudyPlannerIntake> | null = null;
  if (match && match[1]) {
    try {
      embeddedIntake = JSON.parse(match[1]);
    } catch {}
  }
  const cleanSummary = rawSummary.replace(/\s*<!--INTAKE:[\s\S]*?-->\s*/g, "").trim();
  return { cleanSummary: cleanSummary || null, embeddedIntake };
}

function getTodayOffsetFromCreatedAt(createdAt?: string | null): number {
  if (!createdAt) return 0;
  const ms = new Date(createdAt).getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.min(6, Math.max(0, Math.floor((Date.now() - ms) / 86_400_000)));
}

const STAGE_LABELS: Record<string, string> = {
  BEGINNER: "Starting Basics",
  BUILDING: "Building Base",
  INTERMEDIATE: "Mid-Prep",
  REVISION: "Final Revision",
};

const TIMELINE_LABELS: Record<string, string> = {
  UNDER_30_DAYS: "< 30 Days",
  "1_TO_3_MONTHS": "1–3 Months",
  "3_TO_6_MONTHS": "3–6 Months",
  OVER_6_MONTHS: "6+ Months",
};

const BLOCKER_LABELS: Record<string, string> = {
  CONCEPTS: "Concept Clarity",
  SPEED: "Speed (<40s/Q)",
  ACCURACY_TRAPS: "Anti-Negative Traps",
  RETENTION: "Spaced Retention",
};

export default function StudyPlanPage() {
  const { targetExam, activeUserId } = useUser();

  const [plan, setPlan] = useState<StudyPlanRecord | null>(null);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatMode, setChatMode] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [savedIntake, setSavedIntake] = useState<Partial<StudyPlannerIntake>>({});

  // 1-by-1 Conversational Mentor State
  const [language, setLanguage] = useState<MentorLanguage>("English");
  const [draft, setDraft] = useState<MentorSessionDraft>(() =>
    createInitialMentorDraft("English", false)
  );
  const [currentStep, setCurrentStep] = useState<MentorStepId>("IDLE_GREETING");
  const [bubbles, setBubbles] = useState<MentorChatBubble[]>([]);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");
  const [mentorTyping, setMentorTyping] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const rawLang = localStorage.getItem("pp_ai_lang");
      if (rawLang === "Hindi" || rawLang === "Bhojpuri" || rawLang === "Marathi") {
        setLanguage("Hindi");
      } else if (rawLang === "Hinglish") {
        setLanguage("Hinglish");
      } else if (rawLang === "English") {
        setLanguage("English");
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${INTAKE_STORAGE_PREFIX}${targetExam}`);
      if (raw) {
        setSavedIntake(JSON.parse(raw));
      } else {
        setSavedIntake({});
      }
    } catch {
      setSavedIntake({});
    }
  }, [targetExam]);

  const initMentorChat = (
    lang: MentorLanguage,
    hasPlan: boolean,
    startImmediately = false,
    subjectsList: string[] = examSubjects,
    workflowCountdown = false
  ) => {
    const freshDraft = createInitialMentorDraft(lang, startImmediately);
    if (workflowCountdown && startImmediately) {
      freshDraft.prepStage = "REVISION";
      freshDraft.examTimeline = "UNDER_30_DAYS";
    }
    setDraft(freshDraft);
    setSelectedMulti([]);
    setInputText("");
    setErrorMsg(null);

    if (startImmediately) {
      const firstStep = getNextMentorStep(freshDraft, subjectsList);
      setCurrentStep(firstStep);
      const spec = getMentorPromptForStep(
        firstStep,
        targetExam,
        subjectsList,
        freshDraft
      );
      const introPrefix = workflowCountdown
        ? lang === "Hindi"
          ? `🏛️ **आधिकारिक परीक्षा काउंटडाउन मोड सक्रिय** — हमने **${targetExam}** के लिए **अंतिम रिवीजन (< 30 दिन)** सेट कर दिया है ताकि अगले 7 दिन उच्च-वेटेज PYQs और मॉक स्पीड पर केंद्रित रहें।\n\n`
          : lang === "Hinglish"
          ? `🏛️ **Official Exam Countdown Mode Active** — Humne **${targetExam}** ke liye **Final Revision (< 30 Days)** pre-lock kar diya hai taaki agle 7 din high-weightage PYQs aur mocks par focus ho.\n\n`
          : `🏛️ **Official Exam Countdown Mode Active** — Pre-locked **Final Revision (< 30 Days)** for **${targetExam}** so your next 7 days focus on high-weightage PYQs and mock speed.\n\n`
        : lang === "Hindi"
        ? `चलिए **${targetExam}** के लिए आपका नया 7-डे स्टडी प्लान तैयार करते हैं! मैं आपसे एक-एक करके छोटे सवाल पूछूँगा।\n\n`
        : lang === "Hinglish"
        ? `Chaliye **${targetExam}** ke liye aapka naya 7-day study plan banate hain! Main 1-by-1 quick questions puchunga.\n\n`
        : `Let's update your **${targetExam}** 7-day schedule! I'll ask one quick question at a time.\n\n`;
      setBubbles([
        {
          id: `m-init-${Date.now()}`,
          role: "mentor",
          markdown: `${introPrefix}${spec.questionMarkdown}`,
        },
      ]);
    } else {
      setCurrentStep("IDLE_GREETING");
      const welcome = getWelcomeMentorPrompt(targetExam, lang, hasPlan);
      setBubbles([
        {
          id: `m-welcome-${Date.now()}`,
          role: "mentor",
          markdown: welcome.questionMarkdown,
        },
      ]);
    }
  };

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
        const subjs = Array.isArray(data.examSubjects) ? data.examSubjects : [];
        setExamSubjects(subjs);

        const urlParams =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search)
            : null;
        const isReplanRequested = urlParams?.get("replan") === "1";
        const isWorkflowCountdown = urlParams?.get("workflow") === "1";

        if (data.success && data.plan) {
          const { cleanSummary, embeddedIntake } = parsePlanSummaryAndIntake(
            data.plan.aiSummary
          );
          const cleanPlan = { ...data.plan, aiSummary: cleanSummary };
          setPlan(cleanPlan);
          setSelectedDay(getTodayOffsetFromCreatedAt(data.plan.createdAt));
          if (embeddedIntake) {
            setSavedIntake((prev) => ({ ...embeddedIntake, ...prev }));
          }
          const planLang = ["English", "Hindi", "Hinglish"].includes(
            data.plan.language
          )
            ? (data.plan.language as MentorLanguage)
            : language;
          setLanguage(planLang);
          if (isReplanRequested) {
            setChatMode(true);
            initMentorChat(planLang, true, true, subjs, isWorkflowCountdown);
          } else {
            setChatMode(false);
            initMentorChat(planLang, true, false, subjs, false);
          }
        } else {
          setPlan(null);
          setChatMode(true);
          initMentorChat(language, false, isReplanRequested, subjs, isWorkflowCountdown);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChatMode(true);
          initMentorChat(language, false, false, []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, targetExam]);

  useEffect(() => {
    if (chatMode) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [bubbles, mentorTyping, generatingPlan, chatMode]);

  const activePromptSpec = useMemo(() => {
    if (currentStep === "IDLE_GREETING") {
      return getWelcomeMentorPrompt(targetExam, language, Boolean(plan));
    }
    if (currentStep === "READY_TO_BUILD") {
      return null;
    }
    return getMentorPromptForStep(currentStep, targetExam, examSubjects, {
      ...draft,
      language,
    });
  }, [currentStep, targetExam, examSubjects, draft, language, plan]);

  const handleSwitchLanguage = (nextLang: MentorLanguage) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem("pp_ai_lang", nextLang);
    } catch {}

    const updatedDraft: MentorSessionDraft = { ...draft, language: nextLang };
    setDraft(updatedDraft);

    if (currentStep === "IDLE_GREETING" && bubbles.length === 1) {
      const welcome = getWelcomeMentorPrompt(targetExam, nextLang, Boolean(plan));
      setBubbles([
        {
          id: `m-welcome-${Date.now()}`,
          role: "mentor",
          markdown: welcome.questionMarkdown,
        },
      ]);
    } else if (currentStep !== "READY_TO_BUILD") {
      const spec = getMentorPromptForStep(
        currentStep,
        targetExam,
        examSubjects,
        updatedDraft
      );
      setBubbles((prev) => [
        ...prev,
        {
          id: `m-lang-${Date.now()}`,
          role: "mentor",
          markdown: spec.questionMarkdown,
        },
      ]);
    }
  };

  const triggerFinalPlanGeneration = async (completedDraft: MentorSessionDraft) => {
    if (!activeUserId || generatingPlan) return;
    setGeneratingPlan(true);
    setErrorMsg(null);

    const payload = finalizeDraftToIntake(completedDraft);
    setSavedIntake(payload);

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
      if (!res.ok || !data.success || !data.plan) {
        throw new Error(data.error || "Could not generate study plan.");
      }

      const { cleanSummary } = parsePlanSummaryAndIntake(data.plan.aiSummary);
      const cleanPlan = { ...data.plan, aiSummary: cleanSummary };
      setPlan(cleanPlan);
      setSelectedDay(0);

      const summaryNote =
        cleanSummary ||
        `Your tailored ${data.plan.dailyMinutes}-min/day 7-day schedule for **${targetExam}** is ready!`;

      setBubbles((prev) => [
        ...prev,
        {
          id: `m-plan-done-${Date.now()}`,
          role: "mentor",
          markdown: `✅ **Your Personalized 7-Day ${targetExam} Plan is Ready!**\n\n${summaryNote}`,
          isPlanReveal: true,
        },
      ]);
    } catch (e: any) {
      setErrorMsg(e?.message || "Network error while generating your study plan.");
      setCurrentStep("MOCK_PREFERENCE");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const advanceConversation = (userDisplayText: string, chipId?: string) => {
    if (mentorTyping || generatingPlan || currentStep === "READY_TO_BUILD") return;
    const trimmed = userDisplayText.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setInputText("");
    setSelectedMulti([]);

    // 1. Append student's chat bubble immediately
    setBubbles((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        markdown: trimmed,
      },
    ]);

    // 2. Process via zero-cost state machine + free-text parser
    const turn = processStudentTurn({
      rawInput: trimmed,
      chipId,
      currentStep,
      draft: { ...draft, language },
      examName: targetExam,
      examSubjects,
    });

    setDraft(turn.updatedDraft);
    if (turn.updatedDraft.language !== language) {
      setLanguage(turn.updatedDraft.language);
    }

    setMentorTyping(true);

    // 3. Natural 320ms mentor typing pulse (₹0 cost, instant human feel)
    setTimeout(() => {
      setMentorTyping(false);
      setCurrentStep(turn.nextStep);

      if (turn.nextStep === "READY_TO_BUILD") {
        setBubbles((prev) => [
          ...prev,
          {
            id: `m-building-${Date.now()}`,
            role: "mentor",
            markdown: turn.ackLine,
          },
        ]);
        triggerFinalPlanGeneration(turn.updatedDraft);
      } else {
        const nextSpec = getMentorPromptForStep(
          turn.nextStep,
          targetExam,
          examSubjects,
          turn.updatedDraft
        );
        const combinedMd = turn.understood
          ? `${turn.ackLine}\n\n${nextSpec.questionMarkdown}`
          : turn.ackLine;

        setBubbles((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: "mentor",
            markdown: combinedMd,
          },
        ]);
      }
    }, 320);
  };

  const handleChipClick = (chip: MentorQuickChip) => {
    if (
      activePromptSpec?.multiSelect &&
      chip.id !== "__BALANCED__" &&
      chip.id !== "__NONE__"
    ) {
      setSelectedMulti((prev) =>
        prev.includes(chip.id)
          ? prev.filter((item) => item !== chip.id)
          : [...prev, chip.id]
      );
      return;
    }

    advanceConversation(chip.value, chip.id);
  };

  const handleConfirmMultiSelect = () => {
    if (selectedMulti.length === 0) return;
    advanceConversation(selectedMulti.join(", "), selectedMulti.join("||"));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      advanceConversation(inputText.trim());
    } else if (activePromptSpec?.multiSelect && selectedMulti.length > 0) {
      handleConfirmMultiSelect();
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

  const todayDayOffset = useMemo(
    () => getTodayOffsetFromCreatedAt(plan?.createdAt),
    [plan?.createdAt]
  );

  const todayPreviewTasks = useMemo(() => {
    if (!plan?.tasks) return [];
    return plan.tasks.filter((t) => t.dayOffset === todayDayOffset);
  }, [plan, todayDayOffset]);

  const activeDayMinutes = useMemo(
    () => activeDayTasks.reduce((acc, t) => acc + t.allocatedMinutes, 0),
    [activeDayTasks]
  );

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-4 px-2 sm:px-4 space-y-4 animate-pulse">
        <div className="h-10 w-64 bg-zinc-200 dark:bg-white/10 rounded-xl" />
        <div className="h-80 w-full bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08]" />
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // VIEW A: 1-BY-1 CONVERSATIONAL CHATBOT MENTOR (LOCKED MOBILE VIEWPORT)
  // ═══════════════════════════════════════════════════════════════════════════
  if (chatMode || !plan) {
    return (
      <div className="max-w-3xl mx-auto h-[calc(100dvh-9rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-7.5rem)] flex flex-col rounded-2xl bg-white dark:bg-[#0D101A] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs overflow-hidden font-sans">
        {/* ── Pinned Top Mentor Bar ── */}
        <div className="shrink-0 px-3 sm:px-4 h-12 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-50/80 dark:bg-[#111422]">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-white whitespace-nowrap">
                <span className="sm:hidden">Mentor</span>
                <span className="hidden sm:inline">Study Mentor</span>
              </span>
              {activePromptSpec && activePromptSpec.stepNumber > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shrink-0">
                  {activePromptSpec.stepNumber}/{activePromptSpec.totalSteps}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Language Switcher */}
            <div className="flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07]">
              {LANG_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSwitchLanguage(l.id)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                    language === l.id
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {l.shortLabel}
                </button>
              ))}
            </div>

            {/* Restart 1-by-1 Interview */}
            <button
              type="button"
              onClick={() =>
                initMentorChat(language, Boolean(plan), Boolean(draft.started))
              }
              title="Restart Mentor Q&A"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Close back to existing plan */}
            {plan && (
              <button
                type="button"
                onClick={() => setChatMode(false)}
                title="View Active 7-Day Plan"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer"
              >
                <span className="hidden xs:inline">My Plan</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* ── Scrollable 1-by-1 Conversation Stream ── */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
          {bubbles.map((b) =>
            b.role === "user" ? (
              <div key={b.id} className="flex justify-end">
                <div className="max-w-[84%] px-3.5 py-2.5 rounded-2xl rounded-br-md bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-[13.5px] sm:text-sm font-medium leading-relaxed shadow-2xs">
                  {b.markdown}
                </div>
              </div>
            ) : (
              <div key={b.id} className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                  <CalendarCheck className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-md bg-zinc-50 dark:bg-[#131726] border border-zinc-200/80 dark:border-white/[0.07] text-[13.5px] sm:text-sm text-zinc-800 dark:text-zinc-100 leading-relaxed">
                    <AiMarkdown content={b.markdown} />
                  </div>

                  {/* Inline Today Preview + Open 7-Day Dashboard CTA when Plan Finishes! */}
                  {b.isPlanReveal && plan && (
                    <div className="rounded-2xl bg-emerald-500/[0.06] dark:bg-[#121826] border border-emerald-500/35 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-zinc-900 dark:text-white">
                          Today&apos;s Personalized Blocks ({plan.dailyMinutes}m)
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {todayPreviewTasks.length} tasks ready
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {todayPreviewTasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#171B2B] border border-zinc-200/80 dark:border-white/[0.07]"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleTask(t.id, !t.completed)}
                              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              {t.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
                              )}
                              <span
                                className={`text-xs font-semibold line-clamp-1 ${
                                  t.completed
                                    ? "line-through text-zinc-400"
                                    : "text-zinc-800 dark:text-zinc-100"
                                }`}
                              >
                                {t.title}
                              </span>
                            </button>
                            <span className="text-[11px] font-mono font-bold text-zinc-500 shrink-0">
                              {t.allocatedMinutes}m
                            </span>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setChatMode(false)}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                      >
                        <span>Open Full 7-Day Interactive Schedule</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {/* Mentor Typing / Plan Building Indicator */}
          {(mentorTyping || generatingPlan) && (
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-zinc-50 dark:bg-[#131726] border border-zinc-200/80 dark:border-white/[0.07] text-xs font-medium text-zinc-600 dark:text-zinc-300">
                {generatingPlan
                  ? `Crafting your personalized 7-day ${targetExam} schedule...`
                  : "Mentor is typing..."}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* ── Pinned Bottom Quick-Reply Chips + Chat Composer ── */}
        <div className="shrink-0 border-t border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/90 dark:bg-[#101320] px-2.5 sm:px-4 pt-2.5 pb-2.5 space-y-2">
          {/* Contextual Quick-Reply Pills for the Current Question */}
          {activePromptSpec && !mentorTyping && !generatingPlan && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto no-scrollbar">
                {activePromptSpec.chips.map((chip) => {
                  const isSelected = selectedMulti.includes(chip.id);
                  const cls = isSelected
                    ? chip.tone === "rose"
                      ? "bg-rose-600 text-white border-rose-600 font-bold"
                      : "bg-emerald-600 text-white border-emerald-600 font-bold"
                    : chip.tone === "primary"
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 font-bold"
                    : "bg-white dark:bg-[#171B2A] hover:border-emerald-500/50 text-zinc-800 dark:text-white border-zinc-200/90 dark:border-white/[0.14] font-semibold";

                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      className={`px-3 py-1.5 rounded-full border text-xs inline-flex items-center gap-1 transition-all cursor-pointer active:scale-[0.98] ${cls}`}
                    >
                      {isSelected && <Check className="w-3 h-3 shrink-0" />}
                      <span>{chip.label}</span>
                    </button>
                  );
                })}

                {activePromptSpec.multiSelect && selectedMulti.length > 0 && (
                  <button
                    type="button"
                    onClick={handleConfirmMultiSelect}
                    className="px-3.5 py-1.5 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                  >
                    <span>Confirm ({selectedMulti.length})</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Post-Build Quick Switcher if user is viewing the finished chat */}
          {currentStep === "READY_TO_BUILD" && !generatingPlan && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => initMentorChat(language, true, true)}
                className="px-3 py-1.5 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#171B2A] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Change Answers</span>
              </button>
              {plan && (
                <button
                  type="button"
                  onClick={() => setChatMode(false)}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>View Full 7-Day Plan</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* Free-Text Chat Input Bar */}
          {currentStep !== "READY_TO_BUILD" && (
            <form
              onSubmit={handleFormSubmit}
              className="flex items-center gap-2 rounded-full bg-white dark:bg-[#161928] border border-zinc-200/90 dark:border-white/[0.1] pl-3.5 pr-1.5 py-1"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={mentorTyping || generatingPlan}
                placeholder={
                  activePromptSpec?.inputPlaceholder ||
                  "Type your answer or tap a quick option above..."
                }
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none py-1.5"
              />
              <button
                type="submit"
                disabled={
                  mentorTyping ||
                  generatingPlan ||
                  (!inputText.trim() && selectedMulti.length === 0)
                }
                aria-label="Send reply"
                className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 disabled:opacity-35 text-white dark:text-zinc-950 flex items-center justify-center shrink-0 transition-all cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // VIEW B: ACTIVE 7-DAY PERSONALIZED SCHEDULE DASHBOARD
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-4xl mx-auto py-2 sm:py-4 space-y-5 font-sans">
      {/* ── 1. HEADER WITH "RE-PLAN IN CHAT" CTA ── */}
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
              <strong className="text-zinc-800 dark:text-zinc-200">
                {targetExam}
              </strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            initMentorChat(language, true, true);
            setChatMode(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Re-Plan in Mentor Chat</span>
        </button>
      </div>

      {/* ── 2. PROFILE SUMMARY CHIPS + AI MENTOR STRATEGY CARD ── */}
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

        <div className="flex flex-wrap gap-1.5">
          {savedIntake.prepStage && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
              {STAGE_LABELS[savedIntake.prepStage] || savedIntake.prepStage}
            </span>
          )}
          {savedIntake.examTimeline && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
              {TIMELINE_LABELS[savedIntake.examTimeline] ||
                savedIntake.examTimeline}
            </span>
          )}
          {savedIntake.primaryBlocker && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
              {BLOCKER_LABELS[savedIntake.primaryBlocker] ||
                savedIntake.primaryBlocker}
            </span>
          )}
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            {plan.dailyMinutes} mins/day
          </span>
          {Array.isArray(savedIntake.weakSubjects) &&
            savedIntake.weakSubjects.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300">
                Focus: {savedIntake.weakSubjects.join(", ")}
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

      {/* ── 3. 7-DAY SELECTOR STRIP ── */}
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
                  {dayIdx === todayDayOffset ? "Today" : `Day ${dayIdx + 1}`}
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

      {/* ── 4. SELECTED DAY TASK CARDS ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            {selectedDay === todayDayOffset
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
                  href={`${task.actionUrl}${
                    task.actionUrl.includes("?") ? "&" : "?"
                  }planTaskId=${encodeURIComponent(task.id)}&targetCount=${
                    task.questionCount || 10
                  }`}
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
    </div>
  );
}
