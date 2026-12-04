"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Cpu,
  CheckCircle2,
  XCircle,
  Bookmark,
  ArrowRight,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  BellRing,
  ExternalLink,
  CalendarCheck,
  ShieldCheck,
  Globe,
  Loader2,
  Volume2,
  Square,
} from "lucide-react";
import MathText from "@/components/MathText";
import { getQuestionMarkingScheme } from "@/lib/analytics/examBenchmarks";
import { evaluateAnswerCorrectness, normalizeOfficialKey } from "@/lib/examUtils";
import { submitExamAttempt } from "@/actions/exam";
import { toggleBookmarkAction } from "@/actions/bookmarks";
import {
  INDIC_LANGUAGES,
  getLanguageConfig,
  getSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { speakVernacularText, stopActiveSpeech } from "@/lib/ai/speechClient";
import type {
  AgentTraceStep,
  AgentWidgetPayload,
} from "@/lib/ai/tutorAgent";

export function AgentTraceBadge({ trace }: { trace?: AgentTraceStep[] }) {
  const [open, setOpen] = useState(false);

  if (!Array.isArray(trace) || trace.length === 0) return null;

  const totalMs = trace.reduce((sum, s) => sum + (s.durationMs || 0), 0);
  const hasSelfCorrection = trace.some((s) => s.selfCorrected);

  return (
    <div className="w-full space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] border border-black/[0.07] dark:border-white/[0.09] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
      >
        <Cpu className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          {trace.length} Agent {trace.length === 1 ? "Tool" : "Tools"} • {totalMs}ms
        </span>
        {hasSelfCorrection && (
          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
            ↻ Self-Corrected
          </span>
        )}
        {open ? (
          <ChevronUp className="w-3 h-3 opacity-60" />
        ) : (
          <ChevronDown className="w-3 h-3 opacity-60" />
        )}
      </button>

      {open && (
        <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#10131F] border border-zinc-200/80 dark:border-white/[0.08] space-y-2 text-xs">
          {trace.map((step) => (
            <div
              key={`${step.step}-${step.tool}`}
              className="flex items-start justify-between gap-2 pb-2 last:pb-0 border-b border-zinc-200/60 dark:border-white/[0.05] last:border-b-0"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {step.label}
                  </span>
                  <code className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.07] text-zinc-700 dark:text-emerald-300">
                    {step.tool}
                  </code>
                  {step.selfCorrected && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <RotateCcw className="w-2.5 h-2.5" /> Auto-Refined
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 break-words">
                  {step.resultSummary}
                </p>
              </div>
              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                {step.durationMs}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InlinePyqQuizWidget({
  widget,
  activeUserId,
  activeLanguage = "English",
}: {
  widget: Extract<AgentWidgetPayload, { type: "INLINE_QUIZ" }>;
  activeUserId: string;
  activeLanguage?: TutorLanguage;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedVaultIds, setSavedVaultIds] = useState<Record<string, boolean>>({});
  const [telemetrySaved, setTelemetrySaved] = useState(false);
  const [savingTelemetry, setSavingTelemetry] = useState(false);
  const [mountedAt] = useState(() => Date.now());
  const [bilingualLang, setBilingualLang] = useState<TutorLanguage>(() =>
    activeLanguage !== "English"
      ? activeLanguage
      : getSavedTutorLanguage() !== "English"
      ? getSavedTutorLanguage()
      : "Hindi"
  );
  const [showVernacular, setShowVernacular] = useState(false);
  const [translatingQ, setTranslatingQ] = useState(false);
  const [translatedQuestions, setTranslatedQuestions] = useState<
    Record<string, { questionText: string; options: Array<{ label: string; text: string }> }>
  >({});
  const [speakingQuizId, setSpeakingQuizId] = useState<string | null>(null);

  const questions = widget.questions;
  if (!questions || questions.length === 0) return null;

  const currentQ = questions[activeIdx] || questions[0];
  const picked = answers[currentQ.id] || null;
  const targetLang: TutorLanguage =
    activeLanguage !== "English" ? activeLanguage : bilingualLang;
  const cacheKey = `${currentQ.id}:${targetLang}`;
  const activeTranslation = showVernacular ? translatedQuestions[cacheKey] : null;
  const targetLangCfg = getLanguageConfig(targetLang);

  const handleToggleVernacularQuestion = async (overrideLang?: TutorLanguage) => {
    const langToUse = overrideLang || targetLang;
    if (!overrideLang && showVernacular && translatedQuestions[`${currentQ.id}:${langToUse}`]) {
      setShowVernacular(false);
      return;
    }

    setBilingualLang(langToUse);
    setShowVernacular(true);
    const key = `${currentQ.id}:${langToUse}`;
    if (translatedQuestions[key]) return;

    setTranslatingQ(true);
    try {
      const res = await fetch("/api/ai/vernacular", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          kind: "PYQ_QUESTION",
          language: langToUse,
          questionText: currentQ.text,
          options: currentQ.options,
          guestId: activeUserId || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data?.questionText) {
        setTranslatedQuestions((prev) => ({ ...prev, [key]: json.data }));
      } else {
        setShowVernacular(false);
      }
    } catch {
      setShowVernacular(false);
    } finally {
      setTranslatingQ(false);
    }
  };

  const handleListenQuestion = async () => {
    if (speakingQuizId === currentQ.id) {
      stopActiveSpeech();
      setSpeakingQuizId(null);
      return;
    }
    const qStem = activeTranslation?.questionText || currentQ.text;
    const opts = (activeTranslation?.options || currentQ.options)
      .map((o) => `Option ${o.label}: ${o.text}`)
      .join(". ");
    setSpeakingQuizId(currentQ.id);
    await speakVernacularText({
      text: `${qStem}. ${opts}`,
      language: activeTranslation ? targetLang : "English",
      guestId: activeUserId || undefined,
      onEnd: () => setSpeakingQuizId((c) => (c === currentQ.id ? null : c)),
    });
  };

  const checkOptionRight = (
    q: (typeof questions)[number],
    optLabel: string,
    optText: string
  ) => {
    const pseudoDbQ = {
      type: "MCQ",
      correctAnswer: q.correctAnswer,
      optA: q.options.find((o) => o.label === "A")?.text || null,
      optB: q.options.find((o) => o.label === "B")?.text || null,
      optC: q.options.find((o) => o.label === "C")?.text || null,
      optD: q.options.find((o) => o.label === "D")?.text || null,
    };
    return (
      evaluateAnswerCorrectness(pseudoDbQ, optLabel) ||
      evaluateAnswerCorrectness(pseudoDbQ, optText)
    );
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => {
    const sel = answers[q.id];
    if (!sel) return false;
    const optObj = q.options.find((o) => o.label === sel);
    return checkOptionRight(q, sel, optObj?.text || "");
  }).length;

  const handleSelectOption = (label: string) => {
    if (answers[currentQ.id]) return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: label }));
  };

  const handleSaveToVault = async (qId: string) => {
    if (!activeUserId) return;
    setSavedVaultIds((prev) => ({ ...prev, [qId]: true }));
    try {
      await toggleBookmarkAction({
        userId: activeUserId,
        questionId: qId,
        tag: "CONCEPT_DOUBT",
        forceAction: "bookmark",
      });
    } catch {}
  };

  const handleRecordQuizTelemetry = async () => {
    if (!activeUserId || telemetrySaved || savingTelemetry) return;
    setSavingTelemetry(true);
    try {
      const elapsedTotalSecs = Math.max(
        questions.length * 4,
        Math.round((Date.now() - mountedAt) / 1000)
      );
      const avgTimePerQ = Math.max(
        4,
        Math.min(180, Math.round(elapsedTotalSecs / Math.max(1, questions.length)))
      );

      let netScore = 0;
      const payload = questions.map((q) => {
        const sel = answers[q.id] || null;
        const optObj = q.options.find((o) => o.label === sel);
        const isCorrect = sel
          ? checkOptionRight(q, sel, optObj?.text || "")
          : false;
        const scheme = getQuestionMarkingScheme(widget.examName);
        if (isCorrect) netScore += scheme.posMarks;
        else if (sel) netScore -= scheme.negMarks;

        return {
          questionId: q.id,
          selectedOption: optObj?.text || sel,
          isCorrect,
          timeSpent: sel ? avgTimePerQ : 0,
          visits: 1,
          swaps: 0,
        };
      });
      await submitExamAttempt(
        activeUserId,
        `${widget.examName} • AI Agent PYQ Drill`,
        payload,
        elapsedTotalSecs,
        Math.round(netScore * 100) / 100
      );
      setTelemetrySaved(true);
    } catch {
      // Fail gracefully
    } finally {
      setSavingTelemetry(false);
    }
  };

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-emerald-500/30 p-3.5 sm:p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
            {widget.title}
          </span>
        </div>
        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
          Score: {correctCount}/{questions.length}
        </span>
      </div>

      {/* Question Switcher Pills */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {questions.map((q, idx) => {
            const ans = answers[q.id];
            const isCurr = idx === activeIdx;
            const optObj = q.options.find((o) => o.label === ans);
            const right = ans ? checkOptionRight(q, ans, optObj?.text || "") : null;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  isCurr
                    ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-zinc-900 dark:border-white"
                    : right === true
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                    : right === false
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                    : "bg-white dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10"
                }`}
              >
                Q{idx + 1}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleToggleVernacularQuestion()}
            disabled={translatingQ}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              showVernacular
                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                : "bg-white dark:bg-white/[0.04] border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300"
            }`}
          >
            {translatingQ ? (
              <Loader2 className="w-3 h-3 animate-spin text-emerald-500" />
            ) : (
              <Globe className="w-3 h-3 text-emerald-500" />
            )}
            <span>
              {showVernacular ? `EN ⇄ ${targetLangCfg.shortLabel}` : `Read in ${targetLangCfg.shortLabel}`}
            </span>
          </button>

          {activeLanguage === "English" && (
            <select
              aria-label="Choose quiz translation language"
              value={bilingualLang}
              onChange={(e) =>
                handleToggleVernacularQuestion(e.target.value as TutorLanguage)
              }
              className="px-1.5 py-1 rounded-lg bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 text-[10.5px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
            >
              {INDIC_LANGUAGES.filter((l) => l.id !== "English").map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleListenQuestion}
            title="Listen to PYQ aloud"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border bg-white dark:bg-white/[0.04] border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            {speakingQuizId === currentQ.id ? (
              <Square className="w-2.5 h-2.5 fill-current text-emerald-500" />
            ) : (
              <Volume2 className="w-3 h-3 text-emerald-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSaveToVault(currentQ.id)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              savedVaultIds[currentQ.id]
                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                : "bg-white dark:bg-white/[0.04] border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300"
            }`}
          >
            <Bookmark className="w-3 h-3" />
            <span>{savedVaultIds[currentQ.id] ? "Saved" : "Save"}</span>
          </button>
        </div>
      </div>

      {/* Question Stem (Bilingual-capable) */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-mono font-semibold text-zinc-400">
          {widget.examName} ({currentQ.year}) • {currentQ.chapter}
        </span>
        {activeTranslation ? (
          <div className="space-y-1.5">
            <div className="text-[13.5px] sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed font-medium">
              <MathText content={activeTranslation.questionText} />
            </div>
            <div className="text-[11.5px] text-zinc-500 dark:text-zinc-400 leading-relaxed border-l-2 border-emerald-500/35 pl-2.5">
              <MathText content={currentQ.text} />
            </div>
          </div>
        ) : (
          <div className="text-[13.5px] sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
            <MathText content={currentQ.text} />
          </div>
        )}
      </div>

      {/* Options */}
      <div className="space-y-1.5">
        {currentQ.options.map((opt) => {
          const isSelected = picked === opt.label;
          const isCorrectOpt = checkOptionRight(currentQ, opt.label, opt.text);
          const translatedOptText = activeTranslation?.options?.find(
            (to) => to.label === opt.label
          )?.text;

          let cls =
            "bg-white dark:bg-[#161926] border-zinc-200/90 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:border-emerald-500/40";
          if (picked) {
            if (isCorrectOpt) {
              cls =
                "bg-emerald-500/12 border-emerald-500/50 text-emerald-950 dark:text-emerald-100 font-semibold";
            } else if (isSelected && !isCorrectOpt) {
              cls =
                "bg-rose-500/12 border-rose-500/50 text-rose-950 dark:text-rose-100";
            } else {
              cls =
                "bg-white/60 dark:bg-[#161926]/60 border-zinc-200/60 dark:border-white/[0.05] opacity-70";
            }
          }

          return (
            <button
              key={opt.label}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handleSelectOption(opt.label)}
              className={`w-full text-left px-3 py-2 rounded-xl border text-xs sm:text-[13px] flex items-center justify-between gap-2 transition-all ${
                picked ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
              } ${cls}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-5 h-5 rounded-md bg-zinc-100 dark:bg-white/10 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                  {opt.label}
                </span>
                <div className="min-w-0 leading-snug pt-0.5 space-y-0.5">
                  <MathText
                    content={translatedOptText || opt.text}
                    className="option-math"
                  />
                  {translatedOptText && translatedOptText !== opt.text && (
                    <div className="text-[10.5px] text-zinc-400">
                      <MathText content={opt.text} className="option-math" />
                    </div>
                  )}
                </div>
              </div>
              {picked && isCorrectOpt && (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              {picked && isSelected && !isCorrectOpt && (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Instant Feedback & Next / Sync Telemetry Bar */}
      {picked && (
        <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-zinc-600 dark:text-zinc-300">
            Official Key:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {normalizeOfficialKey(
                currentQ.correctAnswer,
                currentQ.options.map((o) => o.text)
              ).label || currentQ.correctAnswer}
            </strong>
          </span>

          {activeIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setActiveIdx((i) => i + 1)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next PYQ</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          ) : answeredCount === questions.length ? (
            <button
              type="button"
              onClick={handleRecordQuizTelemetry}
              disabled={telemetrySaved || savingTelemetry}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {telemetrySaved
                  ? "Synced to Analytics ✓"
                  : savingTelemetry
                  ? "Syncing..."
                  : "Sync Score to Analytics"}
              </span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function WorkflowBriefWidget({
  widget,
}: {
  widget: Extract<AgentWidgetPayload, { type: "WORKFLOW_BRIEF" }>;
}) {
  const [langTab, setLangTab] = useState<"en" | "hi">("en");
  const hasAnyHindi = widget.notices.some((n) => Boolean(n.summaryHi?.trim()));

  return (
    <div
      className={`rounded-2xl p-3.5 sm:p-4 space-y-3 border ${
        widget.hasUrgentAlert && widget.exactExamMatch
          ? "bg-amber-500/[0.06] dark:bg-[#14131D] border-amber-500/35"
          : "bg-zinc-50 dark:bg-[#111420] border-emerald-500/30"
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <BellRing
            className={`w-3.5 h-3.5 shrink-0 ${
              widget.hasUrgentAlert && widget.exactExamMatch
                ? "text-amber-500"
                : "text-emerald-500"
            }`}
          />
          <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
            Official Exam Workflow • {widget.examName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasAnyHindi && (
            <div className="inline-flex rounded-lg p-0.5 bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setLangTab("en")}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                  langTab === "en"
                    ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLangTab("hi")}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                  langTab === "hi"
                    ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                हिं
              </button>
            </div>
          )}

          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            <ShieldCheck className="w-3 h-3" />
            <span>Verified</span>
          </span>
        </div>
      </div>

      {widget.notices.length === 0 ? (
        <p className="text-xs text-zinc-600 dark:text-zinc-300">
          No active government circulars queued right now. Enable live alerts on Exam Pulse to get instant admit card &amp; schedule notifications.
        </p>
      ) : (
        <div className="space-y-2">
          {widget.notices.slice(0, 2).map((n) => (
            <div
              key={n.id}
              className="p-2.5 rounded-xl bg-white dark:bg-[#161926] border border-zinc-200/80 dark:border-white/[0.07] space-y-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-700 dark:text-amber-300">
                  {n.updateType.replace(/_/g, " ")}
                </span>
                <span className="text-[10px] font-mono text-zinc-400 truncate">
                  {n.sourcePortal}
                </span>
              </div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white leading-snug">
                {n.title}
              </p>
              <p className="text-[11.5px] text-zinc-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                {langTab === "hi" && n.summaryHi ? n.summaryHi : n.summaryEn}
              </p>
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-zinc-400">
                  {new Date(n.detectedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                {n.officialUrl && (
                  <a
                    href={n.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    <span>Official Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {widget.examGuideUrl && (
            <Link
              href={widget.examGuideUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Open Checklist in Exam Guide →</span>
            </Link>
          )}
          <Link
            href={widget.recalibrateUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white/10 text-white text-xs font-bold hover:opacity-90 transition-opacity"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Study Plan</span>
          </Link>
        </div>

        <Link
          href={widget.allUpdatesUrl}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          <span>Circulars</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

export function AgentWidgetsList({
  widgets,
  activeUserId,
  activeLanguage = "English",
}: {
  widgets?: AgentWidgetPayload[];
  activeUserId: string;
  activeLanguage?: TutorLanguage;
}) {
  if (!Array.isArray(widgets) || widgets.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-1">
      {widgets.map((w, idx) => {
        if (w.type === "INLINE_QUIZ") {
          return (
            <InlinePyqQuizWidget
              key={`quiz-${idx}`}
              widget={w}
              activeUserId={activeUserId}
              activeLanguage={activeLanguage}
            />
          );
        }
        if (w.type === "WORKFLOW_BRIEF") {
          return <WorkflowBriefWidget key={`wf-${idx}`} widget={w} />;
        }
        if (w.type === "VAULT_SAVED") {
          return (
            <div
              key={`vault-${idx}`}
              className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <Bookmark className="w-3.5 h-3.5" />
                Saved {w.chapter} PYQ to Revision Hub ({w.tag.replace(/_/g, " ")})
              </span>
              <Link
                href="/revision?tab=saved"
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
              >
                Open Saved →
              </Link>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
