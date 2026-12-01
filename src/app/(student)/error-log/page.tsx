"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getErrorLog } from "@/actions/errorLog";
import MathText from "@/components/MathText";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import { parseExplanation } from "@/lib/hintEngine";
import {
  AppleCard,
  AppleButton,
  AppleBadge,
} from "@/components/ui";
import {
  Sparkles,
  CheckCircle2,
  Bookmark,
  ArrowUpRight,
  RotateCcw,
  Search,
  X,
  Layers,
  Atom,
  FlaskConical,
  Calculator,
  Brain,
  Globe,
  BookA,
  Leaf,
  Dna,
  ChevronRight,
} from "lucide-react";

// Clean icon mapping for subjects
function getSubjectIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("chem")) return FlaskConical;
  if (lower.includes("phys")) return Atom;
  if (lower.includes("math") || lower.includes("quant")) return Calculator;
  if (lower.includes("reason") || lower.includes("intel")) return Brain;
  if (lower.includes("aware") || lower.includes("general")) return Globe;
  if (lower.includes("eng")) return BookA;
  if (lower.includes("botan")) return Leaf;
  if (lower.includes("zool")) return Dna;
  return Layers;
}

export default function ErrorLogPage() {
  const { user, activeUserId, targetExam } = useUser();
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<any[]>([]);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [resolvedExam, setResolvedExam] = useState(targetExam);

  // Two-Level Hierarchy Filtering: Subject -> Chapter + Mistake Tag
  const [activeSubject, setActiveSubject] = useState("All");
  const [activeChapter, setActiveChapter] = useState("All");
  const [activeMistakeTag, setActiveMistakeTag] = useState("All");
  const [chapterSearch, setChapterSearch] = useState("");
  const [mistakeTags, setMistakeTags] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("prepplatform_mistake_tags_v1");
        if (raw) setMistakeTags(JSON.parse(raw));
      } catch {}
    }
  }, []);

  const handleToggleMistakeTag = (qId: string, tag: string) => {
    setMistakeTags((prev) => {
      const next = { ...prev };
      if (next[qId] === tag) delete next[qId];
      else next[qId] = tag;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("prepplatform_mistake_tags_v1", JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  // State for AI Explanations & Solutions
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});

  // Language Toggle State
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [incomingPlanTaskId, setIncomingPlanTaskId] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const pid = new URLSearchParams(window.location.search).get("planTaskId") || "";
        if (pid) setIncomingPlanTaskId(pid);
      } catch {}
    }
  }, []);

  // Reset filters when the user switches exams
  useEffect(() => {
    setActiveSubject("All");
    setActiveChapter("All");
    setActiveMistakeTag("All");
    setChapterSearch("");
  }, [targetExam]);

  // Load errors for the active exam (with 0ms localStorage Stale-While-Revalidate cache)
  useEffect(() => {
    if (!activeUserId) return;
    const cacheKey = `prepplatform_errlog_v1_${activeUserId}_${targetExam || "default"}`;
    let hydrated = false;

    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.data)) {
            setErrors(parsed.data);
            if (parsed.examSubjects) setExamSubjects(parsed.examSubjects);
            if (parsed.resolvedExamName) setResolvedExam(parsed.resolvedExamName);
            setLoading(false);
            hydrated = true;
          }
        }
      } catch {}
    }

    let isCancelled = false;
    async function loadErrors() {
      if (!hydrated) setLoading(true);
      try {
        const res = await getErrorLog(activeUserId, targetExam);
        if (!isCancelled && res.success && res.data) {
          setErrors(res.data);
          if (res.examSubjects) setExamSubjects(res.examSubjects);
          if (res.resolvedExamName) setResolvedExam(res.resolvedExamName);
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(
                cacheKey,
                JSON.stringify({
                  data: res.data,
                  examSubjects: res.examSubjects,
                  resolvedExamName: res.resolvedExamName,
                })
              );
            } catch {}
          }
        }
      } catch (err) {
        console.error("Failed to fetch error log:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }
    loadErrors();
    return () => {
      isCancelled = true;
    };
  }, [activeUserId, targetExam]);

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
            telemetry.question.optE,
          ].filter(Boolean),
          correctAnswer: telemetry.question.correctAnswer,
          studentAnswer: telemetry.isCorrect
            ? telemetry.question.correctAnswer
            : "Wrong/Skipped",
        }),
      });

      const data = await res.json();
      if (data.success) {
        setExplanations((prev) => ({ ...prev, [qId]: data.data }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setExplainingId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleSelectSubject = (subj: string) => {
    setActiveSubject(subj);
    setActiveChapter("All");
    setChapterSearch("");
  };

  // Derive Subjects strictly for the active exam
  const subjects = useMemo(() => {
    if (examSubjects.length > 0) {
      const set = new Set(examSubjects);
      errors.forEach((e) => {
        const name =
          e.question.chapter?.subject?.name || e.question.subject?.name;
        if (name) set.add(name);
      });
      return Array.from(set);
    }
    return Array.from(
      new Set(
        errors.map(
          (e) =>
            e.question.chapter?.subject?.name ||
            e.question.subject?.name ||
            "Mixed"
        )
      )
    );
  }, [examSubjects, errors]);

  // Compute Chapters that have mistakes under the currently selected subject
  const chaptersWithMistakes = useMemo(() => {
    let relevant = errors;
    if (activeSubject === "Bookmarked") {
      relevant = errors.filter((e) => e.isMarkedReview);
    } else if (activeSubject !== "All") {
      relevant = errors.filter(
        (e) =>
          (e.question.chapter?.subject?.name || e.question.subject?.name) ===
          activeSubject
      );
    }

    const map = new Map<string, number>();
    relevant.forEach((e) => {
      const ch = e.question.chapter?.name || "General";
      map.set(ch, (map.get(ch) || 0) + 1);
    });

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1]) // Most mistakes first
      .map(([name, count]) => ({ name, count }));
  }, [errors, activeSubject]);

  // Filtered chapters according to search input
  const filteredChaptersList = useMemo(() => {
    if (!chapterSearch.trim()) return chaptersWithMistakes;
    const q = chapterSearch.toLowerCase();
    return chaptersWithMistakes.filter((ch) => ch.name.toLowerCase().includes(q));
  }, [chaptersWithMistakes, chapterSearch]);

  // Total mistakes for currently active subject
  const currentSubjectTotal = useMemo(() => {
    if (activeSubject === "All") return errors.length;
    if (activeSubject === "Bookmarked")
      return errors.filter((e) => e.isMarkedReview).length;
    return errors.filter(
      (e) =>
        (e.question.chapter?.subject?.name || e.question.subject?.name) ===
        activeSubject
    ).length;
  }, [errors, activeSubject]);

  // Multi-tier Filter logic: Subject -> Chapter -> Mistake Tag
  const filteredErrors = useMemo(() => {
    return errors.filter((e) => {
      const subj =
        e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed";
      const chName = e.question.chapter?.name || "General";

      // 1. Subject filter
      if (activeSubject === "Bookmarked") {
        if (!e.isMarkedReview) return false;
      } else if (activeSubject !== "All" && subj !== activeSubject) {
        return false;
      }

      // 2. Chapter filter
      if (activeChapter !== "All" && chName !== activeChapter) {
        return false;
      }

      // 3. Mistake tag filter
      if (activeMistakeTag !== "All" && mistakeTags[e.question.id] !== activeMistakeTag) {
        return false;
      }

      return true;
    });
  }, [errors, activeSubject, activeChapter, activeMistakeTag, mistakeTags]);

  const hasAnyHindi = useMemo(
    () => errors.some((e) => Boolean(e.question?.text_hi)),
    [errors]
  );

  if (loading) {
    return (
      <div className="min-h-screen max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 space-y-4 animate-pulse">
        <div className="flex items-center justify-between gap-3">
          <div className="h-7 w-40 rounded-lg bg-black/[0.07] dark:bg-white/[0.08]" />
          <div className="h-9 w-28 rounded-xl bg-black/[0.06] dark:bg-white/[0.07]" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-24 rounded-full bg-black/[0.06] dark:bg-white/[0.06] shrink-0" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 lg:pb-32 max-w-7xl mx-auto px-3 sm:px-6 pt-3 lg:pt-6 font-sans">
      
      {/* ── 1. CLEAN TOP HEADER ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 lg:mb-8 pb-4 lg:pb-5 border-b border-zinc-200/70 dark:border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Error Log
            </h1>
            <AppleBadge variant="rose" size="sm" dot>
              {errors.length} {errors.length === 1 ? "Mistake" : "Mistakes"}
            </AppleBadge>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Review flawed attempts and master derivations for{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {resolvedExam || targetExam}
            </span>.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
          {/* Language Switcher (shown only when Hindi translations exist) */}
          {hasAnyHindi && (
            <div className="inline-flex rounded-xl p-1 bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.06]">
              <button
                onClick={() => setLanguage("en")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  language === "en"
                    ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                English
              </button>
              <button
                onClick={() => setLanguage("hi")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  language === "hi"
                    ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                हिंदी
              </button>
            </div>
          )}

          {/* Playable Mistake Elimination Actions (Instant Drill + Timed CBT Sprint) */}
          {filteredErrors.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href={`/exam?mode=reattempt&source=error-log&filter=incorrect&exam=${encodeURIComponent(
                  targetExam
                )}${
                  activeSubject !== "All" && activeSubject !== "Bookmarked"
                    ? `&subject=${encodeURIComponent(activeSubject)}`
                    : ""
                }${
                  activeChapter !== "All"
                    ? `&chapter=${encodeURIComponent(activeChapter)}`
                    : ""
                }${
                  incomingPlanTaskId
                    ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}`
                    : ""
                }`}
              >
                <AppleButton
                  variant="danger"
                  size="md"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  <span>Practice &amp; Clear ({filteredErrors.length})</span>
                </AppleButton>
              </Link>

              <Link
                href={`/exam?mode=reattempt&source=error-log&timed=1&filter=incorrect&exam=${encodeURIComponent(
                  targetExam
                )}${
                  activeSubject !== "All" && activeSubject !== "Bookmarked"
                    ? `&subject=${encodeURIComponent(activeSubject)}`
                    : ""
                }${
                  activeChapter !== "All"
                    ? `&chapter=${encodeURIComponent(activeChapter)}`
                    : ""
                }${
                  incomingPlanTaskId
                    ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}`
                    : ""
                }`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold transition-all shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                <span>Timed CBT Sprint</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── 2. ZERO STATE (IF NO MISTAKES FOR THIS EXAM) ────────────────── */}
      {errors.length === 0 ? (
        <AppleCard
          variant="glass"
          padding="lg"
          className="max-w-md mx-auto my-16 text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-500">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-1.5">
            No Mistakes in {resolvedExam || targetExam}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 leading-relaxed">
            Zero flawed attempts recorded for {resolvedExam || targetExam}. You are fully caught up! Continue practicing to test your speed.
          </p>
          <Link href={`/library?exam=${encodeURIComponent(targetExam)}`}>
            <AppleButton
              variant="primary"
              size="md"
              iconRight={<ArrowUpRight className="w-3.5 h-3.5" />}
            >
              Practice {resolvedExam || targetExam} Questions
            </AppleButton>
          </Link>
        </AppleCard>
      ) : (
        /* ── 3. MASTER-DETAIL TWO-COLUMN LAYOUT ────────────────────────── */
        <>
          {/* Mobile Horizontal Subject & Chapter Filter Strips (< lg) */}
          <div className="lg:hidden space-y-2 mb-4 ui-chrome">
            <div className="-mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => handleSelectSubject("All")}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                  activeSubject === "All"
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-xs"
                    : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                }`}
              >
                All ({errors.length})
              </button>
              <button
                type="button"
                onClick={() => handleSelectSubject("Bookmarked")}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                  activeSubject === "Bookmarked"
                    ? "bg-amber-500 text-black border-transparent font-bold shadow-xs"
                    : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                }`}
              >
                Saved ({errors.filter((e) => e.isMarkedReview).length})
              </button>
              {subjects.map((subj) => {
                const count = errors.filter(
                  (e) =>
                    (e.question.chapter?.subject?.name ||
                      e.question.subject?.name ||
                      "Mixed") === subj
                ).length;
                if (count === 0) return null;
                const isSelected = activeSubject === subj;
                return (
                  <button
                    key={`mob-err-subj-${subj}`}
                    type="button"
                    onClick={() => handleSelectSubject(subj)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-xs"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    {subj} ({count})
                  </button>
                );
              })}
            </div>

            {chaptersWithMistakes.length > 0 && (
              <div className="-mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <button
                  type="button"
                  onClick={() => setActiveChapter("All")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                    activeChapter === "All"
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30 font-bold"
                      : "bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-transparent"
                  }`}
                >
                  All Chapters
                </button>
                {chaptersWithMistakes.map((ch) => {
                  const isSelected = activeChapter === ch.name;
                  return (
                    <button
                      key={`mob-err-ch-${ch.name}`}
                      type="button"
                      onClick={() => setActiveChapter(isSelected ? "All" : ch.name)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30 font-bold"
                          : "bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-transparent"
                      }`}
                    >
                      {ch.name} ({ch.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
            {/* ── LEFT COLUMN: FOCUSED SIDEBAR (Desktop lg+ Only) ─────────── */}
            <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 space-y-4 lg:sticky lg:top-6">
            
            {/* Subject Selector Card */}
            <AppleCard padding="sm" className="space-y-1">
              <div className="px-2 pt-1 pb-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Subjects
                </span>
              </div>

              {/* All Mistakes item */}
              <button
                type="button"
                onClick={() => handleSelectSubject("All")}
                className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                  activeSubject === "All"
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-xs"
                    : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers className="w-4 h-4 shrink-0 opacity-70" />
                  <span className="text-xs truncate">All Subjects</span>
                </div>
                <span className="font-mono text-xs opacity-75">{errors.length}</span>
              </button>

              {/* Bookmarked item */}
              <button
                type="button"
                onClick={() => handleSelectSubject("Bookmarked")}
                className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                  activeSubject === "Bookmarked"
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-xs"
                    : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bookmark className="w-4 h-4 shrink-0 text-amber-500" />
                  <span className="text-xs truncate">Bookmarked</span>
                </div>
                <span className="font-mono text-xs opacity-75">
                  {errors.filter((e) => e.isMarkedReview).length}
                </span>
              </button>

              {/* Individual Exam Subjects */}
              {subjects.map((subj) => {
                const isSelected = activeSubject === subj;
                const Icon = getSubjectIcon(subj);
                const count = errors.filter(
                  (e) =>
                    (e.question.chapter?.subject?.name ||
                      e.question.subject?.name ||
                      "Mixed") === subj
                ).length;

                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => handleSelectSubject(subj)}
                    className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold shadow-xs"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 opacity-70" />
                      <span className="text-xs truncate">{subj}</span>
                    </div>
                    <span
                      className={`font-mono text-xs ${
                        count > 0 ? "font-semibold text-rose-500 dark:text-rose-400" : "opacity-40"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </AppleCard>

            {/* Chapter Drill-Down Card (Only shows chapters with actual mistakes) */}
            {chaptersWithMistakes.length > 0 && (
              <AppleCard padding="sm" className="space-y-2">
                <div className="px-2 pt-1 flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    {activeSubject !== "All" && activeSubject !== "Bookmarked"
                      ? `${activeSubject} Chapters`
                      : "Chapters"}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {chaptersWithMistakes.length} with errors
                  </span>
                </div>

                {/* Inline Minimal Search if more than 5 chapters */}
                {chaptersWithMistakes.length > 5 && (
                  <div className="relative px-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search chapter..."
                      value={chapterSearch}
                      onChange={(e) => setChapterSearch(e.target.value)}
                      className="w-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] rounded-lg pl-7 pr-6 py-1 text-xs text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 outline-none focus:border-zinc-400 dark:focus:border-white/20 transition-all"
                    />
                    {chapterSearch && (
                      <button
                        onClick={() => setChapterSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {/* Vertical Scrollable Chapter List */}
                <div className="max-h-80 overflow-y-auto space-y-0.5 custom-scrollbar pr-0.5">
                  {/* All Chapters option */}
                  <button
                    type="button"
                    onClick={() => setActiveChapter("All")}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left text-xs transition-colors cursor-pointer ${
                      activeChapter === "All"
                        ? "bg-zinc-100 dark:bg-white/[0.08] text-zinc-950 dark:text-white font-semibold"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-white/[0.02]"
                    }`}
                  >
                    <span className="truncate">All Chapters</span>
                    <span className="font-mono text-[11px] opacity-60 ml-2">
                      {currentSubjectTotal}
                    </span>
                  </button>

                  {/* Individual Chapters */}
                  {filteredChaptersList.map((ch) => {
                    const isSelected = activeChapter === ch.name;
                    return (
                      <button
                        key={ch.name}
                        type="button"
                        onClick={() => setActiveChapter(ch.name)}
                        className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold border border-rose-500/20"
                            : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-white/[0.02]"
                        }`}
                      >
                        <span className="truncate">{ch.name}</span>
                        <span className="font-mono text-[11px] text-rose-500 dark:text-rose-400 font-semibold ml-2 shrink-0">
                          {ch.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </AppleCard>
            )}
          </aside>

          {/* ── RIGHT COLUMN: CANVAS (Practice & Derivation) ──────────── */}
          <main className="lg:col-span-8 xl:col-span-9 space-y-4">
            
            {/* Top Canvas Bar (Breadcrumb + Reset) */}
            <div className="flex items-center justify-between bg-zinc-100/60 dark:bg-white/[0.02] border border-zinc-200/60 dark:border-white/[0.05] px-4 py-2.5 rounded-2xl">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 min-w-0">
                <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">
                  {activeSubject}
                </span>
                <ChevronRight className="w-3 h-3 shrink-0 opacity-40" />
                <span className="font-semibold text-zinc-900 dark:text-white truncate">
                  {activeChapter !== "All" ? activeChapter : "All Chapters"}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 shrink-0 ml-1">
                  ({filteredErrors.length} {filteredErrors.length === 1 ? "question" : "questions"})
                </span>
              </div>

              {activeChapter !== "All" && (
                <button
                  type="button"
                  onClick={() => setActiveChapter("All")}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white px-2 py-0.5 rounded-md hover:bg-zinc-200/50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                >
                  <span>Reset chapter</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Mistake Tag Quick Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {["All", "Silly Mistake", "Concept Gap", "Time Pressure", "Guessed"].map((tag) => {
                const count =
                  tag === "All"
                    ? errors.length
                    : errors.filter((e) => mistakeTags[e.question.id] === tag).length;
                const isSelected = activeMistakeTag === tag;
                return (
                  <button
                    key={`err-tag-${tag}`}
                    type="button"
                    onClick={() => setActiveMistakeTag(tag)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-rose-500 text-white border-rose-500 font-semibold shadow-2xs"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08] hover:border-rose-400/50"
                    }`}
                  >
                    {tag === "All" ? "All Mistake Types" : `${tag} (${count})`}
                  </button>
                );
              })}
            </div>

            {/* Questions List */}
            {filteredErrors.length === 0 ? (
              <AppleCard padding="lg" className="text-center py-12">
                <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                  No mistakes in this filter
                </p>
                <p className="text-xs text-zinc-500 mb-4">
                  Zero mistakes found under {activeChapter !== "All" ? activeChapter : activeSubject}.
                </p>
                <AppleButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActiveSubject("All");
                    setActiveChapter("All");
                  }}
                >
                  Show All Mistakes
                </AppleButton>
              </AppleCard>
            ) : (
              <div className="space-y-4">
                {filteredErrors.map((log) => {
                  const q = log.question;
                  const isExpanded = expandedId === q.id;
                  const isExplained = !!explanations[q.id];
                  const isCurrentlyExplaining = explainingId === q.id;
                  const qText =
                    language === "hi" && q.text_hi ? q.text_hi : q.text;
                  const subjectName =
                    q.chapter?.subject?.name || q.subject?.name || "Subject";
                  const chapterName = q.chapter?.name || "General";

                  return (
                    <AppleCard
                      key={q.id}
                      padding="md"
                      className="border border-zinc-200/80 dark:border-white/[0.08] shadow-xs hover:border-zinc-300 dark:hover:border-white/15 transition-all"
                    >
                      {/* Card Header */}
                      <div className="flex items-center justify-between gap-3 mb-3.5 pb-2.5 border-b border-zinc-100 dark:border-white/[0.04]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                            {chapterName}
                          </span>
                          <span className="text-zinc-400 text-xs">•</span>
                          <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                            {subjectName}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {mistakeTags[q.id] && (
                            <AppleBadge variant="rose" size="sm">
                              {mistakeTags[q.id]}
                            </AppleBadge>
                          )}
                          {log.isMarkedReview && (
                            <AppleBadge variant="amber" size="sm">
                              Bookmarked
                            </AppleBadge>
                          )}
                          <Link
                            href={`/library?exam=${encodeURIComponent(
                              targetExam
                            )}&subject=${encodeURIComponent(subjectName)}`}
                            className="text-[11px] text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 flex items-center gap-0.5 transition-colors"
                            title="Practice this chapter in Question Library"
                          >
                            <span>Practice</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {/* Question Text */}
                      <MathText
                        content={qText}
                        className="text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 font-normal leading-relaxed mb-5"
                      />

                      {/* Card Footer Bar */}
                      <div className="flex flex-col gap-2.5 pt-3 border-t border-zinc-100 dark:border-white/[0.04]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 mr-1">
                            Tag cause:
                          </span>
                          {["Silly Mistake", "Concept Gap", "Time Pressure", "Guessed"].map((tag) => {
                            const active = mistakeTags[q.id] === tag;
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => handleToggleMistakeTag(q.id, tag)}
                                className={`text-[10px] font-medium px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                                  active
                                    ? "bg-rose-500 text-white border-rose-500 font-semibold"
                                    : "bg-zinc-50 dark:bg-white/[0.03] text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-rose-400/50"
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <span className="text-[11px] font-mono text-zinc-400">
                            Attempted:{" "}
                            <span className="text-zinc-600 dark:text-zinc-300 font-sans">
                              {new Date(
                                log.attempt?.createdAt || log.createdAt || Date.now()
                              ).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                          </span>

                          <AppleButton
                            variant={isExpanded ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => toggleExpand(q.id)}
                          >
                            {isExpanded ? "Hide Derivation" : "View Derivation"}
                          </AppleButton>
                        </div>
                      </div>

                      {/* Derivation Drawer */}
                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-3.5">
                          {/* Official Answer */}
                          <div className="bg-emerald-500/5 border border-emerald-500/20 p-3.5 rounded-xl">
                            <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1 font-bold">
                              Official Answer
                            </p>
                            <MathText
                              content={q.correctAnswer}
                              className="font-semibold text-emerald-700 dark:text-emerald-300 text-sm"
                            />
                          </div>

                          {/* Solution & AI Diagnostics */}
                          <div className="pt-2">
                            <UnifiedSolutionView
                              explanation={explanations[q.id] || parseExplanation(q.aiExplanation) || (q.solutionHtml ? { solutionHtml: q.solutionHtml } : q.solution ? { text: q.solution } : null)}
                              officialKey={{ label: q.correctAnswer }}
                              isCorrect={false}
                              isHealing={isCurrentlyExplaining}
                              onRegenerate={() => handleExplain(log)}
                              showQuestionStatus={false}
                            />
                          </div>
                        </div>
                      )}
                    </AppleCard>
                  );
                })}
              </div>
            )}
          </main>

        </div>
        </>
      )}
    </div>
  );
}