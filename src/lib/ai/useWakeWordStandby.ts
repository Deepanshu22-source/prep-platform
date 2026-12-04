"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getLanguageConfig, type TutorLanguage } from "./indicLanguages";

interface UseWakeWordStandbyOptions {
  enabled: boolean;
  suspended: boolean;
  language: TutorLanguage;
  onWakeOpenMic: () => void;
  onWakeWithDirectQuery: (queryText: string) => void;
  onUnsupported?: () => void;
}

const ROMAN_WAKE_REGEX =
  /\b(?:hello|hey|hi|ok|okay|suno|suniye|namaste|namaskar|namaskaram|pranam|pranaam|vanakkam|nomoshkar|sat\s+sri\s+akal|excuse\s+me)\s+(?:teacher|tutor|sir|mam|ma'am|maam|guruji|guru\s*ji|mentor|bhaiya|didi|coach|master)\b/i;

const NATIVE_WAKE_REGEX =
  /(?:हेलो|हैलो|हाय|नमस्ते|नमस्कार|प्रणाम|सुनो|सुनिए|वணக்கம்|நமஸ்தே|নমস্কার|হ্যালো|నమస్కారం|హలో|નમસ્તે|હેલો|ನಮಸ್ಕಾರ|ಹಲೋ|നമസ്കാരം|ഹലോ|ନମସ୍କାର|ਸਤ\s*ਸ੍ਰੀ\s*ਅਕਾਲ)\s*(?:टीचर|ट्यूटर|सर|मैम|गुरुजी|गुरूजी|गुरु\s*जी|मास्टर|भैया|दीदी|मेंटर|जी|சார்|டீச்சர்|স্যার|টিচার|సార్|టీచర్|સર|સાંભળો|ಸರ್|ടീച്ചർ|സാർ|ସାର୍|ਸਰ)?/i;

export function matchWakePhrase(rawTranscript: string): {
  matched: boolean;
  remainder: string;
} {
  const clean = (rawTranscript || "").trim();
  if (!clean) return { matched: false, remainder: "" };

  const romanMatch = ROMAN_WAKE_REGEX.exec(clean);
  if (romanMatch) {
    const after = clean
      .slice(romanMatch.index + romanMatch[0].length)
      .replace(/^[\s,.:;!?-]+/, "")
      .trim();
    return { matched: true, remainder: after };
  }

  const nativeMatch = NATIVE_WAKE_REGEX.exec(clean);
  if (nativeMatch && nativeMatch[0].trim().length >= 5) {
    const after = clean
      .slice(nativeMatch.index + nativeMatch[0].length)
      .replace(/^[\s,.:;!?।-]+/, "")
      .trim();
    return { matched: true, remainder: after };
  }

  return { matched: false, remainder: "" };
}

function playWakeChime() {
  try {
    const AudioCtx =
      typeof window !== "undefined"
        ? window.AudioContext || (window as any).webkitAudioContext
        : null;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    setTimeout(() => {
      try {
        ctx.close();
      } catch {}
    }, 260);
  } catch {}
}

/**
 * ₹0 On-Device Browser Wake-Word Standby Listener.
 * Listens locally via SpeechRecognition ONLY when explicitly toggled ON by the student
 * and automatically suspends while recording, thinking, speaking, or when the tab is hidden.
 */
export function useWakeWordStandby(opts: UseWakeWordStandbyOptions) {
  const [supported, setSupported] = useState(true);
  const [standbyListening, setStandbyListening] = useState(false);

  const enabledRef = useRef(opts.enabled);
  const suspendedRef = useRef(opts.suspended);
  const langRef = useRef(opts.language);
  const onOpenMicRef = useRef(opts.onWakeOpenMic);
  const onDirectQueryRef = useRef(opts.onWakeWithDirectQuery);
  const onUnsupportedRef = useRef(opts.onUnsupported);

  const recRef = useRef<any>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggeredCycleRef = useRef(false);

  useEffect(() => {
    enabledRef.current = opts.enabled;
    suspendedRef.current = opts.suspended;
    langRef.current = opts.language;
    onOpenMicRef.current = opts.onWakeOpenMic;
    onDirectQueryRef.current = opts.onWakeWithDirectQuery;
    onUnsupportedRef.current = opts.onUnsupported;
  }, [
    opts.enabled,
    opts.suspended,
    opts.language,
    opts.onWakeOpenMic,
    opts.onWakeWithDirectQuery,
    opts.onUnsupported,
  ]);

  const stopStandby = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (recRef.current) {
      const r = recRef.current;
      recRef.current = null;
      try {
        r.onend = null;
        r.onresult = null;
        r.onerror = null;
        r.abort();
      } catch {}
    }
    setStandbyListening(false);
  }, []);

  const startStandby = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!enabledRef.current || suspendedRef.current) {
      stopStandby();
      return;
    }
    if (document.visibilityState === "hidden") {
      stopStandby();
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setSupported(false);
      onUnsupportedRef.current?.();
      return;
    }

    if (recRef.current) return;

    try {
      const rec = new SpeechRec();
      recRef.current = rec;
      triggeredCycleRef.current = false;

      // Use Indian English / Hindi-friendly locale so both "Hello Teacher" and "Namaste Guruji" transcribe cleanly
      const cfg = getLanguageConfig(langRef.current);
      rec.lang =
        langRef.current === "English" || langRef.current === "Hinglish"
          ? "en-IN"
          : cfg.webSpeechLang || "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setStandbyListening(true);
      };

      rec.onresult = (ev: any) => {
        if (triggeredCycleRef.current || suspendedRef.current) return;

        let latestChunk = "";
        let isFinalChunk = false;
        for (let i = ev.resultIndex || 0; i < ev.results.length; i++) {
          latestChunk += ev.results[i][0].transcript + " ";
          if (ev.results[i].isFinal) isFinalChunk = true;
        }

        const check = matchWakePhrase(latestChunk);
        if (!check.matched) return;

        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }

        // If finalized immediately, act right away; if still speaking mid-sentence, wait 750ms to capture full question!
        const executeWake = (finalRemainder: string) => {
          if (triggeredCycleRef.current) return;
          triggeredCycleRef.current = true;
          stopStandby();
          playWakeChime();

          if (finalRemainder.length >= 4) {
            onDirectQueryRef.current(finalRemainder);
          } else {
            onOpenMicRef.current();
          }
        };

        if (isFinalChunk) {
          executeWake(check.remainder);
        } else {
          settleTimerRef.current = setTimeout(() => {
            executeWake(check.remainder);
          }, 800);
        }
      };

      rec.onerror = (ev: any) => {
        const errCode = String(ev?.error || "");
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          enabledRef.current = false;
          stopStandby();
          return;
        }
      };

      rec.onend = () => {
        recRef.current = null;
        setStandbyListening(false);
        if (
          enabledRef.current &&
          !suspendedRef.current &&
          !triggeredCycleRef.current &&
          document.visibilityState === "visible"
        ) {
          restartTimerRef.current = setTimeout(() => {
            startStandby();
          }, 320);
        }
      };

      rec.start();
    } catch {
      recRef.current = null;
      setStandbyListening(false);
    }
  }, [stopStandby]);

  useEffect(() => {
    if (opts.enabled && !opts.suspended) {
      const t = setTimeout(() => startStandby(), 180);
      return () => clearTimeout(t);
    } else {
      stopStandby();
    }
  }, [opts.enabled, opts.suspended, opts.language, startStandby, stopStandby]);

  useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState === "hidden") {
        stopStandby();
      } else if (enabledRef.current && !suspendedRef.current) {
        startStandby();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
      stopStandby();
    };
  }, [startStandby, stopStandby]);

  return {
    supported,
    standbyListening,
  };
}
