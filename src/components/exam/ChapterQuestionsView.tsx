"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import SolutionDrawerModal from "./SolutionDrawerModal";
import {
  getChapterWorkstationDataAction,
  type WorkstationQuestionItem,
  type QuestionFormatTag,
  type ChapterWorkstationResult,
} from "@/actions/chapterWorkstation";
import { getExamQuestions } from "@/actions/exam";
import { formatExamShiftMetadata } from "@/lib/examUtils";
import { triggerHaptic } from "@/lib/haptics";
import { readOfflinePack, writeOfflinePack } from "@/lib/offlineCache";
import AppleModal from "@/components/ui/AppleModal";
import {
  ArrowLeft,
  Zap,
  Bookmark,
  ChevronRight,
  BarChart2,
  ArrowRight,
  LayoutDashboard,
  Clock,
  AlertTriangle,
  Layers,
  Award,
  Search,
  BookOpen,
  RotateCcw,
  Play,
  X,
  CheckCircle2,
  Image as ImageIcon,
  Calculator,
  ListChecks,
  Table2,
  FileText,
  Calendar,
  Sparkles,
  Check,
} from "lucide-react";

interface ChapterQuestionsViewProps {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  examName: string;
  totalQuestionCount?: number;
  onBack: () => void;
}

type ChapterTab = "ALL" | "OVERVIEW" | "TOPIC" | "BOOKMARKED" | "MISTAKES" | "HISTORY";
type DifficultyFilter = "ALL" | "EASY" | "MEDIUM" | "HARD";

const FORMAT_LABELS: {
  id: QuestionFormatTag;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "STATEMENT", label: "Statement / Assertion", icon: ListChecks },
  { id: "DIAGRAM", label: "Diagram Based", icon: ImageIcon },
  { id: "NUMERICAL", label: "Numerical / Integer", icon: Calculator },
  { id: "MATCH_TABLE", label: "Match / Table", icon: Table2 },
  { id: "PASSAGE", label: "Comprehension", icon: FileText },
];

const DISPLAY_BATCH = 30;

export default function ChapterQuestionsView({
  chapterId,
  chapterName,
  subjectName,
  examName,
  totalQuestionCount = 50,
  onBack,
}: ChapterQuestionsViewProps) {
  const router = useRouter();
  const { user, activeUserId } = useUser();
  const resolvedUserId = activeUserId || user?.id;

  const [workstationData, setWorkstationData] = useState<ChapterWorkstationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState<number>(DISPLAY_BATCH);

  // Active Sub-Navigation Tab
  const [activeTab, setActiveTab] = useState<ChapterTab>("ALL");

  // Speed Solution Drawer Modal State
  const [selectedSolutionQuestion, setSelectedSolutionQuestion] = useState<any>(null);

  // MARKS Filter State
  const [hideAttempted, setHideAttempted] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedAttemptStatus, setSelectedAttemptStatus] = useState<string>("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "UNIQUE">("ALL");
  const [formatFilter, setFormatFilter] = useState<QuestionFormatTag | "ALL">("ALL");
  const [sortOrder, setSortOrder] = useState<"NEW_TO_OLD" | "OLD_TO_NEW">("NEW_TO_OLD");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Local progress + bookmarks cache
  const [localQStatusMap, setLocalQStatusMap] = useState<
    Record<string, { isCorrect: boolean; selectedOption: any; timestamp?: number }>
  >({});
  const [localBookmarkIds, setLocalBookmarkIds] = useState<string[]>([]);

  useEffect(() => {
    if (!chapterId || typeof window === "undefined") return;
    try {
      const rawQ = localStorage.getItem(`pp_q_status_${chapterId}`);
      if (rawQ) setLocalQStatusMap(JSON.parse(rawQ));
      const rawBm = localStorage.getItem("pp_bookmarks");
      if (rawBm) {
        const parsed = JSON.parse(rawBm);
        if (Array.isArray(parsed)) setLocalBookmarkIds(parsed);
      }
    } catch {}
  }, [chapterId]);

  // Fetch 100% chapter workstation payload (Stale-While-Revalidate IndexedDB + Server)
  useEffect(() => {
    let isCancelled = false;
    const cacheKey = `ws::${chapterId}::${resolvedUserId || "anon"}`;

    async function load() {
      const cached = await readOfflinePack<ChapterWorkstationResult>(cacheKey);
      if (!isCancelled && cached?.success) {
        setWorkstationData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }

      try {
        const res = await getChapterWorkstationDataAction({
          chapterId,
          userId: resolvedUserId,
        });
        if (!isCancelled && res.success) {
          setWorkstationData(res);
          writeOfflinePack(cacheKey, res).catch(() => {});

          // Background pre-warm /exam pack + route so tapping Start Practice opens in 0ms
          try {
            const practiceKey = `ch::${examName}::${chapterId}`;
            router.prefetch(`/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(examName)}&count=all`);
            readOfflinePack<{ questions: any[]; totalCount: number }>(practiceKey).then((existingPack) => {
              if (isCancelled || existingPack?.questions?.length) return;
              getExamQuestions(examName, "chapter", chapterId).then((packRes) => {
                if (!isCancelled && packRes?.questions?.length) {
                  writeOfflinePack(practiceKey, {
                    questions: packRes.questions,
                    totalCount: packRes.totalCount || packRes.questions.length,
                  }).catch(() => {});
                }
              }).catch(() => {});
            }).catch(() => {});
          } catch {}

          try {
            const firstQ = res.questions[0];
            const rawP = localStorage.getItem(`pp_ch_progress_${chapterId}`);
            const prog = rawP ? JSON.parse(rawP) : null;
            localStorage.setItem(
              "pp_last_practiced",
              JSON.stringify({
                chapterId,
                chapterName: chapterName || "Chapter Practice",
                subjectName: subjectName || "General",
                examName,
                totalCount: res.totalCount || totalQuestionCount,
                solved: prog?.solved || Object.keys(res.dbQuestionStatus).length,
                lastQuestionIndex: prog?.lastQuestionIndex || (firstQ ? 1 : 1),
                timestamp: Date.now(),
              })
            );
          } catch {}
        }
      } catch (err) {
        console.error("Failed to load chapter workstation:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    load();
    return () => {
      isCancelled = true;
    };
  }, [chapterId, resolvedUserId, examName, chapterName, subjectName, totalQuestionCount]);

  // Reset pagination when filters/tab change
  useEffect(() => {
    setVisibleLimit(DISPLAY_BATCH);
  }, [
    activeTab,
    hideAttempted,
    selectedYear,
    selectedAttemptStatus,
    difficultyFilter,
    formatFilter,
    sortOrder,
    searchQuery,
  ]);

  const questions = workstationData?.questions || [];
  const total = workstationData?.totalCount || totalQuestionCount || questions.length;

  // Merge Postgres telemetry + localStorage status
  const mergedStatusMap = useMemo(() => {
    const merged: Record<
      string,
      { isCorrect: boolean; selectedOption?: any; timestamp?: number }
    > = {};
    if (workstationData?.dbQuestionStatus) {
      Object.entries(workstationData.dbQuestionStatus).forEach(([qId, val]) => {
        merged[qId] = val;
      });
    }
    Object.entries(localQStatusMap).forEach(([qId, val]) => {
      merged[qId] = val;
    });
    return merged;
  }, [workstationData?.dbQuestionStatus, localQStatusMap]);

  // Merge Postgres Bookmark rows + localStorage fallback
  const bookmarkSet = useMemo(() => {
    return new Set<string>([
      ...(workstationData?.bookmarkedIds || []),
      ...localBookmarkIds,
    ]);
  }, [workstationData?.bookmarkedIds, localBookmarkIds]);

  const solvedCount = Object.keys(mergedStatusMap).length;
  const correctCount = Object.values(mergedStatusMap).filter((s) => s.isCorrect).length;
  const mistakeCount = Math.max(0, solvedCount - correctCount);
  const bookmarkedCount = useMemo(
    () => questions.filter((q) => bookmarkSet.has(q.id)).length,
    [questions, bookmarkSet]
  );
  const unattemptedCount = Math.max(0, total - solvedCount);
  const progressPercent = total > 0 ? Math.min(100, Math.round((solvedCount / total) * 100)) : 0;

  // Next unattempted practice index aligned with `getExamQuestions(..., count: "all")`
  const nextUnattemptedPracticeIdx = useMemo(() => {
    const orderedByExam = [...questions].sort((a, b) => a.practiceIndex - b.practiceIndex);
    const nextItem = orderedByExam.find((q) => !mergedStatusMap[q.id]);
    return nextItem ? nextItem.practiceIndex : 0;
  }, [questions, mergedStatusMap]);

  // Available Years across ALL chapter questions (not capped at 30)
  const availableYears = useMemo(() => {
    const yrs = workstationData?.overview.yearBreakdown.map((y) => String(y.year)) || [];
    if (yrs.length > 0) return yrs;
    const set = new Set<string>();
    questions.forEach((q) => {
      if (q.year) set.add(String(q.year));
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [workstationData?.overview.yearBreakdown, questions]);

  // Format counts present in this chapter
  const activeFormatChips = useMemo(() => {
    const counts = workstationData?.overview.formatCounts;
    if (!counts) return [];
    return FORMAT_LABELS.map((item) => ({
      ...item,
      count: counts[item.id] || 0,
    })).filter((item) => item.count > 0);
  }, [workstationData?.overview.formatCounts]);

  // Filter across ALL chapter questions
  const filteredQuestions = useMemo(() => {
    let list = questions.filter((q) => {
      const stat = mergedStatusMap[q.id];
      const isAttempted = Boolean(stat);
      const isCorrect = stat?.isCorrect === true;
      const isMistake = isAttempted && !isCorrect;

      if (activeTab === "MISTAKES" && !isMistake) return false;
      if (activeTab === "BOOKMARKED" && !bookmarkSet.has(q.id)) return false;

      if (hideAttempted && isAttempted) return false;

      if (selectedAttemptStatus === "UNATTEMPTED" && isAttempted) return false;
      if (selectedAttemptStatus === "CORRECT" && !isCorrect) return false;
      if (selectedAttemptStatus === "MISTAKE" && !isMistake) return false;

      if (scopeFilter === "UNIQUE" && !q.isUnique) return false;
      if (difficultyFilter !== "ALL" && q.difficulty !== difficultyFilter) return false;
      if (formatFilter !== "ALL" && q.formatTag !== formatFilter) return false;
      if (selectedYear !== "ALL" && String(q.year) !== selectedYear) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesText = (q.text || "").toLowerCase().includes(query);
        const matchesShift = (q.shift || "").toLowerCase().includes(query);
        if (!matchesText && !matchesShift) return false;
      }

      return true;
    });

    if (sortOrder === "OLD_TO_NEW") {
      list = [...list].reverse();
    }

    return list;
  }, [
    questions,
    mergedStatusMap,
    bookmarkSet,
    activeTab,
    hideAttempted,
    selectedAttemptStatus,
    difficultyFilter,
    formatFilter,
    selectedYear,
    scopeFilter,
    searchQuery,
    sortOrder,
  ]);

  // Topic/Pattern groupings for `Topic-wise PYQs` tab
  const topicBuckets = useMemo(() => {
    const buckets: {
      id: string;
      title: string;
      subtitle: string;
      filterFormat?: QuestionFormatTag;
      items: WorkstationQuestionItem[];
    }[] = [
      {
        id: "RECENT",
        title: "Latest Exam Shifts (2024 – 2026)",
        subtitle: "Highest exam-pattern relevance for upcoming shifts",
        items: questions.filter((q) => q.year >= 2024),
      },
      {
        id: "STATEMENT",
        title: "Statement & Assertion-Reason",
        subtitle: "Conceptual precision traps & multi-statement checks",
        filterFormat: "STATEMENT",
        items: questions.filter((q) => q.formatTag === "STATEMENT"),
      },
      {
        id: "DIAGRAM",
        title: "Diagram & Visual Analysis",
        subtitle: "Figures, circuits, graphs, and geometric layouts",
        filterFormat: "DIAGRAM",
        items: questions.filter((q) => q.formatTag === "DIAGRAM"),
      },
      {
        id: "NUMERICAL",
        title: "Numerical & Integer Drills",
        subtitle: "Exact calculation problems without options",
        filterFormat: "NUMERICAL",
        items: questions.filter((q) => q.formatTag === "NUMERICAL"),
      },
      {
        id: "MATCH_TABLE",
        title: "Match the List & Table Based",
        subtitle: "Multi-pair factual mapping questions",
        filterFormat: "MATCH_TABLE",
        items: questions.filter((q) => q.formatTag === "MATCH_TABLE"),
      },
      {
        id: "HARD",
        title: "High-Difficulty Challenge Set",
        subtitle: "Rank-decider conceptual problems",
        items: questions.filter((q) => q.difficulty === "HARD"),
      },
      {
        id: "CLASSIC",
        title: "Core Foundational Archive (≤ 2023)",
        subtitle: "Classic concept builders & standard patterns",
        items: questions.filter((q) => q.year > 0 && q.year <= 2023),
      },
    ];

    return buckets.filter((b) => b.items.length > 0);
  }, [questions]);

  // Launch Practice Mode from exact aligned index
  const handleStartPractice = (practiceIdx: number = nextUnattemptedPracticeIdx) => {
    triggerHaptic("medium");
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", "all");
    if (practiceIdx > 0) params.set("startIndex", String(practiceIdx));
    router.push(`/exam?${params.toString()}`);
  };

  // Launch Practice Mode for a specific year
  const handleStartPracticeYear = (year: number) => {
    triggerHaptic("medium");
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("year", String(year));
    params.set("count", "all");
    router.push(`/exam?${params.toString()}`);
  };

  // Chapter Test Custom Builder Modal State
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testCount, setTestCount] = useState<number>(20);
  const [testPool, setTestPool] = useState<"UNATTEMPTED" | "ALL">("UNATTEMPTED");

  const testCountOptions = useMemo(() => {
    const rawOptions = [
      {
        count: 10,
        duration: 15,
        title: "10 Questions",
        subtitle: "15 min • Quick Concept Check",
        tag: "Speed Drill",
      },
      {
        count: 20,
        duration: 30,
        title: "20 Questions",
        subtitle: "30 min • Standard Chapter Mock",
        tag: "Recommended",
        recommended: true,
      },
      {
        count: 30,
        duration: 45,
        title: "30 Questions",
        subtitle: "45 min • Comprehensive Test",
        tag: "Full Mock",
      },
    ];

    if (total <= 10) {
      return [
        {
          count: Math.max(1, total),
          duration: Math.max(5, Math.round(total * 1.5)),
          title: `${total} Questions`,
          subtitle: `${Math.max(5, Math.round(total * 1.5))} min • Full Chapter Sprint`,
          tag: "All Qs",
          recommended: true,
        },
      ];
    }
    if (total <= 20) {
      return [
        {
          count: 10,
          duration: 15,
          title: "10 Questions",
          subtitle: "15 min • Quick Concept Check",
          tag: "Speed Drill",
        },
        {
          count: total,
          duration: Math.max(15, Math.round(total * 1.5)),
          title: `${total} Questions`,
          subtitle: `${Math.round(total * 1.5)} min • Full Chapter Mock`,
          tag: "Recommended",
          recommended: true,
        },
      ];
    }

    return rawOptions.filter((opt) => opt.count <= total);
  }, [total]);

  // Ensure default testCount matches an available option
  useEffect(() => {
    if (testCountOptions.length > 0 && !testCountOptions.some((o) => o.count === testCount)) {
      const rec = testCountOptions.find((o) => (o as any).recommended) || testCountOptions[0];
      if (rec) setTestCount(rec.count);
    }
  }, [testCountOptions, testCount]);

  const selectedDuration = useMemo(() => {
    const match = testCountOptions.find((o) => o.count === testCount);
    return match ? match.duration : Math.max(10, Math.round(testCount * 1.5));
  }, [testCountOptions, testCount]);

  // Open Chapter Test Configuration Sheet
  const handleStartTest = () => {
    triggerHaptic("light");
    setTestModalOpen(true);
  };

  // Launch Configured Chapter Test
  const handleExecuteChapterTest = () => {
    triggerHaptic("medium");
    setTestModalOpen(false);
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", String(testCount));
    params.set("mode", "test");
    if (testPool === "UNATTEMPTED" && nextUnattemptedPracticeIdx > 0) {
      params.set("offset", String(nextUnattemptedPracticeIdx));
    }
    router.push(`/exam?${params.toString()}`);
  };

  const navTabs: {
    id: ChapterTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number | null;
    alert?: boolean;
  }[] = [
    { id: "ALL", label: "All PYQs", shortLabel: "All PYQs", icon: Clock, count: total },
    { id: "TOPIC", label: "Topic-wise PYQs", shortLabel: "Topic-wise", icon: Layers, count: topicBuckets.length || null },
    { id: "OVERVIEW", label: "Overview", shortLabel: "Overview", icon: LayoutDashboard },
    { id: "BOOKMARKED", label: "Bookmarked Qs", shortLabel: "Saved", icon: Bookmark, count: bookmarkedCount > 0 ? bookmarkedCount : null },
    { id: "MISTAKES", label: "My Mistakes", shortLabel: "Mistakes", icon: AlertTriangle, count: mistakeCount > 0 ? mistakeCount : null, alert: mistakeCount > 0 },
    { id: "HISTORY", label: "Test History", shortLabel: "History", icon: Award, count: workstationData?.testHistory.length ? workstationData.testHistory.length : null },
  ];

  const displayedQuestions = filteredQuestions.slice(0, visibleLimit);
  const showQuestionFeed = activeTab === "BOOKMARKED" || activeTab === "MISTAKES";
  const maxYearCount = Math.max(
    1,
    ...(workstationData?.overview.yearBreakdown.map((y) => y.count) || [1])
  );

  return (
    <div className="min-h-screen bg-white dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 font-sans antialiased pb-32 sm:pb-28 lg:pb-24">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 sm:py-5">
        {/* ── MOBILE COMPACT HEADER & MARKS SUB-NAV (< lg) ─────────────── */}
        <div className="lg:hidden space-y-2 mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  onBack();
                }}
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] flex items-center justify-center text-zinc-700 dark:text-zinc-200 active:scale-95 transition-all shrink-0 cursor-pointer"
                aria-label="Back to library"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <h1 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight truncate">
                {chapterName}
              </h1>
            </div>

            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
              {solvedCount}/{total} Qs
            </span>
          </div>

          {/* Underline Sub-Tabs (MARKS Style: All PYQs vs Topic-Wise) */}
          <div className="flex items-center border-b border-zinc-200/80 dark:border-white/[0.08] -mx-3 px-3">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("ALL");
              }}
              className={`flex items-center gap-1.5 py-2.5 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                activeTab === "ALL"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>All PYQs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("TOPIC");
              }}
              className={`flex items-center gap-1.5 py-2.5 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                activeTab === "TOPIC"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                  : "border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Topic-Wise PYQs</span>
              {topicBuckets.length > 0 && (
                <span className="text-[10px] font-mono px-1 rounded-full bg-zinc-100 dark:bg-white/[0.08] text-zinc-500">
                  {topicBuckets.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* ── 2-COLUMN WORKSTATION LAYOUT (DESKTOP lg+) ────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] xl:grid-cols-[290px_1fr] gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN: CHAPTER SUB-NAVIGATOR (Desktop lg+ Only) */}
          <aside className="hidden lg:block space-y-5 sticky top-20 ui-chrome">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to {subjectName || "Chapters"}</span>
            </button>

            <div className="space-y-1.5 pb-2 border-b border-zinc-200/80 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-xs font-mono shrink-0">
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

            <nav className="space-y-1">
              {navTabs.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#161b2e] dark:bg-white/[0.1] text-white font-bold shadow-xs"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-400" : item.alert ? "text-rose-500" : "text-zinc-400"}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.count !== null && item.count !== undefined && (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                            item.alert
                              ? "bg-rose-500/20 text-rose-400 font-bold"
                              : isActive
                              ? "bg-white/20 text-white"
                              : "bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-500"
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                      <ChevronRight className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-zinc-400"}`} />
                    </div>
                  </button>
                );
              })}
            </nav>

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

          {/* ── RIGHT COLUMN: DYNAMIC MARKS WORKSTATION ──────────────────── */}
          <main className="space-y-4 min-w-0">
            {/* MARKS 4-Pill Instant Filtered Practice Launcher Bar (Mobile & Desktop) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("medium");
                  if (solvedCount > 0 && unattemptedCount > 0) {
                    router.push(
                      `/exam?type=chapter&chapterId=${encodeURIComponent(
                        chapterId
                      )}&exam=${encodeURIComponent(
                        examName
                      )}&filter=unattempted&count=all`
                    );
                  } else {
                    handleStartPractice(nextUnattemptedPracticeIdx);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer shadow-2xs transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>
                  {solvedCount > 0 && unattemptedCount > 0
                    ? `Resume Unattempted (${unattemptedCount})`
                    : `Start Practice (${total})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic("medium");
                  router.push(
                    `/exam?type=chapter&chapterId=${encodeURIComponent(
                      chapterId
                    )}&exam=${encodeURIComponent(examName)}&filter=recent&count=all`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500/12 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Latest Shifts</span>
              </button>

              {mistakeCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("medium");
                    router.push(
                      `/exam?mode=reattempt&source=chapter&chapterId=${encodeURIComponent(
                        chapterId
                      )}&exam=${encodeURIComponent(examName)}&filter=incorrect`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Re-Test Mistakes ({mistakeCount})</span>
                </button>
              )}

              {bookmarkedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("medium");
                    router.push(
                      `/exam?mode=revision&chapterId=${encodeURIComponent(
                        chapterId
                      )}&exam=${encodeURIComponent(examName)}`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/12 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Bookmark className="w-3 h-3" />
                  <span>Saved PYQs ({bookmarkedCount})</span>
                </button>
              )}
            </div>

            {/* Desktop Section Header + Collapsible Search Toggle */}
            <div className="hidden lg:flex items-center justify-between gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {activeTab === "ALL"
                  ? "All PYQs"
                  : activeTab === "MISTAKES"
                  ? "My Mistakes"
                  : activeTab === "BOOKMARKED"
                  ? "Bookmarked Questions"
                  : activeTab === "TOPIC"
                  ? "Topic & Pattern Buckets"
                  : activeTab === "OVERVIEW"
                  ? "Chapter Overview"
                  : "Test History"}
              </h1>

              {showQuestionFeed && (
                <div className="flex items-center gap-2">
                  {searchOpen ? (
                    <div className="relative flex items-center animate-in fade-in duration-150">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Search within chapter..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-60 pl-8 pr-8 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSearchOpen(false);
                        }}
                        aria-label="Close search"
                        className="absolute right-2.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      aria-label="Search chapter questions"
                      className="w-9 h-9 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0c0d14] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer shadow-2xs"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* ───────────────────────────────────────────────────────────── */}
            {/* VIEW A: CHAPTER OVERVIEW                                     */}
            {/* ───────────────────────────────────────────────────────────── */}
            {activeTab === "OVERVIEW" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">Total Archive</div>
                    <div className="text-xl font-black font-mono mt-1">{total} Qs</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">2024–2026 Weight</div>
                    <div className="text-xl font-black font-mono text-blue-600 dark:text-blue-400 mt-1">
                      {workstationData?.overview.recentCount ?? 0} Qs
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">Accuracy</div>
                    <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                      {solvedCount > 0 ? `${Math.round((correctCount / solvedCount) * 100)}%` : "—"}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">Saved / Errors</div>
                    <div className="text-xl font-black font-mono mt-1">
                      <span className="text-amber-500">{bookmarkedCount}</span>
                      <span className="text-zinc-400 mx-1">/</span>
                      <span className="text-rose-500">{mistakeCount}</span>
                    </div>
                  </div>
                </div>

                {/* Year-wise Distribution */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Year-Wise PYQ Frequency</h3>
                    <span className="text-[11px] font-mono text-zinc-500">
                      Tap a year bar to filter All PYQs
                    </span>
                  </div>
                  <div className="space-y-2">
                    {(workstationData?.overview.yearBreakdown || []).slice(0, 8).map((row) => (
                      <button
                        key={row.year}
                        type="button"
                        onClick={() => {
                          setSelectedYear(String(row.year));
                          setActiveTab("ALL");
                        }}
                        className="w-full flex items-center gap-3 text-xs group cursor-pointer"
                      >
                        <span className="font-mono font-bold w-11 text-left text-zinc-700 dark:text-zinc-300 group-hover:text-blue-500">
                          {row.year}
                        </span>
                        <div className="flex-1 h-2.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                            style={{ width: `${Math.max(6, Math.round((row.count / maxYearCount) * 100))}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold text-zinc-600 dark:text-zinc-400 w-14 text-right">
                          {row.count} Qs
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Difficulty & Format Splits */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
                    <h3 className="text-sm font-bold">Difficulty Distribution</h3>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {(["EASY", "MEDIUM", "HARD"] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            setDifficultyFilter(lvl);
                            setActiveTab("ALL");
                          }}
                          className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.04] hover:border-blue-500/40 border border-zinc-200/60 dark:border-white/[0.06] cursor-pointer transition-all"
                        >
                          <div className="text-[10px] font-mono font-bold text-zinc-500">{lvl}</div>
                          <div className="text-base font-black font-mono mt-0.5">
                            {workstationData?.overview.difficultyBreakdown[lvl] ?? 0}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-2.5">
                    <h3 className="text-sm font-bold">Quick Start</h3>
                    <button
                      type="button"
                      onClick={() => handleStartPractice(nextUnattemptedPracticeIdx)}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span>Resume Next Unattempted (Q#{nextUnattemptedPracticeIdx + 1})</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleStartTest}
                      className="w-full py-2.5 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 border border-rose-500/25 font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span>Take Timed 30-Min Chapter Test</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ───────────────────────────────────────────────────────────── */}
            {/* VIEW B: TOPIC & PATTERN BUCKETS                              */}
            {/* ───────────────────────────────────────────────────────────── */}
            {activeTab === "TOPIC" && (
              <div className="space-y-3">
                {topicBuckets.map((bucket) => {
                  const bucketSolved = bucket.items.filter((q) => mergedStatusMap[q.id]).length;
                  const pct = Math.round((bucketSolved / bucket.items.length) * 100);
                  const firstTarget = bucket.items[0]?.practiceIndex ?? 0;

                  return (
                    <div
                      key={bucket.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                            {bucket.title}
                          </h3>
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            {bucket.items.length} Qs
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{bucket.subtitle}</p>
                        <div className="flex items-center gap-2 pt-1 max-w-xs">
                          <div className="flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {bucketSolved}/{bucket.items.length}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {bucket.filterFormat && (
                          <button
                            type="button"
                            onClick={() => {
                              setFormatFilter(bucket.filterFormat!);
                              setActiveTab("ALL");
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer"
                          >
                            Browse Feed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleStartPractice(firstTarget)}
                          className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Practice</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ───────────────────────────────────────────────────────────── */}
            {/* VIEW C: CHAPTER TEST HISTORY                                 */}
            {/* ───────────────────────────────────────────────────────────── */}
            {activeTab === "HISTORY" && (
              <div className="space-y-3">
                {!workstationData?.testHistory.length ? (
                  <div className="text-center py-14 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
                    <Award className="w-9 h-9 text-zinc-400 mx-auto" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold">No Chapter Tests Recorded Yet</h3>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                        Take a timed chapter test or solve a mock test including {chapterName} to see your historical accuracy and review reports here.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartTest}
                      className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Take Timed Chapter Test →
                    </button>
                  </div>
                ) : (
                  workstationData.testHistory.map((item) => {
                    const acc =
                      item.chapterAttempted > 0
                        ? Math.round((item.chapterCorrect / item.chapterAttempted) * 100)
                        : 0;
                    return (
                      <Link
                        key={item.id}
                        href={`/results?attemptId=${item.id}`}
                        className="block p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 transition-all shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                              {item.examName}
                            </h3>
                            <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                              {new Date(item.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}{" "}
                              • {item.chapterCorrect}/{item.chapterQuestions} Chapter Correct ({acc}%)
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              {Math.round(item.totalScore)} pts
                            </span>
                            <ChevronRight className="w-4 h-4 text-zinc-400" />
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            )}

            {/* ───────────────────────────────────────────────────────────── */}
            {/* VIEW D: ALL PYQs LAUNCHPAD (MARKS APP CONTROL CENTER)         */}
            {/* ───────────────────────────────────────────────────────────── */}
            {activeTab === "ALL" && (
              <div className="space-y-4">
                {/* 1. Top 2 Action Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleStartPractice(nextUnattemptedPracticeIdx)}
                    className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all cursor-pointer flex items-center justify-between gap-3 text-left shadow-xs group active:scale-[0.99]"
                  >
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1.5">
                        <span>All PYQs</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {solvedCount > 0
                          ? `Resume from Q#${nextUnattemptedPracticeIdx + 1} (${progressPercent}% Solved)`
                          : `${total} Questions • Untimed practice with hints`}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5 fill-current" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleStartTest}
                    className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all cursor-pointer flex items-center justify-between gap-3 text-left shadow-xs group active:scale-[0.99]"
                  >
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors flex items-center gap-1.5">
                        <span>Take Chapter Test</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Customizable ({testCountOptions.map((o) => o.count).join(", ")} Qs) • Timed simulation with negative marking
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0 font-bold font-mono text-sm">
                      A+
                    </div>
                  </button>
                </div>

                {/* 2. Chapter Mastery & Progress Bar */}
                <div className="p-4 sm:p-5 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 font-bold">
                        Chapter Progress
                      </h3>
                      <div className="text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                        {solvedCount} of {total} Questions Solved
                      </div>
                    </div>
                    <span className="text-sm font-mono font-bold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      {progressPercent}% Complete
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 transition-all duration-500 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center font-mono">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-zinc-200/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Accuracy</div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {solvedCount > 0 ? `${Math.round((correctCount / solvedCount) * 100)}%` : "—"}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-zinc-200/60 dark:border-white/[0.06]">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Remaining</div>
                      <div className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                        {unattemptedCount} Qs
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("MISTAKES")}
                      className={`p-2.5 rounded-xl bg-white dark:bg-white/[0.03] border transition-all cursor-pointer ${
                        mistakeCount > 0
                          ? "border-rose-500/40 hover:bg-rose-500/5 text-rose-600 dark:text-rose-400"
                          : "border-zinc-200/60 dark:border-white/[0.06] text-zinc-500"
                      }`}
                    >
                      <div className="text-[10px] uppercase font-bold">Mistakes</div>
                      <div className="text-sm font-bold mt-0.5">{mistakeCount}</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("BOOKMARKED")}
                      className={`p-2.5 rounded-xl bg-white dark:bg-white/[0.03] border transition-all cursor-pointer ${
                        bookmarkedCount > 0
                          ? "border-amber-500/40 hover:bg-amber-500/5 text-amber-600 dark:text-amber-400"
                          : "border-zinc-200/60 dark:border-white/[0.06] text-zinc-500"
                      }`}
                    >
                      <div className="text-[10px] uppercase font-bold">Saved Qs</div>
                      <div className="text-sm font-bold mt-0.5">{bookmarkedCount}</div>
                    </button>
                  </div>
                </div>

                {/* 3. Year-Wise PYQ Papers (The MARKS App Layout) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-blue-500" />
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                        Year-Wise Official Shifts
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {(workstationData?.overview.yearBreakdown || []).length} Years Available
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(workstationData?.overview.yearBreakdown || []).map((row) => {
                      const yrQuestions = questions.filter((q) => q.year === row.year);
                      const yrSolved = yrQuestions.filter((q) => mergedStatusMap[q.id]).length;
                      const yrPct = yrQuestions.length > 0 ? Math.round((yrSolved / yrQuestions.length) * 100) : 0;
                      return (
                        <div
                          key={row.year}
                          className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] transition-all flex items-center justify-between gap-3 shadow-2xs group"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-sm text-zinc-900 dark:text-white">
                                {row.year} Shifts
                              </span>
                              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold">
                                {row.count} Qs
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <div className="flex-1 max-w-[130px] h-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all"
                                  style={{ width: `${yrPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono text-zinc-500">
                                {yrSolved}/{row.count}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleStartPracticeYear(row.year)}
                            className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-transform active:scale-95 cursor-pointer shadow-xs"
                          >
                            <span>Practice</span>
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Question Formats & Patterns */}
                {activeFormatChips.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-500" />
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                          Question Patterns
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("TOPIC")}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        View All Buckets →
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {activeFormatChips.map((chip) => {
                        const ChipIcon = chip.icon;
                        const target = questions.find((q) => q.formatTag === chip.id)?.practiceIndex ?? 0;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleStartPractice(target)}
                            className="p-3 rounded-xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] hover:border-blue-500/40 text-left transition-all cursor-pointer group shadow-2xs"
                          >
                            <div className="flex items-center justify-between">
                              <ChipIcon className="w-4 h-4 text-zinc-500 group-hover:text-blue-500 transition-colors" />
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 font-bold">
                                {chip.count}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-zinc-900 dark:text-white mt-2 truncate">
                              {chip.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ───────────────────────────────────────────────────────────── */}
            {/* VIEW E: TARGETED QUESTION FEED (BOOKMARKED / MISTAKES ONLY)   */}
            {/* ───────────────────────────────────────────────────────────── */}
            {showQuestionFeed && (
              <>

                {activeTab === "MISTAKES" && mistakeCount > 0 && (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                        {mistakeCount} Incorrect Attempt{mistakeCount > 1 ? "s" : ""} in {chapterName}
                      </h3>
                      <p className="text-xs text-rose-700/75 dark:text-rose-300/80">
                        Launch an isolated mistake drill covering only your errors.
                      </p>
                    </div>
                    <Link
                      href={`/exam?mode=reattempt&exam=${encodeURIComponent(examName)}&chapter=${encodeURIComponent(chapterName)}`}
                      className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Re-Attempt Errors →</span>
                    </Link>
                  </div>
                )}

                {activeTab === "BOOKMARKED" && bookmarkedCount > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                        {bookmarkedCount} Saved Question{bookmarkedCount > 1 ? "s" : ""} in Notebook
                      </h3>
                      <p className="text-xs text-amber-700/80 dark:text-amber-300/80">
                        Manage tags and flashcard decks in Revision Vault.
                      </p>
                    </div>
                    <Link
                      href="/vault"
                      className="px-4 py-2 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Open Vault →</span>
                    </Link>
                  </div>
                )}

                {/* Filter Row 1 (MARKS Strip) */}
                <div className="p-2.5 sm:p-3 rounded-2xl bg-zinc-50 dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Hide Attempted Switch */}
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer select-none px-1.5">
                        <span>Hide Attempted</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={hideAttempted}
                          onClick={() => setHideAttempted(!hideAttempted)}
                          className={`w-8 h-4.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                            hideAttempted ? "bg-blue-600" : "bg-zinc-300 dark:bg-white/20"
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                              hideAttempted ? "translate-x-3.5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </label>

                      {availableYears.length > 0 && (
                        <select
                          value={selectedYear}
                          onChange={(e) => setSelectedYear(e.target.value)}
                          className="px-2.5 py-1 rounded-xl text-xs font-medium bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 outline-none cursor-pointer"
                        >
                          <option value="ALL">Years: All</option>
                          {availableYears.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      )}

                      <select
                        value={difficultyFilter}
                        onChange={(e) => setDifficultyFilter(e.target.value as DifficultyFilter)}
                        className="px-2.5 py-1 rounded-xl text-xs font-medium bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 outline-none cursor-pointer"
                      >
                        <option value="ALL">Difficulty: All</option>
                        <option value="EASY">Easy</option>
                        <option value="MEDIUM">Moderate</option>
                        <option value="HARD">Tough</option>
                      </select>

                      <select
                        value={scopeFilter}
                        onChange={(e) => setScopeFilter(e.target.value as "ALL" | "UNIQUE")}
                        className="px-2.5 py-1 rounded-xl text-xs font-bold bg-white dark:bg-[#12131A] border border-blue-500/30 text-blue-600 dark:text-blue-400 outline-none cursor-pointer"
                      >
                        <option value="ALL">All Questions ({workstationData?.totalCount || total})</option>
                        <option value="UNIQUE">Unique Only ({workstationData?.overview.uniqueCount || 178})</option>
                      </select>
                    </div>

                    {/* Mobile compact search toggle */}
                    <button
                      type="button"
                      onClick={() => setSearchOpen((v) => !v)}
                      aria-label="Toggle chapter search"
                      className="lg:hidden p-1.5 rounded-xl bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-500 shrink-0 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Mobile collapsible search field */}
                  {searchOpen && (
                    <div className="lg:hidden relative">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search within chapter..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-8 py-1.5 text-xs rounded-xl bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-white outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Row 2: Question-Format Filter Chips (MARKS Experiment/Diagram/Match Style) */}
                  {activeFormatChips.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-zinc-200/60 dark:border-white/[0.06] ui-chrome">
                      <button
                        type="button"
                        onClick={() => setFormatFilter("ALL")}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                          formatFilter === "ALL"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white dark:bg-[#12131A] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08]"
                        }`}
                      >
                        All Formats
                      </button>
                      {activeFormatChips.map((chip) => {
                        const ChipIcon = chip.icon;
                        const active = formatFilter === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setFormatFilter(active ? "ALL" : chip.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                              active
                                ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                                : "bg-white dark:bg-[#12131A] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.08] hover:border-blue-500/40"
                            }`}
                          >
                            <ChipIcon className="w-3 h-3" />
                            <span>{chip.label}</span>
                            <span
                              className={`text-[10px] font-mono px-1 rounded ${
                                active ? "bg-white/20 text-white" : "bg-zinc-100 dark:bg-white/[0.08] text-zinc-500"
                              }`}
                            >
                              {chip.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Count & Sort Row */}
                <div className="flex items-center justify-between text-xs text-zinc-500 font-medium px-1">
                  <span>
                    Showing {displayedQuestions.length} of {filteredQuestions.length} matching Qs
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder(sortOrder === "NEW_TO_OLD" ? "OLD_TO_NEW" : "NEW_TO_OLD")
                    }
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                  >
                    <span>
                      ↓↑ {sortOrder === "NEW_TO_OLD" ? "Year-wise (New to Old)" : "Year-wise (Old to New)"}
                    </span>
                  </button>
                </div>

                {/* Clean High-Density Question List (MARKS Style — Hairline dividers, flush numbers) */}
                <div className="border-y sm:border sm:rounded-2xl border-zinc-100 dark:border-white/[0.06] bg-white dark:bg-[#0c0d14] divide-y divide-zinc-100 dark:divide-white/[0.04] overflow-hidden -mx-3 sm:mx-0 shadow-2xs">
                  {loading ? (
                    <div className="p-6 space-y-5 animate-pulse">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="space-y-2">
                          <div className="h-3.5 bg-zinc-200 dark:bg-white/[0.06] rounded w-1/4" />
                          <div className="h-4 bg-zinc-200 dark:bg-white/[0.06] rounded w-full" />
                          <div className="h-3 bg-zinc-200 dark:bg-white/[0.05] rounded w-1/3" />
                        </div>
                      ))}
                    </div>
                  ) : displayedQuestions.length === 0 ? (
                    <div className="text-center py-14 px-4 space-y-2">
                      <BookOpen className="w-8 h-8 text-zinc-400 mx-auto" />
                      <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                        {activeTab === "BOOKMARKED"
                          ? "No Saved Questions in This Chapter"
                          : activeTab === "MISTAKES"
                          ? "Zero Recorded Mistakes Here!"
                          : "No Questions Match Current Filters"}
                      </h3>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                        Bookmark questions during practice or complete drills to review your saved questions and mistakes here.
                      </p>
                    </div>
                  ) : (
                    displayedQuestions.map((q) => {
                      const stat = mergedStatusMap[q.id];
                      const isAttempted = Boolean(stat);
                      const isCorrect = stat?.isCorrect === true;
                      const isMistake = isAttempted && !isCorrect;
                      const qNumber = q.practiceIndex + 1;

                      return (
                        <div
                          key={q.id}
                          onClick={() => handleStartPractice(q.practiceIndex)}
                          className="py-3 sm:py-3.5 px-3 sm:px-4 flex items-start gap-2.5 sm:gap-3.5 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors cursor-pointer group active:bg-zinc-100/70 dark:active:bg-white/[0.04]"
                        >
                          {/* Two-digit number flush left (MARKS Style) */}
                          <div className="w-6 sm:w-7 shrink-0 text-left pt-0.5 select-none">
                            <span
                              className={`font-mono text-xs sm:text-sm font-semibold ${
                                isCorrect
                                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                  : isMistake
                                  ? "text-rose-600 dark:text-rose-400 font-bold"
                                  : "text-zinc-400 dark:text-zinc-500"
                              }`}
                              title={
                                isCorrect
                                  ? "Solved Correctly"
                                  : isMistake
                                  ? "Mistake"
                                  : "Unattempted"
                              }
                            >
                              {String(qNumber).padStart(2, "0")}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="text-[13.5px] sm:text-[14.5px] font-normal text-zinc-900 dark:text-zinc-100 leading-relaxed group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              <MathText
                                content={(q.text || "")
                                  .replace(/(\w+)\s*\n+\s*(?:OR|or)\s*\n+\s*(\w+)/gi, "$1 or $2")
                                  .replace(/\n{3,}/g, "\n\n")}
                                imageUrls={q.imageUrls}
                              />
                            </div>

                            {q.imageUrls && q.imageUrls.length > 0 && (
                              <div className="my-2 max-w-md">
                                <img
                                  src={q.imageUrls[0]}
                                  alt={`Question ${qNumber} Diagram`}
                                  loading="lazy"
                                  className="w-full h-auto rounded-xl border border-zinc-200 dark:border-white/[0.08]"
                                />
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400 dark:text-zinc-500 pt-0.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] truncate text-zinc-500 dark:text-zinc-400">
                                  {formatExamShiftMetadata(examName, q.year, q.shift)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    triggerHaptic("light");
                                    setSelectedSolutionQuestion(q);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 px-2 py-0.5 rounded-md transition-all cursor-pointer"
                                  title="View Topper 30-Sec Speed Solution & Derivation"
                                >
                                  <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                                  <span>Sol</span>
                                </button>
                              </div>

                              <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center">
                                <BookmarkButton
                                  questionId={q.id}
                                  variant="icon-only"
                                  initialIsBookmarked={bookmarkSet.has(q.id)}
                                  onBookmarkChange={(isBm) => {
                                    setWorkstationData((prev) => {
                                      if (!prev) return prev;
                                      const nextIds = isBm
                                        ? Array.from(new Set([...prev.bookmarkedIds, q.id]))
                                        : prev.bookmarkedIds.filter((id) => id !== q.id);
                                      return { ...prev, bookmarkedIds: nextIds };
                                    });
                                    setLocalBookmarkIds((prev) =>
                                      isBm
                                        ? Array.from(new Set([...prev, q.id]))
                                        : prev.filter((id) => id !== q.id)
                                    );
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination Reveal for Large Chapters */}
                {!loading && visibleLimit < filteredQuestions.length && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + DISPLAY_BATCH)}
                      className="px-6 py-2.5 rounded-full bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.1] text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05] shadow-xs transition-all cursor-pointer active:scale-95"
                    >
                      Show More ({displayedQuestions.length} of {filteredQuestions.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>

        {/* ── NATIVE MOBILE CHAPTER BOTTOM NAVIGATION (MARKS APP PARITY) ───── */}
        <nav
          aria-label="Chapter Bottom Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0b0d17]/95 backdrop-blur-2xl border-t border-black/[0.08] dark:border-white/[0.08] shadow-[0_-8px_30px_rgba(0,0,0,0.06)] dark:shadow-[0_-10px_32px_rgba(0,0,0,0.5)] pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 px-1.5 ui-chrome"
        >
          <div className="grid grid-cols-4 items-center max-w-lg mx-auto">
            {/* 1. Test History */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("HISTORY");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`relative flex flex-col items-center justify-center py-1 min-h-[46px] w-full active:scale-95 transition-all ${
                activeTab === "HISTORY" ? "text-blue-600 dark:text-blue-400 font-bold" : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              <span className="relative">
                <Award className="w-[19px] h-[19px]" />
                <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full bg-rose-500 text-white font-mono text-[8px] font-extrabold uppercase leading-none">
                  NEW
                </span>
              </span>
              <span className="text-[10px] mt-1 font-medium tracking-tight">Test History</span>
            </button>

            {/* 2. Analysis */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("OVERVIEW");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`relative flex flex-col items-center justify-center py-1 min-h-[46px] w-full active:scale-95 transition-all ${
                activeTab === "OVERVIEW" ? "text-blue-600 dark:text-blue-400 font-bold" : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              <BarChart2 className="w-[19px] h-[19px]" />
              <span className="text-[10px] mt-1 font-medium tracking-tight">Analysis</span>
            </button>

            {/* 3. Bookmarks */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("BOOKMARKED");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`relative flex flex-col items-center justify-center py-1 min-h-[46px] w-full active:scale-95 transition-all ${
                activeTab === "BOOKMARKED" ? "text-blue-600 dark:text-blue-400 font-bold" : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              <span className="relative">
                <Bookmark className="w-[19px] h-[19px]" />
                {bookmarkedCount > 0 && (
                  <span className="absolute -top-1 -right-2.5 px-1 rounded-full bg-blue-500 text-white font-mono text-[9px] font-bold leading-tight">
                    {bookmarkedCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] mt-1 font-medium tracking-tight">Bookmarks</span>
            </button>

            {/* 4. My Mistakes */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTab("MISTAKES");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`relative flex flex-col items-center justify-center py-1 min-h-[46px] w-full active:scale-95 transition-all ${
                activeTab === "MISTAKES" ? "text-blue-600 dark:text-blue-400 font-bold" : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              <span className="relative">
                <AlertTriangle className="w-[19px] h-[19px]" />
                {mistakeCount > 0 && (
                  <span className="absolute -top-1 -right-2.5 px-1 rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold leading-tight">
                    {mistakeCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] mt-1 font-medium tracking-tight">My Mistakes</span>
            </button>
          </div>
        </nav>

        {/* ── SPEED SOLUTION & DERIVATION DRAWER MODAL (GEMINI AI POWERED) ── */}
        {selectedSolutionQuestion && (
          <SolutionDrawerModal
            isOpen={Boolean(selectedSolutionQuestion)}
            onClose={() => setSelectedSolutionQuestion(null)}
            question={selectedSolutionQuestion}
            examName={examName}
            onStartPractice={() => {
              const idx = selectedSolutionQuestion.practiceIndex ?? 0;
              setSelectedSolutionQuestion(null);
              handleStartPractice(idx);
            }}
          />
        )}

        {/* ── CHAPTER TEST CUSTOM BUILDER MODAL (APPLE HIG) ──────────────── */}
        <AppleModal
          isOpen={testModalOpen}
          onClose={() => setTestModalOpen(false)}
          title="Configure Chapter Test"
          subtitle={`${chapterName} • Timed Exam Simulation`}
          maxWidth="md"
        >
          <div className="space-y-4">
            {/* Question Count Selection */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                Number of Questions
              </label>
              <div className="grid grid-cols-3 gap-2">
                {testCountOptions.map((opt) => {
                  const isSelected = testCount === opt.count;
                  return (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setTestCount(opt.count);
                      }}
                      className={`p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                        isSelected
                          ? "border-blue-600 bg-blue-500/10 dark:bg-blue-500/15 ring-2 ring-blue-500/30"
                          : "border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] bg-zinc-50/50 dark:bg-white/[0.02]"
                      }`}
                    >
                      {opt.tag && (
                        <span
                          className={`block text-[8px] sm:text-[9px] font-mono uppercase font-bold px-1.5 py-0.2 rounded-md mx-auto mb-1 w-fit ${
                            isSelected
                              ? "bg-blue-600 text-white"
                              : "bg-zinc-200/80 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          {opt.tag}
                        </span>
                      )}
                      <div className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                        {opt.count} Qs
                      </div>
                      <div className="text-[11px] sm:text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {opt.duration} mins
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Pool Selection */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                Question Pool
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setTestPool("UNATTEMPTED");
                  }}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    testPool === "UNATTEMPTED"
                      ? "border-blue-600 bg-blue-500/10 dark:bg-blue-500/15 ring-2 ring-blue-500/30"
                      : "border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] bg-zinc-50/50 dark:bg-white/[0.02]"
                  }`}
                >
                  <div className="text-xs font-bold text-zinc-900 dark:text-white flex items-center justify-between">
                    <span>Unattempted Only</span>
                    {testPool === "UNATTEMPTED" && <Check className="w-3.5 h-3.5 text-blue-500" />}
                  </div>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {unattemptedCount} fresh Qs available
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setTestPool("ALL");
                  }}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    testPool === "ALL"
                      ? "border-blue-600 bg-blue-500/10 dark:bg-blue-500/15 ring-2 ring-blue-500/30"
                      : "border-zinc-200 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] bg-zinc-50/50 dark:bg-white/[0.02]"
                  }`}
                >
                  <div className="text-xs font-bold text-zinc-900 dark:text-white flex items-center justify-between">
                    <span>All Chapter PYQs</span>
                    {testPool === "ALL" && <Check className="w-3.5 h-3.5 text-blue-500" />}
                  </div>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Full archive ({total} Qs)
                  </p>
                </button>
              </div>
            </div>

            {/* Simulation Rules & Marking */}
            <div className="p-3 rounded-2xl bg-zinc-100/70 dark:bg-white/[0.04] border border-zinc-200/60 dark:border-white/[0.06] space-y-1 text-xs text-zinc-600 dark:text-zinc-400 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span>Duration & Marking:</span>
                <span className="font-bold text-zinc-900 dark:text-white">{selectedDuration} Mins • +2.0 / -0.5</span>
              </div>
              <div className="flex items-center justify-between text-zinc-500">
                <span>Solutions:</span>
                <span>Revealed upon submission</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleExecuteChapterTest}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 active:scale-95 transition-all cursor-pointer"
              >
                <span>Start Chapter Test ({testCount} Qs • {selectedDuration}m)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </AppleModal>
      </div>
    </div>
  );
}
