"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  Globe,
  Loader2,
  Volume2,
  Square,
  AlertCircle,
} from "lucide-react";
import AppleModal from "@/components/ui/AppleModal";
import AiMarkdown from "@/components/ai/AiMarkdown";
import MathText from "@/components/MathText";
import { useUser } from "@/context/UserContext";
import {
  INDIC_LANGUAGES,
  getLanguageConfig,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";

interface InlineChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface InlineAskTutorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  question: {
    id: string;
    text: string;
    chapter?: string;
    year?: number | string | null;
  } | null;
  displayQuestionText?: string;
  studentAnswer?: string | null;
  targetExam?: string;
  language: TutorLanguage;
  onLanguageChange?: (lang: TutorLanguage) => void;
  onBeforeFullTutorNavigate?: () => Promise<void> | void;
}

export default function InlineAskTutorSheet({
  isOpen,
  onClose,
  question,
  displayQuestionText,
  studentAnswer,
  targetExam = "SSC CGL (Tier 1)",
  language,
  onLanguageChange,
  onBeforeFullTutorNavigate,
}: InlineAskTutorSheetProps) {
  const { activeUserId } = useUser();
  const [threads, setThreads] = useState<Record<string, InlineChatTurn[]>>({});
  const [convIds, setConvIds] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoRequestedRef = useRef<Record<string, boolean>>({});
  const convIdsRef = useRef(convIds);
  convIdsRef.current = convIds;

  const qId = question?.id || "";
  const threadKey = `${qId}:${language}`;
  const messages = threads[threadKey] || [];
  const activeLangCfg = getLanguageConfig(language);

  useEffect(() => {
    if (!isOpen) {
      stopActiveSpeech();
      setSpeakingId(null);
      setSpeechProvider(null);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      stopActiveSpeech();
    };
  }, []);

  useEffect(() => {
    if (isOpen && (messages.length > 0 || sending)) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [isOpen, messages.length, sending]);

  const sendInlineDoubt = useCallback(
    async (opts: {
      prompt?: string;
      teachingStyle?: "AUTO" | "BASICS_FIRST" | "FAST_SHORTCUT";
      isAutoInitial?: boolean;
    }) => {
      if (!qId || sending) return;
      const cleanPrompt = (opts.prompt ?? input).trim();
      if (!opts.isAutoInitial && !cleanPrompt) return;

      stopActiveSpeech();
      setSpeakingId(null);
      setErrorMsg(null);
      setSending(true);
      if (!opts.prompt && !opts.isAutoInitial) {
        setInput("");
      }

      const keySnapshot = `${qId}:${language}`;
      const optimisticUserContent =
        cleanPrompt ||
        (studentAnswer
          ? `Explain why my choice (${studentAnswer}) was wrong or right, with a 30s shortcut.`
          : "Explain this PYQ step-by-step with a 30s shortcut.");

      const tempUserId = `u-${Date.now()}`;
      const streamAssistantId = `a-stream-${Date.now()}`;
      setThreads((prev) => ({
        ...prev,
        [keySnapshot]: [
          ...(prev[keySnapshot] || []),
          { id: tempUserId, role: "user", content: optimisticUserContent },
        ],
      }));

      try {
        const guestId =
          activeUserId ||
          (typeof window !== "undefined"
            ? localStorage.getItem("pp_guest_uid")
            : null);

        const res = await fetch("/api/ai/tutor", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(guestId ? { "x-guest-uid": guestId } : {}),
          },
          body: JSON.stringify({
            message: cleanPrompt,
            mode: "EXPLAIN_PYQ",
            language,
            targetExam,
            conversationId: convIdsRef.current[keySnapshot] || undefined,
            questionId: qId,
            studentAnswer: studentAnswer || undefined,
            learnerProfile: {
              teachingStyle: opts.teachingStyle || "AUTO",
            },
            guestId,
            stream: true,
          }),
        });

        const contentType = res.headers.get("content-type") || "";
        if (
          res.ok &&
          res.body &&
          contentType.includes("application/x-ndjson")
        ) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let streamedText = "";
          let receivedDone = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              const evt = JSON.parse(trimmed);
              if (evt.type === "delta" && typeof evt.text === "string") {
                streamedText += evt.text;
                const snapshotText = streamedText;
                setThreads((prev) => {
                  const list = prev[keySnapshot] || [];
                  const hasMsg = list.some((m) => m.id === streamAssistantId);
                  return {
                    ...prev,
                    [keySnapshot]: hasMsg
                      ? list.map((m) =>
                          m.id === streamAssistantId
                            ? { ...m, content: snapshotText }
                            : m
                        )
                      : [
                          ...list,
                          {
                            id: streamAssistantId,
                            role: "assistant",
                            content: snapshotText,
                          },
                        ],
                  };
                });
              } else if (evt.type === "done") {
                receivedDone = true;
                if (evt.conversationId) {
                  setConvIds((prev) => ({
                    ...prev,
                    [keySnapshot]: evt.conversationId,
                  }));
                }
                const finalId = evt.messageId || streamAssistantId;
                const finalAnswer = evt.answer || streamedText;
                setThreads((prev) => {
                  const list = prev[keySnapshot] || [];
                  const hasMsg = list.some((m) => m.id === streamAssistantId);
                  return {
                    ...prev,
                    [keySnapshot]: hasMsg
                      ? list.map((m) =>
                          m.id === streamAssistantId
                            ? { ...m, id: finalId, content: finalAnswer }
                            : m
                        )
                      : [
                          ...list,
                          {
                            id: finalId,
                            role: "assistant",
                            content: finalAnswer,
                          },
                        ],
                  };
                });
              } else if (evt.type === "error") {
                throw new Error(evt.error || "Streaming interrupted.");
              }
            }
          }

          if (!receivedDone && !streamedText.trim()) {
            throw new Error("Unable to get AI Tutor response right now.");
          }
        } else {
          const data = await res.json();
          if (!res.ok || !data?.success || !data.answer) {
            throw new Error(
              data?.error || "Unable to get AI Tutor response right now."
            );
          }

          if (data.conversationId) {
            setConvIds((prev) => ({
              ...prev,
              [keySnapshot]: data.conversationId,
            }));
          }

          const assistantId = data.messageId || `a-${Date.now()}`;
          setThreads((prev) => ({
            ...prev,
            [keySnapshot]: [
              ...(prev[keySnapshot] || []),
              { id: assistantId, role: "assistant", content: data.answer },
            ],
          }));
        }
      } catch (err: any) {
        setErrorMsg(
          err?.message || "Could not reach AI Tutor. Please try again."
        );
        setThreads((prev) => ({
          ...prev,
          [keySnapshot]: (prev[keySnapshot] || []).filter(
            (m) => m.id !== tempUserId && m.id !== streamAssistantId
          ),
        }));
      } finally {
        setSending(false);
      }
    },
    [qId, language, targetExam, studentAnswer, activeUserId, input, sending]
  );

  // Auto-explain in-place on first open for the active question + language
  useEffect(() => {
    if (!isOpen || !qId) return;
    if (messages.length > 0 || sending || autoRequestedRef.current[threadKey]) {
      return;
    }
    autoRequestedRef.current[threadKey] = true;
    void sendInlineDoubt({ isAutoInitial: true });
  }, [isOpen, qId, threadKey, messages.length, sending, sendInlineDoubt]);

  const handleToggleSpeak = async (msgId: string, text: string) => {
    if (speakingId === msgId) {
      stopActiveSpeech();
      setSpeakingId(null);
      setSpeechProvider(null);
      return;
    }
    const guestId =
      activeUserId ||
      (typeof window !== "undefined"
        ? localStorage.getItem("pp_guest_uid")
        : null);
    setSpeakingId(msgId);
    await speakVernacularText({
      text,
      language,
      guestId,
      onStart: (prov) => setSpeechProvider(prov),
      onEnd: () => {
        setSpeakingId((curr) => (curr === msgId ? null : curr));
        setSpeechProvider(null);
      },
    });
  };

  if (!question) return null;

  const fullTutorParams = new URLSearchParams({
    questionId: qId,
    lang: language,
    autoExplain: "1",
  });
  if (studentAnswer) {
    fullTutorParams.set("studentAnswer", studentAnswer);
  }

  return (
    <AppleModal
      isOpen={isOpen}
      onClose={onClose}
      title="Ask AI Tutor"
      subtitle={`${question.chapter || targetExam} • Staying in practice flow`}
      icon={<Sparkles className="w-4 h-4 text-amber-500" />}
      maxWidth="xl"
    >
      <div className="space-y-3 font-sans">
        {/* ── Top Bar: Language Lock + Full Tutor Escape Hatch ── */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
            <Globe className="w-3 h-3 shrink-0" />
            <select
              aria-label="Ask Tutor response language"
              value={language}
              disabled={sending}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                setSavedTutorLanguage(next);
                onLanguageChange?.(next);
              }}
              className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.id === "English" ? "English" : `${l.shortLabel} (${l.id})`}
                </option>
              ))}
            </select>
          </label>

          <Link
            href={`/tutor?${fullTutorParams.toString()}`}
            onClick={() => {
              stopActiveSpeech();
              void onBeforeFullTutorNavigate?.();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            <span>Open Full Tutor / Rough Sheet</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>

        {/* ── Compact Question Context Strip ── */}
        <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2">
          <MathText content={displayQuestionText || question.text} />
        </div>

        {/* ── Scrollable In-Place Doubt Thread ── */}
        <div className="max-h-[42dvh] overflow-y-auto space-y-3 pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl p-3.5 text-[13.5px] leading-relaxed ${
                m.role === "user"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 ml-8 text-xs font-medium"
                  : "bg-zinc-50/90 dark:bg-[#0b0d14] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              }`}
            >
              {m.role === "user" ? (
                <p>{m.content}</p>
              ) : (
                <div className="space-y-2">
                  <AiMarkdown content={m.content} />
                  <div className="pt-1.5 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-zinc-500">
                      {activeLangCfg.nativeName}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleSpeak(m.id, m.content)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        speakingId === msgIdFallback(m.id)
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                          : "bg-white dark:bg-white/[0.05] border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200"
                      }`}
                    >
                      {speakingId === m.id ? (
                        <>
                          <Square className="w-2.5 h-2.5 fill-current" />
                          <span>Stop</span>
                          {(speechProvider === "sarvam" ||
                            speechProvider === "gemini_neural") && (
                            <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20">
                              HD
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {sending && messages[messages.length - 1]?.role !== "assistant" && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/20 flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
              <span>
                AI Tutor is solving in{" "}
                <strong>{activeLangCfg.nativeName}</strong>...
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-300">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => void sendInlineDoubt({ isAutoInitial: true })}
                className="font-bold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* ── 1-Tap Follow-Up Pills ── */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendInlineDoubt({
                prompt:
                  "Explain this step-by-step from zero basics with a simple everyday analogy.",
                teachingStyle: "BASICS_FIRST",
              })
            }
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/[0.08] cursor-pointer disabled:opacity-40"
          >
            🪜 Simpler from basics
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendInlineDoubt({
                prompt:
                  "Show me the fastest 20-second exam-hall shortcut or option elimination trick.",
                teachingStyle: "FAST_SHORTCUT",
              })
            }
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/[0.08] cursor-pointer disabled:opacity-40"
          >
            ⚡ 20s exam trick
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendInlineDoubt({
                prompt: studentAnswer
                  ? `Specifically explain why Option ${studentAnswer} is wrong and what trap students fall into.`
                  : "What is the #1 common trap students make on this question?",
              })
            }
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/[0.08] cursor-pointer disabled:opacity-40"
          >
            ⚠️ {studentAnswer ? `Why not ${studentAnswer}?` : "Common trap"}
          </button>
        </div>

        {/* ── Inline Follow-Up Composer ── */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendInlineDoubt({});
          }}
          className="flex items-center gap-2 pt-1 border-t border-black/[0.06] dark:border-white/[0.06]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask a follow-up doubt in ${activeLangCfg.nativeName}...`}
            disabled={sending}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send doubt"
            className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition-all cursor-pointer active:scale-95 shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </AppleModal>
  );
}

function msgIdFallback(id: string): string {
  return id;
}
