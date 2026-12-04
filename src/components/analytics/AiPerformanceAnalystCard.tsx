"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  CalendarCheck,
  Target,
  Mic,
  Volume2,
  Square,
  Globe,
} from "lucide-react";
import type { AiAnalystInsightPayload } from "@/app/api/ai/performance/route";
import TwoWayVoiceSheet from "@/components/ai/TwoWayVoiceSheet";
import {
  INDIC_LANGUAGES,
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";

interface AiPerformanceAnalystCardProps {
  activeUserId: string;
  targetExam: string;
}

export default function AiPerformanceAnalystCard({
  activeUserId,
  targetExam,
}: AiPerformanceAnalystCardProps) {
  const [report, setReport] = useState<AiAnalystInsightPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [language, setLanguage] = useState<TutorLanguage>("English");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);

  const cacheStorageKey = `pp_ai_perf_v2_${activeUserId}_${targetExam}`;

  useEffect(() => {
    setLanguage(getSavedTutorLanguage());
    return () => {
      stopActiveSpeech();
    };
  }, []);

  const fetchReport = async (forceRefresh = false) => {
    if (!activeUserId) return;

    if (!forceRefresh) {
      try {
        const cachedRaw = sessionStorage.getItem(cacheStorageKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as AiAnalystInsightPayload;
          if (parsed && parsed.resolvedExamName) {
            setReport(parsed);
            setLoading(false);
            return;
          }
        }
      } catch {}
    }

    if (forceRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await fetch("/api/ai/performance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          targetExam,
          forceRefresh,
          guestId: activeUserId,
        }),
      });
      const data = await res.json();
      if (data.success && data.report) {
        setReport(data.report);
        try {
          sessionStorage.setItem(cacheStorageKey, JSON.stringify(data.report));
        } catch {}
      }
    } catch {
      // Fail gracefully without breaking analytics page
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReport(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, targetExam]);

  if (loading && !report) {
    return (
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 animate-pulse space-y-3">
        <div className="h-4 w-48 bg-zinc-200 dark:bg-white/10 rounded" />
        <div className="h-6 w-3/4 bg-zinc-200 dark:bg-white/10 rounded" />
        <div className="h-16 w-full bg-zinc-100 dark:bg-white/[0.05] rounded-xl" />
      </div>
    );
  }

  if (!report) return null;

  const { aiNarrative, weakTopics, strongTopics, hasAttempts } = report;

  const handleListenCoach = async () => {
    if (isSpeaking) {
      stopActiveSpeech();
      setIsSpeaking(false);
      setSpeechProvider(null);
      return;
    }

    let textToSpeak = `${aiNarrative.headline}. ${aiNarrative.diagnosis}`;
    if (language !== "English") {
      try {
        const trRes = await fetch("/api/ai/vernacular", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
          },
          body: JSON.stringify({
            kind: "SOLUTION",
            language,
            concept: `${aiNarrative.headline}. ${aiNarrative.diagnosis}`,
            commonTrap: aiNarrative.mistakePatterns.join(". "),
            guestId: activeUserId,
          }),
        });
        const trJson = await trRes.json();
        if (trRes.ok && trJson?.success && trJson.data) {
          textToSpeak =
            trJson.data.spokenSummary ||
            trJson.data.concept ||
            textToSpeak;
        }
      } catch {}
    }

    setIsSpeaking(true);
    await speakVernacularText({
      text: textToSpeak,
      language,
      guestId: activeUserId,
      onStart: (prov) => setSpeechProvider(prov),
      onEnd: () => {
        setIsSpeaking(false);
        setSpeechProvider(null);
      },
    });
  };

  const coachContextString = JSON.stringify({
    exam: targetExam,
    headline: aiNarrative.headline,
    diagnosis: aiNarrative.diagnosis,
    mistakePatterns: aiNarrative.mistakePatterns,
    weakTopics: weakTopics.slice(0, 5),
    strongTopics: strongTopics.slice(0, 3),
  });

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/30 dark:border-emerald-500/25 shadow-2xs space-y-4">
      {/* Header Row */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-400">
                AI Performance Analyst
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-white/10">
                Deterministic Stats + AI Coaching
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white mt-0.5">
              {aiNarrative.headline}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {/* 13-Language Voice Selector */}
          <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <select
              aria-label="Choose coaching voice language"
              value={language}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                stopActiveSpeech();
                setIsSpeaking(false);
                setLanguage(next);
                setSavedTutorLanguage(next);
              }}
              className="bg-transparent focus:outline-none cursor-pointer"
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
          </label>

          {/* 1-Tap Listen Coach Brief */}
          <button
            type="button"
            onClick={handleListenCoach}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
              isSpeaking
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                : "bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/10 border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200"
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
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Listen</span>
              </>
            )}
          </button>

          {/* 2-Way Live Voice Coach */}
          <button
            type="button"
            onClick={() => {
              stopActiveSpeech();
              setIsSpeaking(false);
              setVoiceSheetOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>2-Way Voice Coach</span>
          </button>

          {hasAttempts && (
            <button
              type="button"
              onClick={() => fetchReport(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">
                {refreshing ? "Refreshing..." : "Refresh"}
              </span>
            </button>
          )}

          <Link
            href="/study-plan"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-2xs transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>7-Day Plan</span>
          </Link>
        </div>
      </div>

      {/* Diagnosis & Mistake Patterns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-7 p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] space-y-2.5">
          <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
            {aiNarrative.diagnosis}
          </p>

          {aiNarrative.mistakePatterns.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {aiNarrative.mistakePatterns.map((pat, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-zinc-600 dark:text-zinc-300"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <span>{pat}</span>
                </li>
              ))}
            </ul>
          )}

          {(weakTopics.length > 0 || strongTopics.length > 0) && (
            <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap gap-1.5">
              {weakTopics.slice(0, 3).map((w) => (
                <Link
                  key={w.chapterId}
                  href={`/tutor?mode=TEACH&topic=${encodeURIComponent(
                    w.chapterName
                  )}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/15"
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>
                    {w.chapterName}: {w.accuracyPct}% ({w.correct}/{w.attempted})
                  </span>
                </Link>
              ))}
              {strongTopics.slice(0, 2).map((s) => (
                <span
                  key={s.chapterId}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>
                    {s.chapterName}: {s.accuracyPct}%
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Recommended Next Actions */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-zinc-400 px-0.5">
            Recommended Next Steps
          </span>
          <div className="space-y-2 flex-1">
            {aiNarrative.nextActions.map((act, idx) => {
              const Icon =
                act.actionType === "LEARN"
                  ? BookOpen
                  : act.actionType === "STUDY_PLAN"
                  ? CalendarCheck
                  : Target;
              return (
                <Link
                  key={idx}
                  href={act.actionUrl}
                  className="group flex items-center justify-between gap-2.5 p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all min-h-[52px]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white line-clamp-2 leading-snug">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-snug">
                        {act.reason}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <TwoWayVoiceSheet
        isOpen={voiceSheetOpen}
        onClose={() => setVoiceSheetOpen(false)}
        domain="PERFORMANCE_COACH"
        title={`2-Way Voice Score Coach • ${targetExam}`}
        subtitle="Speak in any of 13 Bharat languages — grounded in your real attempt stats"
        contextData={coachContextString}
        starterPrompts={[
          "How can I clear the cutoff faster?",
          "Why am I losing marks in weak chapters?",
          "Give me a negative-marking strategy",
        ]}
        guestId={activeUserId}
      />
    </div>
  );
}
