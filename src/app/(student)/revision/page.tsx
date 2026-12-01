"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getErrorLog } from "@/actions/errorLog";
import {
  getUserBookmarksAction,
  type BookmarkWithDetails,
} from "@/actions/bookmarks";
import { BookmarkTag } from "@prisma/client";
import MathText from "@/components/MathText";
import BookmarkButton, { TAG_METADATA } from "@/components/BookmarkButton";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import { parseExplanation } from "@/lib/hintEngine";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import {
  AppleCard,
  AppleButton,
  AppleBadge,
  AppleSegmentedControl,
} from "@/components/ui";
import {
  Sparkles,
  CheckCircle2,
  Bookmark,
  ArrowUpRight,
  ArrowRight,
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
  FileWarning,
  Eye,
  EyeOff,
  Zap,
} from "lucide-react";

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

type RevisionTab = "mistakes" | "saved";

export default function RevisionHubPage() {
  const { activeUserId, loading: userLoading, targetExam } = useUser();

  // Deterministic SSR-safe initial state (query params hydrated in useEffect)
  const [activeTab, setActiveTab] = useState<RevisionTab>("mistakes");
  const [incomingPlanTaskId, setIncomingPlanTaskId] = useState<string>("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [flashcardMode, setFlashcardMode] = useState<boolean>(false);
  const [flashcardIndex, setFlashcardIndex] = useState<number>(0);
  const [revealedFlashcard, setRevealedFlashcard] = useState<Record<string, boolean>>({});

  // Mistakes state
  const [errorsLoading, setErrorsLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<any[]>([]);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [resolvedExam, setResolvedExam] = useState<string>(targetExam);
  const [activeSubject, setActiveSubject] = useState<string>("All");
  const [activeChapter, setActiveChapter] = useState<string>("All");
  const [activeMistakeTag, setActiveMistakeTag] = useState<string>("All");
  const [chapterSearch, setChapterSearch] = useState<string>("");
  const [mistakeTags, setMistakeTags] = useState<Record<string, string>>({});

  // Saved Bookmarks state
  const [bookmarksLoading, setBookmarksLoading] = useState<boolean>(true);
  const [bookmarks, setBookmarks] = useState<BookmarkWithDetails[]>([]);
  const [countsByTag, setCountsByTag] = useState<Record<string, number>>({});
  const [activeBookmarkTag, setActiveBookmarkTag] = useState<BookmarkTag | "ALL">("ALL");
  const [savedChapterFilter, setSavedChapterFilter] = useState<string>("ALL");

  // Shared solution expansion & AI auto-heal state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});

  // Hydrate URL query parameters & local mistake tags on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const rawTags = localStorage.getItem("prepplatform_mistake_tags_v1");
      if (rawTags) setMistakeTags(JSON.parse(rawTags));

      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab")?.toLowerCase();
      if (tabParam === "saved" || tabParam === "vault" || tabParam === "bookmarks") {
        setActiveTab("saved");
      } else if (tabParam === "mistakes" || tabParam === "errors") {
        setActiveTab("mistakes");
      }

      const pid = params.get("planTaskId") || "";
      if (pid) setIncomingPlanTaskId(pid);

      const chParam = params.get("chapter");
      if (chParam) {
        const decoded = decodeURIComponent(chParam);
        setActiveChapter(decoded);
        setSavedChapterFilter(decoded);
      }

      const subjParam = params.get("subject");
      if (subjParam) {
        setActiveSubject(decodeURIComponent(subjParam));
      }
    } catch {}
  }, []);

  const handleTabSwitch = (nextTab: string) => {
    const resolved: RevisionTab = nextTab === "saved" ? "saved" : "mistakes";
    setActiveTab(resolved);
    setFlashcardMode(false);
    setFlashcardIndex(0);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", resolved);
        window.history.replaceState({}, "", url.toString());
      } catch {}
    }
  };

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

  // Reset subject/chapter filters when targetExam changes
  useEffect(() => {
    setActiveSubject("All");
    setActiveChapter("All");
    setActiveMistakeTag("All");
    setChapterSearch("");
    setSavedChapterFilter("ALL");
  }, [targetExam]);

  // 1. Load Mistakes (Stale-While-Revalidate cache + DB)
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
            setErrorsLoading(false);
            hydrated = true;
          }
        }
      } catch {}
    }

    let isCancelled = false;
    async function loadErrors() {
      if (!hydrated) setErrorsLoading(true);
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
        if (!isCancelled) setErrorsLoading(false);
      }
    }
    loadErrors();
    return () => {
      isCancelled = true;
    };
  }, [activeUserId, targetExam]);

  // 2. Load Saved Bookmarks
  const loadBookmarks = async (tagFilter: BookmarkTag | "ALL", overrideUserId?: string) => {
    const resolvedId = overrideUserId || activeUserId;
    if (!resolvedId) return;
    setBookmarksLoading(true);
    try {
      const res = await getUserBookmarksAction({
        userId: resolvedId,
        tagFilter,
      });
      if (res.success) {
        setBookmarks(res.bookmarks as any);
        setCountsByTag(res.countsByTag);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setBookmarksLoading(false);
    }
  };

  useEffect(() => {
    if (!userLoading && activeUserId) {
      loadBookmarks(activeBookmarkTag, activeUserId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, userLoading, activeBookmarkTag]);

  const handleExplain = async (question: any) => {
    const qId = question.id;
    if (explanations[qId]) return;

    setExplainingId(qId);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: qId }),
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

  // Mistakes filtering
  const subjects = useMemo(() => {
    if (examSubjects.length > 0) {
      const set = new Set(examSubjects);
      errors.forEach((e) => {
        const name = e.question.chapter?.subject?.name || e.question.subject?.name;
        if (name) set.add(name);
      });
      return Array.from(set);
    }
    return Array.from(
      new Set(
        errors.map(
          (e) => e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed"
        )
      )
    );
  }, [examSubjects, errors]);

  const chaptersWithMistakes = useMemo(() => {
    const relevant =
      activeSubject === "All"
        ? errors
        : errors.filter(
            (e) =>
              (e.question.chapter?.subject?.name || e.question.subject?.name) ===
              activeSubject
          );
    const map = new Map<string, number>();
    relevant.forEach((e) => {
      const ch = e.question.chapter?.name || "General";
      map.set(ch, (map.get(ch) || 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [errors, activeSubject]);

  const filteredChaptersList = useMemo(() => {
    if (!chapterSearch.trim()) return chaptersWithMistakes;
    const q = chapterSearch.toLowerCase();
    return chaptersWithMistakes.filter((ch) => ch.name.toLowerCase().includes(q));
  }, [chaptersWithMistakes, chapterSearch]);

  const filteredErrors = useMemo(() => {
    return errors.filter((e) => {
      const subj = e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed";
      const chName = e.question.chapter?.name || "General";
      if (activeSubject !== "All" && subj !== activeSubject) return false;
      if (activeChapter !== "All" && chName !== activeChapter) return false;
      if (activeMistakeTag !== "All" && mistakeTags[e.question.id] !== activeMistakeTag) {
        return false;
      }
      return true;
    });
  }, [errors, activeSubject, activeChapter, activeMistakeTag, mistakeTags]);

  // Saved Bookmarks chapter notebooks & filtering
  const chapterNotebooks = useMemo(() => {
    const map = new Map<string, { name: string; subject: string; count: number }>();
    bookmarks.forEach((b) => {
      const chName = b.question?.chapter?.name || "General";
      const subjName = b.question?.subject?.name || "";
      const existing = map.get(chName);
      if (existing) existing.count += 1;
      else map.set(chName, { name: chName, subject: subjName, count: 1 });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    if (savedChapterFilter === "ALL" || savedChapterFilter === "All") return bookmarks;
    return bookmarks.filter(
      (b) => (b.question?.chapter?.name || "General") === savedChapterFilter
    );
  }, [bookmarks, savedChapterFilter]);

  useEffect(() => {
    setFlashcardIndex(0);
  }, [activeTab, activeSubject, activeChapter, activeMistakeTag, savedChapterFilter, activeBookmarkTag]);

  const activeFlashcardItems = useMemo(() => {
    if (activeTab === "mistakes") {
      return filteredErrors.map((e) => ({
        id: e.question.id,
        question: e.question,
        badgeLabel: mistakeTags[e.question.id] || "Mistake",
        note: null as string | null,
      }));
    }
    return filteredBookmarks.map((b) => ({
      id: b.question.id,
      question: b.question,
      badgeLabel: (TAG_METADATA[b.tag] || TAG_METADATA.GENERAL).label,
      note: b.notes || null,
    }));
  }, [activeTab, filteredErrors, filteredBookmarks, mistakeTags]);

  const hasAnyHindi = useMemo(() => {
    if (activeTab === "mistakes") {
      return errors.some((e) => Boolean(e.question?.text_hi));
    }
    return bookmarks.some((b) => Boolean((b.question as any)?.text_hi));
  }, [activeTab, errors, bookmarks]);

  const activeListCount =
    activeTab === "mistakes" ? filteredErrors.length : filteredBookmarks.length;

  const practiceHref =
    activeTab === "mistakes"
      ? `/exam?mode=reattempt&source=error-log&filter=incorrect&exam=${encodeURIComponent(
          targetExam
        )}${activeSubject !== "All" ? `&subject=${encodeURIComponent(activeSubject)}` : ""}${
          activeChapter !== "All" ? `&chapter=${encodeURIComponent(activeChapter)}` : ""
        }${incomingPlanTaskId ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}` : ""}`
      : `/exam?mode=revision&tag=${activeBookmarkTag}${
          savedChapterFilter !== "ALL" && savedChapterFilter !== "All"
            ? `&chapter=${encodeURIComponent(savedChapterFilter)}`
            : ""
        }${incomingPlanTaskId ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}` : ""}`;

  const timedSprintHref =
    activeTab === "mistakes"
      ? `/exam?mode=reattempt&source=error-log&timed=1&filter=incorrect&exam=${encodeURIComponent(
          targetExam
        )}${activeSubject !== "All" ? `&subject=${encodeURIComponent(activeSubject)}` : ""}${
          activeChapter !== "All" ? `&chapter=${encodeURIComponent(activeChapter)}` : ""
        }${incomingPlanTaskId ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}` : ""}`
      : `/exam?mode=revision&timed=1&tag=${activeBookmarkTag}${
          savedChapterFilter !== "ALL" && savedChapterFilter !== "All"
            ? `&chapter=${encodeURIComponent(savedChapterFilter)}`
            : ""
        }${incomingPlanTaskId ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}` : ""}`;

  const renderUnifiedQuestionCard = (
    q: any,
    options: {
      attemptedAt?: string | Date | null;
      isMistakeCard: boolean;
      bookmarkMeta?: { tag: BookmarkTag; notes?: string | null };
    }
  ) => {
    const isExpanded = expandedId === q.id;
    const isCurrentlyExplaining = explainingId === q.id;
    const qText = language === "hi" && q.text_hi ? q.text_hi : q.text;
    const subjectName = q.chapter?.subject?.name || q.subject?.name || "Subject";
    const chapterName = q.chapter?.name || "General";
    const bmStyle = options.bookmarkMeta
      ? TAG_METADATA[options.bookmarkMeta.tag] || TAG_METADATA.GENERAL
      : null;

    return (
      <AppleCard
        key={q.id}
        padding="md"
        className="border border-zinc-200/80 dark:border-white/[0.08] shadow-xs hover:border-zinc-300 dark:hover:border-white/15 transition-all"
      >
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2.5 mb-3.5 pb-2.5 border-b border-zinc-100 dark:border-white/[0.05] flex-wrap">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
              {chapterName}
            </span>
            <span className="text-zinc-400 text-xs">•</span>
            <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider truncate">
              {subjectName}
            </span>
            {q.year && (
              <AppleBadge variant="amber" size="sm">
                {q.year}
                {q.shift && q.shift !== "null" ? ` • ${q.shift}` : ""}
              </AppleBadge>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {options.isMistakeCard && mistakeTags[q.id] && (
              <AppleBadge variant="rose" size="sm">
                {mistakeTags[q.id]}
              </AppleBadge>
            )}
            {bmStyle && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${bmStyle.bg} ${bmStyle.color} border ${bmStyle.border}`}
              >
                <span>{bmStyle.label}</span>
              </span>
            )}
            <BookmarkButton
              questionId={q.id}
              initialTag={options.bookmarkMeta?.tag}
              initialIsBookmarked={Boolean(options.bookmarkMeta)}
              variant="compact"
              onBookmarkChange={() => {
                loadBookmarks(activeBookmarkTag);
              }}
            />
          </div>
        </div>

        {options.bookmarkMeta?.notes && (
          <div className="mb-3 p-2.5 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-700 dark:text-purple-300 italic">
            Note: {options.bookmarkMeta.notes}
          </div>
        )}

        {/* Question Text */}
        <MathText
          content={qText}
          imageUrls={q.imageUrls}
          className="text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 font-normal leading-relaxed mb-4"
        />

        {/* Card Footer Bar */}
        <div className="flex flex-col gap-2.5 pt-3 border-t border-zinc-100 dark:border-white/[0.04]">
          {options.isMistakeCard && (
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
          )}

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] font-mono text-zinc-400">
              {options.attemptedAt ? (
                <>
                  Logged:{" "}
                  <span className="text-zinc-600 dark:text-zinc-300 font-sans">
                    {new Date(options.attemptedAt).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </>
              ) : (
                <span>Saved in Revision Vault</span>
              )}
            </span>

            <div className="flex items-center gap-2">
              <Link
                href={`/tutor?questionId=${encodeURIComponent(q.id)}`}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline px-2 py-1"
              >
                Ask a Doubt →
              </Link>
              <AppleButton
                variant={isExpanded ? "primary" : "secondary"}
                size="sm"
                onClick={() => setExpandedId((prev) => (prev === q.id ? null : q.id))}
              >
                {isExpanded ? "Hide Solution" : "View Solution"}
              </AppleButton>
            </div>
          </div>
        </div>

        {/* Unified Solution Drawer */}
        {isExpanded && (
          <div className="mt-4 pt-4 border-t border-zinc-200/60 dark:border-white/[0.06] space-y-3.5">
            <div className="bg-emerald-500/5 border border-emerald-500/20 p-3 rounded-xl flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 font-bold">
                  Official Key
                </p>
                <MathText
                  content={q.correctAnswer || ""}
                  className="font-semibold text-emerald-700 dark:text-emerald-300 text-sm"
                />
              </div>
              <Link
                href={`/library?exam=${encodeURIComponent(
                  targetExam
                )}&chapter=${encodeURIComponent(chapterName)}`}
                className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
              >
                <span>Open Chapter</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>

            <UnifiedSolutionView
              explanation={
                explanations[q.id] ||
                parseExplanation(q.aiExplanation) ||
                (q.solutionHtml
                  ? { solutionHtml: q.solutionHtml }
                  : q.solution
                  ? { text: q.solution }
                  : null)
              }
              officialKey={{ label: q.correctAnswer }}
              isCorrect={options.isMistakeCard ? false : null}
              isHealing={isCurrentlyExplaining}
              onRegenerate={() => handleExplain(q)}
              showQuestionStatus={false}
            />
          </div>
        )}
      </AppleCard>
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden pb-24 lg:pb-32 max-w-7xl mx-auto px-3 sm:px-6 pt-3 lg:pt-6 font-sans">
      {/* ── 1. UNIFIED HEADER + PRIMARY COLLECTION SWITCH ─────────────────── */}
      <div className="flex flex-col gap-4 mb-5 lg:mb-7 pb-4 lg:pb-5 border-b border-zinc-200/70 dark:border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                Revision Hub
              </h1>
              <AppleBadge variant={activeTab === "mistakes" ? "rose" : "emerald"} size="sm" dot>
                {activeTab === "mistakes"
                  ? `${errors.length} Mistakes`
                  : `${countsByTag.ALL || bookmarks.length} Saved`}
              </AppleBadge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {activeTab === "mistakes"
                ? `Conquer auto-logged mistakes and clear weak areas for ${resolvedExam || targetExam}.`
                : "Drill bookmarked traps, key formulas, and starred PYQs in one place."}
            </p>
          </div>

          {/* Action Controls: Flashcards + Practice & Clear + Timed Sprint */}
          <div className="flex items-center gap-2 flex-wrap">
            {hasAnyHindi && (
              <div className="inline-flex rounded-xl p-1 bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    language === "en"
                      ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("hi")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    language === "hi"
                      ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  हिं
                </button>
              </div>
            )}

            {activeListCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardMode((prev) => !prev);
                    setFlashcardIndex(0);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{flashcardMode ? "List View" : "Flashcards"}</span>
                </button>

                <Link href={practiceHref}>
                  <AppleButton
                    variant={activeTab === "mistakes" ? "danger" : "primary"}
                    size="md"
                    icon={
                      activeTab === "mistakes" ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    <span>
                      {activeTab === "mistakes"
                        ? `Practice & Clear (${activeListCount})`
                        : `Practice Saved (${activeListCount})`}
                    </span>
                  </AppleButton>
                </Link>

                <Link
                  href={timedSprintHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold transition-all shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                  <span>Timed CBT Sprint</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Segmented Toggle: Mistakes | Saved Bookmarks */}
        <div className="flex items-center justify-between gap-3">
          <AppleSegmentedControl
            options={[
              {
                id: "mistakes",
                label: "Mistakes (Auto-Logged)",
                shortLabel: "Mistakes",
                icon: <FileWarning className="w-3.5 h-3.5 text-rose-500" />,
                count: errors.length,
              },
              {
                id: "saved",
                label: "Saved Bookmarks",
                shortLabel: "Saved",
                icon: <Bookmark className="w-3.5 h-3.5 text-emerald-500" />,
                count: countsByTag.ALL || bookmarks.length,
              },
            ]}
            activeId={activeTab}
            onChange={handleTabSwitch}
            size="md"
          />
        </div>
      </div>

      {/* ── 2. FLASHCARD RAPID REVISION MODE (SHARED FOR BOTH TABS) ──────── */}
      {flashcardMode && activeFlashcardItems.length > 0 ? (
        (() => {
          const safeIdx = Math.min(flashcardIndex, activeFlashcardItems.length - 1);
          const item = activeFlashcardItems[safeIdx];
          const q = item.question;
          const isRevealed = Boolean(revealedFlashcard[q.id]);

          return (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500 px-1">
                <span>
                  Flashcard {safeIdx + 1} / {activeFlashcardItems.length}
                </span>
                <AppleBadge variant={activeTab === "mistakes" ? "rose" : "emerald"} size="sm">
                  {item.badgeLabel}
                </AppleBadge>
              </div>

              <AppleCard padding="lg" className="space-y-5">
                {item.note && (
                  <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-700 dark:text-purple-300 italic">
                    Note: {item.note}
                  </div>
                )}

                <div className="text-base text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                  <MathText
                    content={language === "hi" && q.text_hi ? q.text_hi : q.text}
                    imageUrls={q.imageUrls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {[
                    { label: "A", val: q.optA },
                    { label: "B", val: q.optB },
                    { label: "C", val: q.optC },
                    { label: "D", val: q.optD },
                    ...(q.optE ? [{ label: "E", val: q.optE }] : []),
                  ]
                    .filter((o) => Boolean(o.val))
                    .map((opt) => {
                      const isCorrect =
                        evaluateAnswerCorrectness(q, opt.label) ||
                        evaluateAnswerCorrectness(q, opt.val);
                      return (
                        <div
                          key={opt.label}
                          className={`p-3 rounded-xl border text-xs font-mono flex items-center gap-2 ${
                            isRevealed && isCorrect
                              ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold"
                              : "bg-zinc-50 dark:bg-white/[0.02] border-zinc-200/80 dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-black/[0.05] dark:bg-white/[0.05] flex items-center justify-center font-bold text-[10px] shrink-0">
                            {opt.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <MathText content={opt.val} />
                          </div>
                        </div>
                      );
                    })}
                </div>

                {isRevealed && (
                  <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
                    <UnifiedSolutionView
                      explanation={
                        explanations[q.id] ||
                        parseExplanation(q.aiExplanation) ||
                        (q.solutionHtml
                          ? { solutionHtml: q.solutionHtml }
                          : q.solution
                          ? { text: q.solution }
                          : null)
                      }
                      officialKey={{ label: q.correctAnswer }}
                      isCorrect={null}
                      isHealing={explainingId === q.id}
                      onRegenerate={() => handleExplain(q)}
                      showQuestionStatus={false}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedFlashcard((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] cursor-pointer"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{isRevealed ? "Hide Solution" : "Reveal Solution"}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <AppleButton
                      variant="secondary"
                      size="sm"
                      disabled={safeIdx === 0}
                      onClick={() => setFlashcardIndex((i) => Math.max(0, i - 1))}
                    >
                      ← Prev
                    </AppleButton>
                    <AppleButton
                      variant="primary"
                      size="sm"
                      disabled={safeIdx >= activeFlashcardItems.length - 1}
                      onClick={() =>
                        setFlashcardIndex((i) =>
                          Math.min(activeFlashcardItems.length - 1, i + 1)
                        )
                      }
                    >
                      Next →
                    </AppleButton>
                  </div>
                </div>
              </AppleCard>
            </div>
          );
        })()
      ) : activeTab === "mistakes" ? (
        /* ── 3A. MISTAKES VIEW ───────────────────────────────────────────── */
        errorsLoading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]"
              />
            ))}
          </div>
        ) : errors.length === 0 ? (
          <AppleCard variant="glass" padding="lg" className="max-w-md mx-auto my-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-500">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-1.5">
              Zero Active Mistakes in {resolvedExam || targetExam}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 leading-relaxed">
              Every mistake you re-solve correctly graduates out of this list automatically.
            </p>
            <Link href={`/library?exam=${encodeURIComponent(targetExam)}`}>
              <AppleButton variant="primary" size="md" iconRight={<ArrowUpRight className="w-3.5 h-3.5" />}>
                Practice {resolvedExam || targetExam} PYQs
              </AppleButton>
            </Link>
          </AppleCard>
        ) : (
          <>
            {/* Mobile Subject & Chapter Strips */}
            <div className="lg:hidden space-y-2 mb-4 ui-chrome">
              <div className="-mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubject("All");
                    setActiveChapter("All");
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                    activeSubject === "All"
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-xs"
                      : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  All ({errors.length})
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
                      onClick={() => {
                        setActiveSubject(subj);
                        setActiveChapter("All");
                      }}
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Desktop Subject & Chapter Filter Rail */}
              <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 min-w-0 space-y-4 lg:sticky lg:top-6">
                <AppleCard padding="sm" className="space-y-1">
                  <div className="px-2 pt-1 pb-2">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                      Subjects
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubject("All");
                      setActiveChapter("All");
                    }}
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
                        onClick={() => {
                          setActiveSubject(subj);
                          setActiveChapter("All");
                        }}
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
                            count > 0
                              ? "font-semibold text-rose-500 dark:text-rose-400"
                              : "opacity-40"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </AppleCard>

                {chaptersWithMistakes.length > 0 && (
                  <AppleCard padding="sm" className="space-y-2">
                    <div className="px-2 pt-1 flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                        Chapters
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {chaptersWithMistakes.length} with errors
                      </span>
                    </div>

                    {chaptersWithMistakes.length > 5 && (
                      <div className="relative px-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          type="text"
                          placeholder="Search chapter..."
                          value={chapterSearch}
                          onChange={(e) => setChapterSearch(e.target.value)}
                          className="w-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] rounded-lg pl-7 pr-6 py-1 text-xs text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 outline-none"
                        />
                        {chapterSearch && (
                          <button
                            type="button"
                            onClick={() => setChapterSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="max-h-80 overflow-y-auto space-y-0.5 pr-0.5">
                      <button
                        type="button"
                        onClick={() => setActiveChapter("All")}
                        className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left text-xs transition-colors cursor-pointer ${
                          activeChapter === "All"
                            ? "bg-zinc-100 dark:bg-white/[0.08] text-zinc-950 dark:text-white font-semibold"
                            : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                        }`}
                      >
                        <span className="truncate">All Chapters</span>
                      </button>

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
                                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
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

              {/* Right Question Feed */}
              <main className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-4">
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
                      ({filteredErrors.length})
                    </span>
                  </div>

                  {activeChapter !== "All" && (
                    <button
                      type="button"
                      onClick={() => setActiveChapter("All")}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white px-2 py-0.5 rounded-md cursor-pointer shrink-0"
                    >
                      <span>Reset</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Mistake Cause Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {["All", "Silly Mistake", "Concept Gap", "Time Pressure", "Guessed"].map(
                    (tag) => {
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
                              : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                          }`}
                        >
                          {tag === "All" ? "All Mistake Types" : `${tag} (${count})`}
                        </button>
                      );
                    }
                  )}
                </div>

                {filteredErrors.length === 0 ? (
                  <AppleCard padding="lg" className="text-center py-12">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                      No mistakes match this filter
                    </p>
                    <AppleButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setActiveSubject("All");
                        setActiveChapter("All");
                        setActiveMistakeTag("All");
                      }}
                    >
                      Show All Mistakes
                    </AppleButton>
                  </AppleCard>
                ) : (
                  <div className="space-y-4">
                    {filteredErrors.map((log) =>
                      renderUnifiedQuestionCard(log.question, {
                        attemptedAt: log.attempt?.createdAt || log.createdAt,
                        isMistakeCard: true,
                      })
                    )}
                  </div>
                )}
              </main>
            </div>
          </>
        )
      ) : (
        /* ── 3B. SAVED BOOKMARKS VIEW ────────────────────────────────────── */
        <div className="space-y-4">
          {/* Bookmark Tag Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar ui-chrome">
            <button
              type="button"
              onClick={() => setActiveBookmarkTag("ALL")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap border cursor-pointer ${
                activeBookmarkTag === "ALL"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent font-bold shadow-xs"
                  : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
              }`}
            >
              <span>All Saved</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/[0.06] dark:bg-white/10">
                {countsByTag.ALL || 0}
              </span>
            </button>

            {(Object.keys(TAG_METADATA) as BookmarkTag[]).map((tKey) => {
              const meta = TAG_METADATA[tKey];
              const Icon = meta.icon;
              const count = countsByTag[tKey] || 0;
              const isSelected = activeBookmarkTag === tKey;

              return (
                <button
                  key={tKey}
                  type="button"
                  onClick={() => setActiveBookmarkTag(tKey)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap border cursor-pointer ${
                    isSelected
                      ? `${meta.bg} ${meta.color} ${meta.border} font-bold shadow-xs`
                      : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-white/[0.08]"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                  <span>{meta.label}</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/[0.04] dark:bg-white/[0.06]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Chapter Notebooks Strip */}
          {chapterNotebooks.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar ui-chrome">
              <button
                type="button"
                onClick={() => setSavedChapterFilter("ALL")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0 ${
                  savedChapterFilter === "ALL" || savedChapterFilter === "All"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08]"
                }`}
              >
                All Chapters ({bookmarks.length})
              </button>
              {chapterNotebooks.map((nb) => {
                const active = savedChapterFilter === nb.name;
                return (
                  <button
                    key={`nb-${nb.name}`}
                    type="button"
                    onClick={() => setSavedChapterFilter(active ? "ALL" : nb.name)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0 ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.08]"
                    }`}
                  >
                    {nb.name} ({nb.count})
                  </button>
                );
              })}
            </div>
          )}

          {bookmarksLoading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]"
                />
              ))}
            </div>
          ) : filteredBookmarks.length === 0 ? (
            <AppleCard variant="glass" padding="lg" className="max-w-md mx-auto my-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto mb-4 text-purple-500">
                <Bookmark className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1.5">
                No Saved Questions Yet
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6 leading-relaxed">
                Tap the bookmark icon on any question during practice or mock review to save tricky formulas and traps here.
              </p>
              <Link href={`/library?exam=${encodeURIComponent(targetExam)}`}>
                <AppleButton variant="primary" size="md" iconRight={<ArrowRight className="w-3.5 h-3.5" />}>
                  Explore Question Library
                </AppleButton>
              </Link>
            </AppleCard>
          ) : (
            <div className="space-y-4">
              {filteredBookmarks.map((b) =>
                renderUnifiedQuestionCard(b.question, {
                  attemptedAt: (b as any).createdAt || null,
                  isMistakeCard: false,
                  bookmarkMeta: { tag: b.tag, notes: b.notes },
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
