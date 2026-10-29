"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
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
  X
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
  const activeQuestion = questions[currentIndex];
  const activeStats = telemetry[activeQuestion?.id] || {
    selectedOption: null,
    isCorrect: false,
    status: "UNATTEMPTED",
  };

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
  const sprintAccuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const nextOffset = currentOffset + totalQuestions;
  const hasNextSprint = totalAvailableQuestions > 0 && nextOffset < totalAvailableQuestions;

  const handleCompleteClick = () => {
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
        if (currentIndex < totalQuestions - 1) onNavigate(currentIndex + 1);
      } else if (e.key === "Enter") {
        if (currentIndex < totalQuestions - 1) {
          onNavigate(currentIndex + 1);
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
        paperMode ? "bg-[#F7F5F0] text-zinc-900" : "bg-[#060813] text-zinc-100"
      }`}
    >
      {/* ── TOP SUBTLE PROGRESS BAR ────────────────────────────────────── */}
      <div className="w-full h-1 bg-white/[0.06] overflow-hidden">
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
            : "bg-[#060813]/85 border-white/[0.08]"
        }`}
      >
        {/* Left: Exit & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onExit}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              paperMode
                ? "bg-black/[0.04] text-zinc-700 hover:bg-black/[0.08]"
                : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] hover:text-white border border-white/[0.08]"
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>

          <div className="hidden sm:block truncate">
            <h1 className="text-xs font-bold text-zinc-400 truncate max-w-[320px] md:max-w-md">
              {examTitle || targetExam}
            </h1>
          </div>
        </div>

        {/* Center: Question Counter Pill (Clickable to open jump drawer) */}
        <button
          onClick={() => setShowPaletteDrawer(true)}
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-mono font-medium transition-all cursor-pointer ${
            paperMode
              ? "bg-black/[0.03] border-black/[0.08] text-zinc-800 hover:bg-black/[0.06]"
              : "bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08] hover:text-white"
          }`}
          title="Click to jump to any question"
        >
          <Layers className="w-3 h-3 text-emerald-400" />
          <span>
            Q {currentIndex + 1} of {totalQuestions}
          </span>
          <span className="text-[10px] opacity-60">
            ({answeredCount} answered)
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
                : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:text-white"
            }`}
            title={paperMode ? "Switch to Dark" : "Paper Canvas (Eye Comfort)"}
          >
            {paperMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          {/* Language toggle */}
          <button
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold border transition-all cursor-pointer ${
              paperMode
                ? "bg-black/[0.04] text-zinc-800 border-black/[0.08]"
                : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:text-white"
            }`}
          >
            {language === "en" ? "EN" : "HI"}
          </button>

          {/* Time Spent Pill */}
          <div
            className={`hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
              paperMode
                ? "bg-black/[0.02] border-black/[0.06] text-zinc-600"
                : "bg-white/[0.02] border-white/[0.06] text-zinc-400"
            }`}
          >
            {formatTime(totalSeconds)}
          </div>

          {/* Complete Session Button */}
          <button
            onClick={onSubmit}
            className="px-4 py-1.5 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
          >
            Finish
          </button>
        </div>
      </header>

      {/* ── 2. CENTERED READING CANVAS ─────────────────────────────────── */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-between">
        <div className="space-y-6">
          
          {/* Question Metadata Row */}
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-sm text-zinc-400">
                Question {currentIndex + 1}
              </span>

              {/* Year & Shift Pill */}
              {activeQuestion.year && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
                    paperMode
                      ? "bg-amber-50 text-amber-900 border-amber-200"
                      : "bg-amber-500/10 text-amber-300 border-amber-500/20"
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>
                    {activeQuestion.year}
                    {activeQuestion.shift && activeQuestion.shift !== "null"
                      ? ` • ${activeQuestion.shift}`
                      : ""}
                  </span>
                </span>
              )}

              {/* Chapter Pill */}
              {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border truncate max-w-[240px] sm:max-w-none ${
                    paperMode
                      ? "bg-indigo-50 text-indigo-900 border-indigo-200"
                      : "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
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
          <div className="text-[17px] sm:text-[19px] leading-relaxed font-medium">
            <MathText
              content={
                language === "hi" && activeQuestion.text_hi
                  ? activeQuestion.text_hi
                  : activeQuestion.text
              }
              imageUrls={activeQuestion.imageUrls}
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
            <div className="max-w-xs mt-4">
              <label className="block text-xs font-mono uppercase text-zinc-400 mb-2 font-medium">
                Numerical Value
              </label>
              <input
                type="text"
                className={`w-full rounded-2xl p-4 text-lg font-mono outline-none border transition-all ${
                  paperMode
                    ? "bg-white border-zinc-300 text-zinc-900 focus:border-emerald-600"
                    : "bg-white/[0.03] border-white/[0.12] text-white focus:border-emerald-500"
                }`}
                placeholder="Type your answer"
                value={activeStats.selectedOption || ""}
                onChange={(e) => onSelectOption(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {options.map((opt, i) => {
                if (!opt) return null;
                const isSelected = activeStats.selectedOption === opt;
                const hasAnswered = activeStats.selectedOption !== null;
                const isOptionCorrect = activeStats.isCorrect && isSelected;
                const isOptionWrong = !activeStats.isCorrect && isSelected;
                
                // Show official answer highlight if user answered incorrectly
                const isOfficialAnswer =
                  hasAnswered &&
                  !activeStats.isCorrect &&
                  (String(activeQuestion.correctAnswer).trim() === ["A", "B", "C", "D", "E"][i] ||
                    String(activeQuestion.correctAnswer).trim() === String(i + 1) ||
                    String(activeQuestion.correctAnswer).trim() === opt.trim());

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
                          ? "bg-emerald-500/15 border-emerald-500 text-white font-medium shadow-xs"
                          : isOptionWrong
                          ? "bg-rose-500/15 border-rose-500 text-white shadow-xs"
                          : isOfficialAnswer
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
                          : isSelected
                          ? "bg-white/[0.08] border-white/40 text-white font-medium"
                          : paperMode
                          ? "bg-white border-black/[0.08] hover:border-black/[0.16] text-zinc-800"
                          : "bg-[#12131A] border-white/[0.08] hover:border-white/[0.16] hover:bg-white/[0.04] text-zinc-300"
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
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold"
                          : isSelected
                          ? "bg-white text-black border-white font-bold"
                          : paperMode
                          ? "bg-black/[0.04] border-black/[0.08] text-zinc-600 group-hover:text-black"
                          : "bg-white/[0.04] border-white/[0.08] text-zinc-400 group-hover:text-white"
                      }`}
                    >
                      {letter}
                    </div>

                    {/* Option Text */}
                    <div className="flex-1 text-[15px] sm:text-[16px] leading-snug">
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
                      <span className="text-[11px] font-mono text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 shrink-0 ml-2 font-medium">
                        Correct Answer
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── 3. INSTANT STEP-BY-STEP DERIVATION ──────────────────────── */}
          {activeStats.selectedOption !== null && (
            <div
              className={`p-5 rounded-2xl border transition-all mt-6 space-y-3 ${
                activeStats.isCorrect
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                  : "bg-white/[0.03] border-white/[0.08] text-zinc-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-semibold text-sm ${
                      activeStats.isCorrect ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {activeStats.isCorrect ? "✓ Correct!" : "Review Solution"}
                  </span>
                  <span className="text-xs font-mono text-zinc-400">
                    Official Key: Option {activeQuestion.correctAnswer}
                  </span>
                </div>

                <button
                  onClick={() => toggleDrillExplanation(activeQuestion.id)}
                  className="text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  {drillExplanations[activeQuestion.id]
                    ? "Hide Solution"
                    : "Show Step Derivation →"}
                </button>
              </div>

              {drillExplanations[activeQuestion.id] && (
                <div className="pt-3 border-t border-white/[0.08] text-xs leading-relaxed text-zinc-300 space-y-2">
                  <p className="font-semibold text-white">
                    Step-by-Step Derivation & Concept:
                  </p>
                  <p>
                    The official verified answer is{" "}
                    <strong>Option {activeQuestion.correctAnswer}</strong>.
                    Calibrated specifically against the syllabus for{" "}
                    <strong>{targetExam}</strong>. Ideal pacing target: 60 seconds.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── 4. APPLE FLOATING BOTTOM DOCK ────────────────────────────── */}
        <div className="pt-12 pb-4">
          <div className="max-w-md mx-auto p-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] backdrop-blur-2xl flex items-center justify-between gap-2 shadow-sm">
            <button
              disabled={currentIndex === 0}
              onClick={() => onNavigate(currentIndex - 1)}
              className="px-4 py-2 rounded-full text-xs font-medium text-zinc-400 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-all flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              onClick={onClearResponse}
              disabled={activeStats.selectedOption === null}
              className="text-[11px] font-mono text-zinc-500 hover:text-zinc-300 disabled:opacity-20 cursor-pointer px-2"
            >
              Clear
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                onClick={() => onNavigate(currentIndex + 1)}
                className="px-5 py-2 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all flex items-center gap-1 cursor-pointer active:scale-[0.98]"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5 text-black" />
              </button>
            ) : (
              <button
                onClick={handleCompleteClick}
                className="px-5 py-2 rounded-full bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer active:scale-[0.98]"
              >
                <span>Complete</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </main>

      {/* ── 5. JUMP DRAWER (OVERVIEW PALETTE SHEET) ───────────────────── */}
      {showPaletteDrawer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#12131A] border border-white/[0.08] rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Practice Questions Overview
                </h3>
              </div>
              <button
                onClick={() => setShowPaletteDrawer(false)}
                className="p-1 rounded-full text-zinc-400 hover:text-white cursor-pointer"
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

                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      onNavigate(idx);
                      setShowPaletteDrawer(false);
                    }}
                    className={`
                      h-10 rounded-xl font-mono text-xs font-semibold flex items-center justify-center transition-all cursor-pointer
                      ${
                        isCurrent
                          ? "ring-2 ring-white text-white font-bold bg-white/[0.15]"
                          : isAnswered
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-white/[0.04] text-zinc-400 border border-white/[0.08] hover:text-white"
                      }
                    `}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex items-center justify-between text-xs text-zinc-500 border-t border-white/[0.06]">
              <span>{answeredCount} of {totalQuestions} answered</span>
              <button
                onClick={() => setShowPaletteDrawer(false)}
                className="px-4 py-1.5 rounded-full bg-white/[0.05] text-white hover:bg-white/[0.1] cursor-pointer"
              >
                Resume
              </button>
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
                  className="w-full py-3.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span>
                    Start Next Sprint (Questions {nextOffset + 1}–{Math.min(totalAvailableQuestions, nextOffset + sprintSize)})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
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
