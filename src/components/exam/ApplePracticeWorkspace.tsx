"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, animate } from "framer-motion";
import confetti from "canvas-confetti";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
import UnifiedSolutionView from "@/components/exam/UnifiedSolutionView";
import RealtimeVoiceMic from "@/components/exam/RealtimeVoiceMic";
import {
  cleanShiftLabel,
  normalizeOfficialKey,
  evaluateAnswerCorrectness,
  getShortSectionName,
} from "@/lib/examUtils";
import {
  getQuestionHint,
  parseExplanation,
  QuestionHint,
  isPlaceholderExplanation,
  isPlaceholderHint,
} from "@/lib/hintEngine";
import { StructuredHintView } from "@/components/exam/StructuredHintView";
import {
  getOrGenerateQuestionExplanation,
  getOrGenerateQuestionHint,
} from "@/actions/autoExplanation";
import { AppleButton, AppleCard, AppleModal } from "@/components/ui";
import { triggerHaptic } from "@/lib/haptics";
import {
  VERNACULAR_LANGUAGES,
  getVernacularLanguageMeta,
  type PracticeLanguageCode,
} from "@/lib/vernacularLanguages";
import {
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Sparkles,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BookOpen,
  X,
  Lightbulb,
  Maximize2,
  Check,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Grid3X3,
  Languages,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";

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

interface TranslatedQuestionPayload {
  passage?: string | null;
  text: string;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
  optE?: string | null;
}

export interface PracticeQuestion {
  id: string;
  type?: string;
  text: string;
  passage?: string | null;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
  optE?: string | null;
  text_hi?: string | null;
  passage_hi?: string | null;
  optA_hi?: string | null;
  optB_hi?: string | null;
  optC_hi?: string | null;
  optD_hi?: string | null;
  optE_hi?: string | null;
  correctAnswer: string;
  idealTime?: number;
  difficulty?: string;
  marks?: number | string | null;
  year?: number;
  shift?: string | null;
  imageUrls?: string[];
  aiExplanation?: unknown;
  subject?: { name?: string };
  chapter?: { id?: string; name?: string; subject?: { name?: string } } | string;
}

interface ApplePracticeWorkspaceProps {
  questions: PracticeQuestion[];
  currentIndex: number;
  telemetry: Record<string, QuestionTelemetry>;
  onSelectOption: (option: string) => void;
  onNavigate: (index: number) => void;
  onClearResponse: () => void;
  onMarkAndNext?: () => void;
  onSubmit: () => void;
  onExit: () => void;
  examTitle: string;
  targetExam: string;
  totalSeconds: number;
  language: PracticeLanguageCode;
  setLanguage: (lang: PracticeLanguageCode) => void;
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
  userName?: string;
  activeUserId?: string | null;
}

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
          .map((v: unknown) => {
            if (typeof v === "string") return v;
            if (v && typeof v === "object") {
              const obj = v as Record<string, unknown>;
              const text =
                obj.point ||
                obj.text ||
                obj.description ||
                obj.value ||
                obj.label ||
                obj.title ||
                Object.values(obj).find((val) => typeof val === "string") ||
                "";
              const marks = obj.marks ?? obj.mark ?? obj.weightage;
              if (!text) return "";
              return marks !== undefined && marks !== null && marks !== ""
                ? `${String(text)} *(${marks} ${Number(marks) === 1 ? "mark" : "marks"})*`
                : String(text);
            }
            return "";
          })
          .filter(Boolean);
        if (modelAnswer || valuePoints.length > 0) {
          return { isStructured: true, modelAnswer: String(modelAnswer), valuePoints };
        }
      }
    } catch { }
  }
  return { isStructured: false, modelAnswer: raw, valuePoints: [] };
}

function getOfficialKeyDisplay(activeQuestion: PracticeQuestion | undefined, options: string[]) {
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

export default function ApplePracticeWorkspace({
  questions,
  currentIndex,
  telemetry,
  onSelectOption,
  onNavigate,
  onClearResponse,
  onMarkAndNext,
  onSubmit,
  onExit,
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
  chapterId = "",
  userName = "Aspirant",
  activeUserId = null,
}: ApplePracticeWorkspaceProps) {
  const router = useRouter();
  const langMeta = getVernacularLanguageMeta(language);

  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
  const [isDesktopPaletteCollapsed, setIsDesktopPaletteCollapsed] = useState(false);
  const [paletteSectionKey, setPaletteSectionKey] = useState<string>("ALL");
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const languageMenuRef = useRef<HTMLDivElement | null>(null);

  const [showSprintCelebration, setShowSprintCelebration] = useState(false);
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});
  const [dynamicHints, setDynamicHints] = useState<Record<string, QuestionHint>>({});
  const [vernacularHints, setVernacularHints] = useState<Record<string, QuestionHint>>({});
  const [revealedStrategy, setRevealedStrategy] = useState<Record<string, boolean>>({});
  const [hintLoading, setHintLoading] = useState<Record<string, boolean>>({});

  const [healedExplanations, setHealedExplanations] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [vernacularExplanations, setVernacularExplanations] = useState<
    Record<string, Record<string, unknown>>
  >(() => {
    if (typeof window !== "undefined") {
      try {
        const eCache = localStorage.getItem("pp_vernacular_exp_cache_v1");
        if (eCache) return JSON.parse(eCache);
      } catch { }
    }
    return {};
  });
  const [healingLoading, setHealingLoading] = useState<Record<string, boolean>>({});
  const healingAttemptedRef = useRef<Record<string, boolean>>({});
  const vernacularExpAttemptedRef = useRef<Record<string, boolean>>({});

  const [translatedQuestions, setTranslatedQuestions] = useState<
    Record<string, TranslatedQuestionPayload>
  >(() => {
    if (typeof window !== "undefined") {
      try {
        const qCache = localStorage.getItem("pp_vernacular_q_cache_v1");
        if (qCache) return JSON.parse(qCache);
      } catch { }
    }
    return {};
  });
  const [translatingQuestionKey, setTranslatingQuestionKey] = useState<string | null>(null);
  const translateAttemptedRef = useRef<Record<string, boolean>>({});

  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [subjectiveRevealed, setSubjectiveRevealed] = useState<Record<string, boolean>>({});
  const [mistakeTags, setMistakeTags] = useState<Record<string, string>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("prepplatform_mistake_tags_v1");
        return saved ? JSON.parse(saved) : {};
      } catch { }
    }
    return {};
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (languageMenuRef.current && !languageMenuRef.current.contains(e.target as Node)) {
        setLanguageMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleSelectMistakeTag = (questionId: string, tag: string) => {
    triggerHaptic("light");
    setMistakeTags((prev) => {
      const next = { ...prev, [questionId]: prev[questionId] === tag ? "" : tag };
      if (!next[questionId]) delete next[questionId];
      try {
        localStorage.setItem("prepplatform_mistake_tags_v1", JSON.stringify(next));
      } catch { }
      return next;
    });
  };

  const [questionTimer, setQuestionTimer] = useState<{ index: number; seconds: number }>({
    index: currentIndex,
    seconds: 0,
  });
  useEffect(() => {
    const timer = setInterval(() => {
      setQuestionTimer((prev) =>
        prev.index === currentIndex
          ? { index: currentIndex, seconds: prev.seconds + 1 }
          : { index: currentIndex, seconds: 1 }
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [currentIndex]);
  const questionSeconds = questionTimer.index === currentIndex ? questionTimer.seconds : 0;

  const dragX = useMotionValue(0);
  const swipeStartRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);

  const handleQuestionTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1 || isMobilePaletteOpen || showSprintCelebration) {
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

  const activeQuestion = questions[currentIndex];
  const activeStats = telemetry[activeQuestion?.id] || {
    selectedOption: null,
    isCorrect: false,
    isMarkedReview: false,
    status: "UNATTEMPTED" as const,
  };

  const practiceSections = useMemo(() => {
    if (!questions || questions.length === 0) return [];
    const groups: Array<{
      key: string;
      name: string;
      shortName: string;
      startIndex: number;
      endIndex: number;
      count: number;
    }> = [];
    questions.forEach((q, idx) => {
      const subjName =
        q?.subject?.name ||
        (typeof q?.chapter === "object" ? q.chapter?.subject?.name : undefined) ||
        "Practice Set";
      const last = groups[groups.length - 1];
      if (last && last.name === subjName) {
        last.endIndex = idx;
        last.count += 1;
      } else {
        groups.push({
          key: `${subjName}-${idx}`,
          name: subjName,
          shortName: getShortSectionName(subjName),
          startIndex: idx,
          endIndex: idx,
          count: 1,
        });
      }
    });
    return groups;
  }, [questions]);

  const activeSection = useMemo(() => {
    return (
      practiceSections.find(
        (sec) => currentIndex >= sec.startIndex && currentIndex <= sec.endIndex
      ) ||
      practiceSections[0] ||
      null
    );
  }, [practiceSections, currentIndex]);

  useEffect(() => {
    if (!activeQuestion?.id || language === "en") return;
    if (language === "hi" && activeQuestion.text_hi) return;

    const cacheKey = `${activeQuestion.id}::${language}`;
    if (translatedQuestions[cacheKey] || translateAttemptedRef.current[cacheKey]) return;

    translateAttemptedRef.current[cacheKey] = true;
    setTranslatingQuestionKey(cacheKey);

    fetch("/api/practice/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "question",
        language,
        questionId: activeQuestion.id,
        questionPayload: {
          passage: activeQuestion.passage || null,
          text: activeQuestion.text,
          optA: activeQuestion.optA || null,
          optB: activeQuestion.optB || null,
          optC: activeQuestion.optC || null,
          optD: activeQuestion.optD || null,
          optE: activeQuestion.optE || null,
          passage_hi: activeQuestion.passage_hi || null,
          text_hi: activeQuestion.text_hi || null,
          optA_hi: activeQuestion.optA_hi || null,
          optB_hi: activeQuestion.optB_hi || null,
          optC_hi: activeQuestion.optC_hi || null,
          optD_hi: activeQuestion.optD_hi || null,
          optE_hi: activeQuestion.optE_hi || null,
        },
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setTranslatedQuestions((prev) => {
            const next = { ...prev, [cacheKey]: res.data };
            try {
              const entries = Object.entries(next).slice(-40);
              localStorage.setItem(
                "pp_vernacular_q_cache_v1",
                JSON.stringify(Object.fromEntries(entries))
              );
            } catch { }
            return next;
          });
        }
      })
      .catch((err) => console.warn("Question translation error:", err))
      .finally(() => {
        setTranslatingQuestionKey((curr) => (curr === cacheKey ? null : curr));
      });
  }, [activeQuestion?.id, language, translatedQuestions]);

  const loadAiHintIfNeeded = async (qId: string, force = false) => {
    const q = questions.find((item) => item.id === qId) || activeQuestion;
    if (!q) return;

    const hintCacheKey = `${qId}::${language}`;
    if (!force && language !== "en" && vernacularHints[hintCacheKey]) return;
    if (!force && language === "en" && dynamicHints[qId]) return;
    if (hintLoading[hintCacheKey]) return;

    let baseHint: QuestionHint | null = dynamicHints[qId] || null;
    if (!baseHint || force) {
      const parsed = parseExplanation(q.aiExplanation);
      if (!force && parsed?.hint && !isPlaceholderHint(parsed.hint)) {
        baseHint = parsed.hint;
      } else {
        const local = getQuestionHint(q);
        if (!force && local && !isPlaceholderHint(local)) {
          baseHint = local;
        }
      }
    }

    if (baseHint) {
      setDynamicHints((prev) => ({ ...prev, [qId]: baseHint! }));
    } else {
      setHintLoading((prev) => ({ ...prev, [hintCacheKey]: true }));
      try {
        const res = await getOrGenerateQuestionHint(qId, force);
        if (res.success && res.hint && !isPlaceholderHint(res.hint)) {
          baseHint = res.hint;
          setDynamicHints((prev) => ({ ...prev, [qId]: res.hint! }));
        }
      } catch (err) {
        console.warn("Failed to generate AI hint:", err);
      } finally {
        setHintLoading((prev) => ({ ...prev, [hintCacheKey]: false }));
      }
    }

    if (language !== "en" && baseHint && (!vernacularHints[hintCacheKey] || force)) {
      setHintLoading((prev) => ({ ...prev, [hintCacheKey]: true }));
      try {
        const trRes = await fetch("/api/practice/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "hint",
            language,
            questionId: qId,
            hintPayload: baseHint,
          }),
        });
        const trJson = await trRes.json();
        if (trJson.success && trJson.data) {
          setVernacularHints((prev) => ({ ...prev, [hintCacheKey]: trJson.data }));
        }
      } catch { } finally {
        setHintLoading((prev) => ({ ...prev, [hintCacheKey]: false }));
      }
    }
  };

  const toggleHint = (qId: string) => {
    setHintsOpen((prev) => {
      const nextVal = !prev[qId];
      if (nextVal) {
        loadAiHintIfNeeded(qId);
      }
      return { ...prev, [qId]: nextVal };
    });
  };

  const handleGenerateVernacularSolution = async (questionId: string, force = false) => {
    const q = questions.find((item) => item.id === questionId) || activeQuestion;
    if (!q) return;

    const expKey = `${questionId}::${language}`;
    if (healingLoading[expKey]) return;
    if (!force && language === "en" && healingAttemptedRef.current[questionId]) return;
    if (!force && language !== "en" && vernacularExpAttemptedRef.current[expKey]) return;

    if (language === "en") healingAttemptedRef.current[questionId] = true;
    else vernacularExpAttemptedRef.current[expKey] = true;

    setHealingLoading((prev) => ({ ...prev, [expKey]: true }));
    try {
      let baseExp =
        healedExplanations[questionId] || parseExplanation(q.aiExplanation);
      const isBaseMissing =
        !baseExp ||
        isPlaceholderExplanation(baseExp) ||
        (!baseExp.solutionHtml &&
          !baseExp.stepByStep &&
          !baseExp.examTrick &&
          !(typeof baseExp.text === "string" && baseExp.text.length > 30));

      if (isBaseMissing || (force && language === "en")) {
        const res = await getOrGenerateQuestionExplanation(questionId, force);
        if (res.success && res.explanation) {
          baseExp = res.explanation;
          setHealedExplanations((prev) => ({ ...prev, [questionId]: res.explanation }));
        }
      }

      if (language !== "en") {
        const trRes = await fetch("/api/practice/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "explanation",
            language,
            questionId,
            explanationPayload: baseExp || null,
            questionPayload: {
              text: q.text,
              optA: q.optA,
              optB: q.optB,
              optC: q.optC,
              optD: q.optD,
              optE: q.optE,
              correctAnswer: q.correctAnswer,
            },
          }),
        });
        const trJson = await trRes.json();
        if (trJson.success && trJson.data) {
          setVernacularExplanations((prev) => {
            const next = { ...prev, [expKey]: trJson.data };
            try {
              const entries = Object.entries(next).slice(-40);
              localStorage.setItem(
                "pp_vernacular_exp_cache_v1",
                JSON.stringify(Object.fromEntries(entries))
              );
            } catch { }
            return next;
          });
        }
      }
    } catch (err) {
      console.error("Vernacular solution generation error:", err);
    } finally {
      setHealingLoading((prev) => ({ ...prev, [expKey]: false }));
    }
  };

  useEffect(() => {
    if (!activeQuestion?.id) return;
    if (!drillExplanations[activeQuestion.id]) return;

    const expKey = `${activeQuestion.id}::${language}`;
    if (language === "en") {
      const parsed =
        healedExplanations[activeQuestion.id] ||
        parseExplanation(activeQuestion.aiExplanation);
      const isPlaceholder = isPlaceholderExplanation(parsed);
      const hasValid =
        parsed &&
        !isPlaceholder &&
        (parsed.solutionHtml ||
          parsed.stepByStep ||
          parsed.examTrick ||
          (typeof parsed.text === "string" && parsed.text.length > 30));
      if (!hasValid && !healingLoading[expKey] && !healingAttemptedRef.current[activeQuestion.id]) {
        handleGenerateVernacularSolution(activeQuestion.id);
      }
    } else {
      if (
        !vernacularExplanations[expKey] &&
        !healingLoading[expKey] &&
        !vernacularExpAttemptedRef.current[expKey]
      ) {
        handleGenerateVernacularSolution(activeQuestion.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestion?.id, drillExplanations, language, healedExplanations, vernacularExplanations]);

  useEffect(() => {
    if (!activeQuestion?.id || language === "en") return;
    if (!hintsOpen[activeQuestion.id]) return;
    const hintKey = `${activeQuestion.id}::${language}`;
    if (vernacularHints[hintKey]) return;

    const baseHint =
      dynamicHints[activeQuestion.id] ||
      parseExplanation(activeQuestion.aiExplanation)?.hint ||
      getQuestionHint(activeQuestion);
    if (!baseHint || isPlaceholderHint(baseHint)) return;

    let cancelled = false;
    fetch("/api/practice/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "hint",
        language,
        questionId: activeQuestion.id,
        hintPayload: baseHint,
      }),
    })
      .then((r) => r.json())
      .then((trJson) => {
        if (!cancelled && trJson.success && trJson.data) {
          setVernacularHints((prev) => ({ ...prev, [hintKey]: trJson.data }));
        }
      })
      .catch(() => { });

    return () => {
      cancelled = true;
    };
  }, [activeQuestion, hintsOpen, language, vernacularHints, dynamicHints]);

  const options: string[] = [
    activeQuestion?.optA,
    activeQuestion?.optB,
    activeQuestion?.optC,
    activeQuestion?.optD,
    activeQuestion?.optE,
  ].filter((o): o is string => typeof o === "string" && o.length > 0);

  const totalQuestions = questions.length;
  const nextOffset = currentOffset + totalQuestions;
  const hasNextSprint = totalAvailableQuestions > 0 && nextOffset < totalAvailableQuestions;

  const counts = useMemo(() => {
    let answered = 0;
    let notAnswered = 0;
    let notVisited = 0;
    let review = 0;
    let answeredReview = 0;
    let correct = 0;
    let mistake = 0;

    questions.forEach((q) => {
      const stat = telemetry[q.id];
      const hasAns =
        stat?.selectedOption !== null &&
        stat?.selectedOption !== "" &&
        stat?.selectedOption !== undefined;
      if (hasAns) {
        if (stat.isCorrect) correct++;
        else mistake++;
      }
      if (stat?.isMarkedReview) {
        if (hasAns) answeredReview++;
        else review++;
      } else if (hasAns || stat?.status === "ATTEMPTED") {
        answered++;
      } else if (stat?.status === "UNATTEMPTED") {
        notAnswered++;
      } else {
        notVisited++;
      }
    });

    return {
      answered,
      notAnswered,
      notVisited,
      review,
      answeredReview,
      correct,
      mistake,
      totalAnswered: correct + mistake,
    };
  }, [questions, telemetry]);

  const sprintAccuracy =
    counts.totalAnswered > 0 ? Math.round((counts.correct / counts.totalAnswered) * 100) : 0;

  const handleCompleteClick = () => {
    if (chapterId && totalAvailableQuestions > 0 && nextOffset < totalAvailableQuestions) {
      router.push(
        `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
          targetExam
        )}&count=all&startIndex=${nextOffset}`
      );
      return;
    }

    if (chapterId) {
      setShowSprintCelebration(true);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ["#34d399", "#22d3ee", "#fbbf24", "#a855f7"],
        });
      } catch { }
    } else {
      onSubmit();
    }
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        if (currentIndex > 0) onNavigate(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        if (currentIndex < totalQuestions - 1) onNavigate(currentIndex + 1);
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
  }, [currentIndex, totalQuestions, options, onNavigate, onSelectOption]);

  if (!activeQuestion) return null;

  const qCacheKey = `${activeQuestion.id}::${language}`;
  const cachedTranslation = translatedQuestions[qCacheKey];
  const isTranslatingActiveQuestion = translatingQuestionKey === qCacheKey;

  const displayPassage =
    language === "en"
      ? activeQuestion.passage
      : language === "hi" && activeQuestion.passage_hi
        ? activeQuestion.passage_hi
        : cachedTranslation?.passage ?? activeQuestion.passage;

  const displayQuestionText =
    language === "en"
      ? activeQuestion.text
      : language === "hi" && activeQuestion.text_hi
        ? activeQuestion.text_hi
        : cachedTranslation?.text ?? activeQuestion.text;

  const getDisplayOption = (idx: number, rawOpt: string) => {
    if (language === "en") return rawOpt;
    if (language === "hi") {
      if (idx === 0 && activeQuestion.optA_hi) return activeQuestion.optA_hi;
      if (idx === 1 && activeQuestion.optB_hi) return activeQuestion.optB_hi;
      if (idx === 2 && activeQuestion.optC_hi) return activeQuestion.optC_hi;
      if (idx === 3 && activeQuestion.optD_hi) return activeQuestion.optD_hi;
      if (idx === 4 && activeQuestion.optE_hi) return activeQuestion.optE_hi;
    }
    if (cachedTranslation) {
      if (idx === 0 && cachedTranslation.optA) return cachedTranslation.optA;
      if (idx === 1 && cachedTranslation.optB) return cachedTranslation.optB;
      if (idx === 2 && cachedTranslation.optC) return cachedTranslation.optC;
      if (idx === 3 && cachedTranslation.optD) return cachedTranslation.optD;
      if (idx === 4 && cachedTranslation.optE) return cachedTranslation.optE;
    }
    return rawOpt;
  };

  const cleanedActiveShift =
    activeQuestion.shift && activeQuestion.shift !== "null"
      ? cleanShiftLabel(activeQuestion.shift, activeQuestion.year)
      : "";

  const activeExpKey = `${activeQuestion.id}::${language}`;
  const activeSolutionObj =
    language === "en"
      ? healedExplanations[activeQuestion.id] || parseExplanation(activeQuestion.aiExplanation)
      : vernacularExplanations[activeExpKey] || null;

  const renderPaletteGrid = (isMobile: boolean) => {
    const visibleSections =
      paletteSectionKey === "ALL"
        ? practiceSections
        : practiceSections.filter((s) => s.key === paletteSectionKey);

    return visibleSections.map((sec) => {
      const secQuestions = questions.slice(sec.startIndex, sec.endIndex + 1);
      const answeredInSec = secQuestions.filter(
        (q) => telemetry[q.id]?.selectedOption !== null && telemetry[q.id]?.selectedOption !== ""
      ).length;

      return (
        <div key={`${isMobile ? "mob" : "desk"}-grp-${sec.key}`} className="space-y-2">
          {practiceSections.length > 1 && (
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
              <span className={`font-bold truncate ${paperMode ? "text-zinc-700" : "text-zinc-300"}`}>
                {isMobile ? sec.name : sec.shortName} (Q{sec.startIndex + 1 + currentOffset}–
                {sec.endIndex + 1 + currentOffset})
              </span>
              <span className={paperMode ? "text-zinc-500" : "text-zinc-400"}>
                {answeredInSec}/{sec.count}
              </span>
            </div>
          )}
          <div
            className={
              isMobile
                ? "grid grid-cols-5 xs:grid-cols-6 sm:grid-cols-8 gap-2.5"
                : "grid grid-cols-5 gap-2"
            }
          >
            {secQuestions.map((q, localIdx) => {
              const idx = sec.startIndex + localIdx;
              const stat = telemetry[q.id];
              const hasAns =
                stat?.selectedOption !== null &&
                stat?.selectedOption !== "" &&
                stat?.selectedOption !== undefined;

              let colorClass = paperMode
                ? "bg-zinc-100 border-zinc-300 text-zinc-700 hover:border-zinc-400"
                : "bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:border-white/20";
              let indicator = null;

              if (hasAns) {
                colorClass = stat?.isCorrect
                  ? "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm"
                  : "bg-rose-500 border-rose-400 text-white font-extrabold shadow-sm";
              } else if (stat?.status === "UNATTEMPTED") {
                colorClass = paperMode
                  ? "bg-rose-100 border-rose-300 text-rose-800 font-bold"
                  : "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold";
              }

              if (stat?.isMarkedReview) {
                colorClass = paperMode
                  ? "bg-amber-100 border-amber-400 text-amber-900 font-bold"
                  : "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold";
                if (hasAns) {
                  indicator = (
                    <div className="w-2.5 h-2.5 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5" />
                  );
                }
              }

              const isCurrent = idx === currentIndex;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    onNavigate(idx);
                    if (isMobile) setIsMobilePaletteOpen(false);
                  }}
                  className={`relative ${isMobile ? "h-11" : "w-10 h-10"
                    } flex items-center justify-center rounded-xl font-bold font-mono text-xs transition-all cursor-pointer border ${colorClass} ${isCurrent
                      ? `ring-2 ring-emerald-400 ring-offset-2 scale-105 z-10 ${paperMode ? "ring-offset-white" : "ring-offset-[#0B0E1A]"
                      }`
                      : "hover:scale-105"
                    }`}
                >
                  {idx + 1 + currentOffset}
                  {indicator}
                </button>
              );
            })}
          </div>
        </div>
      );
    });
  };

  return (
    <div
      className={`h-[100dvh] w-full flex flex-col font-sans overflow-hidden select-none transition-colors duration-200 ${paperMode ? "bg-[#F4F1EA] text-zinc-900" : "bg-[#060813] text-zinc-100"
        }`}
    >
      {/* ── 1. MOCK-PARITY TOP CBT HEADER ─────────────────────────────────── */}
      <header
        className={`h-14 shrink-0 border-b backdrop-blur-xl px-3 sm:px-5 flex items-center justify-between gap-2 z-30 ${paperMode
            ? "bg-white/95 border-zinc-200/90 text-zinc-900"
            : "bg-[#0B0E1A]/95 border-white/[0.08] text-zinc-100"
          }`}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onExit}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${paperMode
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200"
                : "bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/[0.1]"
              }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>

          <h1
            title={examTitle || targetExam}
            className={`text-xs sm:text-sm font-bold tracking-tight truncate min-w-0 ${paperMode ? "text-zinc-900" : "text-white"
              }`}
          >
            {examTitle || targetExam}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

          <button
            type="button"
            onClick={togglePaperMode}
            title={paperMode ? "Switch to Dark Obsidian" : "Switch to Paper Canvas"}
            className={`p-1.5 rounded-full border transition-all cursor-pointer shrink-0 ${paperMode
                ? "bg-amber-100 text-amber-900 border-amber-300"
                : "bg-white/[0.06] text-amber-300 border-white/[0.1] hover:bg-white/[0.12]"
              }`}
          >
            {paperMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          {/* Vernacular Language Switcher Dropdown */}
          <div ref={languageMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setLanguageMenuOpen((v) => !v)}
              title="Change Question & AI Explanation Language"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold border transition-all cursor-pointer shrink-0 ${language !== "en"
                  ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/40 font-bold"
                  : paperMode
                    ? "bg-zinc-100 text-zinc-800 border-zinc-200 hover:bg-zinc-200"
                    : "bg-white/[0.06] text-zinc-200 border-white/[0.1] hover:bg-white/[0.12]"
                }`}
            >
              <Languages className="w-3.5 h-3.5 shrink-0" />
              <span>{langMeta.shortLabel}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            {languageMenuOpen && (
              <div
                className={`absolute right-0 mt-2 w-60 rounded-2xl border shadow-2xl p-1.5 z-50 backdrop-blur-2xl ${paperMode
                    ? "bg-white border-zinc-200 text-zinc-900"
                    : "bg-[#121420] border-white/[0.14] text-zinc-100"
                  }`}
              >
                <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Question, Solution & Voice Language
                </div>
                <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-0.5">
                  {VERNACULAR_LANGUAGES.map((item) => {
                    const isSelectedLang = item.code === language;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setLanguage(item.code);
                          setLanguageMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${isSelectedLang
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold"
                            : paperMode
                              ? "hover:bg-zinc-100 text-zinc-800"
                              : "hover:bg-white/[0.06] text-zinc-200"
                          }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{item.nativeName}</span>
                          {item.nativeName !== item.englishName && (
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                              ({item.englishName})
                            </span>
                          )}
                        </span>
                        {isSelectedLang && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            className={`flex items-center gap-1 px-2 sm:px-3 py-1 rounded-full border font-mono text-xs sm:text-sm font-bold shrink-0 ${paperMode
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              }`}
            title={`Total session time (${formatTimer(totalSeconds)}) • Question time: ${formatTimer(
              questionSeconds
            )}`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{formatTimer(totalSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setIsMobilePaletteOpen(true)}
            className={`lg:hidden flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-mono font-bold border active:scale-95 transition-all cursor-pointer shrink-0 ${paperMode
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border-zinc-300"
                : "bg-white/[0.08] hover:bg-white/[0.14] text-white border-white/[0.15]"
              }`}
            title="Open Question Palette"
          >
            <Grid3X3 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>
              {currentIndex + 1}/{questions.length}
            </span>
          </button>

          {currentIndex < questions.length - 1 && (
            <button
              type="button"
              onClick={handleCompleteClick}
              className="px-3 sm:px-3.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-[11px] sm:text-xs transition-all cursor-pointer active:scale-95 shrink-0 shadow-xs"
            >
              Finish
            </button>
          )}
        </div>
      </header>

      {/* ── 1B. SECTION SWITCHER BAR ──────────────────────────────────────── */}
      {practiceSections.length > 1 && (
        <div
          className={`shrink-0 border-b px-3 sm:px-6 h-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar ${paperMode
              ? "bg-[#F8F6F0] border-zinc-200/90 text-zinc-800"
              : "bg-[#090C17] border-white/[0.08] text-zinc-200"
            }`}
        >
          <span
            className={`hidden sm:inline text-[10px] font-mono uppercase tracking-wider font-bold mr-1 shrink-0 ${paperMode ? "text-zinc-500" : "text-zinc-400"
              }`}
          >
            Sections:
          </span>
          {practiceSections.map((sec) => {
            const isActiveSec = activeSection?.key === sec.key;
            const answeredInSec = questions
              .slice(sec.startIndex, sec.endIndex + 1)
              .filter(
                (q) =>
                  telemetry[q.id]?.selectedOption !== null &&
                  telemetry[q.id]?.selectedOption !== ""
              ).length;
            return (
              <button
                key={sec.key}
                type="button"
                title={`${sec.name} (Q${sec.startIndex + 1}–Q${sec.endIndex + 1})`}
                onClick={() => onNavigate(sec.startIndex)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer shrink-0 ${isActiveSec
                    ? paperMode
                      ? "bg-zinc-900 text-white border-zinc-900 shadow-xs"
                      : "bg-emerald-500 text-zinc-950 border-emerald-400 font-bold shadow-xs"
                    : paperMode
                      ? "bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200"
                      : "bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border-white/[0.08]"
                  }`}
              >
                <span>{sec.shortName}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${isActiveSec
                      ? paperMode
                        ? "bg-white/20 text-white"
                        : "bg-black/20 text-zinc-950"
                      : paperMode
                        ? "bg-zinc-100 text-zinc-500"
                        : "bg-white/[0.06] text-zinc-400"
                    }`}
                >
                  {answeredInSec}/{sec.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── 2. TWO-COLUMN MOCK TEST BODY ──────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        <div
          className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden relative ${paperMode ? "bg-[#F4F1EA]" : "bg-[#060813]"
            }`}
        >
          {/* Question Sub-Header (Clean Single Row) */}
          <div
            className={`px-3.5 sm:px-8 py-2.5 border-b shrink-0 flex items-center justify-between gap-2 ${paperMode
                ? "bg-[#FAF8F3] border-zinc-200/80 text-zinc-900"
                : "bg-[#0C0F1C] border-white/[0.07] text-zinc-100"
              }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              <span
                className={`text-sm sm:text-base font-black font-mono shrink-0 ${paperMode ? "text-zinc-950" : "text-white"
                  }`}
              >
                Q{currentIndex + 1 + currentOffset}
              </span>

              {(typeof activeQuestion.chapter === "object"
                ? activeQuestion.chapter?.name
                : activeQuestion.chapter) && (
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border truncate max-w-[160px] sm:max-w-xs ${paperMode
                        ? "bg-zinc-100 text-zinc-700 border-zinc-200"
                        : "bg-white/[0.05] text-zinc-300 border-white/[0.08]"
                      }`}
                  >
                    <span className="truncate">
                      {typeof activeQuestion.chapter === "object"
                        ? activeQuestion.chapter?.name
                        : activeQuestion.chapter}
                    </span>
                  </span>
                )}

              {activeQuestion.year && (
                <span
                  title={`${activeQuestion.year}${cleanedActiveShift ? ` • ${cleanedActiveShift}` : ""
                    }`}
                  className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border truncate max-w-[180px] ${paperMode
                      ? "bg-amber-50 text-amber-900 border-amber-200"
                      : "bg-amber-500/10 text-amber-300 border-amber-500/25"
                    }`}
                >
                  {activeQuestion.year}
                </span>
              )}

              {isTranslatingActiveQuestion && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-500 shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{langMeta.nativeName}...</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">


              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  if (!drillExplanations[activeQuestion.id]) {
                    toggleDrillExplanation(activeQuestion.id);
                  }
                  handleGenerateVernacularSolution(activeQuestion.id, false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 transition-all cursor-pointer"
                title={`Open AI Explanation in ${langMeta.nativeName}`}
              >
                <Sparkles className="w-3 h-3" />
                <span>AI Explain ({langMeta.shortLabel})</span>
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

          {/* Scrollable Question Body */}
          <div
            onTouchStart={handleQuestionTouchStart}
            onTouchMove={handleQuestionTouchMove}
            onTouchEnd={handleQuestionTouchEnd}
            className={`flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 lg:px-10 pb-24 custom-scrollbar transition-colors ${paperMode ? "bg-[#F4F1EA]" : "bg-[#060813]"
              }`}
          >
            <motion.div style={{ x: dragX }}>
              <motion.div
                key={activeQuestion.id || currentIndex}
                initial={{
                  opacity: 0.78,
                  y: 8,
                }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.7 }}
                className={`max-w-4xl mx-auto rounded-3xl p-4 sm:p-8 transition-all ${paperMode
                    ? "bg-white border border-zinc-200/90 shadow-sm text-zinc-900"
                    : "bg-[#12131A] border border-white/[0.08] text-zinc-100 shadow-xl"
                  }`}
              >
                {displayPassage && (
                  <div
                    className={`mb-5 p-4 sm:p-5 rounded-2xl border shadow-inner ${paperMode
                        ? "bg-amber-50/80 border-amber-200/80 text-zinc-800"
                        : "bg-blue-500/5 border-blue-500/20 text-zinc-200"
                      }`}
                  >
                    <div
                      className={`text-[10px] font-mono font-bold uppercase mb-2 tracking-wider ${paperMode ? "text-amber-800" : "text-blue-400"
                        }`}
                    >
                      Reading Comprehension Passage
                    </div>
                    <div className="text-[14px] sm:text-[15px] italic leading-relaxed whitespace-pre-wrap">
                      <MathText
                        content={displayPassage}
                        imageUrls={[]}
                        className={paperMode ? "text-zinc-800" : "text-zinc-200"}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <MathText
                    content={displayQuestionText}
                    imageUrls={activeQuestion.imageUrls}
                    className={`text-[15.5px] sm:text-[17.5px] mb-5 leading-relaxed max-w-4xl ${paperMode ? "text-zinc-900 font-medium" : "text-zinc-100 font-normal"
                      }`}
                  />
                </div>

                {activeQuestion.imageUrls && activeQuestion.imageUrls.length > 0 && (
                  <div className="mb-6 max-w-2xl flex flex-col gap-4">
                    {(Array.from(new Set(activeQuestion.imageUrls || [])) as string[])
                      .filter(
                        (u) =>
                          typeof u === "string" &&
                          u.trim() !== "" &&
                          !/^\/(?:static\/)?diagrams\//i.test(u.trim())
                      )
                      .map((url: string, idx: number) => {
                        if (
                          displayQuestionText &&
                          (displayQuestionText.includes(`[IMAGE_${idx + 1}]`) ||
                            displayQuestionText.includes(url))
                        ) {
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
                            className={`relative group rounded-2xl overflow-hidden border bg-white p-2 cursor-zoom-in text-left ${paperMode ? "border-zinc-200" : "border-white/[0.08]"
                              }`}
                          >
                            <img
                              src={url}
                              alt={`Question Diagram ${idx + 1}`}
                              onError={(e) => {
                                const btn = e.currentTarget.closest("button");
                                if (btn) (btn as HTMLElement).style.display = "none";
                              }}
                              className="w-full h-auto rounded-xl"
                            />
                            <span className="absolute bottom-3 right-3 px-2 py-1 rounded-full bg-black/70 text-white text-[10px] font-mono inline-flex items-center gap-1 backdrop-blur-xs">
                              <Maximize2 className="w-3 h-3" />
                              <span>Tap to Zoom</span>
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}

                {activeQuestion.type === "SUBJECTIVE" ||
                  (!options.length && activeQuestion.type !== "NUMERICAL") ? (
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
                        variant="emerald"
                        size="md"
                        icon={<BookOpen className="w-3.5 h-3.5" />}
                        onClick={() => {
                          triggerHaptic("light");
                          if (!drillExplanations[activeQuestion.id]) {
                            toggleDrillExplanation(activeQuestion.id);
                          }
                        }}
                      >
                        {`Solution in ${langMeta.nativeName} →`}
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
                            const subj = parseSubjectiveAnswer(activeQuestion.correctAnswer);
                            if (!subj.isStructured) {
                              return (
                                <MathText
                                  content={
                                    activeQuestion.correctAnswer || "Refer to step-by-step solution."
                                  }
                                />
                              );
                            }
                            return (
                              <>
                                {subj.modelAnswer && (
                                  <div className="space-y-1">
                                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                                      Topper Model Answer
                                    </div>
                                    <MathText content={subj.modelAnswer} />
                                  </div>
                                )}
                                {subj.valuePoints.length > 0 && (
                                  <div className="space-y-1.5 pt-2 border-t border-emerald-500/15">
                                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                                      Marking Scheme Value Points
                                    </div>
                                    <ul className="space-y-1.5 list-disc pl-5 text-[14px]">
                                      {subj.valuePoints.map((pt, idx) => (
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
                ) : activeQuestion.type === "NUMERICAL" ? (
                  <div className="max-w-[220px] mt-3 space-y-1.5">
                    <label
                      className={`block text-[11px] font-mono uppercase tracking-wider font-semibold ${paperMode ? "text-zinc-700" : "text-zinc-300"
                        }`}
                    >
                      Enter Numerical Value
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-mono font-bold outline-none border transition-all shadow-2xs ${activeStats.selectedOption !== null && activeStats.selectedOption !== ""
                          ? activeStats.isCorrect
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
                            : "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-200"
                          : paperMode
                            ? "bg-amber-50/70 border-amber-300 text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                            : "bg-[#0B0D16] border-white/[0.16] text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 placeholder:text-zinc-500"
                        }`}
                      placeholder="e.g. 18, 0.5"
                      value={activeStats.selectedOption || ""}
                      onChange={(e) => onSelectOption(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5 sm:space-y-3 max-w-4xl">
                    {options.map((opt, i) => {
                      if (!opt) return null;
                      const isSelected = activeStats.selectedOption === opt;
                      const hasAnswered =
                        activeStats.selectedOption !== null && activeStats.selectedOption !== "";
                      const isOptionCorrect = activeStats.isCorrect && isSelected;
                      const isOptionWrong = !activeStats.isCorrect && isSelected;

                      const officialKeyMeta = normalizeOfficialKey(
                        activeQuestion.correctAnswer,
                        options
                      );
                      const isNumericKey =
                        activeQuestion.correctAnswer &&
                        ["1", "2", "3", "4", "5"].includes(
                          String(activeQuestion.correctAnswer).trim()
                        );
                      const letter = isNumericKey
                        ? String(i + 1)
                        : ["A", "B", "C", "D", "E"][i] || String(i + 1);

                      const isOfficialAnswer =
                        hasAnswered &&
                        !activeStats.isCorrect &&
                        (officialKeyMeta.index === i ||
                          officialKeyMeta.letter === letter ||
                          evaluateAnswerCorrectness(activeQuestion, opt) ||
                          evaluateAnswerCorrectness(activeQuestion, letter));

                      const displayOpt = getDisplayOption(i, opt);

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
                          onClick={() => onSelectOption(opt)}
                          className={`flex items-center p-3 sm:p-4 rounded-2xl border cursor-pointer transition-all duration-100 min-h-[50px] active:scale-[0.98] ui-chrome ${isOptionCorrect
                              ? paperMode
                                ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-500/35 shadow-sm"
                                : "border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40 text-white shadow-lg font-medium"
                              : isOptionWrong
                                ? paperMode
                                  ? "border-rose-500 bg-rose-50 text-rose-950 font-bold ring-2 ring-rose-500/30"
                                  : "border-rose-500 bg-rose-500/15 ring-1 ring-rose-500/40 text-white"
                                : isOfficialAnswer
                                  ? paperMode
                                    ? "border-emerald-500/60 bg-emerald-50/60 text-emerald-900"
                                    : "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                                  : isSelected
                                    ? paperMode
                                      ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-bold"
                                      : "border-emerald-500/60 bg-emerald-500/15 text-white font-medium"
                                    : paperMode
                                      ? "border-zinc-200 bg-zinc-50/70 hover:bg-white hover:border-zinc-300 text-zinc-900"
                                      : "border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.16] text-zinc-200"
                            }`}
                        >
                          <div
                            className={`shrink-0 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl font-bold font-mono text-xs sm:text-sm mr-3 sm:mr-3.5 border transition-colors ${isOptionCorrect || isOfficialAnswer
                                ? "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm"
                                : isOptionWrong
                                  ? "bg-rose-500 border-rose-400 text-white font-extrabold shadow-sm"
                                  : paperMode
                                    ? "bg-zinc-200/80 border-zinc-300 text-zinc-800"
                                    : "bg-white/[0.06] border-white/[0.1] text-zinc-300"
                              }`}
                          >
                            {letter}
                          </div>

                          <div className="flex-1 text-left min-w-0">
                            <MathText
                              content={
                                displayOpt &&
                                  (displayOpt.includes("\\") ||
                                    displayOpt.includes("^") ||
                                    displayOpt.includes("_")) &&
                                  !displayOpt.includes("$") &&
                                  !displayOpt.includes("![") &&
                                  !displayOpt.includes("<img")
                                  ? `$${displayOpt.trim()}$`
                                  : (displayOpt || "").replace(/\$\$/g, "$")
                              }
                              className={`option-math text-left text-[14.5px] sm:text-[16px] leading-snug ${paperMode ? "text-zinc-900" : "text-zinc-100"
                                }`}
                            />
                          </div>

                          {isOptionCorrect && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 ml-2" />
                          )}
                          {isOptionWrong && (
                            <XCircle className="w-5 h-5 text-rose-500 shrink-0 ml-2" />
                          )}
                          {isOfficialAnswer && (
                            <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/30 shrink-0 ml-2 font-bold">
                              Correct Key
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Practice Instant Feedback Banner */}
                {activeStats.selectedOption !== null && activeStats.selectedOption !== "" && (
                  <div
                    className={`mt-6 p-4 sm:p-5 rounded-2xl border animate-in fade-in slide-in-from-top-2 duration-200 space-y-3 ${activeStats.isCorrect
                        ? paperMode
                          ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                        : paperMode
                          ? "bg-rose-50 border-rose-300 text-rose-900"
                          : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                      }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm sm:text-base font-bold">
                          {activeStats.isCorrect ? "✓ Correct Answer!" : "✗ Incorrect Answer"}
                        </span>
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${paperMode
                              ? "bg-white text-zinc-900 border-zinc-300"
                              : "bg-black/40 text-white border-white/10"
                            }`}
                        >
                          Official Key: {getOfficialKeyDisplay(activeQuestion, options).label}
                        </span>
                      </div>

                      <AppleButton
                        type="button"
                        variant="emerald"
                        size="sm"
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => {
                          triggerHaptic("light");
                          if (!drillExplanations[activeQuestion.id]) {
                            toggleDrillExplanation(activeQuestion.id);
                          }
                          handleGenerateVernacularSolution(activeQuestion.id, false);
                        }}
                      >
                        {`Solution (${langMeta.nativeName})`}
                      </AppleButton>
                    </div>

                    {activeStats.isCorrect === false && (
                      <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono uppercase tracking-wider opacity-80 mr-1">
                          Tag mistake:
                        </span>
                        {["Silly Mistake", "Concept Gap", "Time Pressure", "Guessed"].map((tag) => {
                          const active = mistakeTags[activeQuestion.id] === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => handleSelectMistakeTag(activeQuestion.id, tag)}
                              className={`text-[10px] font-medium px-2.5 py-1 rounded-full border transition-all cursor-pointer active:scale-95 ${active
                                  ? "bg-rose-500 text-white border-rose-500 font-semibold"
                                  : paperMode
                                    ? "bg-white text-zinc-700 border-zinc-300"
                                    : "bg-white/[0.04] text-zinc-200 border-white/[0.1]"
                                }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Vernacular AI Explanation & Solution Card */}
                {drillExplanations[activeQuestion.id] && (
                  <div className="mt-5">
                    <UnifiedSolutionView
                      explanation={activeSolutionObj}
                      officialKey={getOfficialKeyDisplay(activeQuestion, options)}
                      isCorrect={
                        activeStats.selectedOption !== null && activeStats.selectedOption !== ""
                          ? activeStats.isCorrect
                          : null
                      }
                      isHealing={Boolean(healingLoading[activeExpKey])}
                      onRegenerate={() => handleGenerateVernacularSolution(activeQuestion.id, true)}
                      onToggleHide={() => toggleDrillExplanation(activeQuestion.id)}
                      showQuestionStatus={
                        activeStats.selectedOption !== null && activeStats.selectedOption !== ""
                      }
                      languageLabel={langMeta.nativeName}
                    />
                  </div>
                )}
              </motion.div>
            </motion.div>
          </div>

          {/* Floating Realtime Voice Mic near Question */}
          <RealtimeVoiceMic
            key={`${activeQuestion.id}::${language}`}
            question={{
              id: activeQuestion.id,
              text: displayQuestionText,
              correctAnswer: activeQuestion.correctAnswer,
              year: activeQuestion.year,
              chapter: activeQuestion.chapter,
              subject: activeQuestion.subject,
            }}
            options={options.map((o, idx) => getDisplayOption(idx, o))}
            selectedOption={activeStats.selectedOption}
            examTitle={examTitle || targetExam}
            language={language}
            paperMode={paperMode}
            userId={activeUserId}
            sidebarCollapsed={isDesktopPaletteCollapsed}
          />

          {/* Single-Row Mock-Parity CBT Action Footer */}
          <footer
            className={`shrink-0 border-t px-3 sm:px-6 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-xl ${paperMode
                ? "bg-white/95 border-zinc-200/90 text-zinc-900"
                : "bg-[#0B0E1A]/95 border-white/[0.08] text-zinc-100"
              }`}
          >
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => onNavigate(currentIndex - 1)}
                  className={`px-2.5 sm:px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-35 disabled:cursor-not-allowed ${paperMode
                      ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300"
                      : "bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/[0.12]"
                    }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xs:inline sm:inline">Prev</span>
                </button>

                <button
                  type="button"
                  onClick={onClearResponse}
                  disabled={!activeStats.selectedOption}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${paperMode
                      ? "bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-300"
                      : "bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 border-white/[0.1]"
                    }`}
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() => toggleHint(activeQuestion.id)}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${hintsOpen[activeQuestion.id]
                      ? "bg-amber-400 text-zinc-950 border-amber-400 font-bold"
                      : paperMode
                        ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35"
                    }`}
                >
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Hint</span>
                </button>

                {onMarkAndNext && (
                  <button
                    type="button"
                    onClick={onMarkAndNext}
                    className={`px-2.5 sm:px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${activeStats.isMarkedReview
                        ? "bg-amber-500 text-zinc-950 border-amber-500 font-bold"
                        : paperMode
                          ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                          : "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35"
                      }`}
                  >
                    <span className="sm:hidden">Review</span>
                    <span className="hidden sm:inline">Mark &amp; Next</span>
                  </button>
                )}
              </div>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => onNavigate(currentIndex + 1)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-3.5 sm:px-7 py-2 rounded-xl shadow-md shadow-emerald-500/20 text-xs sm:text-sm tracking-tight transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98] shrink-0"
                >
                  <span>Save &amp; Next</span>
                  <ChevronRight className="w-4 h-4 text-zinc-950 shrink-0" />
                </button>
              ) : hasNextSprint ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("medium");
                    router.push(
                      `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                        targetExam
                      )}&count=all&startIndex=${nextOffset}`
                    );
                  }}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-3.5 sm:px-7 py-2 rounded-xl shadow-md shadow-emerald-500/20 text-xs sm:text-sm tracking-tight transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98] shrink-0"
                >
                  <span>{`Next (Q#${nextOffset + 1})`}</span>
                  <ChevronRight className="w-4 h-4 text-zinc-950 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCompleteClick}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-4 sm:px-7 py-2 rounded-xl shadow-md shadow-emerald-500/20 text-xs sm:text-sm tracking-tight transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98] shrink-0"
                >
                  <span>Finish Practice</span>
                  <ChevronRight className="w-4 h-4 text-zinc-950 shrink-0" />
                </button>
              )}
            </div>
          </footer>
        </div>

        {/* ── 3. RIGHT SIDEBAR (DESKTOP CBT QUESTION PALETTE - COLLAPSIBLE) ─ */}
        {isDesktopPaletteCollapsed ? (
          <aside
            className={`w-14 border-l hidden lg:flex flex-col items-center overflow-hidden shrink-0 ${
              paperMode
                ? "bg-white border-zinc-200 text-zinc-900"
                : "bg-[#0B0E1A] border-white/[0.08] text-zinc-100"
            }`}
          >
            <div
              className={`w-full py-3 flex items-center justify-center border-b shrink-0 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
              }`}
            >
              <button
                type="button"
                onClick={() => setIsDesktopPaletteCollapsed(false)}
                title="Expand Questions & Statistics Board"
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  paperMode
                    ? "bg-white border-zinc-200 text-zinc-700 hover:text-zinc-950"
                    : "bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:text-white hover:bg-white/[0.1]"
                }`}
              >
                <PanelRightOpen className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 w-full overflow-y-auto no-scrollbar py-2.5 px-1.5 flex flex-col items-center gap-1.5">
              {questions.map((q, idx) => {
                const stat = telemetry[q.id];
                const hasAns =
                  stat?.selectedOption !== null &&
                  stat?.selectedOption !== "" &&
                  stat?.selectedOption !== undefined;
                const isCurrent = idx === currentIndex;

                let colorClass = paperMode
                  ? "bg-zinc-100 border-zinc-300 text-zinc-700 hover:border-zinc-400"
                  : "bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:border-white/20";

                if (hasAns) {
                  colorClass = stat?.isCorrect
                    ? "bg-emerald-500 border-emerald-400 text-black font-extrabold"
                    : "bg-rose-500 border-rose-400 text-white font-extrabold";
                } else if (stat?.status === "UNATTEMPTED") {
                  colorClass = paperMode
                    ? "bg-rose-100 border-rose-300 text-rose-800 font-bold"
                    : "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold";
                }

                if (stat?.isMarkedReview) {
                  colorClass = paperMode
                    ? "bg-amber-100 border-amber-400 text-amber-900 font-bold"
                    : "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold";
                }

                return (
                  <button
                    key={`rail-${q.id}`}
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      onNavigate(idx);
                    }}
                    title={`Question ${idx + 1 + currentOffset}`}
                    className={`relative w-9 h-9 shrink-0 flex items-center justify-center rounded-xl font-mono text-[11px] font-bold border transition-all cursor-pointer ${colorClass} ${
                      isCurrent
                        ? `ring-2 ring-emerald-400 ring-offset-1 scale-105 ${
                            paperMode ? "ring-offset-white" : "ring-offset-[#0B0E1A]"
                          }`
                        : "hover:scale-105"
                    }`}
                  >
                    {idx + 1 + currentOffset}
                  </button>
                );
              })}
            </div>
          </aside>
        ) : (
        <aside
          className={`w-80 border-l flex-col overflow-hidden shrink-0 hidden lg:flex ${paperMode
              ? "bg-white border-zinc-200 text-zinc-900"
              : "bg-[#0B0E1A] border-white/[0.08] text-zinc-100"
            }`}
        >
          <div
            className={`p-4 flex items-center justify-between gap-2 shrink-0 border-b ${paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
              }`}
          >
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm shrink-0">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className={`text-xs font-bold truncate ${paperMode ? "text-zinc-900" : "text-white"}`}>
                  {userName}
                </p>
                <p className={`text-[10px] font-mono truncate ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                  {targetExam} • {langMeta.nativeName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDesktopPaletteCollapsed(true)}
              title="Collapse Questions & Statistics Board"
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${paperMode
                  ? "bg-white border-zinc-200 text-zinc-500 hover:text-zinc-900"
                  : "bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white"
                }`}
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>

          {practiceSections.length > 1 && (
            <div
              className={`px-3 py-2 border-b flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 ${paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
                }`}
            >
              <button
                type="button"
                onClick={() => setPaletteSectionKey("ALL")}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold shrink-0 cursor-pointer ${paletteSectionKey === "ALL"
                    ? paperMode
                      ? "bg-zinc-900 text-white"
                      : "bg-white text-zinc-950"
                    : paperMode
                      ? "text-zinc-600 hover:bg-zinc-200/60"
                      : "text-zinc-400 hover:bg-white/[0.06]"
                  }`}
              >
                All ({questions.length})
              </button>
              {practiceSections.map((sec) => (
                <button
                  key={`desk-tab-${sec.key}`}
                  type="button"
                  onClick={() => setPaletteSectionKey(sec.key)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold shrink-0 cursor-pointer ${paletteSectionKey === sec.key
                      ? paperMode
                        ? "bg-zinc-900 text-white"
                        : "bg-white text-zinc-950 font-bold"
                      : paperMode
                        ? "text-zinc-600 hover:bg-zinc-200/60"
                        : "text-zinc-400 hover:bg-white/[0.06]"
                    }`}
                >
                  {sec.shortName}
                </button>
              ))}
            </div>
          )}

          <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-4">
            {renderPaletteGrid(false)}
          </div>

          <div
            className={`p-3.5 border-t shrink-0 ${paperMode
                ? "bg-zinc-50 border-zinc-200 text-zinc-700"
                : "bg-white/[0.02] border-white/[0.06] text-zinc-400"
              }`}
          >
            <div className="grid grid-cols-2 gap-y-2 gap-x-2 text-[11px] font-semibold">
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-emerald-500 mr-2 shrink-0" /> Correct (
                {counts.correct})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-rose-500 mr-2 shrink-0" /> Mistake (
                {counts.mistake})
              </div>
              <div className="flex items-center">
                <div
                  className={`w-3 h-3 rounded-md border mr-2 shrink-0 ${paperMode ? "bg-zinc-200 border-zinc-400" : "bg-white/[0.08] border-white/25"
                    }`}
                />{" "}
                Remaining ({counts.notVisited + counts.notAnswered})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-amber-500/50 border border-amber-500/60 mr-2 shrink-0" />{" "}
                Review ({counts.review + counts.answeredReview})
              </div>
            </div>
          </div>
        </aside>
        )}
      </div>

      {/* ── 4. MOBILE CBT QUESTION PALETTE DRAWER ─────────────────────────── */}
      {isMobilePaletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => setIsMobilePaletteOpen(false)} />
          <div
            className={`relative z-10 border-t rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))] ${paperMode
                ? "bg-white border-zinc-200 text-zinc-900"
                : "bg-[#0e101a] border-white/[0.12] text-white"
              }`}
          >
            <div
              className={`p-4 border-b flex items-center justify-between shrink-0 ${paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.08]"
                }`}
            >
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-bold text-sm">Question Palette ({questions.length} Qs)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className={`p-1.5 rounded-full ${paperMode
                    ? "text-zinc-500 hover:text-zinc-900 bg-zinc-200/70"
                    : "text-zinc-400 hover:text-white bg-white/[0.05]"
                  }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-3 border-b shrink-0 grid grid-cols-2 xs:grid-cols-4 gap-2 text-[11px] font-semibold ${paperMode
                  ? "bg-zinc-50 border-zinc-200 text-zinc-700"
                  : "bg-white/[0.02] border-white/[0.06] text-zinc-300"
                }`}
            >
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-emerald-500 mr-1.5 shrink-0" /> Correct (
                {counts.correct})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-rose-500 mr-1.5 shrink-0" /> Mistake (
                {counts.mistake})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-amber-500/50 border border-amber-500/60 mr-1.5 shrink-0" />{" "}
                Review ({counts.review + counts.answeredReview})
              </div>
              <div className="flex items-center">
                <div
                  className={`w-3 h-3 rounded-md border mr-1.5 shrink-0 ${paperMode ? "bg-zinc-200 border-zinc-400" : "bg-white/[0.08] border-white/25"
                    }`}
                />{" "}
                Remaining ({counts.notVisited + counts.notAnswered})
              </div>
            </div>

            {practiceSections.length > 1 && (
              <div
                className={`px-3 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${paperMode ? "bg-white border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setPaletteSectionKey("ALL")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold shrink-0 cursor-pointer ${paletteSectionKey === "ALL"
                      ? paperMode
                        ? "bg-zinc-900 text-white"
                        : "bg-white text-zinc-950"
                      : paperMode
                        ? "bg-zinc-100 text-zinc-600"
                        : "bg-white/[0.05] text-zinc-400"
                    }`}
                >
                  All ({questions.length})
                </button>
                {practiceSections.map((sec) => (
                  <button
                    key={`mob-tab-${sec.key}`}
                    type="button"
                    onClick={() => setPaletteSectionKey(sec.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${paletteSectionKey === sec.key
                        ? paperMode
                          ? "bg-zinc-900 text-white"
                          : "bg-white text-zinc-950 font-bold"
                        : paperMode
                          ? "bg-zinc-100 text-zinc-600"
                          : "bg-white/[0.05] text-zinc-400"
                      }`}
                  >
                    {sec.shortName}
                  </button>
                ))}
              </div>
            )}

            <div className="p-4 overflow-y-auto max-h-[45vh] flex-1 space-y-4">
              {renderPaletteGrid(true)}
            </div>

            <div
              className={`p-4 border-t shrink-0 flex items-center gap-3 ${paperMode ? "bg-zinc-50 border-zinc-200" : "bg-black/60 border-white/[0.08]"
                }`}
            >
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className={`flex-1 py-3 rounded-xl border text-xs font-semibold ${paperMode
                    ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/15 text-zinc-300 hover:text-white"
                  }`}
              >
                Resume Practice
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobilePaletteOpen(false);
                  handleCompleteClick();
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold py-3 rounded-xl shadow-lg shadow-emerald-500/20 text-xs tracking-wider uppercase transition-all"
              >
                Finish Practice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. SPRINT / SANDBOX COMPLETION SHEET ──────────────────────────── */}
      <AppleModal
        isOpen={showSprintCelebration}
        onClose={() => setShowSprintCelebration(false)}
        maxWidth="md"
        surfaceClassName="bg-[#12131A] border border-white/[0.12] text-white"
        className="space-y-6 overflow-hidden"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-mono text-emerald-400 uppercase tracking-wider font-semibold">
              Practice Complete
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSprintCelebration(false)}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.08] mx-auto flex items-center justify-center text-emerald-400 mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">Session Finished!</h2>
          <p className="text-xs text-zinc-400 max-w-xs mx-auto">
            {counts.totalAnswered} of {totalQuestions} questions attempted in {langMeta.nativeName}.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Solved</div>
            <div className="text-base font-bold text-white mt-0.5">
              {counts.totalAnswered}/{totalQuestions}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Accuracy</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{sprintAccuracy}%</div>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div className="text-[10px] font-mono uppercase text-zinc-400">Pace</div>
            <div className="text-base font-bold text-white mt-0.5">
              {Math.round(totalSeconds / Math.max(1, counts.totalAnswered))}s/Q
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <AppleButton
            type="button"
            variant="emerald"
            size="lg"
            className="w-full"
            iconRight={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={onSubmit}
          >
            Finish & View Comprehensive Analysis
          </AppleButton>
          <div className="grid grid-cols-2 gap-2">
            <AppleButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setShowSprintCelebration(false)}
            >
              Review Answers
            </AppleButton>
            <AppleButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => router.push("/library")}
            >
              Back to Library
            </AppleButton>
          </div>
        </div>
      </AppleModal>

      {/* ── 6. FULL-SCREEN DIAGRAM LIGHTBOX ───────────────────────────────── */}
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
        </div>
      )}

      {/* ── 7. STRATEGIC HINT MODAL (VERNACULAR AWARE) ────────────────────── */}
      <AppleModal
        isOpen={Boolean(hintsOpen[activeQuestion.id])}
        onClose={() => toggleHint(activeQuestion.id)}
        title={
          (language !== "en"
            ? vernacularHints[`${activeQuestion.id}::${language}`]?.title
            : dynamicHints[activeQuestion.id]?.title) || "Strategic Clue & Method"
        }
        subtitle={`Guidance in ${langMeta.nativeName} without spoiling the final answer`}
        icon={<Lightbulb className="w-4 h-4 text-amber-500" />}
        maxWidth="lg"
      >
        <div className="space-y-4">
          {(() => {
            const hintKey = `${activeQuestion.id}::${language}`;
            const isLoading = hintLoading[hintKey];
            const rawHint =
              language !== "en"
                ? vernacularHints[hintKey]
                : dynamicHints[activeQuestion.id] ||
                parseExplanation(activeQuestion.aiExplanation)?.hint ||
                (!isLoading ? getQuestionHint(activeQuestion) : null);

            const isJunk = isPlaceholderHint(rawHint);
            const currentHint = !isJunk ? rawHint : null;

            if (isLoading || (!currentHint && language !== "en")) {
              return (
                <div className="py-6 text-center space-y-3 font-sans">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Sparkles className="w-4 h-4 animate-spin text-amber-500" />
                    <span>Preparing hint in {langMeta.nativeName}...</span>
                  </div>
                </div>
              );
            }

            if (currentHint) {
              return (
                <StructuredHintView
                  hint={currentHint}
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
              <p className="text-xs text-zinc-500">
                Tap Regenerate below to generate a strategic clue in {langMeta.nativeName}.
              </p>
            );
          })()}

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2">
            <AppleButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => loadAiHintIfNeeded(activeQuestion.id, true)}
              disabled={hintLoading[`${activeQuestion.id}::${language}`]}
              icon={<Sparkles className="w-3.5 h-3.5 text-amber-500" />}
            >
              Regenerate ({langMeta.shortLabel})
            </AppleButton>
            <AppleButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => toggleHint(activeQuestion.id)}
            >
              Got it, let me solve →
            </AppleButton>
          </div>
        </div>
      </AppleModal>
    </div>
  );
}
