"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import {
  INDIC_LANGUAGES,
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  getCachedBilingualQuestion,
  translateQuestionOnDemand,
  type BilingualTranslatedQuestion,
} from "@/lib/ai/useBilingualPaper";
import { getErrorLog } from "@/actions/errorLog";
import {
  getUserBookmarksAction,
  type BookmarkWithDetails,
} from "@/actions/bookmarks";
import { BookmarkTag } from "@prisma/client";
import MathText from "@/components/MathText";
import BookmarkButton, { TAG_METADATA } from "@/components/BookmarkButton";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import OralExaminerOverlay from "@/components/ai/OralExaminerOverlay";
import { parseExplanation } from "@/lib/hintEngine";
import { evaluateAnswerCorrectness, normalizeOfficialKey } from "@/lib/examUtils";
import { parseBoardRubric } from "@/lib/boardExam";
import {
  getSpacedReviewBadgeMeta,
  getSpacedReviewMap,
  recordSpacedReviewOutcome,
  type SpacedReviewEntry,
} from "@/lib/learningEngine";

function formatCleanOfficialKey(q: any): string {
  const raw = typeof q?.correctAnswer === "string" ? q.correctAnswer.trim() : "";
  if (!raw) return "";
  if (raw.startsWith("{")) {
    const parsed = parseBoardRubric(raw);
    if (parsed.topperModelAnswer && !parsed.topperModelAnswer.startsWith("{")) {
      return parsed.topperModelAnswer;
    }
    try {
      const obj = JSON.parse(raw);
      return String(obj.modelAnswer || obj.topperModelAnswer || obj.answer || "See official marking scheme below");
    } catch {
      return "See official marking scheme below";
    }
  }
  const normalized = normalizeOfficialKey(raw, [q?.optA, q?.optB, q?.optC, q?.optD, q?.optE]);
  return normalized.letter
    ? normalized.detail
      ? `Option ${normalized.letter} (${normalized.detail})`
      : `Option ${normalized.letter}`
    : normalized.label || raw;
}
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
  Loader2,
  Mic,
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
  const [revLang, setRevLangState] = useState<TutorLanguage>("English");
  const [revTranslations, setRevTranslations] = useState<
    Record<string, BilingualTranslatedQuestion>
  >({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [flashcardMode, setFlashcardMode] = useState<boolean>(false);
  const [oralVivaOpen, setOralVivaOpen] = useState<boolean>(false);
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
  const [spacedReviewMap, setSpacedReviewMap] = useState<
    Record<string, SpacedReviewEntry>
  >({});
  const [spacedFilter, setSpacedFilter] = useState<"ALL" | "DUE" | "MASTERED">(
    "ALL"
  );

  // Saved Bookmarks state
  const [bookmarksLoading, setBookmarksLoading] = useState<boolean>(true);
  const [bookmarks, setBookmarks] = useState<BookmarkWithDetails[]>([]);
  const [countsByTag, setCountsByTag] = useState<Record<string, number>>({});
  const [activeBookmarkTag, setActiveBookmarkTag] = useState<BookmarkTag | "ALL">("ALL");
  const [savedChapterFilter, setSavedChapterFilter] = useState<string>("ALL");

  // Shared solution expansion & AI auto-heal state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedHistoryCount, setExpandedHistoryCount] = useState<number>(0);
  const [planTaskCompletedLocal, setPlanTaskCompletedLocal] = useState<boolean>(false);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});

  // Hydrate URL query parameters, language preference & local mistake tags on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedQlang = localStorage.getItem("pp_question_lang");
      if (savedQlang === "hi" || savedQlang === "Hindi") {
        setLanguage("hi");
      } else if (savedQlang === "en" || savedQlang === "English") {
        setLanguage("en");
      }
      const rawTags = localStorage.getItem("prepplatform_mistake_tags_v1");
      if (rawTags) setMistakeTags(JSON.parse(rawTags));
      setSpacedReviewMap(getSpacedReviewMap());

      const params = new URLSearchParams(window.location.search);
      if (params.get("due") === "1") {
        setActiveTab("mistakes");
        setSpacedFilter("DUE");
      }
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
    setSpacedFilter("ALL");
    setChapterSearch("");
    setSavedChapterFilter("ALL");
  }, [targetExam]);

  const handleGradeSpacedReview = (q: any, isCorrect: boolean) => {
    if (!q?.id) return;
    recordSpacedReviewOutcome({
      questionId: q.id,
      examName: resolvedExam || targetExam,
      chapterName: q.chapter?.name || "General",
      isCorrect,
      timeSpentSec: 40,
      idealTimeSec: 60,
      initialImmediateDue: false,
      forceTrackIfNew: true,
    });
    setSpacedReviewMap(getSpacedReviewMap());
  };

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

  // 2. Load Saved Bookmarks (scoped to targetExam!)
  const loadBookmarks = async (
    tagFilter: BookmarkTag | "ALL",
    overrideUserId?: string,
    examScope?: string
  ) => {
    const resolvedId = overrideUserId || activeUserId;
    if (!resolvedId) return;
    setBookmarksLoading(true);
    try {
      const res = await getUserBookmarksAction({
        userId: resolvedId,
        tagFilter,
        targetExam: examScope ?? targetExam,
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
      loadBookmarks(activeBookmarkTag, activeUserId, targetExam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, userLoading, activeBookmarkTag, targetExam]);

  // Auto-complete Study Plan REVISION block once student reviews >= 2 flashcards or >= 2 inline solutions!
  useEffect(() => {
    if (!incomingPlanTaskId || !activeUserId || planTaskCompletedLocal) return;
    const revealedCount = Object.values(revealedFlashcard).filter(Boolean).length;
    if (revealedCount >= 2 || expandedHistoryCount >= 2) {
      setPlanTaskCompletedLocal(true);
      fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          taskId: incomingPlanTaskId,
          completed: true,
          guestId: activeUserId,
        }),
      }).catch(() => {});
    }
  }, [
    incomingPlanTaskId,
    activeUserId,
    planTaskCompletedLocal,
    revealedFlashcard,
    expandedHistoryCount,
  ]);

  const handleExplain = async (question: any, force = false) => {
    const qId = question.id;
    if (!force && explanations[qId]) return;

    setExplainingId(qId);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          questionId: qId,
          force,
          guestId: activeUserId || undefined,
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

  const spacedCounts = useMemo(() => {
    let due = 0;
    let mastered = 0;
    const now = Date.now();
    for (const e of errors) {
      const qId = e?.question?.id;
      if (!qId) continue;
      const meta = getSpacedReviewBadgeMeta(spacedReviewMap[qId], now);
      if (meta.isDue) due += 1;
      if (meta.isMastered) mastered += 1;
    }
    return { due, mastered };
  }, [errors, spacedReviewMap]);

  const filteredErrors = useMemo(() => {
    const now = Date.now();
    return errors.filter((e) => {
      const subj = e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed";
      const chName = e.question.chapter?.name || "General";
      if (activeSubject !== "All" && subj !== activeSubject) return false;
      if (activeChapter !== "All" && chName !== activeChapter) return false;
      if (activeMistakeTag !== "All" && mistakeTags[e.question.id] !== activeMistakeTag) {
        return false;
      }
      if (spacedFilter !== "ALL") {
        const meta = getSpacedReviewBadgeMeta(
          spacedReviewMap[e.question.id],
          now
        );
        if (spacedFilter === "DUE" && !meta.isDue) return false;
        if (spacedFilter === "MASTERED" && !meta.isMastered) return false;
      }
      return true;
    });
  }, [
    errors,
    activeSubject,
    activeChapter,
    activeMistakeTag,
    mistakeTags,
    spacedFilter,
    spacedReviewMap,
  ]);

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
  }, [
    activeTab,
    activeSubject,
    activeChapter,
    activeMistakeTag,
    spacedFilter,
    savedChapterFilter,
    activeBookmarkTag,
  ]);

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

  // Hydrate saved student language preference on mount
  useEffect(() => {
    const saved = getSavedTutorLanguage();
    if (saved && saved !== "English") {
      setRevLangState(saved);
      setLanguage(saved === "Hindi" ? "hi" : "en");
    }
  }, []);

  const handleSetRevLang = useCallback((next: TutorLanguage) => {
    setRevLangState(next);
    setSavedTutorLanguage(next);
    setLanguage(next === "Hindi" ? "hi" : "en");
  }, []);

  const ensureRevisionQuestionTranslated = useCallback(
    async (q: any, lang: TutorLanguage, showSpinner: boolean) => {
      if (!q?.id || !q?.text || lang === "English") return;
      const key = `${q.id}:${lang}`;
      const syncHit = getCachedBilingualQuestion(q, lang);
      if (syncHit) {
        setRevTranslations((prev) =>
          prev[key] ? prev : { ...prev, [key]: syncHit }
        );
        return;
      }
      if (showSpinner) {
        setTranslatingIds((prev) => ({ ...prev, [key]: true }));
      }
      try {
        const fetched = await translateQuestionOnDemand(q, lang, activeUserId);
        if (fetched) {
          setRevTranslations((prev) => ({ ...prev, [key]: fetched }));
        }
      } finally {
        if (showSpinner) {
          setTranslatingIds((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          });
        }
      }
    },
    [activeUserId]
  );

  // Auto-translate active flashcard (+ prefetch next) OR top 3 visible list cards when language != English
  useEffect(() => {
    if (revLang === "English") return;
    if (flashcardMode && activeFlashcardItems.length > 0) {
      const idx = Math.min(flashcardIndex, activeFlashcardItems.length - 1);
      const curr = activeFlashcardItems[idx]?.question;
      const next = activeFlashcardItems[idx + 1]?.question;
      if (curr) void ensureRevisionQuestionTranslated(curr, revLang, true);
      if (next) void ensureRevisionQuestionTranslated(next, revLang, false);
      return;
    }
    const topQuestions =
      activeTab === "mistakes"
        ? filteredErrors.slice(0, 3).map((e) => e.question)
        : filteredBookmarks.slice(0, 3).map((b) => b.question);
    topQuestions.forEach((q) => {
      if (q) void ensureRevisionQuestionTranslated(q, revLang, true);
    });
  }, [
    revLang,
    flashcardMode,
    flashcardIndex,
    activeFlashcardItems,
    activeTab,
    filteredErrors,
    filteredBookmarks,
    ensureRevisionQuestionTranslated,
  ]);

  const practiceHref =
    activeTab === "mistakes"
      ? `/exam?mode=reattempt&source=error-log&filter=incorrect&exam=${encodeURIComponent(
          targetExam
        )}${activeSubject !== "All" ? `&subject=${encodeURIComponent(activeSubject)}` : ""}${
          activeChapter !== "All" ? `&chapter=${encodeURIComponent(activeChapter)}` : ""
        }${incomingPlanTaskId ? `&planTaskId=${encodeURIComponent(incomingPlanTaskId)}` : ""}`
      : `/exam?mode=revision&tag=${activeBookmarkTag}&exam=${encodeURIComponent(targetExam)}${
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
      : `/exam?mode=revision&timed=1&tag=${activeBookmarkTag}&exam=${encodeURIComponent(
          targetExam
        )}${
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
    const transKey = `${q.id}:${revLang}`;
    const cardTranslation =
      revLang === "English"
        ? null
        : revTranslations[transKey] || getCachedBilingualQuestion(q, revLang);
    const isCardTranslating = Boolean(translatingIds[transKey]);
    const qText =
      cardTranslation?.questionText ||
      (language === "hi" && q.text_hi ? q.text_hi : q.text);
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

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {options.isMistakeCard &&
              (() => {
                const srMeta = getSpacedReviewBadgeMeta(spacedReviewMap[q.id]);
                return (
                  <AppleBadge
                    variant={
                      srMeta.isMastered
                        ? "emerald"
                        : srMeta.isDue
                        ? "sky"
                        : "neutral"
                    }
                    size="sm"
                  >
                    {srMeta.label}
                  </AppleBadge>
                );
              })()}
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

        {/* Question Text (13-language capable + 1-tap on-demand card convert) */}
        {revLang !== "English" && !cardTranslation && (
          <div className="mb-2.5 flex items-center">
            <button
              type="button"
              disabled={isCardTranslating}
              onClick={() => void ensureRevisionQuestionTranslated(q, revLang, true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isCardTranslating ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <Globe className="w-3 h-3 shrink-0" />
              )}
              <span>
                {isCardTranslating
                  ? `Translating to ${revLang}...`
                  : `Translate to ${revLang}`}
              </span>
            </button>
          </div>
        )}
        {cardTranslation ? (
          <div className="mb-4 space-y-2">
            <MathText
              content={cardTranslation.questionText}
              imageUrls={q.imageUrls}
              className="text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed"
            />
            <MathText
              content={q.text}
              imageUrls={[]}
              className="text-[12.5px] text-zinc-500 dark:text-zinc-400 leading-relaxed border-l-2 border-emerald-500/35 pl-2.5"
            />
          </div>
        ) : (
          <MathText
            content={qText}
            imageUrls={q.imageUrls}
            className="text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 font-normal leading-relaxed mb-4"
          />
        )}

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
                href={`/tutor?questionId=${encodeURIComponent(
                  q.id
                )}&lang=${encodeURIComponent(revLang)}&autoExplain=1`}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline px-2 py-1"
              >
                Ask Tutor →
              </Link>
              <AppleButton
                variant={isExpanded ? "primary" : "secondary"}
                size="sm"
                onClick={() => {
                  setExpandedId((prev) => {
                    const next = prev === q.id ? null : q.id;
                    if (next) setExpandedHistoryCount((c) => c + 1);
                    return next;
                  });
                }}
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
                  content={formatCleanOfficialKey(q)}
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
              officialKey={{ label: formatCleanOfficialKey(q) }}
              isCorrect={options.isMistakeCard ? false : null}
              isHealing={isCurrentlyExplaining}
              onRegenerate={() => handleExplain(q, true)}
              preferredLanguage={revLang}
              onLanguageChange={handleSetRevLang}
              showQuestionStatus={false}
            />

            {options.isMistakeCard && (
              <div className="pt-2.5 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  1–3–7d Spaced Memory Check:
                </span>
                <div className="flex items-center gap-2">
                  <AppleButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleGradeSpacedReview(q, false)}
                  >
                    Repeat Tomorrow (Box 1)
                  </AppleButton>
                  <AppleButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleGradeSpacedReview(q, true)}
                  >
                    ✓ Got It (Advance Box)
                  </AppleButton>
                </div>
              </div>
            )}
          </div>
        )}
      </AppleCard>
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden pb-24 lg:pb-32 max-w-4xl mx-auto py-1 font-sans">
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

          {/* Action Controls: 13-Language Switcher + Flashcards + Practice & Clear + Timed Sprint */}
          <div className="flex items-center gap-2 flex-wrap">
            <label
              title="Convert revision questions into any of 13 languages"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                revLang !== "English"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
                  : "bg-zinc-100 dark:bg-white/[0.05] border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200"
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <select
                aria-label="Select revision question language"
                value={revLang}
                onChange={(e) => handleSetRevLang(e.target.value as TutorLanguage)}
                className="bg-transparent focus:outline-none cursor-pointer text-xs font-semibold"
              >
                {INDIC_LANGUAGES.map((l) => (
                  <option
                    key={l.id}
                    value={l.id}
                    className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                  >
                    {l.fullLabel}
                  </option>
                ))}
              </select>
              <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 leading-none">
                New
              </span>
            </label>

            <button
              type="button"
              onClick={() => setOralVivaOpen(true)}
              title="Start a hands-free 5-PYQ spoken Oral Viva in your selected language"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>Oral Viva</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-emerald-500/20 leading-none">
                New
              </span>
            </button>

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
          const fcKey = `${q.id}:${revLang}`;
          const fcTranslation =
            revLang === "English"
              ? null
              : revTranslations[fcKey] || getCachedBilingualQuestion(q, revLang);
          const isFcTranslating = Boolean(translatingIds[fcKey]);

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

                {isFcTranslating && !fcTranslation && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Translating flashcard to {revLang}...</span>
                  </div>
                )}

                {fcTranslation ? (
                  <div className="space-y-2">
                    <div className="text-base text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                      <MathText
                        content={fcTranslation.questionText}
                        imageUrls={q.imageUrls}
                      />
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed border-l-2 border-emerald-500/35 pl-2.5">
                      <MathText content={q.text} imageUrls={[]} />
                    </div>
                  </div>
                ) : (
                  <div className="text-base text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                    <MathText
                      content={language === "hi" && q.text_hi ? q.text_hi : q.text}
                      imageUrls={q.imageUrls}
                    />
                  </div>
                )}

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
                      const translatedOpt =
                        fcTranslation?.options?.find(
                          (x) => x.label.toUpperCase() === opt.label
                        )?.text || opt.val;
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
                            <MathText content={translatedOpt} />
                          </div>
                        </div>
                      );
                    })}
                </div>

                {isRevealed && (
                  <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-3">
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
                      officialKey={{ label: formatCleanOfficialKey(q) }}
                      isCorrect={null}
                      isHealing={explainingId === q.id}
                      onRegenerate={() => handleExplain(q, true)}
                      preferredLanguage={revLang}
                      onLanguageChange={handleSetRevLang}
                      showQuestionStatus={false}
                    />
                    {activeTab === "mistakes" && (
                      <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          1–3–7d Memory Lock:
                        </span>
                        <div className="flex items-center gap-2">
                          <AppleButton
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              handleGradeSpacedReview(q, false);
                              if (safeIdx < activeFlashcardItems.length - 1) {
                                setFlashcardIndex((i) => i + 1);
                              }
                            }}
                          >
                            Repeat (Box 1)
                          </AppleButton>
                          <AppleButton
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              handleGradeSpacedReview(q, true);
                              if (safeIdx < activeFlashcardItems.length - 1) {
                                setFlashcardIndex((i) => i + 1);
                              }
                            }}
                          >
                            ✓ Got It (Advance Box)
                          </AppleButton>
                        </div>
                      </div>
                    )}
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
            {/* 1-3-7 Day Spaced Memory Queue Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-3">
              {[
                {
                  id: "ALL" as const,
                  label: `All Mistakes (${errors.length})`,
                },
                {
                  id: "DUE" as const,
                  label: `🔔 Due Today (${spacedCounts.due}) • New`,
                },
                {
                  id: "MASTERED" as const,
                  label: `🏆 Mastered (${spacedCounts.mastered})`,
                },
              ].map((pill) => {
                const active = spacedFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setSpacedFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                      active
                        ? pill.id === "DUE"
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                          : "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-2xs"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Unified Subject & Chapter Filter Strips (Mobile & Desktop Parity) */}
            <div className="space-y-2 mb-4 ui-chrome">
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

            <div className="w-full">
              {/* Unified Question Feed */}
              <main className="min-w-0 space-y-4">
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
                        setSpacedFilter("ALL");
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

      <OralExaminerOverlay
        isOpen={oralVivaOpen}
        onClose={() => {
          setOralVivaOpen(false);
          setSpacedReviewMap(getSpacedReviewMap());
        }}
        targetExam={resolvedExam || targetExam}
        guestId={activeUserId}
        language={revLang}
        onLanguageChange={(nextLang) => handleSetRevLang(nextLang)}
        priorityQuestionIds={
          activeTab === "mistakes"
            ? filteredErrors.map((e) => e.question?.id).filter(Boolean)
            : filteredBookmarks.map((b) => b.question?.id).filter(Boolean)
        }
        topicOverride={
          activeTab === "mistakes" && activeChapter !== "All"
            ? activeChapter
            : undefined
        }
        onReviewUpdated={() => setSpacedReviewMap(getSpacedReviewMap())}
      />
    </div>
  );
}
