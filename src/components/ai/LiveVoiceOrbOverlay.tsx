"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GoogleGenAI, Type } from "@google/genai";
import { Mic, MicOff, X, Globe, Volume2, Zap } from "lucide-react";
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
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "paused"
  | "standby";

type VoiceEngineMode = "gemini_live" | "sarvam_turn";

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

function downsampleToInt16Pcm(
  input: Float32Array,
  inputRate: number,
  targetRate = 16000
): Int16Array {
  if (inputRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / targetRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < out.length) {
    const nextOffsetBuffer = Math.min(
      input.length,
      Math.round((offsetResult + 1) * ratio)
    );
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : input[offsetBuffer] || 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return out;
}

function int16ToBase64(pcm16: Int16Array): string {
  const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(b64: string): Float32Array {
  const binary = atob(b64);
  const byteLen = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = byteLen / 2;
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

/**
 * Full-Screen 1-on-1 Real-Time Voice Call Mode:
 * - Primary (`gemini_live`): True bidirectional `<500ms` WebSocket audio via `gemini-4-live`
 *   using secure ephemeral tokens, 16kHz PCM mic stream, 24kHz PCM gapless playback,
 *   instant native barge-in interruption, and live PostgreSQL PYQ/Exam tool calls!
 * - Automatic Fallback (`sarvam_turn`): Turn-based Sarvam Bulbul v3 HD + Web Speech cascade.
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
  const [engineMode, setEngineMode] = useState<VoiceEngineMode>("gemini_live");
  const [phase, setPhase] = useState<CallPhase>("standby");
  const [muted, setMuted] = useState(false);
  const [levels, setLevels] = useState<number[]>([0.25, 0.4, 0.6, 0.4, 0.25]);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);
  const [liveCaption, setLiveCaption] = useState<string>("");
  const [hintError, setHintError] = useState<string | null>(null);

  const langRef = useRef<TutorLanguage>(language);
  const engineModeRef = useRef<VoiceEngineMode>("gemini_live");
  const mutedRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const historyRef = useRef<VoiceTurnRecord[]>([]);

  // Gemini 4 Live WebSocket & PCM Audio Refs
  const liveSessionRef = useRef<any>(null);
  const liveMicStreamRef = useRef<MediaStream | null>(null);
  const liveMicCtxRef = useRef<AudioContext | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const livePlayCtxRef = useRef<AudioContext | null>(null);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextPlayTimeRef = useRef<number>(0);
  const liveInputTranscriptRef = useRef<string>("");
  const liveOutputTranscriptRef = useRef<string>("");
  const idleSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectAttemptRef = useRef<number>(0);
  const greetingTurnRef = useRef<boolean>(false);

  // Turn-based Sarvam Fallback Refs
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

  const clearQueuedLiveAudio = useCallback(() => {
    for (const src of scheduledSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }
    scheduledSourcesRef.current.clear();
    if (livePlayCtxRef.current) {
      nextPlayTimeRef.current = livePlayCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
  }, []);

  const shutdownLiveWebSocket = useCallback(() => {
    if (idleSafetyTimerRef.current) {
      clearTimeout(idleSafetyTimerRef.current);
      idleSafetyTimerRef.current = null;
    }
    clearQueuedLiveAudio();
    if (liveProcessorRef.current) {
      try {
        liveProcessorRef.current.disconnect();
        liveProcessorRef.current.onaudioprocess = null;
      } catch {}
      liveProcessorRef.current = null;
    }
    if (liveMicCtxRef.current) {
      try {
        liveMicCtxRef.current.close();
      } catch {}
      liveMicCtxRef.current = null;
    }
    if (liveMicStreamRef.current) {
      for (const t of liveMicStreamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      liveMicStreamRef.current = null;
    }
    if (livePlayCtxRef.current) {
      try {
        livePlayCtxRef.current.close();
      } catch {}
      livePlayCtxRef.current = null;
    }
    if (liveSessionRef.current) {
      const sess = liveSessionRef.current;
      liveSessionRef.current = null;
      try {
        sess.close();
      } catch {}
    }
  }, [clearQueuedLiveAudio]);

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
    shutdownLiveWebSocket();
    stopActiveSpeech();
    stopBargeInMonitor();
    stopCaptureHardware();
    setSpeechProvider(null);
    setLiveCaption("");
  }, [shutdownLiveWebSocket, stopBargeInMonitor, stopCaptureHardware]);

  // ── FALLBACK ENGINE: Turn-Based Sarvam HD + Web Speech Cascade ──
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
        void ctx.resume().catch(() => {});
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
      } catch {}
    },
    [stopBargeInMonitor]
  );

  const startSarvamListeningTurn = useCallback(async () => {
    if (!isOpenRef.current || mutedRef.current) return;
    shutdownLiveWebSocket();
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
          setLiveCaption(userSpeech);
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
          setLiveCaption(spokenReply);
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

          setPhase("speaking");
          let interrupted = false;

          startBargeInMonitor(() => {
            interrupted = true;
            stopActiveSpeech();
            setSpeechProvider(null);
            startSarvamListeningTurn();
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
                    startSarvamListeningTurn();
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
      recorder.start(250);

      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          void ctx.resume().catch(() => {});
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
    shutdownLiveWebSocket,
    startBargeInMonitor,
    stopBargeInMonitor,
    stopCaptureHardware,
    targetExam,
    title,
  ]);

  // ── PRIMARY ENGINE: True 1-on-1 Gemini 4 Live Bidirectional WebSocket ──
  const startGeminiLiveSession = useCallback(async () => {
    if (!isOpenRef.current || mutedRef.current) return;
    const attemptId = ++connectAttemptRef.current;
    shutdownAll();
    setHintError(null);
    setLiveCaption("");
    setPhase("connecting");

    const AudioCtx =
      typeof window !== "undefined"
        ? window.AudioContext || (window as any).webkitAudioContext
        : null;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      !AudioCtx
    ) {
      engineModeRef.current = "sarvam_turn";
      setEngineMode("sarvam_turn");
      startSarvamListeningTurn();
      return;
    }

    const resetIdleSafetyTimer = () => {
      if (idleSafetyTimerRef.current) clearTimeout(idleSafetyTimerRef.current);
      idleSafetyTimerRef.current = setTimeout(() => {
        if (isOpenRef.current) {
          shutdownLiveWebSocket();
          setPhase("standby");
          setHintError("Session paused after 90s silence — tap orb to continue.");
        }
      }, 90_000);
    };

    try {
      // Pre-create playback AudioContext at native OS hardware sample rate immediately
      // (while closest to user gesture) and resume non-blockingly so Safari/mobile never deadlocks.
      const playCtx = new AudioCtx();
      livePlayCtxRef.current = playCtx;
      nextPlayTimeRef.current = playCtx.currentTime;
      if (playCtx.state === "suspended") {
        void playCtx.resume().catch(() => {});
      }

      const resolvedGuest =
        guestId ||
        (typeof window !== "undefined"
          ? localStorage.getItem("pp_guest_uid")
          : null);

      // 1. Request microphone & ephemeral token concurrently for ultra-fast call connect
      const [micStream, tokenHttpRes] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        }),
        fetch("/api/ai/live-session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(resolvedGuest ? { "x-guest-uid": resolvedGuest } : {}),
          },
          body: JSON.stringify({
            domain,
            targetExam,
            questionId,
            contextData,
            language: langRef.current,
            guestId: resolvedGuest,
          }),
        }),
      ]);

      if (
        !isOpenRef.current ||
        mutedRef.current ||
        attemptId !== connectAttemptRef.current
      ) {
        micStream.getTracks().forEach((t) => t.stop());
        return;
      }

      const tokenJson = await tokenHttpRes.json().catch(() => null);
      if (!tokenHttpRes.ok || !tokenJson?.success || !tokenJson.ephemeralToken) {
        micStream.getTracks().forEach((t) => t.stop());
        shutdownLiveWebSocket();
        if (tokenHttpRes.status === 429) {
          setHintError(tokenJson?.error || "Daily AI limit reached.");
          setPhase("standby");
          return;
        }
        // Seamless auto-failover to Sarvam HD turn mode
        engineModeRef.current = "sarvam_turn";
        setEngineMode("sarvam_turn");
        startSarvamListeningTurn();
        return;
      }

      liveMicStreamRef.current = micStream;
      if (playCtx.state === "suspended") {
        void playCtx.resume().catch(() => {});
      }

      const enqueuePcm24k = (b64Data: string) => {
        if (!livePlayCtxRef.current || !isOpenRef.current || mutedRef.current) {
          return;
        }
        const ctx = livePlayCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const floatSamples = base64ToFloat32Pcm(b64Data);
        if (floatSamples.length === 0) return;

        // 24kHz buffer automatically hardware-resamples cleanly onto native 44.1kHz/48kHz AudioContext
        const audioBuf = ctx.createBuffer(1, floatSamples.length, 24000);
        audioBuf.getChannelData(0).set(floatSamples);

        const srcNode = ctx.createBufferSource();
        srcNode.buffer = audioBuf;
        srcNode.connect(ctx.destination);

        const startAt = Math.max(ctx.currentTime + 0.015, nextPlayTimeRef.current);
        nextPlayTimeRef.current = startAt + audioBuf.duration;
        scheduledSourcesRef.current.add(srcNode);
        setPhase("speaking");

        srcNode.onended = () => {
          scheduledSourcesRef.current.delete(srcNode);
          if (
            scheduledSourcesRef.current.size === 0 &&
            isOpenRef.current &&
            !mutedRef.current
          ) {
            setPhase("listening");
          }
        };
        srcNode.start(startAt);
      };

      const clientAi = new GoogleGenAI({
        apiKey: tokenJson.ephemeralToken,
        httpOptions: { apiVersion: "v1alpha" },
      });

      liveInputTranscriptRef.current = "";
      liveOutputTranscriptRef.current = "";

      const session = await clientAi.live.connect({
        model: tokenJson.model || "gemini-4-live",
        config: {
          responseModalities: ["AUDIO" as any],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: {
            parts: [{ text: tokenJson.systemInstruction }],
          },
          tools: [
            {
              functionDeclarations: [
                {
                  name: "lookup_verified_exam_or_pyq",
                  description:
                    "Lookup verified official PYQs with official answer keys, or check official admit cards, exam dates, eligibility, documents, and state-wise backup exam advice from PrepPlatform PostgreSQL.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      query: {
                        type: Type.STRING,
                        description: "Topic, PYQ keywords, or exam notification/eligibility query.",
                      },
                      intent: {
                        type: Type.STRING,
                        description: "PYQ or EXAM_WORKFLOW or CAREER_ADVISOR",
                      },
                    },
                    required: ["query"],
                  },
                },
              ],
            },
          ],
        },
        callbacks: {
          onopen: () => {
            if (!isOpenRef.current) return;
            setSpeechProvider("gemini_neural");
            setPhase("listening");
            resetIdleSafetyTimer();
          },
          onmessage: async (msg: any) => {
            if (!isOpenRef.current) return;
            resetIdleSafetyTimer();

            // 1. Handle mid-call database grounding tool calls
            if (msg?.toolCall?.functionCalls?.length) {
              setPhase("thinking");
              const responses: any[] = [];
              for (const fc of msg.toolCall.functionCalls) {
                try {
                  const toolHttp = await fetch("/api/ai/live-tool", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      ...(resolvedGuest ? { "x-guest-uid": resolvedGuest } : {}),
                    },
                    body: JSON.stringify({
                      query: fc.args?.query || "",
                      intent: fc.args?.intent || "",
                      targetExam,
                      domain,
                      guestId: resolvedGuest,
                    }),
                  });
                  const toolJson = await toolHttp.json().catch(() => ({}));
                  responses.push({
                    id: fc.id,
                    name: fc.name,
                    response: {
                      result:
                        toolJson?.result ||
                        "No matching record found; answer conservatively.",
                    },
                  });
                } catch {
                  responses.push({
                    id: fc.id,
                    name: fc.name,
                    response: { result: "Database check unavailable." },
                  });
                }
              }
              try {
                liveSessionRef.current?.sendToolResponse({
                  functionResponses: responses,
                });
              } catch {}
            }

            const sc = msg?.serverContent;
            if (!sc) return;

            // 2. Native Barge-In Interruption: clear queued speaker chunks in 0ms
            if (sc.interrupted === true) {
              clearQueuedLiveAudio();
              liveOutputTranscriptRef.current = "";
              setPhase("listening");
            }

            // 3. Process ALL parts in modelTurn (24kHz PCM audio chunks)
            if (Array.isArray(sc.modelTurn?.parts)) {
              for (const part of sc.modelTurn.parts) {
                if (part?.inlineData?.data) {
                  enqueuePcm24k(part.inlineData.data);
                }
              }
            }

            // 4. Live input & output transcriptions
            if (sc.inputTranscription?.text) {
              liveInputTranscriptRef.current += sc.inputTranscription.text;
              setLiveCaption(liveInputTranscriptRef.current.trim().slice(-160));
            }
            if (sc.outputTranscription?.text) {
              liveOutputTranscriptRef.current += sc.outputTranscription.text;
              setLiveCaption(liveOutputTranscriptRef.current.trim().slice(-180));
            }

            // 5. Commit completed conversational turn back to chat history
            if (sc.turnComplete) {
              if (greetingTurnRef.current) {
                greetingTurnRef.current = false;
                liveInputTranscriptRef.current = "";
                liveOutputTranscriptRef.current = "";
                return;
              }
              const finalUser = liveInputTranscriptRef.current.trim();
              const finalAssistant = liveOutputTranscriptRef.current.trim();
              if (finalUser || finalAssistant) {
                if (finalUser) {
                  const det = detectTargetLanguageFromUtterance({
                    text: finalUser,
                    currentLanguage: langRef.current,
                  });
                  if (det.autoSwitched && det.language !== langRef.current) {
                    langRef.current = det.language;
                    setLanguage(det.language);
                    setSavedTutorLanguage(det.language);
                    onLanguageChange?.(det.language);
                  }
                }
                if (finalUser && finalAssistant) {
                  historyRef.current = [
                    ...historyRef.current.slice(-8),
                    { role: "user", text: finalUser },
                    { role: "model", text: finalAssistant },
                  ];
                  onTurnCompleted?.({
                    userText: finalUser,
                    assistantSpokenText: finalAssistant,
                    language: langRef.current,
                  });
                }
                liveInputTranscriptRef.current = "";
                liveOutputTranscriptRef.current = "";
              }
            }
          },
          onerror: (err: any) => {
            console.warn("[LiveVoiceOrb] Gemini Live WS error, failing over:", err);
            if (!isOpenRef.current || attemptId !== connectAttemptRef.current) return;
            // Graceful fallback to Sarvam HD turn engine if WebSocket drops
            shutdownLiveWebSocket();
            engineModeRef.current = "sarvam_turn";
            setEngineMode("sarvam_turn");
            startSarvamListeningTurn();
          },
          onclose: () => {
            if (
              !isOpenRef.current ||
              mutedRef.current ||
              attemptId !== connectAttemptRef.current
            ) {
              return;
            }
            if (liveSessionRef.current) {
              liveSessionRef.current = null;
              setPhase("standby");
            }
          },
        },
      });

      if (
        !isOpenRef.current ||
        mutedRef.current ||
        attemptId !== connectAttemptRef.current
      ) {
        try {
          session.close();
        } catch {}
        return;
      }

      liveSessionRef.current = session;

      // 2. Start continuous 16kHz PCM microphone capture using native hardware AudioContext
      // (Never force `{ sampleRate: 16000 }` on AudioContext — mismatched rates throw DOMException
      // on Windows/Firefox/Safari `createMediaStreamSource`! `downsampleToInt16Pcm` resamples cleanly.)
      const micCtx = new AudioCtx();
      liveMicCtxRef.current = micCtx;
      if (micCtx.state === "suspended") {
        void micCtx.resume().catch(() => {});
      }
      const source = micCtx.createMediaStreamSource(micStream);
      const processor = micCtx.createScriptProcessor(2048, 1, 1);
      liveProcessorRef.current = processor;

      let noiseFloor = 0.012;
      let userSpeechActive = false;
      let speechBurstStart = 0;
      let quietSince = 0;
      let flushedCurrentBurst = false;

      processor.onaudioprocess = (ev) => {
        if (
          !isOpenRef.current ||
          mutedRef.current ||
          !liveSessionRef.current ||
          attemptId !== connectAttemptRef.current
        ) {
          return;
        }
        const inputData = ev.inputBuffer.getChannelData(0);
        let sq = 0;
        for (let i = 0; i < inputData.length; i += 2) {
          sq += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sq / Math.max(1, inputData.length / 2));
        setLevels([
          Math.min(1, Math.max(0.22, rms * 6)),
          Math.min(1, Math.max(0.28, rms * 9.5)),
          Math.min(1, Math.max(0.35, rms * 13)),
          Math.min(1, Math.max(0.28, rms * 9)),
          Math.min(1, Math.max(0.22, rms * 5.5)),
        ]);

        const pcm16 = downsampleToInt16Pcm(inputData, micCtx.sampleRate, 16000);
        const b64 = int16ToBase64(pcm16);
        try {
          liveSessionRef.current.sendRealtimeInput({
            audio: {
              data: b64,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch {}

        // Adaptive noisy-room Hybrid VAD helper: flushes buffered turn via `audioStreamEnd`
        // when user speech clearly rises above ambient hostel/room noise and then pauses ~1.1s.
        const now = Date.now();
        const speechThreshold = Math.max(0.022, noiseFloor * 2.15);
        if (rms > speechThreshold) {
          if (!userSpeechActive) {
            userSpeechActive = true;
            speechBurstStart = now;
            flushedCurrentBurst = false;
          }
          quietSince = 0;
        } else {
          if (!userSpeechActive) {
            noiseFloor = noiseFloor * 0.96 + rms * 0.04;
          } else if (now - speechBurstStart >= 320) {
            if (!quietSince) {
              quietSince = now;
            } else if (!flushedCurrentBurst && now - quietSince >= 1150) {
              flushedCurrentBurst = true;
              userSpeechActive = false;
              quietSince = 0;
              try {
                liveSessionRef.current.sendRealtimeInput({
                  audioStreamEnd: true,
                });
              } catch {}
            }
          } else {
            userSpeechActive = false;
          }
        }
      };

      const silentGain = micCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(micCtx.destination);

      // 3. Speak an immediate 1-sentence warm phone-call greeting so the student hears
      // real-time 1-on-1 voice right away instead of staring at silent standby!
      try {
        const activeCfg = getLanguageConfig(langRef.current);
        greetingTurnRef.current = true;
        session.sendRealtimeInput({
          text: questionId
            ? `[Call connected. Greet the student warmly in 1 short spoken sentence in ${activeCfg.id} (${activeCfg.nativeName}) and invite them to ask their doubt on this question.]`
            : `[Call connected. Greet the student warmly in 1 short spoken sentence in ${activeCfg.id} (${activeCfg.nativeName}) and ask which topic or exam question they want to practice together.]`,
        });
      } catch {
        greetingTurnRef.current = false;
      }
    } catch (err) {
      console.warn("[LiveVoiceOrb] Web Audio / Live setup error, failing over:", err);
      if (!isOpenRef.current || attemptId !== connectAttemptRef.current) return;
      shutdownLiveWebSocket();
      engineModeRef.current = "sarvam_turn";
      setEngineMode("sarvam_turn");
      startSarvamListeningTurn();
    }
  }, [
    clearQueuedLiveAudio,
    contextData,
    domain,
    guestId,
    onLanguageChange,
    onTurnCompleted,
    questionId,
    shutdownAll,
    shutdownLiveWebSocket,
    startSarvamListeningTurn,
    targetExam,
  ]);

  const startActiveEngine = useCallback(() => {
    if (engineModeRef.current === "gemini_live") {
      startGeminiLiveSession();
    } else {
      startSarvamListeningTurn();
    }
  }, [startGeminiLiveSession, startSarvamListeningTurn]);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (!isOpen) {
      shutdownAll();
      historyRef.current = [];
      return;
    }
    mutedRef.current = false;
    setMuted(false);
    startActiveEngine();

    return () => {
      shutdownAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleSwitchEngine = (nextMode: VoiceEngineMode) => {
    if (nextMode === engineModeRef.current && phase !== "standby") return;
    engineModeRef.current = nextMode;
    setEngineMode(nextMode);
    mutedRef.current = false;
    setMuted(false);
    if (nextMode === "gemini_live") {
      startGeminiLiveSession();
    } else {
      startSarvamListeningTurn();
    }
  };

  const handleOrbTap = () => {
    if (muted) {
      mutedRef.current = false;
      setMuted(false);
      startActiveEngine();
      return;
    }
    if (engineModeRef.current === "gemini_live") {
      if (livePlayCtxRef.current?.state === "suspended") {
        void livePlayCtxRef.current.resume().catch(() => {});
      }
      if (liveMicCtxRef.current?.state === "suspended") {
        void liveMicCtxRef.current.resume().catch(() => {});
      }
      if (phase === "speaking") {
        // Instant 1-tap barge-in on WebSocket stream
        clearQueuedLiveAudio();
        setPhase("listening");
        return;
      }
      if (phase === "listening" && liveSessionRef.current) {
        // Manual tap-to-flush turn (ideal in noisy rooms!)
        try {
          liveSessionRef.current.sendRealtimeInput({ audioStreamEnd: true });
          setPhase("thinking");
        } catch {}
        return;
      }
      if (phase === "standby") {
        startGeminiLiveSession();
      }
      return;
    }

    if (phase === "speaking") {
      stopActiveSpeech();
      stopBargeInMonitor();
      setSpeechProvider(null);
      startSarvamListeningTurn();
      return;
    }
    if (phase === "listening") {
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {}
      }
      return;
    }
    if (phase === "standby") {
      startSarvamListeningTurn();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      if (engineModeRef.current === "gemini_live") {
        clearQueuedLiveAudio();
        try {
          liveSessionRef.current?.sendRealtimeInput({ audioStreamEnd: true });
        } catch {}
        setPhase("paused");
      } else {
        shutdownAll();
        setPhase("paused");
      }
    } else {
      if (
        engineModeRef.current === "gemini_live" &&
        liveSessionRef.current
      ) {
        setPhase("listening");
      } else {
        startActiveEngine();
      }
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
    : phase === "connecting"
    ? "Connecting 1-on-1 Live Voice..."
    : phase === "listening"
    ? engineMode === "gemini_live"
      ? `${langCfg.listeningLabel} • Real-time 1-on-1`
      : langCfg.listeningLabel
    : phase === "thinking"
    ? "Checking verified exam records..."
    : phase === "speaking"
    ? "Speak anytime or tap orb to interrupt"
    : hintError || "Tap orb to talk";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Live Voice`}
      className="fixed inset-0 z-[140] bg-[#05070F] text-white flex flex-col justify-between px-5 sm:px-6 py-6 sm:py-8 select-none font-sans animate-in fade-in duration-200"
    >
      {/* 1. Minimal Top Bar: Title + Live Mode Pill + Language Selector */}
      <div className="max-w-xl w-full mx-auto flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              phase === "listening" || phase === "speaking"
                ? "bg-emerald-400 animate-pulse"
                : phase === "connecting"
                ? "bg-cyan-400 animate-ping"
                : "bg-zinc-600"
            }`}
          />
          <span className="text-sm font-semibold text-zinc-200 truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* 1-on-1 Gemini Live WebSocket vs Sarvam HD Mode Toggle */}
          <div className="inline-flex items-center rounded-full bg-white/[0.06] border border-white/10 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleSwitchEngine("gemini_live")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                engineMode === "gemini_live"
                  ? "bg-emerald-500 text-zinc-950 font-bold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>1-on-1 Live</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchEngine("sarvam_turn")}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                engineMode === "sarvam_turn"
                  ? "bg-white text-zinc-950 font-bold"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              Sarvam HD
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer transition-colors">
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
                if (
                  engineModeRef.current === "gemini_live" &&
                  liveSessionRef.current
                ) {
                  try {
                    const nextCfg = getLanguageConfig(next);
                    liveSessionRef.current.sendRealtimeInput({
                      text: `[System: Switch spoken language immediately to ${next} (${nextCfg.nativeName}) for all upcoming replies.]`,
                    });
                  } catch {}
                }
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
      </div>

      {/* 2. Center Glowing Voice Orb + Subtle Live Caption */}
      <div className="flex-1 flex flex-col items-center justify-center gap-7">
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
                : phase === "thinking" || phase === "connecting"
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
                : phase === "thinking" || phase === "connecting"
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
            ) : phase === "thinking" || phase === "connecting" ? (
              <div className="w-8 h-8 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            ) : muted ? (
              <MicOff className="w-10 h-10 text-zinc-400" />
            ) : (
              <Mic className="w-10 h-10 text-emerald-400" />
            )}
          </span>
        </button>

        <div className="text-center space-y-2 max-w-md px-2">
          <p className="text-sm sm:text-base font-medium text-zinc-200 min-h-[24px]">
            {statusLabel}
          </p>
          {liveCaption && (
            <p
              dir="auto"
              className="text-xs sm:text-sm text-zinc-400 line-clamp-2 leading-relaxed"
            >
              {liveCaption}
            </p>
          )}
        </div>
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
