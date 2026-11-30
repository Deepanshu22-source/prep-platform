"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppleModal } from "@/components/ui";
import { triggerHaptic } from "@/lib/haptics";
import { 
  Zap, 
  Target, 
  Calendar, 
  BookOpen, 
  ArrowRight, 
  X, 
  CheckCircle2, 
  RotateCcw,
  Sparkles,
  Clock,
  Layers,
  Play,
  AlertCircle
} from "lucide-react";

interface ChapterSprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapterId: string;
  chapterName: string;
  subjectName: string;
  examName: string;
  totalQuestionCount?: number;
}

export default function ChapterSprintModal({
  isOpen,
  onClose,
  chapterId,
  chapterName,
  subjectName,
  examName,
  totalQuestionCount = 50,
}: ChapterSprintModalProps) {
  const router = useRouter();
  const [sprintCount, setSprintCount] = useState<number>(25);
  const [focusFilter, setFocusFilter] = useState<"unattempted" | "all" | "recent" | "mistakes">("all");
  const [savedProgress, setSavedProgress] = useState<{
    solved: number;
    correct?: number;
    incorrect?: number;
    accuracy?: number;
    lastOffset?: number;
    lastQuestionIndex?: number;
  }>({ solved: 0, lastOffset: 0 });

  // Read saved chapter progress and question status ledger from localStorage
  useEffect(() => {
    if (!chapterId || typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(`pp_ch_progress_${chapterId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.solved === "number") {
          setSavedProgress(parsed);
          // Default to unattempted focus if user has existing progress
          if (parsed.solved > 0 && parsed.solved < (totalQuestionCount || 50)) {
            setFocusFilter("unattempted");
          }
        }
      }
    } catch {}
  }, [chapterId, isOpen, totalQuestionCount]);

  if (!isOpen) return null;

  const total = totalQuestionCount > 0 ? totalQuestionCount : 50;
  const progressPercent = Math.min(100, Math.round((savedProgress.solved / total) * 100));
  const remaining = Math.max(0, total - savedProgress.solved);
  const nextQNum = Math.min(total, (savedProgress.lastQuestionIndex || (savedProgress.solved + 1)));
  const isCompleted = savedProgress.solved >= total;

  const handleStartSprint = (offset: number = 0, overrideFilter?: string) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    
    // If the student chose "All" or sprintCount equals/exceeds total, enable full chapter practice
    if (sprintCount >= total || sprintCount === 0) {
      params.set("count", "all");
    } else {
      params.set("count", String(sprintCount));
    }
    
    const activeFilter = overrideFilter !== undefined ? overrideFilter : focusFilter;

    if (activeFilter === "unattempted") {
      params.set("startIndex", String(savedProgress.solved));
      params.set("offset", String(savedProgress.solved));
    } else if (offset > 0) {
      params.set("startIndex", String(offset));
      params.set("offset", String(offset));
    }

    if (activeFilter === "recent") {
      params.set("filter", "recent");
    } else if (activeFilter === "mistakes") {
      params.set("filter", "mistakes");
    }

    onClose();
    router.push(`/exam?${params.toString()}`);
  };

  return (
    <AppleModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      surfaceClassName="bg-[#12131A] border border-white/[0.1] text-white"
      className="space-y-6"
    >
      {/* Close button */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic("light");
          onClose();
        }}
        aria-label="Close sprint sheet"
        className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-full text-zinc-400 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

        {/* 1. Header */}
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              Chapter Practice
            </span>
            <span className="text-xs text-zinc-500 font-medium truncate">
              {subjectName} • {examName}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {chapterName}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            {total} verified official questions calibrated with TCS / NTA patterns.
          </p>
        </div>

        {/* 2. MARKS/Testbook Chapter Progress & Auto-Resume Banner */}
        {savedProgress.solved > 0 && (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-white/[0.02] border border-blue-500/25 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  {isCompleted ? (
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Chapter Mastered (100% Solved)</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-blue-400">
                      <Sparkles className="w-4 h-4 text-blue-400" />
                      <span>In Progress: {savedProgress.solved} of {total} Solved ({progressPercent}%)</span>
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-2.5 mt-1 text-[11px] text-zinc-400">
                  {savedProgress.correct !== undefined && (
                    <span className="text-emerald-400 font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {savedProgress.correct} Correct
                    </span>
                  )}
                  {savedProgress.incorrect !== undefined && savedProgress.incorrect > 0 && (
                    <span className="text-rose-400 font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                      {savedProgress.incorrect} Mistakes
                    </span>
                  )}
                  <span>• {remaining} unattempted remaining</span>
                </div>
              </div>

              {!isCompleted && (
                <button
                  type="button"
                  onClick={() => handleStartSprint(savedProgress.solved, "unattempted")}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all active:scale-[0.98] cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume Q#{nextQNum}</span>
                </button>
              )}
            </div>

            {/* Subtle Progress Bar */}
            <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-300 ${isCompleted ? "bg-emerald-400" : "bg-blue-500"}`} 
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* 3. Interactive Question Matrix (MARKS App Style) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono uppercase text-zinc-400 font-medium">
            <span>Question Navigator ({total} Qs)</span>
            <span className="text-[10px] text-zinc-500">Click any Q# to jump</span>
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5 max-h-32 overflow-y-auto custom-scrollbar p-1.5 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
            {Array.from({ length: Math.min(total, 60) }).map((_, idx) => {
              const qNum = idx + 1;
              const isSolved = idx < savedProgress.solved;
              const isNext = idx === savedProgress.solved;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleStartSprint(idx)}
                  className={`
                    h-8 rounded-lg font-mono text-xs font-bold flex items-center justify-center transition-all cursor-pointer relative
                    ${
                      isSolved
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/35"
                        : isNext
                        ? "ring-2 ring-blue-500 bg-blue-500/20 text-blue-300 font-bold border border-blue-500/40"
                        : "bg-white/[0.04] text-zinc-400 border border-white/[0.06] hover:bg-white/[0.1] hover:text-white"
                    }
                  `}
                  title={`Question ${qNum}${isSolved ? " (Solved)" : isNext ? " (Next to Solve)" : " (Unattempted)"}`}
                >
                  <span>{qNum}</span>
                  {isNext && (
                    <span className="w-1 h-1 rounded-full bg-blue-400 absolute -bottom-0.5" />
                  )}
                </button>
              );
            })}
          </div>
          {total > 60 && (
            <p className="text-[10px] font-mono text-zinc-500 text-right">
              Showing questions 1–60 of {total} • Click any Q# to jump directly
            </p>
          )}
        </div>

        {/* 4. Question Focus Selector (MARKS Style) */}
        <div className="space-y-2.5">
          <label className="block text-xs font-mono uppercase text-zinc-400 font-medium">
            Question Focus
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { 
                id: "unattempted", 
                label: "Unattempted", 
                desc: savedProgress.solved > 0 ? `Q${nextQNum} to Q${total}` : "From Q1",
                badge: savedProgress.solved > 0 && !isCompleted ? "Next Up" : null
              },
              { 
                id: "all", 
                label: "All Questions", 
                desc: `Full (1–${total})`,
                badge: null
              },
              { 
                id: "recent", 
                label: "Recent Shifts", 
                desc: "2022–2026 Only",
                badge: null
              },
              { 
                id: "mistakes", 
                label: "My Mistakes", 
                desc: savedProgress.incorrect ? `${savedProgress.incorrect} Errors` : "Past Errors",
                badge: savedProgress.incorrect && savedProgress.incorrect > 0 ? `${savedProgress.incorrect}` : null
              },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFocusFilter(f.id as any)}
                className={`
                  p-2.5 rounded-xl border text-left transition-all cursor-pointer relative
                  ${focusFilter === f.id
                    ? "bg-white/[0.08] border-white/40 text-white font-semibold"
                    : "bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:text-white hover:border-white/[0.12]"
                  }
                `}
              >
                {f.badge && (
                  <span className="absolute -top-1.5 -right-1 text-[8px] font-mono font-bold px-1 rounded bg-blue-500/30 text-blue-300 border border-blue-500/40">
                    {f.badge}
                  </span>
                )}
                <div className="text-xs font-semibold leading-tight">{f.label}</div>
                <div className="text-[10px] text-zinc-500 mt-0.5 truncate">{f.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 4. Sprint Size Selector */}
        <div className="space-y-2.5">
          <label className="block text-xs font-mono uppercase text-zinc-400 font-medium">
            Select Practice Pacing
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[
              { count: 15, time: "~15m", label: "15 Qs" },
              { count: 25, time: "~30m", label: "25 Qs", isRecommended: true },
              { count: 50, time: "~1h", label: "50 Qs" },
              { count: total, time: "Full", label: "All" },
            ].map((s) => (
              <button
                key={s.count}
                type="button"
                onClick={() => setSprintCount(s.count)}
                className={`
                  p-2.5 rounded-xl border text-center transition-all cursor-pointer relative
                  ${sprintCount === s.count
                    ? "bg-white text-black border-white shadow-xs font-bold"
                    : "bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                  }
                `}
              >
                <div className="text-sm">{s.label}</div>
                <div className={`text-[10px] font-mono mt-0.5 ${sprintCount === s.count ? "text-zinc-600" : "text-zinc-500"}`}>
                  {s.time}
                </div>
                {s.isRecommended && sprintCount !== s.count && (
                  <span className="absolute -top-1.5 -right-1 text-[8px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Fit
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Start / Resume Practice Action Button */}
        <div className="pt-2">
          <button
            onClick={() => {
              triggerHaptic("medium");
              handleStartSprint();
            }}
            className="w-full py-3.5 rounded-full bg-white text-black hover:bg-zinc-200 font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>
              {focusFilter === "unattempted" && savedProgress.solved > 0
                ? `Continue from Q#${nextQNum} (${Math.min(sprintCount, remaining)} Qs)`
                : focusFilter === "mistakes"
                ? `Re-solve Past Mistakes`
                : focusFilter === "recent"
                ? `Start Recent Shifts (${sprintCount} Qs)`
                : `Start ${sprintCount >= total ? "Full Chapter" : `${sprintCount}-Question Sprint`}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
    </AppleModal>
  );
}
