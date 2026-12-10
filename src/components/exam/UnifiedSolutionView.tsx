"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Zap,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  EyeOff,
  Globe,
  Volume2,
  Square,
} from "lucide-react";
import MathText from "@/components/MathText";
import {
  cleanSectionPrefix,
  isPlaceholderExplanation,
  parseDerivationSteps,
} from "@/lib/hintEngine";
import {
  INDIC_LANGUAGES,
  getLanguageConfig,
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";

export interface UnifiedSolutionViewProps {
  explanation: any;
  officialKey?: { label: string; text?: string };
  isCorrect?: boolean | null;
  isHealing?: boolean;
  onRegenerate?: () => void;
  onToggleHide?: () => void;
  onAskTutor?: () => void;
  preferredLanguage?: TutorLanguage;
  onLanguageChange?: (lang: TutorLanguage) => void;
  className?: string;
  defaultTab?: "speed" | "steps" | "notes";
  showQuestionStatus?: boolean;
}

interface VernacularSolutionPayload {
  examTrick: string;
  stepByStep: string;
  concept: string;
  formula: string;
  commonTrap: string;
  spokenSummary: string;
}

// Module-level session cache + in-flight deduplication so reopening a solution in Hindi/Awadhi/Tamil is 0ms instant
const globalSolutionLru = new Map<string, VernacularSolutionPayload>();
const inflightSolutionMap = new Map<string, Promise<VernacularSolutionPayload>>();

function getSolutionCacheKey(
  lang: TutorLanguage,
  trick: string,
  steps: string,
  concept: string
): string {
  return `${lang}::${(trick || "").slice(0, 80)}::${(steps || "").slice(
    0,
    100
  )}::${(concept || "").slice(0, 60)}`;
}

/**
 * Silent background pre-warmer so when the student answers and taps `Solution →`,
 * the vernacular solution in `lang` is already in `globalSolutionLru` and opens in 0.00ms!
 */
export function prewarmSolutionTranslation(
  explanation: any,
  lang: TutorLanguage
): void {
  if (!explanation || lang === "English" || typeof window === "undefined") {
    return;
  }
  if (isPlaceholderExplanation(explanation)) return;

  const baseTrick = cleanSectionPrefix(explanation?.examTrick, "trick");
  const baseSteps = cleanSectionPrefix(
    explanation?.stepByStep || explanation?.solutionHtml || explanation?.text,
    "step"
  );
  const baseConcept = cleanSectionPrefix(explanation?.concept, "concept");
  const baseFormula = cleanSectionPrefix(explanation?.formula, "formula");
  const baseTrap = cleanSectionPrefix(explanation?.commonTrap, "trap");

  if (!baseTrick && !baseSteps && !baseConcept) return;

  const cacheKey = getSolutionCacheKey(lang, baseTrick, baseSteps, baseConcept);
  if (globalSolutionLru.has(cacheKey) || inflightSolutionMap.has(cacheKey)) {
    return;
  }

  const guestUid = localStorage.getItem("pp_guest_uid");
  const pending = fetch("/api/ai/vernacular", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(guestUid ? { "x-guest-uid": guestUid } : {}),
    },
    body: JSON.stringify({
      kind: "SOLUTION",
      language: lang,
      examTrick: baseTrick,
      stepByStep: baseSteps,
      concept: baseConcept,
      formula: baseFormula,
      commonTrap: baseTrap,
      guestId: guestUid,
    }),
  })
    .then(async (res) => {
      const json = await res.json();
      if (!res.ok || !json?.success || !json.data) {
        throw new Error(json?.error || "Prewarm skipped");
      }
      const payload = json.data as VernacularSolutionPayload;
      if (globalSolutionLru.size >= 120) {
        const oldest = globalSolutionLru.keys().next().value;
        if (oldest) globalSolutionLru.delete(oldest);
      }
      globalSolutionLru.set(cacheKey, payload);
      return payload;
    })
    .finally(() => {
      inflightSolutionMap.delete(cacheKey);
    });

  inflightSolutionMap.set(cacheKey, pending);
  pending.catch(() => {});
}

export default function UnifiedSolutionView({
  explanation,
  officialKey,
  isCorrect = null,
  isHealing = false,
  onRegenerate,
  onToggleHide,
  onAskTutor,
  preferredLanguage,
  onLanguageChange,
  className = "",
  defaultTab,
  showQuestionStatus = true,
}: UnifiedSolutionViewProps) {
  const baseTrick = cleanSectionPrefix(explanation?.examTrick, "trick");
  const baseSteps = cleanSectionPrefix(
    explanation?.stepByStep || explanation?.solutionHtml || explanation?.text,
    "step"
  );
  const baseConcept = cleanSectionPrefix(explanation?.concept, "concept");
  const baseFormula = cleanSectionPrefix(explanation?.formula, "formula");
  const baseTrap = cleanSectionPrefix(explanation?.commonTrap, "trap");

  const baseHasSpeed = Boolean(baseTrick && baseTrick.length > 5);
  const baseHasSteps = Boolean(baseSteps && baseSteps.length > 5);
  const computedDefaultTab =
    defaultTab || (baseHasSpeed ? "speed" : baseHasSteps ? "steps" : "notes");

  const [activeTab, setActiveTab] = useState<"speed" | "steps" | "notes">(
    computedDefaultTab
  );
  const initialTargetLang = useMemo<TutorLanguage>(() => {
    return preferredLanguage || getSavedTutorLanguage() || "English";
  }, [preferredLanguage]);

  const [selectedLang, setSelectedLang] =
    useState<TutorLanguage>(initialTargetLang);
  const [translatedCache, setTranslatedCache] = useState<
    Partial<Record<TutorLanguage, VernacularSolutionPayload>>
  >({});
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);
  const latestReqRef = useRef(0);

  const isPlaceholder = isPlaceholderExplanation(explanation);
  const hasBaseSolutionContent = Boolean(
    explanation &&
      !isPlaceholder &&
      (baseHasSpeed ||
        baseHasSteps ||
        (baseConcept && baseConcept.length > 5) ||
        (baseFormula && baseFormula.length > 5) ||
        (baseTrap && baseTrap.length > 5))
  );

  const fetchSolutionTranslation = useCallback(
    async (nextLang: TutorLanguage) => {
      if (nextLang === "English" || !hasBaseSolutionContent) return;

      const cacheKey = getSolutionCacheKey(
        nextLang,
        baseTrick,
        baseSteps,
        baseConcept
      );
      const memHit = globalSolutionLru.get(cacheKey);
      if (memHit) {
        setTranslatedCache((prev) => ({ ...prev, [nextLang]: memHit }));
        setTranslating(false);
        return;
      }

      const reqId = ++latestReqRef.current;
      setTranslating(true);
      setTranslateError(null);

      try {
        let pending = inflightSolutionMap.get(cacheKey);
        if (!pending) {
          const guestUid =
            typeof window !== "undefined"
              ? localStorage.getItem("pp_guest_uid")
              : null;
          pending = fetch("/api/ai/vernacular", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(guestUid ? { "x-guest-uid": guestUid } : {}),
            },
            body: JSON.stringify({
              kind: "SOLUTION",
              language: nextLang,
              examTrick: baseTrick,
              stepByStep: baseSteps,
              concept: baseConcept,
              formula: baseFormula,
              commonTrap: baseTrap,
              guestId: guestUid,
            }),
          })
            .then(async (res) => {
              const json = await res.json();
              if (!res.ok || !json?.success || !json.data) {
                throw new Error(json?.error || "Translation unavailable");
              }
              const payload = json.data as VernacularSolutionPayload;
              if (globalSolutionLru.size >= 120) {
                const oldest = globalSolutionLru.keys().next().value;
                if (oldest) globalSolutionLru.delete(oldest);
              }
              globalSolutionLru.set(cacheKey, payload);
              return payload;
            })
            .finally(() => {
              inflightSolutionMap.delete(cacheKey);
            });
          inflightSolutionMap.set(cacheKey, pending);
        }

        const data = await pending;
        if (latestReqRef.current === reqId) {
          setTranslatedCache((prev) => ({ ...prev, [nextLang]: data }));
        }
      } catch (err: any) {
        if (latestReqRef.current === reqId) {
          setTranslateError(err?.message || "Could not translate right now.");
        }
      } finally {
        if (latestReqRef.current === reqId) {
          setTranslating(false);
        }
      }
    },
    [
      hasBaseSolutionContent,
      baseTrick,
      baseSteps,
      baseConcept,
      baseFormula,
      baseTrap,
    ]
  );

  // Reset per-question state & auto-align solution language to the student's active question language!
  useEffect(() => {
    setTranslatedCache({});
    setTranslateError(null);
    stopActiveSpeech();
    setIsSpeaking(false);
    setSpeechProvider(null);

    const targetLang =
      preferredLanguage || getSavedTutorLanguage() || "English";
    setSelectedLang(targetLang);
    if (targetLang !== "English" && hasBaseSolutionContent) {
      void fetchSolutionTranslation(targetLang);
    }
  }, [explanation, preferredLanguage, hasBaseSolutionContent, fetchSolutionTranslation]);

  useEffect(() => {
    return () => {
      stopActiveSpeech();
    };
  }, []);

  if (isHealing) {
    return (
      <div
        className={`p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-emerald-500/30 flex items-center gap-3.5 font-sans ${className}`}
      >
        <Loader2 className="w-5 h-5 animate-spin text-emerald-500 shrink-0" />
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-bold text-zinc-900 dark:text-white">
            Analyzing solution...
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Preparing 30-sec Topper shortcut &amp; step-by-step derivation...
          </p>
        </div>
      </div>
    );
  }

  const activeTranslated =
    selectedLang !== "English" ? translatedCache[selectedLang] : null;
  const waitingForVernacular =
    selectedLang !== "English" && !activeTranslated && translating;

  const trick =
    selectedLang === "English"
      ? baseTrick
      : activeTranslated?.examTrick || (translateError ? baseTrick : "");
  const steps =
    selectedLang === "English"
      ? baseSteps
      : activeTranslated?.stepByStep || (translateError ? baseSteps : "");
  const concept =
    selectedLang === "English"
      ? baseConcept
      : activeTranslated?.concept || (translateError ? baseConcept : "");
  const formula = activeTranslated?.formula || baseFormula;
  const trap =
    selectedLang === "English"
      ? baseTrap
      : activeTranslated?.commonTrap || (translateError ? baseTrap : "");

  const hasSpeed = Boolean(trick && trick.length > 5);
  const hasSteps = Boolean(steps && steps.length > 5);
  const hasNotes = Boolean(
    (concept &&
      concept.length > 5 &&
      !concept.includes("Core theoretical foundation")) ||
      (formula &&
        formula.length > 5 &&
        !formula.includes("Standard governing principles")) ||
      (trap && trap.length > 5)
  );

  const derivationSteps = parseDerivationSteps(steps);
  const trickSteps = parseDerivationSteps(trick);

  if (!hasBaseSolutionContent) {
    return (
      <div
        className={`p-4 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-dashed border-zinc-200 dark:border-white/10 text-center space-y-2.5 font-sans ${className}`}
      >
        {officialKey && (
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Official Key:{" "}
            <strong className="text-zinc-900 dark:text-white font-mono">
              {officialKey.label}
            </strong>
          </p>
        )}
        <div className="flex items-center justify-center gap-2 flex-wrap">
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
          {onAskTutor && (
            <button
              type="button"
              onClick={onAskTutor}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold transition-all cursor-pointer active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Ask Tutor</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleLanguageSelect = async (nextLang: TutorLanguage) => {
    stopActiveSpeech();
    setIsSpeaking(false);
    setSpeechProvider(null);
    setTranslateError(null);
    setSavedTutorLanguage(nextLang);
    setSelectedLang(nextLang);
    onLanguageChange?.(nextLang);

    if (nextLang === "English") {
      return;
    }
    if (translatedCache[nextLang]) {
      return;
    }
    await fetchSolutionTranslation(nextLang);
  };

  const handleToggleListen = async () => {
    if (isSpeaking) {
      stopActiveSpeech();
      setIsSpeaking(false);
      setSpeechProvider(null);
      return;
    }

    const spokenSource =
      activeTranslated?.spokenSummary ||
      (activeTab === "speed" && hasSpeed
        ? trick
        : hasSteps
        ? steps
        : [concept, trap].filter(Boolean).join(". "));

    if (!spokenSource) return;

    const guestUid =
      typeof window !== "undefined"
        ? localStorage.getItem("pp_guest_uid")
        : null;

    setIsSpeaking(true);
    await speakVernacularText({
      text: spokenSource,
      language: selectedLang,
      guestId: guestUid,
      onStart: (prov) => setSpeechProvider(prov),
      onEnd: () => {
        setIsSpeaking(false);
        setSpeechProvider(null);
      },
    });
  };

  const sectionCount = Number(hasSpeed) + Number(hasSteps) + Number(hasNotes);
  const activeLangCfg = getLanguageConfig(selectedLang);

  return (
    <div
      className={`rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#0e1017] shadow-xs overflow-hidden font-sans ${className}`}
    >
      {/* ── 1. Top Status, 15-Language Bharat Selector & Voice Action Bar ── */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-zinc-50/90 dark:bg-white/[0.03] border-b border-zinc-200/70 dark:border-white/[0.06] gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {showQuestionStatus &&
            isCorrect !== null &&
            (isCorrect ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Correct</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                <XCircle className="w-3 h-3 text-rose-500" />
                <span>Incorrect</span>
              </span>
            ))}

          {officialKey && (
            <span className="text-xs font-mono font-medium text-zinc-600 dark:text-zinc-400">
              Official Key:{" "}
              <strong className="text-zinc-900 dark:text-white font-bold">
                {officialKey.label}
              </strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {/* 15-Language Bharat Vernacular Selector */}
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <select
              aria-label="Explain solution in Indian language"
              value={selectedLang}
              disabled={translating}
              onChange={(e) =>
                handleLanguageSelect(e.target.value as TutorLanguage)
              }
              className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold text-zinc-800 dark:text-zinc-100 pr-0.5"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.id === "English"
                    ? "English"
                    : `${l.shortLabel} (${l.id})`}
                </option>
              ))}
            </select>
          </label>

          {/* Neural Audio Listen Button */}
          <button
            type="button"
            onClick={handleToggleListen}
            disabled={translating || waitingForVernacular}
            title={`Listen to solution in ${activeLangCfg.fullLabel}`}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
              isSpeaking
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                : "bg-white dark:bg-white/[0.06] border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:border-emerald-500/40"
            }`}
          >
            {isSpeaking ? (
              <>
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Stop</span>
                {(speechProvider === "sarvam" ||
                  speechProvider === "gemini_neural") && (
                  <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20">
                    HD
                  </span>
                )}
              </>
            ) : (
              <>
                <Volume2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Listen</span>
              </>
            )}
          </button>

          {onAskTutor && (
            <button
              type="button"
              onClick={onAskTutor}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 active:scale-95 transition-all cursor-pointer"
              title={`Ask AI Tutor in ${activeLangCfg.fullLabel}`}
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Ask Tutor</span>
            </button>
          )}

          {onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 active:scale-95 transition-all cursor-pointer"
              title="Recalculate step-by-step solution"
            >
              <Sparkles className="w-3 h-3 text-emerald-500" />
              <span className="hidden sm:inline">Recalculate</span>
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
        {waitingForVernacular ? (
          <div className="py-6 px-4 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 flex flex-col items-center justify-center gap-2.5 text-center">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-500" />
              <span>
                Preparing solution &amp; 30s shortcut in{" "}
                <strong>{activeLangCfg.nativeName}</strong>...
              </span>
            </div>
            <div className="h-3 bg-emerald-500/15 rounded w-3/4 animate-pulse" />
            <div className="h-3 bg-emerald-500/10 rounded w-1/2 animate-pulse" />
          </div>
        ) : (
          <>
            {translateError && (
              <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
                <span>{translateError}</span>
                <button
                  type="button"
                  onClick={() => void fetchSolutionTranslation(selectedLang)}
                  className="font-bold underline cursor-pointer shrink-0"
                >
                  Retry {activeLangCfg.nativeName}
                </button>
              </div>
            )}

            {/* Apple HIG Segmented Control Switcher */}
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

            {/* ── VIEW A: ⚡ 30-Second Speed Hack ── */}
            {activeTab === "speed" && hasSpeed && (
              <div className="p-3.5 rounded-2xl bg-amber-500/[0.06] dark:bg-amber-500/10 border border-amber-500/25 space-y-2">
                {trickSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-zinc-900 dark:text-zinc-100"
                  >
                    <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 flex items-center justify-center text-[10.5px] font-bold font-mono shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0 overflow-x-auto custom-scrollbar">
                      <MathText content={step.content} className="text-[13.5px]" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ── VIEW B: ✍️ Step-by-Step Derivation ── */}
            {activeTab === "steps" && hasSteps && (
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
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span
                          className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 tracking-wider ${
                            isFinal
                              ? "bg-emerald-500 text-white"
                              : "bg-zinc-200/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {isFinal
                            ? "RESULT"
                            : `STEP ${String(idx + 1).padStart(2, "0")}`}
                        </span>
                        {step.label && (
                          <div className="font-semibold text-zinc-900 dark:text-white text-xs min-w-0 flex-1">
                            <MathText content={step.label} />
                          </div>
                        )}
                      </div>

                      <div className="overflow-x-auto custom-scrollbar -mx-1 px-1 py-0.5 text-[13.5px] leading-relaxed">
                        <MathText content={step.content} className="text-[13.5px]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── VIEW C: 💡 Rules & Traps ── */}
            {activeTab === "notes" && hasNotes && (
              <div className="space-y-2.5">
                {formula && (
                  <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-500/20 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                      <span>Formula</span>
                    </div>
                    <div className="text-sm text-amber-950 dark:text-amber-200 overflow-x-auto custom-scrollbar py-1">
                      <MathText
                        content={
                          formula.includes("$$")
                            ? formula
                            : `\n$$\n${formula.replace(/^\$+|\$+$/g, "").trim()}\n$$\n`
                        }
                      />
                    </div>
                  </div>
                )}

                {concept && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-500/20 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">
                      <Lightbulb className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Concept</span>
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
                        Common Trap:
                      </span>
                      <MathText content={trap} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
