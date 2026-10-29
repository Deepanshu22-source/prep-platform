"use client";

import React, { useState } from "react";
import {
  Award,
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Eye,
  ZoomIn,
  X,
  BookOpen,
  ArrowRight,
  RotateCcw
} from "lucide-react";
import MathText from "@/components/MathText";
import { evaluateBoardSubjectiveAnswerAction, BoardEvaluationResult } from "@/actions/boardAiEvaluation";
import { parseBoardRubric } from "@/lib/boardExam";

interface BoardSubjectiveReviewCardProps {
  question: any;
  telemetry: any;
  examName: string;
}

export default function BoardSubjectiveReviewCard({
  question,
  telemetry,
  examName,
}: BoardSubjectiveReviewCardProps) {
  const [evaluation, setEvaluation] = useState<BoardEvaluationResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  // Parse student answer
  let imageUrl: string | null = null;
  let studentNotes = "";
  let isBulkDeferred = false;

  const rawAnswer = telemetry?.studentAnswer;
  if (rawAnswer) {
    try {
      if (rawAnswer.startsWith("{") && rawAnswer.includes("HANDWRITTEN_NOTEBOOK")) {
        const parsed = JSON.parse(rawAnswer);
        imageUrl = parsed.imageUrl || null;
        studentNotes = parsed.notes || "";
        isBulkDeferred = Boolean(parsed.isBulkDeferred);
      } else if (rawAnswer.startsWith("data:image") || rawAnswer.startsWith("http")) {
        imageUrl = rawAnswer;
      } else {
        studentNotes = rawAnswer;
      }
    } catch {
      studentNotes = rawAnswer;
    }
  }

  const marks = Number(
    question.marks ??
    (question.aiExplanation as any)?.marks ??
    3
  );
  const rubric = parseBoardRubric(question.correctAnswer, marks);

  const handleEvaluate = async () => {
    setIsEvaluating(true);
    try {
      const res = await evaluateBoardSubjectiveAnswerAction(
        question.text,
        question.correctAnswer,
        rawAnswer,
        marks
      );
      setEvaluation(res);
    } catch (err) {
      console.error("Valuation failed", err);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* ── 1. SIDE-BY-SIDE COMPARISON: STUDENT NOTEBOOK VS TOPPER MODEL COPY ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* LEFT: Student Notebook Copy */}
        <div className="p-5 rounded-2xl glass-panel border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between shadow-lg">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                <span>Your Notebook Copy</span>
              </span>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(true)}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Inspect Sheet</span>
                </button>
              )}
            </div>

            {imageUrl ? (
              <div
                onClick={() => setIsZoomOpen(true)}
                className="relative rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/40 h-56 cursor-pointer group"
              >
                <img
                  src={imageUrl}
                  alt="Student handwritten answer sheet"
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity font-medium text-xs gap-1.5">
                  <ZoomIn className="w-4 h-4" />
                  <span>Click to Zoom & Read</span>
                </div>
              </div>
            ) : studentNotes ? (
              <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] text-xs font-mono text-zinc-800 dark:text-zinc-200 min-h-[140px] whitespace-pre-wrap leading-relaxed">
                {studentNotes}
              </div>
            ) : isBulkDeferred ? (
              <div className="p-8 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-dashed border-black/10 dark:border-white/10 text-center text-xs text-zinc-500">
                <BookOpen className="w-6 h-6 mx-auto mb-2 text-zinc-400" />
                <p className="font-semibold text-zinc-700 dark:text-zinc-300">Continuous Physical Booklet Attempt</p>
                <p className="text-[11px] mt-1">Written on paper during test session.</p>
              </div>
            ) : (
              <div className="p-8 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-dashed border-black/10 dark:border-white/10 text-center text-xs text-zinc-500">
                <p>No handwritten sheet attached during test.</p>
              </div>
            )}

            {studentNotes && imageUrl && (
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 italic">
                Notes: {studentNotes}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT: Official CBSE Topper Model Copy */}
        <div className="p-5 rounded-2xl glass-panel border border-amber-500/30 bg-amber-500/[0.02] flex flex-col justify-between shadow-lg">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                <span>Official CBSE Model Answer (Value Points)</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
                {marks} Marks
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {rubric.valuePoints.map((pt, i) => (
                <div key={i} className="p-3 rounded-xl bg-white/80 dark:bg-black/30 border border-amber-500/20">
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-1">
                    <span>Step {pt.stepNumber}</span>
                    <span className="font-mono">+{pt.marks} Marks</span>
                  </div>
                  <p className="text-zinc-700 dark:text-zinc-300 leading-snug">
                    {pt.description}
                  </p>
                </div>
              ))}
            </div>

            {rubric.topperModelAnswer && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <span className="text-[10px] font-mono uppercase font-bold text-amber-700 dark:text-amber-300 block mb-1">
                  Ideal Presentation / Model Answer
                </span>
                <MathText content={rubric.topperModelAnswer} className="text-zinc-800 dark:text-zinc-200" />
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ── 2. GEMINI AI STEP-RUBRIC VALUATION REPORT ───────────────────────────── */}
      {!evaluation ? (
        <button
          onClick={handleEvaluate}
          disabled={isEvaluating}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white font-extrabold text-xs shadow-lg shadow-purple-950/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
          <span>
            {isEvaluating ? "Gemini is evaluating your handwritten steps..." : "Valuate with Gemini Board Examiner"}
          </span>
        </button>
      ) : (
        <div className="p-6 rounded-2xl glass-panel border border-emerald-500/40 bg-emerald-500/[0.03] space-y-5 shadow-xl animate-in fade-in duration-300">
          
          {/* Header & Marks Awarded Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-500" />
              <div>
                <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Gemini Board Examiner Valuation
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Evaluated using Semantic Step-Marking against CBSE Valuation Scheme
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 self-start sm:self-auto px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-mono">
              <span className="text-2xl font-black">{evaluation.marksAwarded}</span>
              <span className="text-xs font-bold text-zinc-500">/ {evaluation.maxMarks} Marks</span>
            </div>
          </div>

          {/* Step Breakdown Cards */}
          <div className="space-y-2.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold block">
              Step-by-Step Mark Allocation:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {evaluation.stepBreakdown.map((step, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    step.verdict === "CORRECT"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-zinc-800 dark:text-zinc-200"
                      : step.verdict === "PARTIAL"
                      ? "bg-amber-500/10 border-amber-500/30 text-zinc-800 dark:text-zinc-200"
                      : "bg-rose-500/10 border-rose-500/30 text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold text-[11px] text-zinc-900 dark:text-white truncate max-w-[120px]">
                      {step.step}
                    </span>
                    <span
                      className={`font-black text-xs ${
                        step.verdict === "CORRECT"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : step.verdict === "PARTIAL"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      +{step.marksAwarded} / {step.maxMarks}M
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                    {step.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Topper Presentation Coaching Tip */}
          {evaluation.topperPresentationTip && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                <Award className="w-3.5 h-3.5" />
                <span>What the 100/100 Topper Did Differently (Presentation Coaching)</span>
              </div>
              <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {evaluation.topperPresentationTip}
              </p>
            </div>
          )}

        </div>
      )}

      {/* ── 3. FULLSCREEN IMAGE ZOOM MODAL ─────────────────────────────────────── */}
      {isZoomOpen && imageUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 text-white">
            <span className="text-sm font-bold font-mono">
              Student Handwritten Copy Inspection
            </span>
            <button
              onClick={() => setIsZoomOpen(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
            <img
              src={imageUrl}
              alt="Zoomed notebook page"
              className="max-h-[85vh] max-w-full object-contain rounded-2xl shadow-2xl border border-white/10"
            />
          </div>
        </div>
      )}

    </div>
  );
}
