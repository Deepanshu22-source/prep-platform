"use client";

// ============================================================================
// FILE: src/components/BreakingUpdatesTicker.tsx
// PURPOSE: Sleek glassmorphic Breaking News ticker for Indian Exam Updates.
//          Renders at the top of the homepage or dashboard, cycling through
//          the latest critical government notices with live pulsing indicator.
// ============================================================================

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight, X, ExternalLink, Zap } from "lucide-react";
import { ExamUpdate } from "@prisma/client";

interface BreakingUpdatesTickerProps {
  initialUpdates?: ExamUpdate[];
}

export default function BreakingUpdatesTicker({
  initialUpdates = []
}: BreakingUpdatesTickerProps) {
  const [updates, setUpdates] = useState<ExamUpdate[]>(initialUpdates);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const hasFetchedRef = React.useRef(false);

  // If no initial updates passed from server, fetch once from server action
  useEffect(() => {
    if (updates.length === 0 && !hasFetchedRef.current) {
      hasFetchedRef.current = true;
      import("@/actions/examUpdates").then(({ getLiveUpdatesAction }) => {
        getLiveUpdatesAction({ limit: 5 }).then((res) => {
          if (res.success && res.data && res.data.length > 0) {
            setUpdates(res.data);
          }
        });
      });
    }
  }, [updates.length]);

  // Cycle through updates every 5 seconds if not paused
  useEffect(() => {
    if (updates.length <= 1 || isPaused) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % updates.length);
    }, 5500);

    return () => clearInterval(interval);
  }, [updates.length, isPaused]);

  if (isDismissed || updates.length === 0) {
    return null;
  }

  const current = updates[currentIndex];
  if (!current) return null;

  const isCritical = current.importance === "CRITICAL";

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative z-40 w-full bg-zinc-50/95 dark:bg-[#070914]/95 border-b border-black/[0.06] dark:border-white/[0.06] backdrop-blur-xl transition-all duration-300"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs">
        
        {/* Left + Center: Elegant, uncluttered announcement */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
          {/* Subtle notice pill */}
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-semibold text-[10px] uppercase tracking-wider shrink-0 border border-amber-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            <span>Update</span>
          </span>

          {/* Exam Name (Optional, subtle divider) */}
          <span className="hidden sm:inline-block text-zinc-500 font-medium shrink-0">
            {current.examName} •
          </span>

          {/* Dynamic Headline Link */}
          <Link
            href="/updates"
            className="truncate text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white font-medium transition-colors"
            title={current.title}
          >
            {current.title}
          </Link>
        </div>

        {/* Right: Clean View link & dismiss */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/updates"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-semibold transition-colors"
          >
            <span>View notice</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>

          {/* Dismiss button */}
          <button
            onClick={() => setIsDismissed(true)}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Dismiss ticker"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
}
