"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { getExamQuestions } from "@/actions/exam";
import { formatExamShiftMetadata } from "@/lib/examUtils";
import {
  ArrowLeft,
  Zap,
  CheckCircle2,
  XCircle,
  Bookmark,
  Calendar,
  Filter,
  ChevronRight,
  BarChart2,
  Check,
  ArrowRight,
  LayoutDashboard,
  Clock,
  AlertTriangle,
  Layers,
  Award,
  Search,
  BookOpen,
  RotateCcw,
  Sparkles,
  Play
} from "lucide-react";

interface ChapterQuestionsViewProps {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  examName: string;
  totalQuestionCount?: number;
  onBack: () => void;
}

export default function ChapterQuestionsView({
  chapterId,
  chapterName,
  subjectName,
  examName,
  totalQuestionCount = 50,
  onBack,
}: ChapterQuestionsViewProps) {
  const router = useRouter();

  // Questions Data
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number>(totalQuestionCount);
  const [pageOffset, setPageOffset] = useState<number>(0);

  // Active Sub-Navigation Tab (MARKS App Left Sidebar Tabs)
  const [activeTab, setActiveTab] = useState<
    "ALL" | "TOPIC" | "BOOKMARKED" | "MISTAKES" | "HISTORY" | "OVERVIEW"
  >("ALL");

  // Filters (Matching web.getmarks.app)
  const [hideAttempted, setHideAttempted] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedAttemptStatus, setSelectedAttemptStatus] = useState<string>("ALL");
  const [sortOrder, setSortOrder] = useState<"NEW_TO_OLD" | "OLD_TO_NEW">("NEW_TO_OLD");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Question Status Ledger loaded from localStorage
  const [qStatusMap, setQStatusMap] = useState<
    Record<string, { isCorrect: boolean; selectedOption: any; timestamp?: number }>
  >({});
  const [savedProgress, setSavedProgress] = useState<{
    solved: number;
    correct?: number;
    incorrect?: number;
    lastOffset?: number;
    lastQuestionIndex?: number;
  }>({ solved: 0 });

  // 1. Read persistent ledger from localStorage
  const refreshLedger = () => {
    if (!chapterId || typeof window === "undefined") return;
    try {
      const rawQ = localStorage.getItem(`pp_q_status_${chapterId}`);
      if (rawQ) setQStatusMap(JSON.parse(rawQ));

      const rawP = localStorage.getItem(`pp_ch_progress_${chapterId}`);
      if (rawP) setSavedProgress(JSON.parse(rawP));
    } catch {}
  };

  useEffect(() => {
    refreshLedger();
  }, [chapterId]);

  // 2. Fetch initial batch of questions (30 questions)
  useEffect(() => {
    let isCancelled = false;
    async function loadInitial() {
      setLoading(true);
      try {
        const res = await getExamQuestions(
          examName,
          "chapter",
          chapterId,
          undefined,
          undefined,
          undefined,
          undefined,
          30,
          0
        );
        if (!isCancelled && res.questions) {
          setQuestions(res.questions);
          if (res.totalCount) setTotalCount(res.totalCount);
          try {
            const firstQ = res.questions[0];
            const rawP = localStorage.getItem(`pp_ch_progress_${chapterId}`);
            const prog = rawP ? JSON.parse(rawP) : null;
            localStorage.setItem("pp_last_practiced", JSON.stringify({
              chapterId,
              chapterName: firstQ?.chapter?.name || "Chapter Practice",
              subjectName: firstQ?.subject?.name || "Quantitative Aptitude",
              examName,
              totalCount: res.totalCount || res.questions.length,
              solved: prog?.solved || 0,
              lastQuestionIndex: prog?.lastQuestionIndex || 1,
              timestamp: Date.now()
            }));
          } catch {}
        }
      } catch (err) {
        console.error("Failed to load chapter questions", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      isCancelled = true;
    };
  }, [chapterId, examName]);

  // 3. Load more questions (next 30)
  const handleLoadMore = async () => {
    if (loadingMore || questions.length >= totalCount) return;
    setLoadingMore(true);
    const nextOffset = questions.length;
    try {
      const res = await getExamQuestions(
        examName,
        "chapter",
        chapterId,
        undefined,
        undefined,
        undefined,
        undefined,
        30,
        nextOffset
      );
      if (res.questions && res.questions.length > 0) {
        setQuestions((prev) => [...prev, ...res.questions]);
        setPageOffset(nextOffset);
        if (res.totalCount) setTotalCount(res.totalCount);
      }
    } catch (err) {
      console.error("Failed to load more questions", err);
    } finally {
      setLoadingMore(false);
    }
  };

  // Extract available years for filter dropdown
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => {
      if (q.year) set.add(String(q.year));
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [questions]);

  // Derived metrics
  const total = totalCount > 0 ? totalCount : questions.length || 50;
  const solvedCount = Object.keys(qStatusMap).length;
  const correctCount = Object.values(qStatusMap).filter((s) => s.isCorrect).length;
  const mistakeCount = solvedCount - correctCount;
  const unattemptedCount = Math.max(0, total - solvedCount);
  const progressPercent = Math.min(100, Math.round((solvedCount / total) * 100));
  const nextUnattemptedNum = Math.min(total, solvedCount + 1);

  // Filtered & Sorted Questions Feed (Pure question statements without bulky option boxes)
  const filteredQuestions = useMemo(() => {
    let list = questions.filter((q) => {
      const stat = qStatusMap[q.id];
      const isAttempted = Boolean(stat);
      const isCorrect = stat?.isCorrect === true;
      const isMistake = isAttempted && !isCorrect;

      // Sidebar Tab Filter
      if (activeTab === "MISTAKES" && !isMistake) return false;
      if (activeTab === "BOOKMARKED") {
        // Read bookmarks from localStorage
        try {
          const rawBm = localStorage.getItem("pp_bookmarks");
          const bms = rawBm ? JSON.parse(rawBm) : [];
          if (!bms.includes(q.id)) return false;
        } catch {}
      }

      // Hide Attempted Toggle
      if (hideAttempted && isAttempted) return false;

      // Attempt Status Dropdown
      if (selectedAttemptStatus === "UNATTEMPTED" && isAttempted) return false;
      if (selectedAttemptStatus === "CORRECT" && !isCorrect) return false;
      if (selectedAttemptStatus === "MISTAKE" && !isMistake) return false;

      // Year Dropdown
      if (selectedYear !== "ALL" && String(q.year) !== selectedYear) return false;

      // Search Filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesText = (q.text || "").toLowerCase().includes(query);
        const matchesShift = (q.shift || "").toLowerCase().includes(query);
        if (!matchesText && !matchesShift) return false;
      }

      return true;
    });

    // Sort Order
    if (sortOrder === "OLD_TO_NEW") {
      list = [...list].reverse();
    }

    return list;
  }, [
    questions,
    qStatusMap,
    activeTab,
    hideAttempted,
    selectedAttemptStatus,
    selectedYear,
    searchQuery,
    sortOrder,
  ]);

  // Launch Practice Sprint / Continuous Practice
  const handleStartPractice = (offset: number = 0) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "all"); // Continuous practice across all chapter questions
    if (offset > 0) params.set("startIndex", String(offset));
    router.push(`/exam?${params.toString()}`);
  };

  // Launch Chapter Test (Timed Exam Simulation)
  const handleStartTest = () => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "30");
    params.set("mode", "test");
    router.push(`/exam?${params.toString()}`);
  };

  // Click on any question in the list to practice from that question seamlessly
  const handleSolveQuestion = (qIndex: number) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "all"); // Continuous practice: never cap at 15
    params.set("startIndex", String(qIndex));
    router.push(`/exam?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 font-sans antialiased pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        
        {/* ── 2-COLUMN WORKSTATION LAYOUT (EXACT MARKS APP ARCHITECTURE) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] xl:grid-cols-[300px_1fr] gap-6 lg:gap-8 items-start">
          
          {/* ============================================================== */}
          {/* ── LEFT COLUMN: CHAPTER SUB-NAVIGATOR (MARKS SIDEBAR) ───────── */}
          {/* ============================================================== */}
          <aside className="space-y-5 lg:sticky lg:top-6">
            
            {/* Back Button */}
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Library</span>
            </button>

            {/* Chapter Header Card (Icon + Title + Year Stats) */}
            <div className="space-y-1.5 pb-2 border-b border-zinc-200/80 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-xs font-mono">
                  f(x)
                </div>
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white leading-tight">
                  {chapterName}
                </h2>
              </div>
              <p className="text-xs text-zinc-500 font-medium pl-9">
                {examName} • {total} Official PYQs
              </p>
            </div>

            {/* MARKS Vertical Navigation Menu */}
            <nav className="space-y-1">
              {[
                { id: "OVERVIEW", label: "Overview", icon: LayoutDashboard },
                { id: "ALL", label: "All PYQs", icon: Clock, count: total },
                { id: "TOPIC", label: "Topic-wise PYQs", icon: Layers },
                { id: "BOOKMARKED", label: "Bookmarked Qs", icon: Bookmark },
                { id: "MISTAKES", label: "My Mistakes", icon: AlertTriangle, count: mistakeCount > 0 ? mistakeCount : null, alert: mistakeCount > 0 },
                { id: "HISTORY", label: "Test History", icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id as any)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#161b2e] dark:bg-white/[0.1] text-white font-bold shadow-xs"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-400" : "text-zinc-400"}`} />
                      <span className="truncate">{item.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.count !== null && item.count !== undefined && (
                        <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                          item.alert
                            ? "bg-rose-500/20 text-rose-400 font-bold"
                            : isActive
                            ? "bg-white/20 text-white"
                            : "bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-500"
                        }`}>
                          {item.count}
                        </span>
                      )}
                      <ChevronRight className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-zinc-400"}`} />
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Quick Progress Mini-Card */}
            <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-xs font-mono font-medium">
                <span className="text-zinc-700 dark:text-zinc-300 font-bold">Progress</span>
                <span className="text-blue-600 dark:text-blue-400 font-bold">{progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-zinc-200 dark:bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                <span>{solvedCount} Solved</span>
                <span>{unattemptedCount} Left</span>
              </div>
            </div>
          </aside>

          {/* ============================================================== */}
          {/* ── RIGHT COLUMN: QUESTIONS WORKSTATION (MATCHES IMAGE 2) ────── */}
          {/* ============================================================== */}
          <main className="space-y-4 min-w-0">
            
            {/* 1. Header Title */}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {activeTab === "ALL"
                  ? "All PYQs"
                  : activeTab === "MISTAKES"
                  ? "My Mistakes"
                  : activeTab === "BOOKMARKED"
                  ? "Bookmarked Questions"
                  : activeTab === "TOPIC"
                  ? "Topic-wise PYQs"
                  : activeTab === "OVERVIEW"
                  ? "Chapter Overview"
                  : "Test History"}
              </h1>
            </div>

            {/* 2. Top 2 Action Cards (MATCHING MARKS APP EXACTLY) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              
              {/* Card 1: Practice Chapter -> (Green list icon) */}
              <div
                onClick={() => handleStartPractice(solvedCount)}
                className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs group"
              >
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1.5">
                    <span>Practice Chapter</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {solvedCount > 0 ? `Resume from Q#${nextUnattemptedNum}` : "Adaptive practice sprint"}
                  </p>
                </div>

                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5 fill-current" />
                </div>
              </div>

              {/* Card 2: Take Chapter Test -> (Red A+ icon) */}
              <div
                onClick={handleStartTest}
                className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs group"
              >
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors flex items-center gap-1.5">
                    <span>Take Chapter Test</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Timed 30-min simulation with negative marking
                  </p>
                </div>

                <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0 font-bold font-mono text-sm">
                  A+
                </div>
              </div>
            </div>

            {/* 3. MARKS App Filter Strip */}
            <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between flex-wrap gap-3">
              
              <div className="flex items-center gap-3 flex-wrap">
                {/* Hide Attempted Switch Toggle */}
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
                  <span>Hide Attempted</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hideAttempted}
                    onClick={() => setHideAttempted(!hideAttempted)}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      hideAttempted ? "bg-blue-600" : "bg-zinc-300 dark:bg-white/20"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        hideAttempted ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </label>

                {/* Years Dropdown */}
                {availableYears.length > 0 && (
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="px-2.5 py-1 rounded-xl text-xs font-medium bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 outline-none cursor-pointer"
                  >
                    <option value="ALL">Years: All</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                )}

                {/* Attempt Status Dropdown */}
                <select
                  value={selectedAttemptStatus}
                  onChange={(e) => setSelectedAttemptStatus(e.target.value)}
                  className="px-2.5 py-1 rounded-xl text-xs font-medium bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 outline-none cursor-pointer"
                >
                  <option value="ALL">Attempt Status: All</option>
                  <option value="UNATTEMPTED">Unattempted</option>
                  <option value="CORRECT">Correct Only</option>
                  <option value="MISTAKE">Mistakes Only</option>
                </select>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Filter question..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-36 sm:w-48 px-2.5 py-1 text-xs rounded-xl bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* 4. Subline: Showing Qs Count + Year-wise Sort */}
            <div className="flex items-center justify-between text-xs text-zinc-500 font-medium px-1 pt-1">
              <span>
                Showing all Qs ({filteredQuestions.length}/{total})
              </span>

              <button
                type="button"
                onClick={() => setSortOrder(sortOrder === "NEW_TO_OLD" ? "OLD_TO_NEW" : "NEW_TO_OLD")}
                className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <span>↓↑ {sortOrder === "NEW_TO_OLD" ? "Year-wise (New to Old)" : "Year-wise (Old to New)"}</span>
              </button>
            </div>

            {/* 5. THE ACTUAL HIGH-DENSITY QUESTION LIST (EXACT MARKS APP STYLE) */}
            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14] divide-y divide-zinc-200/80 dark:divide-white/[0.06] overflow-hidden shadow-xs">
              {loading ? (
                <div className="p-8 space-y-6 animate-pulse">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="space-y-2">
                      <div className="h-4 bg-zinc-200 dark:bg-white/[0.05] rounded w-1/4" />
                      <div className="h-4 bg-zinc-200 dark:bg-white/[0.05] rounded w-full" />
                      <div className="h-3 bg-zinc-200 dark:bg-white/[0.05] rounded w-1/3" />
                    </div>
                  ))}
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="text-center py-16 space-y-2">
                  <BookOpen className="w-8 h-8 text-zinc-400 mx-auto" />
                  <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                    No Questions Found
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    Try turning off "Hide Attempted" or resetting your year filter.
                  </p>
                </div>
              ) : (
                filteredQuestions.map((q, idx) => {
                  const stat = qStatusMap[q.id];
                  const isAttempted = Boolean(stat);
                  const isCorrect = stat?.isCorrect === true;
                  const isMistake = isAttempted && !isCorrect;
                  const qNumber = idx + 1;

                  return (
                    <div
                      key={q.id || idx}
                      onClick={() => handleSolveQuestion(idx)}
                      className="p-4 sm:p-5 flex items-start gap-3.5 sm:gap-4 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors cursor-pointer group"
                    >
                      {/* Left: Question Number Circle (Green = Correct, Red = Mistake, Neutral = Unattempted) */}
                      <div
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-mono text-xs sm:text-sm font-bold shrink-0 transition-all ${
                          isCorrect
                            ? "border-2 border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                            : isMistake
                            ? "border-2 border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400 shadow-2xs"
                            : "border border-zinc-200 dark:border-white/15 text-zinc-400 dark:text-zinc-500 bg-zinc-50/50 dark:bg-white/[0.02]"
                        }`}
                        title={isCorrect ? "Correctly solved" : isMistake ? "Mistake (Incorrect)" : "Unattempted"}
                      >
                        {qNumber}
                      </div>

                      {/* Center: Question Statement & Metadata (NO BULKY OPTIONS) */}
                      <div className="flex-1 min-w-0 space-y-2">
                        {/* Question Text with KaTeX formulas */}
                        <div className="text-[14px] sm:text-[15px] font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          <MathText content={q.text} imageUrls={q.imageUrls} />
                        </div>

                        {/* Diagrams if any */}
                        {q.imageUrls && q.imageUrls.length > 0 && (
                          <div className="my-2 max-w-md">
                            <img
                              src={q.imageUrls[0]}
                              alt={`Question ${qNumber} Diagram`}
                              className="w-full h-auto rounded-xl border border-zinc-200 dark:border-white/[0.08]"
                            />
                          </div>
                        )}

                        {/* Subline: Clean Exam & Shift Metadata + Bookmark */}
                        <div className="flex items-center justify-between text-xs text-zinc-500 pt-0.5">
                          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                            {formatExamShiftMetadata(examName, q.year, q.shift)}
                          </span>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center"
                          >
                            <BookmarkButton questionId={q.id} variant="compact" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 6. Load More Button */}
            {!loading && questions.length < totalCount && (
              <div className="text-center pt-3">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-2.5 rounded-full bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.1] text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05] shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {loadingMore ? "Loading More..." : `Load More Questions (${questions.length} of ${totalCount})`}
                </button>
              </div>
            )}
          </main>
        </div>

        {/* ── 7. FLOATING BOTTOM BAR (ANALYSIS & PRACTICE QUICK CAPSULE) ────── */}
        <div className="fixed bottom-5 inset-x-0 flex justify-center z-40 pointer-events-none">
          <div className="pointer-events-auto flex items-center bg-white/95 dark:bg-[#12131A]/95 backdrop-blur-xl border border-zinc-200 dark:border-white/20 rounded-full shadow-2xl p-1 gap-1">
            <Link
              href="/analytics"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.08] text-xs font-bold transition-colors cursor-pointer"
            >
              <BarChart2 className="w-4 h-4 text-blue-500" />
              <span>Analysis & Pacing ({solvedCount}/{total})</span>
            </Link>

            <span className="w-px h-4 bg-zinc-200 dark:bg-white/10" />

            <button
              type="button"
              onClick={() => handleStartPractice(solvedCount)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{solvedCount > 0 ? `Resume (Q#${solvedCount + 1})` : "Practice"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
