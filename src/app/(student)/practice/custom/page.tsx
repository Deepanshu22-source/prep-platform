"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import {
  getCustomTestTaxonomyAction,
  SubjectWithChapters,
  CustomTestTaxonomyResponse
} from "@/actions/customTest";
import {
  Sliders,
  Sparkles,
  Zap,
  Clock,
  Layers,
  Check,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Filter,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp,
  Search,
  X
} from "lucide-react";

export default function CustomPracticeBuilderPage() {
  const { user, loading: userLoading, targetExam } = useUser();
  const router = useRouter();

  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomy, setTaxonomy] = useState<CustomTestTaxonomyResponse | null>(null);

  // Configuration state
  const [mode, setMode] = useState<"drill" | "exam">("drill");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");
  const [questionCount, setQuestionCount] = useState<number>(25);
  const [shuffle, setShuffle] = useState<boolean>(true);

  // Active Subject Dock & Filter state
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [chapterSearchQuery, setChapterSearchQuery] = useState<string>("");

  // Universal Smart Year Range state
  const [yearPreset, setYearPreset] = useState<"ALL" | "LAST_3" | "LAST_5" | "CUSTOM">("ALL");
  const [isCustomYearOpen, setIsCustomYearOpen] = useState<boolean>(false);

  // Fetch taxonomy options when targetExam changes (Single Source of Truth)
  useEffect(() => {
    if (!targetExam) return;
    async function loadTaxonomy() {
      setTaxonomyLoading(true);
      try {
        const res = await getCustomTestTaxonomyAction(targetExam);
        if (res.success) {
          setTaxonomy(res);
          // Auto-select the first subject of the target exam
          if (res.subjects.length > 0) {
            setActiveSubjectId(res.subjects[0].id);
          } else {
            setActiveSubjectId(null);
          }
          // Reset selections when exam changes
          setSelectedChapterIds([]);
          setChapterSearchQuery("");
          setSelectedYears([]);
          setYearPreset("ALL");
          setIsCustomYearOpen(false);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setTaxonomyLoading(false);
      }
    }
    loadTaxonomy();
  }, [targetExam]);

  // Active subject object
  const activeSubject = useMemo(() => {
    if (!taxonomy || taxonomy.subjects.length === 0) return null;
    return taxonomy.subjects.find(s => s.id === activeSubjectId) || taxonomy.subjects[0];
  }, [taxonomy, activeSubjectId]);

  // Filtered chapters inside the active subject
  const filteredChapters = useMemo(() => {
    if (!activeSubject) return [];
    if (!chapterSearchQuery.trim()) return activeSubject.chapters;
    const q = chapterSearchQuery.toLowerCase().trim();
    return activeSubject.chapters.filter(c => c.name.toLowerCase().includes(q));
  }, [activeSubject, chapterSearchQuery]);

  // Selection statistics for the currently active subject
  const activeSubjectStats = useMemo(() => {
    if (!activeSubject) return { total: 0, selected: 0, allSelected: false, someSelected: false };
    const ids = activeSubject.chapters.map(c => c.id);
    const selected = ids.filter(id => selectedChapterIds.includes(id)).length;
    const allSelected = ids.length > 0 && selected === ids.length;
    const someSelected = selected > 0 && !allSelected;
    return { total: ids.length, selected, allSelected, someSelected };
  }, [activeSubject, selectedChapterIds]);

  const handleToggleChapter = (chapterId: string) => {
    setSelectedChapterIds(prev =>
      prev.includes(chapterId) ? prev.filter(id => id !== chapterId) : [...prev, chapterId]
    );
  };

  const handleToggleActiveSubjectAll = () => {
    if (!activeSubject) return;
    const ids = activeSubject.chapters.map(c => c.id);
    if (activeSubjectStats.allSelected) {
      setSelectedChapterIds(prev => prev.filter(id => !ids.includes(id)));
    } else {
      setSelectedChapterIds(prev => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleSelectAllExams = () => {
    if (!taxonomy) return;
    const allIds = taxonomy.subjects.flatMap(s => s.chapters.map(c => c.id));
    setSelectedChapterIds(allIds);
  };

  const handleClearAll = () => {
    setSelectedChapterIds([]);
  };

  const handleToggleYear = (year: number) => {
    setSelectedYears(prev =>
      prev.includes(year) ? prev.filter(y => y !== year) : [...prev, year]
    );
  };

  const handleLaunchTest = () => {
    const params = new URLSearchParams();
    params.set("mode", "custom");
    params.set("submode", mode);
    params.set("exam", targetExam || "Exam Prep");

    if (selectedChapterIds.length > 0) {
      params.set("chapters", selectedChapterIds.join(","));
    }
    if (selectedYears.length > 0) {
      params.set("years", selectedYears.join(","));
    }
    if (selectedDifficulty !== "ALL") {
      params.set("difficulty", selectedDifficulty);
    }
    params.set("count", String(questionCount));

    router.push(`/exam?${params.toString()}`);
  };

  // Compute total questions in selected chapters
  const availableQuestionsSelected = useMemo(() => {
    if (!taxonomy) return 0;
    if (selectedChapterIds.length === 0) return taxonomy.totalQuestions;

    let count = 0;
    taxonomy.subjects.forEach(s => {
      s.chapters.forEach(c => {
        if (selectedChapterIds.includes(c.id)) {
          count += c.questionCount;
        }
      });
    });
    return count;
  }, [taxonomy, selectedChapterIds]);

  if (userLoading || taxonomyLoading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3 font-sans">
        <div className="w-6 h-6 border-2 border-zinc-700 border-t-white rounded-full animate-spin"></div>
        <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
          Loading PYQ Custom Builder Engine...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full pb-36 max-w-6xl mx-auto px-4 pt-6 font-sans">
      
      {/* 1. HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.08] mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-2 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Super-App PYQ Engine • Precision Exam Builder
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Custom Test Builder
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1">
            Build tailor-made practice sessions across 40+ exams, filtered by chapters, PYQ years, and difficulty.
          </p>
        </div>

        {/* Active Target Goal Badge (Unified Single Source of Truth) */}
        <div className="flex items-center gap-2.5 glass-panel px-4 py-2 rounded-xl">
          <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 uppercase font-semibold">
            Active Goal:
          </span>
          <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50"></span>
            {targetExam || "Exam Prep"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: CHAPTER SELECTOR (2 COLUMNS SPAN) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* STEP 1: DUAL MODE SELECTION */}
          <div>
            <label className="text-xs font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block mb-3 font-semibold">
              Step 1: Choose Practice Experience
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Drill Mode Card */}
              <button
                type="button"
                onClick={() => setMode("drill")}
                className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group cursor-pointer ${
                  mode === "drill"
                    ? "bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-500/80 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-500/10"
                    : "glass-panel hover:border-black/20 dark:hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
                      <Zap className="w-4 h-4" />
                    </div>
                    <span>Practice Drill Mode</span>
                  </span>
                  {mode === "drill" && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shadow-sm shadow-emerald-400"></span>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1">
                  Instant answer reveal & step-by-step solutions after each question. Zero clock pressure.
                </p>
              </button>

              {/* CBT Timed Exam Card */}
              <button
                type="button"
                onClick={() => setMode("exam")}
                className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group cursor-pointer ${
                  mode === "exam"
                    ? "bg-blue-500/10 dark:bg-blue-950/40 border-blue-500/80 ring-2 ring-blue-500/30 shadow-lg shadow-blue-500/10"
                    : "glass-panel hover:border-black/20 dark:hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 dark:text-blue-400">
                      <Clock className="w-4 h-4" />
                    </div>
                    <span>Timed CBT Exam Mode</span>
                  </span>
                  {mode === "exam" && (
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 dark:bg-blue-400 shadow-sm shadow-blue-400"></span>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1">
                  Full countdown timer, question palette, negative marking, and post-exam pacing matrix.
                </p>
              </button>
            </div>
          </div>

          {/* STEP 2: SELECT SUBJECTS & CHAPTERS (APPLE SEGMENTED DOCK) */}
          <div className="space-y-3.5">
            {/* Header with Step label and Global Actions */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <label className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                  Step 2: Select Subjects & Chapters
                </label>
                {selectedChapterIds.length > 0 && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                    {selectedChapterIds.length} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllExams}
                  className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Apple Segmented Subject Dock & Chapter List */}
            {taxonomy && taxonomy.subjects.length > 0 ? (
              <div className="space-y-3">
                {/* Horizontal Segmented Subject Pills */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {taxonomy.subjects.map(subject => {
                    const isSelected = activeSubject?.id === subject.id;
                    const chapterIds = subject.chapters.map(c => c.id);
                    const selectedInSubject = chapterIds.filter(id => selectedChapterIds.includes(id)).length;
                    const allInSubject = chapterIds.length > 0 && selectedInSubject === chapterIds.length;

                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => {
                          setActiveSubjectId(subject.id);
                          setChapterSearchQuery("");
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-2 border cursor-pointer ${
                          isSelected
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-zinc-900 dark:border-white shadow-sm"
                            : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white border-black/[0.06] dark:border-white/[0.08]"
                        }`}
                      >
                        <span>{subject.name}</span>
                        {selectedInSubject > 0 ? (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md font-bold ${
                              isSelected
                                ? "bg-emerald-500 text-white"
                                : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                            }`}
                          >
                            {allInSubject ? "ALL" : `${selectedInSubject}/${chapterIds.length}`}
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                              isSelected ? "bg-white/20 dark:bg-black/20 text-inherit" : "text-zinc-400 dark:text-zinc-500"
                            }`}
                          >
                            {chapterIds.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Subject Panel */}
                {activeSubject && (
                  <div className="rounded-2xl glass-panel border border-black/[0.08] dark:border-white/[0.08] p-4 space-y-3.5">
                    {/* Active Subject Header & Batch Action */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                          {activeSubject.name}
                        </h3>
                        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                          ({activeSubject.chapters.length} Chapters · {activeSubject.totalQuestionCount.toLocaleString()} Qs)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleActiveSubjectAll}
                        className={`text-[11px] font-mono px-3 py-1.5 rounded-lg border transition-all cursor-pointer font-medium ${
                          activeSubjectStats.allSelected
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        {activeSubjectStats.allSelected
                          ? "Deselect Subject"
                          : activeSubjectStats.someSelected
                          ? `Select Remaining (${activeSubjectStats.total - activeSubjectStats.selected})`
                          : `Select All ${activeSubject.name}`}
                      </button>
                    </div>

                    {/* Real-time Chapter Search Filter */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                      <input
                        type="text"
                        value={chapterSearchQuery}
                        onChange={e => setChapterSearchQuery(e.target.value)}
                        placeholder={`Filter ${activeSubject.name} chapters (e.g., Optics, Calculus)...`}
                        className="w-full pl-8 pr-8 py-2 rounded-xl text-xs bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.08] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none focus:border-emerald-500 dark:focus:border-emerald-400 transition-colors"
                      />
                      {chapterSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setChapterSearchQuery("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Bounded Scrollable Chapter Grid */}
                    <div className="max-h-[380px] overflow-y-auto pr-1.5 space-y-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-zinc-300 dark:[&::-webkit-scrollbar-thumb]:bg-zinc-700 [&::-webkit-scrollbar-thumb]:rounded-full">
                      {filteredChapters.length === 0 ? (
                        <div className="py-12 text-center text-xs text-zinc-400">
                          {chapterSearchQuery ? (
                            <>No chapters match &quot;{chapterSearchQuery}&quot;</>
                          ) : (
                            <>No chapters available in this subject.</>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {filteredChapters.map(chapter => {
                            const isChecked = selectedChapterIds.includes(chapter.id);
                            return (
                              <div
                                key={chapter.id}
                                onClick={() => handleToggleChapter(chapter.id)}
                                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                                  isChecked
                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-white font-medium shadow-xs"
                                    : "bg-white dark:bg-[#0e0f15] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:border-black/20 dark:hover:border-white/20 hover:text-zinc-900 dark:hover:text-zinc-200"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                                  ) : (
                                    <Square className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                                  )}
                                  <span className="text-xs truncate">{chapter.name}</span>
                                </div>
                                <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                                  {chapter.questionCount} Qs
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl border border-black/[0.08] dark:border-white/[0.08] glass-panel">
                <BookOpen className="w-8 h-8 text-zinc-400 mx-auto mb-2 opacity-60" />
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                  No active questions found for {targetExam}
                </h3>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                  Questions for this exam are currently being prepared. Switch your target exam in the top navbar to JEE Main, NEET UG, SSC CGL, RRB NTPC, or CBSE Boards.
                </p>
              </div>
            )}
          </div>

        </div>

        {/* RIGHT COLUMN: PRECISION FILTERS & LAUNCH PAD (STICKY SIDEBAR) */}
        <div className="space-y-6 lg:sticky lg:top-24 self-start">
          
          {/* STEP 3: QUESTION FILTERS */}
          <div className="p-6 rounded-2xl glass-panel border border-black/[0.08] dark:border-white/[0.08] space-y-5">
            <span className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block font-semibold">
              Step 3: Precision Filters
            </span>

            {/* Question Count Selector */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-zinc-700 dark:text-zinc-300 font-medium">Test Size</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{questionCount} Questions</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[10, 25, 50, 100].map(cnt => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                      questionCount === cnt
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-black font-bold shadow-sm"
                        : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.08] dark:hover:bg-white/[0.08] hover:text-zinc-900 dark:hover:text-white border border-black/[0.08] dark:border-white/[0.08]"
                    }`}
                  >
                    {cnt} Qs
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty Selector */}
            <div>
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium block mb-2">Difficulty Tier</span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "ALL", label: "All Tiers", count: taxonomy?.difficultyCounts.ALL || 0 },
                  { id: "EASY", label: "Easy", count: taxonomy?.difficultyCounts.EASY || 0 },
                  { id: "MEDIUM", label: "Medium", count: taxonomy?.difficultyCounts.MEDIUM || 0 },
                  { id: "HARD", label: "Hard", count: taxonomy?.difficultyCounts.HARD || 0 }
                ].map(diff => (
                  <button
                    key={diff.id}
                    type="button"
                    onClick={() => setSelectedDifficulty(diff.id as any)}
                    className={`px-3 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                      selectedDifficulty === diff.id
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-white font-bold"
                        : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="text-xs">{diff.label}</div>
                    <div className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">{diff.count} Qs</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Universal Smart Year Range Filter */}
            {taxonomy?.availableYears && taxonomy.availableYears.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">PYQ Era / Years</span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {selectedYears.length === 0
                      ? `All (${taxonomy.availableYears[taxonomy.availableYears.length - 1]}–${taxonomy.availableYears[0]})`
                      : `${selectedYears.length} yr${selectedYears.length > 1 ? "s" : ""} selected`}
                  </span>
                </div>

                {taxonomy.availableYears.length > 3 ? (
                  <div className="space-y-2">
                    {/* Smart Preset Pills (Adaptive to dataset) */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {/* Preset 1: All Years */}
                      <button
                        type="button"
                        onClick={() => {
                          setYearPreset("ALL");
                          setSelectedYears([]);
                          setIsCustomYearOpen(false);
                        }}
                        className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold transition-all border cursor-pointer ${
                          yearPreset === "ALL" && selectedYears.length === 0
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-zinc-900 dark:border-white shadow-xs font-bold"
                            : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        All Years
                      </button>

                      {/* Preset 2: Last 3 Years (Fresh Pattern) */}
                      <button
                        type="button"
                        onClick={() => {
                          const top3 = taxonomy.availableYears.slice(0, 3);
                          setYearPreset("LAST_3");
                          setSelectedYears(top3);
                          setIsCustomYearOpen(false);
                        }}
                        className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold transition-all border cursor-pointer ${
                          yearPreset === "LAST_3"
                            ? "bg-emerald-500 text-white border-emerald-500 shadow-xs font-bold"
                            : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        Last 3 Yrs
                      </button>

                      {/* Preset 3: Last 5 Years (Standard Revision) */}
                      {taxonomy.availableYears.length > 5 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const top5 = taxonomy.availableYears.slice(0, 5);
                            setYearPreset("LAST_5");
                            setSelectedYears(top5);
                            setIsCustomYearOpen(false);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold transition-all border cursor-pointer ${
                            yearPreset === "LAST_5"
                              ? "bg-emerald-500 text-white border-emerald-500 shadow-xs font-bold"
                              : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                          }`}
                        >
                          Last 5 Yrs
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsCustomYearOpen(!isCustomYearOpen)}
                          className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold transition-all border cursor-pointer ${
                            yearPreset === "CUSTOM" || isCustomYearOpen
                              ? "bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40 font-bold"
                              : "bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.06] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                          }`}
                        >
                          Custom ▾
                        </button>
                      )}
                    </div>

                    {/* Progressive Disclosure Link for specific year pick */}
                    {taxonomy.availableYears.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setIsCustomYearOpen(!isCustomYearOpen)}
                        className="w-full flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 py-0.5 px-1 transition-colors cursor-pointer"
                      >
                        <span>Specific years picker</span>
                        <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                          {yearPreset === "CUSTOM" && selectedYears.length > 0
                            ? `${selectedYears.length} picked`
                            : isCustomYearOpen
                            ? "Hide"
                            : "Customize"}
                          <ChevronDown
                            className={`w-3 h-3 transition-transform duration-150 ${
                              isCustomYearOpen ? "rotate-180" : ""
                            }`}
                          />
                        </span>
                      </button>
                    )}

                    {/* Bounded Expandable Custom Year Tray */}
                    {isCustomYearOpen && (
                      <div className="p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] max-h-36 overflow-y-auto pr-1 space-y-1.5 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-zinc-300 dark:[&::-webkit-scrollbar-thumb]:bg-zinc-700">
                        <div className="flex flex-wrap gap-1">
                          {taxonomy.availableYears.map(yr => {
                            const isSelected = selectedYears.includes(yr);
                            return (
                              <button
                                key={yr}
                                type="button"
                                onClick={() => {
                                  setYearPreset("CUSTOM");
                                  handleToggleYear(yr);
                                }}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-all border cursor-pointer ${
                                  isSelected
                                    ? "bg-emerald-500 text-white border-emerald-500 font-bold shadow-xs"
                                    : "bg-white dark:bg-[#0e0f15] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                }`}
                              >
                                {yr}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* If <= 3 years, render clean chips directly */
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setYearPreset("ALL");
                        setSelectedYears([]);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all border cursor-pointer ${
                        selectedYears.length === 0
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-zinc-900 dark:border-white font-bold"
                          : "bg-black/[0.03] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      All
                    </button>
                    {taxonomy.availableYears.map(yr => {
                      const isSelected = selectedYears.includes(yr);
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            setYearPreset("CUSTOM");
                            handleToggleYear(yr);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all border cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500 text-white border-emerald-500 font-bold"
                              : "bg-black/[0.03] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          {yr}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* LAUNCH SUMMARY CARD */}
          <div className="p-6 rounded-2xl glass-panel border border-emerald-500/30 space-y-4 shadow-xl">
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block font-semibold">
              Live PYQ Payload Summary
            </span>

            <div className="space-y-2 text-xs font-mono text-zinc-700 dark:text-zinc-300">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Target Exam:</span>
                <span className="text-zinc-900 dark:text-white font-bold truncate max-w-[140px]">{targetExam}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Selected Scope:</span>
                <span className="text-zinc-900 dark:text-white font-bold">
                  {selectedChapterIds.length === 0 ? "All Chapters" : `${selectedChapterIds.length} Chapters`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">PYQ Era:</span>
                <span className="text-zinc-900 dark:text-white font-bold">
                  {selectedYears.length === 0
                    ? "All Archives"
                    : yearPreset === "LAST_3"
                    ? "Last 3 Years"
                    : yearPreset === "LAST_5"
                    ? "Last 5 Years"
                    : `${selectedYears.length} Specific Yrs`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Mode:</span>
                <span className="text-zinc-900 dark:text-white font-bold capitalize">
                  {mode === "drill" ? "🏋️ Drill (Instant)" : "⏱️ Timed CBT"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Test Length:</span>
                <span className="text-zinc-900 dark:text-white font-bold">{questionCount} Questions</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunchTest}
              className="w-full py-3.5 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-950/40 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Generate & Launch Test</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}
