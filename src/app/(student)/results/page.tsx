"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Loader2,
  ChevronRight,
  Flame,
  Lightbulb,
  Compass,
  CalendarCheck
} from "lucide-react";
import { generateCognitivePacingReport } from "@/lib/analytics/pacing";
import {
  getExamBenchmark,
  getQuestionMarkingScheme,
  getScaledOfficialCutoffs,
} from "@/lib/analytics/examBenchmarks";
import SpeedMistakeCoachCard from "@/components/analytics/SpeedMistakeCoachCard";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { isBoardExam } from "@/lib/boardExam";
import BoardSubjectiveReviewCard from "@/components/results/BoardSubjectiveReviewCard";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import { parseExplanation } from "@/lib/hintEngine";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import { getOrGenerateQuestionExplanation } from "@/actions/autoExplanation";
import AppleButton from "@/components/ui/AppleButton";
import AppleCard from "@/components/ui/AppleCard";
import AppleBadge from "@/components/ui/AppleBadge";
import AppleSegmentedControl from "@/components/ui/AppleSegmentedControl";
import {
  hasAttemptBeenSyncedToLearningEngine,
  markAttemptSyncedToLearningEngine,
  recordObservedTopicAttempt,
  recordSpacedReviewOutcome,
} from "@/lib/learningEngine";

export default function ResultsPage() {
  const router = useRouter();
  const { user, activeUserId, loading: userLoading, targetExam } = useUser();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<any>(null);
  const [planTaskJustCompleted, setPlanTaskJustCompleted] = useState(false);
  const [remedialStatus, setRemedialStatus] = useState<"idle" | "saving" | "saved">("idle");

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
      const searchParams = new URLSearchParams(window.location.search);
      const attemptId = searchParams.get("attemptId") || undefined;
      if (searchParams.get("planTaskCompleted") === "1") {
        setPlanTaskJustCompleted(true);
      }
      if (!attemptId && !activeUserId && !user?.id) {
        if (!userLoading) setLoading(false);
        return;
      }
      try {
        const res = await getLatestAttempt(activeUserId || user?.id, attemptId);
        if (res?.attempt) setAttempt(res.attempt);
      } catch (err) {
        console.error("Error loading results:", err);
      } finally {
        setLoading(false);
      }
    }
    loadResults();
  }, [activeUserId, user, userLoading]);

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
      const res = await getOrGenerateQuestionExplanation(qId);
      if (res.success && res.explanation) {
        setExplanations(prev => ({ ...prev, [qId]: res.explanation }));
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

  // Find index of next mistake in filteredTelemetry relative to activeIndex
  const nextMistakeIndex = useMemo(() => {
    if (!filteredTelemetry.length) return -1;
    const forward = filteredTelemetry.findIndex(
      (t: any, i: number) => i > activeIndex && !t.isCorrect && t.studentAnswer !== null && t.studentAnswer !== undefined
    );
    if (forward !== -1) return forward;
    return filteredTelemetry.findIndex(
      (t: any) => !t.isCorrect && t.studentAnswer !== null && t.studentAnswer !== undefined
    );
  }, [filteredTelemetry, activeIndex]);

  const handleJumpNextMistake = () => {
    if (nextMistakeIndex !== -1) {
      setActiveIndex(nextMistakeIndex);
    }
  };

  // Keyboard navigation listener (← / K, → / J, M for Next Mistake)
  useEffect(() => {
    if (!filteredTelemetry.length) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "ArrowRight" || e.key === "j" || e.key === "J") {
        e.preventDefault();
        setActiveIndex((prev) => Math.min(filteredTelemetry.length - 1, prev + 1));
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        handleJumpNextMistake();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredTelemetry.length, activeIndex, nextMistakeIndex]);

  // Aggregated Chapter & Subject Detection (called unconditionally before early returns to preserve Hook order)
  const telemetryList = attempt?.telemetry || [];

  const uniqueChapters = useMemo(() => {
    if (!telemetryList.length) return [];
    return Array.from(
      new Set(
        telemetryList
          .map((t: any) => t.question?.chapter?.name)
          .filter(Boolean)
      )
    ) as string[];
  }, [telemetryList]);

  const isChapterPractice = useMemo(() => {
    if (!attempt) return false;
    const examNameLower = (attempt.examName || attempt.examTitle || "").toLowerCase();
    return (
      uniqueChapters.length === 1 ||
      examNameLower.includes("chapter") ||
      examNameLower.includes("sprint") ||
      examNameLower.includes("drill") ||
      examNameLower.includes("pyq")
    );
  }, [attempt, uniqueChapters]);

  const currentChapter = uniqueChapters[0] || attempt?.examName || "Chapter Practice";
  const currentSubject = telemetryList[0]?.question?.chapter?.subject?.name || "General";
  const currentChapterId = telemetryList[0]?.question?.chapterId;

  // Aggregate Metrics
  const totalQs = telemetryList.length;
  const correctQs = telemetryList.filter((t: any) => t.isCorrect).length;
  const incorrectOnlyCount = telemetryList.filter((t: any) => !t.isCorrect && t.studentAnswer !== null && t.studentAnswer !== undefined).length;
  const unattemptedCount = telemetryList.filter((t: any) => t.studentAnswer === null || t.studentAnswer === undefined).length;
  const totalFailedCount = telemetryList.filter((t: any) => !t.isCorrect).length;
  const accuracy = Math.round((correctQs / Math.max(1, totalQs - unattemptedCount)) * 100) || 0;

  // Attempt & Pacing Calculations
  const attemptedCount = totalQs - unattemptedCount;
  const avgPacePerQ = attemptedCount > 0 ? Math.round((attempt?.totalTime || 0) / attemptedCount) : 0;
  
  // Authoritative Per-Question Exam Marking Scheme & Official Category Cutoffs
  const attemptExamLabel = attempt?.examName || attempt?.examTitle || "";
  const isReattemptRun = attemptExamLabel.toLowerCase().includes("re-attempt");
  const benchmark = getExamBenchmark(attemptExamLabel);

  const { maxPossibleScore, earnedMarks, lostMarks, subjectTimes } = useMemo(() => {
    let maxM = 0;
    let earnedM = 0;
    let lostM = 0;
    const subjMap: Record<
      string,
      {
        time: number;
        total: number;
        correct: number;
        wrong: number;
        skipped: number;
        netScore: number;
        maxScore: number;
      }
    > = {};

    telemetryList.forEach((t: any) => {
      const q = t.question;
      const subjName = q?.chapter?.subject?.name || q?.subject?.name || "General";
      const { posMarks: qPos, negMarks: qNeg } = getQuestionMarkingScheme(
        attemptExamLabel,
        q
      );

      maxM += qPos;
      if (!subjMap[subjName]) {
        subjMap[subjName] = {
          time: 0,
          total: 0,
          correct: 0,
          wrong: 0,
          skipped: 0,
          netScore: 0,
          maxScore: 0,
        };
      }
      const entry = subjMap[subjName];
      entry.time += t.timeSpent || 0;
      entry.total += 1;
      entry.maxScore += qPos;

      const isUnans =
        t.studentAnswer === null ||
        t.studentAnswer === undefined ||
        String(t.studentAnswer).trim() === "";

      if (t.isCorrect) {
        earnedM += qPos;
        entry.correct += 1;
        entry.netScore += qPos;
      } else if (!isUnans) {
        lostM += qNeg;
        entry.wrong += 1;
        entry.netScore -= qNeg;
      } else {
        entry.skipped += 1;
      }
    });

    return {
      maxPossibleScore: Number(maxM.toFixed(2)),
      earnedMarks: Number(earnedM.toFixed(2)),
      lostMarks: Number(lostM.toFixed(2)),
      subjectTimes: subjMap,
    };
  }, [telemetryList, attemptExamLabel]);

  const cutoffBenchmark = useMemo(
    () =>
      getScaledOfficialCutoffs(
        attemptExamLabel,
        maxPossibleScore,
        attempt?.totalScore ?? 0
      ),
    [attemptExamLabel, maxPossibleScore, attempt?.totalScore]
  );
  const estimatedPercentile = cutoffBenchmark.estimatedPercentile;

  // Question Format Breakdown (MCQ vs Numerical) for Chapter Drill Lens
  const typeBreakdown = useMemo(() => {
    if (!telemetryList.length) return { mcq: { total: 0, correct: 0, acc: 0 }, num: { total: 0, correct: 0, acc: 0 } };
    let mcqT = 0, mcqC = 0, numT = 0, numC = 0;
    telemetryList.forEach((t: any) => {
      if (t.question?.type === "NUMERICAL") {
        numT++;
        if (t.isCorrect) numC++;
      } else {
        mcqT++;
        if (t.isCorrect) mcqC++;
      }
    });
    return {
      mcq: { total: mcqT, correct: mcqC, acc: mcqT > 0 ? Math.round((mcqC / mcqT) * 100) : 0 },
      num: { total: numT, correct: numC, acc: numT > 0 ? Math.round((numC / numT) * 100) : 0 }
    };
  }, [telemetryList]);

  // SVG Circular Accuracy Gauge Calculations
  const gaugeRadius = 38;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference - (accuracy / 100) * gaugeCircumference;
  const gaugeColor = accuracy >= 75 ? "#10b981" : accuracy >= 50 ? "#f59e0b" : "#f43f5e";

  const subjects = ["All", ...Array.from(new Set(telemetryList.map((t: any) => t.question?.chapter?.subject?.name || t.question?.subject?.name || "General")))] as string[];

  // Primary navigation segments (Dynamically adapted for Chapter Practice vs Full Mock)
  const mainTabs = useMemo(() => {
    const tabs: any[] = [
      { id: "REVIEW", label: "Question Review", shortLabel: "Review", icon: <ListOrdered className="w-3.5 h-3.5" />, count: totalQs },
      { id: "PACING", label: "Pacing Radar", shortLabel: "Pacing", icon: <Zap className="w-3.5 h-3.5 text-amber-500" />, count: pacingReport ? `${pacingReport.pacingScore}/100` : undefined },
    ];
    if (subjects.length > 2 || !isChapterPractice) {
      tabs.push({ id: "SUBJECTS", label: "Subject Balance", shortLabel: "Sections", icon: <BarChart3 className="w-3.5 h-3.5 text-sky-500" /> });
    }
    return tabs;
  }, [totalQs, pacingReport, subjects.length, isChapterPractice]);

  const isBoardAttempt = isBoardExam(attemptExamLabel || targetExam || "");

  // Idempotently sync every answered question into Bayesian Topic Mastery + 1-3-7d Spaced Repetition
  useEffect(() => {
    if (!attempt?.id || !telemetryList.length || isBoardAttempt) return;
    if (hasAttemptBeenSyncedToLearningEngine(attempt.id)) return;

    const effectiveExam = attemptExamLabel || targetExam || "SSC CGL (Tier 1)";
    for (const t of telemetryList) {
      const isUnans =
        t.studentAnswer === null ||
        t.studentAnswer === undefined ||
        String(t.studentAnswer).trim() === "";
      if (isUnans || !t.question?.id) continue;

      const chName = t.question?.chapter?.name || "General";
      const spentSec = Number(t.timeSpent || 45);
      recordObservedTopicAttempt({
        examName: effectiveExam,
        chapterName: chName,
        questionId: t.question.id,
        isCorrect: Boolean(t.isCorrect),
        timeSpentSec: spentSec,
        idealTimeSec: 60,
      });
      recordSpacedReviewOutcome({
        questionId: t.question.id,
        examName: effectiveExam,
        chapterName: chName,
        isCorrect: Boolean(t.isCorrect),
        timeSpentSec: spentSec,
        idealTimeSec: 60,
        initialImmediateDue: true,
      });
    }
    markAttemptSyncedToLearningEngine(attempt.id);
  }, [attempt?.id, telemetryList, attemptExamLabel, targetExam, isBoardAttempt]);

  // Deterministic ₹0 Post-Test Personal Mentor Verdict (0ms latency, 0 LLM tokens)
  const mentorVerdict = useMemo(() => {
    if (!telemetryList.length || isBoardAttempt || attemptedCount === 0) return null;

    let panicSwaps = 0;
    let slowLeaks = 0;
    let rushGuesses = 0;
    const chapStats = new Map<
      string,
      {
        chapterId: string | null;
        chapterName: string;
        subjectName: string;
        wrong: number;
        attempted: number;
        totalTime: number;
      }
    >();

    for (const t of telemetryList) {
      const isUnans =
        t.studentAnswer === null ||
        t.studentAnswer === undefined ||
        String(t.studentAnswer).trim() === "";
      if ((t.timeSpent || 0) >= 90) slowLeaks += 1;
      if (isUnans) continue;

      if (!t.isCorrect) {
        if ((t.answerSwaps || 0) > 0) panicSwaps += 1;
        if ((t.timeSpent || 0) > 0 && t.timeSpent < 7) rushGuesses += 1;
      }

      const chName = t.question?.chapter?.name || currentChapter || "General";
      const chId = t.question?.chapter?.id || t.question?.chapterId || null;
      const sName =
        t.question?.chapter?.subject?.name ||
        t.question?.subject?.name ||
        currentSubject ||
        "General";
      const prev = chapStats.get(chName) || {
        chapterId: chId,
        chapterName: chName,
        subjectName: sName,
        wrong: 0,
        attempted: 0,
        totalTime: 0,
      };
      prev.attempted += 1;
      prev.totalTime += t.timeSpent || 0;
      if (!t.isCorrect) prev.wrong += 1;
      chapStats.set(chName, prev);
    }

    const worstChapter =
      Array.from(chapStats.values())
        .filter((c) => c.wrong > 0)
        .sort(
          (a, b) =>
            b.wrong - a.wrong ||
            b.totalTime / Math.max(1, b.attempted) -
              a.totalTime / Math.max(1, a.attempted)
        )[0] || null;

    return {
      worstChapter,
      panicSwaps,
      slowLeaks,
      rushGuesses,
      isFlawless: incorrectOnlyCount === 0 && attemptedCount > 0,
    };
  }, [
    telemetryList,
    isBoardAttempt,
    attemptedCount,
    incorrectOnlyCount,
    currentChapter,
    currentSubject,
  ]);

  const handleInjectRemedialToPlan = async () => {
    if (!mentorVerdict?.worstChapter || remedialStatus !== "idle") return;
    const wc = mentorVerdict.worstChapter;
    const uid = activeUserId || user?.id;
    if (!uid) {
      router.push(`/study-plan?focus=${encodeURIComponent(wc.chapterName)}`);
      return;
    }

    setRemedialStatus("saving");
    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": uid,
        },
        body: JSON.stringify({
          action: "INJECT_REMEDIAL",
          targetExam: targetExam || attemptExamLabel || undefined,
          remedialChapterName: wc.chapterName,
          remedialSubjectName: wc.subjectName,
          remedialChapterId: wc.chapterId,
          guestId: uid,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setRemedialStatus("saved");
      } else {
        setRemedialStatus("idle");
        router.push(`/study-plan?focus=${encodeURIComponent(wc.chapterName)}`);
      }
    } catch {
      setRemedialStatus("idle");
      router.push(`/study-plan?focus=${encodeURIComponent(wc.chapterName)}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center pt-32 space-y-3 font-sans">
        <div className="w-8 h-8 border-2 border-zinc-300 dark:border-white/20 border-t-emerald-500 rounded-full animate-spin" />
        <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">Analyzing your test diagnostics...</p>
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

  return (
    <div className="min-h-full w-full overflow-x-hidden pb-36 sm:pb-32 max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 font-sans">
      
      {/* 1. DYNAMIC HEADER STRIP (CHAPTER DRILL vs FULL MOCK SIMULATION) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
            <AppleBadge variant={isChapterPractice ? "amber" : "emerald"} dot>
              {isChapterPractice
                ? `📚 Chapter Practice Drill • ${currentSubject}`
                : `🏆 Official CBT Simulation • Full Paper`}
            </AppleBadge>
            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">• Completed</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            {isChapterPractice ? `Chapter Mastery: ${currentChapter}` : "Exam Performance & Percentile"}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {isChapterPractice
              ? `Targeted chapter diagnostics on ${totalQs} PYQs from ${currentSubject}.`
              : `${attempt.examName || "Full Mock Test"} • All-India Benchmark Diagnostic.`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {totalFailedCount > 0 && (
            <Link
              href={`/exam?mode=reattempt&attemptId=${attempt.id}&filter=${incorrectOnlyCount > 0 ? "incorrect" : "all_failed"}`}
              title="Re-attempt Weak Questions"
              aria-label="Re-attempt Weak Questions"
              className="flex-1 sm:flex-none"
            >
              <AppleButton
                variant="danger"
                size="md"
                className="w-full sm:w-auto text-xs sm:text-sm font-bold"
                icon={<RotateCcw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
              >
                Re-attempt {incorrectOnlyCount > 0 ? `${incorrectOnlyCount} Errors` : `${totalFailedCount} Questions`}
              </AppleButton>
            </Link>
          )}

          {isChapterPractice ? (
            <Link href="/library" className="shrink-0">
              <AppleButton variant="primary" size="md" className="text-xs sm:text-sm font-bold">
                Continue Chapter PYQs →
              </AppleButton>
            </Link>
          ) : (
            <Link href="/analytics" className="shrink-0">
              <AppleButton variant="secondary" size="md" className="text-xs sm:text-sm">
                Test Series Analytics
              </AppleButton>
            </Link>
          )}
        </div>
      </div>

      {/* 1B. PERSONAL MENTOR VERDICT & 1-TAP CLOSED-LOOP FIX BRIDGE */}
      {mentorVerdict && (
        <AppleCard
          variant="default"
          padding="sm"
          className={`mb-4 p-4 sm:p-5 border ${
            mentorVerdict.isFlawless
              ? "border-emerald-500/30 bg-emerald-500/[0.04]"
              : "border-amber-500/30 bg-amber-500/[0.04] dark:bg-[#12131A]"
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <AppleBadge
                  variant={mentorVerdict.isFlawless ? "emerald" : "amber"}
                  size="sm"
                  dot
                >
                  Personal Mentor Verdict • New
                </AppleBadge>
                {!mentorVerdict.isFlawless && incorrectOnlyCount > 0 && (
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    • {incorrectOnlyCount} queued for 1–3–7d Spaced Review
                  </span>
                )}
              </div>

              {mentorVerdict.isFlawless ? (
                <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
                  Clean sheet — {correctQs}/{attemptedCount} solved with zero negative marks
                  {mentorVerdict.slowLeaks > 0
                    ? ` (${mentorVerdict.slowLeaks} took ≥90s — push speed under timed pressure next).`
                    : ". You are ready to test under full shift clock pressure."}
                </p>
              ) : (
                <p className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
                  Biggest score leak:{" "}
                  <span className="text-amber-700 dark:text-amber-300 font-bold">
                    {mentorVerdict.worstChapter?.chapterName}
                  </span>{" "}
                  ({mentorVerdict.worstChapter?.wrong} wrong
                  {lostMarks > 0 ? `, −${lostMarks} neg pts` : ""})
                  {mentorVerdict.panicSwaps > 0
                    ? ` • ${mentorVerdict.panicSwaps} option-swap error${
                        mentorVerdict.panicSwaps > 1 ? "s" : ""
                      }`
                    : ""}
                  {mentorVerdict.slowLeaks > 0
                    ? ` • ${mentorVerdict.slowLeaks} overtime Q${
                        mentorVerdict.slowLeaks > 1 ? "s" : ""
                      } (≥90s)`
                    : ""}
                  {mentorVerdict.rushGuesses > 0
                    ? ` • ${mentorVerdict.rushGuesses} rushed guess${
                        mentorVerdict.rushGuesses > 1 ? "es" : ""
                      } (<7s)`
                    : ""}
                  .
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {mentorVerdict.isFlawless ? (
                <Link href="/mocks">
                  <AppleButton
                    variant="primary"
                    size="sm"
                    icon={<Trophy className="w-3.5 h-3.5" />}
                  >
                    Take Timed Shift Mock →
                  </AppleButton>
                </Link>
              ) : (
                mentorVerdict.worstChapter && (
                  <>
                    <Link
                      href={`/tutor?mode=TEACH&topic=${encodeURIComponent(
                        mentorVerdict.worstChapter.chapterName
                      )}`}
                    >
                      <AppleButton
                        variant="primary"
                        size="sm"
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Learn {mentorVerdict.worstChapter.chapterName}
                      </AppleButton>
                    </Link>

                    {remedialStatus === "saved" ? (
                      <Link href="/study-plan">
                        <AppleButton
                          variant="secondary"
                          size="sm"
                          icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                        >
                          Added to Today&apos;s Plan — View →
                        </AppleButton>
                      </Link>
                    ) : (
                      <AppleButton
                        variant="secondary"
                        size="sm"
                        disabled={remedialStatus === "saving"}
                        onClick={handleInjectRemedialToPlan}
                        icon={
                          remedialStatus === "saving" ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CalendarCheck className="w-3.5 h-3.5 text-emerald-500" />
                          )
                        }
                      >
                        {remedialStatus === "saving"
                          ? "Adding 20m Fix..."
                          : "Add 20m Fix to Today's Plan"}
                      </AppleButton>
                    )}
                  </>
                )
              )}
            </div>
          </div>
        </AppleCard>
      )}

      {/* 2. REFINED HERO & BENTO KPI GRID (DIFFERENTIATED FOR CHAPTER VS FULL MOCK) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-6">
        
        {/* HERO CARD (Col Span 5) */}
        {isChapterPractice ? (
          /* CHAPTER DRILL HERO: Mastery Gauge & Precision */
          <AppleCard variant="default" padding="sm" className="lg:col-span-5 min-w-0 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-white via-amber-50/20 to-zinc-100/30 dark:from-[#14120e] dark:via-[#161822] dark:to-[#1a1c28] p-4 sm:p-5 border-amber-500/20">
            <div className="flex items-center justify-between pb-2.5 border-b border-zinc-200/60 dark:border-white/[0.06]">
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-500" /> Chapter Mastery Gauge
              </span>
              <AppleBadge variant={accuracy >= 75 ? "emerald" : accuracy >= 50 ? "amber" : "rose"}>
                {accuracy >= 75 ? "Chapter Mastered" : accuracy >= 50 ? "Proficient" : "Revision Required"}
              </AppleBadge>
            </div>

            <div className="flex items-center gap-4 sm:gap-5 my-2.5 sm:my-3">
              {/* Circular SVG Accuracy Gauge */}
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                  <circle
                    cx="48"
                    cy="48"
                    r={gaugeRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-zinc-200/80 dark:text-white/[0.08]"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={gaugeRadius}
                    fill="none"
                    stroke={gaugeColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={gaugeCircumference}
                    strokeDashoffset={gaugeOffset}
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg sm:text-xl font-black font-mono tracking-tight text-zinc-900 dark:text-white">
                    {accuracy}%
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-mono uppercase text-zinc-500 font-bold">Accuracy</span>
                </div>
              </div>

              {/* Score & Attribution */}
              <div className="space-y-0.5 sm:space-y-1 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black font-mono text-zinc-900 dark:text-white tracking-tight">
                    {correctQs}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 font-medium">
                    / {totalQs} Solved Correctly
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">+{earnedMarks} pts</span>
                  <span className="text-zinc-300 dark:text-zinc-600">•</span>
                  <span className="text-zinc-500 dark:text-zinc-400">{avgPacePerQ}s / Q</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight pt-0.5 hidden xs:block">
                  {accuracy >= 75
                    ? "🎯 High precision concept execution on this chapter."
                    : accuracy >= 50
                    ? "⚡ Good attempt. Target the errors below to cement mastery."
                    : "💡 Focus on fundamental theorems and formulas before speed drills."}
                </p>
              </div>
            </div>
          </AppleCard>
        ) : (
          /* FULL MOCK HERO: Percentile, Cutoff & Competition Scorecard */
          <AppleCard variant="default" padding="sm" className="lg:col-span-5 min-w-0 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-white via-emerald-50/20 to-zinc-100/30 dark:from-[#0a1410] dark:via-[#161822] dark:to-[#1a1c28] p-4 sm:p-5 border-emerald-500/20">
            <div className="flex items-center justify-between pb-2.5 border-b border-zinc-200/60 dark:border-white/[0.06]">
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500" /> Projected Percentile & Score
              </span>
              <AppleBadge variant={cutoffBenchmark.clearedGeneral ? "emerald" : "amber"}>
                {cutoffBenchmark.clearedGeneral ? "Cutoff Cleared" : "Below General Cutoff"}
              </AppleBadge>
            </div>

            <div className="flex items-center gap-4 sm:gap-5 my-2.5 sm:my-3">
              {/* Projected Percentile Badge */}
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 flex flex-col items-center justify-center">
                <span className="text-lg sm:text-2xl font-black font-mono tracking-tight text-emerald-700 dark:text-emerald-300">
                  {estimatedPercentile}%
                </span>
                <span className="text-[8px] sm:text-[9px] font-mono uppercase text-emerald-800 dark:text-emerald-400 font-bold">
                  Est. %ile
                </span>
              </div>

              {/* Score & Attribution */}
              <div className="space-y-0.5 sm:space-y-1 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black font-mono text-zinc-900 dark:text-white tracking-tight">
                    {attempt.totalScore}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 font-medium">
                    / {maxPossibleScore} Marks
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">+{earnedMarks} pts</span>
                  <span className="text-zinc-300 dark:text-zinc-600">•</span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">-{lostMarks} bleed</span>
                </div>
                <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 leading-tight pt-0.5">
                  General Cutoff (~{cutoffBenchmark.general}m):{" "}
                  <strong className={cutoffBenchmark.clearedGeneral ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                    {cutoffBenchmark.clearedGeneral ? "Cleared" : `Short by ${Number((cutoffBenchmark.general - attempt.totalScore).toFixed(1))}m`}
                  </strong>
                </p>
              </div>
            </div>
          </AppleCard>
        )}

        {/* 3 BENTO CARDS: Mobile 2x2 Grid / Desktop 3-Col (Col Span 7) */}
        <div className="lg:col-span-7 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          
          {/* Card 1: Pacing Radar Tile */}
          <AppleCard variant="default" padding="sm" className="col-span-1 flex flex-col justify-between space-y-1.5 sm:space-y-2 p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold flex items-center gap-1">
                <Clock className="w-3 h-3 text-sky-500" /> Pacing
              </span>
              <AppleBadge variant="neutral">
                {avgPacePerQ}s/Q
              </AppleBadge>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-black font-mono text-zinc-900 dark:text-white">
                {Math.floor(attempt.totalTime / 60)}m {attempt.totalTime % 60}s
              </p>
              <p className="text-[10px] sm:text-[11px] text-zinc-500 font-medium pt-0.5 truncate">
                {avgPacePerQ > 0 && avgPacePerQ <= 45 ? "⚡ Lightning fast" : "⏱️ Methodical"}
              </p>
            </div>
            <div className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pt-1 border-t border-zinc-100 dark:border-white/[0.04]">
              Done: {attemptedCount}/{totalQs}
            </div>
          </AppleCard>

          {/* Card 2: Question Distribution / Format Breakdown */}
          {isChapterPractice ? (
            <AppleCard variant="default" padding="sm" className="col-span-1 flex flex-col justify-between space-y-1.5 sm:space-y-2 p-3 sm:p-4">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold flex items-center gap-1">
                <Target className="w-3 h-3 text-amber-500" /> Format Split
              </span>
              <div className="space-y-1 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">MCQ:</span>
                  <span className="font-bold text-zinc-900 dark:text-white">{typeBreakdown.mcq.acc}% ({typeBreakdown.mcq.correct}/{typeBreakdown.mcq.total})</span>
                </div>
                {typeBreakdown.num.total > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">Numerical:</span>
                    <span className="font-bold text-zinc-900 dark:text-white">{typeBreakdown.num.acc}% ({typeBreakdown.num.correct}/{typeBreakdown.num.total})</span>
                  </div>
                )}
              </div>
              <div className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pt-1 border-t border-zinc-100 dark:border-white/[0.04] flex items-center justify-between">
                <span>{accuracy}% Total Accuracy</span>
              </div>
            </AppleCard>
          ) : (
            <AppleCard variant="default" padding="sm" className="col-span-1 flex flex-col justify-between space-y-1.5 sm:space-y-2 p-3 sm:p-4">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold flex items-center gap-1">
                <Target className="w-3 h-3 text-emerald-500" /> Question Split
              </span>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono">
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> {correctQs}
                  </span>
                  <span className="text-rose-700 dark:text-rose-400 font-bold flex items-center gap-0.5">
                    <X className="w-3 h-3" /> {incorrectOnlyCount}
                  </span>
                  <span className="text-zinc-500 font-medium">
                    {unattemptedCount} Skip
                  </span>
                </div>
                {/* Segmented Micro Progress Bar */}
                <div className="w-full h-1.5 sm:h-2 rounded-full bg-zinc-200/70 dark:bg-white/10 flex overflow-hidden">
                  <div style={{ width: `${(correctQs / Math.max(1, totalQs)) * 100}%` }} className="bg-emerald-500 transition-all duration-700" />
                  <div style={{ width: `${(incorrectOnlyCount / Math.max(1, totalQs)) * 100}%` }} className="bg-rose-500 transition-all duration-700" />
                  <div style={{ width: `${(unattemptedCount / Math.max(1, totalQs)) * 100}%` }} className="bg-zinc-300 dark:bg-zinc-600 transition-all duration-700" />
                </div>
              </div>
              <div className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pt-1 border-t border-zinc-100 dark:border-white/[0.04] flex items-center justify-between">
                <span>{Math.round((correctQs / Math.max(1, totalQs)) * 100)}% Pass</span>
                <span>Total: {totalQs}</span>
              </div>
            </AppleCard>
          )}

          {/* Card 3: Actionable Recovery CTA (Full width on mobile, 1 col on sm+) */}
          <AppleCard variant="default" padding="sm" className={`col-span-2 sm:col-span-1 flex flex-col justify-between space-y-1.5 sm:space-y-2 p-3 sm:p-4 ${incorrectOnlyCount > 0 ? "bg-rose-50/40 dark:bg-rose-950/10 border-rose-200/60 dark:border-rose-500/20" : "bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-200/60 dark:border-emerald-500/20"}`}>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-bold flex items-center gap-1">
              <Flame className={`w-3 h-3 ${incorrectOnlyCount > 0 ? "text-rose-500" : "text-emerald-500"}`} /> Immediate Focus
            </span>
            <div>
              <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white leading-tight">
                {incorrectOnlyCount > 0 ? `${incorrectOnlyCount} Errors Found` : "Zero Errors!"}
              </p>
              <p className="text-[10px] sm:text-[11px] text-zinc-500 leading-tight pt-0.5">
                {incorrectOnlyCount > 0
                  ? "Fix mistakes right now while questions are fresh."
                  : isChapterPractice
                  ? "Flawless accuracy on this chapter's drill set!"
                  : "Flawless accuracy on attempted questions."}
              </p>
            </div>
            {incorrectOnlyCount > 0 ? (
              <Link
                href={`/exam?mode=reattempt&attemptId=${attempt.id}&filter=incorrect`}
                className="block pt-0.5"
              >
                <AppleButton variant="danger" size="sm" className="w-full text-xs font-bold justify-center py-1.5">
                  <RotateCcw className="w-3 h-3 mr-1" /> Re-attempt Errors
                </AppleButton>
              </Link>
            ) : isChapterPractice ? (
              <Link href="/library" className="block pt-0.5">
                <AppleButton variant="primary" size="sm" className="w-full text-xs font-bold justify-center py-1.5">
                  Continue Chapter →
                </AppleButton>
              </Link>
            ) : (
              <Link href="/library" className="block pt-0.5">
                <AppleButton variant="secondary" size="sm" className="w-full text-xs font-bold justify-center py-1.5">
                  Next Test
                </AppleButton>
              </Link>
            )}
          </AppleCard>

        </div>

      </div>

      {/* 2A. CLOSED-LOOP CELEBRATION BANNER (STUDY PLAN AUTO-DONE OR MISTAKES CONQUERED) */}
      {(planTaskJustCompleted || (isReattemptRun && correctQs > 0)) && (
        <div className="mb-4 p-3 sm:p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
              {planTaskJustCompleted && isReattemptRun && correctQs > 0
                ? `Study Plan Block Completed ✓ • ${correctQs} Mistake${
                    correctQs > 1 ? "s" : ""
                  } Conquered & Cleared from Error Log!`
                : planTaskJustCompleted
                ? "Today's Study Plan Block Automatically Marked Completed ✓"
                : `🏆 ${correctQs} Mistake${
                    correctQs > 1 ? "s" : ""
                  } Conquered & Graduated Out of Active Error Log!`}
            </span>
          </div>
          <Link
            href={planTaskJustCompleted ? "/study-plan" : "/revision?tab=mistakes"}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
          >
            {planTaskJustCompleted ? "View 7-Day Plan →" : "Open Revision Hub →"}
          </Link>
        </div>
      )}

      {/* 2B. OFFICIAL CATEGORY CUTOFF & MARKING BENCHMARK CARD (FOR MOCK / SECTIONAL PAPERS) */}
      {!isChapterPractice && (
        <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                {cutoffBenchmark.conductingBody} Official Cutoff Benchmark
              </span>
              {!cutoffBenchmark.isFullScale && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-500">
                  Scaled to {maxPossibleScore}m
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
              {cutoffBenchmark.schemeLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "UR (Gen)", val: cutoffBenchmark.general, ok: cutoffBenchmark.clearedGeneral },
              { label: "OBC", val: cutoffBenchmark.obc, ok: cutoffBenchmark.clearedOBC },
              { label: "EWS", val: cutoffBenchmark.ews, ok: cutoffBenchmark.clearedEWS },
              { label: "SC", val: cutoffBenchmark.sc, ok: cutoffBenchmark.clearedSC },
              { label: "ST", val: cutoffBenchmark.st, ok: cutoffBenchmark.clearedST },
            ].map((cat) => {
              const diff = Number((attempt.totalScore - cat.val).toFixed(1));
              return (
                <div
                  key={cat.label}
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-1.5 ${
                    cat.ok
                      ? "bg-emerald-500/[0.07] border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                      : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200/70 dark:border-white/[0.07] text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400 block">
                      {cat.label}
                    </span>
                    <span className="font-mono font-extrabold text-sm">
                      {cat.val}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      cat.ok
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {cat.ok ? `+${diff}` : `${diff}`}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
            {cutoffBenchmark.cutoffBasisNote}
          </p>
        </div>
      )}

      {/* 2C. AI POST-TEST LEARNING LOOP BANNER */}
      <div className="mb-6 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
              {incorrectOnlyCount > 0
                ? `AI Coach: Turn your ${incorrectOnlyCount} mistake${incorrectOnlyCount > 1 ? "s" : ""} into guaranteed marks`
                : `AI Coach: Great ${accuracy}% run — lock this into your 7-Day Study Plan`}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Click &ldquo;Ask a Doubt&rdquo; on any question below or sync today&apos;s performance into your adaptive schedule.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/analytics"
            className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-200 text-xs font-semibold border border-zinc-200 dark:border-white/10 transition-colors"
          >
            AI Analyst
          </Link>
          <Link
            href="/study-plan"
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs transition-colors inline-flex items-center gap-1"
          >
            <span>Update Study Plan →</span>
          </Link>
        </div>
      </div>

      {/* 3. UNIFIED PRIMARY VIEW SWITCHER */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <AppleSegmentedControl
          options={mainTabs}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id)}
          size="md"
        />

        {/* Keyboard navigation helper pill */}
        <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-zinc-400 bg-zinc-100 dark:bg-white/[0.04] px-2.5 py-1 rounded-lg border border-zinc-200/60 dark:border-white/[0.06]">
          <span>Shortcuts:</span>
          <span><kbd className="bg-white dark:bg-white/10 px-1 py-0.5 rounded text-zinc-600 dark:text-zinc-300 font-bold">K</kbd> Prev</span>
          <span><kbd className="bg-white dark:bg-white/10 px-1 py-0.5 rounded text-zinc-600 dark:text-zinc-300 font-bold">J</kbd> Next</span>
          {incorrectOnlyCount > 0 && (
            <span><kbd className="bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 px-1 py-0.5 rounded font-bold">M</kbd> Next Error</span>
          )}
        </div>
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
              
              {/* MOBILE ONLY (Visible below lg): Compact Horizontal Question Swiper & Quick Filters */}
              <div className="lg:hidden col-span-1 min-w-0 space-y-2 mb-1">
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  {/* Status Pills */}
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.04] text-[11px] font-medium overflow-x-auto">
                    <button
                      onClick={() => setStatusFilter("ALL")}
                      className={`px-2 py-0.5 rounded-md transition-all ${statusFilter === "ALL" ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white font-bold shadow-2xs" : "text-zinc-600 dark:text-zinc-400"}`}
                    >
                      All ({totalQs})
                    </button>
                    <button
                      onClick={() => setStatusFilter("INCORRECT")}
                      className={`px-2 py-0.5 rounded-md transition-all ${statusFilter === "INCORRECT" ? "bg-rose-500 text-white font-bold shadow-2xs" : "text-rose-600 dark:text-rose-400"}`}
                    >
                      Wrong ({incorrectOnlyCount})
                    </button>
                    <button
                      onClick={() => setStatusFilter("CORRECT")}
                      className={`px-2 py-0.5 rounded-md transition-all ${statusFilter === "CORRECT" ? "bg-emerald-500 text-white font-bold shadow-2xs" : "text-emerald-600 dark:text-emerald-400"}`}
                    >
                      Right ({correctQs})
                    </button>
                  </div>

                  {/* Jump to Next Error Button on Mobile */}
                  {incorrectOnlyCount > 0 && (
                    <button
                      onClick={handleJumpNextMistake}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-[11px] font-bold shrink-0 transition-all cursor-pointer"
                    >
                      <Flame className="w-3 h-3 text-rose-500" />
                      <span>Next Error</span>
                    </button>
                  )}
                </div>

                {/* Horizontal Swipeable Number Track */}
                <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 no-scrollbar touch-pan-x">
                  {filteredTelemetry.map((t: any, idx: number) => {
                    const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                    const isSelected = activeIndex === idx;

                    let badgeClass = "bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08]";
                    if (t.isCorrect) {
                      badgeClass = "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40 font-bold";
                    } else if (!isUnattempted) {
                      badgeClass = "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40 font-bold";
                    }

                    return (
                      <button
                        key={t.id || idx}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center text-xs font-mono transition-all border cursor-pointer ${badgeClass} ${
                          isSelected ? "ring-2 ring-emerald-500 dark:ring-white scale-105 shadow-sm font-black z-10" : ""
                        }`}
                        title={`Question ${idx + 1}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* DESKTOP ONLY: Smart Sticky Question Palette with Jump to Mistake (Hidden on Mobile) */}
              <div className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-6 space-y-3">
                <AppleCard variant="default" padding="sm" className="space-y-3">
                  
                  {/* Jump to Next Mistake Fast Action */}
                  {incorrectOnlyCount > 0 && (
                    <button
                      onClick={handleJumpNextMistake}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-900/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/20 text-xs font-semibold transition-all cursor-pointer shadow-2xs group"
                    >
                      <span className="flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-rose-500 group-hover:scale-110 transition-transform" />
                        <span>Jump to Next Error</span>
                      </span>
                      <span className="text-[10px] font-mono bg-rose-200/80 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 px-1.5 py-0.5 rounded">
                        M
                      </span>
                    </button>
                  )}

                  {/* Palette Header with Live Filter Strip */}
                  <div className="space-y-2 pb-2 border-b border-zinc-200/80 dark:border-white/[0.08]">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="uppercase tracking-wider text-zinc-500 font-bold">
                        Questions ({filteredTelemetry.length})
                      </span>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> {correctQs}</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> {incorrectOnlyCount}</span>
                      </div>
                    </div>

                    {/* Compact Filter Tabs */}
                    <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.04] text-[11px] font-medium">
                      <button
                        onClick={() => setStatusFilter("ALL")}
                        className={`py-1 rounded-md text-center transition-all cursor-pointer ${statusFilter === "ALL" ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white font-bold shadow-2xs" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900"}`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setStatusFilter("INCORRECT")}
                        className={`py-1 rounded-md text-center transition-all cursor-pointer ${statusFilter === "INCORRECT" ? "bg-rose-500 text-white font-bold shadow-2xs" : "text-rose-600 dark:text-rose-400 hover:text-rose-700"}`}
                      >
                        Wrong
                      </button>
                      <button
                        onClick={() => setStatusFilter("SKIPPED")}
                        className={`py-1 rounded-md text-center transition-all cursor-pointer ${statusFilter === "SKIPPED" ? "bg-white dark:bg-white/20 text-zinc-950 dark:text-white font-bold shadow-2xs" : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900"}`}
                      >
                        Skip
                      </button>
                      <button
                        onClick={() => setStatusFilter("CORRECT")}
                        className={`py-1 rounded-md text-center transition-all cursor-pointer ${statusFilter === "CORRECT" ? "bg-emerald-500 text-white font-bold shadow-2xs" : "text-emerald-600 dark:text-emerald-400 hover:text-emerald-700"}`}
                      >
                        Right
                      </button>
                    </div>

                    {/* Subject Pill Filter (if multiple subjects) */}
                    {subjects.length > 2 && (
                      <div className="flex items-center gap-1 overflow-x-auto pt-1">
                        {subjects.map((subj) => (
                          <button
                            key={subj}
                            onClick={() => setActiveSubject(subj)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                              activeSubject === subj
                                ? "bg-zinc-800 dark:bg-white text-white dark:text-zinc-900 shadow-2xs"
                                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                            }`}
                          >
                            {subj}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5-Column Question Number Tiles */}
                  <div className="grid grid-cols-5 gap-1.5 max-h-[360px] overflow-y-auto pr-0.5">
                    {filteredTelemetry.map((t: any, idx: number) => {
                      const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                      const isSelected = activeIndex === idx;

                      let badgeClass = "bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20";
                      let indicatorDot = null;

                      if (t.isCorrect) {
                        badgeClass = "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-500/40 font-bold";
                        indicatorDot = <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />;
                      } else if (!isUnattempted) {
                        badgeClass = "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/80 dark:border-rose-500/40 font-bold";
                        indicatorDot = <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />;
                      }

                      return (
                        <button
                          key={t.id || idx}
                          onClick={() => setActiveIndex(idx)}
                          className={`relative h-9 rounded-xl flex items-center justify-center text-xs font-mono transition-all border cursor-pointer ${badgeClass} ${
                            isSelected ? "ring-2 ring-emerald-500 dark:ring-white scale-105 shadow-sm font-black z-10" : ""
                          }`}
                          title={`Question ${idx + 1}`}
                        >
                          {indicatorDot}
                          <span>{idx + 1}</span>
                        </button>
                      );
                    })}
                  </div>
                </AppleCard>
              </div>

              {/* RIGHT: Detailed Question Card with COMPLETE OPTIONS & DERIVATION */}
              <div className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-4">
                {(() => {
                  const t = filteredTelemetry[activeIndex] || filteredTelemetry[0];
                  if (!t) return null;
                  const q = t.question;
                  const isCurrentlyExplaining = explainingId === q.id;
                  const topperTime = Math.round((q.idealTime || 60) * 0.6);
                  const isSlower = t.timeSpent > topperTime;
                  const isUnattempted = t.studentAnswer === null || t.studentAnswer === undefined;
                  const parsedExpl = healedExplanations[q.id] || parseExplanation(q.aiExplanation);
                  const aiExpl = explanations[q.id];

                  // Synthesized Pedagogical Derivation Fields
                  const concept = aiExpl?.concept || parsedExpl?.concept;
                  const formula = aiExpl?.formula || parsedExpl?.formula;
                  const derivation = parsedExpl?.solutionHtml || aiExpl?.stepByStep || parsedExpl?.stepByStep || parsedExpl?.text;
                  const examTrick = aiExpl?.examTrick || parsedExpl?.examTrick;
                  const hasAnySolution = Boolean(concept || formula || derivation || examTrick);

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
                                    className={`p-3 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${cardClass}`}
                                  >
                                    <div className="flex items-start gap-3 flex-1 min-w-0">
                                      <div className={`w-6 h-6 rounded-lg border flex items-center justify-center font-mono text-xs shrink-0 mt-0.5 ${pillClass}`}>
                                        {opt.key}
                                      </div>
                                      <div className="text-sm font-medium leading-relaxed pt-0.5 min-w-0 overflow-x-auto">
                                        <MathText content={opt.text} />
                                      </div>
                                    </div>

                                    <div className="shrink-0 self-end sm:self-center">
                                      {isSelected && isCorrect && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-500/30">
                                          <Check className="w-3 h-3 stroke-[3]" />
                                          <span className="hidden sm:inline">Your Answer (Correct)</span>
                                          <span className="sm:hidden inline">Correct</span>
                                        </span>
                                      )}
                                      {isSelected && !isCorrect && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 rounded-md border border-rose-300 dark:border-rose-500/30">
                                          <X className="w-3 h-3 stroke-[3]" />
                                          <span className="hidden sm:inline">Your Choice (Incorrect)</span>
                                          <span className="sm:hidden inline">Incorrect</span>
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

                          {/* UNIFIED MASTERY SOLUTION & DERIVATION SHEET */}
                          <div className="mt-5 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap p-3 rounded-xl bg-emerald-500/[0.06] dark:bg-emerald-500/[0.09] border border-emerald-500/20">
                              <div className="flex items-center gap-2 min-w-0">
                                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200 truncate">
                                  Still have a doubt on why {t.studentAnswer && !t.isCorrect ? `"${t.studentAnswer}" trapped you` : `"${q.correctAnswer}" is the fastest path`}?
                                </span>
                              </div>
                              <Link
                                href={`/tutor?questionId=${encodeURIComponent(q.id)}&autoExplain=1${
                                  t.studentAnswer ? `&studentAnswer=${encodeURIComponent(String(t.studentAnswer))}` : ""
                                }`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs transition-colors shrink-0"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Ask Tutor on This Q →</span>
                              </Link>
                            </div>

                            <UnifiedSolutionView
                              explanation={aiExpl || parsedExpl || { solutionHtml: q.solutionHtml, text: q.solution }}
                              officialKey={{ label: q.correctAnswer }}
                              isCorrect={t.isCorrect}
                              isHealing={Boolean(healingLoading[q.id])}
                              onRegenerate={() => handleAutoHeal(q.id)}
                              showQuestionStatus={false}
                            />
                          </div>
                        </div>
                      )}

                      {/* Ergonomic Navigation Footer with Keyboard Shortcuts */}
                      <div className="flex items-center justify-between pt-5 border-t border-zinc-200/80 dark:border-white/[0.08]">
                        <AppleButton
                          variant="secondary"
                          size="md"
                          onClick={() => setActiveIndex(prev => Math.max(0, prev - 1))}
                          disabled={activeIndex === 0}
                          icon={<ArrowLeft className="w-3.5 h-3.5" />}
                        >
                          <span>Previous</span>
                          <kbd className="hidden sm:inline-block ml-1 text-[10px] font-mono text-zinc-400 bg-black/5 dark:bg-white/10 px-1 rounded">K</kbd>
                        </AppleButton>

                        <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                          <span>{activeIndex + 1} / {filteredTelemetry.length}</span>
                          {nextMistakeIndex !== -1 && (
                            <button
                              onClick={handleJumpNextMistake}
                              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                            >
                              <span>Next Error (Q{nextMistakeIndex + 1})</span>
                              <kbd className="text-[9px] font-mono bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 px-1 rounded">M</kbd>
                            </button>
                          )}
                        </div>

                        <AppleButton
                          variant="primary"
                          size="md"
                          onClick={() => setActiveIndex(prev => Math.min(filteredTelemetry.length - 1, prev + 1))}
                          disabled={activeIndex === filteredTelemetry.length - 1}
                          iconRight={<ArrowRight className="w-3.5 h-3.5" />}
                        >
                          <span>Next</span>
                          <kbd className="hidden sm:inline-block ml-1 text-[10px] font-mono text-white/70 bg-white/20 px-1 rounded">J</kbd>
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
            <SpeedMistakeCoachCard
              pacingReport={pacingReport}
              scopeLabel="This Paper's Pacing"
              attemptId={attempt.id}
            />
          ) : (
            <AppleCard variant="default" padding="lg" className="text-center py-12">
              <p className="text-zinc-500 text-sm">Solve more questions to unlock your speed & pacing radar.</p>
            </AppleCard>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: SUBJECT BREAKDOWN                                       */}
      {/* ============================================================== */}
      {activeTab === "SUBJECTS" && (
        <AppleCard variant="default" padding="lg" className="space-y-6">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Section-Wise Score, Accuracy &amp; Pacing
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                Official {benchmark.conductingBody} section breakdown ({benchmark.schemeLabel}).
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            {Object.entries(subjectTimes).map(([subj, data]) => {
              const attemptedInSubj = data.correct + data.wrong;
              const subjAcc =
                attemptedInSubj > 0
                  ? Math.round((data.correct / attemptedInSubj) * 100)
                  : 0;
              const scorePct = Math.max(
                4,
                Math.min(
                  100,
                  Math.round((Math.max(0, data.netScore) / Math.max(1, data.maxScore)) * 100)
                )
              );
              const avgSec =
                attemptedInSubj > 0 ? Math.round(data.time / attemptedInSubj) : 0;

              return (
                <div
                  key={subj}
                  className="p-4 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/50 dark:bg-white/[0.02] space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-zinc-900 dark:text-white text-sm">
                        {subj}
                      </span>
                      <AppleBadge variant="neutral">{data.total} Qs</AppleBadge>
                      <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                        {Number(data.netScore.toFixed(2))} / {Number(data.maxScore.toFixed(1))} Marks
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-xs flex-wrap">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        {data.correct}✓
                      </span>
                      <span className="text-rose-600 dark:text-rose-400 font-bold">
                        {data.wrong}✗
                      </span>
                      <span className="text-zinc-500">{data.skipped} skip</span>
                      <span>
                        Acc:{" "}
                        <strong
                          className={
                            subjAcc >= 70
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }
                        >
                          {subjAcc}%
                        </strong>
                      </span>
                      <span>
                        Time:{" "}
                        <strong className="text-zinc-900 dark:text-white">
                          {Math.floor(data.time / 60)}m {data.time % 60}s
                        </strong>{" "}
                        ({avgSec}s/Q)
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-zinc-200 dark:bg-white/10 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${scorePct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AppleCard>
      )}

      {/* 5. FLOATING MOBILE THUMB DOCK (Visible on mobile/tablet screens below lg) */}
      {activeTab === "REVIEW" && filteredTelemetry.length > 0 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0b0c10]/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-white/10 px-4 py-2.5 flex items-center justify-between shadow-2xl safe-area-inset-bottom">
          <AppleButton
            variant="secondary"
            size="sm"
            onClick={() => setActiveIndex(prev => Math.max(0, prev - 1))}
            disabled={activeIndex === 0}
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
          >
            Prev
          </AppleButton>

          <div className="flex items-center gap-2 font-mono text-xs font-bold text-zinc-800 dark:text-zinc-200">
            <span>Q {activeIndex + 1} / {filteredTelemetry.length}</span>
            {nextMistakeIndex !== -1 && (
              <button
                onClick={handleJumpNextMistake}
                className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-[10px] font-bold flex items-center gap-1 active:scale-95 transition-transform"
              >
                <Flame className="w-2.5 h-2.5 text-rose-500" />
                <span>Fix Next</span>
              </button>
            )}
          </div>

          <AppleButton
            variant="primary"
            size="sm"
            onClick={() => setActiveIndex(prev => Math.min(filteredTelemetry.length - 1, prev + 1))}
            disabled={activeIndex === filteredTelemetry.length - 1}
            iconRight={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Next
          </AppleButton>
        </div>
      )}

    </div>
  );
}
