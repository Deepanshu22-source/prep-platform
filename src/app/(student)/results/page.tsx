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
  HelpCircle,
  BookOpen,
  Check,
  X,
  Target,
  Trophy,
  Loader2
} from "lucide-react";
import { generateCognitivePacingReport } from "@/lib/analytics/pacing";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { isBoardExam } from "@/lib/boardExam";
import BoardSubjectiveReviewCard from "@/components/results/BoardSubjectiveReviewCard";
import { parseExplanation } from "@/lib/hintEngine";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import { getOrGenerateQuestionExplanation } from "@/actions/autoExplanation";
import AppleButton from "@/components/ui/AppleButton";
import AppleCard from "@/components/ui/AppleCard";
import AppleBadge from "@/components/ui/AppleBadge";
import AppleSegmentedControl from "@/components/ui/AppleSegmentedControl";

export default function ResultsPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<any>(null);

  // Navigation & View Tabs
  const [activeTab, setActiveTab] = useState<string>("REVIEW");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "INCORRECT" | "SKIPPED" | "CORRECT">("ALL");
  const [activeSubject, setActiveSubject] = useState<string>("All");
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // State for AI Explanations & Autonomous Healing
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});
  const [healedExplanations, setHealedExplanations] = useState<Record<string, any>>({});
  const [healingLoading, setHealingLoading] = useState<Record<string, boolean>>({});

  const handleAutoHeal = async (qId: string) => {
    if (healingLoading[qId]) return;
    setHealingLoading(prev => ({ ...prev, [qId]: true }));
    try {
      const res = await getOrGenerateQuestionExplanation(qId);
      if (res.success && res.explanation) {
        setHealedExplanations(prev => ({ ...prev, [qId]: res.explanation }));
      }
    } catch (e) {
      console.error("Auto heal error:", e);
    } finally {
      setHealingLoading(prev => ({ ...prev, [qId]: false }));
    }
  };

  useEffect(() => {
    async function loadResults() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const attemptId = searchParams.get("attemptId") || undefined;
        const res = await getLatestAttempt(user?.id, attemptId);
        if (res?.attempt) setAttempt(res.attempt);
      } catch (err) {
        console.error("Error loading results:", err);
      } finally {
        setLoading(false);
      }
    }
    loadResults();
  }, [user]);

  // Cognitive Pacing Matrix Report Calculation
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
      console.error("AI explanation error:", error);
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
      <div className="min-h-full flex flex-col items-center justify-center pt-32 space-y-3 font-sans">
        <div className="w-8 h-8 border-2 border-zinc-300 dark:border-white/20 border-t-emerald-500 rounded-full animate-spin" />
        <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">Loading test telemetry...</p>
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center pt-32 px-4 text-center font-sans">
        <AppleCard variant="default" padding="lg" className="max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center mx-auto text-xl">
            📋
          </div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">No Test Attempts Found</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Complete a practice drill or mock exam from the library to unlock instant performance diagnostics, pacing breakdowns, and error logs.
          </p>
          <Link href="/library" className="block pt-2">
            <AppleButton variant="primary" size="md" className="w-full">
              Explore Practice Library
            </AppleButton>
          </Link>
        </AppleCard>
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

  // Primary navigation segments
  const mainTabs = [
    { id: "REVIEW", label: "Question Review", icon: <ListOrdered className="w-3.5 h-3.5" />, count: totalQs },
    { id: "PACING", label: "Pacing Radar", icon: <Zap className="w-3.5 h-3.5 text-amber-500" />, count: pacingReport ? `${pacingReport.pacingScore}/100` : undefined },
    { id: "SUBJECTS", label: "Subject Breakdown", icon: <BarChart3 className="w-3.5 h-3.5 text-sky-500" /> },
  ];

  return (
    <div className="min-h-full pb-32 max-w-5xl mx-auto px-4 sm:px-6 pt-6 font-sans">
      
      {/* 1. ELEGANT HEADER STRIP */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <AppleBadge variant="emerald" dot>
              {attempt.examName || attempt.examTitle || "Official Mock Exam"} • Completed
            </AppleBadge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Performance Diagnostics
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {totalFailedCount > 0 && (
            <Link
              href={`/exam?mode=reattempt&attemptId=${attempt.id}&filter=${incorrectOnlyCount > 0 ? "incorrect" : "all_failed"}`}
              title="Re-attempt Weak Questions"
              aria-label="Re-attempt Weak Questions"
            >
              <AppleButton
                variant="danger"
                size="md"
                icon={<RotateCcw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
              >
                Re-attempt {incorrectOnlyCount > 0 ? `${incorrectOnlyCount} Errors` : `${totalFailedCount} Questions`}
              </AppleButton>
            </Link>
          )}
          <Link href="/library">
            <AppleButton variant="secondary" size="md">
              Library
            </AppleButton>
          </Link>
        </div>
      </div>

      {/* 2. REFINED BENTO KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 mb-6">
        <AppleCard variant="default" padding="sm" className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold">Total Score</p>
          <p className="text-2xl font-black font-mono text-zinc-900 dark:text-white">{attempt.totalScore}</p>
        </AppleCard>

        <AppleCard variant="default" padding="sm" className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold">Accuracy</p>
          <p className={`text-2xl font-black font-mono ${accuracy >= 80 ? "text-emerald-600 dark:text-emerald-400" : accuracy >= 50 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"}`}>
            {accuracy}%
          </p>
        </AppleCard>

        <AppleCard variant="default" padding="sm" className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold">Time Spent</p>
          <p className="text-2xl font-black font-mono text-zinc-900 dark:text-white">
            {Math.floor(attempt.totalTime / 60)}m {attempt.totalTime % 60}s
          </p>
        </AppleCard>

        <AppleCard variant="default" padding="sm" className="space-y-1 bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-200/60 dark:border-emerald-500/20">
          <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-2.5 h-2.5" /> Correct
          </p>
          <p className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">{correctQs}</p>
        </AppleCard>

        <AppleCard variant="default" padding="sm" className="space-y-1 bg-rose-50/40 dark:bg-rose-950/10 border-rose-200/60 dark:border-rose-500/20">
          <p className="text-[10px] font-mono uppercase tracking-wider text-rose-700 dark:text-rose-400 font-bold flex items-center gap-1">
            <XCircle className="w-2.5 h-2.5" /> Incorrect
          </p>
          <p className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">{incorrectOnlyCount}</p>
        </AppleCard>

        <AppleCard variant="default" padding="sm" className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold">Skipped</p>
          <p className="text-2xl font-black font-mono text-zinc-500 dark:text-zinc-400">{unattemptedCount}</p>
        </AppleCard>
      </div>

      {/* 3. UNIFIED PRIMARY VIEW SWITCHER */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <AppleSegmentedControl
          options={mainTabs}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id)}
          size="md"
        />

        {/* Clean Status Filter (Integrated into the same bar in Question Review) */}
        {activeTab === "REVIEW" && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {subjects.length > 2 && (
              <div className="flex items-center gap-1 mr-2 bg-zinc-100 dark:bg-white/[0.04] p-1 rounded-xl border border-zinc-200/70 dark:border-white/[0.06]">
                {subjects.map((subj) => (
                  <button
                    key={subj}
                    onClick={() => setActiveSubject(subj)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeSubject === subj
                        ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white shadow-2xs"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-white/[0.04] p-1 rounded-xl border border-zinc-200/70 dark:border-white/[0.06] text-xs">
              <button
                onClick={() => setStatusFilter("ALL")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  statusFilter === "ALL"
                    ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white font-bold shadow-2xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                All ({totalQs})
              </button>
              <button
                onClick={() => setStatusFilter("INCORRECT")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  statusFilter === "INCORRECT"
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold border border-rose-300 dark:border-rose-500/30"
                    : "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                }`}
              >
                Incorrect ({incorrectOnlyCount})
              </button>
              <button
                onClick={() => setStatusFilter("SKIPPED")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  statusFilter === "SKIPPED"
                    ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white font-bold shadow-2xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Skipped ({unattemptedCount})
              </button>
              <button
                onClick={() => setStatusFilter("CORRECT")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  statusFilter === "CORRECT"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-500/30"
                    : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                }`}
              >
                Correct ({correctQs})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. TAB CONTENT */}

      {/* ============================================================== */}
      {/* TAB 1: QUESTION REVIEW (SERENE PALETTE + COMPLETE OPTIONS CARD) */}
      {/* ============================================================== */}
      {activeTab === "REVIEW" && (
        <div>
          {filteredTelemetry.length === 0 ? (
            <AppleCard variant="default" padding="lg" className="text-center py-12 space-y-3">
              <p className="text-zinc-600 dark:text-zinc-400 text-sm">No questions match the current filter selection.</p>
              <button
                onClick={() => { setActiveSubject("All"); setStatusFilter("ALL"); }}
                className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                Reset All Filters
              </button>
            </AppleCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              
              {/* LEFT: Compact Question Palette */}
              <div className="lg:col-span-4 xl:col-span-3 sticky top-6">
                <AppleCard variant="default" padding="sm" className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-200/80 dark:border-white/[0.08]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 font-bold">
                      Palette ({filteredTelemetry.length})
                    </span>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Correct</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> Wrong</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 max-h-[360px] overflow-y-auto pr-1">
                    {filteredTelemetry.map((t: any, idx: number) => {
                      const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                      const isSelected = activeIndex === idx;

                      let badgeClass = "bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20";
                      if (t.isCorrect) {
                        badgeClass = "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-500/40 font-bold";
                      } else if (!isUnattempted) {
                        badgeClass = "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/80 dark:border-rose-500/40 font-bold";
                      }

                      return (
                        <button
                          key={t.id || idx}
                          onClick={() => setActiveIndex(idx)}
                          className={`h-8 rounded-lg flex items-center justify-center text-xs font-mono transition-all border cursor-pointer ${badgeClass} ${
                            isSelected ? "ring-2 ring-emerald-500 dark:ring-white scale-105 shadow-sm font-black" : ""
                          }`}
                          title={`Question ${idx + 1}`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </AppleCard>
              </div>

              {/* RIGHT: Detailed Question Card with COMPLETE OPTIONS & DERIVATION */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                {(() => {
                  const t = filteredTelemetry[activeIndex] || filteredTelemetry[0];
                  if (!t) return null;
                  const q = t.question;
                  const isCurrentlyExplaining = explainingId === q.id;
                  const topperTime = Math.round((q.idealTime || 60) * 0.6);
                  const isSlower = t.timeSpent > topperTime;
                  const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                  const parsedExpl = healedExplanations[q.id] || parseExplanation(q.aiExplanation);

                  // Extract all present options
                  const optionList: { key: string; label: string; text: string }[] = [
                    { key: "A", label: "optA", text: q.optA },
                    { key: "B", label: "optB", text: q.optB },
                    { key: "C", label: "optC", text: q.optC },
                    { key: "D", label: "optD", text: q.optD },
                    { key: "E", label: "optE", text: q.optE },
                  ].filter(o => Boolean(o.text));

                  const isBoard = isBoardExam(attempt.examName || attempt.examTitle);
                  const isSubjective = isBoard && (q.type === "SUBJECTIVE" || (!q.optA && !q.optB));

                  return (
                    <AppleCard variant="default" padding="lg" className="space-y-6">
                      
                      {/* Question Header Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
                        <div className="flex items-center flex-wrap gap-2">
                          <AppleBadge variant="neutral">
                            Q {activeIndex + 1} of {filteredTelemetry.length}
                          </AppleBadge>

                          {q.year && (
                            <AppleBadge variant="amber">
                              📅 {q.year}{q.shift && q.shift !== "null" ? ` • ${q.shift}` : ""}
                            </AppleBadge>
                          )}

                          <AppleBadge variant="neutral">
                            {q.chapter?.name || q.chapter?.subject?.name || "General"}
                          </AppleBadge>

                          <AppleBadge variant={isSubjective ? "amber" : q.type === "NUMERICAL" ? "sky" : "neutral"}>
                            {isSubjective ? "✍️ Subjective" : q.type === "NUMERICAL" ? "🔢 Numerical" : "📝 MCQ"}
                          </AppleBadge>

                          <BookmarkButton questionId={q.id} variant="compact" />
                          <ReportQuestionModal
                            questionId={q.id}
                            questionText={q.text}
                            currentAnswer={q.correctAnswer}
                            variant="compact"
                          />
                        </div>

                        {/* Timing Comparison */}
                        <div className="flex items-center gap-2 text-xs font-mono shrink-0">
                          <span className="text-zinc-500">Topper: {topperTime}s</span>
                          <span className="text-zinc-300 dark:text-zinc-600">•</span>
                          <span className={`px-2 py-0.5 rounded-md font-bold ${
                            isSlower 
                              ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                              : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                          }`}>
                            Your Time: {t.timeSpent}s
                          </span>
                        </div>
                      </div>

                      {/* Question Content */}
                      <div className="space-y-4">
                        {(q.passage || q.passage_hi) && (
                          <div className="p-4 bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-500/30 rounded-xl text-sm italic leading-relaxed text-zinc-800 dark:text-zinc-200">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-sky-700 dark:text-sky-300 block mb-1 font-bold">
                              Reference Passage
                            </span>
                            <MathText content={q.passage || q.passage_hi || ""} />
                          </div>
                        )}

                        <div className="text-[16px] text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                          <MathText content={q.text} imageUrls={q.imageUrls} />
                        </div>

                        {/* Question Diagrams */}
                        {q.imageUrls && q.imageUrls.length > 0 && (
                          <div className="max-w-2xl flex flex-col gap-3 my-3">
                            {q.imageUrls.map((url: string, imgIdx: number) => {
                              if (q.text && q.text.includes(`[IMAGE_${imgIdx + 1}]`)) return null;
                              return (
                                <img
                                  key={imgIdx}
                                  src={url}
                                  alt={`Question Diagram ${imgIdx + 1}`}
                                  className="w-full h-auto rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-black/50 shadow-sm"
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Board Subjective Review OR Standard Multiple Choice Options */}
                      {isSubjective ? (
                        <BoardSubjectiveReviewCard
                          question={q}
                          telemetry={t}
                          examName={attempt.examName || attempt.examTitle}
                        />
                      ) : (
                        <div className="space-y-4 pt-2">
                          {/* MCQ Option Cards */}
                          {optionList.length > 0 ? (
                            <div className="space-y-2.5">
                              {optionList.map((opt) => {
                                const isCorrect = evaluateAnswerCorrectness(q, opt.key) || 
                                                  evaluateAnswerCorrectness(q, opt.text) || 
                                                  evaluateAnswerCorrectness(q, opt.label);

                                const isSelected = t.studentAnswer && (
                                  String(t.studentAnswer).toLowerCase() === opt.key.toLowerCase() ||
                                  String(t.studentAnswer).toLowerCase() === opt.label.toLowerCase() ||
                                  String(t.studentAnswer).trim() === opt.text.trim()
                                );

                                let cardClass = "bg-white dark:bg-[#12131A] border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200";
                                let pillClass = "bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.08]";

                                if (isSelected && isCorrect) {
                                  // Student got it RIGHT
                                  cardClass = "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-500/60 dark:border-emerald-500/40 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/30";
                                  pillClass = "bg-emerald-500 text-white border-emerald-500 font-bold";
                                } else if (isSelected && !isCorrect) {
                                  // Student picked WRONG
                                  cardClass = "bg-rose-50/70 dark:bg-rose-950/20 border-rose-500/60 dark:border-rose-500/40 text-rose-950 dark:text-rose-100 ring-1 ring-rose-500/30";
                                  pillClass = "bg-rose-500 text-white border-rose-500 font-bold";
                                } else if (!isSelected && isCorrect) {
                                  // Official correct answer (not picked by student)
                                  cardClass = "bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-500/40 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200";
                                  pillClass = "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/50 font-bold";
                                }

                                return (
                                  <div
                                    key={opt.key}
                                    className={`p-3.5 sm:p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${cardClass}`}
                                  >
                                    <div className="flex items-start gap-3 flex-1 min-w-0">
                                      <div className={`w-6 h-6 rounded-lg border flex items-center justify-center font-mono text-xs shrink-0 mt-0.5 ${pillClass}`}>
                                        {opt.key}
                                      </div>
                                      <div className="text-sm font-medium leading-relaxed pt-0.5 min-w-0">
                                        <MathText content={opt.text} />
                                      </div>
                                    </div>

                                    <div className="shrink-0 pt-0.5">
                                      {isSelected && isCorrect && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-500/30">
                                          <Check className="w-3 h-3 stroke-[3]" /> Your Answer (Correct)
                                        </span>
                                      )}
                                      {isSelected && !isCorrect && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 rounded-md border border-rose-300 dark:border-rose-500/30">
                                          <X className="w-3 h-3 stroke-[3]" /> Your Choice (Incorrect)
                                        </span>
                                      )}
                                      {!isSelected && isCorrect && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-300/80 dark:border-emerald-500/20">
                                          <Check className="w-3 h-3 stroke-[2.5]" /> Official Key
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            /* Numerical / Fill in the blank Outcome Box */
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-500/30">
                                <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1 font-bold flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Official Correct Answer
                                </p>
                                <div className="text-base font-bold text-emerald-800 dark:text-emerald-200 font-mono">
                                  <MathText content={q.correctAnswer || ""} />
                                </div>
                              </div>

                              <div className={`p-4 rounded-xl border ${
                                t.isCorrect 
                                  ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30"
                                  : isUnattempted
                                  ? "bg-zinc-50 dark:bg-white/[0.02] border-zinc-200 dark:border-white/[0.08]"
                                  : "bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-500/30"
                              }`}>
                                <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1 font-bold">
                                  Your Response
                                </p>
                                <p className="text-base font-bold font-mono text-zinc-900 dark:text-zinc-100">
                                  {isUnattempted ? "Skipped (Unattempted)" : t.studentAnswer}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Official Step-by-Step Derivation Card */}
                          <div className="mt-4 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 font-mono">
                                <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Official Step Derivation</span>
                              </div>

                              {/* Optional Gemini AI Deep Dive */}
                              {!explanations[q.id] ? (
                                <button
                                  onClick={() => handleExplain(t)}
                                  disabled={isCurrentlyExplaining}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Sparkles className={`w-3 h-3 ${isCurrentlyExplaining ? "animate-spin text-amber-500" : ""}`} />
                                  <span>{isCurrentlyExplaining ? "Analyzing..." : "Ask Gemini AI Deep Dive"}</span>
                                </button>
                              ) : null}
                            </div>

                            {/* Render Database Solution Derivation */}
                            {parsedExpl ? (
                              <div className="p-4 rounded-xl bg-zinc-50/80 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] text-xs sm:text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 space-y-3">
                                {parsedExpl.concept && (
                                  <div>
                                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold block mb-0.5">Core Concept</span>
                                    <MathText content={parsedExpl.concept} />
                                  </div>
                                )}
                                {parsedExpl.formula && (
                                  <div>
                                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold block mb-0.5">Governing Formula</span>
                                    <MathText content={parsedExpl.formula} />
                                  </div>
                                )}
                                <div>
                                  <MathText content={parsedExpl.solutionHtml || parsedExpl.stepByStep || parsedExpl.text || ""} />
                                </div>
                                {parsedExpl.examTrick && (
                                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs">
                                    <strong className="font-mono uppercase text-[10px] block mb-0.5">⚡ Topper Shortcut:</strong>
                                    <MathText content={parsedExpl.examTrick} />
                                  </div>
                                )}
                              </div>
                            ) : healingLoading[q.id] ? (
                              <div className="flex items-center gap-2.5 p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.04] text-xs font-mono text-zinc-600 dark:text-zinc-400 animate-pulse border border-zinc-200 dark:border-white/10">
                                <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
                                <span>Generating step-by-step mathematical derivation & saving to database...</span>
                              </div>
                            ) : (
                              <div className="p-4 rounded-xl bg-zinc-50/80 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                                <span>Official answer key verified as <strong className="text-zinc-900 dark:text-white font-mono">{q.correctAnswer}</strong>.</span>
                                <button
                                  onClick={() => handleAutoHeal(q.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer shadow-sm"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Generate Step Solution</span>
                                </button>
                              </div>
                            )}

                            {/* Gemini AI Deep Dive Card (When active) */}
                            {explanations[q.id] && (
                              <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-500/30 space-y-3 animate-in fade-in duration-200">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-300">
                                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>Gemini AI Pedagogical Diagnostic</span>
                                </div>
                                <div className="text-xs sm:text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 space-y-2.5">
                                  {explanations[q.id].concept && (
                                    <div>
                                      <span className="text-[10px] font-mono uppercase text-indigo-700 dark:text-indigo-300 font-bold block mb-0.5">Why This Approach</span>
                                      <MathText content={explanations[q.id].concept} />
                                    </div>
                                  )}
                                  {explanations[q.id].formula && (
                                    <div>
                                      <span className="text-[10px] font-mono uppercase text-indigo-700 dark:text-indigo-300 font-bold block mb-0.5">Core Formula</span>
                                      <MathText content={explanations[q.id].formula} />
                                    </div>
                                  )}
                                  {explanations[q.id].stepByStep && (
                                    <div>
                                      <span className="text-[10px] font-mono uppercase text-indigo-700 dark:text-indigo-300 font-bold block mb-0.5">Derivation Breakdown</span>
                                      <MathText content={explanations[q.id].stepByStep} />
                                    </div>
                                  )}
                                  {explanations[q.id].examTrick && (
                                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs">
                                      <strong className="font-mono uppercase text-[10px] block mb-0.5">⚡ Exam Shortcut:</strong>
                                      <MathText content={explanations[q.id].examTrick} />
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Ergonomic Navigation Footer */}
                      <div className="flex items-center justify-between pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]">
                        <AppleButton
                          variant="secondary"
                          size="md"
                          onClick={() => setActiveIndex(prev => Math.max(0, prev - 1))}
                          disabled={activeIndex === 0}
                          icon={<ArrowLeft className="w-3.5 h-3.5" />}
                        >
                          Previous
                        </AppleButton>

                        <span className="text-xs font-mono text-zinc-500">
                          {activeIndex + 1} / {filteredTelemetry.length}
                        </span>

                        <AppleButton
                          variant="primary"
                          size="md"
                          onClick={() => setActiveIndex(prev => Math.min(filteredTelemetry.length - 1, prev + 1))}
                          disabled={activeIndex === filteredTelemetry.length - 1}
                          iconRight={<ArrowRight className="w-3.5 h-3.5" />}
                        >
                          Next
                        </AppleButton>
                      </div>

                    </AppleCard>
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
            <AppleCard variant="default" padding="lg" className="text-center py-12">
              <p className="text-zinc-500 text-sm">Insufficient pacing telemetry to generate cognitive radar.</p>
            </AppleCard>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: SUBJECT BREAKDOWN                                       */}
      {/* ============================================================== */}
      {activeTab === "SUBJECTS" && (
        <AppleCard variant="default" padding="lg" className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Subject Time & Accuracy Allocation</h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Section-wise pace and accuracy distribution.</p>
          </div>

          <div className="space-y-3.5">
            {Object.entries(subjectTimes).map(([subj, data]) => {
              const widthPct = Math.max(5, Math.round((data.time / Math.max(1, attempt.totalTime)) * 100));
              const subjAcc = Math.round((data.correct / Math.max(1, data.total)) * 100);

              return (
                <div key={subj} className="p-4 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/50 dark:bg-white/[0.02]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs mb-2.5 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-zinc-900 dark:text-white text-sm">{subj}</span>
                      <AppleBadge variant="neutral">{data.total} Qs</AppleBadge>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs">
                      <span>Accuracy: <strong className={subjAcc >= 60 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>{subjAcc}%</strong></span>
                      <span>Time: <strong className="text-zinc-900 dark:text-white">{Math.floor(data.time / 60)}m {data.time % 60}s</strong> ({widthPct}%)</span>
                    </div>
                  </div>
                  <div className="w-full bg-zinc-200 dark:bg-white/10 rounded-full h-2 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${widthPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </AppleCard>
      )}

    </div>
  );
}
