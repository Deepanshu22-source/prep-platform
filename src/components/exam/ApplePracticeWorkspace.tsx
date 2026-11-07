"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
import { cleanShiftLabel } from "@/lib/examUtils";
import { 
  ChevronLeft, 
  ChevronRight, 
  Sun, 
  Moon, 
  Sparkles, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  Layers, 
  ArrowRight,
  BookOpen,
  Calendar,
  X,
  Lightbulb,
  AlertCircle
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

interface ApplePracticeWorkspaceProps {
  questions: any[];
  currentIndex: number;
  telemetry: Record<string, QuestionTelemetry>;
  onSelectOption: (option: string) => void;
  onNavigate: (index: number) => void;
  onClearResponse: () => void;
  onSubmit: () => void;
  onExit: () => void;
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

import { getQuestionHint, parseExplanation, QuestionHint } from "@/lib/hintEngine";
import {
  getOrGenerateQuestionExplanation,
  getOrGenerateQuestionHint,
} from "@/actions/autoExplanation";
import { Loader2 } from "lucide-react";

function getOfficialKeyDisplay(activeQuestion: any, options: string[]) {
  if (!activeQuestion) return { label: "", letter: null, detail: null };
  const raw = String(activeQuestion.correctAnswer || "").trim();

  // 1. Single letter (A, B, C, D, E)
  if (/^[A-E]$/i.test(raw)) {
    const letter = raw.toUpperCase();
    const idx = ["A", "B", "C", "D", "E"].indexOf(letter);
    const optText = options[idx];
    return {
      label: `Option ${letter}`,
      letter,
      detail: optText || null
    };
  }

  // 2. Numeric 1-5 (NTA standard format)
  if (/^[1-5]$/.test(raw)) {
    const idx = parseInt(raw, 10) - 1;
    const letter = ["A", "B", "C", "D", "E"][idx];
    const optText = options[idx];
    return {
      label: `Option ${letter}`,
      letter,
      detail: optText || null
    };
  }

  // 3. Match against options array (accounting for MathML or LaTeX differences)
  const cleanRaw = raw.replace(/<[^>]*>/g, '').replace(/[\$\\ ]/g, '').trim();
  for (let i = 0; i < options.length; i++) {
    const opt = options[i] || "";
    const cleanOpt = opt.replace(/<[^>]*>/g, '').replace(/[\$\\ ]/g, '').trim();
    if (opt === raw || (cleanOpt && cleanOpt === cleanRaw)) {
      const letter = ["A", "B", "C", "D", "E"][i];
      return {
        label: `Option ${letter}`,
        letter,
        detail: opt
      };
    }
  }

  // 4. Numerical question type
  if (activeQuestion.type === "NUMERICAL") {
    const cleanNum = raw.replace(/<[^>]*>/g, '').replace(/[\$]/g, '').trim();
    return {
      label: cleanNum || raw,
      letter: null,
      detail: null
    };
  }

  // 5. Fallback: clean tags if it looks like MathML
  const cleanFallback = raw.replace(/<[^>]*>/g, '').replace(/[\$]/g, '').trim();
  return {
    label: cleanFallback || raw,
    letter: null,
    detail: null
  };
}

const renderExplanationContent = (
  activeQuestion: any,
  options: string[],
  targetExam: string,
  healed?: any,
  isHealing?: boolean
) => {
  if (isHealing) {
    return (
      <div className="flex items-center gap-2.5 p-4 rounded-xl bg-zinc-50 dark:bg-white/[0.04] text-xs font-mono text-zinc-600 dark:text-zinc-400 animate-pulse border border-zinc-200 dark:border-white/10 font-sans">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
        <span>Generating step-by-step mathematical derivation & saving to database...</span>
      </div>
    );
  }

  const parsed = healed || parseExplanation(activeQuestion?.aiExplanation);

  // 1. If solutionHtml exists (e.g. from official JEE/NEET source)
  if (parsed?.solutionHtml) {
    return (
      <div className="space-y-3 font-sans">
        <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
          <span>📐</span>
          <span>Official Step-by-Step Derivation</span>
        </h4>
        <div className="p-4 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 shadow-2xs text-zinc-900 dark:text-zinc-100 leading-relaxed font-sans">
          <MathText content={parsed.solutionHtml} className="text-zinc-900 dark:text-zinc-100" />
        </div>
      </div>
    );
  }

  // 2. If structured stepByStep / concept / formula / examTrick exists
  if (parsed?.stepByStep || parsed?.concept || parsed?.formula || parsed?.examTrick) {
    return (
      <div className="space-y-3 font-sans">
        {parsed.stepByStep && (
          <div className="p-4 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 shadow-2xs">
            <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
              <span>✍️</span>
              <span>Step-by-Step Solution</span>
            </h4>
            <div className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
              <MathText content={parsed.stepByStep} className="text-zinc-900 dark:text-zinc-100" />
            </div>
          </div>
        )}

        {parsed.concept && (
          <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-500/20">
            <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-900 dark:text-indigo-300 mb-1.5 flex items-center gap-1.5">
              <span>💡</span>
              <span>Core Concept</span>
            </h4>
            <div className="text-sm text-indigo-950 dark:text-indigo-100 leading-relaxed">
              <MathText content={parsed.concept} className="text-indigo-950 dark:text-indigo-100" />
            </div>
          </div>
        )}

        {parsed.formula && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-500/20">
            <h4 className="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-300 mb-1.5 flex items-center gap-1.5">
              <span>📐</span>
              <span>Governing Formula & Rules</span>
            </h4>
            <div className="text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
              <MathText content={parsed.formula} className="text-amber-950 dark:text-amber-100" />
            </div>
          </div>
        )}

        {parsed.examTrick && (
          <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/80 dark:border-teal-500/20">
            <h4 className="font-bold text-xs uppercase tracking-wider text-teal-900 dark:text-teal-300 mb-1.5 flex items-center gap-1.5">
              <span>⚡</span>
              <span>Exam Pacing & Elimination Trick</span>
            </h4>
            <div className="text-sm text-teal-950 dark:text-teal-100 leading-relaxed">
              <MathText content={parsed.examTrick} className="text-teal-950 dark:text-teal-100" />
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. If plain text explanation exists
  const textContent = parsed?.text || activeQuestion?.explanation;
  if (textContent) {
    return (
      <div className="space-y-2 font-sans">
        <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
          <span>📖</span>
          <span>Verified Solution</span>
        </h4>
        <div className="p-4 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 shadow-2xs text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
          <MathText content={textContent} className="text-zinc-900 dark:text-zinc-100" />
        </div>
      </div>
    );
  }

  // 4. Default fallback: Pedagogical statement with official key
  const officialKey = getOfficialKeyDisplay(activeQuestion, options);
  return (
    <div className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed space-y-2 font-sans">
      <p className="font-bold text-zinc-900 dark:text-white">
        Official Verified Answer:
      </p>
      <div className="p-3.5 rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 shadow-2xs">
        <MathText 
          content={`The official verified answer according to ${targetExam} answer key is **${officialKey.label}**${officialKey.detail ? ` (${officialKey.detail})` : ""}.`}
          className="text-zinc-900 dark:text-zinc-100"
        />
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Calibrated specifically against official NTA / exam agency standards. Ideal solve pacing: {activeQuestion?.idealTime || 60} seconds.
      </p>
    </div>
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

  // Dynamic Horizontal Palette Auto-Centering Refs
  const paletteScrollRef = useRef<HTMLDivElement>(null);
  const activePaletteButtonRef = useRef<HTMLButtonElement>(null);

  // Precision horizontal auto-centering: uses getBoundingClientRect to guarantee active Q is centered
  useEffect(() => {
    const scrollPaletteToActive = (smooth: boolean = true) => {
      const container = paletteScrollRef.current;
      const activeBtn = activePaletteButtonRef.current;
      if (!container || !activeBtn) return;

      const containerRect = container.getBoundingClientRect();
      const buttonRect = activeBtn.getBoundingClientRect();

      // Exact pixel position of the button inside the scroll track, immune to page margins and zoom
      const absolutePositionInTrack = container.scrollLeft + (buttonRect.left - containerRect.left);
      const targetScrollLeft = absolutePositionInTrack - (containerRect.width / 2) + (buttonRect.width / 2);

      container.scrollTo({
        left: Math.max(0, targetScrollLeft),
        behavior: smooth ? "smooth" : "auto",
      });
    };

    // Immediate smooth scroll on question switch
    scrollPaletteToActive(true);

    // Frame-aligned follow-up ensuring precision after browser DOM reflow
    const rafId = requestAnimationFrame(() => scrollPaletteToActive(false));
    return () => cancelAnimationFrame(rafId);
  }, [currentIndex, questions.length]);

  const loadAiHintIfNeeded = (qId: string) => {
    if (dynamicHints[qId] || hintLoading[qId]) return;
    const q = questions.find((item) => item.id === qId) || activeQuestion;
    if (!q) return;

    const parsed = parseExplanation(q.aiExplanation);
    if (parsed?.hint) {
      setDynamicHints((prev) => ({ ...prev, [qId]: parsed.hint }));
      return;
    }

    const local = getQuestionHint(q);
    if (
      local &&
      !local.title.startsWith("Governing Law for") &&
      !local.title.startsWith("Approach Guide")
    ) {
      setDynamicHints((prev) => ({ ...prev, [qId]: local }));
      return;
    }

    // Trigger Gemini self-healing on-demand
    setHintLoading((prev) => ({ ...prev, [qId]: true }));
    getOrGenerateQuestionHint(qId)
      .then((res) => {
        if (res.success && res.hint) {
          setDynamicHints((prev) => ({ ...prev, [qId]: res.hint! }));
        }
      })
      .catch((err) => console.warn("Failed to generate AI hint:", err))
      .finally(() => {
        setHintLoading((prev) => ({ ...prev, [qId]: false }));
      });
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

  // Auto-heal solution if absent when revealed/expanded
  useEffect(() => {
    if (!activeQuestion?.id) return;
    loadAiHintIfNeeded(activeQuestion.id);

    const isExpanded =
      (activeStats.isCorrect || revealedSolutions[activeQuestion.id]) &&
      drillExplanations[activeQuestion.id];
    if (!isExpanded) return;

    const parsed =
      healedExplanations[activeQuestion.id] ||
      parseExplanation(activeQuestion.aiExplanation);
    const hasSolution =
      parsed &&
      (parsed.solutionHtml ||
        parsed.stepByStep ||
        parsed.concept ||
        (parsed.text && parsed.text.length > 20));

    if (!hasSolution && !healingLoading[activeQuestion.id]) {
      setHealingLoading((prev) => ({ ...prev, [activeQuestion.id]: true }));
      getOrGenerateQuestionExplanation(activeQuestion.id)
        .then((res) => {
          if (res.success && res.explanation) {
            setHealedExplanations((prev) => ({
              ...prev,
              [activeQuestion.id]: res.explanation,
            }));
          }
        })
        .finally(() => {
          setHealingLoading((prev) => ({
            ...prev,
            [activeQuestion.id]: false,
          }));
        });
    }
  }, [
    activeQuestion?.id,
    drillExplanations,
    revealedSolutions,
    activeStats.isCorrect,
    healedExplanations,
    healingLoading,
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
  const hasNextSprint = totalAvailableQuestions > 0 && nextOffset < totalAvailableQuestions;

  const handleCompleteClick = () => {
    // If there are more questions remaining in the chapter, do NOT block the student with a sprint modal!
    // Seamlessly transition into the next questions:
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
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 select-none ${
        paperMode ? "bg-[#F7F5F0] text-zinc-900" : "bg-[#F9FAFB] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100"
      }`}
    >
      {/* ── TOP SUBTLE PROGRESS BAR ────────────────────────────────────── */}
      <div className="w-full h-1 bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* ── 1. MINIMAL APPLE HEADER ────────────────────────────────────── */}
      <header
        className={`sticky top-0 z-40 px-4 sm:px-6 h-14 border-b flex items-center justify-between backdrop-blur-2xl transition-colors ${
          paperMode
            ? "bg-white/80 border-black/[0.08]"
            : "bg-white/80 dark:bg-[#060813]/85 border-black/[0.08] dark:border-white/[0.08]"
        }`}
      >
        {/* Left: Exit & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onExit}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              paperMode
                ? "bg-black/[0.04] text-zinc-700 hover:bg-black/[0.08]"
                : "bg-black/[0.04] dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-black dark:hover:text-white border border-black/[0.08] dark:border-white/[0.08]"
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>

          <div className="hidden sm:block truncate">
            <h1 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 truncate max-w-[320px] md:max-w-md">
              {examTitle || targetExam}
            </h1>
          </div>
        </div>

        {/* Center: Question Counter Pill (Clickable to open jump drawer) */}
        <button
          onClick={() => setShowPaletteDrawer(true)}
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
        </button>

        {/* Right: Controls & Complete Button */}
        <div className="flex items-center gap-2">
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

          {/* Language toggle */}
          <button
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold border transition-all cursor-pointer ${
              paperMode
                ? "bg-black/[0.04] text-zinc-800 border-black/[0.08]"
                : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:text-black dark:hover:text-white"
            }`}
          >
            {language === "en" ? "EN" : "HI"}
          </button>

          {/* Time Spent Pill */}
          <div
            className={`hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
              paperMode
                ? "bg-black/[0.02] border-black/[0.06] text-zinc-600"
                : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400"
            }`}
          >
            {formatTime(totalSeconds)}
          </div>

          {/* Complete Session Button */}
          <button
            onClick={onSubmit}
            className="px-4 py-1.5 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
          >
            Finish
          </button>
        </div>
      </header>

      {/* ── 2. CENTERED READING CANVAS ─────────────────────────────────── */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 flex flex-col justify-between">
        <div key={activeQuestion.id || currentIndex} className="space-y-6 animate-in fade-in duration-150">
          
          {/* Question Metadata Row */}
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-sm text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <span>Question {currentIndex + 1 + currentOffset}</span>
                {totalAvailableQuestions > 0 && (
                  <span className="text-zinc-400 font-normal text-xs">
                    of {totalAvailableQuestions}
                  </span>
                )}
              </span>

              {/* Status Badge (Solved Correct / Mistake) */}
              {activeStats.selectedOption !== null && activeStats.selectedOption !== "" && (
                activeStats.isCorrect ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Solved Correct</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    <span>Past Mistake</span>
                  </span>
                )
              )}

              {/* Year & Shift Pill */}
              {activeQuestion.year && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold border transition-colors shadow-xs ${
                    paperMode
                      ? "bg-amber-100/90 text-amber-950 border-amber-300"
                      : "bg-amber-100/80 text-amber-950 border-amber-300/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 text-amber-800 dark:text-amber-400 shrink-0" />
                  <span>
                    {activeQuestion.year}
                    {activeQuestion.shift && activeQuestion.shift !== "null"
                      ? (() => {
                          const c = cleanShiftLabel(activeQuestion.shift, activeQuestion.year);
                          return c ? ` • ${c}` : "";
                        })()
                      : ""}
                  </span>
                </span>
              )}

              {/* Chapter Pill */}
              {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-colors truncate max-w-[260px] sm:max-w-none shadow-xs ${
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

            <div className="flex items-center gap-2">
              <BookmarkButton questionId={activeQuestion.id} variant="compact" />
              <ReportQuestionModal
                questionId={activeQuestion.id}
                questionText={activeQuestion.text}
                currentAnswer={activeQuestion.correctAnswer}
                variant="compact"
              />
            </div>
          </div>

          {/* MARKS-style Inline Question Palette Navigator Strip */}
          <div className="flex items-center gap-2 py-1.5 px-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] overflow-hidden shadow-2xs">
            <span className="text-[10px] font-mono uppercase text-zinc-400 font-bold px-1 shrink-0 flex items-center gap-1 select-none">
              <span>Palette:</span>
            </span>

            {/* Scrollable Question Number Track (Auto-Centers Active Question) */}
            <div 
              ref={paletteScrollRef}
              className="relative flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
            >
              {questions.map((q, qIdx) => {
                const stat = telemetry[q.id];
                const isCurrent = qIdx === currentIndex;
                const isAnswered = stat?.selectedOption !== null && stat?.selectedOption !== "";
                const isCorrect = stat?.isCorrect;
                const absoluteNum = qIdx + 1 + currentOffset;

                return (
                  <button
                    key={q.id}
                    ref={isCurrent ? activePaletteButtonRef : null}
                    type="button"
                    onClick={() => onNavigate(qIdx)}
                    className={`
                      min-w-[32px] h-7 px-2 rounded-lg font-mono text-[11px] font-bold flex items-center justify-center transition-all cursor-pointer shrink-0 select-none
                      ${
                        isCurrent
                          ? "ring-2 ring-blue-500 bg-blue-500 text-white font-black scale-105 shadow-xs"
                          : isAnswered
                          ? isCorrect
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40"
                            : "bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40"
                          : "bg-white dark:bg-white/[0.04] text-zinc-500 dark:text-zinc-400 border border-black/[0.06] dark:border-white/[0.06] hover:text-black dark:hover:text-white"
                      }
                    `}
                    title={`Q${absoluteNum}: ${isAnswered ? (isCorrect ? "Correct ✓" : "Mistake ✗") : "Unattempted"}`}
                  >
                    <span>{absoluteNum}</span>
                  </button>
                );
              })}
            </div>

            {/* Fixed Drawer Trigger Button (Never Collides with Numbers) */}
            <div className="shrink-0 pl-2 border-l border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowPaletteDrawer(true)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.05] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3 h-3 text-blue-500" />
                <span>All Qs ({totalAvailableQuestions || totalQuestions}) ▾</span>
              </button>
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

          {/* Question Text */}
          <div className="text-[17px] sm:text-[19px] leading-relaxed font-semibold text-zinc-900 dark:text-zinc-100">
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

          {/* Attached Diagrams */}
          {activeQuestion.imageUrls && activeQuestion.imageUrls.length > 0 && (
            <div className="my-4 max-w-xl flex flex-col gap-4">
              {activeQuestion.imageUrls.map((url: string, idx: number) => {
                const text =
                  language === "hi" && activeQuestion.text_hi
                    ? activeQuestion.text_hi
                    : activeQuestion.text;
                if (text && (text.includes(`[IMAGE_${idx + 1}]`) || text.includes(url))) {
                  return null;
                }
                return (
                  <img
                    key={idx}
                    src={url}
                    alt={`Diagram ${idx + 1}`}
                    className="w-full h-auto rounded-2xl border border-white/[0.08] bg-black/20"
                  />
                );
              })}
            </div>
          )}

          {/* Progressive Hint Card */}
          {hintsOpen[activeQuestion.id] && (() => {
            const isLoading = hintLoading[activeQuestion.id];
            const currentHint =
              dynamicHints[activeQuestion.id] ||
              parseExplanation(activeQuestion.aiExplanation)?.hint ||
              (!isLoading ? getQuestionHint(activeQuestion) : null);

            return (
              <div id="practice-hint-card" className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/20 border border-amber-300/80 dark:border-amber-500/30 text-amber-950 dark:text-amber-100 shadow-xs animate-in fade-in slide-in-from-top-1 duration-150 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 font-mono">
                    <span>{currentHint?.icon || "💡"}</span>
                    <span>Hint: {currentHint?.title || (isLoading ? "Calibrating..." : "Approach Guide")}</span>
                    {isLoading && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-normal text-amber-600 dark:text-amber-400 ml-2">
                        <Sparkles className="w-3 h-3 animate-spin text-amber-500" />
                        <span>Formulating AI hint...</span>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleHint(activeQuestion.id)}
                    className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white p-0.5 rounded cursor-pointer"
                    title="Close hint"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 font-sans">
                  {isLoading ? (
                    <div className="animate-pulse space-y-2 py-1">
                      <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
                        <Sparkles className="w-3.5 h-3.5 animate-spin text-amber-500" />
                        <span>Formulating pedagogical clue for this specific question...</span>
                      </div>
                      <div className="h-3.5 bg-amber-200/60 dark:bg-amber-800/40 rounded w-3/4" />
                      <div className="h-3.5 bg-amber-200/40 dark:bg-amber-800/30 rounded w-1/2" />
                    </div>
                  ) : currentHint ? (
                    <div className="space-y-2.5">
                      <div>
                        {currentHint.strategy && (
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80 dark:text-amber-400/85 mb-0.5">
                            Clue 1 • Core Concept
                          </div>
                        )}
                        <MathText
                          content={currentHint.concept || currentHint.content}
                          className="text-zinc-900 dark:text-zinc-100"
                        />
                      </div>

                      {currentHint.strategy && (
                        <div className="pt-2 border-t border-amber-200/60 dark:border-amber-800/40">
                          {!revealedStrategy[activeQuestion.id] ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedStrategy((prev) => ({
                                  ...prev,
                                  [activeQuestion.id]: true,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 hover:underline cursor-pointer transition-colors"
                            >
                              <span>Still stuck? Reveal Step 2 Strategy</span>
                              <span className="text-amber-600 dark:text-amber-400">→</span>
                            </button>
                          ) : (
                            <div className="space-y-1 animate-in fade-in duration-200">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80 dark:text-amber-400/85">
                                Clue 2 • Solving Strategy
                              </div>
                              <MathText
                                content={currentHint.strategy}
                                className="text-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="animate-pulse space-y-1.5 py-1">
                      <div className="h-3.5 bg-amber-200/60 dark:bg-amber-800/40 rounded w-3/4" />
                      <div className="h-3.5 bg-amber-200/40 dark:bg-amber-800/30 rounded w-1/2" />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Options / Answer Input */}
          {isBoardExamActive &&
          (activeQuestion.type === "SUBJECTIVE" || !options.length) ? (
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
          ) : activeQuestion.type === "NUMERICAL" ? (
            <div className="max-w-sm mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-mono uppercase tracking-wider font-bold text-zinc-800 dark:text-zinc-200">
                  Enter Numerical Answer
                </label>
                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                  Integer or Decimal
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  className={`w-full rounded-2xl p-4 text-xl font-mono font-bold outline-none border-2 transition-all shadow-xs ${
                    activeStats.selectedOption !== null && activeStats.selectedOption !== ""
                      ? activeStats.isCorrect
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/20 dark:text-emerald-100 dark:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15"
                        : "bg-rose-50 border-rose-400 text-rose-950 dark:bg-rose-950/20 dark:text-rose-100 dark:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
                      : paperMode
                      ? "bg-amber-50/70 border-amber-300 text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/15"
                      : "bg-white dark:bg-[#12131A] border-zinc-300 dark:border-white/[0.18] text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-4 focus:ring-emerald-500/15"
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
              <p className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                Official NTA numerical format: Enter the exact integer or decimal value without units.
              </p>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {options.map((opt, i) => {
                if (!opt) return null;
                const isSelected = activeStats.selectedOption === opt;
                const hasAnswered = activeStats.selectedOption !== null;
                const isOptionCorrect = activeStats.isCorrect && isSelected;
                const isOptionWrong = !activeStats.isCorrect && isSelected;
                
                const isRevealed = Boolean(revealedSolutions[activeQuestion.id]);
                // In Option A, only reveal the official answer if the student explicitly unlocked "Reveal Solution"
                const isOfficialAnswer =
                  isRevealed &&
                  hasAnswered &&
                  !activeStats.isCorrect &&
                  (String(activeQuestion.correctAnswer).trim() === ["A", "B", "C", "D", "E"][i] ||
                    String(activeQuestion.correctAnswer).trim() === String(i + 1) ||
                    String(activeQuestion.correctAnswer).trim() === opt.trim() ||
                    getOfficialKeyDisplay(activeQuestion, options).letter === ["A", "B", "C", "D", "E"][i]);

                const letter = ["A", "B", "C", "D", "E"][i] || String(i + 1);

                let displayOpt = opt;
                if (language === "hi") {
                  if (i === 0 && activeQuestion.optA_hi) displayOpt = activeQuestion.optA_hi;
                  if (i === 1 && activeQuestion.optB_hi) displayOpt = activeQuestion.optB_hi;
                  if (i === 2 && activeQuestion.optC_hi) displayOpt = activeQuestion.optC_hi;
                  if (i === 3 && activeQuestion.optD_hi) displayOpt = activeQuestion.optD_hi;
                  if (i === 4 && activeQuestion.optE_hi) displayOpt = activeQuestion.optE_hi;
                }

                return (
                  <div
                    key={i}
                    onClick={() => onSelectOption(opt)}
                    className={`
                      flex items-center p-4 rounded-2xl border cursor-pointer transition-all duration-150 min-h-[58px] group
                      ${
                        isOptionCorrect
                          ? "bg-emerald-500/15 border-emerald-500 text-zinc-900 dark:text-white font-medium shadow-xs"
                          : isOptionWrong
                          ? "bg-rose-500/15 border-rose-500 text-zinc-900 dark:text-white shadow-xs"
                          : isOfficialAnswer
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-200"
                          : isSelected
                          ? "bg-black/[0.06] dark:bg-white/[0.08] border-black/30 dark:border-white/40 text-zinc-900 dark:text-white font-medium shadow-xs"
                          : paperMode
                          ? "bg-white border-black/[0.08] hover:border-black/[0.16] text-zinc-800"
                          : "bg-white dark:bg-[#12131A] border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] text-zinc-900 dark:text-zinc-300 shadow-xs"
                      }
                    `}
                  >
                    {/* Key Pill */}
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono text-xs font-semibold mr-3.5 shrink-0 border transition-colors ${
                        isOptionCorrect
                          ? "bg-emerald-500 border-emerald-400 text-black font-bold"
                          : isOptionWrong
                          ? "bg-rose-500 border-rose-400 text-white font-bold"
                          : isOfficialAnswer
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-700 dark:text-emerald-300 font-bold"
                          : isSelected
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent font-bold"
                          : paperMode
                          ? "bg-zinc-100 border-zinc-200 text-zinc-900 group-hover:text-black font-bold"
                          : "bg-zinc-100 dark:bg-white/[0.08] border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-300 group-hover:text-black dark:group-hover:text-white font-bold"
                      }`}
                    >
                      {letter}
                    </div>

                    {/* Option Text */}
                    <div className="flex-1 text-[15px] sm:text-[16px] leading-snug font-medium text-zinc-900 dark:text-zinc-100">
                      <MathText
                        content={
                          displayOpt &&
                          (displayOpt.includes("\\") ||
                            displayOpt.includes("^") ||
                            displayOpt.includes("_")) &&
                          !displayOpt.includes("$") &&
                          !displayOpt.includes("![")
                            ? `$${displayOpt}$`
                            : displayOpt || ""
                        }
                        className="text-zinc-900 dark:text-zinc-100"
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

          {/* ── 3. INSTANT STEP-BY-STEP DERIVATION & GUIDED RETRY ───────── */}
          {activeStats.selectedOption !== null && activeStats.selectedOption !== "" && (
            <div
              className={`p-5 rounded-2xl border transition-all mt-6 space-y-3.5 shadow-xs ${
                activeStats.isCorrect
                  ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-100"
                  : "bg-amber-50/90 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/30 text-amber-950 dark:text-amber-100"
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-2.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`font-bold text-sm flex items-center gap-1.5 ${
                      activeStats.isCorrect
                        ? "text-emerald-800 dark:text-emerald-400"
                        : "text-amber-900 dark:text-amber-400"
                    }`}
                  >
                    {activeStats.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>✓ Correct!</span>
                      </>
                    ) : !revealedSolutions[activeQuestion.id] ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Not quite! Try again</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>Review Solution</span>
                      </>
                    )}
                  </span>
                  
                  {/* Official Key Badge - Only shown if correct OR explicitly revealed */}
                  {(activeStats.isCorrect || revealedSolutions[activeQuestion.id]) ? (
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border shadow-2xs ${
                        activeStats.isCorrect
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30"
                          : "bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-500/30"
                      }`}
                    >
                      Official Key: {getOfficialKeyDisplay(activeQuestion, options).label}
                    </span>
                  ) : (
                    <span className="text-xs text-amber-800/80 dark:text-amber-300/80 font-sans">
                      Rethink your steps or check the hint to solve it yourself!
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* If incorrect and not yet revealed: show Hint & Reveal Solution buttons */}
                  {!activeStats.isCorrect && !revealedSolutions[activeQuestion.id] && (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleHint(activeQuestion.id)}
                        className="text-xs font-bold px-3 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>{hintsOpen[activeQuestion.id] ? "Hide Hint" : "Open Hint"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRevealSolution(activeQuestion.id)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white dark:bg-white/10 hover:bg-zinc-100 dark:hover:bg-white/20 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-white/10 shadow-2xs transition-all cursor-pointer"
                      >
                        Reveal Solution
                      </button>
                    </>
                  )}

                  {/* If correct OR explicitly revealed: show step derivation toggle */}
                  {(activeStats.isCorrect || revealedSolutions[activeQuestion.id]) && (
                    <button
                      onClick={() => toggleDrillExplanation(activeQuestion.id)}
                      className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-white dark:bg-white/10 hover:bg-zinc-100 dark:hover:bg-white/20 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-white/10 shadow-2xs transition-all cursor-pointer"
                    >
                      {drillExplanations[activeQuestion.id]
                        ? "Hide Solution"
                        : "Show Step Derivation →"}
                    </button>
                  )}
                </div>
              </div>

              {/* Step Derivation details if revealed/expanded */}
              {(activeStats.isCorrect || revealedSolutions[activeQuestion.id]) && drillExplanations[activeQuestion.id] && (
                <div className="pt-4 border-t border-zinc-200/80 dark:border-white/10">
                  {renderExplanationContent(
                    activeQuestion,
                    options,
                    targetExam,
                    healedExplanations[activeQuestion.id],
                    healingLoading[activeQuestion.id]
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── 4. APPLE FLOATING BOTTOM DOCK (ERGONOMIC FIXED THUMB ZONE) ───── */}
        <div className="fixed bottom-4 sm:bottom-6 left-0 right-0 z-30 pointer-events-none px-3 sm:px-4 flex justify-center">
          <div className="w-auto min-w-[280px] max-w-md p-1.5 rounded-full bg-white/95 dark:bg-[#12131A]/95 border border-zinc-200/90 dark:border-white/[0.12] backdrop-blur-2xl flex items-center justify-between gap-1.5 sm:gap-2 shadow-2xl pointer-events-auto">
            <button
              disabled={currentIndex === 0}
              onClick={() => onNavigate(currentIndex - 1)}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-all flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {/* Placement A: Hint Button in Floating Bottom Dock */}
            <button
              type="button"
              onClick={() => {
                const nextState = !hintsOpen[activeQuestion.id];
                toggleHint(activeQuestion.id);
                if (nextState) {
                  setTimeout(() => {
                    document.getElementById("practice-hint-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }, 60);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-[0.96] cursor-pointer shrink-0 ${
                hintsOpen[activeQuestion.id]
                  ? "bg-amber-400 text-black border border-amber-500 shadow-amber-500/20"
                  : "bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/30"
              }`}
              title="Need a hint? (Does not reveal answer)"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>Hint</span>
            </button>

            <button
              onClick={onClearResponse}
              disabled={activeStats.selectedOption === null}
              className="text-[11px] font-mono font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 disabled:opacity-20 cursor-pointer px-2 shrink-0"
            >
              Clear
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                onClick={() => onNavigate(currentIndex + 1)}
                className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all flex items-center gap-1 cursor-pointer active:scale-[0.98] shrink-0"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : hasNextSprint ? (
              <button
                onClick={() => {
                  router.push(
                    `/exam?type=chapter&chapterId=${chapterId}&exam=${encodeURIComponent(
                      targetExam
                    )}&count=all&startIndex=${nextOffset}`
                  );
                }}
                className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all flex items-center gap-1 cursor-pointer active:scale-[0.98] shrink-0"
              >
                <span>Next (Q#{nextOffset + 1})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleCompleteClick}
                className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer active:scale-[0.98] shrink-0"
              >
                <span>Complete Chapter</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </main>

      {/* ── 5. JUMP DRAWER (OVERVIEW PALETTE SHEET) ───────────────────── */}
      {showPaletteDrawer && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Practice Questions Overview
                </h3>
              </div>
              <button
                onClick={() => setShowPaletteDrawer(false)}
                className="p-1 rounded-full text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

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
                      onNavigate(idx);
                      setShowPaletteDrawer(false);
                    }}
                    className={`
                      h-10 rounded-xl font-mono text-xs font-semibold flex items-center justify-center transition-all cursor-pointer relative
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
        </div>
      )}

      {/* ── 6. APPLE SPRINT CELEBRATION SHEET ─────────────────────────── */}
      {showSprintCelebration && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12131A] border border-white/[0.12] rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-6 shadow-2xl relative overflow-hidden">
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
                className="p-1 rounded-full text-zinc-400 hover:text-white cursor-pointer"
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
                    onClick={() => {
                      setShowSprintCelebration(false);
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
                    onClick={() => {
                      setShowSprintCelebration(false);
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
                  onClick={() => router.push("/library")}
                  className="py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 text-xs font-medium transition-all cursor-pointer"
                >
                  Exit to Library
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
