"use client";

import React, { useState, useEffect } from "react";
import { 
  X, 
  Sparkles, 
  Zap, 
  CheckCircle2, 
  AlertTriangle, 
  BookOpen, 
  Lightbulb, 
  ArrowRight,
  Loader2,
  RefreshCw
} from "lucide-react";
import MathText from "@/components/MathText";
import UnifiedSolutionView from "./UnifiedSolutionView";
import { getOrGenerateQuestionExplanation } from "@/actions/autoExplanation";
import { parseExplanation, isPlaceholderExplanation } from "@/lib/hintEngine";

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
  onStartPractice
}: SolutionDrawerModalProps) {
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<any>(null);

  useEffect(() => {
    if (!isOpen || !question) return;

    const parsed = parseExplanation(question.aiExplanation);
    const isPlaceholder = isPlaceholderExplanation(parsed);

    if (parsed && !isPlaceholder && (parsed.stepByStep || parsed.solutionHtml || parsed.examTrick)) {
      setExplanation(parsed);
    } else {
      // Automatic self-healing: fetch from Gemini if placeholder or missing
      setLoading(true);
      getOrGenerateQuestionExplanation(question.id)
        .then((res) => {
          if (res.success && res.explanation) {
            setExplanation(res.explanation);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, question?.id]);

  if (!isOpen || !question) return null;

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      const res = await getOrGenerateQuestionExplanation(question.id, true);
      if (res.success && res.explanation) {
        setExplanation(res.explanation);
      }
    } finally {
      setLoading(false);
    }
  };

  const options = [
    { label: "A", text: question.optA },
    { label: "B", text: question.optB },
    { label: "C", text: question.optC },
    { label: "D", text: question.optD },
    { label: "E", text: question.optE },
  ].filter((o) => Boolean(o.text));

  const correctLetter = (question.correctAnswer || "A").trim().toUpperCase();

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
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
              Speed Solution & Derivation
            </h3>
            <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.06] px-2 py-0.5 rounded-md truncate">
              {examName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={loading}
              title="Regenerate with Topper Speed Hack"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Ask Tutor</span>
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
              <MathText content={question.text} imageUrls={question.imageUrls} />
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
                  const isCorrect = opt.label === correctLetter || opt.text === question.correctAnswer;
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
              officialKey={{ label: `Option ${correctLetter}`, text: question.correctAnswer }}
              isCorrect={null}
              isHealing={loading}
              onRegenerate={handleRegenerate}
              showQuestionStatus={false}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-white/[0.06] bg-zinc-50/50 dark:bg-[#15161E] flex items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            Ideal Pacing: <strong className="text-zinc-700 dark:text-zinc-300">{question.idealTime || 45}s</strong>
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
    </div>
  );
}
