"use client";

import type { TutorLanguage } from "./indicLanguages";

export type VoiceEngineMode = "sarvam_hd" | "local_free";

const VOICE_ENGINE_STORAGE_KEY = "pp_voice_engine_v1";

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeGenerationId = 0;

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
  activeGenerationId += 1;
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
  genId: number,
  onEnd?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    if (genId === activeGenerationId) onEnd?.();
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

    utterance.onend = () => {
      if (genId === activeGenerationId) onEnd?.();
    };
    utterance.onerror = () => {
      if (genId === activeGenerationId) onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (genId === activeGenerationId) onEnd?.();
  }
}

/**
 * Splits a response into [firstSentence, remainder] so Sarvam TTS can synthesize
 * Sentence 1 (~90 chars, ~250ms) and prefetch Sentence 2 in parallel—cutting
 * perceived time-to-first-audio in half just like ChatGPT Voice & Gemini Live.
 */
function splitFirstSentenceForFastStart(raw: string): [string, string | null] {
  const cleaned = raw.trim();
  if (cleaned.length < 150) return [cleaned, null];

  const match = cleaned.slice(0, 200).match(/^(.{35,170}?[.!?।])\s+([\s\S]+)$/);
  if (!match) return [cleaned, null];

  const first = match[1].trim();
  const rest = (match[2] + cleaned.slice(200)).trim();
  if (!rest || rest.length < 15) return [cleaned, null];
  return [first, rest.slice(0, 360)];
}

async function fetchTtsChunk(params: {
  text: string;
  language: TutorLanguage;
  pace: number;
  forceLocal: boolean;
  guestId?: string | null;
}) {
  const res = await fetch("/api/ai/speech/tts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(params.guestId ? { "x-guest-uid": params.guestId } : {}),
    },
    body: JSON.stringify({
      text: params.text,
      language: params.language,
      pace: params.pace,
      forceLocal: params.forceLocal,
      guestId: params.guestId || undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "TTS failed");
  }
  return data as {
    provider: "sarvam" | "browser_fallback";
    audioBase64?: string;
    mimeType?: string;
    spokenText: string;
    langCode: string;
    cached?: boolean;
  };
}

function playBase64AudioClip(
  audioBase64: string,
  mimeType: string,
  genId: number
): Promise<boolean> {
  return new Promise((resolve) => {
    if (genId !== activeGenerationId) {
      resolve(false);
      return;
    }
    try {
      const binary = atob(audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
      const url = URL.createObjectURL(blob);
      activeAudioUrl = url;

      const audio = new Audio(url);
      activeAudioElement = audio;
      audio.onended = () => {
        if (activeAudioUrl === url) {
          URL.revokeObjectURL(url);
          activeAudioUrl = null;
        }
        if (activeAudioElement === audio) {
          activeAudioElement = null;
        }
        resolve(genId === activeGenerationId);
      };
      audio.onerror = () => {
        if (activeAudioUrl === url) {
          URL.revokeObjectURL(url);
          activeAudioUrl = null;
        }
        resolve(false);
      };
      audio.play().catch(() => resolve(false));
    } catch {
      resolve(false);
    }
  });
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
  const myGenId = activeGenerationId;

  const pace = params.pace ?? 1.05;
  const forceLocal =
    params.forceLocal ?? getSavedVoiceEngine() === "local_free";

  try {
    if (forceLocal) {
      const fullData = await fetchTtsChunk({
        text: params.text,
        language: params.language,
        pace,
        forceLocal: true,
        guestId: params.guestId,
      });
      if (myGenId !== activeGenerationId) {
        return { provider: "browser_fallback", cached: false };
      }
      params.onStart?.("browser_fallback");
      playBrowserUtterance(
        fullData.spokenText || params.text,
        fullData.langCode || "en-IN",
        pace,
        myGenId,
        params.onEnd
      );
      return { provider: "browser_fallback", cached: false };
    }

    // Parallel Sentence-1 Fast-Start + Remainder Prefetch for Sarvam HD
    const [firstPart, secondPart] = splitFirstSentenceForFastStart(params.text);
    const firstPromise = fetchTtsChunk({
      text: firstPart,
      language: params.language,
      pace,
      forceLocal: false,
      guestId: params.guestId,
    });
    const secondPromise = secondPart
      ? fetchTtsChunk({
          text: secondPart,
          language: params.language,
          pace,
          forceLocal: false,
          guestId: params.guestId,
        }).catch(() => null)
      : Promise.resolve(null);

    const firstData = await firstPromise;
    if (myGenId !== activeGenerationId) {
      return { provider: firstData.provider, cached: Boolean(firstData.cached) };
    }

    if (firstData.provider === "sarvam" && firstData.audioBase64) {
      params.onStart?.("sarvam");
      const okFirst = await playBase64AudioClip(
        firstData.audioBase64,
        firstData.mimeType || "audio/wav",
        myGenId
      );
      if (okFirst && secondPart && myGenId === activeGenerationId) {
        const secondData = await secondPromise;
        if (
          secondData &&
          secondData.provider === "sarvam" &&
          secondData.audioBase64 &&
          myGenId === activeGenerationId
        ) {
          await playBase64AudioClip(
            secondData.audioBase64,
            secondData.mimeType || "audio/wav",
            myGenId
          );
        }
      }
      if (myGenId === activeGenerationId) {
        params.onEnd?.();
      }
      return { provider: "sarvam", cached: Boolean(firstData.cached) };
    }

    // Fallback when SARVAM_API_KEY is not set: speak combined normalized text cleanly once
    const secondData = await secondPromise;
    if (myGenId !== activeGenerationId) {
      return { provider: "browser_fallback", cached: false };
    }
    const combinedSpoken = [
      firstData.spokenText,
      secondData?.spokenText || "",
    ]
      .filter(Boolean)
      .join(" ");

    params.onStart?.("browser_fallback");
    playBrowserUtterance(
      combinedSpoken || params.text,
      firstData.langCode || "en-IN",
      pace,
      myGenId,
      params.onEnd
    );
    return { provider: "browser_fallback", cached: false };
  } catch {
    if (myGenId === activeGenerationId) {
      params.onStart?.("browser_fallback");
      playBrowserUtterance(
        params.text,
        "en-IN",
        pace,
        myGenId,
        params.onEnd
      );
    }
    return { provider: "browser_fallback", cached: false };
  }
}
