"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  detectTargetLanguageFromUtterance,
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "./indicLanguages";
import {
  getSavedVoiceEngine,
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "./speechClient";

export type TwoWayVoicePhase = "idle" | "listening" | "transcribing" | "speaking";

interface UseTwoWayVoiceOptions {
  language: TutorLanguage;
  onLanguageAutoSwitch?: (nextLang: TutorLanguage) => void;
  onTranscriptReady: (transcript: string, detectedLang: TutorLanguage) => void;
  guestId?: string | null;
  twoWayLoopEnabled?: boolean;
}

const VAD_SPEECH_RMS_THRESHOLD = 0.023;
const VAD_SILENCE_RMS_THRESHOLD = 0.015;
const VAD_SILENCE_AUTOSEND_MS = 1350;
// Guardrail #2: Auto-sleep after 5.0s of no speech so open tabs NEVER burn API credits
const VAD_NO_SPEECH_AUTO_SLEEP_MS = 5000;

export function useTwoWayVoice(opts: UseTwoWayVoiceOptions) {
  const [phase, setPhase] = useState<TwoWayVoicePhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [livePreview, setLivePreview] = useState("");
  const [vadBars, setVadBars] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2]);
  const [provider, setProvider] = useState<SpeechProviderType | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const langRef = useRef<TutorLanguage>(opts.language);
  const loopEnabledRef = useRef<boolean>(Boolean(opts.twoWayLoopEnabled));
  const onTranscriptRef = useRef(opts.onTranscriptReady);
  const onAutoSwitchRef = useRef(opts.onLanguageAutoSwitch);
  const guestIdRef = useRef(opts.guestId);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRecRef = useRef<any>(null);
  const reopenTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelFlagRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    langRef.current = opts.language;
  }, [opts.language]);

  useEffect(() => {
    loopEnabledRef.current = Boolean(opts.twoWayLoopEnabled);
  }, [opts.twoWayLoopEnabled]);

  useEffect(() => {
    onTranscriptRef.current = opts.onTranscriptReady;
    onAutoSwitchRef.current = opts.onLanguageAutoSwitch;
    guestIdRef.current = opts.guestId;
  }, [opts.onTranscriptReady, opts.onLanguageAutoSwitch, opts.guestId]);

  const cleanupHardware = useCallback(() => {
    if (reopenTimeoutRef.current) {
      clearTimeout(reopenTimeoutRef.current);
      reopenTimeoutRef.current = null;
    }
    if (secTimerRef.current) {
      clearInterval(secTimerRef.current);
      secTimerRef.current = null;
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
    if (previewRecRef.current) {
      try {
        previewRecRef.current.abort();
      } catch {}
      previewRecRef.current = null;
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
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopActiveSpeech();
      cleanupHardware();
    };
  }, [cleanupHardware]);

  const attachVad = useCallback(
    (
      stream: MediaStream,
      onAutoSend: () => void,
      onSilentSleep: () => void
    ) => {
      try {
        const AudioCtx =
          typeof window !== "undefined"
            ? window.AudioContext || (window as any).webkitAudioContext
            : null;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const data = new Uint8Array(analyser.fftSize);
        const startedAt = Date.now();
        let speechHeardAt: number | null = null;
        let silenceStartedAt: number | null = null;

        vadTimerRef.current = setInterval(() => {
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const amp = Math.min(1, Math.max(0.16, rms * 8));
          setVadBars([
            Math.max(0.16, amp * 0.55),
            Math.max(0.2, amp * 0.85),
            amp,
            Math.max(0.2, amp * 0.8),
            Math.max(0.16, amp * 0.5),
          ]);

          const now = Date.now();
          if (rms >= VAD_SPEECH_RMS_THRESHOLD) {
            if (!speechHeardAt) speechHeardAt = now;
            silenceStartedAt = null;
          } else if (speechHeardAt && rms < VAD_SILENCE_RMS_THRESHOLD) {
            if (!silenceStartedAt) {
              silenceStartedAt = now;
            } else if (now - silenceStartedAt >= VAD_SILENCE_AUTOSEND_MS) {
              if (vadTimerRef.current) {
                clearInterval(vadTimerRef.current);
                vadTimerRef.current = null;
              }
              onAutoSend();
            }
          } else if (
            !speechHeardAt &&
            now - startedAt >= VAD_NO_SPEECH_AUTO_SLEEP_MS
          ) {
            if (vadTimerRef.current) {
              clearInterval(vadTimerRef.current);
              vadTimerRef.current = null;
            }
            onSilentSleep();
          }
        }, 80);
      } catch {
        // Manual finish/cancel still works cleanly if AudioContext is unavailable
      }
    },
    []
  );

  const startListening = useCallback(async () => {
    // Barge-in support: immediately halt any active AI speech when user taps mic
    stopActiveSpeech();
    setProvider(null);
    setVoiceError(null);
    cleanupHardware();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceError("Microphone recording is not supported on this browser.");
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
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      cancelFlagRef.current = false;

      const mime = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      });

      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (secTimerRef.current) {
          clearInterval(secTimerRef.current);
          secTimerRef.current = null;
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
        if (previewRecRef.current) {
          try {
            previewRecRef.current.abort();
          } catch {}
          previewRecRef.current = null;
        }
        if (mediaStreamRef.current) {
          for (const t of mediaStreamRef.current.getTracks()) {
            try {
              t.stop();
            } catch {}
          }
          mediaStreamRef.current = null;
        }

        if (cancelFlagRef.current) {
          cancelFlagRef.current = false;
          chunksRef.current = [];
          setLivePreview("");
          setPhase("idle");
          return;
        }

        const finalMime = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        if (blob.size < 250) {
          setLivePreview("");
          setPhase("idle");
          return;
        }

        setPhase("transcribing");
        try {
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            `voice.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", langRef.current);
          if (guestIdRef.current) fd.append("guestId", guestIdRef.current);

          const res = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: guestIdRef.current
              ? { "x-guest-uid": guestIdRef.current }
              : undefined,
            body: fd,
          });
          const data = await res.json();
          setLivePreview("");

          if (!res.ok || !data?.success || !data.transcript) {
            setPhase("idle");
            setVoiceError(
              data?.error || "Could not catch speech clearly. Tap mic to speak again."
            );
            return;
          }

          const cleanText = String(data.transcript).trim();
          const detectedLang = data.detectedLanguage
            ? normalizeTutorLanguage(data.detectedLanguage)
            : detectTargetLanguageFromUtterance({
                text: cleanText,
                currentLanguage: langRef.current,
              }).language;

          if (detectedLang !== langRef.current) {
            langRef.current = detectedLang;
            onAutoSwitchRef.current?.(detectedLang);
          }

          setPhase("idle");
          onTranscriptRef.current(cleanText, detectedLang);
        } catch {
          setLivePreview("");
          setPhase("idle");
          setVoiceError("Voice upload failed. Check connection and try again.");
        }
      };

      setLivePreview("");
      setSeconds(0);
      setPhase("listening");
      recorder.start();

      // Non-blocking browser live caption preview while MediaRecorder captures high-accuracy audio
      const SpeechRec =
        typeof window !== "undefined"
          ? (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition
          : null;
      if (SpeechRec) {
        try {
          const preview = new SpeechRec();
          previewRecRef.current = preview;
          preview.lang = getLanguageConfig(langRef.current).webSpeechLang;
          preview.continuous = true;
          preview.interimResults = true;
          preview.onresult = (ev: any) => {
            let txt = "";
            for (let i = 0; i < ev.results.length; i++) {
              txt += ev.results[i][0].transcript + " ";
            }
            if (txt.trim()) setLivePreview(txt.trim());
          };
          preview.onerror = () => {};
          preview.start();
        } catch {}
      }

      attachVad(
        stream,
        () => {
          if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state === "recording"
          ) {
            try {
              mediaRecorderRef.current.stop();
            } catch {}
          }
        },
        () => {
          // 5-second idle auto-sleep: cleanly park mic with 0 API calls!
          cancelFlagRef.current = true;
          cleanupHardware();
          setLivePreview("");
          setPhase("idle");
        }
      );

      secTimerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s >= 24) {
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
      cleanupHardware();
      setPhase("idle");
      setVoiceError(
        "Microphone access was blocked. Allow mic permission in browser settings."
      );
    }
  }, [attachVad, cleanupHardware]);

  const finishListeningNow = useCallback(() => {
    cancelFlagRef.current = false;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
  }, []);

  const cancelAllVoice = useCallback(() => {
    cancelFlagRef.current = true;
    stopActiveSpeech();
    cleanupHardware();
    setLivePreview("");
    setProvider(null);
    setPhase("idle");
  }, [cleanupHardware]);

  const speakReply = useCallback(
    async (
      text: string,
      overrideLang?: TutorLanguage,
      options?: { autoReopenMic?: boolean; pace?: number }
    ) => {
      const useLang = overrideLang || langRef.current;
      const shouldReopen =
        options?.autoReopenMic !== undefined
          ? options.autoReopenMic
          : loopEnabledRef.current;

      setPhase("speaking");
      await speakVernacularText({
        text,
        language: useLang,
        pace: options?.pace ?? 1.05,
        forceLocal: getSavedVoiceEngine() === "local_free",
        guestId: guestIdRef.current,
        onStart: (prov) => setProvider(prov),
        onEnd: () => {
          setProvider(null);
          setPhase("idle");
          if (shouldReopen && loopEnabledRef.current) {
            reopenTimeoutRef.current = setTimeout(() => {
              if (loopEnabledRef.current) {
                startListening();
              }
            }, 420);
          }
        },
      });
    },
    [startListening]
  );

  return {
    phase,
    seconds,
    livePreview,
    vadBars,
    provider,
    voiceError,
    setVoiceError,
    startListening,
    finishListeningNow,
    cancelAllVoice,
    speakReply,
  };
}
