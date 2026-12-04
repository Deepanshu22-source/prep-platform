"use client";

import type { TutorLanguage } from "./indicLanguages";

export type VoiceEngineMode = "sarvam_hd" | "local_free";
export type SpeechProviderType = "sarvam" | "gemini_neural" | "browser_fallback";

const VOICE_ENGINE_STORAGE_KEY = "pp_voice_engine_v1";

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeGenerationId = 0;
// Retain references to active SpeechSynthesisUtterance objects so V8 GC never drops `onend`
let activeBrowserUtterances: SpeechSynthesisUtterance[] = [];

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
  activeBrowserUtterances = [];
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

async function resolveBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  const initial = window.speechSynthesis.getVoices?.() || [];
  if (initial.length > 0) return initial;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices?.() || []);
    };
    const timer = setTimeout(finish, 260);
    window.speechSynthesis.addEventListener?.(
      "voiceschanged",
      () => {
        clearTimeout(timer);
        finish();
      },
      { once: true }
    );
  });
}

/**
 * Plays browser TTS sentence-by-sentence (<150 chars per chunk) with GC-safe references,
 * preventing Chrome's ~15-second long-utterance freeze so `onEnd` always fires reliably.
 */
async function playBrowserUtteranceQueue(
  text: string,
  langCode: string,
  pace: number,
  genId: number,
  onEnd?: () => void
): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    if (genId === activeGenerationId) onEnd?.();
    return;
  }

  try {
    const voices = await resolveBrowserVoices();
    if (genId !== activeGenerationId) return;

    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(langCode.split("-")[0].toLowerCase())
      ) ||
      voices.find((v) => v.lang.toLowerCase() === "en-in");

    const chunks = text
      .split(/(?<=[.!?।])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);
    const safeChunks = chunks.length > 0 ? chunks : [text];

    window.speechSynthesis.cancel();
    activeBrowserUtterances = [];

    const speakIndex = (idx: number) => {
      if (genId !== activeGenerationId) return;
      if (idx >= safeChunks.length) {
        activeBrowserUtterances = [];
        onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(safeChunks[idx]);
      utterance.lang = langCode || "en-IN";
      utterance.rate = Math.min(Math.max(pace, 0.8), 1.5);
      if (exactVoice) utterance.voice = exactVoice;
      activeBrowserUtterances.push(utterance);

      utterance.onend = () => speakIndex(idx + 1);
      utterance.onerror = () => speakIndex(idx + 1);
      window.speechSynthesis.speak(utterance);
    };

    speakIndex(0);
  } catch {
    if (genId === activeGenerationId) onEnd?.();
  }
}

/**
 * Splits a response into [firstSentence, remainder] ONLY at a LaTeX-safe sentence boundary
 * (even number of `$` delimiters before split) so math expressions are never cut mid-formula.
 */
function splitFirstSentenceForFastStart(raw: string): [string, string | null] {
  const cleaned = raw.trim();
  if (cleaned.length < 150) return [cleaned, null];

  const regex = /[.!?।]\s+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    const splitEnd = match.index + 1;
    if (splitEnd < 35) continue;
    if (splitEnd > 210) break;

    const candidateFirst = cleaned.slice(0, splitEnd).trim();
    const dollarCount = (candidateFirst.match(/\$/g) || []).length;
    if (dollarCount % 2 !== 0) continue; // Inside an inline/display math block — keep scanning!

    const rest = cleaned.slice(match.index + match[0].length).trim();
    if (!rest || rest.length < 15) return [cleaned, null];
    return [candidateFirst, rest];
  }

  return [cleaned, null];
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
    provider: SpeechProviderType;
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
  genId: number,
  playbackRate = 1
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
      if (playbackRate && Math.abs(playbackRate - 1) > 0.02) {
        try {
          audio.playbackRate = Math.min(Math.max(playbackRate, 0.8), 1.45);
        } catch {}
      }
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
  onStart?: (provider: SpeechProviderType) => void;
  onEnd?: () => void;
}): Promise<{ provider: SpeechProviderType; cached: boolean }> {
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
      await playBrowserUtteranceQueue(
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

    const isNeuralAudio =
      (firstData.provider === "sarvam" || firstData.provider === "gemini_neural") &&
      Boolean(firstData.audioBase64);

    if (isNeuralAudio && firstData.audioBase64) {
      const activeProv = firstData.provider;
      const clientRate = activeProv === "gemini_neural" ? pace : 1;
      params.onStart?.(activeProv);
      const okFirst = await playBase64AudioClip(
        firstData.audioBase64,
        firstData.mimeType || "audio/wav",
        myGenId,
        clientRate
      );
      if (okFirst && secondPart && myGenId === activeGenerationId) {
        const secondData = await secondPromise;
        if (
          secondData &&
          (secondData.provider === "sarvam" ||
            secondData.provider === "gemini_neural") &&
          secondData.audioBase64 &&
          myGenId === activeGenerationId
        ) {
          await playBase64AudioClip(
            secondData.audioBase64,
            secondData.mimeType || "audio/wav",
            myGenId,
            secondData.provider === "gemini_neural" ? pace : 1
          );
        }
      }
      if (myGenId === activeGenerationId) {
        params.onEnd?.();
      }
      return { provider: activeProv, cached: Boolean(firstData.cached) };
    }

    // Fallback when SARVAM_API_KEY is not set: normalize & play sentence-queued Web Speech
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
    await playBrowserUtteranceQueue(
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
      await playBrowserUtteranceQueue(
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
