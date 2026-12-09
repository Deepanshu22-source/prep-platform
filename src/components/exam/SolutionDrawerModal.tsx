"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Globe,
} from "lucide-react";
import MathText from "@/components/MathText";
import UnifiedSolutionView from "./UnifiedSolutionView";
import InlineAskTutorSheet from "@/components/ai/InlineAskTutorSheet";
import { parseExplanation, isPlaceholderExplanation } from "@/lib/hintEngine";
import {
  INDIC_LANGUAGES,
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  getCachedBilingualQuestion,
  translateQuestionOnDemand,
  type BilingualTranslatedQuestion,
} from "@/lib/ai/useBilingualPaper";
import { stopActiveSpeech } from "@/lib/ai/speechClient";

interface SolutionDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  question: any;
  examName?: string;
  onStartPractice?: () => void;
}

export default function SolutionDrawerModal({
  isOpen,
  onClose,
  question,
  examName = "Competitive Exam",
  onStartPractice,
}: SolutionDrawerModalProps) {
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<any>(null);
  const [askTutorOpen, setAskTutorOpen] = useState(false);
  const [activeLang, setActiveLang] = useState<TutorLanguage>("English");
  const [translatedQ, setTranslatedQ] =
    useState<BilingualTranslatedQuestion | null>(null);
  const [translatingQ, setTranslatingQ] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveLang(getSavedTutorLanguage());
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !question?.id) return;
    if (activeLang === "English") {
      setTranslatedQ(null);
      setTranslatingQ(false);
      return;
    }

    const immediate = getCachedBilingualQuestion(question, activeLang);
    if (immediate) {
      setTranslatedQ(immediate);
      setTranslatingQ(false);
      return;
    }

    let cancelled = false;
    setTranslatingQ(true);
    translateQuestionOnDemand(question, activeLang)
      .then((res) => {
        if (!cancelled) setTranslatedQ(res);
      })
      .finally(() => {
        if (!cancelled) setTranslatingQ(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, question, activeLang]);

  const requestExplanation = async (qId: string, force = false) => {
    setLoading(true);
    try {
      const guestUid =
        typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null;
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestUid ? { "x-guest-uid": guestUid } : {}),
        },
        body: JSON.stringify({
          questionId: qId,
          force,
          guestId: guestUid,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setExplanation(json.data);
      }
    } catch (err) {
      console.warn("Failed to load solution explanation:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !question) return;

    const parsed = parseExplanation(question.aiExplanation);
    const isPlaceholder = isPlaceholderExplanation(parsed);

    if (
      parsed &&
      !isPlaceholder &&
      (parsed.stepByStep || parsed.solutionHtml || parsed.examTrick)
    ) {
      setExplanation(parsed);
    } else {
      void requestExplanation(question.id, false);
    }
  }, [isOpen, question?.id]);

  if (!isOpen || !question) return null;

  const handleRegenerate = async () => {
    await requestExplanation(question.id, true);
  };

  const handleAskTutor = () => {
    stopActiveSpeech();
    setSavedTutorLanguage(activeLang);
    setAskTutorOpen(true);
  };

  const handleLanguageChange = (nextLang: TutorLanguage) => {
    setActiveLang(nextLang);
    setSavedTutorLanguage(nextLang);
  };

  const rawOptions = [
    { label: "A", text: question.optA },
    { label: "B", text: question.optB },
    { label: "C", text: question.optC },
    { label: "D", text: question.optD },
    { label: "E", text: question.optE },
  ].filter((o) => Boolean(o.text));

  const options = rawOptions.map((opt, idx) => {
    const tOpt =
      translatedQ?.options?.find((o) => o.label === opt.label) ||
      translatedQ?.options?.[idx];
    return {
      label: opt.label,
      text: activeLang !== "English" && tOpt?.text ? tOpt.text : opt.text,
      rawText: opt.text,
    };
  });

  const correctLetter = (question.correctAnswer || "A").trim().toUpperCase();
  const displayQuestionText =
    activeLang !== "English" && translatedQ?.questionText
      ? translatedQ.questionText
      : question.text;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-white dark:bg-[#12131A] sm:rounded-3xl rounded-t-3xl border border-zinc-200 dark:border-white/[0.08] shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pull bar for mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 bg-zinc-300 dark:bg-white/20 rounded-full" />
        </div>

        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
              Speed Solution &amp; Derivation
            </h3>
            <span className="hidden sm:inline text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.06] px-2 py-0.5 rounded-md truncate">
              {examName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
              {translatingQ ? (
                <Loader2 className="w-3 h-3 animate-spin text-emerald-500 shrink-0" />
              ) : (
                <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <select
                aria-label="Solution drawer language"
                value={activeLang}
                onChange={(e) =>
                  handleLanguageChange(e.target.value as TutorLanguage)
                }
                className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold max-w-[68px] sm:max-w-none"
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
              onClick={handleAskTutor}
              title={`Ask AI Tutor about this PYQ in ${activeLang}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 transition-colors cursor-pointer active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Ask Tutor</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Question Text */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              Question Prompt
            </div>
            <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] text-zinc-900 dark:text-zinc-100 text-[15px] leading-relaxed">
              <MathText
                content={displayQuestionText}
                imageUrls={question.imageUrls}
              />
            </div>
          </div>

          {/* Options with Correct Answer Highlighted */}
          {options.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                Options
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {options.map((opt) => {
                  const isCorrect =
                    opt.label === correctLetter ||
                    opt.rawText === question.correctAnswer;
                  return (
                    <div
                      key={opt.label}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm transition-all ${
                        isCorrect
                          ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500/50 text-emerald-950 dark:text-emerald-100 shadow-2xs font-medium"
                          : "bg-white dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.04] text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                          isCorrect
                            ? "bg-emerald-500 text-white"
                            : "bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <div className="flex-1 min-w-0">
                        <MathText content={opt.text} />
                      </div>
                      {isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Solution Section */}
          <div className="pt-1">
            <UnifiedSolutionView
              explanation={explanation}
              officialKey={{
                label: `Option ${correctLetter}`,
                text: question.correctAnswer,
              }}
              isCorrect={null}
              isHealing={loading}
              onRegenerate={handleRegenerate}
              onAskTutor={handleAskTutor}
              preferredLanguage={activeLang}
              onLanguageChange={handleLanguageChange}
              showQuestionStatus={false}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-white/[0.06] bg-zinc-50/50 dark:bg-[#15161E] flex items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            Ideal Pacing:{" "}
            <strong className="text-zinc-700 dark:text-zinc-300">
              {question.idealTime || 45}s
            </strong>
          </div>

          <div className="flex items-center gap-2">
            {onStartPractice && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartPractice();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <span>Practice Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      <InlineAskTutorSheet
        isOpen={askTutorOpen}
        onClose={() => setAskTutorOpen(false)}
        question={
          question
            ? {
                id: String(question.id),
                text: question.text,
                chapter: question.chapter?.name || examName,
                year: question.year,
              }
            : null
        }
        displayQuestionText={displayQuestionText}
        targetExam={examName}
        language={activeLang}
        onLanguageChange={handleLanguageChange}
      />
    </div>
  );
}
