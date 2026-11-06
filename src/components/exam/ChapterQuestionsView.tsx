"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { getExamQuestions } from "@/actions/exam";
import {
  ArrowLeft,
  Play,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Search,
  BookOpen,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Filter,
  Check,
  Zap,
  Clock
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

  // Filters
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNATTEMPTED" | "CORRECT" | "MISTAKE">("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Derivation expansion state (questionId -> boolean)
  const [expandedDerivations, setExpandedDerivations] = useState<Record<string, boolean>>({});

  // Question Status Ledger loaded from localStorage
  const [qStatusMap, setQStatusMap] = useState<Record<string, { isCorrect: boolean; selectedOption: any }>>({});
  const [savedProgress, setSavedProgress] = useState<{
    solved: number;
    correct?: number;
    incorrect?: number;
    lastOffset?: number;
    lastQuestionIndex?: number;
  }>({ solved: 0 });

  // 1. Load persistent client ledger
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

  // 2. Fetch initial batch of questions (25 items)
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
          25,
          0
        );
        if (!isCancelled && res.questions) {
          setQuestions(res.questions);
          if (res.totalCount) setTotalCount(res.totalCount);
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

  // 3. Load next batch of questions (25 more)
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
        25,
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

  // Filtered Questions Feed
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const stat = qStatusMap[q.id];
      const isAttempted = Boolean(stat);
      const isCorrect = stat?.isCorrect === true;
      const isMistake = isAttempted && !isCorrect;

      // Status Filter
      if (statusFilter === "UNATTEMPTED" && isAttempted) return false;
      if (statusFilter === "CORRECT" && !isCorrect) return false;
      if (statusFilter === "MISTAKE" && !isMistake) return false;

      // Year Filter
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
  }, [questions, qStatusMap, statusFilter, selectedYear, searchQuery]);

  // Derived Metrics
  const total = totalCount > 0 ? totalCount : questions.length || 50;
  const solvedCount = Object.keys(qStatusMap).length;
  const correctCount = Object.values(qStatusMap).filter((s) => s.isCorrect).length;
  const mistakeCount = solvedCount - correctCount;
  const unattemptedCount = Math.max(0, total - solvedCount);
  const progressPercent = Math.min(100, Math.round((solvedCount / total) * 100));
  const nextUnattemptedNum = Math.min(total, solvedCount + 1);

  // Launch Practice Sprint
  const handleLaunchSprint = (offset: number = 0) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "25");
    if (offset > 0) params.set("offset", String(offset));
    router.push(`/exam?${params.toString()}`);
  };

  // Launch Single Question Practice
  const handleSolveQuestion = (qIndex: number) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "15");
    params.set("offset", String(qIndex));
    router.push(`/exam?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 font-sans pb-28">
      
      {/* ── 1. STICKY TOP NAV & HEADER ───────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#060813]/90 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/[0.08] transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 space-y-3">
          
          {/* Top Row: Back Button + Chapter Title + Primary Action */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200/60 dark:border-white/[0.08] transition-all cursor-pointer shrink-0"
                title="Back to All Chapters"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                    Chapter Feed
                  </span>
                  <span className="text-zinc-500 truncate">
                    {subjectName} • {examName}
                  </span>
                </div>
                <h1 className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight truncate mt-0.5">
                  {chapterName}
                </h1>
              </div>
            </div>

            {/* Top Primary CTA Button: MARKS Continue Practicing */}
            <button
              type="button"
              onClick={() => handleLaunchSprint(solvedCount)}
              className="px-4 sm:px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all active:scale-[0.98] cursor-pointer shrink-0 flex items-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>
                {solvedCount > 0 ? `Continue (Q#${nextUnattemptedNum})` : "Start Practice"}
              </span>
              <ArrowRight className="w-4 h-4 hidden sm:inline" />
            </button>
          </div>

          {/* Sub Row: Progress Bar & Detailed Solved Breakdown */}
          <div className="p-3 rounded-2xl bg-zinc-100/80 dark:bg-white/[0.03] border border-zinc-200/60 dark:border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs font-mono font-medium flex-wrap gap-2">
              <span className="text-zinc-800 dark:text-zinc-200 font-bold">
                {solvedCount} of {total} Solved ({progressPercent}%)
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {correctCount} Correct
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  {mistakeCount} Mistakes
                </span>
                <span className="text-zinc-500 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-zinc-400" />
                  {unattemptedCount} Remaining
                </span>
              </div>
            </div>

            <div className="w-full h-1.5 bg-zinc-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Filter Strip (MARKS Style) */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar pt-1">
            <div className="flex items-center gap-1.5 shrink-0">
              {[
                { id: "ALL", label: `All (${total})` },
                { id: "UNATTEMPTED", label: `Unattempted (${unattemptedCount})` },
                { id: "CORRECT", label: `Correct (${correctCount})` },
                { id: "MISTAKE", label: `Mistakes (${mistakeCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id as any)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
                    statusFilter === tab.id
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-xs"
                      : "bg-white dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:text-black dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Year Selector & Search */}
            <div className="flex items-center gap-2 shrink-0">
              {availableYears.length > 0 && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-mono font-medium bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 outline-none cursor-pointer"
                >
                  <option value="ALL">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              )}

              <div className="relative">
                <input
                  type="text"
                  placeholder="Filter question..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-32 sm:w-44 px-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── 2. QUESTIONS FEED ────────────────────────────────────────── */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-44 rounded-3xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] animate-pulse p-6 space-y-3"
              >
                <div className="h-4 w-32 bg-zinc-200 dark:bg-white/[0.05] rounded" />
                <div className="h-6 w-3/4 bg-zinc-200 dark:bg-white/[0.05] rounded" />
                <div className="h-4 w-1/2 bg-zinc-200 dark:bg-white/[0.05] rounded" />
              </div>
            ))}
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] rounded-3xl space-y-3">
            <BookOpen className="w-10 h-10 text-zinc-400 mx-auto" />
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              No questions found
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              No questions match the current filter ({statusFilter.toLowerCase()}). Try clearing your search or switching to "All".
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("ALL");
                setSelectedYear("ALL");
                setSearchQuery("");
              }}
              className="px-4 py-1.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredQuestions.map((q, idx) => {
            const stat = qStatusMap[q.id];
            const isAttempted = Boolean(stat);
            const isCorrect = stat?.isCorrect === true;
            const isMistake = isAttempted && !isCorrect;
            const absoluteQNum = idx + 1;
            const isDerivationOpen = Boolean(expandedDerivations[q.id]);

            const options = [q.optA, q.optB, q.optC, q.optD, q.optE].filter(Boolean);

            return (
              <div
                key={q.id || idx}
                className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-4 transition-all hover:border-zinc-300 dark:hover:border-white/[0.15]"
              >
                {/* Question Header: Number, Year, Shift, Status Badge */}
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Q Number */}
                    <span className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-center font-mono font-bold text-xs text-zinc-800 dark:text-zinc-200">
                      Q{absoluteQNum}
                    </span>

                    {/* Year & Shift Pill */}
                    {q.year && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>
                          {q.year}
                          {q.shift && q.shift !== "null" ? ` • ${q.shift}` : ""}
                        </span>
                      </span>
                    )}

                    {/* Solved Status Badge (MARKS Style) */}
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Solved Correct</span>
                      </span>
                    ) : isMistake ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                        <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        <span>Previous Mistake</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-zinc-100 dark:bg-white/[0.05] text-zinc-500 border border-zinc-200/60 dark:border-white/[0.08]">
                        Unattempted
                      </span>
                    )}
                  </div>

                  {/* Right: Bookmark & Report */}
                  <div className="flex items-center gap-2">
                    <BookmarkButton questionId={q.id} variant="compact" />
                    <ReportQuestionModal
                      questionId={q.id}
                      questionText={q.text}
                      currentAnswer={q.correctAnswer}
                      variant="compact"
                    />
                  </div>
                </div>

                {/* Question Text */}
                <div className="text-[15px] sm:text-[17px] font-semibold text-zinc-900 dark:text-zinc-100 leading-relaxed">
                  <MathText content={q.text} imageUrls={q.imageUrls} />
                </div>

                {/* Diagrams if any */}
                {q.imageUrls && q.imageUrls.length > 0 && (
                  <div className="my-3 max-w-lg flex flex-col gap-3">
                    {q.imageUrls.map((url: string, i: number) => (
                      <img
                        key={i}
                        src={url}
                        alt={`Question ${absoluteQNum} Diagram`}
                        className="w-full h-auto rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-black/10"
                      />
                    ))}
                  </div>
                )}

                {/* Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {options.map((opt: string, optIdx: number) => {
                    const letter = ["A", "B", "C", "D", "E"][optIdx];
                    const isSelected = stat?.selectedOption === opt;
                    const isOfficialCorrect =
                      isAttempted &&
                      (String(q.correctAnswer).trim() === letter ||
                        String(q.correctAnswer).trim() === String(optIdx + 1) ||
                        String(q.correctAnswer).trim() === opt.trim());

                    return (
                      <div
                        key={optIdx}
                        className={`p-3.5 rounded-2xl border flex items-center gap-3 transition-colors ${
                          isSelected && isCorrect
                            ? "bg-emerald-500/15 border-emerald-500 text-emerald-950 dark:text-emerald-100 font-semibold"
                            : isSelected && !isCorrect
                            ? "bg-rose-500/15 border-rose-500 text-rose-950 dark:text-rose-100 font-semibold"
                            : isOfficialCorrect
                            ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-900 dark:text-emerald-200"
                            : "bg-zinc-50 dark:bg-white/[0.02] border-zinc-200/60 dark:border-white/[0.06] text-zinc-800 dark:text-zinc-200"
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 border ${
                          isSelected && isCorrect
                            ? "bg-emerald-500 border-emerald-400 text-black"
                            : isSelected && !isCorrect
                            ? "bg-rose-500 border-rose-400 text-white"
                            : isOfficialCorrect
                            ? "bg-emerald-500/20 border-emerald-400 text-emerald-600 dark:text-emerald-300"
                            : "bg-white dark:bg-white/[0.06] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400"
                        }`}>
                          {letter}
                        </span>

                        <div className="flex-1 text-sm font-medium">
                          <MathText content={opt} />
                        </div>

                        {isSelected && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Card Actions: Solve Question / View Solution Toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-white/[0.04] flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {/* View Solution / Derivation Button */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDerivations((prev) => ({
                          ...prev,
                          [q.id]: !prev[q.id],
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200/60 dark:border-white/[0.08] transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isDerivationOpen ? "Hide Derivation" : "View Derivation"}</span>
                      {isDerivationOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>

                  {/* Primary Action Button */}
                  <button
                    type="button"
                    onClick={() => handleSolveQuestion(idx)}
                    className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-xs transition-all active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{isAttempted ? "Re-Solve ↺" : "Solve Question →"}</span>
                  </button>
                </div>

                {/* Expanded Step-by-Step Mathematical Derivation */}
                {isDerivationOpen && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/15 border border-amber-200/80 dark:border-amber-500/20 space-y-2 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 animate-in fade-in duration-150">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 font-mono">
                      <span>💡</span>
                      <span>Official Derivation & Solution Key</span>
                    </div>

                    <div className="pt-1">
                      <MathText
                        content={
                          q.aiExplanation?.solution ||
                          q.aiExplanation?.text ||
                          (typeof q.aiExplanation === "string" ? q.aiExplanation : "") ||
                          `Official Answer Key: Option ${q.correctAnswer}. To solve this problem, verify the formula and step-by-step substitution.`
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Load More Button */}
        {!loading && questions.length < totalCount && (
          <div className="text-center pt-4">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="px-6 py-3 rounded-full bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.1] text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? "Loading More Questions..." : `Load More Questions (${questions.length} of ${totalCount})`}
            </button>
          </div>
        )}
      </main>

      {/* ── 3. FLOATING MARKS-STYLE BOTTOM BAR ───────────────────────── */}
      <div className="fixed bottom-4 inset-x-4 max-w-xl mx-auto z-40 bg-zinc-900/90 dark:bg-black/90 backdrop-blur-xl border border-white/15 text-white p-3 rounded-full shadow-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 pl-3">
          <span className="text-xs font-mono font-bold">
            {solvedCount}/{total} Solved
          </span>
          <span className="text-[11px] text-zinc-400">
            ({unattemptedCount} left)
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleLaunchSprint(solvedCount)}
          className="px-5 py-2 rounded-full bg-white text-black hover:bg-zinc-200 font-bold text-xs shadow-md transition-all active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Continue Solving (Q#{nextUnattemptedNum})</span>
        </button>
      </div>
    </div>
  );
}
