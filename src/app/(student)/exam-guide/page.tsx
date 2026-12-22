"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useUser } from "@/context/UserContext";
import AiMarkdown from "@/components/ai/AiMarkdown";
import {
  PRIMARY_TUTOR_LANGUAGES,
  DIALECT_TUTOR_LANGUAGES,
  detectTargetLanguageFromUtterance,
  getLanguageConfig,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";
import { useWakeWordStandby } from "@/lib/ai/useWakeWordStandby";
import { useVoiceDictation } from "@/lib/ai/useVoiceDictation";
import LiveVoiceOrbOverlay from "@/components/ai/LiveVoiceOrbOverlay";
import {
  clearPendingAiTourAction,
  consumePendingAiTourAction,
  type AiTourDemoActionType,
} from "@/components/ai/BharatVaaniAiTour";
import type { ExamDocumentSpec } from "@/lib/ai/examKnowledgeBase";
import {
  ShieldCheck,
  Mic,
  AudioLines,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Globe,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCircle2,
  Circle,
  Volume2,
  Square,
  Loader2,
  X,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  Radio,
} from "lucide-react";

interface GuideDossierPayload {
  slug: string;
  shortName: string;
  officialTitle: string;
  officialPortal: string;
  officialPortalUrl: string;
  eligibility: {
    education: string;
    ageLimit: string;
    ageRelaxation: string;
    attemptsAndNationality: string;
  };
  feeAndRefund: {
    generalObcEws: string;
    scStFemalePwbd: string;
    refundOrPaymentTip: string;
  };
  requiredDocuments: ExamDocumentSpec[];
  applicationSteps: string[];
  rejectionTraps: string[];
}

interface LiveNoticeItem {
  id: string;
  title: string;
  updateType: string;
  sourcePortal: string;
  officialUrl: string;
}

interface LiveNewsSourceItem {
  title: string;
  sourceName: string;
  sourceUrl: string;
  articleUrl: string;
  ageLabel: string;
  isOfficialGovDomain: boolean;
}

interface GuideChatMessage {
  id: string;
  role: "user" | "assistant";
  markdown: string;
  spokenSummary?: string;
  isAcademicDoubt?: boolean;
  redirectTutorUrl?: string;
  showChecklistCard?: boolean;
  dossier?: GuideDossierPayload | null;
  liveNotices?: LiveNoticeItem[];
  liveNewsSources?: LiveNewsSourceItem[];
}

type VoiceState = "idle" | "recording" | "transcribing";

function InteractiveApplicationChecklist({
  dossier,
  liveNotices,
}: {
  dossier: GuideDossierPayload;
  liveNotices: LiveNoticeItem[];
}) {
  const storageKey = `pp_doc_checklist_${dossier.slug}`;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [stepsExpanded, setStepsExpanded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setCheckedIds(JSON.parse(raw));
    } catch {}
  }, [storageKey]);

  const toggleDoc = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const totalDocs = dossier.requiredDocuments.length;
  const readyCount = dossier.requiredDocuments.filter(
    (d) => checkedIds[d.id]
  ).length;

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111522] border border-emerald-500/30 p-3.5 sm:p-4 space-y-3.5">
      {/* Header + Official Portal CTA */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
            {dossier.shortName} Checklist
          </span>
          <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
            {readyCount}/{totalDocs} Ready
          </span>
        </div>

        <a
          href={dossier.officialPortalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-[11px] font-bold hover:opacity-90 transition-opacity shrink-0"
        >
          <span>{dossier.officialPortal}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Live Official Circular Pill (if active in DB) */}
      {liveNotices.length > 0 && (
        <Link
          href={`/updates/${liveNotices[0].id}`}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-xs transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
              {liveNotices[0].title}
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        </Link>
      )}

      {/* Checkable Required Documents */}
      <div className="space-y-1.5">
        {dossier.requiredDocuments.map((doc) => {
          const checked = Boolean(checkedIds[doc.id]);
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => toggleDoc(doc.id)}
              className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5 cursor-pointer ${
                checked
                  ? "bg-emerald-500/[0.07] border-emerald-500/35"
                  : "bg-white dark:bg-[#171B2B] border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/30"
              }`}
            >
              {checked ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-xs font-bold ${
                      checked
                        ? "line-through text-zinc-500 dark:text-zinc-400"
                        : "text-zinc-900 dark:text-white"
                    }`}
                  >
                    {doc.label}
                  </span>
                  {doc.categoryNote && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {doc.categoryNote}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                  {doc.spec}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Progressive Disclosure: Application Steps + Rejection Warnings */}
      <div className="pt-1 border-t border-zinc-200/70 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => setStepsExpanded((p) => !p)}
          className="w-full flex items-center justify-between py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer"
        >
          <span>
            {stepsExpanded
              ? "Hide Application Steps & Rejection Warnings"
              : `View ${dossier.applicationSteps.length}-Step Application Process & Form Warnings`}
          </span>
          <ChevronRight
            className={`w-4 h-4 transition-transform ${
              stepsExpanded ? "rotate-90" : ""
            }`}
          />
        </button>

        {stepsExpanded && (
          <div className="mt-2.5 space-y-3">
            <ol className="space-y-1.5">
              {dossier.applicationSteps.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed"
                >
                  <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {dossier.rejectionTraps.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
                <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Avoid Form Rejection</span>
                </span>
                <ul className="space-y-1">
                  {dossier.rejectionTraps.map((trap, i) => (
                    <li
                      key={i}
                      className="text-[11.5px] text-amber-950 dark:text-amber-200 leading-snug"
                    >
                      • {trap}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ExamGuideInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q");
  const { targetExam, activeUserId } = useUser();

  const [language, setLanguage] = useState<TutorLanguage>("English");
  const languageRef = useRef<TutorLanguage>("English");
  const [dialectMenuOpen, setDialectMenuOpen] = useState(false);
  const [autoSwitchBadge, setAutoSwitchBadge] = useState<string | null>(null);

  const [messages, setMessages] = useState<GuideChatMessage[]>([]);
  const [activeExamSlug, setActiveExamSlug] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice Input / Output State (Dictation + Live Voice Orb + Wake Standby)
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [twoWayLoop, setTwoWayLoop] = useState(false);
  const twoWayLoopRef = useRef(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [vadBars, setVadBars] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2]);
  const [liveVoicePreview, setLiveVoicePreview] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speakingProvider, setSpeakingProvider] =
    useState<SpeechProviderType | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const dialectMenuRef = useRef<HTMLDivElement | null>(null);
  const initialQueryFiredRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordingRef = useRef(false);
  const audioChunksRef = useRef<Blob[]>([]);

  const activeLangConfig = getLanguageConfig(language);
  const isDialectActive = activeLangConfig.isDialect;

  const syncLanguage = (nextLang: TutorLanguage) => {
    languageRef.current = nextLang;
    setLanguage(nextLang);
    setSavedTutorLanguage(nextLang);
  };

  useEffect(() => {
    const saved = getSavedTutorLanguage();
    languageRef.current = saved;
    setLanguage(saved);

    return () => {
      stopActiveSpeech();
      cleanupRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    twoWayLoopRef.current = twoWayLoop;
  }, [twoWayLoop]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        dialectMenuRef.current &&
        !dialectMenuRef.current.contains(e.target as Node)
      ) {
        setDialectMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  // Auto-fire ?q=... if navigated from AI Tutor or Updates
  useEffect(() => {
    if (initialQuery && !initialQueryFiredRef.current) {
      initialQueryFiredRef.current = true;
      sendGuideQuery(initialQuery, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  // Interactive Bharat Vaani AI Tour 1-click live demo handler (Step 5)
  useEffect(() => {
    const runGuideTourDemo = (action: AiTourDemoActionType) => {
      if (action === "GUIDE_RUN_UP_DEMO") {
        void sendGuideQuery(
          "UP Police Constable & UP SI latest exam date, admit card status, total current seats/vacancies, eligibility and official document checklist",
          false
        );
      }
    };

    const pending = consumePendingAiTourAction(["GUIDE_RUN_UP_DEMO"]);
    if (pending) {
      runGuideTourDemo(pending);
    }

    const onTourEvent = (e: Event) => {
      const action = (e as CustomEvent<{ action?: AiTourDemoActionType }>)
        .detail?.action;
      if (action === "GUIDE_RUN_UP_DEMO") {
        clearPendingAiTourAction();
        runGuideTourDemo(action);
      }
    };

    window.addEventListener("pp:ai-tour-action", onTourEvent);
    return () => window.removeEventListener("pp:ai-tour-action", onTourEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, targetExam]);

  const starterPrompts = useMemo(() => {
    const activeClean = (targetExam || "SSC CGL").replace(/\(.*?\)/g, "").trim();
    return [
      "Mujhe Railway NTPC ke liye eligibility aur documents batao",
      `What are the age limits, relaxations, and photo rules for ${activeClean}?`,
      "Meri age 29 hai aur OBC-NCL hoon — main SSC CGL aur RRB NTPC bhar sakta hoon?",
      `Step-by-step online form filling process & rejection mistakes for ${activeClean}`,
    ];
  }, [targetExam]);

  const cleanupRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const t of mediaStreamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      mediaStreamRef.current = null;
    }
  };

  const handleSpeakMessage = async (
    msgId: string,
    textToRead: string,
    langOverride?: TutorLanguage,
    continueVoiceLoopAfter = false
  ) => {
    if (speakingMsgId === msgId) {
      stopActiveSpeech();
      setSpeakingMsgId(null);
      setSpeakingProvider(null);
      return;
    }

    stopActiveSpeech();
    setSpeakingMsgId(msgId);
    const speakLang = langOverride || languageRef.current;

    await speakVernacularText({
      text: textToRead,
      language: speakLang,
      guestId: activeUserId,
      onStart: (prov) => setSpeakingProvider(prov),
      onEnd: () => {
        setSpeakingMsgId(null);
        setSpeakingProvider(null);
        if (continueVoiceLoopAfter && twoWayLoopRef.current) {
          setTimeout(() => {
            handleStartVoice();
          }, 260);
        }
      },
    });
  };

  const sendGuideQuery = async (rawText: string, spokenInput = false) => {
    const clean = rawText.trim();
    if (!clean || sending) return;

    stopActiveSpeech();
    setSpeakingMsgId(null);
    setErrorMsg(null);
    setInputText("");
    setFollowUps([]);

    const detected = detectTargetLanguageFromUtterance({
      text: clean,
      currentLanguage: languageRef.current,
    });
    if (detected.autoSwitched) {
      syncLanguage(detected.language);
      setAutoSwitchBadge(`Switched to ${detected.language}`);
      setTimeout(() => setAutoSwitchBadge(null), 3200);
    }

    const userMsg: GuideChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      markdown: clean,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      text: m.markdown,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await fetch("/api/ai/exam-guide", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          message: clean,
          targetExam,
          language: detected.language,
          activeExamSlug,
          history: historyPayload,
          guestId: activeUserId,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Could not fetch exam rules right now.");
        setSending(false);
        return;
      }

      if (data.language && data.language !== languageRef.current) {
        syncLanguage(normalizeTutorLanguage(data.language));
      }
      if (data.activeExamSlug) {
        setActiveExamSlug(data.activeExamSlug);
      }

      const replyId = `a-${Date.now()}`;
      const assistantMsg: GuideChatMessage = {
        id: replyId,
        role: "assistant",
        markdown: data.detailedMarkdown,
        spokenSummary: data.spokenSummary,
        isAcademicDoubt: Boolean(data.isAcademicDoubt),
        redirectTutorUrl: data.redirectTutorUrl,
        showChecklistCard: Boolean(data.showChecklistCard),
        dossier: data.dossier || null,
        liveNotices: Array.isArray(data.liveNotices) ? data.liveNotices : [],
        liveNewsSources: Array.isArray(data.liveNewsSources)
          ? data.liveNewsSources
          : [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setFollowUps(
        Array.isArray(data.followUpSuggestions) ? data.followUpSuggestions : []
      );
      setSending(false);

      if (spokenInput || twoWayLoopRef.current) {
        const voiceText = data.spokenSummary || data.detailedMarkdown;
        handleSpeakMessage(
          replyId,
          voiceText,
          normalizeTutorLanguage(data.language || detected.language),
          spokenInput && twoWayLoopRef.current && !data.isAcademicDoubt
        );
      }
    } catch {
      setSending(false);
      setErrorMsg("Network error — please try again.");
    }
  };

  const handleStartVoice = async () => {
    // Allow 1-tap barge-in interruption if AI is currently speaking!
    if (speakingMsgId) {
      stopActiveSpeech();
      setSpeakingMsgId(null);
      setSpeakingProvider(null);
    }
    if (sending || voiceState !== "idle") return;
    setErrorMsg(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMsg("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(
        (m) => {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch {
            return false;
          }
        }
      );
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        cleanupRecording();

        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          audioChunksRef.current = [];
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        const finalMime = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        audioChunksRef.current = [];

        if (blob.size < 250) {
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        setVoiceState("transcribing");
        try {
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            `exam-guide.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", languageRef.current);
          if (activeUserId) fd.append("guestId", activeUserId);

          const sttRes = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: activeUserId ? { "x-guest-uid": activeUserId } : undefined,
            body: fd,
          });
          const sttData = await sttRes.json();
          setLiveVoicePreview("");
          setVoiceState("idle");

          if (!sttRes.ok || !sttData?.success || !sttData.transcript) {
            setErrorMsg(
              sttData?.error || "Could not catch speech clearly. Please try again."
            );
            return;
          }

          const cleanTranscript = String(sttData.transcript).trim();
          if (sttData.detectedLanguage) {
            const det = normalizeTutorLanguage(sttData.detectedLanguage);
            if (det !== languageRef.current) {
              syncLanguage(det);
            }
          }

          sendGuideQuery(cleanTranscript, true);
        } catch {
          setLiveVoicePreview("");
          setVoiceState("idle");
          setErrorMsg("Voice transcription failed. Please type or try again.");
        }
      };

      setLiveVoicePreview("");
      setRecordingSeconds(0);
      setVoiceState("recording");
      recorder.start();

      // Web Audio VAD: 1.35s silence auto-send + 5.0s idle silence auto-sleep guardrail
      try {
        const AudioCtx =
          typeof window !== "undefined"
            ? window.AudioContext || (window as any).webkitAudioContext
            : null;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let heardAt: number | null = null;
          let silenceAt: number | null = null;

          vadTimerRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let sq = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sq += v * v;
            }
            const rms = Math.sqrt(sq / buf.length);
            setVadBars([
              Math.min(1, Math.max(0.18, rms * 5.2)),
              Math.min(1, Math.max(0.22, rms * 8.4)),
              Math.min(1, Math.max(0.25, rms * 11.0)),
              Math.min(1, Math.max(0.22, rms * 7.8)),
              Math.min(1, Math.max(0.18, rms * 4.8)),
            ]);

            const now = Date.now();
            if (rms > 0.022) {
              if (!heardAt) heardAt = now;
              silenceAt = null;
            } else if (heardAt && now - heardAt >= 320) {
              if (!silenceAt) silenceAt = now;
              else if (now - silenceAt >= 1350) {
                if (
                  mediaRecorderRef.current &&
                  mediaRecorderRef.current.state === "recording"
                ) {
                  try {
                    mediaRecorderRef.current.stop();
                  } catch {}
                }
              }
            } else if (!heardAt && now - startedAt >= 5000) {
              cancelRecordingRef.current = true;
              if (
                mediaRecorderRef.current &&
                mediaRecorderRef.current.state === "recording"
              ) {
                try {
                  mediaRecorderRef.current.stop();
                } catch {}
              }
            }
          }, 90);
        }
      } catch {}

      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
          if (s >= 25) {
            if (
              mediaRecorderRef.current &&
              mediaRecorderRef.current.state === "recording"
            ) {
              try {
                mediaRecorderRef.current.stop();
              } catch {}
            }
            return 25;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      cleanupRecording();
      setVoiceState("idle");
      setErrorMsg("Allow microphone permission in browser settings to speak.");
    }
  };

  const dictation = useVoiceDictation({
    language,
    guestId: activeUserId,
    onDictatedText: (text, det) => {
      if (det && det !== languageRef.current) {
        syncLanguage(det);
      }
      setInputText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
    },
    onError: (msg) => setErrorMsg(msg),
  });

  const wakeStandby = useWakeWordStandby({
    enabled: wakeWordEnabled,
    suspended:
      sending ||
      dictation.state !== "idle" ||
      liveVoiceOpen ||
      Boolean(speakingMsgId),
    language,
    onWakeOpenMic: () => {
      setLiveVoiceOpen(true);
    },
    onWakeWithDirectQuery: () => {
      setLiveVoiceOpen(true);
    },
    onUnsupported: () => {
      setWakeWordEnabled(false);
    },
  });

  const handleResetChat = () => {
    stopActiveSpeech();
    setSpeakingMsgId(null);
    setMessages([]);
    setFollowUps([]);
    setActiveExamSlug(null);
    setErrorMsg(null);
  };

  return (
    <div className="h-[calc(100dvh-6.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-6.25rem)] w-full max-w-4xl mx-auto flex flex-col bg-white dark:bg-[#090B14] lg:rounded-2xl lg:border lg:border-zinc-200/80 lg:dark:border-white/[0.08] shadow-xs overflow-hidden font-sans">
      {/* ── 1. Minimalist Top Bar ── */}
      <div className="shrink-0 h-12 px-3 sm:px-5 border-b border-zinc-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h1 className="text-[14px] sm:text-[15px] font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
            Exam Guide
          </h1>

          {autoSwitchBadge && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
              {autoSwitchBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* 13-Language Bharat Switcher */}
          <div
            ref={dialectMenuRef}
            className="relative flex items-center bg-zinc-100 dark:bg-white/[0.06] p-0.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08]"
          >
            {PRIMARY_TUTOR_LANGUAGES.map((l) => {
              const active = language === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => syncLanguage(l.id)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-white dark:bg-emerald-500 text-zinc-950 font-bold shadow-2xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                  }`}
                >
                  <span className="sm:hidden">
                    {l.id === "Hinglish" ? "Hing" : l.shortLabel}
                  </span>
                  <span className="hidden sm:inline">{l.fullLabel}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setDialectMenuOpen((p) => !p)}
              aria-label="Choose regional Indian language"
              className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                isDialectActive
                  ? "bg-white dark:bg-emerald-500 text-zinc-950 font-bold shadow-2xs"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
              }`}
            >
              <Globe className="w-3 h-3 shrink-0" />
              {isDialectActive ? (
                <span>{activeLangConfig.shortLabel}</span>
              ) : (
                <span className="hidden sm:inline">भाषा</span>
              )}
              <ChevronDown className="w-2.5 h-2.5 opacity-70 shrink-0" />
            </button>

            {dialectMenuOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-1.5 w-[min(16.5rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#141726] border border-zinc-200 dark:border-white/12 shadow-xl p-2.5 z-50 space-y-1.5">
                <div className="px-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                  <span>Regional Languages</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Auto-Detect
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto">
                  {DIALECT_TUTOR_LANGUAGES.map((d) => {
                    const active = language === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setDialectMenuOpen(false);
                          syncLanguage(d.id);
                        }}
                        className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl text-[11.5px] transition-colors cursor-pointer text-left ${
                          active
                            ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/30"
                            : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-transparent"
                        }`}
                      >
                        <span className="truncate">{d.shortLabel}</span>
                        {active && (
                          <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            href="/updates"
            title="Live Official Circulars"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-200 text-xs font-semibold transition-colors"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-500" />
            <span>Circulars</span>
          </Link>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              title="New query"
              aria-label="Start new query"
              className="w-8 h-8 sm:w-auto sm:px-2.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center gap-1 hover:opacity-90 transition-opacity cursor-pointer shrink-0 text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 2. Scrollable Conversation / Minimalist Empty State ── */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 py-4">
        {messages.length === 0 && !sending ? (
          <div className="min-h-full flex flex-col justify-center max-w-md mx-auto py-2 space-y-5">
            <h2 className="text-center text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Eligibility, Documents &amp; Forms
            </h2>

            <div className="space-y-2">
              {starterPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendGuideQuery(prompt, false)}
                  className="group w-full text-left px-4 py-2.5 rounded-2xl bg-zinc-50 dark:bg-[#111420] hover:bg-zinc-100 dark:hover:bg-[#171b2b] border border-zinc-200/80 dark:border-white/[0.08] transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                >
                  <span dir="auto" className="text-xs sm:text-[13.5px] font-medium text-zinc-800 dark:text-zinc-200 line-clamp-2">
                    {prompt}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
                </button>
              ))}
            </div>

            {/* 1-Tap UP Heartland & Bharat Vernacular Trial Strip */}
            <div className="pt-1 flex flex-col items-center gap-2">
              <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                Try 1-tap in your language:
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[
                  {
                    pill: "हिंदी",
                    lang: "Hindi" as TutorLanguage,
                    prompt: `${(targetExam || "SSC CGL").replace(/\(.*?\)/g, "").trim()} के लिए आयु सीमा, पात्रता और ज़रूरी डॉक्यूमेंट्स हिंदी में बताएं`,
                  },
                  {
                    pill: "भोजपुरी",
                    lang: "Bhojpuri" as TutorLanguage,
                    prompt: `${(targetExam || "SSC CGL").replace(/\(.*?\)/g, "").trim()} खातिर उम्र सीमा अउर जरूरी डॉक्यूमेंट भोजपुरी में बताईं`,
                  },
                  {
                    pill: "अवधी",
                    lang: "Awadhi" as TutorLanguage,
                    prompt: `${(targetExam || "SSC CGL").replace(/\(.*?\)/g, "").trim()} के उमिर सीमा अउर डॉक्यूमेंट के नियम अवधी मा बतावा`,
                  },
                  {
                    pill: "اردو",
                    lang: "Urdu" as TutorLanguage,
                    prompt: `${(targetExam || "SSC CGL").replace(/\(.*?\)/g, "").trim()} کے لیے عمر کی حد، اہلیت اور ضروری دستاویزات اردو میں بتائیں`,
                  },
                ].map((item) => (
                  <button
                    key={item.pill}
                    type="button"
                    onClick={() => {
                      syncLanguage(item.lang);
                      sendGuideQuery(item.prompt, false);
                    }}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer active:scale-95"
                  >
                    {item.pill}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-6 pb-2">
            {messages.map((m) => {
              if (m.role === "user") {
                return (
                  <div key={m.id} className="flex justify-end">
                    <div dir="auto" className="max-w-[84%] px-4 py-2.5 rounded-3xl bg-zinc-100 dark:bg-[#1A1E2E] text-zinc-900 dark:text-zinc-100 text-[14px] sm:text-[14.5px] leading-relaxed">
                      {m.markdown}
                    </div>
                  </div>
                );
              }

              const isSpeakingThis = speakingMsgId === m.id;
              return (
                <div key={m.id} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="text-[14px] sm:text-[15px] text-zinc-800 dark:text-zinc-100 leading-relaxed pt-0.5">
                      <AiMarkdown content={m.markdown} />
                    </div>

                    {/* Voice Listen / Interrupt Action */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeakMessage(
                            m.id,
                            m.spokenSummary || m.markdown
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                          isSpeakingThis
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                            : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        }`}
                      >
                        {isSpeakingThis ? (
                          <>
                            <Square className="w-2.5 h-2.5 fill-current" />
                            <span>Stop</span>
                            {(speakingProvider === "sarvam" ||
                              speakingProvider === "gemini_neural") && (
                              <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20">
                                HD
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>

                      {isSpeakingThis && (
                        <button
                          type="button"
                          onClick={handleStartVoice}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 cursor-pointer"
                        >
                          <Mic className="w-3 h-3" />
                          <span>Interrupt &amp; Ask</span>
                        </button>
                      )}
                    </div>

                    {/* Academic Doubt Handoff Button (Strict Guardrail) */}
                    {m.isAcademicDoubt && m.redirectTutorUrl && (
                      <Link
                        href={m.redirectTutorUrl}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Solve Question in AI Tutor</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}

                    {/* Interactive Citizen Document & Application Checklist */}
                    {m.showChecklistCard && m.dossier && (
                      <InteractiveApplicationChecklist
                        dossier={m.dossier}
                        liveNotices={m.liveNotices || []}
                      />
                    )}

                    {/* Real-Time Verified Source Links (₹0 RSS + .gov.in) */}
                    {m.liveNewsSources && m.liveNewsSources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {m.liveNewsSources.map((src, sIdx) => (
                          <a
                            key={sIdx}
                            href={src.articleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={src.title}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.05] hover:bg-emerald-500/12 border border-zinc-200/80 dark:border-white/[0.08] text-[11px] text-zinc-700 dark:text-zinc-300 transition-colors max-w-full"
                          >
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                              {src.sourceName}
                            </span>
                            <span className="text-zinc-400 shrink-0">•</span>
                            <span className="truncate max-w-[165px] sm:max-w-[230px]">
                              {src.title}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                              {src.ageLabel}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                    {!m.isAcademicDoubt && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-0.5">
                        Official notification is authoritative &mdash; confirm final dates &amp; category rules on{" "}
                        {m.dossier?.officialPortalUrl ? (
                          <a
                            href={m.dossier.officialPortalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline font-medium text-emerald-700 dark:text-emerald-400"
                          >
                            {m.dossier.officialPortal}
                          </a>
                        ) : (
                          "the conducting body's official portal"
                        )}{" "}
                        before submitting fees.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                </div>
                <span className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  Checking official notification &amp; eligibility rules...
                </span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      {/* ── 3. ChatGPT / Gemini Composer Dock (🎙️ Dictate + ((•)) Live Voice Orb) ── */}
      <div className="shrink-0 px-3 sm:px-5 pb-3 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] bg-white dark:bg-[#090B14]">
        <div className="max-w-2xl mx-auto space-y-2">
          {/* Quick Follow-Up Chips + Optional Wake Pill */}
          {(followUps.length > 0 || wakeStandby.supported || errorMsg) && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0">
                {!sending &&
                  followUps.map((f, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendGuideQuery(f, false)}
                      className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] hover:bg-emerald-500/15 border border-zinc-200/80 dark:border-white/[0.08] text-xs font-medium text-zinc-700 dark:text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {f}
                    </button>
                  ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {errorMsg && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 truncate max-w-[160px]">
                    {errorMsg}
                  </span>
                )}
                {wakeStandby.supported && (
                  <button
                    type="button"
                    onClick={() => setWakeWordEnabled((v) => !v)}
                    title='Say "Hello Teacher" or "Namaste Sir" to open Live Voice'
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                      wakeWordEnabled
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                        : "bg-zinc-100 dark:bg-white/[0.05] border-zinc-200 dark:border-white/10 text-zinc-500"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        wakeStandby.standbyListening
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-zinc-400"
                      }`}
                    />
                    <span>Wake {wakeWordEnabled ? "ON" : "OFF"}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {dictation.state === "recording" ? (
            <div className="rounded-[24px] bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border border-emerald-500/40 pl-4 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="flex items-center gap-0.5 h-4 shrink-0"
                  aria-hidden="true"
                >
                  {dictation.bars.map((lvl, bIdx) => (
                    <span
                      key={bIdx}
                      style={{ height: `${Math.round(lvl * 16)}px` }}
                      className="w-1 rounded-full bg-emerald-500 transition-all duration-75"
                    />
                  ))}
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  0:{String(dictation.seconds).padStart(2, "0")}
                </span>
                <span className="text-xs text-zinc-700 dark:text-zinc-200 truncate">
                  {dictation.interimText
                    ? dictation.interimText
                    : "Dictating to text..."}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={dictation.cancelDictation}
                  aria-label="Cancel dictation"
                  className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={dictation.finishDictation}
                  aria-label="Insert dictated text"
                  className="w-8 h-8 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ) : dictation.state === "transcribing" ? (
            <div className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-emerald-500/35 px-4 py-2.5 flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
              <span className="truncate">Transcribing to text box...</span>
            </div>
          ) : (
            <form
              data-ai-tour="exam-guide-composer"
              onSubmit={(e) => {
                e.preventDefault();
                if (inputText.trim()) sendGuideQuery(inputText, false);
              }}
              className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.1] focus-within:border-zinc-400 dark:focus-within:border-emerald-500/50 pl-4 pr-1.5 py-1.5 flex items-end gap-1.5 transition-colors"
            >
              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (inputText.trim()) sendGuideQuery(inputText, false);
                  }
                }}
                disabled={sending}
                dir="auto"
                placeholder={
                  language === "Hindi"
                    ? "पात्रता, उम्र सीमा, डॉक्यूमेंट्स या फॉर्म के बारे में पूछें..."
                    : language === "Bhojpuri"
                    ? "योग्यता, उम्र सीमा, डॉक्यूमेंट या फॉर्म के बारे में पूछीं..."
                    : language === "Awadhi"
                    ? "योग्यता, उमिर सीमा, डॉक्यूमेंट या फॉर्म के बारे मा पूछीं..."
                    : language === "Urdu"
                    ? "اہلیت، عمر کی حد، دستاویزات یا فارم کے بارے میں پوچھیں..."
                    : language === "Hinglish"
                    ? "Ask eligibility, age limit, documents or form steps..."
                    : "Ask eligibility, age limit, documents, or application steps..."
                }
                className="flex-1 min-w-0 bg-transparent resize-none max-h-28 py-1 text-[14px] sm:text-[14.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none leading-snug"
              />

              {/* 1. Mic = Voice-to-Text Dictation ONLY */}
              <button
                type="button"
                onClick={dictation.startDictation}
                disabled={sending}
                aria-label="Dictate voice to text"
                title="Dictate voice into text box"
                className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Mic className="w-4 h-4" />
              </button>

              {/* 2. Send Text OR Live Voice Orb (exact ChatGPT / Gemini UX) */}
              {inputText.trim() ? (
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Send message"
                  className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setLiveVoiceOpen(true)}
                  disabled={sending}
                  aria-label="Open Live Voice Mode"
                  title="Live Voice Mode — talk back & forth naturally"
                  className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 hover:opacity-90 text-white dark:text-zinc-950 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <AudioLines className="w-4 h-4" />
                </button>
              )}
            </form>
          )}
        </div>
      </div>

      {/* ── FULL-SCREEN LIVE VOICE ORB ── */}
      <LiveVoiceOrbOverlay
        isOpen={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        domain="EXAM_GUIDE"
        title="Exam Guide Live"
        targetExam={targetExam}
        guestId={activeUserId}
        language={language}
        onLanguageChange={(nextLang) => syncLanguage(nextLang)}
        onTurnCompleted={({ userText, assistantSpokenText }) => {
          setMessages((prev) => [
            ...prev,
            { id: `vu-${Date.now()}`, role: "user", markdown: userText },
            {
              id: `va-${Date.now() + 1}`,
              role: "assistant",
              markdown: assistantSpokenText,
            },
          ]);
        }}
      />
    </div>
  );
}

export default function ExamGuidePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
          Loading Exam Guide...
        </div>
      }
    >
      <ExamGuideInner />
    </Suspense>
  );
}
