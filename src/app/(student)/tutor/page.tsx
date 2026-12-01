"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  HelpCircle,
  Target,
  Plus,
  History,
  ThumbsUp,
  ThumbsDown,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Loader2,
  X,
  Check,
  ArrowRight,
  CalendarCheck,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import AiMarkdown from "@/components/ai/AiMarkdown";
import MathText from "@/components/MathText";
import { AgentTraceBadge, AgentWidgetsList } from "@/components/ai/AgentWidgets";
import type { AgentTraceStep, AgentWidgetPayload } from "@/lib/ai/tutorAgent";
import {
  createInitialMentorDraft,
  finalizeDraftToIntake,
  getMentorPromptForStep,
  processStudentTurn,
  type MentorQuickChip,
  type MentorSessionDraft,
  type MentorStepId,
} from "@/lib/ai/conversationalMentorFlow";

type TutorMode = "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
type TutorLanguage = "English" | "Hindi" | "Hinglish";

interface PyqCitation {
  id: string;
  exam: string;
  year: number;
  shift: string | null;
  subject: string;
  chapterId: string;
  chapter: string;
  difficulty?: string;
  text: string;
  correctAnswer: string;
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: PyqCitation[];
  agentTrace?: AgentTraceStep[];
  widgets?: AgentWidgetPayload[];
  contextSufficient?: boolean;
  feedback?: string | null;
}

interface ConversationSummary {
  id: string;
  title: string;
  targetExam: string;
  mode: string;
  language: string;
  updatedAt: string;
}

const MODE_OPTIONS: Array<{
  id: TutorMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "TEACH", label: "Teach", icon: BookOpen },
  { id: "EXPLAIN_PYQ", label: "Explain", icon: HelpCircle },
  { id: "PRACTICE", label: "Quiz Me", icon: Target },
];

const LANGUAGE_OPTIONS: Array<{
  id: TutorLanguage;
  shortLabel: string;
  fullLabel: string;
}> = [
  { id: "English", shortLabel: "EN", fullLabel: "English" },
  { id: "Hindi", shortLabel: "हिं", fullLabel: "हिंदी" },
  { id: "Hinglish", shortLabel: "Hinglish", fullLabel: "Hinglish" },
];

const ISSUE_REASONS = [
  { id: "INCORRECT", label: "Wrong Answer" },
  { id: "POOR", label: "Unclear Steps" },
  { id: "IRRELEVANT", label: "Irrelevant PYQ" },
  { id: "WRONG_LANGUAGE", label: "Wrong Language" },
];

function TutorWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { targetExam, activeUserId } = useUser();

  const initialModeParam = (searchParams.get("mode") || "").toUpperCase();
  const initialQuestionId = searchParams.get("questionId") || "";
  const initialStudentAnswer = searchParams.get("studentAnswer") || "";
  const initialTopic = searchParams.get("topic") || "";
  const initialPlanTaskId = searchParams.get("planTaskId") || "";
  const planTaskMarkedRef = useRef(false);
  const [planTaskCompleted, setPlanTaskCompleted] = useState(false);

  const [mode, setMode] = useState<TutorMode>(
    initialModeParam === "EXPLAIN_PYQ" || initialQuestionId
      ? "EXPLAIN_PYQ"
      : initialModeParam === "PRACTICE"
      ? "PRACTICE"
      : "TEACH"
  );
  const [language, setLanguage] = useState<TutorLanguage>("English");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quota, setQuota] = useState<{
    usedToday: number;
    dailyLimit: number;
    remaining: number;
  } | null>(null);

  const [openFlagMenuFor, setOpenFlagMenuFor] = useState<string | null>(null);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});

  // Live 1-by-1 Study Planner Conversation inside /tutor (₹0 cost & 0 quota during Q1–Q7)
  const [activePlannerFlow, setActivePlannerFlow] = useState<{
    examName: string;
    examSubjects: string[];
    step: MentorStepId;
    draft: MentorSessionDraft;
  } | null>(null);
  const [selectedPlannerMulti, setSelectedPlannerMulti] = useState<string[]>([]);
  const [plannerTyping, setPlannerTyping] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoTriggeredKeyRef = useRef<string>("");

  useEffect(() => {
    setMounted(true);
    try {
      const savedLang = localStorage.getItem("pp_ai_lang") as TutorLanguage | null;
      if (savedLang && ["English", "Hindi", "Hinglish"].includes(savedLang)) {
        setLanguage(savedLang);
      }
    } catch {}
  }, []);

  const handleSelectLanguage = (lang: TutorLanguage) => {
    setLanguage(lang);
    try {
      localStorage.setItem("pp_ai_lang", lang);
    } catch {}
  };

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    fetch(`/api/ai/tutor?guestId=${encodeURIComponent(activeUserId)}`, {
      headers: { "x-guest-uid": activeUserId },
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.conversations)) {
          setConversations(data.conversations);
        }
        if (data.quota) {
          setQuota(data.quota);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  useEffect(() => {
    if (messages.length > 0 || sending || plannerTyping) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, sending, plannerTyping]);

  const advancePlannerInTutor = (rawText: string, chipId?: string) => {
    if (!activePlannerFlow || plannerTyping || sending) return;
    const trimmed = rawText.trim();
    if (!trimmed) return;

    setInput("");
    setSelectedPlannerMulti([]);
    setErrorMsg(null);

    setMessages((prev) => [
      ...prev,
      { id: `u-plan-${Date.now()}`, role: "user", content: trimmed },
    ]);

    const turn = processStudentTurn({
      rawInput: trimmed,
      chipId,
      currentStep: activePlannerFlow.step,
      draft: { ...activePlannerFlow.draft, language },
      examName: activePlannerFlow.examName,
      examSubjects: activePlannerFlow.examSubjects,
    });

    setPlannerTyping(true);

    setTimeout(async () => {
      if (turn.nextStep === "READY_TO_BUILD") {
        setActivePlannerFlow(null);
        const payload = finalizeDraftToIntake(turn.updatedDraft);
        try {
          localStorage.setItem(
            `pp_planner_intake_v2_${activePlannerFlow.examName}`,
            JSON.stringify(payload)
          );
        } catch {}

        try {
          const res = await fetch("/api/ai/study-plan", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
            },
            body: JSON.stringify({
              targetExam: activePlannerFlow.examName,
              guestId: activeUserId,
              ...payload,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.success || !data.plan) {
            throw new Error(data.error || "Could not generate study plan.");
          }

          const todayTasks = (data.plan.tasks || [])
            .filter((t: any) => t.dayOffset === 0)
            .map((t: any) => ({
              id: t.id,
              taskType: t.taskType,
              subjectName: t.subjectName,
              title: t.title,
              allocatedMinutes: t.allocatedMinutes,
              actionUrl: t.actionUrl,
              completed: Boolean(t.completed),
            }));

          const summaryMd = `✅ **Your Personalized 7-Day ${
            data.resolvedExamName || activePlannerFlow.examName
          } Plan is Ready!**\n\n${
            data.plan.aiSummary ||
            `Scheduled ${data.plan.dailyMinutes} mins/day tailored to your exact diagnostic profile.`
          }`;

          setMessages((prev) => [
            ...prev,
            {
              id: `a-plan-ready-${Date.now()}`,
              role: "assistant",
              content: summaryMd,
              contextSufficient: true,
              widgets: [
                {
                  type: "UPDATED_STUDY_PLAN",
                  planId: data.plan.id,
                  examName: data.resolvedExamName || activePlannerFlow.examName,
                  dailyMinutes: data.plan.dailyMinutes,
                  focusTopic: payload.weakSubjects[0] || null,
                  aiSummary: null,
                  todayTasks,
                },
              ],
            },
          ]);
        } catch (err: any) {
          setErrorMsg(err?.message || "Could not finalize study plan.");
        } finally {
          setPlannerTyping(false);
        }
      } else {
        setPlannerTyping(false);
        setActivePlannerFlow({
          ...activePlannerFlow,
          step: turn.nextStep,
          draft: turn.updatedDraft,
        });

        const nextSpec = getMentorPromptForStep(
          turn.nextStep,
          activePlannerFlow.examName,
          activePlannerFlow.examSubjects,
          turn.updatedDraft
        );
        const replyMd = turn.understood
          ? `${turn.ackLine}\n\n${nextSpec.questionMarkdown}`
          : turn.ackLine;

        setMessages((prev) => [
          ...prev,
          {
            id: `a-plan-q-${Date.now()}`,
            role: "assistant",
            content: replyMd,
            contextSufficient: true,
          },
        ]);
      }
    }, 300);
  };

  const sendTutorQuery = async (opts: {
    text?: string;
    overrideMode?: TutorMode;
    questionId?: string;
    studentAnswer?: string;
  }) => {
    const promptText = (opts.text ?? input).trim();
    if ((!promptText && !opts.questionId) || sending || plannerTyping) return;

    // Route 1-by-1 Study Plan Q&A turns client-side at ₹0 cost & 0 quota!
    if (activePlannerFlow && !opts.questionId && !opts.overrideMode) {
      advancePlannerInTutor(promptText);
      return;
    }

    const activeMode = opts.overrideMode || mode;
    setErrorMsg(null);
    setSending(true);
    if (!opts.text) setInput("");

    const optimisticUserText =
      promptText ||
      (opts.questionId
        ? `Explain this official PYQ step-by-step${
            opts.studentAnswer ? ` (my choice: ${opts.studentAnswer})` : ""
          }.`
        : "");

    const tempUserId = `temp-user-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "user", content: optimisticUserText },
    ]);

    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          message: promptText,
          mode: activeMode,
          language,
          targetExam,
          conversationId,
          questionId: opts.questionId,
          studentAnswer: opts.studentAnswer,
          guestId: activeUserId,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Unable to get response from AI Tutor.");
        if (data.quota) setQuota(data.quota);
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
        return;
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }
      if (data.quota) {
        setQuota(data.quota);
      }

      // Closed-Loop Study Plan Auto-Completion when finishing an AI Tutor lesson from /study-plan
      if (initialPlanTaskId && activeUserId && !planTaskMarkedRef.current) {
        planTaskMarkedRef.current = true;
        fetch("/api/ai/study-plan", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-guest-uid": activeUserId,
          },
          body: JSON.stringify({
            taskId: initialPlanTaskId,
            completed: true,
            guestId: activeUserId,
          }),
        })
          .then((r) => {
            if (r.ok) setPlanTaskCompleted(true);
          })
          .catch(() => {});
      }

      const rawWidgets: AgentWidgetPayload[] = Array.isArray(data.widgets)
        ? data.widgets
        : [];
      const intakeWidget = rawWidgets.find(
        (w): w is Extract<AgentWidgetPayload, { type: "PLANNER_INTAKE" }> =>
          w.type === "PLANNER_INTAKE"
      );

      if (intakeWidget) {
        setSelectedPlannerMulti([]);
        setActivePlannerFlow({
          examName: intakeWidget.examName,
          examSubjects: intakeWidget.examSubjects || [],
          step: "PREP_STAGE",
          draft: createInitialMentorDraft(language, true),
        });
      }

      const displayWidgets = intakeWidget
        ? rawWidgets.filter((w) => w.type !== "PLANNER_INTAKE")
        : rawWidgets;

      setMessages((prev) => {
        const updated = prev.map((m) =>
          m.id === tempUserId && data.userPrompt
            ? { ...m, content: data.userPrompt }
            : m
        );
        return [
          ...updated,
          {
            id: data.messageId || `assistant-${Date.now()}`,
            role: "assistant",
            content: data.answer,
            sources: Array.isArray(data.sources) ? data.sources : [],
            agentTrace: Array.isArray(data.agentTrace) ? data.agentTrace : [],
            widgets: displayWidgets,
            contextSufficient: data.contextSufficient !== false,
            feedback: null,
          },
        ];
      });

      if (activeUserId) {
        fetch(`/api/ai/tutor?guestId=${encodeURIComponent(activeUserId)}`, {
          headers: { "x-guest-uid": activeUserId },
        })
          .then((r) => r.json())
          .then((listData) => {
            if (Array.isArray(listData.conversations)) {
              setConversations(listData.conversations);
            }
          })
          .catch(() => {});
      }
    } catch {
      setErrorMsg("Network connection interrupted. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!activeUserId) return;
    const key = `${initialQuestionId}::${initialTopic}`;
    if (!initialQuestionId && !initialTopic) return;
    if (autoTriggeredKeyRef.current === key) return;
    autoTriggeredKeyRef.current = key;

    if (initialQuestionId) {
      setMode("EXPLAIN_PYQ");
      sendTutorQuery({
        text: "",
        overrideMode: "EXPLAIN_PYQ",
        questionId: initialQuestionId,
        studentAnswer: initialStudentAnswer || undefined,
      });
    } else if (initialTopic) {
      const nextMode: TutorMode =
        initialModeParam === "PRACTICE" ? "PRACTICE" : "TEACH";
      setMode(nextMode);
      sendTutorQuery({
        text:
          nextMode === "PRACTICE"
            ? `Give me an official PYQ practice drill on "${initialTopic}" for ${targetExam}.`
            : `Teach me "${initialTopic}" for ${targetExam} with key formulas, 30-second shortcuts, and a real PYQ example.`,
        overrideMode: nextMode,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, initialQuestionId, initialTopic]);

  const handleLoadConversation = async (convId: string) => {
    if (!activeUserId) return;
    setHistoryOpen(false);
    setErrorMsg(null);
    setActivePlannerFlow(null);
    setSelectedPlannerMulti([]);
    try {
      const res = await fetch(
        `/api/ai/tutor?conversationId=${encodeURIComponent(
          convId
        )}&guestId=${encodeURIComponent(activeUserId)}`,
        { headers: { "x-guest-uid": activeUserId } }
      );
      const data = await res.json();
      if (data.success && data.conversation) {
        setConversationId(data.conversation.id);
        if (["TEACH", "EXPLAIN_PYQ", "PRACTICE"].includes(data.conversation.mode)) {
          setMode(data.conversation.mode as TutorMode);
        }
        if (["English", "Hindi", "Hinglish"].includes(data.conversation.language)) {
          setLanguage(data.conversation.language as TutorLanguage);
        }
        setMessages(
          (data.messages || []).map((m: any) => ({
            id: m.id,
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
            sources: Array.isArray(m.sources) ? m.sources : [],
            agentTrace: Array.isArray(m.agentTrace) ? m.agentTrace : [],
            widgets: Array.isArray(m.widgets) ? m.widgets : [],
            contextSufficient: m.contextSufficient !== false,
            feedback: m.feedback || null,
          }))
        );
      }
    } catch {
      setErrorMsg("Could not load saved conversation.");
    }
  };

  const handleNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setErrorMsg(null);
    setHistoryOpen(false);
    setActivePlannerFlow(null);
    setSelectedPlannerMulti([]);
  };

  const activePlannerSpec = activePlannerFlow
    ? getMentorPromptForStep(
        activePlannerFlow.step,
        activePlannerFlow.examName,
        activePlannerFlow.examSubjects,
        { ...activePlannerFlow.draft, language }
      )
    : null;

  const handleFeedback = async (messageId: string, feedbackValue: string) => {
    setOpenFlagMenuFor(null);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: feedbackValue } : m))
    );
    try {
      await fetch("/api/ai/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          messageId,
          feedback: feedbackValue,
          guestId: activeUserId,
        }),
      });
    } catch {}
  };

  const starterChips =
    mode === "PRACTICE"
      ? [
          {
            badge: "🎯 Quiz",
            label: "Quiz me with 1 high-weightage PYQ",
            prompt: `Quiz me with 1 high-weightage official PYQ for ${targetExam}`,
          },
          {
            badge: "⚡ Speed",
            label: "Give me a tricky Quant / Maths PYQ",
            prompt: `Give me a tricky Quantitative / Maths PYQ for ${targetExam} and test my speed`,
          },
          {
            badge: "🔥 Sprint",
            label: "Start a 3-question rapid topic drill",
            prompt: `Start an interactive 3-question PYQ drill on core topics of ${targetExam}`,
          },
        ]
      : mode === "EXPLAIN_PYQ"
      ? [
          {
            badge: "⚡ 30s Trick",
            label: "Successive discount PYQ shortcut",
            prompt: `Show me the fastest 30-second shortcut for Successive Discount PYQs in ${targetExam}`,
          },
          {
            badge: "🛡️ Trap Fix",
            label: "Avoid negative marks in tricky options",
            prompt: `How do toppers avoid negative marks and option traps in ${targetExam}?`,
          },
          {
            badge: "📐 Step-by-Step",
            label: "Solve 1 recent PYQ from scratch",
            prompt: `Pick 1 recent ${targetExam} PYQ and break it down step by step`,
          },
        ]
      : [
          {
            badge: "🤖 Agent",
            label: "Audit mistakes, set 90m plan & 3-Q quiz",
            prompt: `Audit my mistakes in ${targetExam}, update my 7-day study plan to 90 minutes/day, and launch a 3-question interactive PYQ quiz on my priority topic!`,
          },
          {
            badge: "📐 Shortcut",
            label: "Time, Speed & Distance ratio method",
            prompt: `Explain Time, Speed & Distance ratios with a 30-second exam shortcut and PYQ`,
          },
          {
            badge: "🇮🇳 हिंदी",
            label: "महत्वपूर्ण सूत्र और PYQ ट्रिक समझाओ",
            prompt: `मुझे ${targetExam} के महत्वपूर्ण सूत्र और PYQ शॉर्टकट ट्रिक सरल हिंदी में समझाओ`,
          },
        ];

  return (
    <div className="h-[calc(100dvh-6.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-6.25rem)] w-full max-w-6xl mx-auto flex lg:gap-4 overflow-hidden">
      {/* ── DESKTOP HISTORY SIDEBAR (lg+) ── */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col rounded-2xl bg-zinc-50/90 dark:bg-[#10121C] border border-zinc-200/80 dark:border-white/[0.08] p-3.5 h-full">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-bold transition-all cursor-pointer active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>

        <div className="mt-4 mb-2 px-1 flex items-center justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Recent Threads
          </span>
          <span className="text-[10px] font-mono text-zinc-400">
            {conversations.length}
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
          {conversations.length === 0 ? (
            <div className="text-xs text-zinc-500 dark:text-zinc-400 px-2 py-6 text-center leading-relaxed">
              Your saved PYQ study sessions will appear here.
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.id === conversationId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleLoadConversation(c.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-300"
                      : "bg-transparent border-transparent hover:bg-zinc-200/60 dark:hover:bg-white/[0.05] text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{c.title}</p>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-mono text-zinc-400">
                    <span className="truncate">{c.mode}</span>
                    <span>•</span>
                    <span>{c.language}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {quota && (
          <div className="pt-3 mt-2 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            <span>Daily Quota</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {quota.remaining}/{quota.dailyLimit} left
            </span>
          </div>
        )}
      </aside>

      {/* ── EDGE-TO-EDGE MOBILE / CLEAN CARD DESKTOP CHAT CANVAS ── */}
      <section className="flex-1 min-h-0 h-full flex flex-col bg-white dark:bg-[#060813] lg:dark:bg-[#10121C] lg:rounded-2xl lg:border lg:border-zinc-200/80 lg:dark:border-white/[0.08] overflow-hidden">
        {/* 1. Single Slim Top Sub-Bar (Zero Truncation even at 320px–360px) */}
        <div className="shrink-0 h-11 px-3 sm:px-5 border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {initialQuestionId || initialTopic ? (
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Go back"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                aria-label="Open chat history"
                className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <History className="w-4 h-4" />
              </button>
            )}

            <h1 className="text-[15px] font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
              AI Tutor
            </h1>

            {planTaskCompleted ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                <span>Plan Block ✓</span>
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                262K PYQ Grounded
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Language Pill */}
            <div className="flex items-center bg-zinc-100 dark:bg-white/[0.06] p-0.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08]">
              {LANGUAGE_OPTIONS.map((lang) => {
                const active = language === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleSelectLanguage(lang.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer ${
                      active
                        ? "bg-white dark:bg-emerald-500 text-zinc-950 dark:text-zinc-950 font-bold shadow-2xs"
                        : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    }`}
                  >
                    <span className="sm:hidden">{lang.shortLabel}</span>
                    <span className="hidden sm:inline">{lang.fullLabel}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Start new chat"
              title="New Chat"
              className="lg:hidden w-8 h-8 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. Scrollable Conversation / Minimalist Empty State */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
          {messages.length === 0 && !sending ? (
            <div className="min-h-full flex flex-col justify-center max-w-md mx-auto py-2 space-y-5">
              <div className="text-center space-y-1">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  What should we solve?
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Official PYQ-grounded tutor for{" "}
                  <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                    {targetExam}
                  </span>
                </p>
              </div>

              <div className="space-y-2">
                {starterChips.map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendTutorQuery({ text: chip.prompt })}
                    className="group w-full text-left px-3.5 py-2.5 rounded-2xl bg-zinc-50 dark:bg-[#111420] hover:bg-zinc-100 dark:hover:bg-[#171b2b] border border-zinc-200/80 dark:border-white/[0.08] transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300">
                        {chip.badge}
                      </span>
                      <span className="text-xs sm:text-[13.5px] font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {chip.label}
                      </span>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-2">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm px-4 py-2.5 bg-zinc-900 dark:bg-emerald-600 text-white text-[14.5px] leading-relaxed">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const hasSources = Array.isArray(msg.sources) && msg.sources.length > 0;
                const isSourcesOpen = Boolean(expandedSources[msg.id]);

                return (
                  <div
                    key={msg.id}
                    className="w-full space-y-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06] last:border-b-0"
                  >
                    {/* Slim Author + PYQ Source Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                        <span>AI Tutor</span>
                      </span>

                      {hasSources ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSources((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {msg.sources!.length} Official PYQ
                            {msg.sources!.length > 1 ? "s" : ""}{" "}
                            {isSourcesOpen ? "▲" : "▾"}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Concept Mode</span>
                        </span>
                      )}
                    </div>

                    {/* Glass-Box Autonomous Agent Tool Trace */}
                    <AgentTraceBadge trace={msg.agentTrace} />

                    {/* Full-Width Borderless Markdown + KaTeX */}
                    <AiMarkdown content={msg.content} />

                    {/* Live Generative UI Widgets (Interactive Quiz / Study Plan / Telemetry / Vault) */}
                    <AgentWidgetsList
                      widgets={msg.widgets}
                      activeUserId={activeUserId}
                    />

                    {/* Compact Horizontal Chapter Chips OR Expanded PYQ Cards */}
                    {hasSources && (
                      <div className="pt-1 space-y-2">
                        {!isSourcesOpen ? (
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            {msg.sources!.slice(0, 3).map((src) => (
                              <Link
                                key={src.id}
                                href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                  src.chapterId
                                )}&exam=${encodeURIComponent(src.exam)}`}
                                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.05] hover:bg-emerald-500/10 border border-black/[0.06] dark:border-white/[0.08] text-[11px] text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
                              >
                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                  {src.year}
                                </span>
                                <span className="truncate max-w-[160px]">{src.chapter}</span>
                                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1">
                            {msg.sources!.map((src, sIdx) => (
                              <div
                                key={src.id}
                                className="p-3 rounded-xl bg-zinc-50 dark:bg-[#111420] border border-zinc-200/80 dark:border-white/[0.08] space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                    PYQ #{sIdx + 1} • {src.year} • {src.chapter}
                                  </span>
                                  {src.correctAnswer && src.correctAnswer.length <= 12 && (
                                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                      Key: {src.correctAnswer}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-3">
                                  <MathText content={src.text} />
                                </div>
                                <div className="flex justify-end">
                                  <Link
                                    href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                      src.chapterId
                                    )}&exam=${encodeURIComponent(src.exam)}`}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                  >
                                    <span>Practice Chapter</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Subtle Action Strip */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, "HELPFUL")}
                          aria-label="Helpful"
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            msg.feedback === "HELPFUL"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFlagMenuFor((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                          aria-label="Report issue"
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            msg.feedback && msg.feedback !== "HELPFUL"
                              ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                              : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          sendTutorQuery({
                            text: "Give me 1 similar PYQ to solve right now so I can test myself.",
                            overrideMode: "PRACTICE",
                          })
                        }
                        disabled={sending}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Target className="w-3 h-3" />
                        <span>Quiz me on this →</span>
                      </button>
                    </div>

                    {openFlagMenuFor === msg.id && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ISSUE_REASONS.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleFeedback(msg.id, r.id)}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 cursor-pointer"
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {(sending || plannerTyping) && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>
                    {plannerTyping
                      ? "Mentor is preparing the next step..."
                      : `Retrieving ${targetExam} PYQs & solving...`}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                  <span>{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="font-bold px-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* 3. Always-Visible Docked Bottom Composer (Thumb-Zone Mode Chips OR 1-by-1 Mentor Quick Chips + ChatGPT Pill) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (activePlannerSpec?.multiSelect && !input.trim() && selectedPlannerMulti.length > 0) {
              advancePlannerInTutor(
                selectedPlannerMulti.join(", "),
                selectedPlannerMulti.join("||")
              );
              return;
            }
            sendTutorQuery({});
          }}
          className="shrink-0 px-3 sm:px-5 pt-2 pb-2.5 bg-white dark:bg-[#060813] lg:dark:bg-[#10121C] border-t border-black/[0.06] dark:border-white/[0.06]"
        >
          {activePlannerSpec ? (
            <div className="space-y-1.5 mb-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  <CalendarCheck className="w-3.5 h-3.5" />
                  <span>
                    Study Plan Q&amp;A • Step {activePlannerSpec.stepNumber}/
                    {activePlannerSpec.totalSteps}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActivePlannerFlow(null);
                    setSelectedPlannerMulti([]);
                  }}
                  className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-800 dark:hover:text-white inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Exit Q&amp;A</span>
                  <X className="w-3 h-3" />
                </button>
              </div>

              {!plannerTyping && (
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto no-scrollbar">
                  {activePlannerSpec.chips.map((chip: MentorQuickChip) => {
                    const isSel = selectedPlannerMulti.includes(chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          if (
                            activePlannerSpec.multiSelect &&
                            chip.id !== "__BALANCED__" &&
                            chip.id !== "__NONE__"
                          ) {
                            setSelectedPlannerMulti((prev) =>
                              prev.includes(chip.id)
                                ? prev.filter((x) => x !== chip.id)
                                : [...prev, chip.id]
                            );
                            return;
                          }
                          advancePlannerInTutor(chip.value, chip.id);
                        }}
                        className={`px-3 py-1.5 rounded-full border text-xs inline-flex items-center gap-1 transition-all cursor-pointer ${
                          isSel
                            ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                            : "bg-white dark:bg-[#171B2A] hover:border-emerald-500/50 text-zinc-800 dark:text-white border-zinc-200/90 dark:border-white/[0.16] font-semibold"
                        }`}
                      >
                        {isSel && <Check className="w-3 h-3 shrink-0" />}
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}

                  {activePlannerSpec.multiSelect && selectedPlannerMulti.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        advancePlannerInTutor(
                          selectedPlannerMulti.join(", "),
                          selectedPlannerMulti.join("||")
                        )
                      }
                      className="px-3 py-1 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Confirm ({selectedPlannerMulti.length})</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Compact Mode Chips Row */
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                {MODE_OPTIONS.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-emerald-500/12 dark:bg-emerald-500/18 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-bold"
                          : "bg-zinc-50 dark:bg-white/[0.04] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {quota && (
                <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                  {quota.remaining}/{quota.dailyLimit} left
                </span>
              )}
            </div>
          )}

          {/* Rounded ChatGPT-Style Input Pill */}
          <div className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.1] focus-within:border-zinc-400 dark:focus-within:border-emerald-500/50 pl-4 pr-1.5 py-1.5 flex items-end gap-2 transition-colors">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (
                    activePlannerSpec?.multiSelect &&
                    !input.trim() &&
                    selectedPlannerMulti.length > 0
                  ) {
                    advancePlannerInTutor(
                      selectedPlannerMulti.join(", "),
                      selectedPlannerMulti.join("||")
                    );
                    return;
                  }
                  sendTutorQuery({});
                }
              }}
              placeholder={
                activePlannerSpec
                  ? activePlannerSpec.inputPlaceholder
                  : language === "Hindi"
                  ? "कोई भी टॉपिक या PYQ पूछें..."
                  : language === "Hinglish"
                  ? "Koi bhi topic ya PYQ doubt pucho..."
                  : "Ask any topic or PYQ doubt..."
              }
              className="flex-1 bg-transparent resize-none max-h-28 py-1 text-[14.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none leading-snug"
            />
            <button
              type="submit"
              disabled={
                sending ||
                plannerTyping ||
                (!input.trim() && selectedPlannerMulti.length === 0)
              }
              aria-label="Send message"
              className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </form>
      </section>

      {/* ── PORTALED FULL-HEIGHT MOBILE HISTORY DRAWER ── */}
      {mounted &&
        historyOpen &&
        createPortal(
          <div className="lg:hidden fixed inset-0 z-[100] flex">
            <div
              onClick={() => setHistoryOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              aria-hidden="true"
            />
            <aside
              aria-label="Chat History Drawer"
              className="relative w-72 max-w-[84vw] h-[100dvh] bg-white dark:bg-[#0d101b] border-r border-zinc-200 dark:border-white/10 p-4 flex flex-col z-10 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-white/10">
                <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-500" />
                  <span>Recent Chats</span>
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                className="mt-3 w-full py-2.5 px-3 rounded-xl bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Chat</span>
              </button>

              <div className="mt-3 flex-1 min-h-0 overflow-y-auto space-y-1.5">
                {conversations.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-8">
                    No saved doubt threads yet.
                  </p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleLoadConversation(c.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        c.id === conversationId
                          ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-300"
                          : "border-zinc-200/70 dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      <p className="text-xs font-semibold truncate">{c.title}</p>
                      <p className="text-[10px] font-mono text-zinc-400 mt-0.5">
                        {c.mode} • {c.language}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function AiTutorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
          Loading AI Tutor...
        </div>
      }
    >
      <TutorWorkspaceInner />
    </Suspense>
  );
}
