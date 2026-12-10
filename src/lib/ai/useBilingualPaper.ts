"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getSavedTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "./indicLanguages";

export interface BilingualTranslatedQuestion {
  questionText: string;
  options: Array<{ label: string; text: string }>;
}

const LOCAL_CACHE_KEY = "pp_bilingual_q_cache_v3";
const STALE_CACHE_KEYS = ["pp_bilingual_q_cache_v1", "pp_bilingual_q_cache_v2"];
const MAX_LOCAL_CACHE_ITEMS = 180;

// Module-level memory mirror + in-flight deduplication across Practice, CBT & Revision
let memoryCacheMirror: Record<string, BilingualTranslatedQuestion> | null = null;
const inflightPromises = new Map<
  string,
  Promise<BilingualTranslatedQuestion | null>
>();

function loadLocalCache(): Record<string, BilingualTranslatedQuestion> {
  if (memoryCacheMirror) return memoryCacheMirror;
  if (typeof window === "undefined") return {};
  try {
    for (const staleKey of STALE_CACHE_KEYS) {
      window.localStorage.removeItem(staleKey);
    }
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) {
      memoryCacheMirror = {};
      return memoryCacheMirror;
    }
    const parsed = JSON.parse(raw);
    memoryCacheMirror =
      parsed && typeof parsed === "object" ? parsed : {};
    return memoryCacheMirror!;
  } catch {
    memoryCacheMirror = {};
    return memoryCacheMirror;
  }
}

function writeLocalCacheEntry(
  key: string,
  val: BilingualTranslatedQuestion
): void {
  const store = loadLocalCache();
  // Refresh LRU insertion order
  if (key in store) {
    delete store[key];
  }
  store[key] = val;
  const keys = Object.keys(store);
  if (keys.length > MAX_LOCAL_CACHE_ITEMS) {
    const overflow = keys.length - MAX_LOCAL_CACHE_ITEMS;
    for (let i = 0; i < overflow; i++) {
      delete store[keys[i]];
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota blips cleanly
    }
  }
}

export function buildOptionPayload(
  q: any
): Array<{ label: string; text: string }> {
  if (!q) return [];
  const raw = [q.optA, q.optB, q.optC, q.optD, q.optE];
  const labels = ["A", "B", "C", "D", "E"];
  const out: Array<{ label: string; text: string }> = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i]) {
      out.push({ label: labels[i], text: String(raw[i]) });
    }
  }
  return out;
}

/**
 * Synchronous 0ms lookup from native DB `text_hi` (for Hindi) or persistent browser cache.
 */
export function getCachedBilingualQuestion(
  q: any,
  lang: TutorLanguage
): BilingualTranslatedQuestion | null {
  if (!q?.id || !q?.text || lang === "English") return null;

  if (lang === "Hindi" && q.text_hi) {
    const hiOpts = [q.optA_hi, q.optB_hi, q.optC_hi, q.optD_hi, q.optE_hi];
    const fallbackOpts = [q.optA, q.optB, q.optC, q.optD, q.optE];
    const labels = ["A", "B", "C", "D", "E"];
    const built: Array<{ label: string; text: string }> = [];
    for (let i = 0; i < fallbackOpts.length; i++) {
      if (fallbackOpts[i]) {
        built.push({
          label: labels[i],
          text: String(hiOpts[i] || fallbackOpts[i]),
        });
      }
    }
    return { questionText: String(q.text_hi), options: built };
  }

  const store = loadLocalCache();
  return store[`${q.id}:${lang}`] || null;
}

/**
 * Shared on-demand question translator with 0ms local cache check + in-flight deduplication.
 * Used by Practice, Timed CBT Mock, and Revision Hub (Flashcards & Cards).
 */
export async function translateQuestionOnDemand(
  q: any,
  lang: TutorLanguage,
  guestId?: string | null
): Promise<BilingualTranslatedQuestion | null> {
  if (!q?.id || !q?.text || lang === "English") return null;

  const immediate = getCachedBilingualQuestion(q, lang);
  if (immediate) return immediate;

  const key = `${q.id}:${lang}`;
  const existing = inflightPromises.get(key);
  if (existing) return existing;

  const task = (async (): Promise<BilingualTranslatedQuestion | null> => {
    try {
      const resolvedGuest =
        guestId ||
        (typeof window !== "undefined"
          ? window.localStorage.getItem("pp_guest_uid")
          : null);

      const res = await fetch("/api/ai/vernacular", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(resolvedGuest ? { "x-guest-uid": resolvedGuest } : {}),
        },
        body: JSON.stringify({
          kind: "PYQ_QUESTION",
          language: lang,
          questionText: q.text,
          options: buildOptionPayload(q),
          guestId: resolvedGuest,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data?.questionText) {
        const result: BilingualTranslatedQuestion = {
          questionText: json.data.questionText,
          options: Array.isArray(json.data.options)
            ? json.data.options
            : buildOptionPayload(q),
        };
        writeLocalCacheEntry(key, result);
        return result;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightPromises.delete(key);
    }
  })();

  inflightPromises.set(key, task);
  return task;
}

/**
 * Provides TCS iON-style 13-Language Bilingual Question + Options rendering across all 262,559 PYQs
 * at 0 bytes extra DB storage:
 *  - Auto-restores student's chosen language across sessions
 *  - Instant 0ms DB path when `text_hi` exists
 *  - Persistent 180-item browser localStorage cache (₹0 repeat views)
 *  - Silent next-question prefetching (`currentIndex + 1`)
 */
export function useBilingualPaper(params: {
  questions: any[];
  currentIndex: number;
  guestId?: string | null;
}) {
  const { questions, currentIndex, guestId } = params;
  // SSR-safe initial "English", hydrated on mount from student's saved preference
  const [paperLang, setPaperLangState] = useState<TutorLanguage>("English");
  const [translating, setTranslating] = useState(false);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [cache, setCache] = useState<
    Record<string, BilingualTranslatedQuestion>
  >({});

  // Hydrate saved student language + local translation cache on mount
  useEffect(() => {
    const saved = getSavedTutorLanguage();
    if (saved && saved !== "English") {
      setPaperLangState(saved);
    }
    const persisted = loadLocalCache();
    if (Object.keys(persisted).length > 0) {
      setCache((prev) => ({ ...persisted, ...prev }));
    }
  }, []);

  const setPaperLang = useCallback((next: TutorLanguage) => {
    setPaperLangState(next);
    setSavedTutorLanguage(next);
  }, []);

  const ensureQuestionLoaded = useCallback(
    async (q: any, lang: TutorLanguage, isPrefetch: boolean) => {
      if (!q?.id || !q?.text || lang === "English") return;
      const key = `${q.id}:${lang}`;

      const syncHit = getCachedBilingualQuestion(q, lang);
      if (syncHit) {
        setCache((prev) => (prev[key] ? prev : { ...prev, [key]: syncHit }));
        return;
      }

      if (!isPrefetch) {
        setTranslating(true);
        setFailedKey((curr) => (curr === key ? null : curr));
      }
      try {
        const fetched = await translateQuestionOnDemand(q, lang, guestId);
        if (fetched) {
          setCache((prev) => ({ ...prev, [key]: fetched }));
          if (!isPrefetch) {
            setFailedKey((curr) => (curr === key ? null : curr));
          }
        } else if (!isPrefetch) {
          setFailedKey(key);
        }
      } finally {
        if (!isPrefetch) setTranslating(false);
      }
    },
    [guestId]
  );

  useEffect(() => {
    if (paperLang === "English" || !questions?.length) return;
    const activeQ = questions[currentIndex];
    if (!activeQ) return;

    void ensureQuestionLoaded(activeQ, paperLang, false);

    // Prefetch next 2 questions (`currentIndex + 1` and `currentIndex + 2`) silently after 180ms for 0ms Next-button transitions
    const nextQ1 = questions[currentIndex + 1];
    const nextQ2 = questions[currentIndex + 2];
    if (nextQ1 || nextQ2) {
      const timer = setTimeout(() => {
        if (nextQ1) void ensureQuestionLoaded(nextQ1, paperLang, true);
        if (nextQ2) void ensureQuestionLoaded(nextQ2, paperLang, true);
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [paperLang, currentIndex, questions, ensureQuestionLoaded]);

  const activeQ = questions?.[currentIndex];
  const activeKey = activeQ?.id ? `${activeQ.id}:${paperLang}` : "";
  const activeTranslation: BilingualTranslatedQuestion | null =
    paperLang === "English"
      ? null
      : cache[activeKey] ||
        (activeQ ? getCachedBilingualQuestion(activeQ, paperLang) : null);

  const retryActiveQuestion = useCallback(() => {
    if (!activeQ || paperLang === "English") return;
    void ensureQuestionLoaded(activeQ, paperLang, false);
  }, [activeQ, paperLang, ensureQuestionLoaded]);

  const getTranslatedOptionText = useCallback(
    (label: string, fallbackText: string): string => {
      if (!activeTranslation?.options?.length) return fallbackText;
      const found = activeTranslation.options.find(
        (o) =>
          (o.label || "").replace(/[^A-Ea-e]/g, "").toUpperCase() ===
          label.toUpperCase()
      );
      if (!found?.text) return fallbackText;
      return `${found.text}`;
    },
    [activeTranslation]
  );

  return {
    paperLang,
    setPaperLang,
    translating,
    translationFailed:
      paperLang !== "English" && !translating && !activeTranslation && failedKey === activeKey,
    retryActiveQuestion,
    activeTranslation,
    getTranslatedOptionText,
  };
}
