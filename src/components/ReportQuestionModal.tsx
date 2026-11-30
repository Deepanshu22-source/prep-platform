"use client";

import React, { useState } from "react";
import {
  Flag,
  AlertTriangle,
  CheckCircle2,
  Coins,
  X,
  Loader2,
  Sparkles,
  ShieldAlert,
  HelpCircle
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { submitQuestionReportAction, IssueType } from "@/actions/questionReport";
import MathText from "@/components/MathText";

interface ReportQuestionModalProps {
  questionId: string;
  questionText?: string;
  currentAnswer?: string;
  variant?: "compact" | "button" | "icon-only";
  onReportSubmitted?: () => void;
}

const ISSUE_OPTIONS: { id: IssueType; label: string; desc: string; icon: string }[] = [
  {
    id: "WRONG_ANSWER_KEY",
    label: "Wrong Answer Key",
    desc: "The marked official answer is incorrect",
    icon: "🎯"
  },
  {
    id: "WRONG_CHAPTER",
    label: "Wrong Chapter / Topic",
    desc: "Question belongs to a different chapter or subject",
    icon: "🏷️"
  },
  {
    id: "TYPO_FORMATTING",
    label: "Typo / LaTeX Error",
    desc: "Grammar, mathematical formula or symbol is distorted",
    icon: "📐"
  },
  {
    id: "DIAGRAM_ISSUE",
    label: "Diagram / Image Issue",
    desc: "Diagram is missing, blurry, or misaligned",
    icon: "🖼️"
  },
  {
    id: "OUT_OF_SYLLABUS",
    label: "Out of Syllabus",
    desc: "Not applicable to this exam pattern",
    icon: "📚"
  },
  {
    id: "OTHER",
    label: "Other Issue",
    desc: "Any other problem with this question",
    icon: "💬"
  }
];

export default function ReportQuestionModal({
  questionId,
  questionText,
  currentAnswer,
  variant = "compact",
  onReportSubmitted
}: ReportQuestionModalProps) {
  const { user } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [issueType, setIssueType] = useState<IssueType>("WRONG_ANSWER_KEY");
  const [suggestedAnswer, setSuggestedAnswer] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    success?: boolean;
    message?: string;
    aiVerdict?: string;
    error?: string;
  } | null>(null);

  const handleOpen = () => {
    setResult(null);
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);

    try {
      const res = await submitQuestionReportAction({
        questionId,
        issueType,
        description,
        suggestedAnswer:
          issueType === "WRONG_ANSWER_KEY" || issueType === "WRONG_CHAPTER"
            ? suggestedAnswer
            : undefined,
        userId: user?.id
      });

      if (res.success) {
        setResult({
          success: true,
          message: res.message,
          aiVerdict: res.aiVerdict
        });
        if (onReportSubmitted) onReportSubmitted();
      } else {
        setResult({
          success: false,
          error: res.error || "Failed to submit report"
        });
      }
    } catch (err: any) {
      setResult({
        success: false,
        error: err?.message || "An unexpected error occurred"
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Trigger Button */}
      {variant === "compact" && (
        <button
          type="button"
          onClick={handleOpen}
          title="Report question error (+50 coins bounty)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 dark:text-rose-400 dark:hover:text-rose-300 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:border-rose-500/25 transition-all shadow-xs"
        >
          <Flag className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          <span className="hidden sm:inline">Report</span>
        </button>
      )}

      {variant === "icon-only" && (
        <button
          type="button"
          onClick={handleOpen}
          title="Report question error (+50 coins bounty)"
          className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-all"
        >
          <Flag className="w-4 h-4 text-rose-400" />
        </button>
      )}

      {variant === "button" && (
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-all shadow-sm"
        >
          <Flag className="w-4 h-4 text-rose-400" />
          <span>Report Error (+50 Coins)</span>
        </button>
      )}

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div
            className="relative w-full max-w-lg bg-[#0b0f19] border border-white/10 rounded-2xl shadow-2xl p-5 sm:p-6 text-zinc-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient Background Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex items-start justify-between mb-4 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      Report Question Error
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full">
                      <Coins className="w-3 h-3 text-amber-400" />
                      +50 Coins Bounty
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Flag disputes, incorrect keys, or typos. Verified reports earn coin bounties.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Question Snippet Preview */}
            {questionText && (
              <div className="mb-4 p-3 rounded-xl bg-black/40 border border-white/[0.06] text-xs text-zinc-300 max-h-24 overflow-y-auto">
                <span className="font-semibold text-zinc-500 block text-[10px] uppercase tracking-wider mb-1">
                  Question Preview
                </span>
                <MathText content={questionText.length > 200 ? `${questionText.substring(0, 200)}...` : questionText} />
                {currentAnswer && (
                  <div className="mt-1.5 pt-1.5 border-t border-white/[0.05] text-[11px] text-zinc-400 flex items-center gap-2">
                    <span>Current Official Key:</span>
                    <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                      {currentAnswer}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Status / Result Screen */}
            {result?.success ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white">Report Submitted!</h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1">
                    {result.message}
                  </p>
                </div>

                {result.aiVerdict && (
                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300 flex items-center justify-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400 flex-shrink-0" />
                    <span>
                      {result.aiVerdict === "CONFIRMED_ERROR"
                        ? "Academic Audit flagged this report with High Priority for live hotfix."
                        : "Academic Consistency Audit has logged this for verification."}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm transition-all"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {result?.error && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                    <span>{result.error}</span>
                  </div>
                )}

                {/* Issue Category Radio Selection */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-2">
                    What is the issue?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ISSUE_OPTIONS.map((opt) => {
                      const isSelected = issueType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setIssueType(opt.id);
                            setSuggestedAnswer("");
                          }}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                            isSelected
                              ? "bg-rose-500/15 border-rose-500/40 text-white shadow-sm"
                              : "bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200"
                          }`}
                        >
                          <span className="text-base select-none">{opt.icon}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                            <p className="text-[10px] text-zinc-500 truncate mt-0.5">{opt.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Suggested Answer Input (for Wrong Answer Key) */}
                {issueType === "WRONG_ANSWER_KEY" && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      What do you think is the correct answer? (Optional)
                    </label>
                    <div className="flex items-center gap-2">
                      {["A", "B", "C", "D"].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSuggestedAnswer(opt)}
                          className={`w-10 h-9 rounded-lg font-mono font-bold text-xs border transition-all ${
                            suggestedAnswer === opt
                              ? "bg-emerald-500 text-black border-emerald-400 font-extrabold shadow-sm"
                              : "bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                      <input
                        type="text"
                        placeholder="Or numeric value..."
                        value={["A", "B", "C", "D"].includes(suggestedAnswer) ? "" : suggestedAnswer}
                        onChange={(e) => setSuggestedAnswer(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-xs bg-white/[0.04] border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                  </div>
                )}

                {/* Suggested Chapter Input (for Wrong Chapter) */}
                {issueType === "WRONG_CHAPTER" && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Which chapter should this question belong to? (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Simplification, Mensuration, Trigonometry, Profit and Loss..."
                      value={suggestedAnswer}
                      onChange={(e) => setSuggestedAnswer(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white/[0.04] border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                )}

                {/* Description Textarea */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Explanation / Reference Details
                  </label>
                  <textarea
                    rows={3}
                    required={issueType !== "WRONG_ANSWER_KEY" && issueType !== "WRONG_CHAPTER"}
                    placeholder="Describe why this question or chapter placement is wrong (e.g. formula derivation, actual topic tested, or textbook reference)..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white/[0.04] border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500/50 transition-colors resize-none"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 transition-all shadow-lg shadow-rose-900/30 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Auditing with AI...
                      </>
                    ) : (
                      <>
                        <Flag className="w-3.5 h-3.5" />
                        Submit for Audit
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
