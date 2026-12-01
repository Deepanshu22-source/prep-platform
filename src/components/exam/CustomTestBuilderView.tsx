"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  Clock,
  ArrowRight,
  BookOpen,
  CheckSquare,
  Square,
  ChevronDown,
  Search,
  X,
} from "lucide-react";

export interface CustomBuilderChapterItem {
  id: string;
  name: string;
  subject?: string;
  questionCount?: number;
}

interface CustomTestBuilderViewProps {
  targetExam: string;
  chapters: CustomBuilderChapterItem[];
  availableYears: number[];
}

export default function CustomTestBuilderView({
  targetExam,
  chapters,
  availableYears,
}: CustomTestBuilderViewProps) {
  const router = useRouter();

  const [mode, setMode] = useState<"drill" | "exam">("drill");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    "ALL" | "EASY" | "MEDIUM" | "HARD"
  >("ALL");
  const [questionCount, setQuestionCount] = useState<number>(25);
  const [activeSubjectName, setActiveSubjectName] = useState<string | null>(null);
  const [chapterSearchQuery, setChapterSearchQuery] = useState<string>("");
  const [yearPreset, setYearPreset] = useState<"ALL" | "LAST_3" | "LAST_5" | "CUSTOM">("ALL");
  const [isCustomYearOpen, setIsCustomYearOpen] = useState<boolean>(false);

  // Derive subjects & chapter counts in 0ms from /library's cached chapterExams
  const subjects = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        chapters: { id: string; name: string; questionCount: number }[];
        totalQuestionCount: number;
      }
    >();

    chapters.forEach((ch) => {
      if (!ch.id || ch.id === "full-exam" || ch.id.startsWith("section-") || ch.id.startsWith("subject-")) {
        return;
      }
      const subj = ch.subject || "General";
      const qCount = Number(ch.questionCount || 0);
      if (!map.has(subj)) {
        map.set(subj, { name: subj, chapters: [], totalQuestionCount: 0 });
      }
      const entry = map.get(subj)!;
      entry.chapters.push({ id: ch.id, name: ch.name, questionCount: qCount });
      entry.totalQuestionCount += qCount;
    });

    return Array.from(map.values());
  }, [chapters]);

  const sortedYears = useMemo(
    () => Array.from(new Set(availableYears.filter((y) => y > 1990))).sort((a, b) => b - a),
    [availableYears]
  );

  // Reset selections when exam changes
  useEffect(() => {
    setSelectedChapterIds([]);
    setChapterSearchQuery("");
    setSelectedYears([]);
    setYearPreset("ALL");
    setIsCustomYearOpen(false);
    setActiveSubjectName(subjects[0]?.name || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetExam]);

  useEffect(() => {
    if (!activeSubjectName && subjects.length > 0) {
      setActiveSubjectName(subjects[0].name);
    } else if (
      activeSubjectName &&
      subjects.length > 0 &&
      !subjects.some((s) => s.name === activeSubjectName)
    ) {
      setActiveSubjectName(subjects[0].name);
    }
  }, [subjects, activeSubjectName]);

  const activeSubject = useMemo(() => {
    if (subjects.length === 0) return null;
    return subjects.find((s) => s.name === activeSubjectName) || subjects[0];
  }, [subjects, activeSubjectName]);

  const filteredChapters = useMemo(() => {
    if (!activeSubject) return [];
    if (!chapterSearchQuery.trim()) return activeSubject.chapters;
    const q = chapterSearchQuery.toLowerCase().trim();
    return activeSubject.chapters.filter((c) => c.name.toLowerCase().includes(q));
  }, [activeSubject, chapterSearchQuery]);

  const activeSubjectStats = useMemo(() => {
    if (!activeSubject) {
      return { total: 0, selected: 0, allSelected: false, someSelected: false };
    }
    const ids = activeSubject.chapters.map((c) => c.id);
    const selected = ids.filter((id) => selectedChapterIds.includes(id)).length;
    const allSelected = ids.length > 0 && selected === ids.length;
    const someSelected = selected > 0 && !allSelected;
    return { total: ids.length, selected, allSelected, someSelected };
  }, [activeSubject, selectedChapterIds]);

  const handleToggleChapter = (chapterId: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(chapterId) ? prev.filter((id) => id !== chapterId) : [...prev, chapterId]
    );
  };

  const handleToggleActiveSubjectAll = () => {
    if (!activeSubject) return;
    const ids = activeSubject.chapters.map((c) => c.id);
    if (activeSubjectStats.allSelected) {
      setSelectedChapterIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedChapterIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleSelectAllExams = () => {
    const allIds = subjects.flatMap((s) => s.chapters.map((c) => c.id));
    setSelectedChapterIds(allIds);
  };

  const handleToggleYear = (year: number) => {
    setSelectedYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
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

  const totalBankQuestions = useMemo(
    () => subjects.reduce((acc, s) => acc + s.totalQuestionCount, 0),
    [subjects]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
      {/* LEFT COLUMN: MODE + SUBJECT/CHAPTER MULTI-SELECT */}
      <div className="lg:col-span-2 min-w-0 space-y-6">
        {/* Step 1: Dual Mode Selection */}
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block mb-2.5 font-semibold">
            1. Choose Practice Experience
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("drill")}
              className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                mode === "drill"
                  ? "bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-500/80 ring-2 ring-emerald-500/25"
                  : "bg-white dark:bg-[#0c0d14] border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                    <Zap className="w-4 h-4" />
                  </span>
                  <span>Practice Drill Mode</span>
                </span>
                {mode === "drill" && (
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                )}
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Instant answer check &amp; 30-sec shortcut after every question. Untimed.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode("exam")}
              className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                mode === "exam"
                  ? "bg-blue-500/10 dark:bg-blue-950/40 border-blue-500/80 ring-2 ring-blue-500/25"
                  : "bg-white dark:bg-[#0c0d14] border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500">
                    <Clock className="w-4 h-4" />
                  </span>
                  <span>Timed CBT Exam Mode</span>
                </span>
                {mode === "exam" && (
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                )}
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Official countdown timer, question palette, negative marking &amp; pacing report.
              </p>
            </button>
          </div>
        </div>

        {/* Step 2: Select Subjects & Chapters */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                2. Mix Subjects &amp; Chapters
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
                className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Select All
              </button>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <button
                type="button"
                onClick={() => setSelectedChapterIds([])}
                className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {subjects.length > 0 ? (
            <div className="space-y-3">
              {/* Subject Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {subjects.map((subject) => {
                  const isSelected = activeSubject?.name === subject.name;
                  const chapterIds = subject.chapters.map((c) => c.id);
                  const selectedInSubject = chapterIds.filter((id) =>
                    selectedChapterIds.includes(id)
                  ).length;
                  const allInSubject =
                    chapterIds.length > 0 && selectedInSubject === chapterIds.length;

                  return (
                    <button
                      key={subject.name}
                      type="button"
                      onClick={() => {
                        setActiveSubjectName(subject.name);
                        setChapterSearchQuery("");
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-2 border cursor-pointer ${
                        isSelected
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-zinc-900 dark:border-white shadow-xs"
                          : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                      }`}
                    >
                      <span>{subject.name}</span>
                      {selectedInSubject > 0 ? (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md font-bold ${
                            isSelected
                              ? "bg-emerald-500 text-white"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {allInSubject ? "ALL" : `${selectedInSubject}/${chapterIds.length}`}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono opacity-60">
                          {chapterIds.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Chapter Multi-Select Box */}
              {activeSubject && (
                <div className="rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                        {activeSubject.name}
                      </h3>
                      <span className="text-[11px] font-mono text-zinc-500">
                        ({activeSubject.chapters.length} Ch •{" "}
                        {activeSubject.totalQuestionCount.toLocaleString()} Qs)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleActiveSubjectAll}
                      className={`text-[11px] font-mono px-3 py-1 rounded-lg border transition-all cursor-pointer font-medium ${
                        activeSubjectStats.allSelected
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                          : "bg-zinc-50 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08]"
                      }`}
                    >
                      {activeSubjectStats.allSelected
                        ? "Deselect Subject"
                        : activeSubjectStats.someSelected
                        ? `Select Remaining (${activeSubjectStats.total - activeSubjectStats.selected})`
                        : `Select All ${activeSubject.name}`}
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                    <input
                      type="text"
                      value={chapterSearchQuery}
                      onChange={(e) => setChapterSearchQuery(e.target.value)}
                      placeholder={`Filter ${activeSubject.name} chapters...`}
                      className="w-full pl-8 pr-8 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none focus:border-emerald-500"
                    />
                    {chapterSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setChapterSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-[360px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {filteredChapters.map((chapter) => {
                      const isChecked = selectedChapterIds.includes(chapter.id);
                      return (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => handleToggleChapter(chapter.id)}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            isChecked
                              ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-900 dark:text-white font-medium"
                              : "bg-zinc-50/70 dark:bg-[#12131A] border-zinc-200/70 dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-zinc-400 shrink-0" />
                            )}
                            <span className="text-xs truncate">{chapter.name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                            {chapter.questionCount} Qs
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0d14]">
              <BookOpen className="w-7 h-7 text-zinc-400 mx-auto mb-2" />
              <p className="text-xs text-zinc-500">
                Loading chapters for {targetExam}...
              </p>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: PRECISION FILTERS & LAUNCH PAD */}
      <div className="min-w-0 space-y-5 lg:sticky lg:top-24">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-4">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block font-semibold">
            3. Precision Filters
          </span>

          {/* Question Count */}
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">Test Size</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                {questionCount} Questions
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 25, 50, 100].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer border ${
                    questionCount === cnt
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent font-bold"
                      : "bg-zinc-50 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  {cnt} Qs
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 font-medium block mb-2">
              Difficulty Tier
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "ALL", label: "All Tiers" },
                { id: "EASY", label: "Easy" },
                { id: "MEDIUM", label: "Medium" },
                { id: "HARD", label: "Hard" },
              ].map((diff) => (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff.id as any)}
                  className={`px-3 py-2 rounded-xl text-left text-xs border transition-all cursor-pointer ${
                    selectedDifficulty === diff.id
                      ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-900 dark:text-white font-bold"
                      : "bg-zinc-50 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {diff.label}
                </button>
              ))}
            </div>
          </div>

          {/* Year Range */}
          {sortedYears.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-zinc-700 dark:text-zinc-300 font-medium">PYQ Era</span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {selectedYears.length === 0
                    ? `All (${sortedYears[sortedYears.length - 1]}–${sortedYears[0]})`
                    : `${selectedYears.length} yr${selectedYears.length > 1 ? "s" : ""}`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setYearPreset("ALL");
                    setSelectedYears([]);
                    setIsCustomYearOpen(false);
                  }}
                  className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                    yearPreset === "ALL" && selectedYears.length === 0
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent font-bold"
                      : "bg-zinc-50 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  All Yrs
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setYearPreset("LAST_3");
                    setSelectedYears(sortedYears.slice(0, 3));
                    setIsCustomYearOpen(false);
                  }}
                  className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                    yearPreset === "LAST_3"
                      ? "bg-emerald-500 text-white border-emerald-500 font-bold"
                      : "bg-zinc-50 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  Last 3 Yrs
                </button>

                <button
                  type="button"
                  onClick={() => setIsCustomYearOpen((v) => !v)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer inline-flex items-center justify-center gap-1 ${
                    yearPreset === "CUSTOM" || isCustomYearOpen
                      ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35 font-bold"
                      : "bg-zinc-50 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  <span>Pick</span>
                  <ChevronDown className={`w-3 h-3 ${isCustomYearOpen ? "rotate-180" : ""}`} />
                </button>
              </div>

              {isCustomYearOpen && (
                <div className="mt-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-200/80 dark:border-white/[0.06] flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                  {sortedYears.map((yr) => {
                    const isSelected = selectedYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setYearPreset("CUSTOM");
                          handleToggleYear(yr);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono border cursor-pointer ${
                          isSelected
                            ? "bg-emerald-500 text-white border-emerald-500 font-bold"
                            : "bg-white dark:bg-[#12131A] border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400"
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

        {/* Summary & Launch Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0c0d14] border border-emerald-500/30 space-y-4 shadow-sm">
          <div className="space-y-1.5 text-xs font-mono text-zinc-700 dark:text-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-500">Scope:</span>
              <span className="font-bold text-zinc-900 dark:text-white">
                {selectedChapterIds.length === 0
                  ? `All Chapters (${totalBankQuestions.toLocaleString()} Qs)`
                  : `${selectedChapterIds.length} Chapters`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Mode:</span>
              <span className="font-bold text-zinc-900 dark:text-white">
                {mode === "drill" ? "Untimed Drill" : "Timed CBT"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Questions:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {questionCount} PYQs
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchTest}
            className="w-full py-3 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Generate &amp; Start Test</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
