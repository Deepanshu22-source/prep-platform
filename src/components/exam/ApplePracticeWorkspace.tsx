"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, animate } from "framer-motion";
import confetti from "canvas-confetti";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import { cleanShiftLabel, normalizeOfficialKey, evaluateAnswerCorrectness } from "@/lib/examUtils";
import {
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Sparkles,
  CheckCircle2,
  XCircle,
  Layers,
  ArrowRight,
  BookOpen,
  Calendar,
  X,
  Lightbulb,
  Share2,
  Maximize2,
  Check,
  Clock,
  Eye,
  EyeOff,
  Globe,
  Mic,
  Volume2,
  Square,
  RefreshCw,
} from "lucide-react";
import TwoWayVoiceSheet from "@/components/ai/TwoWayVoiceSheet";
import InlineAskTutorSheet from "@/components/ai/InlineAskTutorSheet";
import {
  INDIC_LANGUAGES,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { speakVernacularText, stopActiveSpeech } from "@/lib/ai/speechClient";
import { useBilingualPaper } from "@/lib/ai/useBilingualPaper";
import {
  autoDiagnoseMistake,
  getMasteryActionAdvice,
  getTopicMasteryRecord,
  recordObservedTopicAttempt,
  selectTargetedRecoveryQuestions,
  type AutoDiagnosisResult,
  type TopicMasteryRecord,
} from "@/lib/learningEngine";
import { Target, TrendingUp } from "lucide-react";

interface QuestionTelemetry {
  questionId: string;
  timeSpent: number;
  swaps: number;
  visits: number;
  selectedOption: string | null;
  isCorrect: boolean;
  isMarkedReview: boolean;
  status: "UNATTEMPTED" | "ATTEMPTED" | "REVIEW" | "NOT_VISITED";
}

interface ApplePracticeWorkspaceProps {
  questions: any[];
  currentIndex: number;
  telemetry: Record<string, QuestionTelemetry>;
  onSelectOption: (option: string) => void;
  onNavigate: (index: number) => void;
  onClearResponse: () => void;
  onSubmit: () => void;
  onExit: () => void;
  onFlushProgress?: () => Promise<void> | void;
  examTitle: string;
  targetExam: string;
  totalSeconds: number;
  language: "en" | "hi";
  setLanguage: (lang: "en" | "hi") => void;
  paperMode: boolean;
  togglePaperMode: () => void;
  drillExplanations: Record<string, boolean>;
  toggleDrillExplanation: (qId: string) => void;
  isBoardExamActive: boolean;
  sessionToken: string;
  totalAvailableQuestions?: number;
  currentOffset?: number;
  sprintSize?: number;
  chapterId?: string;
}

import { getQuestionHint, parseExplanation, QuestionHint, isPlaceholderExplanation, isPlaceholderHint } from "@/lib/hintEngine";
import { StructuredHintView } from "@/components/exam/StructuredHintView";
import { Loader2, Zap, AlertTriangle } from "lucide-react";
import { AppleButton, AppleCard, AppleModal } from "@/components/ui";
import { triggerHaptic } from "@/lib/haptics";

function parseSubjectiveAnswer(raw?: string | null): {
  isStructured: boolean;
  modelAnswer: string;
  valuePoints: string[];
} {
  if (!raw || typeof raw !== "string") {
    return { isStructured: false, modelAnswer: "", valuePoints: [] };
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") {
        const modelAnswer =
          parsed.topperModelAnswer ||
          parsed.modelAnswer ||
          parsed.answer ||
          parsed.summary ||
          "";
        const rawPoints = Array.isArray(parsed.valuePoints)
          ? parsed.valuePoints
          : Array.isArray(parsed.markingPoints)
          ? parsed.markingPoints
          : [];
        const valuePoints = rawPoints
          .map((v: any) => {
            if (typeof v === "string") return v;
            if (v && typeof v === "object") {
              const text =
                v.point ||
                v.text ||
                v.description ||
                v.value ||
                v.label ||
                v.title ||
                Object.values(v).find((val) => typeof val === "string") ||
                "";
              const marks = v.marks ?? v.mark ?? v.weightage;
              if (!text) return "";
              return marks !== undefined && marks !== null && marks !== ""
                ? `${text} *(${marks} ${Number(marks) === 1 ? "mark" : "marks"})*`
                : String(text);
            }
            return "";
          })
          .filter(Boolean);
        if (modelAnswer || valuePoints.length > 0) {
          return { isStructured: true, modelAnswer: String(modelAnswer), valuePoints };
        }
      }
    } catch {}
  }
  return { isStructured: false, modelAnswer: raw, valuePoints: [] };
}

function getOfficialKeyDisplay(activeQuestion: any, options: string[]) {
  if (!activeQuestion) return { label: "", letter: null, detail: null };
  const subj = parseSubjectiveAnswer(activeQuestion.correctAnswer);
  if (subj.isStructured) {
    return { label: "Official CBSE Marking Scheme", letter: null, detail: null };
  }
  const res = normalizeOfficialKey(activeQuestion.correctAnswer, options);
  if (res.label) return res;
  const raw = String(activeQuestion.correctAnswer || "");
  return { label: raw.length > 80 ? `${raw.slice(0, 77)}...` : raw, letter: null, detail: null };
}

const renderExplanationContent = (
  activeQuestion: any,
  options: string[],
  targetExam: string,
  healed?: any,
  isHealing?: boolean,
  onGenerate?: (questionId: string, force?: boolean) => void,
  isCorrect?: boolean | null,
  onToggleHide?: () => void,
  preferredLanguage?: TutorLanguage,
  onLanguageChange?: (lang: TutorLanguage) => void,
  onAskTutor?: () => void
) => {
  const parsed = healed || parseExplanation(activeQuestion?.aiExplanation);
  const officialKey = getOfficialKeyDisplay(activeQuestion, options);

  return (
    <UnifiedSolutionView
      explanation={parsed || (activeQuestion?.explanation ? { text: activeQuestion.explanation } : null)}
      officialKey={officialKey}
      isCorrect={isCorrect}
      isHealing={isHealing}
      onRegenerate={onGenerate ? () => onGenerate(activeQuestion.id, true) : undefined}
      onToggleHide={onToggleHide}
      onAskTutor={onAskTutor}
      preferredLanguage={preferredLanguage}
      onLanguageChange={onLanguageChange}
      showQuestionStatus={isCorrect !== undefined && isCorrect !== null}
    />
  );
};











export default function ApplePracticeWorkspace({
  questions,
  currentIndex,
  telemetry,
  onSelectOption,
  onNavigate,
  onClearResponse,
  onSubmit,
  onExit,
  onFlushProgress,
  examTitle,
  targetExam,
  totalSeconds,
  language,
  setLanguage,
  paperMode,
  togglePaperMode,
  drillExplanations,
  toggleDrillExplanation,
  isBoardExamActive,
  sessionToken,
  totalAvailableQuestions = 0,
  currentOffset = 0,
  sprintSize = 25,
  chapterId = "",
}: ApplePracticeWorkspaceProps) {
  const router = useRouter();
  const [showPaletteDrawer, setShowPaletteDrawer] = useState(false);
  const [showSprintCelebration, setShowSprintCelebration] = useState(false);
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});
  const [dynamicHints, setDynamicHints] = useState<Record<string, QuestionHint>>({});
  const [revealedStrategy, setRevealedStrategy] = useState<Record<string, boolean>>({});
  const [hintLoading, setHintLoading] = useState<Record<string, boolean>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [healedExplanations, setHealedExplanations] = useState<Record<string, any>>({});
  const [healingLoading, setHealingLoading] = useState<Record<string, boolean>>({});
  const healingAttemptedRef = useRef<Record<string, boolean>>({});
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [voiceDoubtOpen, setVoiceDoubtOpen] = useState(false);
  const [askTutorOpen, setAskTutorOpen] = useState(false);
  const [readingQuestionId, setReadingQuestionId] = useState<string | null>(null);
  const {
    paperLang,
    setPaperLang,
    translating: translatingPaper,
    translationFailed,
    retryActiveQuestion,
    activeTranslation,
  } = useBilingualPaper({ questions, currentIndex });

  // Keep native `language` ("hi" | "en") aligned when `paperLang` auto-hydrates from saved preference
  useEffect(() => {
    setLanguage(paperLang === "Hindi" ? "hi" : "en");
  }, [paperLang, setLanguage]);
  const [subjectiveRevealed, setSubjectiveRevealed] = useState<Record<string, boolean>>({});
  const [subjectiveTranslations, setSubjectiveTranslations] = useState<
    Record<string, { modelAnswer: string; valuePoints: string[] }>
  >({});
  const [subjectiveTranslating, setSubjectiveTranslating] = useState<
    Record<string, boolean>
  >({});
  const [mistakeTags, setMistakeTags] = useState<Record<string, string>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("prepplatform_mistake_tags_v1");
        return saved ? JSON.parse(saved) : {};
      } catch {}
    }
    return {};
  });
  const [autoDiagnoses, setAutoDiagnoses] = useState<
    Record<string, AutoDiagnosisResult>
  >({});
  const [manualTagOverrides, setManualTagOverrides] = useState<
    Record<string, boolean>
  >({});
  const [topicMastery, setTopicMastery] = useState<TopicMasteryRecord | null>(
    null
  );
  const [recoveryDrill, setRecoveryDrill] = useState<{
    indices: number[];
    step: number;
    chapterLabel: string;
    reasonLabel: string;
    baselineMasteryPct: number;
  } | null>(null);

  const handleSelectMistakeTag = (questionId: string, tag: string) => {
    triggerHaptic("light");
    setManualTagOverrides((prev) => ({ ...prev, [questionId]: true }));
    setMistakeTags((prev) => {
      const next = { ...prev, [questionId]: prev[questionId] === tag ? "" : tag };
      if (!next[questionId]) delete next[questionId];
      try {
        localStorage.setItem("prepplatform_mistake_tags_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const stripRef = useRef<HTMLDivElement | null>(null);

  // Per-Question Stopwatch (Marks App style live speed tracker)
  const [questionSeconds, setQuestionSeconds] = useState(0);

  useEffect(() => {
    setQuestionSeconds(0);
    stopActiveSpeech();
    setReadingQuestionId(null);
    const timer = setInterval(() => {
      setQuestionSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [currentIndex]);

  // Directional card animation + live finger-tracking horizontal swipe between questions
  const prevIndexRef = useRef<number>(currentIndex);
  const slideDir =
    currentIndex > prevIndexRef.current
      ? "next"
      : currentIndex < prevIndexRef.current
      ? "prev"
      : "none";

  useEffect(() => {
    prevIndexRef.current = currentIndex;
    const stripEl = stripRef.current;
    if (stripEl) {
      const activePill = stripEl.querySelector<HTMLElement>(`[data-q-strip-idx="${currentIndex}"]`);
      activePill?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [currentIndex]);

  const dragX = useMotionValue(0);
  const swipeStartRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);

  const handleQuestionTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1 || showPaletteDrawer || showSprintCelebration) {
      swipeStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        "input, textarea, .katex-display, .no-scrollbar, [data-no-swipe='true']"
      )
    ) {
      swipeStartRef.current = null;
      return;
    }
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      locked: null,
    };
  };

  const handleQuestionTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    if (!start || e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;

    if (start.locked === null && Math.hypot(dx, dy) > 10) {
      start.locked = Math.abs(dx) > Math.abs(dy) * 1.25 ? "h" : "v";
    }

    if (start.locked === "h") {
      const atStart = currentIndex === 0 && dx > 0;
      const atEnd = currentIndex >= questions.length - 1 && dx < 0;
      dragX.set(atStart || atEnd ? dx * 0.22 : dx * 0.85);
    }
  };

  const handleQuestionTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) {
      animate(dragX, 0, { type: "spring", stiffness: 420, damping: 34 });
      return;
    }
    if (typeof window !== "undefined" && window.getSelection()?.toString()) {
      animate(dragX, 0, { type: "spring", stiffness: 420, damping: 34 });
      return;
    }

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (start.locked === "h" || (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.5)) {
      if (dx < -62 && currentIndex < questions.length - 1) {
        triggerHaptic("light");
        dragX.set(0);
        onNavigate(currentIndex + 1);
        return;
      } else if (dx > 62 && currentIndex > 0) {
        triggerHaptic("light");
        dragX.set(0);
        onNavigate(currentIndex - 1);
        return;
      }
    }
    animate(dragX, 0, { type: "spring", stiffness: 420, damping: 34 });
  };

  const loadAiHintIfNeeded = async (
    qId: string,
    targetLang: TutorLanguage = paperLang,
    force = false
  ) => {
    const cacheKey = `${qId}:${targetLang}`;
    if ((dynamicHints[cacheKey] && !force) || hintLoading[cacheKey]) return;
    const q = questions.find((item) => item.id === qId) || activeQuestion;
    if (!q) return;

    // 0ms local/DB shortcut ONLY when viewing in English
    if (targetLang === "English" && !force) {
      const parsed = parseExplanation(q.aiExplanation);
      if (parsed?.hint && !isPlaceholderHint(parsed.hint)) {
        setDynamicHints((prev) => ({
          ...prev,
          [cacheKey]: { ...parsed.hint, language: "English" },
        }));
        return;
      }

      const local = getQuestionHint(q);
      if (local && !isPlaceholderHint(local)) {
        setDynamicHints((prev) => ({
          ...prev,
          [cacheKey]: { ...local, language: "English" },
        }));
        return;
      }
    }

    setHintLoading((prev) => ({ ...prev, [cacheKey]: true }));
    try {
      const guestUid =
        typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null;
      const res = await fetch("/api/hint", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestUid ? { "x-guest-uid": guestUid } : {}),
        },
        body: JSON.stringify({
          questionId: qId,
          language: targetLang,
          force,
          guestId: guestUid,
        }),
      });
      const json = await res.json();
      if (json?.success && json.hint) {
        setDynamicHints((prev) => ({ ...prev, [cacheKey]: json.hint }));
      } else if (targetLang === "English") {
        const fallbackLocal = getQuestionHint(q);
        if (fallbackLocal) {
          setDynamicHints((prev) => ({ ...prev, [cacheKey]: fallbackLocal }));
        }
      }
    } catch (err) {
      console.warn("Failed to generate AI hint:", err);
      if (targetLang === "English") {
        const fallbackLocal = getQuestionHint(q);
        if (fallbackLocal) {
          setDynamicHints((prev) => ({ ...prev, [cacheKey]: fallbackLocal }));
        }
      }
    } finally {
      setHintLoading((prev) => ({ ...prev, [cacheKey]: false }));
    }
  };

  const toggleHint = (qId: string) => {
    const willOpen = !hintsOpen[qId];
    setHintsOpen((prev) => ({ ...prev, [qId]: willOpen }));
    if (willOpen) {
      void loadAiHintIfNeeded(qId, paperLang, false);
    }
  };

  const handlePracticeLanguageChange = (nextLang: TutorLanguage) => {
    setPaperLang(nextLang);
    setLanguage(nextLang === "Hindi" ? "hi" : "en");
  };

  const handleOpenAskTutor = (qId: string) => {
    triggerHaptic("light");
    stopActiveSpeech();
    setSavedTutorLanguage(paperLang);
    setHintsOpen((prev) => ({ ...prev, [qId]: false }));
    if (drillExplanations[qId]) {
      toggleDrillExplanation(qId);
    }
    setAskTutorOpen(true);
  };

  const handleRevealSolution = (qId: string) => {
    setRevealedSolutions((prev) => ({ ...prev, [qId]: true }));
    if (!drillExplanations[qId]) {
      toggleDrillExplanation(qId);
    }
  };

  const activeQuestion = questions[currentIndex];
  const activeStats = telemetry[activeQuestion?.id] || {
    selectedOption: null,
    isCorrect: false,
    status: "UNATTEMPTED",
  };
  const activeChapterLabel =
    activeQuestion?.chapter?.name ||
    (typeof activeQuestion?.chapter === "string" ? activeQuestion.chapter : "") ||
    examTitle ||
    "Core Topic";

  // Keep Topic Mastery loaded for the active chapter, and deterministically update mastery + auto-diagnose when answered
  useEffect(() => {
    if (!activeQuestion?.id) return;
    const examKey = examTitle || targetExam || "Exam";
    const currentRecord = getTopicMasteryRecord(examKey, activeChapterLabel);

    const hasAnswered =
      activeStats.selectedOption !== null && activeStats.selectedOption !== "";
    if (!hasAnswered) {
      setTopicMastery(currentRecord);
      return;
    }

    const spent = Math.max(1, activeStats.timeSpent || questionSeconds || 1);
    const ideal = activeQuestion.idealTime || 60;
    const updated = recordObservedTopicAttempt({
      examName: examKey,
      chapterName: activeChapterLabel,
      questionId: activeQuestion.id,
      isCorrect: Boolean(activeStats.isCorrect),
      timeSpentSec: spent,
      idealTimeSec: ideal,
    });
    setTopicMastery(updated);

    if (!activeStats.isCorrect && !autoDiagnoses[activeQuestion.id]) {
      const diag = autoDiagnoseMistake({
        timeSpentSec: spent,
        idealTimeSec: ideal,
        topicMasteryPct: currentRecord.masteryPct,
        topicAttempts: currentRecord.attempts,
      });
      setAutoDiagnoses((prev) => ({ ...prev, [activeQuestion.id]: diag }));
      if (!mistakeTags[activeQuestion.id]) {
        setMistakeTags((prev) => {
          const next = { ...prev, [activeQuestion.id]: diag.tag };
          try {
            localStorage.setItem(
              "prepplatform_mistake_tags_v1",
              JSON.stringify(next)
            );
          } catch {}
          return next;
        });
      }
    }
  }, [
    activeQuestion?.id,
    activeQuestion?.idealTime,
    activeChapterLabel,
    activeStats.selectedOption,
    activeStats.isCorrect,
    activeStats.timeSpent,
    examTitle,
    targetExam,
    questionSeconds,
    autoDiagnoses,
    mistakeTags,
  ]);

  // Auto-sync open Hint sheet whenever student switches the active question language (`paperLang`)
  useEffect(() => {
    if (!activeQuestion?.id) return;
    if (hintsOpen[activeQuestion.id]) {
      void loadAiHintIfNeeded(activeQuestion.id, paperLang, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestion?.id, paperLang, hintsOpen]);

  // Auto-adapt inline Subjective Official Answer & Marking Key when revealed in a non-English language
  useEffect(() => {
    if (!activeQuestion?.id || paperLang === "English") return;
    if (!subjectiveRevealed[activeQuestion.id]) return;
    const subKey = `${activeQuestion.id}:${paperLang}`;
    if (subjectiveTranslations[subKey] || subjectiveTranslating[subKey]) return;

    const subj = parseSubjectiveAnswer(activeQuestion.correctAnswer);
    const baseModelAns = subj.isStructured
      ? subj.modelAnswer
      : String(activeQuestion.correctAnswer || "");
    const basePoints = subj.isStructured ? subj.valuePoints.join("\n") : "";
    if (!baseModelAns && !basePoints) return;

    let cancelled = false;
    setSubjectiveTranslating((prev) => ({ ...prev, [subKey]: true }));
    const guestUid =
      typeof window !== "undefined"
        ? localStorage.getItem("pp_guest_uid")
        : null;

    fetch("/api/ai/vernacular", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(guestUid ? { "x-guest-uid": guestUid } : {}),
      },
      body: JSON.stringify({
        kind: "SOLUTION",
        language: paperLang,
        stepByStep: baseModelAns,
        examTrick: basePoints,
        guestId: guestUid,
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          const pts = String(json.data.examTrick || "")
            .split(/\n+/)
            .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
            .filter(Boolean);
          setSubjectiveTranslations((prev) => ({
            ...prev,
            [subKey]: {
              modelAnswer: String(json.data.stepByStep || baseModelAns),
              valuePoints: pts.length > 0 ? pts : subj.valuePoints,
            },
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setSubjectiveTranslating((prev) => ({ ...prev, [subKey]: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeQuestion?.id,
    activeQuestion?.correctAnswer,
    paperLang,
    subjectiveRevealed,
    subjectiveTranslations,
    subjectiveTranslating,
  ]);

  const handleGenerateGeminiSolution = async (questionId: string, force = false) => {
    if (!questionId || healingLoading[questionId]) return;
    if (!force && healingAttemptedRef.current[questionId]) return;
    healingAttemptedRef.current[questionId] = true;
    setHealingLoading((prev) => ({ ...prev, [questionId]: true }));
    try {
      const guestUid =
        typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null;
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestUid ? { "x-guest-uid": guestUid } : {}),
        },
        body: JSON.stringify({
          questionId,
          force,
          guestId: guestUid,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setHealedExplanations((prev) => ({
          ...prev,
          [questionId]: json.data,
        }));
      }
    } catch (err) {
      console.error("Solution generation error:", err);
    } finally {
      setHealingLoading((prev) => ({
        ...prev,
        [questionId]: false,
      }));
    }
  };

  // Auto-heal solution once if absent or a generic answer-key placeholder when revealed/expanded
  // (Hints generate strictly on-demand when student clicks Hint button via `toggleHint`)
  useEffect(() => {
    if (!activeQuestion?.id) return;

    const isExpanded =
      (activeStats.isCorrect || revealedSolutions[activeQuestion.id]) &&
      drillExplanations[activeQuestion.id];
    if (!isExpanded) return;

    const parsed =
      healedExplanations[activeQuestion.id] ||
      parseExplanation(activeQuestion.aiExplanation);
    const isPlaceholder = isPlaceholderExplanation(parsed);
    const hasValidSolution =
      parsed &&
      !isPlaceholder &&
      (parsed.solutionHtml ||
        parsed.stepByStep ||
        parsed.examTrick ||
        (parsed.text && parsed.text.length > 30));

    if (!hasValidSolution && !healingLoading[activeQuestion.id] && !healingAttemptedRef.current[activeQuestion.id]) {
      handleGenerateGeminiSolution(activeQuestion.id);
    }
  }, [
    activeQuestion?.id,
    drillExplanations,
    revealedSolutions,
    activeStats.isCorrect,
    healedExplanations,
  ]);

  const options = [
    activeQuestion?.optA,
    activeQuestion?.optB,
    activeQuestion?.optC,
    activeQuestion?.optD,
    activeQuestion?.optE,
  ].filter(Boolean);

  const totalQuestions = questions.length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const answeredCount = Object.values(telemetry).filter(
    (t) => t.selectedOption !== null && t.selectedOption !== ""
  ).length;

  const correctCount = Object.values(telemetry).filter((t) => t.isCorrect).length;
  const mistakeCount = Object.values(telemetry).filter(
    (t) => t.selectedOption !== null && t.selectedOption !== "" && !t.isCorrect
  ).length;
  const unattemptedCount = Math.max(0, totalQuestions - answeredCount);
  const sprintAccuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const nextOffset = currentOffset + totalQuestions;
  const hasNextSprint =
    Boolean(chapterId) &&
    totalAvailableQuestions > 0 &&
    nextOffset < totalAvailableQuestions;

  const handleCompleteClick = async () => {
    // If there are more questions remaining in the chapter, flush progress & transition cleanly
    if (chapterId && totalAvailableQuestions > 0 && nextOffset < totalAvailableQuestions) {
      await onFlushProgress?.();
      router.push(
        `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
          targetExam
        )}&count=all&startIndex=${nextOffset}`
      );
      return;
    }

    if (chapterId) {
      await onFlushProgress?.();
      setShowSprintCelebration(true);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ["#34d399", "#22d3ee", "#fbbf24", "#a855f7"],
        });
      } catch {}
    } else {
      onSubmit();
    }
  };

  // Format Stopwatch
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // Keyboard Shortcuts (A/B/C/D, 1/2/3/4, Left, Right, Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if (e.key === "ArrowLeft") {
        if (currentIndex > 0) onNavigate(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        if (currentIndex < totalQuestions - 1) {
          onNavigate(currentIndex + 1);
        } else if (hasNextSprint) {
          router.push(
            `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
              targetExam
            )}&count=all&startIndex=${nextOffset}`
          );
        }
      } else if (e.key === "Enter") {
        if (currentIndex < totalQuestions - 1) {
          onNavigate(currentIndex + 1);
        } else if (hasNextSprint) {
          router.push(
            `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
              targetExam
            )}&count=all&startIndex=${nextOffset}`
          );
        } else {
          onSubmit();
        }
      } else if (["1", "a", "A"].includes(e.key) && options[0]) {
        onSelectOption(options[0]);
      } else if (["2", "b", "B"].includes(e.key) && options[1]) {
        onSelectOption(options[1]);
      } else if (["3", "c", "C"].includes(e.key) && options[2]) {
        onSelectOption(options[2]);
      } else if (["4", "d", "D"].includes(e.key) && options[3]) {
        onSelectOption(options[3]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, totalQuestions, options, onNavigate, onSelectOption, onSubmit]);

  if (!activeQuestion) return null;

  return (
    <div
      className={`h-[100dvh] overflow-hidden overscroll-none flex flex-col font-sans transition-colors duration-200 select-none ${
        paperMode ? "bg-[#F7F5F0] text-zinc-900" : "bg-[#F9FAFB] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100"
      }`}
    >
      {/* ── TOP SUBTLE PROGRESS BAR ────────────────────────────────────── */}
      <div className="w-full h-1 bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden shrink-0">
        <div
          className="h-full bg-emerald-500 transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* ── 1. LOCKED NATIVE HEADER ────────────────────────────────────── */}
      <header
        className={`shrink-0 z-40 px-3.5 sm:px-6 h-12 sm:h-14 border-b flex items-center justify-between backdrop-blur-2xl transition-colors ${
          paperMode
            ? "bg-white/85 border-black/[0.08]"
            : "bg-white/85 dark:bg-[#060813]/90 border-black/[0.08] dark:border-white/[0.08]"
        }`}
      >
        {/* Left: Exit & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onExit}
            aria-label="Exit practice"
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer shrink-0 ${
              paperMode
                ? "bg-black/[0.04] text-zinc-700 hover:bg-black/[0.08]"
                : "bg-black/[0.04] dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-black dark:hover:text-white border border-black/[0.08] dark:border-white/[0.08]"
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <div className="hidden sm:block truncate">
            <h1 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 truncate max-w-[320px] md:max-w-md">
              {examTitle || targetExam}
            </h1>
          </div>
        </div>

        {/* Center: Question Counter Pill (Clickable to open jump drawer) */}
        <button
          onClick={() => {
            triggerHaptic("light");
            setShowPaletteDrawer(true);
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full border text-xs font-mono font-medium transition-all cursor-pointer shrink-0 ${
            paperMode
              ? "bg-black/[0.03] border-black/[0.08] text-zinc-800 hover:bg-black/[0.06]"
              : "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08] text-zinc-800 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-black dark:hover:text-white"
          }`}
          title="Click to jump to any question overview"
        >
          <Layers className="w-3 h-3 text-blue-500" />
          <span>
            {currentIndex + 1 + currentOffset} / {totalAvailableQuestions || totalQuestions}
          </span>
          <span className="hidden sm:inline text-[10px] opacity-60">
            ({answeredCount} solved)
          </span>
          <span className="text-[10px] opacity-60">▾</span>
        </button>

        {/* Right: Controls & Complete Button */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Time Spent Pill */}
          <div
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-mono font-medium border ${
              paperMode
                ? "bg-black/[0.04] border-black/[0.08] text-zinc-800"
                : "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
            }`}
            title="Time spent on this question"
          >
            <Clock className="w-3 h-3 text-amber-500 shrink-0" />
            <span>{formatTime(questionSeconds)}</span>
          </div>

          {/* Eye comfort toggle */}
          <button
            onClick={togglePaperMode}
            className={`p-1.5 rounded-full border transition-all cursor-pointer ${
              paperMode
                ? "bg-amber-100 text-amber-900 border-amber-300"
                : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:text-black dark:hover:text-white"
            }`}
            title={paperMode ? "Paper Canvas Active" : "Paper Canvas (Eye Comfort)"}
          >
            {paperMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          {/* 13-Language TCS iON Bilingual Question Switcher */}
          <label
            title="View question in any of 13 Indian languages"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold border transition-all ${
              paperMode
                ? "bg-black/[0.04] text-zinc-800 border-black/[0.08]"
                : "bg-black/[0.04] dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-200 border-black/[0.08] dark:border-white/[0.08]"
            }`}
          >
            {translatingPaper ? (
              <Loader2 className="w-3 h-3 animate-spin text-emerald-500 shrink-0" />
            ) : (
              <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <select
              aria-label="View practice question in Indian language"
              value={paperLang}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                setPaperLang(next);
                setLanguage(next === "Hindi" ? "hi" : "en");
              }}
              className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold max-w-[54px] sm:max-w-none"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
            <span className="hidden sm:inline px-1 py-0.2 rounded text-[8.5px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 leading-none">
              New
            </span>
          </label>

          {/* Complete Session Button: compact on mobile, full pill on desktop */}
          <button
            onClick={onSubmit}
            className="inline-flex px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-[11px] sm:text-xs font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
          >
            Finish
          </button>
        </div>
      </header>

      {/* ── 1B. MARKS-STYLE HORIZONTAL QUICK QUESTION STRIP ─────────────── */}
      {totalQuestions > 1 && (
        <div
          ref={stripRef}
          data-no-swipe="true"
          className={`shrink-0 h-10 px-3.5 sm:px-6 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar ${
            paperMode
              ? "bg-[#F2EFE8]/90 border-black/[0.06]"
              : "bg-zinc-50/90 dark:bg-[#090b16]/95 border-black/[0.06] dark:border-white/[0.06]"
          }`}
        >
          {questions.map((q, idx) => {
            const stat = telemetry[q.id];
            const isCurrent = idx === currentIndex;
            const isAnswered =
              stat?.selectedOption !== null && stat?.selectedOption !== "";
            const isCorrect = stat?.isCorrect;
            const absoluteNum = idx + 1 + currentOffset;

            return (
              <button
                key={q.id || idx}
                type="button"
                data-q-strip-idx={idx}
                onClick={() => {
                  triggerHaptic("light");
                  onNavigate(idx);
                }}
                className={`h-7 min-w-[30px] px-2 rounded-lg font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95 border ${
                  isCurrent
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-zinc-900 dark:border-white font-bold shadow-xs ring-2 ring-emerald-500/35"
                    : isAnswered
                    ? isCorrect
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35"
                    : "bg-white/80 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/[0.07] hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {absoluteNum}
              </button>
            );
          })}
        </div>
      )}

      {/* ── 2. SCROLLABLE READING CANVAS (FINGER-TRACKING SWIPE PAGER) ──── */}
      <main
        onTouchStart={handleQuestionTouchStart}
        onTouchMove={handleQuestionTouchMove}
        onTouchEnd={handleQuestionTouchEnd}
        className="flex-1 overflow-y-auto overscroll-y-contain touch-pan-y overflow-x-hidden"
      >
        <div className="max-w-3xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 min-h-full flex flex-col justify-between">
          <motion.div style={{ x: dragX }}>
            <motion.div
              key={activeQuestion.id || currentIndex}
              initial={{
                opacity: 0.72,
                x: slideDir === "next" ? 28 : slideDir === "prev" ? -28 : 0,
              }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.7 }}
              className="space-y-4 sm:space-y-6"
            >
          
          {/* ── 0. ACTIVE 3-Q TARGETED RECOVERY DRILL BANNER ─────────────── */}
          {recoveryDrill && (
            <div className="p-2.5 px-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Targeted Recovery Drill ({recoveryDrill.step + 1}/
                    {recoveryDrill.indices.length} &bull; {recoveryDrill.chapterLabel})
                  </div>
                  <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 truncate">
                    {recoveryDrill.reasonLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryDrill(null)}
                className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white px-2 py-0.5 rounded-lg bg-white/70 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] cursor-pointer shrink-0"
              >
                Exit Drill
              </button>
            </div>
          )}

          {/* ── 1. CLEAN SINGLE-LINE METADATA ROW (ZERO REDUNDANCY) ───────── */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden">
              <span className="font-mono font-bold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 shrink-0">
                Q{currentIndex + 1 + currentOffset}
              </span>

              {/* Year & Shift Pill */}
              {activeQuestion.year && (() => {
                const shiftText =
                  activeQuestion.shift && activeQuestion.shift !== "null"
                    ? cleanShiftLabel(activeQuestion.shift, activeQuestion.year)
                    : "";
                const fullLabel = `${activeQuestion.year}${shiftText ? ` • ${shiftText}` : ""}`;
                return (
                  <span
                    title={fullLabel}
                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-bold border transition-colors shadow-xs min-w-0 max-w-[180px] sm:max-w-[320px] ${
                      paperMode
                        ? "bg-amber-100/90 text-amber-950 border-amber-300"
                        : "bg-amber-100/80 text-amber-950 border-amber-300/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                    }`}
                  >
                    <Calendar className="w-3 h-3 text-amber-800 dark:text-amber-400 shrink-0" />
                    <span className="truncate">{fullLabel}</span>
                  </span>
                );
              })()}

              {/* Chapter Pill (hidden on narrow mobile to keep reading top ultra-clean) */}
              {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-colors truncate max-w-[260px] sm:max-w-none shadow-xs ${
                    paperMode
                      ? "bg-indigo-100/90 text-indigo-950 border-indigo-300"
                      : "bg-indigo-100/80 text-indigo-950 border-indigo-300/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30"
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-800 dark:text-indigo-400 shrink-0" />
                  <span className="truncate">
                    {activeQuestion.chapter?.name || activeQuestion.chapter}
                  </span>
                </span>
              )}
            </div>

            {/* Quick Actions (Listen Aloud, Bookmark, Report, Share) */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic("light");
                  if (readingQuestionId === activeQuestion.id) {
                    stopActiveSpeech();
                    setReadingQuestionId(null);
                    return;
                  }
                  const stemToRead =
                    activeTranslation?.questionText ||
                    (language === "hi" && activeQuestion.text_hi
                      ? activeQuestion.text_hi
                      : activeQuestion.text);
                  const optsToRead = (
                    activeTranslation?.options ||
                    options
                      .filter(Boolean)
                      .map((t, idx) => ({
                        label: ["A", "B", "C", "D", "E"][idx] || String(idx + 1),
                        text: String(t),
                      }))
                  )
                    .map((o) => `Option ${o.label}: ${o.text}`)
                    .join(". ");
                  setReadingQuestionId(activeQuestion.id);
                  await speakVernacularText({
                    text: `${stemToRead}. ${optsToRead}`,
                    language: paperLang,
                    onEnd: () =>
                      setReadingQuestionId((curr) =>
                        curr === activeQuestion.id ? null : curr
                      ),
                  });
                }}
                aria-label="Listen to question aloud"
                title="Listen to question aloud"
                className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                  readingQuestionId === activeQuestion.id
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                    : "bg-black/[0.04] dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {readingQuestionId === activeQuestion.id ? (
                  <Square className="w-3.5 h-3.5 fill-current text-emerald-500" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic("light");
                  const shareText = `${examTitle || targetExam} — Q${currentIndex + 1 + currentOffset}\n\n${(activeQuestion.text || "").slice(0, 280)}\n\nPractice on PrepPlatform: ${typeof window !== "undefined" ? window.location.href : ""}`;
                  try {
                    if (typeof navigator !== "undefined" && navigator.share) {
                      await navigator.share({ title: `${targetExam} Question`, text: shareText });
                    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
                      await navigator.clipboard.writeText(shareText);
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 1800);
                    }
                  } catch {}
                }}
                aria-label="Share question"
                title="Share question"
                className="p-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
              </button>
              <BookmarkButton questionId={activeQuestion.id} variant="compact" />
              <ReportQuestionModal
                questionId={activeQuestion.id}
                questionText={activeQuestion.text}
                currentAnswer={activeQuestion.correctAnswer}
                variant="compact"
              />
            </div>
          </div>

          {/* Reading Comprehension Passage */}
          {(activeQuestion.passage || activeQuestion.passage_hi) && (
            <div
              className={`p-5 rounded-2xl border ${
                paperMode
                  ? "bg-amber-50/70 border-amber-200/80 text-zinc-800"
                  : "bg-white/[0.02] border-white/[0.08] text-zinc-200"
              }`}
            >
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold block mb-2">
                Reading Comprehension Passage
              </span>
              <div className="text-[15px] italic leading-relaxed whitespace-pre-wrap">
                <MathText
                  content={
                    language === "hi" && activeQuestion.passage_hi
                      ? activeQuestion.passage_hi
                      : activeQuestion.passage || ""
                  }
                  imageUrls={[]}
                />
              </div>
            </div>
          )}

          {/* Eye-level Live Language Switcher (1-tap Hindi + 13 Languages, zero overflow at 360px) */}
          <div className="flex items-center justify-between gap-2 flex-wrap -mt-1.5">
            {paperLang === "English" ? (
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setPaperLang("Hindi");
                    setLanguage("hi");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer"
                >
                  <Globe className="w-3 h-3 shrink-0" />
                  <span>हिंदी में पढ़ें</span>
                </button>
                <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/[0.03] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.08] cursor-pointer">
                  <select
                    aria-label="Translate question into another Indian language"
                    value={paperLang}
                    onChange={(e) => {
                      const next = e.target.value as TutorLanguage;
                      setPaperLang(next);
                      setLanguage(next === "Hindi" ? "hi" : "en");
                    }}
                    className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-medium"
                  >
                    <option
                      value="English"
                      className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                    >
                      Other Languages ({INDIC_LANGUAGES.length - 1}) • New ▾
                    </option>
                    {INDIC_LANGUAGES.filter((l) => l.id !== "English").map((l) => (
                      <option
                        key={l.id}
                        value={l.id}
                        className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                      >
                        {l.fullLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 cursor-pointer">
                  {translatingPaper ? (
                    <Loader2 className="w-3 h-3 animate-spin text-emerald-500 shrink-0" />
                  ) : (
                    <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <select
                    aria-label="Change active question language"
                    value={paperLang}
                    onChange={(e) => {
                      const next = e.target.value as TutorLanguage;
                      setPaperLang(next);
                      setLanguage(next === "Hindi" ? "hi" : "en");
                    }}
                    className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold"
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
                </label>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setPaperLang("English");
                    setLanguage("en");
                  }}
                  className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white px-2 py-0.5 cursor-pointer"
                >
                  English Only
                </button>
                {translationFailed && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      retryActiveQuestion();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer"
                  >
                    <span>↻ Retry {paperLang}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Question Text (Bilingual-capable across 13 Bharat languages with MathText) */}
          {activeTranslation ? (
            <div className="space-y-2">
              <div className="text-[16px] sm:text-[17.5px] leading-[1.65] font-medium text-zinc-900 dark:text-zinc-100">
                <MathText
                  content={activeTranslation.questionText}
                  imageUrls={activeQuestion.imageUrls}
                  className="text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div className="text-[13px] sm:text-[14px] leading-relaxed text-zinc-500 dark:text-zinc-400 border-l-2 border-emerald-500/35 pl-3">
                <MathText
                  content={activeQuestion.text}
                  imageUrls={[]}
                  className="text-zinc-500 dark:text-zinc-400"
                />
              </div>
            </div>
          ) : (
            <div className="text-[16px] sm:text-[17.5px] leading-[1.65] font-normal text-zinc-900 dark:text-zinc-100">
              <MathText
                content={
                  language === "hi" && activeQuestion.text_hi
                    ? activeQuestion.text_hi
                    : activeQuestion.text
                }
                imageUrls={activeQuestion.imageUrls}
                className="text-zinc-900 dark:text-zinc-100"
              />
            </div>
          )}

          {/* Attached Diagrams */}
          {activeQuestion.imageUrls && activeQuestion.imageUrls.length > 0 && (
            <div className="my-4 max-w-xl flex flex-col gap-4">
              {(Array.from(new Set(activeQuestion.imageUrls || [])) as string[])
                .filter((u) => typeof u === "string" && u.trim() !== "" && !/^\/(?:static\/)?diagrams\//i.test(u.trim()))
                .map((url: string, idx: number) => {
                  const text =
                    language === "hi" && activeQuestion.text_hi
                      ? activeQuestion.text_hi
                      : activeQuestion.text;
                  const inlineCount = (text ? text.match(/\[IMAGE_\d+\]/g) || [] : []).length;
                  if (idx < inlineCount || (text && (text.includes(`[IMAGE_${idx + 1}]`) || text.includes(url)))) {
                    return null;
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setZoomImageUrl(url);
                      }}
                      className="relative group rounded-2xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-black/20 cursor-zoom-in text-left"
                    >
                      <img
                        src={url}
                        alt={`Diagram ${idx + 1}`}
                        onError={(e) => {
                          const btn = e.currentTarget.closest("button");
                          if (btn) (btn as HTMLElement).style.display = "none";
                        }}
                        className="w-full h-auto"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-full bg-black/70 text-white text-[10px] font-mono inline-flex items-center gap-1 backdrop-blur-xs">
                        <Maximize2 className="w-3 h-3" />
                        <span>Tap to Zoom</span>
                      </span>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Options / Answer Input */}
          {activeQuestion.type === "SUBJECTIVE" || (!options.length && activeQuestion.type !== "NUMERICAL") ? (
            <div className="space-y-4 pt-1">
              {isBoardExamActive && (
                <BoardSubjectiveWorkspace
                  questionId={activeQuestion.id}
                  questionNumber={currentIndex + 1}
                  examTitle={examTitle || targetExam}
                  marks={Number(activeQuestion.marks ?? 3)}
                  correctAnswerText={activeQuestion.correctAnswer}
                  savedAnswer={activeStats.selectedOption || null}
                  onAnswerChange={(payload) => onSelectOption(payload)}
                  sessionToken={sessionToken}
                />
              )}

              {/* MARKS-style Inline Subjective Answer & Marking Scheme Self-Check */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <AppleButton
                    type="button"
                    variant={subjectiveRevealed[activeQuestion.id] ? "secondary" : "primary"}
                    size="md"
                    icon={
                      subjectiveRevealed[activeQuestion.id] ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => {
                      triggerHaptic("light");
                      setSubjectiveRevealed((prev) => ({
                        ...prev,
                        [activeQuestion.id]: !prev[activeQuestion.id],
                      }));
                    }}
                  >
                    {subjectiveRevealed[activeQuestion.id]
                      ? "Hide Official Answer"
                      : "Show Official Answer"}
                  </AppleButton>

                  <AppleButton
                    type="button"
                    variant="secondary"
                    size="md"
                    icon={<BookOpen className="w-3.5 h-3.5" />}
                    onClick={() => {
                      triggerHaptic("light");
                      handleRevealSolution(activeQuestion.id);
                    }}
                  >
                    Step-by-Step Solution →
                  </AppleButton>

                  <AppleButton
                    type="button"
                    variant="secondary"
                    size="md"
                    icon={<Sparkles className="w-3.5 h-3.5 text-amber-500" />}
                    onClick={() => {
                      void handleOpenAskTutor(activeQuestion.id);
                    }}
                  >
                    Ask Tutor
                  </AppleButton>
                </div>

                {subjectiveRevealed[activeQuestion.id] && (
                  <AppleCard
                    variant={paperMode ? "default" : "selected"}
                    padding="md"
                    className={
                      paperMode
                        ? "bg-emerald-50/75 border-emerald-300/80 text-zinc-900"
                        : "border-emerald-500/35"
                    }
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-emerald-500/20">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Official Answer & Marking Key</span>
                      </span>
                    </div>
                    <div className="text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 space-y-3">
                      {(() => {
                        const subKey = `${activeQuestion.id}:${paperLang}`;
                        if (
                          paperLang !== "English" &&
                          subjectiveTranslating[subKey] &&
                          !subjectiveTranslations[subKey]
                        ) {
                          return (
                            <div className="py-3 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>
                                Preparing official answer in {paperLang}...
                              </span>
                            </div>
                          );
                        }
                        const subj = parseSubjectiveAnswer(activeQuestion.correctAnswer);
                        const adapted =
                          paperLang !== "English"
                            ? subjectiveTranslations[subKey]
                            : null;
                        if (!subj.isStructured) {
                          return (
                            <MathText
                              content={
                                adapted?.modelAnswer ||
                                activeQuestion.correctAnswer ||
                                "Refer to step-by-step solution."
                              }
                            />
                          );
                        }
                        const displayModelAnswer =
                          adapted?.modelAnswer || subj.modelAnswer;
                        const displayValuePoints =
                          adapted?.valuePoints?.length
                            ? adapted.valuePoints
                            : subj.valuePoints;
                        return (
                          <>
                            {displayModelAnswer && (
                              <div className="space-y-1">
                                <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                                  Topper Model Answer
                                </div>
                                <MathText content={displayModelAnswer} />
                              </div>
                            )}
                            {displayValuePoints.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-emerald-500/15">
                                <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                                  Marking Scheme Value Points
                                </div>
                                <ul className="space-y-1.5 list-disc pl-5 text-[14px]">
                                  {displayValuePoints.map((pt, idx) => (
                                    <li key={idx}>
                                      <MathText content={pt} />
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </AppleCard>
                )}
              </div>
            </div>
          ) : activeQuestion.type === "NUMERICAL" ? (
            <div className="max-w-md w-full mt-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                  ENTER NUMERICAL ANSWER
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Integer or Decimal
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  className={`w-full rounded-2xl p-4 sm:p-5 text-xl sm:text-2xl font-mono font-bold outline-none border-2 transition-all shadow-xs ${
                    activeStats.selectedOption !== null && activeStats.selectedOption !== ""
                      ? activeStats.isCorrect
                        ? "bg-emerald-50/80 border-emerald-500 text-emerald-950 dark:bg-emerald-950/20 dark:text-emerald-100 dark:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15"
                        : "bg-rose-50/80 border-rose-400 text-rose-950 dark:bg-rose-950/20 dark:text-rose-100 dark:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
                      : paperMode
                      ? "bg-amber-50/70 border-amber-300 text-zinc-950 placeholder:text-zinc-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/15"
                      : "bg-amber-50/20 dark:bg-[#0c0d15] border-amber-300/80 dark:border-amber-400/50 text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-amber-500 dark:focus:border-amber-400 focus:ring-4 focus:ring-amber-400/15"
                  }`}
                  placeholder="Type your answer (e.g. 5)"
                  value={activeStats.selectedOption || ""}
                  onChange={(e) => onSelectOption(e.target.value)}
                />
                {activeStats.selectedOption !== null && activeStats.selectedOption !== "" && (
                  <button
                    type="button"
                    onClick={onClearResponse}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white px-2.5 py-1 rounded-lg bg-zinc-200/80 dark:bg-white/10 hover:bg-zinc-300 dark:hover:bg-white/20 transition-all cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400 leading-tight">
                Official NTA numerical format: Enter the exact integer or decimal value without units.
              </p>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {options.map((opt, i) => {
                if (!opt) return null;
                const isSelected = activeStats.selectedOption === opt;
                const hasAnswered = activeStats.selectedOption !== null && activeStats.selectedOption !== "";
                const isOptionCorrect = activeStats.isCorrect && isSelected;
                const isOptionWrong = !activeStats.isCorrect && isSelected;
                
                const officialKeyMeta = normalizeOfficialKey(activeQuestion.correctAnswer, options);
                const letter = ["A", "B", "C", "D", "E"][i] || String(i + 1);

                // When answered and incorrect, immediately highlight the official correct option in green!
                const isOfficialAnswer =
                  hasAnswered &&
                  !activeStats.isCorrect &&
                  (officialKeyMeta.index === i ||
                    officialKeyMeta.letter === letter ||
                    evaluateAnswerCorrectness(activeQuestion, opt) ||
                    evaluateAnswerCorrectness(activeQuestion, letter));

                let displayOpt = opt;
                if (activeTranslation?.options) {
                  const foundTranslated =
                    activeTranslation.options.find(
                      (to) =>
                        (to.label || "").replace(/[^A-Ea-e]/g, "").toUpperCase() === letter
                    ) || activeTranslation.options[i];
                  if (foundTranslated?.text) {
                    displayOpt = foundTranslated.text;
                  }
                } else if (language === "hi") {
                  if (i === 0 && activeQuestion.optA_hi) displayOpt = activeQuestion.optA_hi;
                  if (i === 1 && activeQuestion.optB_hi) displayOpt = activeQuestion.optB_hi;
                  if (i === 2 && activeQuestion.optC_hi) displayOpt = activeQuestion.optC_hi;
                  if (i === 3 && activeQuestion.optD_hi) displayOpt = activeQuestion.optD_hi;
                  if (i === 4 && activeQuestion.optE_hi) displayOpt = activeQuestion.optE_hi;
                }

                return (
                  <div
                    key={i}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectOption(opt);
                      }
                    }}
                    onClick={() => {
                      onSelectOption(opt);
                    }}
                    className={`
                      flex items-center p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all duration-100 min-h-[56px] group active:scale-[0.98] ui-chrome
                      ${
                        isOptionCorrect
                          ? "bg-emerald-500/15 border-emerald-500 text-zinc-900 dark:text-white font-medium shadow-xs"
                          : isOptionWrong
                          ? "bg-rose-500/15 border-rose-500 text-zinc-900 dark:text-white shadow-xs"
                          : isOfficialAnswer
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-200"
                          : isSelected
                          ? "bg-blue-500/10 dark:bg-blue-500/15 border-blue-500 dark:border-blue-400 text-zinc-950 dark:text-white font-semibold shadow-xs"
                          : paperMode
                          ? "bg-white border-black/[0.08] hover:border-black/[0.16] text-zinc-800"
                          : "bg-white dark:bg-[#0c0d15] border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.16] text-zinc-900 dark:text-zinc-100 shadow-2xs"
                      }
                    `}
                  >
                    {/* Key Pill (Circular Radio Style) */}
                    <div
                      className={`w-7 sm:w-8 h-7 sm:h-8 rounded-full flex items-center justify-center font-mono text-xs sm:text-sm font-bold mr-3.5 shrink-0 border transition-all ${
                        isOptionCorrect
                          ? "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-xs"
                          : isOptionWrong
                          ? "bg-rose-500 border-rose-400 text-white font-extrabold shadow-xs"
                          : isOfficialAnswer
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-700 dark:text-emerald-300 font-extrabold"
                          : isSelected
                          ? "bg-blue-600 text-white dark:bg-blue-500 dark:text-white border-blue-500 font-extrabold shadow-xs"
                          : paperMode
                          ? "bg-zinc-100 border-zinc-200 text-zinc-900 group-hover:text-black font-bold"
                          : "bg-zinc-100 dark:bg-white/[0.06] border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-300 group-hover:text-black dark:group-hover:text-white font-bold"
                      }`}
                    >
                      {letter}
                    </div>

                    {/* Option Text */}
                    <div className="flex-1 text-[15px] sm:text-[16px] leading-relaxed font-normal text-zinc-900 dark:text-zinc-100 text-left">
                      <MathText
                        content={
                          displayOpt &&
                          (displayOpt.includes("\\") ||
                            displayOpt.includes("^") ||
                            displayOpt.includes("_")) &&
                          !displayOpt.includes("$") &&
                          !displayOpt.includes("![")
                            ? `$${displayOpt.trim()}$`
                            : (displayOpt || "").replace(/\$\$/g, "$")
                        }
                        className="option-math text-left text-zinc-900 dark:text-zinc-100"
                      />
                    </div>

                    {/* Feedback Icon */}
                    {isOptionCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 ml-2" />
                    )}
                    {isOptionWrong && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0 ml-2" />
                    )}
                    {isOfficialAnswer && (
                      <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/30 shrink-0 ml-2 font-bold shadow-2xs">
                        Correct Answer
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── 3. COMPACT INSTANT FEEDBACK BAR (ZERO LAYOUT SHIFT) ───────── */}
          {activeStats.selectedOption !== null && activeStats.selectedOption !== "" && (
            <div className="mt-4 p-3 px-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.08] space-y-2.5 font-sans shadow-2xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  {activeStats.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      <XCircle className="w-3.5 h-3.5 text-rose-500" /> Incorrect
                    </span>
                  )}
                  <span className="text-zinc-300 dark:text-zinc-700">•</span>
                  <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400 truncate">
                    Official Key: <strong className="text-zinc-900 dark:text-white font-bold">{getOfficialKeyDisplay(activeQuestion, options).label}</strong>
                  </span>
                  {(() => {
                    const ideal = activeQuestion.idealTime || 60;
                    const spent = activeStats.timeSpent || questionSeconds;
                    const fast = spent <= ideal;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                          fast
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                        }`}
                      >
                        {fast ? "⚡" : "⏱"} {spent}s / {ideal}s
                      </span>
                    );
                  })()}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void handleOpenAskTutor(activeQuestion.id);
                    }}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Ask Tutor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopActiveSpeech();
                      setVoiceDoubtOpen(true);
                    }}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1 shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">2-Way Voice Doubt</span>
                    <span className="sm:hidden">Voice Doubt</span>
                    <span className="px-1 py-0.2 rounded text-[8.5px] font-mono uppercase bg-white/20 leading-none">
                      New
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleDrillExplanation(activeQuestion.id)}
                    className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1.5 shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Solution →</span>
                  </button>
                </div>
              </div>

              {/* Live Deterministic Topic Mastery & Closed-Loop Progression Bar */}
              {topicMastery && (() => {
                const delta = topicMastery.masteryPct - topicMastery.previousMasteryPct;
                const advice = getMasteryActionAdvice(topicMastery.masteryPct);
                const isFinalDrillStep =
                  recoveryDrill &&
                  recoveryDrill.indices[recoveryDrill.step] === currentIndex &&
                  recoveryDrill.step === recoveryDrill.indices.length - 1;
                const netDrillGain = recoveryDrill
                  ? topicMastery.masteryPct - recoveryDrill.baselineMasteryPct
                  : 0;

                return (
                  <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate max-w-[150px] sm:max-w-[220px]">
                          {activeChapterLabel} Mastery:
                        </span>
                        <span className="font-mono text-emerald-700 dark:text-emerald-400">
                          {topicMastery.masteryPct}%
                        </span>
                      </span>
                      {delta !== 0 && (
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                            delta > 0
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {delta > 0 ? `+${delta}%` : `${delta}%`}
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${advice.colorClass}`}
                      >
                        {advice.tierLabel}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                        ({topicMastery.attempts}{" "}
                        {topicMastery.attempts === 1 ? "attempt" : "attempts"} observed)
                      </span>
                    </div>

                    {isFinalDrillStep ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-xl">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Drill Complete: {recoveryDrill.baselineMasteryPct}% &rarr;{" "}
                          {topicMastery.masteryPct}% (
                          {netDrillGain >= 0 ? `+${netDrillGain}%` : `${netDrillGain}%`})
                        </span>
                      </span>
                    ) : (
                      activeStats.isCorrect === false &&
                      !recoveryDrill &&
                      totalQuestions > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("medium");
                            const plan = selectTargetedRecoveryQuestions({
                              questions,
                              currentIndex,
                              telemetry,
                              activeQuestion,
                              count: 3,
                            });
                            if (plan.indices.length > 0) {
                              setRecoveryDrill({
                                indices: plan.indices,
                                step: 0,
                                chapterLabel: plan.chapterLabel,
                                reasonLabel: plan.reasonLabel,
                                baselineMasteryPct: topicMastery.masteryPct,
                              });
                              onNavigate(plan.indices[0]);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-2xs transition-all active:scale-95 cursor-pointer shrink-0"
                        >
                          <Target className="w-3.5 h-3.5 shrink-0" />
                          <span>3-Q Targeted Drill &rarr;</span>
                        </button>
                      )
                    )}
                  </div>
                );
              })()}

              {activeStats.isCorrect === false && (
                <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
                  {autoDiagnoses[activeQuestion.id] && (
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                        {manualTagOverrides[activeQuestion.id]
                          ? "Confirmed Cause"
                          : `Auto-Diagnosed: ${autoDiagnoses[activeQuestion.id].tag} (Est.)`}
                      </span>
                      <span>{autoDiagnoses[activeQuestion.id].reason}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-1">
                      Adjust cause:
                    </span>
                    {["Silly Mistake", "Concept Gap", "Time Pressure", "Guessed"].map((tag) => {
                      const active = mistakeTags[activeQuestion.id] === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleSelectMistakeTag(activeQuestion.id, tag)}
                          className={`text-[10px] font-medium px-2.5 py-1 rounded-full border transition-all cursor-pointer active:scale-95 ${
                            active
                              ? "bg-rose-500 text-white border-rose-500 font-semibold shadow-2xs"
                              : "bg-white dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-white/[0.1] hover:border-rose-400/50"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
            </motion.div>
          </motion.div>
        </div>
      </main>

      {/* ── 4. ANCHORED NATIVE BOTTOM ACTION BAR (LOCKED FOOTER, ZERO FLOAT) */}
      <footer
        className={`shrink-0 z-30 border-t backdrop-blur-2xl ui-chrome pb-[max(0.55rem,env(safe-area-inset-bottom))] ${
          paperMode
            ? "bg-white/95 border-black/[0.08]"
            : "bg-white/95 dark:bg-[#0b0d17]/95 border-zinc-200/90 dark:border-white/[0.1]"
        }`}
      >
        <div className="max-w-3xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2">
          <AppleButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={currentIndex === 0}
            icon={<ChevronLeft className="w-3.5 h-3.5" />}
            onClick={() => {
              triggerHaptic("light");
              onNavigate(currentIndex - 1);
            }}
            className="rounded-full px-3 sm:px-4"
          >
            Back
          </AppleButton>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Hint Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                toggleHint(activeQuestion.id);
              }}
              className={`px-3 py-2 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-[0.96] cursor-pointer shrink-0 ${
                hintsOpen[activeQuestion.id]
                  ? "bg-amber-400 text-black border border-amber-500 shadow-amber-500/20"
                  : "bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/30"
              }`}
              title="Need a hint? (Does not reveal answer)"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>Hint</span>
            </button>

            {/* Inline 2-Way Voice Doubt Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                stopActiveSpeech();
                setVoiceDoubtOpen(true);
              }}
              title="Talk 2-way with AI Voice Teacher on this question"
              className="px-3 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-500/35 cursor-pointer shrink-0"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline">Voice Doubt</span>
              <span className="px-1 py-0.2 rounded text-[8.5px] font-mono font-bold uppercase bg-emerald-500/20 leading-none">
                New
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                onClearResponse();
              }}
              disabled={activeStats.selectedOption === null}
              className="text-[11px] font-mono font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 disabled:opacity-20 cursor-pointer px-2 py-2 shrink-0"
            >
              Clear
            </button>
          </div>

          {recoveryDrill &&
          recoveryDrill.indices[recoveryDrill.step] === currentIndex &&
          recoveryDrill.step < recoveryDrill.indices.length - 1 ? (
            <AppleButton
              type="button"
              variant="emerald"
              size="sm"
              iconRight={<ChevronRight className="w-3.5 h-3.5" />}
              onClick={() => {
                triggerHaptic("light");
                const nextStep = recoveryDrill.step + 1;
                const nextQIdx = recoveryDrill.indices[nextStep];
                setRecoveryDrill({ ...recoveryDrill, step: nextStep });
                onNavigate(nextQIdx);
              }}
              className="rounded-full px-4 sm:px-5"
            >
              {`Drill Q ${recoveryDrill.step + 2}/${recoveryDrill.indices.length}`}
            </AppleButton>
          ) : currentIndex < totalQuestions - 1 ? (
            <AppleButton
              type="button"
              variant="primary"
              size="sm"
              iconRight={<ChevronRight className="w-3.5 h-3.5" />}
              onClick={() => {
                triggerHaptic("light");
                if (
                  recoveryDrill &&
                  recoveryDrill.step >= recoveryDrill.indices.length - 1
                ) {
                  setRecoveryDrill(null);
                }
                onNavigate(currentIndex + 1);
              }}
              className="rounded-full px-4 sm:px-5"
            >
              Next
            </AppleButton>
          ) : hasNextSprint ? (
            <AppleButton
              type="button"
              variant="primary"
              size="sm"
              iconRight={<ChevronRight className="w-3.5 h-3.5" />}
              onClick={async () => {
                triggerHaptic("medium");
                await onFlushProgress?.();
                router.push(
                  `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                    targetExam
                  )}&count=all&startIndex=${nextOffset}`
                );
              }}
              className="rounded-full px-4 sm:px-5"
            >
              {`Next (Q#${nextOffset + 1})`}
            </AppleButton>
          ) : (
            <AppleButton
              type="button"
              variant="emerald"
              size="sm"
              iconRight={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => {
                triggerHaptic("success");
                handleCompleteClick();
              }}
              className="rounded-full px-4 sm:px-5"
            >
              Complete Chapter
            </AppleButton>
          )}
        </div>
      </footer>

      {/* ── 5. JUMP DRAWER (NATIVE BOTTOM SHEET ON MOBILE / MODAL ON DESKTOP) */}
      <AppleModal
        isOpen={showPaletteDrawer}
        onClose={() => setShowPaletteDrawer(false)}
        title="Practice Questions Overview"
        icon={<Layers className="w-4 h-4 text-emerald-500" />}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 max-h-60 overflow-y-auto custom-scrollbar p-1">
            {questions.map((q, idx) => {
              const stat = telemetry[q.id];
              const isCurrent = idx === currentIndex;
              const isAnswered =
                stat?.selectedOption !== null && stat?.selectedOption !== "";
              const isCorrect = stat?.isCorrect;
              const absoluteNum = idx + 1 + currentOffset;

              return (
                <button
                  key={q.id}
                  onClick={() => {
                    triggerHaptic("light");
                    onNavigate(idx);
                    setShowPaletteDrawer(false);
                  }}
                  className={`
                    h-10 rounded-xl font-mono text-xs font-semibold flex items-center justify-center transition-all cursor-pointer relative active:scale-95
                    ${
                      isCurrent
                        ? "ring-2 ring-blue-500 text-blue-700 dark:text-blue-300 font-bold bg-blue-500/15 border border-blue-500/40"
                        : isAnswered
                        ? isCorrect
                          ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-bold"
                          : "bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-bold"
                        : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border border-black/[0.08] dark:border-white/[0.08] hover:text-black dark:hover:text-white"
                    }
                  `}
                  title={`Question ${absoluteNum}: ${isAnswered ? (isCorrect ? "Correct" : "Mistake") : "Unattempted"}`}
                >
                  <span>{absoluteNum}</span>
                  {isCurrent && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 absolute -bottom-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] font-mono">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-md bg-emerald-500/30 border border-emerald-500" />
                  {correctCount} Correct
                </span>
                <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-md bg-rose-500/30 border border-rose-500" />
                  {mistakeCount} Mistake
                </span>
                <span className="flex items-center gap-1.5 text-zinc-500 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-md bg-zinc-200 dark:bg-white/10 border border-zinc-300 dark:border-white/20" />
                  {unattemptedCount} Unattempted
                </span>
              </div>

              <button
                onClick={() => setShowPaletteDrawer(false)}
                className="px-4 py-1.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-black hover:opacity-90 text-xs font-semibold cursor-pointer"
              >
                Resume
              </button>
            </div>
          </div>
        </div>
      </AppleModal>

      {/* ── 6. APPLE SPRINT CELEBRATION SHEET ─────────────────────────── */}
      <AppleModal
        isOpen={showSprintCelebration}
        onClose={() => setShowSprintCelebration(false)}
        maxWidth="md"
        surfaceClassName="bg-[#12131A] border border-white/[0.12] text-white"
        className="space-y-6 overflow-hidden"
      >
        {/* Ambient emerald header glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-emerald-500/15 blur-2xl rounded-full pointer-events-none" />

        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-mono text-emerald-400 uppercase tracking-wider font-semibold">
              Sprint Complete
            </span>
          </div>
          <button
            onClick={() => setShowSprintCelebration(false)}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Close sprint summary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.08] mx-auto flex items-center justify-center text-emerald-400 mb-3 shadow-inner">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Sprint Finished!
          </h2>
          <p className="text-xs text-zinc-400 max-w-xs mx-auto">
            Questions {currentOffset + 1}–{currentOffset + totalQuestions} completed.
          </p>
        </div>

        {/* Score & Accuracy Stats */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Solved</div>
            <div className="text-base font-bold text-white mt-0.5">{answeredCount}/{totalQuestions}</div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Accuracy</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{sprintAccuracy}%</div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Pace</div>
            <div className="text-base font-bold text-white mt-0.5">
              {totalQuestions > 0 ? Math.round(totalSeconds / Math.max(1, answeredCount)) : 0}s/Q
            </div>
          </div>
        </div>

        {/* Total Chapter Progress Ledger */}
        {totalAvailableQuestions > 0 && (
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Overall Chapter Progress</span>
              <span className="font-mono text-zinc-200 font-semibold">
                {Math.min(totalAvailableQuestions, nextOffset)} / {totalAvailableQuestions} Qs
              </span>
            </div>
            <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.round((Math.min(totalAvailableQuestions, nextOffset) / totalAvailableQuestions) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          {hasNextSprint ? (
            <>
              <button
                onClick={async () => {
                  setShowSprintCelebration(false);
                  await onFlushProgress?.();
                  router.push(
                    `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                      targetExam
                    )}&count=all&startIndex=${nextOffset}`
                  );
                }}
                className="w-full py-3.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <span>
                  Continue Full Chapter Practice (All {totalAvailableQuestions - nextOffset} Qs Remaining)
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={async () => {
                  setShowSprintCelebration(false);
                  await onFlushProgress?.();
                  const nextCount = Math.min(sprintSize, totalAvailableQuestions - nextOffset);
                  router.push(
                    `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                      targetExam
                    )}&count=${nextCount}&offset=${nextOffset}`
                  );
                }}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold transition-all border border-white/[0.08] flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  Start Next Sprint (Questions {nextOffset + 1}–{Math.min(totalAvailableQuestions, nextOffset + sprintSize)})
                </span>
              </button>
            </>
          ) : (
            <button
              onClick={onSubmit}
              className="w-full py-3.5 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <span>Finish & View Comprehensive Analysis</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => setShowSprintCelebration(false)}
              className="py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 text-xs font-medium transition-all cursor-pointer"
            >
              Review Answers
            </button>
            <button
              onClick={async () => {
                await onFlushProgress?.();
                router.push("/library");
              }}
              className="py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 text-xs font-medium transition-all cursor-pointer"
            >
              Exit to Library
            </button>
          </div>
        </div>
      </AppleModal>

      {/* ── 7. FULL-SCREEN PINCH-FRIENDLY DIAGRAM LIGHTBOX ────────────── */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            aria-label="Close zoomed diagram"
            className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Zoomed question diagram"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] rounded-2xl object-contain touch-pinch-zoom bg-white p-2"
          />
          <p className="text-[11px] font-mono text-zinc-400 mt-3">
            Pinch to zoom • Tap outside to close
          </p>
        </div>
      )}
      {/* ── 8. APPLE BOTTOM SHEET / MODAL: STRATEGIC HINT (MARKS APP STYLE) ── */}
      <AppleModal
        isOpen={Boolean(hintsOpen[activeQuestion.id])}
        onClose={() => toggleHint(activeQuestion.id)}
        title={
          dynamicHints[`${activeQuestion.id}:${paperLang}`]?.title
            ? `Hint: ${dynamicHints[`${activeQuestion.id}:${paperLang}`].title}`
            : "Strategic Clue & Method"
        }
        subtitle="Step-by-step guidance without spoiling the final answer"
        icon={<Lightbulb className="w-4 h-4 text-amber-500" />}
        maxWidth="lg"
      >
        <div className="space-y-4">
          {(() => {
            const hintKey = `${activeQuestion.id}:${paperLang}`;
            const isLoading = Boolean(hintLoading[hintKey]);
            const cachedDynamic = dynamicHints[hintKey];
            const englishParsedHint =
              paperLang === "English"
                ? parseExplanation(activeQuestion.aiExplanation)?.hint
                : null;
            const englishLocalHint =
              paperLang === "English" && !isLoading
                ? getQuestionHint(activeQuestion)
                : null;

            const resolvedHint =
              cachedDynamic ||
              (englishParsedHint && !isPlaceholderHint(englishParsedHint)
                ? englishParsedHint
                : null) ||
              englishLocalHint;

            if (isLoading || (!resolvedHint && paperLang !== "English")) {
              return (
                <div className="py-6 text-center space-y-3 font-sans">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Sparkles className="w-4 h-4 animate-spin text-amber-500" />
                    <span>
                      Unlocking strategic clue in{" "}
                      <strong>{paperLang}</strong>...
                    </span>
                  </div>
                  <div className="h-3.5 bg-amber-200/50 dark:bg-amber-800/30 rounded-md w-3/4 mx-auto animate-pulse" />
                  <div className="h-3.5 bg-amber-200/30 dark:bg-amber-800/20 rounded-md w-1/2 mx-auto animate-pulse" />
                </div>
              );
            }

            if (resolvedHint) {
              return (
                <StructuredHintView
                  hint={resolvedHint}
                  language={paperLang}
                  onLanguageChange={handlePracticeLanguageChange}
                  revealedStrategy={revealedStrategy[activeQuestion.id]}
                  onRevealStrategy={() =>
                    setRevealedStrategy((prev) => ({
                      ...prev,
                      [activeQuestion.id]: true,
                    }))
                  }
                />
              );
            }

            return (
              <div className="py-4 space-y-2">
                <div className="h-3.5 bg-amber-200/50 dark:bg-amber-800/30 rounded w-3/4 animate-pulse" />
                <div className="h-3.5 bg-amber-200/30 dark:bg-amber-800/20 rounded w-1/2 animate-pulse" />
              </div>
            );
          })()}

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void handleOpenAskTutor(activeQuestion.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/22 border border-amber-500/30 active:scale-95 transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Ask Tutor</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void loadAiHintIfNeeded(activeQuestion.id, paperLang, true);
                }}
                disabled={Boolean(hintLoading[`${activeQuestion.id}:${paperLang}`])}
                title="Refresh hint"
                aria-label="Refresh hint"
                className="p-1.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    hintLoading[`${activeQuestion.id}:${paperLang}`]
                      ? "animate-spin"
                      : ""
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleHint(activeQuestion.id)}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
            >
              Got it, let me solve →
            </button>
          </div>
        </div>
      </AppleModal>

      {/* ── 9. APPLE BOTTOM SHEET / MODAL: VERIFIED SOLUTION (ZERO LAYOUT JUMP) ── */}
      <AppleModal
        isOpen={Boolean(drillExplanations[activeQuestion.id])}
        onClose={() => toggleDrillExplanation(activeQuestion.id)}
        title="Official Solution Breakdown"
        subtitle={getOfficialKeyDisplay(activeQuestion, options).label}
        icon={<BookOpen className="w-4 h-4 text-emerald-500" />}
        maxWidth="xl"
      >
        <div className="space-y-4">
          {renderExplanationContent(
            activeQuestion,
            options,
            targetExam,
            healedExplanations[activeQuestion.id],
            healingLoading[activeQuestion.id],
            handleGenerateGeminiSolution,
            activeStats.isCorrect,
            () => toggleDrillExplanation(activeQuestion.id),
            paperLang,
            handlePracticeLanguageChange,
            () => {
              void handleOpenAskTutor(activeQuestion.id);
            }
          )}

          {/* Quick Action Footer in Sheet: Move to next question seamlessly */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => toggleDrillExplanation(activeQuestion.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer"
            >
              Close
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() => {
                  toggleDrillExplanation(activeQuestion.id);
                  triggerHaptic("light");
                  onNavigate(currentIndex + 1);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-1.5"
              >
                <span>Next Question</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : hasNextSprint ? (
              <button
                type="button"
                onClick={() => {
                  toggleDrillExplanation(activeQuestion.id);
                  triggerHaptic("medium");
                  router.push(
                    `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                      targetExam
                    )}&count=all&startIndex=${nextOffset}`
                  );
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-1.5"
              >
                <span>Next Sprint</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  toggleDrillExplanation(activeQuestion.id);
                  handleCompleteClick();
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              >
                Finish Session ✓
              </button>
            )}
          </div>
        </div>
      </AppleModal>

      <TwoWayVoiceSheet
        isOpen={voiceDoubtOpen}
        onClose={() => setVoiceDoubtOpen(false)}
        domain="PRACTICE_DOUBT"
        title={`2-Way Voice Doubt • Q${currentIndex + 1 + currentOffset}`}
        subtitle={`${examTitle || targetExam} • 15 Bharat Languages`}
        language={paperLang}
        onLanguageChange={handlePracticeLanguageChange}
        questionId={activeQuestion.id}
        targetExam={examTitle || targetExam}
        contextData={`Exam: ${examTitle || targetExam}\nChapter: ${
          activeQuestion.chapter?.name || activeQuestion.chapter || "Topic"
        }\nActive Language: ${paperLang}\nQuestion: ${
          activeTranslation?.questionText || activeQuestion.text
        }\nOriginal Reference: ${activeQuestion.text}\nOptions: ${options
          .filter(Boolean)
          .map((o, idx) => `${["A", "B", "C", "D", "E"][idx]}: ${o}`)
          .join(" | ")}\nOfficial Verified Key: ${
          getOfficialKeyDisplay(activeQuestion, options).label
        }${
          activeStats.selectedOption
            ? `\nStudent Selected: ${activeStats.selectedOption} (${
                activeStats.isCorrect ? "Correct" : "Incorrect"
              })`
            : "\nStudent has not selected an option yet — guide with hints first unless they ask for the full shortcut."
        }`}
        starterPrompts={[
          "Give me a 30-second shortcut",
          "Explain the concept from zero",
          "Where is the exam trap here?",
        ]}
      />

      <InlineAskTutorSheet
        isOpen={askTutorOpen}
        onClose={() => setAskTutorOpen(false)}
        question={
          activeQuestion
            ? {
                id: activeQuestion.id,
                text: activeQuestion.text,
                chapter: activeChapterLabel,
                year: activeQuestion.year,
              }
            : null
        }
        displayQuestionText={activeTranslation?.questionText}
        studentAnswer={activeStats.selectedOption}
        targetExam={examTitle || targetExam}
        language={paperLang}
        onLanguageChange={handlePracticeLanguageChange}
        onBeforeFullTutorNavigate={onFlushProgress}
      />
    </div>
  );
}
