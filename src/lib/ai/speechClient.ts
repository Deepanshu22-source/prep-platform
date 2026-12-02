"use client";

import type { TutorLanguage } from "./indicLanguages";

export type VoiceEngineMode = "sarvam_hd" | "local_free";

const VOICE_ENGINE_STORAGE_KEY = "pp_voice_engine_v1";

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

export function getSavedVoiceEngine(): VoiceEngineMode {
  if (typeof window === "undefined") return "sarvam_hd";
  try {
    const val = localStorage.getItem(VOICE_ENGINE_STORAGE_KEY);
    return val === "local_free" ? "local_free" : "sarvam_hd";
  } catch {
    return "sarvam_hd";
  }
}

export function setSavedVoiceEngine(mode: VoiceEngineMode): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VOICE_ENGINE_STORAGE_KEY, mode);
  } catch {}
}

export function stopActiveSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {}
    activeAudioElement = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {}
    activeAudioUrl = null;
  }
}

function playBrowserUtterance(
  text: string,
  langCode: string,
  pace: number,
  onEnd?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode || "en-IN";
    utterance.rate = Math.min(Math.max(pace, 0.8), 1.5);

    const voices = window.speechSynthesis.getVoices?.() || [];
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(langCode.split("-")[0].toLowerCase())
      ) ||
      voices.find((v) => v.lang.toLowerCase() === "en-in");
    if (exactVoice) {
      utterance.voice = exactVoice;
    }

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export async function speakVernacularText(params: {
  text: string;
  language: TutorLanguage;
  pace?: number;
  forceLocal?: boolean;
  guestId?: string | null;
  onStart?: (provider: "sarvam" | "browser_fallback") => void;
  onEnd?: () => void;
}): Promise<{ provider: "sarvam" | "browser_fallback"; cached: boolean }> {
  stopActiveSpeech();

  const pace = params.pace ?? 1.05;
  const forceLocal =
    params.forceLocal ?? getSavedVoiceEngine() === "local_free";

  try {
    const res = await fetch("/api/ai/speech/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(params.guestId ? { "x-guest-uid": params.guestId } : {}),
      },
      body: JSON.stringify({
        text: params.text,
        language: params.language,
        pace,
        forceLocal,
        guestId: params.guestId || undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || "TTS failed");
    }

    if (data.provider === "sarvam" && data.audioBase64) {
      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || "audio/wav" });
      const url = URL.createObjectURL(blob);
      activeAudioUrl = url;

      const audio = new Audio(url);
      activeAudioElement = audio;
      audio.onended = () => {
        if (activeAudioUrl === url) {
          URL.revokeObjectURL(url);
          activeAudioUrl = null;
        }
        activeAudioElement = null;
        params.onEnd?.();
      };
      audio.onerror = () => {
        playBrowserUtterance(
          data.spokenText || params.text,
          data.langCode || "en-IN",
          pace,
          params.onEnd
        );
      };

      params.onStart?.("sarvam");
      await audio.play();
      return { provider: "sarvam", cached: Boolean(data.cached) };
    }

    params.onStart?.("browser_fallback");
    playBrowserUtterance(
      data.spokenText || params.text,
      data.langCode || "en-IN",
      pace,
      params.onEnd
    );
    return { provider: "browser_fallback", cached: false };
  } catch {
    params.onStart?.("browser_fallback");
    playBrowserUtterance(params.text, "en-IN", pace, params.onEnd);
    return { provider: "browser_fallback", cached: false };
  }
}
