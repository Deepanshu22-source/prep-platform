"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mic, MicOff, X, Globe, Volume2 } from "lucide-react";
import {
  INDIC_LANGUAGES,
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

export type LiveVoiceDomain =
  | "TUTOR"
  | "EXAM_GUIDE"
  | "STUDY_MENTOR"
  | "PRACTICE_DOUBT"
  | "PERFORMANCE_COACH"
  | "CITIZEN_NOTICE";

type CallPhase =
  | "listening"
  | "thinking"
  | "speaking"
  | "paused"
  | "standby";

export interface LiveVoiceOrbOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  domain: LiveVoiceDomain;
  title: string;
  targetExam?: string;
  questionId?: string;
  contextData?: string;
  guestId?: string | null;
  language?: TutorLanguage;
  onLanguageChange?: (lang: TutorLanguage) => void;
  /** Optional callback to sync spoken Q&A back into chat history silently */
  onTurnCompleted?: (turn: {
    userText: string;
    assistantSpokenText: string;
    language: TutorLanguage;
  }) => void;
}

interface VoiceTurnRecord {
  role: "user" | "model";
  text: string;
}

/**
 * Full-Screen ChatGPT Voice / Gemini Live Orb Mode:
 * - Zero text walls on screen while talking — pure conversational voice call!
 * - Animated reactive orb (Listening -> Thinking -> Speaking).
 * - Tap orb OR speak loudly (echo-cancelled barge-in) to interrupt AI speech immediately.
 * - Auto-rests after 6s of complete silence so open tabs never waste API credits.
 */
export default function LiveVoiceOrbOverlay({
  isOpen,
  onClose,
  domain,
  title,
  targetExam = "SSC CGL (Tier 1)",
  questionId,
  contextData = "",
  guestId,
  language: propLanguage,
  onLanguageChange,
  onTurnCompleted,
}: LiveVoiceOrbOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [language, setLanguage] = useState<TutorLanguage>(
    propLanguage || "English"
  );
  const [phase, setPhase] = useState<CallPhase>("standby");
  const [muted, setMuted] = useState(false);
  const [levels, setLevels] = useState<number[]>([0.25, 0.4, 0.6, 0.4, 0.25]);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);

  const langRef = useRef<TutorLanguage>(language);
  const mutedRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const historyRef = useRef<VoiceTurnRecord[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bargeStreamRef = useRef<MediaStream | null>(null);
  const bargeCtxRef = useRef<AudioContext | null>(null);
  const bargeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelCaptureRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (propLanguage) {
      setLanguage(propLanguage);
      langRef.current = propLanguage;
    } else {
      const saved = getSavedTutorLanguage();
      setLanguage(saved);
      langRef.current = saved;
    }
  }, [propLanguage, isOpen]);

  const stopBargeInMonitor = useCallback(() => {
    if (bargeTimerRef.current) {
      clearInterval(bargeTimerRef.current);
      bargeTimerRef.current = null;
    }
    if (bargeCtxRef.current) {
      try {
        bargeCtxRef.current.close();
      } catch {}
      bargeCtxRef.current = null;
    }
    if (bargeStreamRef.current) {
      for (const t of bargeStreamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      bargeStreamRef.current = null;
    }
  }, []);

  const stopCaptureHardware = useCallback(() => {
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
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    recorderRef.current = null;
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      streamRef.current = null;
    }
  }, []);

  const shutdownAll = useCallback(() => {
    cancelCaptureRef.current = true;
    stopActiveSpeech();
    stopBargeInMonitor();
    stopCaptureHardware();
    setSpeechProvider(null);
  }, [stopBargeInMonitor, stopCaptureHardware]);

  // Acoustic echo-cancelled barge-in monitor while AI is speaking
  const startBargeInMonitor = useCallback(
    async (onUserInterrupted: () => void) => {
      if (mutedRef.current || !isOpenRef.current) return;
      stopBargeInMonitor();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (!isOpenRef.current || mutedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        bargeStreamRef.current = stream;
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        bargeCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let loudFrames = 0;

        bargeTimerRef.current = setInterval(() => {
          analyser.getByteTimeDomainData(buf);
          let sq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sq += v * v;
          }
          const rms = Math.sqrt(sq / buf.length);
          // Require ~400ms of clear near-field human voice above echo-cancelled floor
          if (rms > 0.085) {
            loudFrames += 1;
            if (loudFrames >= 5) {
              stopBargeInMonitor();
              onUserInterrupted();
            }
          } else {
            loudFrames = Math.max(0, loudFrames - 1);
          }
        }, 80);
      } catch {
        // Tap-to-interrupt on orb always works even if simultaneous mic is restricted
      }
    },
    [stopBargeInMonitor]
  );

  const startListeningTurn = useCallback(async () => {
    if (!isOpenRef.current || mutedRef.current) return;
    stopActiveSpeech();
    stopBargeInMonitor();
    stopCaptureHardware();
    setHintError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setHintError("Microphone not supported in this browser.");
      setPhase("standby");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!isOpenRef.current || mutedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      cancelCaptureRef.current = false;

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
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopCaptureHardware();
        if (cancelCaptureRef.current || !isOpenRef.current) {
          cancelCaptureRef.current = false;
          chunksRef.current = [];
          if (isOpenRef.current && !mutedRef.current) {
            setPhase("standby");
          }
          return;
        }

        const finalMime = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        if (blob.size < 250) {
          setPhase("standby");
          return;
        }

        setPhase("thinking");
        try {
          const resolvedGuest =
            guestId ||
            (typeof window !== "undefined"
              ? localStorage.getItem("pp_guest_uid")
              : null);

          // Step 1: Fast STT
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            `live.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", langRef.current);
          if (resolvedGuest) fd.append("guestId", resolvedGuest);

          const sttRes = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: resolvedGuest
              ? { "x-guest-uid": resolvedGuest }
              : undefined,
            body: fd,
          });
          const sttData = await sttRes.json();

          if (!isOpenRef.current) return;
          if (!sttRes.ok || !sttData?.success || !sttData.transcript) {
            setHintError("Didn't catch that — tap the orb to speak.");
            setPhase("standby");
            return;
          }

          const userSpeech = String(sttData.transcript).trim();
          const detectedLang = sttData.detectedLanguage
            ? normalizeTutorLanguage(sttData.detectedLanguage)
            : detectTargetLanguageFromUtterance({
                text: userSpeech,
                currentLanguage: langRef.current,
              }).language;

          if (detectedLang !== langRef.current) {
            langRef.current = detectedLang;
            setLanguage(detectedLang);
            setSavedTutorLanguage(detectedLang);
            onLanguageChange?.(detectedLang);
          }

          // Step 2: Fast Grounded Spoken-Only Reply (2-3 crisp sentences, ZERO essay wall!)
          const turnRes = await fetch("/api/ai/voice-turn", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(resolvedGuest ? { "x-guest-uid": resolvedGuest } : {}),
            },
            body: JSON.stringify({
              domain,
              contextTitle: title,
              contextData,
              targetExam,
              questionId,
              language: detectedLang,
              message: userSpeech,
              guestId: resolvedGuest,
              history: historyRef.current.slice(-8),
            }),
          });
          const turnData = await turnRes.json();

          if (!isOpenRef.current) return;
          if (!turnRes.ok || !turnData?.success || !turnData.replyMarkdown) {
            setHintError(turnData?.error || "Tap the orb to try again.");
            setPhase("standby");
            return;
          }

          const replyLang: TutorLanguage = turnData.language
            ? normalizeTutorLanguage(turnData.language)
            : detectedLang;
          if (replyLang !== langRef.current) {
            langRef.current = replyLang;
            setLanguage(replyLang);
            setSavedTutorLanguage(replyLang);
            onLanguageChange?.(replyLang);
          }

          const spokenReply = String(turnData.replyMarkdown).trim();
          historyRef.current = [
            ...historyRef.current.slice(-8),
            { role: "user", text: userSpeech },
            { role: "model", text: spokenReply },
          ];

          onTurnCompleted?.({
            userText: userSpeech,
            assistantSpokenText: spokenReply,
            language: replyLang,
          });

          // Step 3: Speak aloud with Sarvam Bulbul v3 HD + Acoustic Barge-In Active!
          setPhase("speaking");
          let interrupted = false;

          startBargeInMonitor(() => {
            interrupted = true;
            stopActiveSpeech();
            setSpeechProvider(null);
            startListeningTurn();
          });

          await speakVernacularText({
            text: spokenReply,
            language: replyLang,
            guestId: resolvedGuest,
            onStart: (prov) => setSpeechProvider(prov),
            onEnd: () => {
              stopBargeInMonitor();
              setSpeechProvider(null);
              if (!interrupted && isOpenRef.current && !mutedRef.current) {
                setTimeout(() => {
                  if (isOpenRef.current && !mutedRef.current) {
                    startListeningTurn();
                  }
                }, 220);
              }
            },
          });
        } catch {
          if (isOpenRef.current) {
            setHintError("Connection hiccup — tap orb to speak.");
            setPhase("standby");
          }
        }
      };

      setPhase("listening");
      recorder.start();

      // Web Audio VAD: 1.1s end-of-speech auto-send + 6.0s silent auto-standby
      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let speechHeardAt: number | null = null;
          let silenceAt: number | null = null;

          vadTimerRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let sq = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sq += v * v;
            }
            const rms = Math.sqrt(sq / buf.length);
            setLevels([
              Math.min(1, Math.max(0.22, rms * 6)),
              Math.min(1, Math.max(0.28, rms * 9.5)),
              Math.min(1, Math.max(0.35, rms * 13)),
              Math.min(1, Math.max(0.28, rms * 9)),
              Math.min(1, Math.max(0.22, rms * 5.5)),
            ]);

            const now = Date.now();
            if (rms > 0.023) {
              if (!speechHeardAt) speechHeardAt = now;
              silenceAt = null;
            } else if (speechHeardAt && now - speechHeardAt >= 280) {
              if (!silenceAt) silenceAt = now;
              else if (now - silenceAt >= 1100) {
                if (
                  recorderRef.current &&
                  recorderRef.current.state === "recording"
                ) {
                  try {
                    recorderRef.current.stop();
                  } catch {}
                }
              }
            } else if (!speechHeardAt && now - startedAt >= 6000) {
              cancelCaptureRef.current = true;
              if (
                recorderRef.current &&
                recorderRef.current.state === "recording"
              ) {
                try {
                  recorderRef.current.stop();
                } catch {}
              }
            }
          }, 80);
        }
      } catch {}
    } catch {
      setHintError("Allow microphone access in your browser to talk.");
      setPhase("standby");
    }
  }, [
    contextData,
    domain,
    guestId,
    onLanguageChange,
    onTurnCompleted,
    questionId,
    startBargeInMonitor,
    stopBargeInMonitor,
    stopCaptureHardware,
    targetExam,
    title,
  ]);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (!isOpen) {
      shutdownAll();
      historyRef.current = [];
      return;
    }
    mutedRef.current = false;
    setMuted(false);
    startListeningTurn();

    return () => {
      shutdownAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleOrbTap = () => {
    if (muted) {
      mutedRef.current = false;
      setMuted(false);
      startListeningTurn();
      return;
    }
    if (phase === "speaking") {
      // Instant 1-tap barge-in interruption
      stopActiveSpeech();
      stopBargeInMonitor();
      setSpeechProvider(null);
      startListeningTurn();
      return;
    }
    if (phase === "listening") {
      // Finish speaking immediately
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {}
      }
      return;
    }
    if (phase === "standby") {
      startListeningTurn();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      shutdownAll();
      setPhase("paused");
    } else {
      startListeningTurn();
    }
  };

  const handleEndCall = () => {
    shutdownAll();
    onClose();
  };

  if (!mounted || !isOpen) return null;

  const langCfg = getLanguageConfig(language);
  const avgLevel =
    levels.reduce((acc, v) => acc + v, 0) / Math.max(1, levels.length);
  const orbScale =
    phase === "listening"
      ? 1 + avgLevel * 0.28
      : phase === "speaking"
      ? 1.08
      : 1;

  const statusLabel = muted
    ? "Mic muted — tap unmute to talk"
    : phase === "listening"
    ? langCfg.listeningLabel
    : phase === "thinking"
    ? "Thinking..."
    : phase === "speaking"
    ? "Tap orb or speak to interrupt"
    : hintError || "Tap orb to speak";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Live Voice`}
      className="fixed inset-0 z-[140] bg-[#05070F] text-white flex flex-col justify-between px-6 py-6 sm:py-8 select-none font-sans animate-in fade-in duration-200"
    >
      {/* 1. Minimal Top Bar: Title + Language Pill */}
      <div className="max-w-xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              phase === "listening" || phase === "speaking"
                ? "bg-emerald-400 animate-pulse"
                : "bg-zinc-600"
            }`}
          />
          <span className="text-sm font-semibold text-zinc-200 truncate">
            {title}
          </span>
          {(speechProvider === "sarvam" ||
            speechProvider === "gemini_neural") && (
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              HD
            </span>
          )}
        </div>

        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer transition-colors">
          <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <select
            aria-label="Live voice language"
            value={language}
            onChange={(e) => {
              const next = e.target.value as TutorLanguage;
              langRef.current = next;
              setLanguage(next);
              setSavedTutorLanguage(next);
              onLanguageChange?.(next);
            }}
            className="bg-transparent focus:outline-none cursor-pointer text-white font-semibold"
          >
            {INDIC_LANGUAGES.map((l) => (
              <option
                key={l.id}
                value={l.id}
                className="bg-zinc-900 text-white"
              >
                {l.shortLabel}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 2. Center Glowing Voice Orb (Zero Text Wall!) */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        <button
          type="button"
          onClick={handleOrbTap}
          aria-label="Voice orb — tap to speak or interrupt"
          style={{ transform: `scale(${orbScale.toFixed(3)})` }}
          className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer focus:outline-none group"
        >
          {/* Outer Ambient Halo */}
          <span
            className={`absolute inset-0 rounded-full blur-2xl transition-all duration-500 ${
              phase === "speaking"
                ? "bg-gradient-to-tr from-emerald-400/55 via-cyan-400/45 to-violet-500/50 animate-pulse scale-115"
                : phase === "thinking"
                ? "bg-gradient-to-tr from-cyan-400/45 to-emerald-500/45 animate-spin scale-105"
                : phase === "listening"
                ? "bg-gradient-to-tr from-emerald-500/50 to-teal-400/45 scale-110"
                : "bg-white/10 scale-95"
            }`}
          />

          {/* Core Fluid Sphere */}
          <span
            className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full shadow-2xl border flex items-center justify-center transition-all duration-300 ${
              phase === "speaking"
                ? "bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 border-white/30"
                : phase === "thinking"
                ? "bg-gradient-to-br from-cyan-500 via-teal-600 to-emerald-700 border-white/25 animate-pulse"
                : phase === "listening"
                ? "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 border-emerald-300/40"
                : "bg-zinc-900 border-white/15 group-hover:border-emerald-400/40"
            }`}
          >
            {phase === "listening" ? (
              <div className="flex items-center gap-1.5 h-12" aria-hidden="true">
                {levels.map((lvl, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${Math.round(lvl * 44)}px` }}
                    className="w-1.5 rounded-full bg-white/95 transition-all duration-75"
                  />
                ))}
              </div>
            ) : phase === "speaking" ? (
              <Volume2 className="w-11 h-11 text-white animate-pulse" />
            ) : phase === "thinking" ? (
              <div className="w-8 h-8 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            ) : muted ? (
              <MicOff className="w-10 h-10 text-zinc-400" />
            ) : (
              <Mic className="w-10 h-10 text-emerald-400" />
            )}
          </span>
        </button>

        <p className="text-sm sm:text-base font-medium text-zinc-300 text-center max-w-xs min-h-[24px]">
          {statusLabel}
        </p>
      </div>

      {/* 3. Bottom Call Controls (Mute Mic | End Call) */}
      <div className="max-w-xs w-full mx-auto flex items-center justify-center gap-6 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
          className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all cursor-pointer active:scale-95 ${
            muted
              ? "bg-white text-zinc-950 border-white"
              : "bg-white/[0.08] hover:bg-white/[0.14] text-white border-white/15"
          }`}
        >
          {muted ? (
            <MicOff className="w-6 h-6" />
          ) : (
            <Mic className="w-6 h-6" />
          )}
        </button>

        <button
          type="button"
          onClick={handleEndCall}
          aria-label="End live voice session"
          className="w-14 h-14 rounded-full bg-rose-500/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <X className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>
    </div>,
    document.body
  );
}
