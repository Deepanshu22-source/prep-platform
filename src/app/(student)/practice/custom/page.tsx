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
  ChevronUp
} from "lucide-react";

export default function CustomPracticeBuilderPage() {
  const { user, loading: userLoading, targetExam } = useUser();
  const router = useRouter();

  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomy, setTaxonomy] = useState<CustomTestTaxonomyResponse | null>(null);

  // Configuration state
  const [selectedExamName, setSelectedExamName] = useState<string>(targetExam || "SSC CGL (Tier 1)");
  const [mode, setMode] = useState<"drill" | "exam">("drill");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");
  const [questionCount, setQuestionCount] = useState<number>(25);
  const [shuffle, setShuffle] = useState<boolean>(true);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});

  // Fetch taxonomy options when exam changes
  useEffect(() => {
    async function loadTaxonomy() {
      setTaxonomyLoading(true);
      try {
        const res = await getCustomTestTaxonomyAction(selectedExamName);
        if (res.success) {
          setTaxonomy(res);
          // By default expand the first subject
          if (res.subjects.length > 0) {
            setExpandedSubjects({ [res.subjects[0].id]: true });
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setTaxonomyLoading(false);
      }
    }
    loadTaxonomy();
  }, [selectedExamName]);

  const toggleSubjectExpand = (subjId: string) => {
    setExpandedSubjects(prev => ({ ...prev, [subjId]: !prev[subjId] }));
  };

  const handleToggleChapter = (chapterId: string) => {
    setSelectedChapterIds(prev =>
      prev.includes(chapterId) ? prev.filter(id => id !== chapterId) : [...prev, chapterId]
    );
  };

  const handleSelectAllInSubject = (subject: SubjectWithChapters) => {
    const chapterIds = subject.chapters.map(c => c.id);
    const allSelected = chapterIds.every(id => selectedChapterIds.includes(id));

    if (allSelected) {
      setSelectedChapterIds(prev => prev.filter(id => !chapterIds.includes(id)));
    } else {
      setSelectedChapterIds(prev => Array.from(new Set([...prev, ...chapterIds])));
    }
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
    params.set("exam", selectedExamName);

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

        {/* Exam Selector */}
        {taxonomy?.availableExams && (
          <div className="flex items-center gap-2 glass-panel px-3.5 py-2 rounded-xl">
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 uppercase font-semibold">Exam:</span>
            <select
              value={selectedExamName}
              onChange={e => {
                setSelectedExamName(e.target.value);
                setSelectedChapterIds([]);
              }}
              className="bg-transparent text-xs text-zinc-900 dark:text-white font-bold outline-none cursor-pointer max-w-[220px] truncate"
            >
              {taxonomy.availableExams.map(ex => (
                <option key={ex.id} value={ex.name} className="bg-white dark:bg-[#08090d] text-zinc-900 dark:text-white">
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        )}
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

          {/* STEP 2: CHAPTER SELECTION ACCORDIONS */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                Step 2: Select Subjects & Chapters
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!taxonomy) return;
                    const allIds = taxonomy.subjects.flatMap(s => s.chapters.map(c => c.id));
                    setSelectedChapterIds(allIds);
                  }}
                  className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                >
                  Select All
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={() => setSelectedChapterIds([])}
                  className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                >
                  Clear Selection
                </button>
              </div>
            </div>

            {/* Accordion list */}
            <div className="space-y-3">
              {taxonomy?.subjects.map(subject => {
                const isExpanded = expandedSubjects[subject.id];
                const chapterIds = subject.chapters.map(c => c.id);
                const selectedInSubject = chapterIds.filter(id => selectedChapterIds.includes(id));
                const allSelected = chapterIds.length > 0 && selectedInSubject.length === chapterIds.length;
                const someSelected = selectedInSubject.length > 0 && !allSelected;

                return (
                  <div
                    key={subject.id}
                    className="rounded-2xl glass-panel border border-black/[0.08] dark:border-white/[0.08] overflow-hidden"
                  >
                    {/* Subject Header */}
                    <div className="flex items-center justify-between p-4 bg-black/[0.02] dark:bg-white/[0.02] cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors">
                      <div
                        className="flex items-center gap-3 flex-1"
                        onClick={() => toggleSubjectExpand(subject.id)}
                      >
                        <span className="text-xs font-bold text-zinc-900 dark:text-white tracking-tight">
                          {subject.name}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                          ({subject.totalQuestionCount} Qs)
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Select All in this Subject Button */}
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleSelectAllInSubject(subject);
                          }}
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                            allSelected
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                              : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
                          }`}
                        >
                          {allSelected ? "All Selected" : someSelected ? `${selectedInSubject.length} Selected` : "Select Subject"}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSubjectExpand(subject.id)}
                          className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white p-1 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Chapters Grid */}
                    {isExpanded && (
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-black/[0.06] dark:border-white/[0.06] bg-black/[0.02] dark:bg-black/20">
                        {subject.chapters.map(chapter => {
                          const isChecked = selectedChapterIds.includes(chapter.id);
                          return (
                            <div
                              key={chapter.id}
                              onClick={() => handleToggleChapter(chapter.id)}
                              className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                                isChecked
                                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-white font-medium"
                                  : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-zinc-900 dark:hover:text-zinc-200"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-zinc-400 dark:text-zinc-600 flex-shrink-0" />
                                )}
                                <span className="text-xs truncate">{chapter.name}</span>
                              </div>
                              <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pl-2">
                                {chapter.questionCount}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: PRECISION FILTERS & LAUNCH PAD */}
        <div className="space-y-6">
          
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

            {/* Year Filters */}
            {taxonomy?.availableYears && taxonomy.availableYears.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">PYQ Years</span>
                  {selectedYears.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedYears([])}
                      className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                    >
                      Reset (All)
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {taxonomy.availableYears.map(yr => {
                    const isSelected = selectedYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => handleToggleYear(yr)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all border cursor-pointer ${
                          isSelected
                            ? "bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40 font-bold"
                            : "bg-black/[0.03] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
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

          {/* LAUNCH SUMMARY CARD */}
          <div className="p-6 rounded-2xl glass-panel border border-emerald-500/30 space-y-4 shadow-xl">
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block font-semibold">
              Live PYQ Payload Summary
            </span>

            <div className="space-y-2 text-xs font-mono text-zinc-700 dark:text-zinc-300">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Target Exam:</span>
                <span className="text-zinc-900 dark:text-white font-bold truncate max-w-[140px]">{selectedExamName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Selected Scope:</span>
                <span className="text-zinc-900 dark:text-white font-bold">
                  {selectedChapterIds.length === 0 ? "All Chapters" : `${selectedChapterIds.length} Chapters`}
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
