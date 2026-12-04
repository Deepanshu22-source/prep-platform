"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Mic,
  X,
  Volume2,
  Square,
  Loader2,
  ArrowUp,
  Check,
  Radio,
  Globe,
  Sparkles,
} from "lucide-react";
import AiMarkdown from "./AiMarkdown";
import {
  INDIC_LANGUAGES,
  getLanguageConfig,
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { useTwoWayVoice } from "@/lib/ai/useTwoWayVoice";

export interface TwoWayVoiceSheetProps {
  isOpen: boolean;
  onClose: () => void;
  domain: "PRACTICE_DOUBT" | "PERFORMANCE_COACH" | "CITIZEN_NOTICE";
  title: string;
  subtitle?: string;
  contextData: string;
  initialGreeting?: string;
  starterPrompts?: string[];
  guestId?: string | null;
}

interface SheetTurn {
  id: string;
  role: "user" | "assistant";
  markdown: string;
}

export default function TwoWayVoiceSheet({
  isOpen,
  onClose,
  domain,
  title,
  subtitle,
  contextData,
  initialGreeting,
  starterPrompts = [],
  guestId,
}: TwoWayVoiceSheetProps) {
  const [mounted, setMounted] = useState(false);
  const [language, setLanguage] = useState<TutorLanguage>("English");
  const [twoWayLoop, setTwoWayLoop] = useState(true);
  const [turns, setTurns] = useState<SheetTurn[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const turnsRef = useRef<SheetTurn[]>([]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  const sendVoiceOrTextTurn = async (
    userText: string,
    detectedLang: TutorLanguage,
    speakBack: boolean
  ) => {
    const clean = userText.trim();
    if (!clean || thinking) return;

    setInput("");
    const uTurn: SheetTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      markdown: clean,
    };
    const prevTurns = turnsRef.current;
    setTurns([...prevTurns, uTurn]);
    setThinking(true);

    try {
      const resolvedGuest =
        guestId ||
        (typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null);

      const res = await fetch("/api/ai/voice-turn", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(resolvedGuest ? { "x-guest-uid": resolvedGuest } : {}),
        },
        body: JSON.stringify({
          domain,
          contextTitle: title,
          contextData,
          language: detectedLang,
          message: clean,
          guestId: resolvedGuest,
          history: prevTurns.slice(-8).map((t) => ({
            role: t.role === "assistant" ? "model" : "user",
            text: t.markdown,
          })),
        }),
      });
      const data = await res.json();
      setThinking(false);

      if (!res.ok || !data?.success) {
        voice.setVoiceError(data?.error || "Could not reach voice coach.");
        return;
      }

      const nextLang: TutorLanguage = data.language || detectedLang;
      if (nextLang !== language) {
        setLanguage(nextLang);
        setSavedTutorLanguage(nextLang);
      }

      const aTurn: SheetTurn = {
        id: `a-${Date.now()}`,
        role: "assistant",
        markdown: data.replyMarkdown,
      };
      setTurns((curr) => [...curr, aTurn]);

      if (speakBack) {
        await voice.speakReply(data.replyMarkdown, nextLang, {
          autoReopenMic: twoWayLoop,
        });
      }
    } catch {
      setThinking(false);
      voice.setVoiceError("Network hiccup — tap mic or try again.");
    }
  };

  const voice = useTwoWayVoice({
    language,
    guestId,
    twoWayLoopEnabled: twoWayLoop,
    onLanguageAutoSwitch: (nextLang) => {
      setLanguage(nextLang);
      setSavedTutorLanguage(nextLang);
    },
    onTranscriptReady: (transcript, detectedLang) => {
      sendVoiceOrTextTurn(transcript, detectedLang, true);
    },
  });

  useEffect(() => {
    setMounted(true);
    setLanguage(getSavedTutorLanguage());
  }, []);

  useEffect(() => {
    if (!isOpen) {
      voice.cancelAllVoice();
      return;
    }
    const saved = getSavedTutorLanguage();
    setLanguage(saved);
    const defaultOpener =
      initialGreeting ||
      (domain === "CITIZEN_NOTICE"
        ? "Tap the mic and ask anything about eligibility, age limit, dates, or next steps in your language."
        : domain === "PERFORMANCE_COACH"
        ? "Tap the mic and ask how to boost your score, fix weak chapters, or stop negative marks."
        : "Tap the mic and ask where you got stuck on this PYQ — we'll talk two-way until it clicks!");
    setTurns([{ id: "init", role: "assistant", markdown: defaultOpener }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, title]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, thinking, voice.phase]);

  if (!mounted || !isOpen) return null;

  const langCfg = getLanguageConfig(language);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 font-sans"
      onClick={() => {
        voice.cancelAllVoice();
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D101B] border border-zinc-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-50/90 dark:bg-[#121626]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-white truncate">
                {title}
              </h3>
            </div>
            {subtitle && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* 2-Way Auto-Loop Toggle */}
            <button
              type="button"
              onClick={() => setTwoWayLoop((p) => !p)}
              title="Hands-free 2-way conversation (auto-sleeps after 5s silence)"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                twoWayLoop
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                  : "bg-zinc-100 dark:bg-white/[0.06] border-zinc-200 dark:border-white/10 text-zinc-500"
              }`}
            >
              <Radio className="w-3 h-3" />
              <span>2-Way {twoWayLoop ? "ON" : "OFF"}</span>
            </button>

            {/* 13-Language Selector */}
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[10.5px] font-bold text-zinc-700 dark:text-zinc-200">
              <Globe className="w-3 h-3 text-emerald-500 shrink-0" />
              <select
                aria-label="Choose voice agent language"
                value={language}
                onChange={(e) => {
                  const next = e.target.value as TutorLanguage;
                  setLanguage(next);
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
              onClick={() => {
                voice.cancelAllVoice();
                onClose();
              }}
              aria-label="Close voice sheet"
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stream */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
          {turns.map((t) =>
            t.role === "user" ? (
              <div key={t.id} className="flex justify-end">
                <div className="max-w-[84%] px-3.5 py-2 rounded-2xl bg-zinc-100 dark:bg-[#1B2032] text-zinc-900 dark:text-zinc-100 text-xs sm:text-sm">
                  {t.markdown}
                </div>
              </div>
            ) : (
              <div key={t.id} className="space-y-1.5">
                <div className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-100 leading-relaxed">
                  <AiMarkdown content={t.markdown} />
                </div>
                {t.id !== "init" && (
                  <button
                    type="button"
                    onClick={() =>
                      voice.phase === "speaking"
                        ? voice.cancelAllVoice()
                        : voice.speakReply(t.markdown, language, {
                            autoReopenMic: false,
                          })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer"
                  >
                    {voice.phase === "speaking" ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" />
                        <span>Replay</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )
          )}

          {thinking && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
              <span>{langCfg.transcribingLabel}</span>
            </div>
          )}

          {voice.voiceError && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
              {voice.voiceError}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Starter Pills + 2-Way Voice Orb Composer */}
        <div className="shrink-0 px-3.5 pb-3.5 pt-2 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-2 bg-white dark:bg-[#0D101B]">
          {turns.length <= 1 && starterPrompts.length > 0 && !thinking && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {starterPrompts.map((sp, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendVoiceOrTextTurn(sp, language, true)}
                  className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  {sp}
                </button>
              ))}
            </div>
          )}

          {voice.phase === "listening" ? (
            <div className="rounded-full bg-emerald-500/12 border border-emerald-500/40 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-0.5 h-4 shrink-0">
                  {voice.vadBars.map((lvl, bIdx) => (
                    <span
                      key={bIdx}
                      style={{ height: `${Math.round(lvl * 16)}px` }}
                      className="w-1 rounded-full bg-emerald-500 transition-all duration-75"
                    />
                  ))}
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  0:{String(voice.seconds).padStart(2, "0")}
                </span>
                <span className="text-xs text-zinc-700 dark:text-zinc-200 truncate">
                  {voice.livePreview
                    ? `"${voice.livePreview}"`
                    : langCfg.listeningLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={voice.cancelAllVoice}
                  className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={voice.finishListeningNow}
                  className="w-8 h-8 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ) : voice.phase === "transcribing" ? (
            <div className="rounded-full bg-zinc-100 dark:bg-[#151826] border border-emerald-500/35 px-4 py-2 flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
              <span className="truncate">{langCfg.transcribingLabel}</span>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (input.trim()) sendVoiceOrTextTurn(input, language, false);
              }}
              className="rounded-full bg-zinc-100 dark:bg-[#151826] border border-zinc-200 dark:border-white/10 pl-3.5 pr-1.5 py-1 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={thinking}
                placeholder={langCfg.placeholder}
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none py-1.5"
              />

              <button
                type="button"
                onClick={voice.startListening}
                disabled={thinking}
                title={
                  voice.phase === "speaking"
                    ? "Interrupt & speak now"
                    : "Start 2-way voice conversation"
                }
                className={`h-8 px-2.5 rounded-full font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
                  voice.phase === "speaking"
                    ? "bg-emerald-500 text-zinc-950 animate-pulse"
                    : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{voice.phase === "speaking" ? "Interrupt" : "Talk"}</span>
              </button>

              <button
                type="submit"
                disabled={thinking || !input.trim()}
                aria-label="Send message"
                className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
