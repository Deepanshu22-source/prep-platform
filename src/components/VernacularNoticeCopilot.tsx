"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Globe,
  Volume2,
  Square,
  Sparkles,
  Loader2,
  CheckCircle2,
  CalendarClock,
  ShieldCheck,
  ArrowRight,
  Mic,
} from "lucide-react";
import TwoWayVoiceSheet from "@/components/ai/TwoWayVoiceSheet";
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

interface VernacularNoticeCopilotProps {
  noticeId: string;
  title: string;
  examName: string;
  updateType: string;
  sourcePortal: string;
  summaryEn: string;
  summaryHi?: string | null;
  pdfTextSnippet?: string | null;
}

interface CitizenBriefPayload {
  headline: string;
  eligibilityAndScope: string;
  datesAndActionWindow: string;
  actionChecklist: string[];
  spokenBrief: string;
}

const FEATURED_PILLS: TutorLanguage[] = [
  "Hindi",
  "Bhojpuri",
  "Marathi",
  "Bengali",
  "Tamil",
  "Telugu",
];

export default function VernacularNoticeCopilot({
  noticeId,
  title,
  examName,
  updateType,
  sourcePortal,
  summaryEn,
  summaryHi,
  pdfTextSnippet,
}: VernacularNoticeCopilotProps) {
  const [selectedLang, setSelectedLang] = useState<TutorLanguage>("Hindi");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [briefCache, setBriefCache] = useState<
    Partial<Record<TutorLanguage, CitizenBriefPayload>>
  >({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);

  useEffect(() => {
    const saved = getSavedTutorLanguage();
    if (saved && saved !== "English") {
      setSelectedLang(saved);
    }
    return () => {
      stopActiveSpeech();
    };
  }, []);

  const activeBrief = briefCache[selectedLang] || null;
  const langCfg = getLanguageConfig(selectedLang);

  const handleGenerateBrief = async (langToUse: TutorLanguage, autoSpeak = false) => {
    stopActiveSpeech();
    setIsSpeaking(false);
    setSpeechProvider(null);
    setErrorMsg(null);
    setSelectedLang(langToUse);
    setSavedTutorLanguage(langToUse);

    const existing = briefCache[langToUse];
    if (existing) {
      if (autoSpeak) {
        triggerSpeak(existing.spokenBrief || existing.headline, langToUse);
      }
      return;
    }

    setLoading(true);
    try {
      const guestUid =
        typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null;

      const res = await fetch("/api/ai/vernacular", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestUid ? { "x-guest-uid": guestUid } : {}),
        },
        body: JSON.stringify({
          kind: "CITIZEN_NOTICE",
          language: langToUse,
          noticeId,
          title,
          examName,
          updateType,
          sourcePortal,
          summaryEn,
          summaryHi: summaryHi || "",
          pdfTextSnippet: pdfTextSnippet || "",
          guestId: guestUid,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json.data) {
        throw new Error(json?.error || "Could not generate vernacular summary.");
      }

      const payload: CitizenBriefPayload = json.data;
      setBriefCache((prev) => ({ ...prev, [langToUse]: payload }));

      if (autoSpeak) {
        triggerSpeak(payload.spokenBrief || payload.headline, langToUse);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Vernacular assistant busy. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const triggerSpeak = async (textToRead: string, lang: TutorLanguage) => {
    const guestUid =
      typeof window !== "undefined"
        ? localStorage.getItem("pp_guest_uid")
        : null;
    setIsSpeaking(true);
    await speakVernacularText({
      text: textToRead,
      language: lang,
      guestId: guestUid,
      onStart: (prov) => setSpeechProvider(prov),
      onEnd: () => {
        setIsSpeaking(false);
        setSpeechProvider(null);
      },
    });
  };

  const handleToggleAudio = async () => {
    if (isSpeaking) {
      stopActiveSpeech();
      setIsSpeaking(false);
      setSpeechProvider(null);
      return;
    }
    if (activeBrief) {
      await triggerSpeak(
        activeBrief.spokenBrief || activeBrief.headline,
        selectedLang
      );
      return;
    }
    await handleGenerateBrief(selectedLang, true);
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-emerald-950/35 via-zinc-950 to-zinc-950 border border-emerald-500/30 space-y-4">
      {/* Header Row */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Bharat Citizen Notice Copilot • 13 Languages</span>
          </div>
          <p className="text-xs text-zinc-400">
            Understand eligibility, dates, and action steps for this official{" "}
            <strong className="text-zinc-200">{sourcePortal}</strong> circular in your regional dialect.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200">
            <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <select
              aria-label="Choose regional language for government notice"
              value={selectedLang}
              disabled={loading}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                setSelectedLang(next);
                setSavedTutorLanguage(next);
              }}
              className="bg-transparent focus:outline-none font-bold text-xs text-white cursor-pointer"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id} className="bg-zinc-900 text-white">
                  {l.shortLabel} • {l.id}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => handleGenerateBrief(selectedLang, false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 text-xs font-bold transition-all cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Explain in {langCfg.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleAudio}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              isSpeaking
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200"
            }`}
          >
            {isSpeaking ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
                {(speechProvider === "sarvam" ||
                  speechProvider === "gemini_neural") && (
                  <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/25 text-emerald-300">
                    HD
                  </span>
                )}
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Listen Audio</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              stopActiveSpeech();
              setIsSpeaking(false);
              setVoiceSheetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition-all cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>2-Way Voice Q&amp;A</span>
          </button>
        </div>
      </div>

      {/* Quick Dialect Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {FEATURED_PILLS.map((pillLang) => {
          const cfg = getLanguageConfig(pillLang);
          const isCurr = selectedLang === pillLang && Boolean(briefCache[pillLang]);
          return (
            <button
              key={pillLang}
              type="button"
              disabled={loading}
              onClick={() => handleGenerateBrief(pillLang, false)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                isCurr
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                  : "bg-zinc-900/80 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
              }`}
            >
              {cfg.shortLabel}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          {errorMsg}
        </div>
      )}

      {/* Structured Citizen Action Cards */}
      {activeBrief && (
        <div className="space-y-3 pt-1">
          <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-emerald-500/25">
            <p className="text-sm font-bold text-white leading-relaxed">
              {activeBrief.headline}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Eligibility &amp; Scope</span>
              </span>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {activeBrief.eligibilityAndScope}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Dates &amp; Action Window</span>
              </span>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {activeBrief.datesAndActionWindow}
              </p>
            </div>
          </div>

          {Array.isArray(activeBrief.actionChecklist) &&
            activeBrief.actionChecklist.length > 0 && (
              <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <span className="text-[10.5px] font-mono uppercase tracking-wider text-zinc-400 font-bold block">
                  Citizen Action Checklist ({langCfg.nativeName})
                </span>
                <ul className="space-y-1.5">
                  {activeBrief.actionChecklist.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-zinc-200 leading-relaxed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
            <Link
              href={`/tutor?q=${encodeURIComponent(
                `Explain ${title} (${examName}) in ${selectedLang} and help me prepare`
              )}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300"
            >
              <span>Ask Follow-Up Doubt in {langCfg.shortLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href={`/study-plan?recalibrate=1&exam=${encodeURIComponent(examName)}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
            >
              <span>Align 7-Day Study Plan →</span>
            </Link>
          </div>
        </div>
      )}
      <TwoWayVoiceSheet
        isOpen={voiceSheetOpen}
        onClose={() => setVoiceSheetOpen(false)}
        domain="CITIZEN_NOTICE"
        title={`2-Way Citizen Notice Voice Agent • ${examName}`}
        subtitle={`Official ${sourcePortal} Circular • 13 Bharat Languages`}
        contextData={`Title: ${title}\nExam: ${examName}\nNotice Type: ${updateType}\nPortal: ${sourcePortal}\nSummary: ${summaryEn}\n${
          summaryHi ? `Hindi Summary: ${summaryHi}\n` : ""
        }${pdfTextSnippet ? `PDF Excerpt: ${pdfTextSnippet}` : ""}`}
        starterPrompts={[
          "Who is eligible for this notice?",
          "What are the important dates?",
          "What should I do right now?",
        ]}
      />
    </div>
  );
}
