"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  Send,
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
  Globe,
  Loader2,
  X,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import AiMarkdown from "@/components/ai/AiMarkdown";
import MathText from "@/components/MathText";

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
  mobileLabel: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "TEACH",
    label: "Teach Topic",
    mobileLabel: "Teach",
    shortDesc: "Concept + Formula + Solved PYQ",
    icon: BookOpen,
  },
  {
    id: "EXPLAIN_PYQ",
    label: "Explain PYQ",
    mobileLabel: "Explain PYQ",
    shortDesc: "30s Shortcut + Mistake Diagnosis",
    icon: HelpCircle,
  },
  {
    id: "PRACTICE",
    label: "Practice Coach",
    mobileLabel: "Practice",
    shortDesc: "Interactive Socratic PYQ Drill",
    icon: Target,
  },
];

const LANGUAGE_OPTIONS: Array<{ id: TutorLanguage; label: string; mobileLabel: string }> = [
  { id: "English", label: "English", mobileLabel: "EN" },
  { id: "Hindi", label: "हिंदी", mobileLabel: "हिं" },
  { id: "Hinglish", label: "Hinglish", mobileLabel: "Hinglish" },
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

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoTriggeredKeyRef = useRef<string>("");

  // Load saved language preference
  useEffect(() => {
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

  // Load conversation list & quota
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

  // Scroll to newest turn
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const sendTutorQuery = async (opts: {
    text?: string;
    overrideMode?: TutorMode;
    questionId?: string;
    studentAnswer?: string;
  }) => {
    const promptText = (opts.text ?? input).trim();
    if ((!promptText && !opts.questionId) || sending) return;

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
            contextSufficient: data.contextSufficient !== false,
            feedback: null,
          },
        ];
      });

      // Refresh recent conversation list silently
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

  // Auto-run deep links from Results ("Ask AI Tutor") or Study Plan / Analyst ("Learn Topic")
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
  };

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

  const starterPrompts =
    mode === "PRACTICE"
      ? [
          `Quiz me with 1 high-weightage PYQ for ${targetExam}`,
          `Give me a tricky Quantitative / Maths PYQ and test my speed`,
          `Start an interactive 3-question drill on my exam's core topics`,
        ]
      : mode === "EXPLAIN_PYQ"
      ? [
          `Show me the fastest 30-second shortcut for Successive Discount PYQs`,
          `How do toppers avoid negative marks in Assertion-Reason questions?`,
          `Break down a recent ${targetExam} PYQ step by step`,
        ]
      : [
          `Teach me the highest-scoring concept in ${targetExam} with a real PYQ`,
          `Explain Time, Speed & Distance ratios with a 30-sec exam shortcut`,
          `मुझे ${targetExam} के महत्वपूर्ण सूत्र और PYQ ट्रिक समझाओ`,
        ];

  return (
    <div className="w-full max-w-6xl mx-auto pb-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* ── DESKTOP CONVERSATION HISTORY RAIL (lg+) ── */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col rounded-2xl bg-white dark:bg-[#10121C] border border-zinc-200/80 dark:border-white/[0.08] p-3.5 h-[calc(100vh-7.5rem)] sticky top-20">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>New Doubt / Topic</span>
          </button>

          <div className="mt-4 mb-2 px-1 flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Recent Sessions
            </span>
            <span className="text-[10px] font-mono text-zinc-400">
              {conversations.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {conversations.length === 0 ? (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 px-2 py-6 text-center leading-relaxed">
                Your grounded PYQ study threads will appear here.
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
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
                        : "bg-transparent border-transparent hover:bg-zinc-100 dark:hover:bg-white/[0.04] text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{c.title}</p>
                    <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono text-zinc-400">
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
              <span>Daily AI Quota</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {quota.remaining}/{quota.dailyLimit} left
              </span>
            </div>
          )}
        </aside>

        {/* ── MAIN AI TUTOR CHAT WORKSPACE ── */}
        <section className="lg:col-span-9 flex flex-col rounded-2xl bg-white dark:bg-[#10121C] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs min-h-[calc(100vh-9.5rem)] lg:h-[calc(100vh-7.5rem)] overflow-hidden">
          {/* Top Bar */}
          <div className="px-3.5 sm:px-5 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex flex-col gap-2.5 bg-zinc-50/70 dark:bg-white/[0.02]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {(initialQuestionId || initialTopic) && (
                  <button
                    type="button"
                    onClick={() => router.back()}
                    className="p-1.5 rounded-lg bg-zinc-200/70 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-300/70 transition-colors cursor-pointer shrink-0"
                    title="Go Back"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white truncate">
                      AI Exam Tutor
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      262K PYQ Grounded
                    </span>
                  </div>
                  <p className="hidden sm:block text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Target: <strong className="text-zinc-700 dark:text-zinc-200">{targetExam}</strong>
                  </p>
                </div>
              </div>

              {/* Mobile History + New Chat + Language */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Language Segmented Selector */}
                <div className="flex items-center bg-zinc-200/70 dark:bg-white/[0.06] p-0.5 rounded-lg border border-zinc-300/60 dark:border-white/[0.08]">
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => handleSelectLanguage(lang.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                        language === lang.id
                          ? "bg-white dark:bg-emerald-500 text-zinc-950 dark:text-zinc-950 shadow-2xs font-bold"
                          : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      }`}
                    >
                      <span className="sm:hidden">{lang.mobileLabel}</span>
                      <span className="hidden sm:inline">{lang.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label="Start new chat"
                  className="lg:hidden p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  aria-label="Open chat history"
                  className="lg:hidden p-2 rounded-lg bg-zinc-200/70 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <History className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 3 Pedagogical Mode Pills */}
            <div className="grid grid-cols-3 gap-1.5">
              {MODE_OPTIONS.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500/12 dark:bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-bold"
                        : "bg-white dark:bg-[#141724] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <div className="min-w-0">
                      <span className="sm:hidden text-[11px] block truncate leading-tight">
                        {m.mobileLabel}
                      </span>
                      <span className="hidden sm:block text-xs truncate leading-tight">
                        {m.label}
                      </span>
                      <span className="hidden md:block text-[10px] font-normal text-zinc-500 dark:text-zinc-400 truncate">
                        {m.shortDesc}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Messages Scroll Viewport */}
          <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 space-y-4">
            {messages.length === 0 && !sending ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8 space-y-5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
                    Personal PYQ-Grounded AI Tutor
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Every concept, shortcut, and example is anchored to verified Previous Year Questions from{" "}
                    <strong className="text-zinc-900 dark:text-zinc-200">{targetExam}</strong>{" "}
                    in <strong>{language}</strong>.
                  </p>
                </div>

                <div className="w-full space-y-2">
                  <p className="text-[10px] font-mono uppercase tracking-wider font-bold text-zinc-400">
                    Try a 1-tap starter prompt
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {starterPrompts.map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendTutorQuery({ text: prompt })}
                        className="w-full text-left px-3.5 py-3 rounded-xl bg-zinc-50 dark:bg-[#151826] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/35 text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 font-medium transition-all flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="line-clamp-2">{prompt}</span>
                        <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Official Answer Key Locked
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-sky-500" /> English • हिंदी • Hinglish
                  </span>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[86%] sm:max-w-[75%] rounded-2xl rounded-tr-sm px-4 py-2.5 bg-zinc-900 dark:bg-emerald-600 text-white text-sm leading-relaxed shadow-2xs">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const hasSources = Array.isArray(msg.sources) && msg.sources.length > 0;
                const isSourcesOpen = Boolean(expandedSources[msg.id]);

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-[96%] sm:max-w-[90%] rounded-2xl rounded-tl-sm p-4 bg-zinc-50/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.08] space-y-3.5">
                      {/* Grounding Indicator */}
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200/70 dark:border-white/[0.06]">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI Tutor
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
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {msg.sources!.length} Verified PYQ{msg.sources!.length > 1 ? "s" : ""}{" "}
                              {isSourcesOpen ? "▲" : "▼"}
                            </span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25">
                            <AlertTriangle className="w-3 h-3" />
                            Standard Concept Mode
                          </span>
                        )}
                      </div>

                      {/* Markdown + KaTeX Answer */}
                      <AiMarkdown content={msg.content} />

                      {/* Verified PYQ Source Cards (Expandable + Top Pill Preview) */}
                      {hasSources && (
                        <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                              Grounded PYQ Citations
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSources((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              {isSourcesOpen ? "Hide full PYQs" : "Inspect PYQs"}
                            </button>
                          </div>

                          {/* Compact clickable chapter chips when collapsed */}
                          {!isSourcesOpen ? (
                            <div className="flex flex-wrap gap-1.5">
                              {msg.sources!.slice(0, 3).map((src) => (
                                <Link
                                  key={src.id}
                                  href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                    src.chapterId
                                  )}&exam=${encodeURIComponent(src.exam)}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#10121C] border border-zinc-200 dark:border-white/[0.08] hover:border-emerald-500/40 text-[11px] text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
                                >
                                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                    {src.year}
                                  </span>
                                  <span className="truncate max-w-[180px]">{src.chapter}</span>
                                  <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {msg.sources!.map((src, sIdx) => (
                                <div
                                  key={src.id}
                                  className="p-3 rounded-xl bg-white dark:bg-[#10121C] border border-zinc-200 dark:border-white/[0.08] space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                      PYQ #{sIdx + 1} • {src.exam} ({src.year}) • {src.chapter}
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
                                  <div className="flex items-center justify-end">
                                    <Link
                                      href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                        src.chapterId
                                      )}&exam=${encodeURIComponent(src.exam)}`}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                    >
                                      <span>Practice {src.chapter} PYQs</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Feedback & Follow-up Row */}
                      <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleFeedback(msg.id, "HELPFUL")}
                            aria-label="Mark response helpful"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                              msg.feedback === "HELPFUL"
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold"
                                : "bg-white dark:bg-[#10121C] border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            <span>Helpful</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setOpenFlagMenuFor((prev) =>
                                prev === msg.id ? null : msg.id
                              )
                            }
                            aria-label="Report issue with response"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                              msg.feedback && msg.feedback !== "HELPFUL"
                                ? "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-bold"
                                : "bg-white dark:bg-[#10121C] border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            }`}
                          >
                            <ThumbsDown className="w-3 h-3" />
                            <span>
                              {msg.feedback && msg.feedback !== "HELPFUL"
                                ? "Reported"
                                : "Report"}
                            </span>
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
                          <span>Test me with a PYQ →</span>
                        </button>
                      </div>

                      {openFlagMenuFor === msg.id && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] font-mono text-zinc-500">
                            What went wrong?
                          </span>
                          {ISSUE_REASONS.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => handleFeedback(msg.id, r.id)}
                              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 hover:bg-rose-500/20 cursor-pointer"
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-zinc-50 dark:bg-[#151826] border border-zinc-200 dark:border-white/[0.08] inline-flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>Searching verified {targetExam} PYQs & crafting solution...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-rose-600 dark:text-rose-300 font-bold px-1.5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Sticky Composer Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendTutorQuery({});
            }}
            className="p-3 sm:p-4 border-t border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-[#0d0f18]"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendTutorQuery({});
                  }
                }}
                placeholder={
                  language === "Hindi"
                    ? "कोई भी टॉपिक या PYQ डाउट पूछें..."
                    : language === "Hinglish"
                    ? "Koi bhi topic ya PYQ doubt pucho..."
                    : "Ask any topic, shortcut, or PYQ doubt..."
                }
                className="flex-1 resize-none max-h-32 rounded-xl px-3.5 py-2.5 bg-white dark:bg-[#151826] border border-zinc-300/90 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message to AI Tutor"
                className="h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </div>
            {quota && (
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-zinc-500 dark:text-zinc-400 px-1">
                <span>Grounded strictly in official PYQs • Verify critical dates on Exam Pulse</span>
                <span className="lg:hidden font-semibold text-emerald-600 dark:text-emerald-400">
                  {quota.remaining}/{quota.dailyLimit} left
                </span>
              </div>
            )}
          </form>
        </section>
      </div>

      {/* ── MOBILE HISTORY DRAWER ── */}
      {historyOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setHistoryOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <div className="relative w-[290px] max-w-[85vw] h-full bg-white dark:bg-[#10121C] border-l border-zinc-200 dark:border-white/10 p-4 flex flex-col z-10">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-white/10">
              <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-500" />
                Recent Doubt Sessions
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="mt-3 w-full py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Start Fresh Doubt</span>
            </button>

            <div className="mt-3 flex-1 overflow-y-auto space-y-1.5">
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
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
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
          </div>
        </div>
      )}
    </div>
  );
}

export default function AiTutorPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full py-20 flex items-center justify-center text-sm text-zinc-500">
          Loading AI Exam Tutor...
        </div>
      }
    >
      <TutorWorkspaceInner />
    </Suspense>
  );
}
