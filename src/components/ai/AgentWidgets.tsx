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
  AlertTriangle,
  Zap,
  Target,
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
import {
  recordObservedTopicAttempt,
  recordSpacedReviewOutcome,
} from "@/lib/learningEngine";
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
    try {
      const optObj = currentQ.options.find((o) => o.label === label);
      const isRight = checkOptionRight(currentQ, label, optObj?.text || "");
      const spent = Math.max(8, Math.min(120, Math.round((Date.now() - mountedAt) / 1000)));
      recordObservedTopicAttempt({
        examName: widget.examName,
        chapterName: currentQ.chapter || widget.topic,
        questionId: currentQ.id,
        isCorrect: isRight,
        timeSpentSec: spent,
      });
      recordSpacedReviewOutcome({
        questionId: currentQ.id,
        examName: widget.examName,
        chapterName: currentQ.chapter || widget.topic,
        isCorrect: isRight,
        timeSpentSec: spent,
        initialImmediateDue: !isRight,
      });
    } catch {}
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

  const uniqueChapters =
    widget.chaptersCovered && widget.chaptersCovered.length > 0
      ? widget.chaptersCovered
      : Array.from(new Set(questions.map((q) => q.chapter).filter(Boolean)));
  const isMixedQuiz =
    widget.quizMode === "MIXED_CHAPTERS" || uniqueChapters.length > 1;
  const accuracyPct =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-emerald-500/30 p-3.5 sm:p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
            {widget.title}
          </span>
          {isMixedQuiz && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/25">
              🔀 Mixed • {uniqueChapters.length} Chapters
            </span>
          )}
          {widget.adaptiveLevelLabel && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
              🎯 {widget.adaptiveLevelLabel}
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
          Score: {correctCount}/{questions.length}
        </span>
      </div>

      {/* Question Switcher Pills (Cleanly scrollable/wrappable for 1 to 10 Qs on 360px mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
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
              title={`${q.chapter} (${q.year})`}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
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

      {/* Chapter Tag + Vernacular / Audio / Vault Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 truncate max-w-[220px] sm:max-w-xs">
            📚 {currentQ.chapter}
          </span>
          <span className="text-[10px] font-mono font-semibold text-zinc-400">
            {widget.examName} ({currentQ.year})
          </span>
          {currentQ.difficulty && (
            <span
              className={`text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded ${
                currentQ.difficulty === "EASY"
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : currentQ.difficulty === "HARD"
                  ? "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
              }`}
            >
              {currentQ.difficulty}
            </span>
          )}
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

      {/* Instant Feedback, Verified Shortcut & Prev/Next / Sync Telemetry Bar */}
      {picked && (
        <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-2">
          {currentQ.shortcutHint && (
            <div className="rounded-xl bg-white/80 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.07] px-2.5 py-2 text-[11.5px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <MathText content={currentQ.shortcutHint} />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-zinc-600 dark:text-zinc-300">
              Official Key:{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {normalizeOfficialKey(
                  currentQ.correctAnswer,
                  currentQ.options.map((o) => o.text)
                ).label || currentQ.correctAnswer}
              </strong>
              <span className="ml-2 text-[11px] text-zinc-400">
                ({answeredCount}/{questions.length} answered)
              </span>
            </span>

            <div className="flex items-center gap-1.5">
              {activeIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  ← Prev
                </button>
              )}

              {activeIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => i + 1)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Next PYQ ({activeIdx + 2}/{questions.length})</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : null}
            </div>
          </div>

          {answeredCount === questions.length && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                Quiz Complete: {correctCount}/{questions.length} ({accuracyPct}% accuracy)
                {isMixedQuiz ? ` across ${uniqueChapters.length} chapters` : ""}
              </span>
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
            </div>
          )}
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

export function RoughSheetForensicsWidget({
  widget,
  activeUserId,
  activeLanguage = "English",
  onRequestPracticeTopic,
}: {
  widget: Extract<AgentWidgetPayload, { type: "ROUGH_SHEET_FORENSICS" }>;
  activeUserId: string;
  activeLanguage?: TutorLanguage;
  onRequestPracticeTopic?: (topic: string) => void;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [planStatus, setPlanStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );

  const { report, examName } = widget;
  const isError = report.modeDetected === "HANDWRITTEN_ERROR_FOUND";
  const isAllCorrect = report.modeDetected === "HANDWRITTEN_ALL_CORRECT";
  const isUnreadable = report.modeDetected === "UNREADABLE_OR_INVALID";

  const handleToggleSpeak = async () => {
    if (speaking) {
      stopActiveSpeech();
      setSpeaking(false);
      return;
    }
    const textToSpeak =
      report.spokenSummary || report.headlineVerdict || "Step audit complete.";
    setSpeaking(true);
    await speakVernacularText({
      text: textToSpeak,
      language: activeLanguage,
      guestId: activeUserId || undefined,
      onEnd: () => setSpeaking(false),
    });
  };

  const handleInjectToPlan = async () => {
    if (!activeUserId || planStatus !== "idle") return;
    setPlanStatus("saving");
    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          action: "INJECT_REMEDIAL",
          targetExam: examName,
          remedialChapterName: report.detectedChapter,
          remedialSubjectName: report.detectedSubject,
          guestId: activeUserId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setPlanStatus("saved");
      } else {
        setPlanStatus("idle");
        window.location.href = `/study-plan?focus=${encodeURIComponent(
          report.detectedChapter
        )}`;
      }
    } catch {
      setPlanStatus("idle");
    }
  };

  if (isUnreadable) {
    return (
      <div className="rounded-2xl bg-amber-500/[0.06] border border-amber-500/30 p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Clearer Rough-Sheet Photo Needed</span>
        </div>
        <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
          {report.spokenSummary || report.headlineVerdict}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white dark:bg-[#111420] border border-zinc-200/90 dark:border-white/[0.09] overflow-hidden shadow-2xs">
      {/* 1. Forensic Verdict Header */}
      <div
        className={`px-3.5 sm:px-4 py-3 border-b flex items-center justify-between gap-2 flex-wrap ${
          isError
            ? "bg-rose-500/[0.07] border-rose-500/20"
            : isAllCorrect
            ? "bg-emerald-500/[0.07] border-emerald-500/20"
            : "bg-sky-500/[0.07] border-sky-500/20"
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              isError
                ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                : isAllCorrect
                ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30"
                : "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30"
            }`}
          >
            {isError ? (
              <>
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Step {report.firstBrokenLine ?? 1} Slip • {report.mistakeTag}
                </span>
              </>
            ) : isAllCorrect ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Rough Work Verified 100%</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Question Extracted &amp; Solved</span>
              </>
            )}
          </span>

          <span className="text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-300 truncate">
            {report.detectedChapter}
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggleSpeak}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer shrink-0 ${
            speaking
              ? "bg-emerald-500 text-zinc-950 border-emerald-500"
              : "bg-white/80 dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200 border-black/[0.08] dark:border-white/[0.1] hover:border-emerald-500/40"
          }`}
        >
          {speaking ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Listen</span>
            </>
          )}
        </button>
      </div>

      <div className="p-3.5 sm:p-4 space-y-3.5">
        {/* 2. Extracted Problem Stem */}
        {report.extractedQuestion && (
          <div className="p-2.5 sm:p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider font-bold text-zinc-400">
              Detected Problem
            </p>
            <div className="text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
              <MathText content={report.extractedQuestion} />
            </div>
          </div>
        )}

        {/* 3. Line-by-Line Forensic Step Audit */}
        {report.steps.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider font-bold text-zinc-400">
              {report.modeDetected === "PRINTED_QUESTION_ONLY"
                ? "Verified Step-by-Step Solution"
                : "Line-by-Line Handwritten Step Audit"}
            </p>

            <div className="space-y-2">
              {report.steps.map((step) => {
                const stepIsErr = step.status === "ERROR_HERE";
                const stepIsCascaded = step.status === "CASCADED";

                return (
                  <div
                    key={step.lineNumber}
                    className={`rounded-xl p-2.5 sm:p-3 border transition-colors ${
                      stepIsErr
                        ? "bg-rose-500/[0.07] border-rose-500/35"
                        : stepIsCascaded
                        ? "bg-amber-500/[0.04] border-amber-500/20 opacity-85"
                        : "bg-zinc-50/70 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                          stepIsErr
                            ? "bg-rose-500 text-white"
                            : stepIsCascaded
                            ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {stepIsErr ? "!" : stepIsCascaded ? "↳" : "✓"}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold uppercase text-zinc-500 dark:text-zinc-400">
                            Line {step.lineNumber}
                            {stepIsErr
                              ? " • Exact Mistake Found Here"
                              : stepIsCascaded
                              ? " • Carried Forward From Above"
                              : ""}
                          </span>
                        </div>

                        {step.studentLatex && (
                          <div
                            className={`text-xs sm:text-[13.5px] font-medium leading-relaxed ${
                              stepIsErr
                                ? "text-rose-800 dark:text-rose-200"
                                : "text-zinc-900 dark:text-zinc-100"
                            }`}
                          >
                            {stepIsErr && (
                              <span className="text-[10px] font-mono uppercase font-bold text-rose-600 dark:text-rose-400 mr-1.5">
                                Wrote:
                              </span>
                            )}
                            <MathText content={step.studentLatex} />
                          </div>
                        )}

                        {stepIsErr && step.correctedLatex && (
                          <div className="p-2 rounded-lg bg-emerald-500/[0.1] border border-emerald-500/30 text-xs sm:text-[13.5px] font-semibold text-emerald-900 dark:text-emerald-200">
                            <span className="text-[10px] font-mono uppercase font-bold text-emerald-700 dark:text-emerald-400 mr-1.5">
                              Fix:
                            </span>
                            <MathText content={step.correctedLatex} />
                          </div>
                        )}

                        {step.note && (
                          <div
                            dir="auto"
                            className="text-[11.5px] text-zinc-600 dark:text-zinc-300 leading-snug"
                          >
                            <MathText content={step.note} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Verified Final Answer + 20-Sec Exam Shortcut */}
        {(report.verifiedFinalAnswer || report.topperShortcut) && (
          <div className="p-3 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25 space-y-1.5">
            {report.verifiedFinalAnswer && (
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase font-bold text-emerald-700 dark:text-emerald-400">
                  Verified Answer:
                </span>
                <div className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-white">
                  <MathText content={report.verifiedFinalAnswer} />
                </div>
              </div>
            )}
            {report.topperShortcut && (
              <div
                dir="auto"
                className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed flex items-start gap-1.5 pt-0.5"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <MathText content={report.topperShortcut} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Closed-Loop Action Strip: Practice Matching PYQs + Inject 20m Fix to Plan */}
        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
          {onRequestPracticeTopic ? (
            <button
              type="button"
              onClick={() => onRequestPracticeTopic(report.detectedChapter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Practice 2 {report.detectedChapter} PYQs →</span>
            </button>
          ) : (
            <Link
              href={`/tutor?mode=PRACTICE&topic=${encodeURIComponent(
                report.detectedChapter
              )}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Practice 2 {report.detectedChapter} PYQs →</span>
            </Link>
          )}

          {isError &&
            (planStatus === "saved" ? (
              <Link
                href="/study-plan"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Added 20m Fix — View Plan →</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={planStatus === "saving"}
                onClick={handleInjectToPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.07] hover:bg-zinc-200/80 dark:hover:bg-white/[0.12] border border-black/[0.08] dark:border-white/[0.1] text-zinc-800 dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {planStatus === "saving" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CalendarCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>
                  {planStatus === "saving"
                    ? "Adding 20m Fix..."
                    : "Add 20m Fix to Today's Plan"}
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

export function AgentWidgetsList({
  widgets,
  activeUserId,
  activeLanguage = "English",
  onRequestPracticeTopic,
}: {
  widgets?: AgentWidgetPayload[];
  activeUserId: string;
  activeLanguage?: TutorLanguage;
  onRequestPracticeTopic?: (topic: string) => void;
}) {
  if (!Array.isArray(widgets) || widgets.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-1">
      {widgets.map((w, idx) => {
        if (w.type === "ROUGH_SHEET_FORENSICS") {
          return (
            <RoughSheetForensicsWidget
              key={`forensics-${idx}`}
              widget={w}
              activeUserId={activeUserId}
              activeLanguage={activeLanguage}
              onRequestPracticeTopic={onRequestPracticeTopic}
            />
          );
        }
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
        if (w.type === "CAREER_EXAM_ADVISOR") {
          const adv = w.advice;
          return (
            <div
              key={`career-${idx}`}
              className="rounded-2xl bg-zinc-50 dark:bg-[#101420] border border-sky-500/30 p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-white">
                    State Quota &amp; Smart Exam Match ({adv.studentState})
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  Verified Cycle Benchmarks
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08] space-y-1 text-xs">
                <p className="font-semibold text-zinc-800 dark:text-zinc-200 leading-snug">
                  {adv.domicileQuotaRule}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  <strong>Vacancy Scale:</strong> {adv.targetVacancyBenchmark}
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                  {adv.competitionRatioNote}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[10.5px] font-mono uppercase font-bold text-zinc-500 dark:text-zinc-400">
                  High-Syllabus-Overlap Target Exams For You
                </p>
                {adv.recommendedExams.map((rec) => (
                  <div
                    key={rec.examName}
                    className="p-2.5 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white">
                        {rec.examName}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                        {rec.syllabusOverlapPct}% Shared Syllabus
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-snug">
                      {rec.whyFitForStudent}
                    </p>
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                        {rec.typicalCycleVacancies} • {rec.seatToApplicantRatio}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          href={rec.examGuideUrl}
                          className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          Eligibility →
                        </Link>
                        <Link
                          href={rec.libraryUrl}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                        >
                          <span>Practice PYQs</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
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
