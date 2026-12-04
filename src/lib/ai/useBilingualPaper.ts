"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  setSavedTutorLanguage,
  type TutorLanguage,
} from "./indicLanguages";

export interface BilingualTranslatedQuestion {
  questionText: string;
  options: Array<{ label: string; text: string }>;
}

function buildOptionPayload(q: any): Array<{ label: string; text: string }> {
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
 * Provides TCS iON-style 13-Language Bilingual Question + Options rendering across all 262,559 PYQs
 * at 0 bytes extra DB storage, using native DB `text_hi` when available (0ms) and on-demand cached
 * translation + silent next-question prefetching otherwise.
 */
export function useBilingualPaper(params: {
  questions: any[];
  currentIndex: number;
  guestId?: string | null;
}) {
  const { questions, currentIndex, guestId } = params;
  const [paperLang, setPaperLangState] = useState<TutorLanguage>("English");
  const [translating, setTranslating] = useState(false);
  const [cache, setCache] = useState<
    Record<string, BilingualTranslatedQuestion>
  >({});
  const inflightRef = useRef<Set<string>>(new Set());

  const setPaperLang = useCallback((next: TutorLanguage) => {
    setPaperLangState(next);
    if (next !== "English") {
      setSavedTutorLanguage(next);
    }
  }, []);

  const fetchTranslationForQuestion = useCallback(
    async (q: any, lang: TutorLanguage, isPrefetch: boolean) => {
      if (!q?.id || !q?.text || lang === "English") return;

      // Instant 0ms DB path if Hindi already exists on row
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
        setCache((prev) => ({
          ...prev,
          [`${q.id}:Hindi`]: { questionText: q.text_hi, options: built },
        }));
        return;
      }

      const key = `${q.id}:${lang}`;
      if (inflightRef.current.has(key)) return;
      inflightRef.current.add(key);

      if (!isPrefetch) setTranslating(true);
      try {
        const resolvedGuest =
          guestId ||
          (typeof window !== "undefined"
            ? localStorage.getItem("pp_guest_uid")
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
          setCache((prev) => ({ ...prev, [key]: json.data }));
        }
      } catch {
        // Keep original English cleanly on network blip
      } finally {
        inflightRef.current.delete(key);
        if (!isPrefetch) setTranslating(false);
      }
    },
    [guestId]
  );

  useEffect(() => {
    if (paperLang === "English" || !questions?.length) return;
    const activeQ = questions[currentIndex];
    if (!activeQ) return;

    const currKey = `${activeQ.id}:${paperLang}`;
    if (!cache[currKey]) {
      fetchTranslationForQuestion(activeQ, paperLang, false);
    }

    // Background prefetch for the next question (currentIndex + 1) so Next feels 0ms!
    const nextQ = questions[currentIndex + 1];
    if (nextQ) {
      const nextKey = `${nextQ.id}:${paperLang}`;
      if (!cache[nextKey]) {
        const t = setTimeout(() => {
          fetchTranslationForQuestion(nextQ, paperLang, true);
        }, 450);
        return () => clearTimeout(t);
      }
    }
  }, [paperLang, currentIndex, questions, cache, fetchTranslationForQuestion]);

  const activeQ = questions?.[currentIndex];
  const activeTranslation =
    paperLang !== "English" && activeQ?.id
      ? cache[`${activeQ.id}:${paperLang}`] || null
      : null;

  return {
    paperLang,
    setPaperLang,
    translating,
    activeTranslation,
  };
}
