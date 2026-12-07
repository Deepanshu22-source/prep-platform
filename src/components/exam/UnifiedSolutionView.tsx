"use client";

import React, { useState } from "react";
import { 
  Zap, 
  BookOpen, 
  Lightbulb, 
  AlertTriangle, 
  Sparkles, 
  Loader2, 
  CheckCircle2, 
  XCircle,
  EyeOff
} from "lucide-react";
import MathText from "@/components/MathText";
import { cleanSectionPrefix, isPlaceholderExplanation, parseDerivationSteps, FormattedStep } from "@/lib/hintEngine";

export interface UnifiedSolutionViewProps {
  explanation: any;
  officialKey?: { label: string; text?: string };
  isCorrect?: boolean | null; // true: correct, false: incorrect, null: neutral
  isHealing?: boolean;
  onRegenerate?: () => void;
  onToggleHide?: () => void;
  className?: string;
  defaultTab?: "speed" | "steps" | "notes";
  showQuestionStatus?: boolean;
  languageLabel?: string;
}



export default function UnifiedSolutionView({
  explanation,
  officialKey,
  isCorrect = null,
  isHealing = false,
  onRegenerate,
  onToggleHide,
  className = "",
  defaultTab,
  showQuestionStatus = true,
  languageLabel,
}: UnifiedSolutionViewProps) {
  // Loading / Solution generation state
  if (isHealing) {
    return (
      <div className={`p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-emerald-500/30 flex items-center gap-3.5 font-sans ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin text-emerald-500 shrink-0" />
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-bold text-zinc-900 dark:text-white">Analyzing solution...</p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Preparing 30-sec Topper shortcut & step-by-step derivation...
          </p>
        </div>
      </div>
    );
  }

  const isPlaceholder = isPlaceholderExplanation(explanation);
  const trick = cleanSectionPrefix(explanation?.examTrick, "trick");
  const steps = cleanSectionPrefix(
    explanation?.stepByStep || explanation?.solutionHtml || explanation?.text,
    "step"
  );
  const concept = cleanSectionPrefix(explanation?.concept, "concept");
  const formula = cleanSectionPrefix(explanation?.formula, "formula");
  const trap = cleanSectionPrefix(explanation?.commonTrap, "trap");

  const hasSpeed = Boolean(trick && trick.length > 5);
  const hasSteps = Boolean(steps && steps.length > 5);
  const hasNotes = Boolean(
    (concept && concept.length > 5 && !concept.includes("Core theoretical foundation")) ||
    (formula && formula.length > 5 && !formula.includes("Standard governing principles")) ||
    (trap && trap.length > 5)
  );

  // Determine initial active tab: default to speed hack for competitive exam students!
  const computedDefaultTab = defaultTab || (hasSpeed ? "speed" : hasSteps ? "steps" : "notes");
  const [activeTab, setActiveTab] = useState<"speed" | "steps" | "notes">(computedDefaultTab);

  // Parse steps into structured cards (Testbook / MARKS App layout)
  const derivationSteps = parseDerivationSteps(steps);
  const trickSteps = parseDerivationSteps(trick);

  // If completely empty or placeholder
  if (!explanation || isPlaceholder || (!hasSpeed && !hasSteps && !hasNotes)) {
    return (
      <div className={`p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-dashed border-zinc-200 dark:border-white/10 text-center space-y-2.5 font-sans ${className}`}>
        {officialKey && (
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Official Key: <strong className="text-zinc-900 dark:text-white font-mono">{officialKey.label}</strong>
          </p>
        )}
        {onRegenerate && (
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate 30s Topper Solution</span>
          </button>
        )}
      </div>
    );
  }

  const sectionCount = Number(hasSpeed) + Number(hasSteps) + Number(hasNotes);

  return (
    <div className={`rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#0e1017] shadow-xs overflow-hidden font-sans ${className}`}>
      {/* ── 1. Top Status & Action Bar (Clean single-row header, no stacked clutter) ── */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-zinc-50/90 dark:bg-white/[0.03] border-b border-zinc-200/70 dark:border-white/[0.06] gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {showQuestionStatus && isCorrect !== null && (
            isCorrect ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Correct</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                <XCircle className="w-3 h-3 text-rose-500" />
                <span>Incorrect</span>
              </span>
            )
          )}

          {officialKey && (
            <span className="text-xs font-mono font-medium text-zinc-600 dark:text-zinc-400">
              Official Key: <strong className="text-zinc-900 dark:text-white font-bold">{officialKey.label}</strong>
            </span>
          )}
          {languageLabel && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25">
              {languageLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 active:scale-95 transition-all cursor-pointer"
              title="Recalculate step-by-step with Tutor"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Ask Tutor</span>
            </button>
          )}

          {onToggleHide && (
            <button
              type="button"
              onClick={onToggleHide}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 transition-all cursor-pointer"
            >
              <EyeOff className="w-3 h-3" />
              <span>Hide</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 2. Content Body ── */}
      <div className="p-4 space-y-3">
        {/* Apple HIG Segmented Control Switcher (Only when 2+ views are available) */}
        {sectionCount > 1 && (
          <div className="flex p-0.5 bg-zinc-100 dark:bg-white/[0.06] rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400">
            {hasSpeed && (
              <button
                type="button"
                onClick={() => setActiveTab("speed")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg transition-all cursor-pointer text-[11.5px] sm:text-xs ${
                  activeTab === "speed"
                    ? "bg-white dark:bg-[#1a1c26] text-amber-700 dark:text-amber-400 font-bold shadow-xs"
                    : "hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                <span>30s Shortcut</span>
              </button>
            )}
            {hasSteps && (
              <button
                type="button"
                onClick={() => setActiveTab("steps")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg transition-all cursor-pointer text-[11.5px] sm:text-xs ${
                  activeTab === "steps"
                    ? "bg-white dark:bg-[#1a1c26] text-emerald-700 dark:text-emerald-400 font-bold shadow-xs"
                    : "hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Step-by-Step</span>
              </button>
            )}
            {hasNotes && (
              <button
                type="button"
                onClick={() => setActiveTab("notes")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg transition-all cursor-pointer text-[11.5px] sm:text-xs ${
                  activeTab === "notes"
                    ? "bg-white dark:bg-[#1a1c26] text-indigo-700 dark:text-indigo-400 font-bold shadow-xs"
                    : "hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>Key Rules</span>
              </button>
            )}
          </div>
        )}

        {/* ── VIEW A: ⚡ 30-Second Speed Hack (Testbook / MARKS Style) ── */}
        {activeTab === "speed" && hasSpeed && (
          <div className="space-y-3 pt-0.5">
            <div className="p-3.5 rounded-2xl bg-amber-500/[0.06] dark:bg-amber-500/10 border border-amber-500/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-amber-500/15 pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span>⚡ 30-Second Topper Shortcut</span>
                </span>
                <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full">
                  MENTAL MATH
                </span>
              </div>

              {/* Scannable Mental Steps (Never an unbroken paragraph) */}
              <div className="space-y-2">
                {trickSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-zinc-900 dark:text-zinc-100">
                    <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-center text-[10.5px] font-bold font-mono shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0 overflow-x-auto custom-scrollbar">
                      <MathText content={step.content} className="text-[13.5px]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── VIEW B: ✍️ Step-by-Step Derivation (Testbook / MARKS Step Cards) ── */}
        {activeTab === "steps" && hasSteps && (
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                <span>Step-by-Step Mathematical Derivation</span>
              </span>
              <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                {derivationSteps.length} Steps
              </span>
            </div>

            <div className="space-y-2.5">
              {derivationSteps.map((step, idx) => {
                const isFinal = idx === derivationSteps.length - 1;
                return (
                  <div
                    key={step.id || idx}
                    className={`p-3 rounded-xl border transition-all ${
                      isFinal
                        ? "bg-emerald-500/[0.06] dark:bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-100 shadow-2xs"
                        : "bg-zinc-50/80 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.05] text-zinc-800 dark:text-zinc-200"
                    }`}
                  >
                    {/* Header: Badge & Step Label */}
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 tracking-wider ${
                          isFinal
                            ? "bg-emerald-500 text-white"
                            : "bg-zinc-200/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300"
                        }`}
                      >
                        {isFinal ? "RESULT" : `STEP ${String(idx + 1).padStart(2, "0")}`}
                      </span>
                      {step.label && (
                        <div className="font-semibold text-zinc-900 dark:text-white text-xs min-w-0 flex-1">
                          <MathText content={step.label} />
                        </div>
                      )}
                    </div>

                    {/* Step Mathematical Content - Full 100% Width to Prevent Mobile Cutoff */}
                    <div className="overflow-x-auto custom-scrollbar -mx-1 px-1 py-0.5 text-[13.5px] leading-relaxed">
                      <MathText content={step.content} className="text-[13.5px]" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── VIEW C: 💡 Rules & Traps (High-Contrast Reference Cards) ── */}
        {activeTab === "notes" && hasNotes && (
          <div className="space-y-2.5 pt-0.5">
            {formula && (
              <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-500/20 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                  <span>📐</span>
                  <span>Governing Formula & Identity</span>
                </div>
                <div className="text-sm text-amber-950 dark:text-amber-200 overflow-x-auto custom-scrollbar py-1">
                  <MathText content={formula.includes("$$") ? formula : `\n$$\n${formula.replace(/^\$+|\$+$/g, "").trim()}\n$$\n`} />
                </div>
              </div>
            )}

            {concept && (
              <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-500/20 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">
                  <Lightbulb className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Core Scientific & Mathematical Principle</span>
                </div>
                <div className="text-xs text-indigo-950 dark:text-indigo-200 leading-relaxed">
                  <MathText content={concept} />
                </div>
              </div>
            )}

            {trap && (
              <div className="p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-500/20 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs text-rose-950 dark:text-rose-200 leading-relaxed">
                  <span className="font-bold text-rose-900 dark:text-rose-300 uppercase tracking-wider mr-1">
                    Exam Hall Negative Mark Trap:
                  </span>
                  <MathText content={trap} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
