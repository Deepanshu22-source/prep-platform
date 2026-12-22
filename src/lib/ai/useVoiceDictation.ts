"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "./indicLanguages";
import { stopActiveSpeech } from "./speechClient";

export type DictationState = "idle" | "recording" | "transcribing";

interface UseVoiceDictationOptions {
  language: TutorLanguage;
  guestId?: string | null;
  onDictatedText: (text: string, detectedLanguage?: TutorLanguage) => void;
  onError?: (msg: string) => void;
}

/**
 * ChatGPT / Gemini style Voice-to-Text Dictation (`🎙️` button):
 * - Never auto-submits prematurely when you pause to think.
 * - Transcribes speech into the text input box so the user can review/edit and press Send (`↑`).
 * - AI replies in silent text (never triggers unwanted voice playback).
 */
export function useVoiceDictation(opts: UseVoiceDictationOptions) {
  const [state, setState] = useState<DictationState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [interimText, setInterimText] = useState("");
  const [bars, setBars] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2]);

  const langRef = useRef<TutorLanguage>(opts.language);
  const guestRef = useRef(opts.guestId);
  const onTextRef = useRef(opts.onDictatedText);
  const onErrRef = useRef(opts.onError);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRecRef = useRef<any>(null);
  const cancelRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    langRef.current = opts.language;
    guestRef.current = opts.guestId;
    onTextRef.current = opts.onDictatedText;
    onErrRef.current = opts.onError;
  }, [opts.language, opts.guestId, opts.onDictatedText, opts.onError]);

  const cleanup = useCallback(() => {
    if (secTimerRef.current) {
      clearInterval(secTimerRef.current);
      secTimerRef.current = null;
    }
    if (meterTimerRef.current) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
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

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startDictation = useCallback(async () => {
    if (state !== "idle") return;
    stopActiveSpeech();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onErrRef.current?.("Microphone dictation is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelRef.current = false;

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
        const fallbackPreview = interimText.trim();
        cleanup();

        if (cancelRef.current) {
          cancelRef.current = false;
          chunksRef.current = [];
          setInterimText("");
          setState("idle");
          return;
        }

        const finalMime = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        if (blob.size < 250) {
          if (fallbackPreview) {
            onTextRef.current(fallbackPreview);
          }
          setInterimText("");
          setState("idle");
          return;
        }

        setState("transcribing");
        try {
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            `dictation.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", langRef.current);
          if (guestRef.current) fd.append("guestId", guestRef.current);

          const res = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: guestRef.current
              ? { "x-guest-uid": guestRef.current }
              : undefined,
            body: fd,
          });
          const data = await res.json();
          setInterimText("");
          setState("idle");

          if (!res.ok || !data?.success || !data.transcript) {
            if (fallbackPreview) {
              onTextRef.current(fallbackPreview);
              return;
            }
            onErrRef.current?.(
              data?.error || "Could not transcribe clearly. Please try again."
            );
            return;
          }

          const clean = String(data.transcript).trim();
          const detected = data.detectedLanguage
            ? normalizeTutorLanguage(data.detectedLanguage)
            : undefined;
          onTextRef.current(clean, detected);
        } catch {
          setInterimText("");
          setState("idle");
          if (fallbackPreview) {
            onTextRef.current(fallbackPreview);
          } else {
            onErrRef.current?.("Dictation failed. Check connection and retry.");
          }
        }
      };

      setInterimText("");
      setSeconds(0);
      setState("recording");
      recorder.start(250);

      // Live interim word preview via browser Web Speech (non-blocking)
      const SpeechRec =
        typeof window !== "undefined"
          ? (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition
          : null;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          previewRecRef.current = rec;
          rec.lang = getLanguageConfig(langRef.current).webSpeechLang;
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev: any) => {
            let text = "";
            for (let i = 0; i < ev.results.length; i++) {
              text += ev.results[i][0].transcript + " ";
            }
            if (text.trim()) setInterimText(text.trim());
          };
          rec.onerror = () => {};
          rec.start();
        } catch {}
      }

      // Visual audio level meter ONLY (no premature auto-submit on pause!)
      try {
        const AudioCtx =
          typeof window !== "undefined"
            ? window.AudioContext || (window as any).webkitAudioContext
            : null;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          void ctx.resume().catch(() => {});
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);

          meterTimerRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let sq = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sq += v * v;
            }
            const rms = Math.sqrt(sq / buf.length);
            setBars([
              Math.min(1, Math.max(0.2, rms * 5)),
              Math.min(1, Math.max(0.25, rms * 8.5)),
              Math.min(1, Math.max(0.3, rms * 11.5)),
              Math.min(1, Math.max(0.25, rms * 8)),
              Math.min(1, Math.max(0.2, rms * 4.8)),
            ]);
          }, 90);
        }
      } catch {}

      // 45-second max safety cap
      secTimerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s >= 45) {
            if (recorderRef.current && recorderRef.current.state === "recording") {
              try {
                recorderRef.current.stop();
              } catch {}
            }
            return 45;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      cleanup();
      setState("idle");
      onErrRef.current?.("Allow microphone permission in browser settings.");
    }
  }, [cleanup, interimText, state]);

  const finishDictation = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.stop();
      } catch {}
    }
  }, []);

  const cancelDictation = useCallback(() => {
    cancelRef.current = true;
    cleanup();
    setInterimText("");
    setState("idle");
  }, [cleanup]);

  return {
    state,
    seconds,
    interimText,
    bars,
    startDictation,
    finishDictation,
    cancelDictation,
  };
}
