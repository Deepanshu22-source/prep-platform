"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
  Layers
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
  const [focusFilter, setFocusFilter] = useState<"all" | "recent" | "mistakes">("all");
  const [savedProgress, setSavedProgress] = useState<{
    solved: number;
    accuracy?: number;
    lastOffset: number;
  }>({ solved: 0, lastOffset: 0 });

  // Read saved chapter progress from localStorage
  useEffect(() => {
    if (!chapterId || typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(`pp_ch_progress_${chapterId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.solved === "number") {
          setSavedProgress(parsed);
        }
      }
    } catch {}
  }, [chapterId, isOpen]);

  if (!isOpen) return null;

  const total = totalQuestionCount > 0 ? totalQuestionCount : 50;
  const progressPercent = Math.min(100, Math.round((savedProgress.solved / total) * 100));
  const remaining = Math.max(0, total - savedProgress.solved);

  const handleStartSprint = (offset: number = 0) => {
    const params = new URLSearchParams();
    params.set("type", "chapter");
    params.set("chapterId", chapterId);
    params.set("exam", examName);
    params.set("count", String(sprintCount));
    if (offset > 0) params.set("offset", String(offset));
    if (focusFilter !== "all") params.set("filter", focusFilter);

    onClose();
    router.push(`/exam?${params.toString()}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div 
        className="bg-[#12131A] border border-white/[0.1] rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 1. Header */}
        <div>
          <div className="flex items-center gap-2 mb-1.5">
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

        {/* 2. Chapter Mastery Card (if previously practiced) */}
        {savedProgress.solved > 0 && (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{savedProgress.solved} of {total} Solved ({progressPercent}%)</span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                {remaining} questions remaining in this chapter archive.
              </p>
            </div>

            <button
              onClick={() => handleStartSprint(savedProgress.lastOffset || savedProgress.solved)}
              className="px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
            >
              Resume →
            </button>
          </div>
        )}

        {/* 3. Sprint Size Selector */}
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

        {/* 4. Target Focus Filter */}
        <div className="space-y-2.5">
          <label className="block text-xs font-mono uppercase text-zinc-400 font-medium">
            Question Focus
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "all", label: "All Shifts", desc: "Complete 24-Yr" },
              { id: "recent", label: "Recent Shifts", desc: "2022–2026 Only" },
              { id: "mistakes", label: "Re-solve Mistakes", desc: "Past Errors" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFocusFilter(f.id as any)}
                className={`
                  p-2.5 rounded-xl border text-left transition-all cursor-pointer
                  ${focusFilter === f.id
                    ? "bg-white/[0.08] border-white/40 text-white font-semibold"
                    : "bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:text-white hover:border-white/[0.12]"
                  }
                `}
              >
                <div className="text-xs font-semibold leading-tight">{f.label}</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">{f.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 5. Start Practice Action Button */}
        <div className="pt-2">
          <button
            onClick={() => handleStartSprint(0)}
            className="w-full py-3.5 rounded-full bg-white text-black hover:bg-zinc-200 font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Start {sprintCount >= total ? "Full Chapter" : `${sprintCount}-Question Sprint`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
