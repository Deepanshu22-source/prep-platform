"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { getLatestAttempt } from "@/actions/results";
import { useUser } from "@/context/UserContext";
import MathText from "@/components/MathText";
import { 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  RotateCcw, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Zap, 
  BarChart3, 
  ListOrdered,
  HelpCircle
} from "lucide-react";
import { generateCognitivePacingReport } from "@/lib/analytics/pacing";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { isBoardExam } from "@/lib/boardExam";
import BoardSubjectiveReviewCard from "@/components/results/BoardSubjectiveReviewCard";

export default function ResultsPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<any>(null);
  
  // Navigation & View Tabs
  const [activeTab, setActiveTab] = useState<"REVIEW" | "PACING" | "SUBJECTS">("REVIEW");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "INCORRECT" | "SKIPPED" | "CORRECT">("ALL");
  const [activeSubject, setActiveSubject] = useState<string>("All");
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // State for AI Explanations
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});

  useEffect(() => {
    async function loadResults() {
      if (!user?.id) return;
      const res = await getLatestAttempt(user.id);
      if (res.attempt) setAttempt(res.attempt);
      setLoading(false);
    }
    loadResults();
  }, [user]);

  // Cognitive Pacing Matrix Report Calculation (Top-level hook strictly before early returns)
  const pacingReport = useMemo(() => {
    if (!attempt?.telemetry) return null;
    return generateCognitivePacingReport(attempt.telemetry);
  }, [attempt?.telemetry]);

  // Reset activeIndex when subject or status filter changes
  useEffect(() => {
    setActiveIndex(0);
  }, [activeSubject, statusFilter]);

  const handleExplain = async (telemetry: any) => {
    const qId = telemetry.question.id;
    if (explanations[qId]) return;
    
    setExplainingId(qId);
    
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: qId,
          question: telemetry.question.text,
          options: [
            telemetry.question.optA, 
            telemetry.question.optB, 
            telemetry.question.optC, 
            telemetry.question.optD,
            telemetry.question.optE
          ].filter(Boolean),
          correctAnswer: telemetry.question.correctAnswer,
          studentAnswer: telemetry.isCorrect ? telemetry.question.correctAnswer : "Wrong/Skipped"
        })
      });
      
      const data = await res.json();
      if (data.success) {
        setExplanations(prev => ({ ...prev, [qId]: data.data }));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setExplainingId(null);
    }
  };

  // Filtered Telemetry based on activeSubject and statusFilter
  const filteredTelemetry = useMemo(() => {
    if (!attempt?.telemetry) return [];
    return attempt.telemetry.filter((t: any) => {
      const matchesSubject = activeSubject === "All" || (t.question.chapter?.subject?.name || "Mixed") === activeSubject;
      if (!matchesSubject) return false;

      if (statusFilter === "INCORRECT") {
        return !t.isCorrect && t.studentAnswer !== null && t.studentAnswer !== undefined;
      }
      if (statusFilter === "SKIPPED") {
        return t.studentAnswer === null || t.studentAnswer === undefined;
      }
      if (statusFilter === "CORRECT") {
        return t.isCorrect;
      }
      return true;
    });
  }, [attempt?.telemetry, activeSubject, statusFilter]);

  if (loading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center pt-32 space-y-3">
        <div className="w-7 h-7 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
        <p className="text-xs font-mono text-zinc-400 uppercase tracking-widest">Loading test telemetry...</p>
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center pt-32 px-4 text-center">
        <div className="bg-zinc-950 border border-zinc-800 p-8 rounded-2xl max-w-md shadow-xl">
          <p className="text-sm font-semibold text-white mb-2">No Test Attempts Found</p>
          <p className="text-xs text-zinc-400 mb-6">Complete a mock test in the Library to view comprehensive post-exam analytics.</p>
          <Link
            href="/library"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black text-xs font-bold hover:bg-zinc-200 transition-colors shadow-sm"
          >
            Go to Practice Library
          </Link>
        </div>
      </div>
    );
  }

  // Aggregate Metrics
  const totalQs = attempt.telemetry.length;
  const correctQs = attempt.telemetry.filter((t: any) => t.isCorrect).length;
  const incorrectOnlyCount = attempt.telemetry.filter((t: any) => !t.isCorrect && t.studentAnswer !== null && t.studentAnswer !== undefined).length;
  const unattemptedCount = attempt.telemetry.filter((t: any) => t.studentAnswer === null || t.studentAnswer === undefined).length;
  const totalFailedCount = attempt.telemetry.filter((t: any) => !t.isCorrect).length;
  const accuracy = Math.round((correctQs / Math.max(1, totalQs - unattemptedCount)) * 100) || 0;

  // Subject distribution
  const subjectTimes: Record<string, { time: number; total: number; correct: number }> = {};
  attempt.telemetry.forEach((t: any) => {
    const subjName = t.question.chapter?.subject?.name || "Mixed";
    if (!subjectTimes[subjName]) {
      subjectTimes[subjName] = { time: 0, total: 0, correct: 0 };
    }
    subjectTimes[subjName].time += t.timeSpent;
    subjectTimes[subjName].total += 1;
    if (t.isCorrect) subjectTimes[subjName].correct += 1;
  });

  const subjects = ["All", ...Array.from(new Set(attempt.telemetry.map((t: any) => t.question.chapter?.subject?.name || "Mixed")))] as string[];

  return (
    <div className="min-h-full pb-32 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      
      {/* 1. TOP HEADER & METRICS STRIP */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-300 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse"></span>
              {attempt.examName || attempt.examTitle || "Official Mock Exam"} • Completed
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-900 dark:text-white">
              Post-Test Performance
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {totalFailedCount > 0 && (
              <Link
                href={`/exam?mode=reattempt&attemptId=${attempt.id}&filter=${incorrectOnlyCount > 0 ? "incorrect" : "all_failed"}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold transition-all shadow-md shadow-rose-950/40 active:scale-[0.98] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Re-attempt {incorrectOnlyCount > 0 ? `${incorrectOnlyCount} Errors` : `${totalFailedCount} Questions`}</span>
              </Link>
            )}
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white text-xs font-bold transition-all shadow-sm"
            >
              <span>Back to Library</span>
            </Link>
          </div>
        </div>

        {/* Compact KPI Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 glass-panel rounded-2xl p-4 shadow-xl border border-black/[0.08] dark:border-white/[0.08]">
          <div className="border-r border-black/[0.08] dark:border-white/[0.08] pr-2 last:border-r-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Score</p>
            <p className="text-2xl font-black font-mono text-zinc-900 dark:text-white mt-1">{attempt.totalScore}</p>
          </div>
          <div className="border-r border-black/[0.08] dark:border-white/[0.08] pr-2 last:border-r-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Accuracy</p>
            <p className={`text-2xl font-black font-mono mt-1 ${accuracy >= 80 ? "text-emerald-500 dark:text-emerald-400" : accuracy >= 50 ? "text-amber-500 dark:text-amber-400" : "text-rose-500 dark:text-rose-400"}`}>
              {accuracy}%
            </p>
          </div>
          <div className="border-r border-black/[0.08] dark:border-white/[0.08] pr-2 last:border-r-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Time Taken</p>
            <p className="text-2xl font-black font-mono text-zinc-900 dark:text-zinc-100 mt-1">
              {Math.floor(attempt.totalTime / 60)}m {attempt.totalTime % 60}s
            </p>
          </div>
          <div className="border-r border-black/[0.08] dark:border-white/[0.08] pr-2 last:border-r-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Correct</p>
            <p className="text-2xl font-black font-mono text-emerald-500 dark:text-emerald-400 mt-1">{correctQs}</p>
          </div>
          <div className="border-r border-black/[0.08] dark:border-white/[0.08] pr-2 last:border-r-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Incorrect</p>
            <p className="text-2xl font-black font-mono text-rose-500 dark:text-rose-400 mt-1">{incorrectOnlyCount}</p>
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-bold">Skipped</p>
            <p className="text-2xl font-black font-mono text-zinc-600 dark:text-zinc-400 mt-1">{unattemptedCount}</p>
          </div>
        </div>
      </div>

      {/* 2. SEGMENTED NAVIGATION TABS (LUXURY APPLE/LINEAR DOCK) */}
      <div className="segmented-dock mb-6 flex items-center gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab("REVIEW")}
          className={`py-2 px-4 text-xs font-bold uppercase tracking-wider transition-all rounded-xl flex items-center gap-2 cursor-pointer ${
            activeTab === "REVIEW"
              ? "segmented-item-active text-zinc-900 dark:text-white"
              : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5 text-emerald-400" />
          <span>Question Review</span>
          <span className="bg-black/10 dark:bg-white/10 text-zinc-800 dark:text-zinc-200 text-[10px] font-mono px-2 py-0.5 rounded-full border border-black/10 dark:border-white/[0.08]">
            {filteredTelemetry.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("PACING")}
          className={`py-2 px-4 text-xs font-bold uppercase tracking-wider transition-all rounded-xl flex items-center gap-2 cursor-pointer ${
            activeTab === "PACING"
              ? "segmented-item-active text-zinc-900 dark:text-white"
              : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
          <span>Cognitive Pacing Radar</span>
          {pacingReport && (
            <span className="bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-mono px-2 py-0.5 rounded-full border border-amber-500/30">
              {pacingReport.pacingScore}/100
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("SUBJECTS")}
          className={`py-2 px-4 text-xs font-bold uppercase tracking-wider transition-all rounded-xl flex items-center gap-2 cursor-pointer ${
            activeTab === "SUBJECTS"
              ? "segmented-item-active text-zinc-900 dark:text-white"
              : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
          <span>Subject Time Breakdown</span>
        </button>
      </div>

      {/* 3. TAB CONTENT */}

      {/* ============================================================== */}
      {/* TAB 1: QUESTION REVIEW (CLEAN 2-COLUMN PALETTE + DETAIL CARD) */}
      {/* ============================================================== */}
      {activeTab === "REVIEW" && (
        <div>
          {/* Filter Bar: Subject Dropdown & Quick Status Filter Pills */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-6 glass-panel p-3 rounded-2xl">
            {/* Subject Selector Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
              {subjects.map((subj) => (
                <button
                  key={subj}
                  onClick={() => setActiveSubject(subj)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    activeSubject === subj
                      ? "btn-luxury-white"
                      : "pill-glass text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 bg-black/[0.05] dark:bg-black/50 p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-medium shrink-0">
              <button
                onClick={() => setStatusFilter("ALL")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  statusFilter === "ALL" ? "bg-white text-zinc-900 dark:bg-white/15 dark:text-white font-bold shadow-sm" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                All ({totalQs})
              </button>
              <button
                onClick={() => setStatusFilter("INCORRECT")}
                className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                  statusFilter === "INCORRECT" ? "bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold border border-rose-500/30" : "text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                }`}
              >
                <span>Incorrect ({incorrectOnlyCount})</span>
              </button>
              <button
                onClick={() => setStatusFilter("SKIPPED")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  statusFilter === "SKIPPED" ? "bg-white text-zinc-900 dark:bg-white/15 dark:text-zinc-200 font-bold" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                Skipped ({unattemptedCount})
              </button>
              <button
                onClick={() => setStatusFilter("CORRECT")}
                className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                  statusFilter === "CORRECT" ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/30" : "text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                }`}
              >
                <span>Correct ({correctQs})</span>
              </button>
            </div>
          </div>

          {filteredTelemetry.length === 0 ? (
            <div className="p-12 text-center glass-panel rounded-2xl">
              <p className="text-zinc-500 dark:text-zinc-400 text-sm">No questions match the selected filter.</p>
              <button
                onClick={() => { setActiveSubject("All"); setStatusFilter("ALL"); }}
                className="mt-3 text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* LEFT: Compact Question Number Palette (Sticky) */}
              <div className="lg:col-span-4 xl:col-span-3 glass-panel rounded-2xl p-4 sticky top-6 shadow-xl">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-black/[0.06] dark:border-white/[0.06]">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                    Question Palette ({filteredTelemetry.length})
                  </span>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Correct</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Wrong</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                  {filteredTelemetry.map((t: any, idx: number) => {
                    const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                    const isSelected = activeIndex === idx;

                    let badgeClass = "bg-black/[0.03] dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.18] dark:hover:border-white/[0.18] hover:text-zinc-900 dark:hover:text-zinc-200";
                    if (t.isCorrect) {
                      badgeClass = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:border-emerald-500 dark:hover:border-emerald-400 font-bold shadow-[0_0_12px_rgba(16,185,129,0.15)]";
                    } else if (!isUnattempted) {
                      badgeClass = "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 hover:border-rose-500 dark:hover:border-rose-400 font-bold shadow-[0_0_12px_rgba(244,63,94,0.15)]";
                    }

                    return (
                      <button
                        key={t.id || idx}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-9 rounded-xl flex items-center justify-center text-xs font-mono transition-all border cursor-pointer ${badgeClass} ${
                          isSelected ? "ring-2 ring-emerald-500 dark:ring-white text-emerald-950 dark:text-white font-black scale-105 shadow-md bg-emerald-500/15 dark:bg-white/20 border-transparent" : ""
                        }`}
                        title={`Question ${idx + 1}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: Active Question Details Card */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-6">
                {(() => {
                  const t = filteredTelemetry[activeIndex] || filteredTelemetry[0];
                  if (!t) return null;
                  const q = t.question;
                  const isExplained = !!explanations[q.id];
                  const isCurrentlyExplaining = explainingId === q.id;
                  const topperTime = Math.round((q.idealTime || 60) * 0.6);
                  const isSlower = t.timeSpent > topperTime;
                  const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;

                  return (
                    <div className="glass-panel rounded-2xl p-6 sm:p-8 shadow-2xl relative">
                      
                      {/* Question Header Row */}
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-3 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
                        <div className="flex items-center flex-wrap gap-2.5">
                          <span className="text-xs font-mono font-bold text-zinc-900 dark:text-white bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] px-3 py-1 rounded-xl shadow-inner">
                            Q{activeIndex + 1} of {filteredTelemetry.length}
                          </span>

                          {/* MARKS App Style Year & Shift Tag */}
                          {q.year && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-mono text-xs font-bold shadow-[0_0_12px_rgba(245,158,11,0.15)]">
                              <span>📅 {q.year}</span>
                              {q.shift && q.shift !== "null" && <span>• {q.shift}</span>}
                            </span>
                          )}

                          {/* Chapter Pill */}
                          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] px-2.5 py-0.5 rounded-lg">
                            {q.chapter?.name || q.chapter?.subject?.name || "General"}
                          </span>

                          {/* Question Type Badge */}
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md ${
                            isBoardExam(attempt.examName || attempt.examTitle) && (q.type === "SUBJECTIVE" || (!q.optA && !q.optB))
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold"
                              : q.type === "NUMERICAL" 
                              ? "bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 font-bold" 
                              : "bg-black/[0.04] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                          }`}>
                            {isBoardExam(attempt.examName || attempt.examTitle) && (q.type === "SUBJECTIVE" || (!q.optA && !q.optB))
                              ? "✍️ Subjective (Pen & Paper)"
                              : q.type === "NUMERICAL" ? "🔢 Numerical" : "📝 MCQ"}
                          </span>

                          <BookmarkButton questionId={q.id} variant="compact" />
                          <ReportQuestionModal
                            questionId={q.id}
                            questionText={q.text}
                            currentAnswer={q.correctAnswer}
                            variant="compact"
                          />
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono">
                          <span className="text-zinc-500 dark:text-zinc-400">Topper Avg: {topperTime}s</span>
                          <span className="text-zinc-300 dark:text-zinc-600">•</span>
                          <span className={`px-2.5 py-1 rounded-lg font-bold ${isSlower ? "text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 shadow-[0_0_10px_rgba(245,158,11,0.15)]" : "text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.15)]"}`}>
                            Your Time: {t.timeSpent}s
                          </span>
                        </div>
                      </div>

                      {/* Question Body */}
                      <div className="space-y-6">
                        {/* Reading Comprehension Passage */}
                        {(q.passage || q.passage_hi) && (
                          <div className="p-4 bg-blue-500/10 border border-blue-500/25 rounded-2xl">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-300 block mb-2 font-bold">
                              Reference Passage
                            </span>
                            <div className="text-zinc-800 dark:text-zinc-200 text-sm leading-relaxed whitespace-pre-wrap italic">
                              <MathText content={q.passage || q.passage_hi || ""} imageUrls={[]} />
                            </div>
                          </div>
                        )}

                        {/* Main Question Text */}
                        <MathText 
                          content={q.text} 
                          imageUrls={q.imageUrls} 
                          className="text-[16px] text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed" 
                        />

                        {/* Diagrams */}
                        {q.imageUrls && q.imageUrls.length > 0 && (
                          <div className="max-w-2xl flex flex-col gap-4 my-4">
                            {q.imageUrls.map((url: string, imgIdx: number) => {
                              if (q.text && q.text.includes(`[IMAGE_${imgIdx+1}]`)) return null;
                              return (
                                <img 
                                  key={imgIdx}
                                  src={url} 
                                  alt={`Question Diagram ${imgIdx+1}`} 
                                  className="w-full h-auto rounded-2xl border border-black/[0.1] dark:border-white/[0.1] bg-black/5 dark:bg-black/50 shadow-xl"
                                />
                              );
                            })}
                          </div>
                        )}

                        {/* If Board Exam Subjective Question -> Render CBSE Value Points & Handwritten Copy Valuator */}
                        {isBoardExam(attempt.examName || attempt.examTitle) && (q.type === "SUBJECTIVE" || (!q.optA && !q.optB)) ? (
                          <BoardSubjectiveReviewCard
                            question={q}
                            telemetry={t}
                            examName={attempt.examName || attempt.examTitle}
                          />
                        ) : (
                          <>
                            {/* Outcome Comparison Box (Luminous Glass Cards) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 dark:from-emerald-950/40 via-emerald-500/5 dark:via-emerald-900/15 to-transparent border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.12)]">
                                <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1.5 font-bold flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Official Correct Answer</span>
                                </p>
                                <div className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                                  <MathText 
                                    content={
                                      (q.correctAnswer && (q.correctAnswer.includes('\\') || q.correctAnswer.includes('^') || q.correctAnswer.includes('_')) && !q.correctAnswer.includes('$')) 
                                      ? `$${q.correctAnswer}$` 
                                      : (q.correctAnswer || "")
                                    } 
                                    className="font-bold text-emerald-700 dark:text-emerald-300" 
                                  />
                                </div>
                              </div>

                              {!isUnattempted && !t.isCorrect ? (
                                <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-500/10 dark:from-rose-950/40 via-rose-500/5 dark:via-rose-900/15 to-transparent border border-rose-500/30 shadow-[0_0_20px_rgba(244,63,94,0.12)]">
                                  <p className="text-[10px] font-mono uppercase tracking-widest text-rose-600 dark:text-rose-400 mb-1.5 font-bold flex items-center gap-1.5">
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Your Selected Answer</span>
                                  </p>
                                  <div className="text-base font-bold text-rose-700 dark:text-rose-300">
                                    <MathText content={t.studentAnswer || ""} className="font-bold text-rose-700 dark:text-rose-300" />
                                  </div>
                                </div>
                              ) : isUnattempted ? (
                                <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.08] dark:border-white/[0.08]">
                                  <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-1.5 font-bold">
                                    Question Status
                                  </p>
                                  <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-400">
                                    Skipped / Unattempted
                                  </p>
                                </div>
                              ) : null}
                            </div>

                            {/* Gemini AI Explanation Drawer */}
                            {!isExplained ? (
                              <button 
                                onClick={() => handleExplain(t)}
                                disabled={isCurrentlyExplaining}
                                className="bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-xs font-bold px-5 py-3 rounded-xl transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer shadow-[0_0_25px_rgba(139,92,246,0.35)] hover:shadow-[0_0_35px_rgba(139,92,246,0.5)] active:scale-[0.98]"
                              >
                                <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
                                <span>{isCurrentlyExplaining ? "Gemini is analyzing step derivation..." : "Explain with Gemini AI"}</span>
                              </button>
                            ) : (
                              <div className="mt-6 border-t border-black/[0.08] dark:border-white/[0.08] pt-5 space-y-3">
                                <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-white">
                                  <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                                  <span>AI Diagnostic & Derivation Breakdown</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="glass-card p-4 rounded-2xl">
                                    <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1 font-bold">Core Concept</p>
                                    <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">{explanations[q.id].concept}</p>
                                  </div>
                                  <div className="glass-card p-4 rounded-2xl">
                                    <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1 font-bold">Key Formula / Theorem</p>
                                    <MathText content={explanations[q.id].formula} className="text-xs text-zinc-800 dark:text-zinc-200 font-mono" />
                                  </div>
                                </div>

                                <div className="glass-card p-4 rounded-2xl">
                                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2 font-bold">Step-by-Step Derivation</p>
                                  <MathText content={explanations[q.id].stepByStep} className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed" />
                                </div>

                                {explanations[q.id].examTrick && (
                                  <div className="bg-amber-500/10 border border-amber-500/25 p-4 rounded-2xl">
                                    <p className="text-[10px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1 font-bold">Topper Speed Shortcut</p>
                                    <MathText content={explanations[q.id].examTrick} className="text-xs text-zinc-800 dark:text-zinc-200" />
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {/* Prev / Next Pagination */}
                        <div className="flex justify-between pt-6 border-t border-black/[0.08] dark:border-white/[0.08]">
                          <button 
                            onClick={() => setActiveIndex(prev => Math.max(0, prev - 1))}
                            disabled={activeIndex === 0}
                            className="px-4 py-2.5 rounded-xl pill-glass text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white disabled:opacity-30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Previous Question</span>
                          </button>

                          <button 
                            onClick={() => setActiveIndex(prev => Math.min(filteredTelemetry.length - 1, prev + 1))}
                            disabled={activeIndex === filteredTelemetry.length - 1}
                            className="px-5 py-2.5 rounded-xl btn-luxury-white text-xs font-bold disabled:opacity-30 transition-all flex items-center gap-1.5 cursor-pointer shadow-lg"
                          >
                            <span>Next Question</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                      </div>

                    </div>
                  );
                })()}
              </div>

            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: COGNITIVE PACING RADAR                                  */}
      {/* ============================================================== */}
      {activeTab === "PACING" && (
        <div>
          {pacingReport ? (
            <PacingQuadrantChart report={pacingReport} attemptId={attempt.id} />
          ) : (
            <div className="p-12 text-center glass-panel rounded-2xl">
              <p className="text-zinc-500 dark:text-zinc-400 text-sm">Insufficient pacing telemetry to generate cognitive radar.</p>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: SUBJECT BREAKDOWN                                       */}
      {/* ============================================================== */}
      {activeTab === "SUBJECTS" && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 sm:p-8 shadow-2xl">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">Subject Time & Accuracy Breakdown</h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6">Inspect time allocation and accuracy per section.</p>

            <div className="space-y-4">
              {Object.entries(subjectTimes).map(([subj, data]) => {
                const widthPct = Math.max(5, Math.round((data.time / Math.max(1, attempt.totalTime)) * 100));
                const subjAcc = Math.round((data.correct / Math.max(1, data.total)) * 100);

                return (
                  <div key={subj} className="glass-card p-4 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.15] dark:hover:border-white/[0.15] transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs mb-3 gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-zinc-900 dark:text-white text-sm tracking-tight">{subj}</span>
                        <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] px-2 py-0.5 rounded-md font-semibold">
                          {data.total} Qs
                        </span>
                      </div>
                      <div className="flex items-center gap-4 font-mono text-zinc-600 dark:text-zinc-300">
                        <span>Accuracy: <strong className={subjAcc >= 60 ? "text-emerald-600 dark:text-emerald-300 font-bold" : "text-rose-600 dark:text-rose-400 font-bold"}>{subjAcc}%</strong></span>
                        <span>Time: <strong className="text-zinc-900 dark:text-white font-bold">{Math.floor(data.time / 60)}m {data.time % 60}s</strong> ({widthPct}%)</span>
                      </div>
                    </div>
                    <div className="w-full bg-black/10 dark:bg-black/60 rounded-full h-2.5 overflow-hidden border border-black/[0.08] dark:border-white/[0.08] p-0.5">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_12px_rgba(52,211,153,0.5)] transition-all duration-700" style={{ width: `${widthPct}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
