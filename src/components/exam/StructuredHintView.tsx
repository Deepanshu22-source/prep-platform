"use client";

import React, { useState } from "react";
import { QuestionHint, parseHintBlocks } from "@/lib/hintEngine";
import MathText from "@/components/MathText";
import { Compass, Lightbulb, AlertTriangle, ChevronRight, Zap } from "lucide-react";

interface StructuredHintViewProps {
  hint: QuestionHint | any;
  revealedStrategy?: boolean;
  onRevealStrategy?: () => void;
  className?: string;
}

/**
 * Structured Pedagogical Hint View (Testbook & MARKS App standard).
 * Replaces dense paragraph walls of text with:
 *  1. Clean KaTeX Formula Callout Card
 *  2. Bite-sized Numbered Setup Clues (①, ②, ③)
 *  3. Exam Hall Pitfall / Trap Warning Callout
 */
export function StructuredHintView({
  hint,
  revealedStrategy = false,
  onRevealStrategy,
  className = "",
}: StructuredHintViewProps) {
  const [internalRevealed, setInternalRevealed] = useState(false);
  const isRevealed = revealedStrategy || internalRevealed;

  const blocks = parseHintBlocks(hint);

  // If there's only 1 clue and no formula/trap, show it as a clean prominent card
  const hasMultiple = blocks.clues.length > 1;

  // Split clues for progressive disclosure if 2+ clues exist
  const initialClues = hasMultiple && onRevealStrategy && !isRevealed ? blocks.clues.slice(0, 1) : blocks.clues;
  const remainingClues = hasMultiple && onRevealStrategy && !isRevealed ? blocks.clues.slice(1) : [];

  return (
    <div className={`space-y-3 font-sans ${className}`}>
      {/* ── 1. Governing Formula / Identity (High-contrast centered KaTeX) ── */}
      {blocks.formula && (
        <div className="p-3.5 rounded-xl bg-amber-500/[0.08] dark:bg-amber-500/15 border border-amber-500/30 text-amber-950 dark:text-amber-100 shadow-2xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold font-mono uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Governing Formula / Identity</span>
          </div>
          <div className="text-center py-1 text-sm md:text-base font-mono overflow-x-auto text-amber-950 dark:text-amber-100">
            <MathText
              content={blocks.formula.startsWith("$$") ? blocks.formula : `$$${blocks.formula}$$`}
            />
          </div>
        </div>
      )}

      {/* ── 2. Actionable Solving Clues (Bite-sized cards, never a paragraph) ── */}
      {blocks.clues.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10.5px] font-bold font-mono uppercase tracking-wider text-amber-800/80 dark:text-amber-400/80">
              <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Actionable Solving Clues</span>
            </span>
            <span className="text-[10px] font-mono text-amber-700/70 dark:text-amber-400/60 font-semibold">
              {blocks.clues.length} {blocks.clues.length === 1 ? "Step" : "Nudges"}
            </span>
          </div>

          <div className="space-y-1.5">
            {initialClues.map((clue, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-amber-200/70 dark:border-white/[0.06] text-zinc-900 dark:text-zinc-100 text-[13.5px] leading-relaxed shadow-2xs"
              >
                <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-center text-[10px] font-bold font-mono shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <MathText content={clue} />
                </div>
              </div>
            ))}
          </div>

          {/* Progressive Disclosure Hook for extra hints */}
          {remainingClues.length > 0 && !isRevealed && (
            <button
              type="button"
              onClick={() => {
                if (onRevealStrategy) onRevealStrategy();
                setInternalRevealed(true);
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-900 dark:text-amber-200 border border-amber-300/60 dark:border-amber-500/25 transition-all cursor-pointer active:scale-[0.99] group"
            >
              <div className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Still stuck? Reveal Next Solving Step ({remainingClues.length} more)</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 transition-transform group-hover:translate-x-0.5" />
            </button>
          )}

          {/* Revealed Extra Clues */}
          {isRevealed && remainingClues.length > 0 && (
            <div className="space-y-1.5 animate-in fade-in duration-200">
              {remainingClues.map((clue, idx) => (
                <div
                  key={idx + initialClues.length}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-300/60 dark:border-amber-500/25 text-zinc-900 dark:text-zinc-100 text-[13.5px] leading-relaxed shadow-2xs"
                >
                  <span className="w-4 h-4 rounded-full bg-amber-500/25 text-amber-900 dark:text-amber-200 flex items-center justify-center text-[10px] font-bold font-mono shrink-0 mt-0.5">
                    {idx + initialClues.length + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <MathText content={clue} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 3. Exam Hall Pitfall / Trap Warning Callout ── */}
      {blocks.trap && (
        <div className="p-3 rounded-xl bg-rose-500/[0.08] dark:bg-rose-500/15 border border-rose-500/25 flex items-start gap-2.5 text-xs text-rose-950 dark:text-rose-200 leading-relaxed shadow-2xs">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-rose-900 dark:text-rose-300 uppercase tracking-wider mr-1 text-[10px] font-mono">
              Watch Out:
            </span>
            <MathText content={blocks.trap} />
          </div>
        </div>
      )}
    </div>
  );
}
