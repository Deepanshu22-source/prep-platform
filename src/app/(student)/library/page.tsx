"use client";
import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getLibraryData } from "@/actions/library";
import { isBoardExam } from "@/lib/boardExam";
import { 
  ChevronRight, 
  CheckCircle2, 
  BookOpen, 
  Sparkles, 
  FileDown 
} from "lucide-react";
import DownloadPaperModal from "@/components/exam/DownloadPaperModal";
import ChapterSprintModal from "@/components/exam/ChapterSprintModal";
import { EXAM_CATEGORIES } from "@/components/SearchableDropdown";

function getPhaseSiblings(currentExam: string) {
  if (!currentExam) return [];
  for (const exams of Object.values(EXAM_CATEGORIES)) {
    if (exams.includes(currentExam)) {
      const baseName = currentExam
        .replace(/\s*\((Tier|CBT|Paper)\s*([12]|I{1,3})\)/i, "")
        .replace(/\s*\((Prelims|Mains)\)/i, "")
        .trim();

      const siblings = exams.filter(e => {
        const eBase = e
          .replace(/\s*\((Tier|CBT|Paper)\s*([12]|I{1,3})\)/i, "")
          .replace(/\s*\((Prelims|Mains)\)/i, "")
          .trim();
        return eBase === baseName;
      });

      if (siblings.length > 1) {
        return siblings.map(e => {
          let label = e.replace(baseName, "").replace(/[()]/g, "").trim();
          return { name: e, label, active: e === currentExam };
        });
      }
    }
  }
  return [];
}

// In-memory RAM cache for 0.00ms instantaneous phase switching in the browser
const clientTaxonomyCache = new Map<string, any[]>();

export default function LibraryPage() {
  const { targetExam, setTargetExam } = useUser();
  const phaseSiblings = useMemo(() => getPhaseSiblings(targetExam), [targetExam]);
  const [activeMode, setActiveMode] = useState<"FULL" | "SECTIONAL" | "CHAPTER">("CHAPTER");
  const [selectedYearFilter, setSelectedYearFilter] = useState<number | "ALL">("ALL");
  const [selectedFullSubjectFilter, setSelectedFullSubjectFilter] = useState<string | "ALL">("ALL");
  
  const [dbChapters, setDbChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);

  // Sync targetExam from URL query parameter (e.g. /library?exam=CBSE_Class_12th_Board_(Science))
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const examParam = params.get("exam");
      if (examParam) {
        const clean = decodeURIComponent(examParam).replace(/_/g, " ").trim();
        if (clean && clean !== targetExam) {
          setTargetExam(clean);
        }
      }
    }
  }, [targetExam, setTargetExam]);

  // State for paper download modal
  const [downloadModalData, setDownloadModalData] = useState<{
    isOpen: boolean;
    testTitle: string;
    examName: string;
    year?: number | string;
    shift?: string;
    testUrl: string;
    questionCount?: number;
  } | null>(null);

  // State for Apple Chapter Sprint Launcher modal
  const [sprintModalData, setSprintModalData] = useState<{
    isOpen: boolean;
    chapterId: string;
    chapterName: string;
    subjectName: string;
    examName: string;
    totalQuestionCount?: number;
  } | null>(null);

  // Main data fetching & instant RAM hydration
  useEffect(() => {
    if (!targetExam) return;

    // 1. Instant 0ms RAM / Session Cache Lookup
    const ram = clientTaxonomyCache.get(targetExam);
    if (ram && ram.length > 0) {
      setDbChapters(ram);
      setLoading(false);
    } else if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`prepplatform_lib_v4_${targetExam}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            clientTaxonomyCache.set(targetExam, parsed);
            setDbChapters(parsed);
            setLoading(false);
          }
        }
      } catch {}
    }

    // 2. Fresh background fetch to keep data live
    let isCancelled = false;
    async function fetchData() {
      try {
        const res = await getLibraryData(targetExam);
        if (!isCancelled && res.chapters) {
          clientTaxonomyCache.set(targetExam, res.chapters);
          setDbChapters(res.chapters);
          setLoading(false);
          if (typeof window !== "undefined") {
            try {
              sessionStorage.setItem(`prepplatform_lib_v4_${targetExam}`, JSON.stringify(res.chapters));
            } catch {}
          }
        }
      } catch (err) {
        console.error("Library fetch error:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }
    fetchData();

    return () => {
      isCancelled = true;
    };
  }, [targetExam]);

  // Proactive background pre-fetching of sibling phases (CBT 1 <-> CBT 2, Tier 1 <-> Tier 2)
  // Ensures any switch happens in true 0.00ms from RAM without a loading state!
  useEffect(() => {
    if (phaseSiblings.length <= 1) return;

    for (const sibling of phaseSiblings) {
      if (sibling.name === targetExam || clientTaxonomyCache.has(sibling.name)) continue;

      // Check sessionStorage first
      let inSession = false;
      if (typeof window !== "undefined") {
        try {
          const raw = sessionStorage.getItem(`prepplatform_lib_v4_${sibling.name}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              clientTaxonomyCache.set(sibling.name, parsed);
              inSession = true;
            }
          }
        } catch {}
      }

      // If not in session cache, silently pre-fetch from server in background
      if (!inSession) {
        getLibraryData(sibling.name).then((res) => {
          if (res?.chapters) {
            clientTaxonomyCache.set(sibling.name, res.chapters);
            if (typeof window !== "undefined") {
              try {
                sessionStorage.setItem(`prepplatform_lib_v4_${sibling.name}`, JSON.stringify(res.chapters));
              } catch {}
            }
          }
        }).catch(() => {});
      }
    }
  }, [phaseSiblings, targetExam]);

  // Instant 0ms Phase Switcher handler
  function handlePhaseSwitch(p: { name: string; label: string; active: boolean }) {
    if (p.active || p.name === targetExam) return;

    // Reset filters so the new phase displays all its available papers cleanly
    setSelectedYearFilter("ALL");
    setSelectedFullSubjectFilter("ALL");

    // A. Check in-memory RAM cache (0.00ms instantaneous swap)
    const ram = clientTaxonomyCache.get(p.name);
    if (ram && ram.length > 0) {
      setDbChapters(ram);
      setLoading(false);
      setTargetExam(p.name);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("exam", p.name);
        window.history.replaceState({}, "", url.toString());
      }
      return;
    }

    // B. Check sessionStorage (0.2ms swap)
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`prepplatform_lib_v4_${p.name}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            clientTaxonomyCache.set(p.name, parsed);
            setDbChapters(parsed);
            setLoading(false);
            setTargetExam(p.name);
            const url = new URL(window.location.href);
            url.searchParams.set("exam", p.name);
            window.history.replaceState({}, "", url.toString());
            return;
          }
        }
      } catch {}
    }

    // C. Fallback: only if never cached
    setLoading(true);
    setTargetExam(p.name);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("exam", p.name);
      window.history.replaceState({}, "", url.toString());
    }
  }

  // Split datasets
  const fullExams = dbChapters.filter(c => c.id === "full-exam");
  const sectionalExams = dbChapters.filter(c => c.id.startsWith("section-") || c.id.startsWith("subject-"));
  const chapterExams = dbChapters.filter(c => c.id !== "full-exam" && !c.id.startsWith("section-") && !c.id.startsWith("subject-"));

  // Available Subjects for Full Official Shift Papers
  const availableFullSubjects = useMemo(() => {
    if (!fullExams[0]?.tests) return [];
    const subs = Array.from(
      new Set(
        fullExams[0].tests
          .map((t: any) => t.subjectName)
          .filter((s: any) => Boolean(s) && s !== "Full Mock")
      )
    ) as string[];
    return subs;
  }, [fullExams]);

  // Available Years for Full Official Shift Papers (reacts to selected subject filter)
  const availableFullYears = useMemo(() => {
    if (!fullExams[0]?.tests) return [];
    let tests = fullExams[0].tests;
    if (selectedFullSubjectFilter !== "ALL") {
      tests = tests.filter((t: any) => t.subjectName === selectedFullSubjectFilter);
    }
    const yrs = Array.from(new Set(tests.map((t: any) => t.year).filter(Boolean))) as number[];
    return yrs.sort((a: number, b: number) => b - a);
  }, [fullExams, selectedFullSubjectFilter]);

  // Filter fullExams tests by both selected subject and year
  const processedFullExams = useMemo(() => {
    if (!fullExams[0]) return [];
    let allTests = fullExams[0].tests || [];

    if (selectedFullSubjectFilter !== "ALL") {
      allTests = allTests.filter((t: any) => t.subjectName === selectedFullSubjectFilter);
    }

    if (selectedYearFilter !== "ALL") {
      allTests = allTests.filter((t: any) => t.year === selectedYearFilter);
    }

    return [{
      ...fullExams[0],
      tests: allTests
    }];
  }, [fullExams, selectedFullSubjectFilter, selectedYearFilter]);

  let currentList = chapterExams;
  if (activeMode === "FULL") currentList = processedFullExams;
  else if (activeMode === "SECTIONAL") currentList = sectionalExams;

  // Calculate total questions in current active mode
  const totalQuestionsInMode = useMemo(() => {
    if (activeMode === "FULL") {
      const tests = processedFullExams[0]?.tests || [];
      return tests.reduce((acc: number, t: any) => acc + (t.questionCount || 0), 0);
    }
    let total = 0;
    for (const item of currentList) {
      const match = item.tests?.[0]?.name?.match(/\((\d+)\s*Qs\)/);
      if (match) {
        total += parseInt(match[1], 10);
      }
    }
    return total;
  }, [activeMode, processedFullExams, currentList]);

  // Group by Subject
  const groupedData = currentList.reduce((acc: Record<string, any[]>, item: any) => {
    const key = item.subject || "General";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const subjectNames = Object.keys(groupedData);

  useEffect(() => {
    if (subjectNames.length > 0 && (!expandedSubject || !subjectNames.includes(expandedSubject))) {
      setExpandedSubject(subjectNames[0]);
    }
  }, [activeMode, dbChapters]);

  const isCurrentExamBoard = isBoardExam(targetExam);

  return (
    <div className="min-h-full pb-32 px-4 sm:px-6 pt-5 max-w-5xl mx-auto font-sans antialiased">
      
      {/* ── 1. MINIMAL HEADER ────────────────────────────────────────── */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Practice Library
            </h1>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-black/[0.06] dark:border-white/[0.08]">
              {targetExam || "Exam Prep"}
            </span>

            {/* Instant Phase Switcher for multi-tier / multi-stage exams (Tier 1 <-> Tier 2, CBT 1 <-> CBT 2, etc.) */}
            {phaseSiblings.length > 1 && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] gap-0.5 ml-1">
                {phaseSiblings.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => handlePhaseSwitch(p)}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                      p.active
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-1">
            Official question archives, chapter drills, and full-length test simulations.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <Link
            href="/practice/custom"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-3 py-1.5 rounded-lg transition-colors shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span>Custom Builder</span>
          </Link>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] px-3 py-1.5 rounded-lg transition-colors"
          >
            <span>Change Exam</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
          </Link>
        </div>
      </div>

      {/* ── 2. MODE SELECTOR (Segmented Controls) ─────────────────────── */}
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.06]">
          {[
            { id: "CHAPTER", label: "Chapter Practice", count: chapterExams.length },
            { id: "SECTIONAL", label: "Sectional", count: sectionalExams.length },
            { id: "FULL", label: "Full Papers", count: fullExams[0]?.tests?.length || fullExams.length }
          ].map(mode => {
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => setActiveMode(mode.id as any)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  isActive 
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm border border-black/[0.04] dark:border-white/[0.08]" 
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                <span>{mode.label}</span>
                <span suppressHydrationWarning className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                  isActive ? "bg-black/[0.06] dark:bg-white/10 text-zinc-700 dark:text-zinc-200" : "text-zinc-400 dark:text-zinc-500"
                }`}>
                  {mode.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Counter */}
        <span suppressHydrationWarning className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono hidden sm:inline">
          {activeMode === "FULL" 
            ? `${processedFullExams[0]?.tests?.length || 0} official papers${totalQuestionsInMode > 0 ? ` • ${totalQuestionsInMode.toLocaleString()} authentic PYQs` : ""}` 
            : `${currentList.length} units${totalQuestionsInMode > 0 ? ` • ${totalQuestionsInMode.toLocaleString()} practice questions` : ""}`}
        </span>
      </div>

      {/* ── 3. CLEAN UNIFIED FILTERS ──────────────────────────────────── */}
      {/* A. Full Papers Filters */}
      {activeMode === "FULL" && (
        <div className="mb-5 p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] space-y-2.5">
          {/* Subject Row (if multiple subjects exist) */}
          {availableFullSubjects.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="text-[11px] font-medium text-zinc-400 shrink-0 mr-1.5">Subject:</span>
              <button
                onClick={() => {
                  setSelectedFullSubjectFilter("ALL");
                  setSelectedYearFilter("ALL");
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer ${
                  selectedFullSubjectFilter === "ALL"
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                }`}
              >
                All Subjects
              </button>
              {availableFullSubjects.map(sub => {
                const isSelected = selectedFullSubjectFilter === sub;
                return (
                  <button
                    key={sub}
                    onClick={() => {
                      setSelectedFullSubjectFilter(sub);
                      setSelectedYearFilter("ALL");
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          )}

          {/* Year Row */}
          {availableFullYears.length > 0 && (
            <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar ${availableFullSubjects.length > 1 ? "pt-2 border-t border-black/[0.04] dark:border-white/[0.04]" : ""}`}>
              <span className="text-[11px] font-medium text-zinc-400 shrink-0 mr-1.5">Year:</span>
              <button
                onClick={() => setSelectedYearFilter("ALL")}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-all shrink-0 cursor-pointer ${
                  selectedYearFilter === "ALL"
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                All
              </button>
              {availableFullYears.map(yr => {
                const isSelected = selectedYearFilter === yr;
                return (
                  <button
                    key={yr}
                    onClick={() => setSelectedYearFilter(yr)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold"
                        : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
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

      {/* B. Chapter / Sectional Subject Filters */}
      {activeMode !== "FULL" && subjectNames.length > 1 && (
        <div className="mb-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[11px] font-medium text-zinc-400 shrink-0 mr-1.5">Subject:</span>
          {subjectNames.map(subj => {
            const isSelected = expandedSubject === subj;
            const count = groupedData[subj]?.length || 0;
            return (
              <button
                key={subj}
                onClick={() => setExpandedSubject(subj)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  isSelected 
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-sm" 
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                }`}
              >
                <span>{subj}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                  isSelected ? "bg-white/20 dark:bg-black/20 text-inherit font-bold" : "text-zinc-400"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── 4. LOADING & EMPTY STATES ─────────────────────────────────── */}
      {loading && dbChapters.length === 0 ? (
        <div className="space-y-3 animate-pulse">
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.06] divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="px-5 py-4 flex items-center justify-between">
                <div className="space-y-2">
                  <div className="w-52 h-4 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
                  <div className="w-32 h-3 bg-zinc-200/60 dark:bg-zinc-800/60 rounded"></div>
                </div>
                <div className="w-16 h-7 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
              </div>
            ))}
          </div>
        </div>
      ) : subjectNames.length === 0 ? (
        <div className="text-center py-20 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] rounded-2xl">
          <BookOpen className="w-7 h-7 text-zinc-400 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 mb-1">No Tests Found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            No papers match the active filter criteria. Try selecting All Subjects or All Years.
          </p>
        </div>
      ) : null}

      {/* ── 5. MINIMAL CARD LIST ──────────────────────────────────────── */}
      <div className="space-y-6">
        {Object.entries(groupedData)
          .filter(([subject]) => activeMode === "FULL" || expandedSubject === subject)
          .map(([subject, items]) => (
            <div key={subject}>
              <div className="bg-white dark:bg-[#0e0f15] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden shadow-sm">
                {items.map((chap: any, chapIdx: number) => {
                  const tests = chap.tests && chap.tests.length > 0 
                    ? chap.tests 
                    : [{ url: `/exam?chapterId=${chap.id}`, status: chap.progress === 100 ? "Completed" : "Not Started" }];

                  return (
                    <div key={chap.id || chapIdx} className="divide-y divide-black/[0.03] dark:divide-white/[0.03]">
                      {tests.map((test: any, testIdx: number) => {
                        const isCompleted = test.status === "Completed" || chap.progress === 100;
                        const isFullMock = activeMode === "FULL" || chap.id === "full-exam";

                        return (
                          <Link 
                            key={testIdx} 
                            href={test.url}
                            onClick={(e) => {
                              if (!isFullMock && chap.id && !chap.id.startsWith("section-")) {
                                e.preventDefault();
                                setSprintModalData({
                                  isOpen: true,
                                  chapterId: chap.id,
                                  chapterName: chap.name,
                                  subjectName: chap.subject || subject,
                                  examName: targetExam || "Official Examination",
                                  totalQuestionCount: chap.questionCount || test.questionCount || 50,
                                });
                              }
                            }}
                            className="px-4 sm:px-5 py-3.5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors group cursor-pointer"
                          >
                            <div className="flex items-center gap-3.5 min-w-0 pr-3">
                              {/* Index / Status Icon */}
                              <div className="shrink-0">
                                {isCompleted ? (
                                  <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                  </div>
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                                    {isFullMock ? testIdx + 1 : chapIdx + 1}
                                  </div>
                                )}
                              </div>

                              {/* Title & Metadata */}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                                    {test.name || chap.name}
                                  </p>

                                  {/* Subtle status tag if reduced or removed syllabus */}
                                  {chap.status === "REDUCED" && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                      Reduced
                                    </span>
                                  )}
                                  {chap.status === "REMOVED" && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                      Removed
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                                  {isFullMock ? (
                                    <>
                                      {test.questionCount && <span>{test.questionCount} Qs</span>}
                                      {test.year && (
                                        <>
                                          <span>·</span>
                                          <span>{test.year}</span>
                                        </>
                                      )}
                                      <span>·</span>
                                      <span className="truncate">
                                        {isCurrentExamBoard || test.isBoard 
                                          ? "CBSE Scheme" 
                                          : "Official CBT"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span>{chap.subject || subject}</span>
                                      {chap.progress !== undefined && chap.progress > 0 && (
                                        <>
                                          <span>·</span>
                                          <span className="text-emerald-500">{chap.progress}% Done</span>
                                        </>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Action CTA & Download Button */}
                            <div className="shrink-0 flex items-center gap-2">
                              {/* PDF Download Trigger */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDownloadModalData({
                                    isOpen: true,
                                    testTitle: test.name || chap.name,
                                    examName: targetExam || "Official Examination",
                                    year: test.year,
                                    shift: test.shift,
                                    testUrl: test.url,
                                    questionCount: test.questionCount
                                  });
                                }}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] transition-colors flex items-center gap-1 cursor-pointer"
                                title="Download PDF"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                                <span className="text-[11px] font-mono hidden sm:inline">PDF</span>
                              </button>

                              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center gap-0.5 transition-colors pl-1">
                                <span>{isCompleted ? "Review" : "Start"}</span>
                                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      {/* ── 6. DOWNLOAD PAPER MODAL ───────────────────────────────────── */}
      {downloadModalData && (
        <DownloadPaperModal
          isOpen={downloadModalData.isOpen}
          onClose={() => setDownloadModalData(null)}
          testTitle={downloadModalData.testTitle}
          examName={downloadModalData.examName}
          year={downloadModalData.year}
          shift={downloadModalData.shift}
          testUrl={downloadModalData.testUrl}
          questionCount={downloadModalData.questionCount}
        />
      )}

      {/* ── 7. APPLE CHAPTER SPRINT LAUNCHER MODAL ─────────────────────── */}
      {sprintModalData && (
        <ChapterSprintModal
          isOpen={sprintModalData.isOpen}
          onClose={() => setSprintModalData(null)}
          chapterId={sprintModalData.chapterId}
          chapterName={sprintModalData.chapterName}
          subjectName={sprintModalData.subjectName}
          examName={sprintModalData.examName}
          totalQuestionCount={sprintModalData.totalQuestionCount}
        />
      )}
    </div>
  );
}
