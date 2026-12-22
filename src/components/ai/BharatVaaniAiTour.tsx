"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  Mic,
  Camera,
  Target,
  ShieldCheck,
  Globe,
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Minimize2,
  Maximize2,
  CheckCircle2,
} from "lucide-react";
import { AppleBadge, AppleButton } from "@/components/ui";
import { useUser } from "@/context/UserContext";

export type AiTourDemoActionType =
  | "DASHBOARD_OPEN_VIVA"
  | "DASHBOARD_PLAY_BRIEF"
  | "TUTOR_OPEN_LIVE_VOICE"
  | "TUTOR_RUN_AWADHI_DEMO"
  | "TUTOR_RUN_SAMPLE_ROUGH_SHEET"
  | "TUTOR_RUN_MIXED_QUIZ"
  | "GUIDE_RUN_UP_DEMO"
  | "EXAM_RUN_HINDI_HINT_DEMO"
  | "EXAM_OPEN_VOICE_DOUBT";

export interface PendingAiTourAction {
  action: AiTourDemoActionType;
  ts: number;
}

const TOUR_STATE_STORAGE_KEY = "pp_bharat_vaani_tour_state_v1";
export const PENDING_TOUR_ACTION_KEY = "pp_pending_ai_tour_action_v1";
export const TOUR_BANNER_DISMISSED_KEY = "pp_bharat_vaani_tour_banner_dismissed_v1";

export interface PrewarmedDrillPayload {
  key: string;
  ts: number;
  questions: any[];
  examName: string;
}

declare global {
  interface Window {
    __ppPrewarmedCustomDrill?: PrewarmedDrillPayload;
  }
}

export function buildQuickDrillKey(
  exam: string,
  count: number,
  submode = "drill",
  chapters = "",
  years = "",
  difficulty = "ALL"
) {
  return `${exam.trim().toLowerCase()}::${count}::${submode}::${chapters}::${years}::${difficulty}`;
}

interface TourStepSpec {
  index: number;
  id: string;
  routePath: "/dashboard" | "/tutor" | "/exam-guide" | "/exam";
  buildHref: (targetExam: string) => string;
  targetSelector: string;
  fallbackSelector?: string;
  pointerLabel: string;
  badge: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  primaryAction: {
    label: string;
    action: AiTourDemoActionType;
  };
  secondaryAction?: {
    label: string;
    action: AiTourDemoActionType;
  };
}

const TOUR_STEPS: TourStepSpec[] = [
  {
    index: 0,
    id: "copilot-hub",
    routePath: "/dashboard",
    buildHref: () => "/dashboard",
    targetSelector: '[data-ai-tour="dashboard-ai-copilot"]',
    pointerLabel: "AI Copilot, Spoken Brief & Viva",
    badge: "15 Bharat Languages",
    title: "AI Copilot & 5-Q Spoken Oral Viva",
    description:
      "Daily AI mentor inside your practice hub — play a spoken vernacular study brief, take a 5-question hands-free Oral Viva, or auto-rebalance pending tasks.",
    icon: Sparkles,
    primaryAction: {
      label: "🎙️ Try 5-Q Oral Viva Live",
      action: "DASHBOARD_OPEN_VIVA",
    },
    secondaryAction: {
      label: "🔊 Hindi Brief",
      action: "DASHBOARD_PLAY_BRIEF",
    },
  },
  {
    index: 1,
    id: "live-voice",
    routePath: "/tutor",
    buildHref: () => "/tutor",
    targetSelector: '[data-ai-tour="tutor-live-voice-btn"]',
    fallbackSelector: '[data-ai-tour="tutor-lang-bar"]',
    pointerLabel: "1-on-1 Live Voice Call Orb",
    badge: "Gemini Live + Sarvam",
    title: "1-on-1 Real-Time Vernacular Voice Call",
    description:
      "Talk back-and-forth naturally (interrupt mid-sentence like a real teacher) in Hindi, Awadhi, Bhojpuri, Urdu & 11 more Indian languages.",
    icon: Mic,
    primaryAction: {
      label: "🎙️ Start 1-on-1 Live Voice (Hindi)",
      action: "TUTOR_OPEN_LIVE_VOICE",
    },
    secondaryAction: {
      label: "🇮🇳 Awadhi PYQ",
      action: "TUTOR_RUN_AWADHI_DEMO",
    },
  },
  {
    index: 2,
    id: "rough-sheet",
    routePath: "/tutor",
    buildHref: () => "/tutor",
    targetSelector: '[data-ai-tour="tutor-rough-sheet-btn"]',
    pointerLabel: "Upload Handwritten Rough-Sheet",
    badge: "Multimodal Vision",
    title: "Handwritten Rough-Sheet Mistake Check",
    description:
      "Reads handwritten math steps, pinpoints the exact first broken calculation line, and connects matching PYQs — test right now with our built-in sample photo.",
    icon: Camera,
    primaryAction: {
      label: "📸 Run Sample Handwritten Photo Live",
      action: "TUTOR_RUN_SAMPLE_ROUGH_SHEET",
    },
  },
  {
    index: 3,
    id: "mixed-quiz",
    routePath: "/tutor",
    buildHref: () => "/tutor?mode=PRACTICE",
    targetSelector: '[data-ai-tour="tutor-quiz-mode-btn"]',
    pointerLabel: "1–10 Q Custom Quiz Mode",
    badge: "Easy → Hard Mastery",
    title: "1–10 Question Single or Mixed-Chapter Quiz",
    description:
      "Ask by text or voice for up to a 10-question single or mixed-chapter PYQ quiz automatically matched to exam goal and mastery level.",
    icon: Target,
    primaryAction: {
      label: "🔀 Generate 5-Q Mixed Quiz Live",
      action: "TUTOR_RUN_MIXED_QUIZ",
    },
  },
  {
    index: 4,
    id: "exam-guide",
    routePath: "/exam-guide",
    buildHref: () => "/exam-guide",
    targetSelector: '[data-ai-tour="exam-guide-composer"]',
    pointerLabel: "Live Exam Dates, Seats & Checklists",
    badge: "Google Search Grounded",
    title: "Live Exam Dates, Current Seats & UP Guide",
    description:
      "Live Google-Search-grounded exam/form/admit-card dates, current total vacancies/seats, UP Police/UPPSC document checklists, and state-quota backup exams.",
    icon: ShieldCheck,
    primaryAction: {
      label: "🏛️ Check UP Police Seats & Checklist",
      action: "GUIDE_RUN_UP_DEMO",
    },
  },
  {
    index: 5,
    id: "practice-ai",
    routePath: "/exam",
    buildHref: (targetExam: string) =>
      `/exam?mode=custom&submode=drill&exam=${encodeURIComponent(
        targetExam || "SSC CGL (Tier 1)"
      )}&count=5`,
    targetSelector: '[data-ai-tour="exam-practice-ai-bar"]',
    fallbackSelector: '[data-ai-tour="exam-lang-switcher"]',
    pointerLabel: "15-Lang, AI Hint & 2-Way Voice Doubt",
    badge: "Inside PYQ Practice",
    title: "15-Language PYQ Practice, Hint & Voice Doubt",
    description:
      "Inside every practice question: translate live into 15 Indian languages, unlock a non-spoiler AI Hint, or talk 2-way with AI Voice on that exact PYQ.",
    icon: Globe,
    primaryAction: {
      label: "🌐 Switch PYQ to Hindi & Show AI Hint",
      action: "EXAM_RUN_HINDI_HINT_DEMO",
    },
    secondaryAction: {
      label: "🎙️ Voice Doubt",
      action: "EXAM_OPEN_VOICE_DOUBT",
    },
  },
];

export function startBharatVaaniAiTour(stepIndex?: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("pp:ai-tour-open", {
      detail: { stepIndex },
    })
  );
}

export function clearPendingAiTourAction() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PENDING_TOUR_ACTION_KEY);
  } catch {}
}

export function consumePendingAiTourAction(
  allowedActions: AiTourDemoActionType[]
): AiTourDemoActionType | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_TOUR_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingAiTourAction;
    if (!parsed?.action || Date.now() - Number(parsed.ts || 0) > 20_000) {
      sessionStorage.removeItem(PENDING_TOUR_ACTION_KEY);
      return null;
    }
    if (!allowedActions.includes(parsed.action)) {
      return null;
    }
    sessionStorage.removeItem(PENDING_TOUR_ACTION_KEY);
    return parsed.action;
  } catch {
    return null;
  }
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  viewportW: number;
  viewportH: number;
}

export default function BharatVaaniAiTour() {
  const router = useRouter();
  const pathname = usePathname() || "/dashboard";
  const searchParams = useSearchParams();
  const { targetExam } = useUser();

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [ranDemoForStep, setRanDemoForStep] = useState<Record<number, boolean>>(
    {}
  );
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(
    null
  );
  const scrolledForStepRef = useRef<string>("");

  const activeStep = useMemo(
    () => TOUR_STEPS[Math.min(TOUR_STEPS.length - 1, Math.max(0, stepIndex))],
    [stepIndex]
  );

  const persistTourState = useCallback(
    (nextOpen: boolean, nextStep: number, nextMin: boolean) => {
      try {
        if (!nextOpen) {
          sessionStorage.removeItem(TOUR_STATE_STORAGE_KEY);
        } else {
          sessionStorage.setItem(
            TOUR_STATE_STORAGE_KEY,
            JSON.stringify({
              active: true,
              step: nextStep,
              minimized: nextMin,
            })
          );
        }
      } catch {}
    },
    []
  );

  const inferStartingStepForPath = useCallback((path: string): number => {
    if (path.startsWith("/tutor")) return 1;
    if (path.startsWith("/exam-guide")) return 4;
    if (path === "/exam" || path.startsWith("/exam/")) return 5;
    return 0;
  }, []);

  // Hydrate persisted tour session or ?tour=1 query trigger
  useEffect(() => {
    setMounted(true);
    try {
      const saved = sessionStorage.getItem(TOUR_STATE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.active) {
          const restoredStep =
            typeof parsed.step === "number"
              ? Math.min(TOUR_STEPS.length - 1, Math.max(0, parsed.step))
              : 0;
          setStepIndex(restoredStep);
          setMinimized(Boolean(parsed.minimized));
          setIsOpen(true);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    const tourParam = searchParams?.get("tour");
    if (!tourParam) return;
    const requestedStep =
      tourParam === "1" || tourParam === "true"
        ? inferStartingStepForPath(pathname)
        : Math.min(
            TOUR_STEPS.length - 1,
            Math.max(0, (parseInt(tourParam, 10) || 1) - 1)
          );
    setStepIndex(requestedStep);
    setMinimized(false);
    setIsOpen(true);
    persistTourState(true, requestedStep, false);
  }, [searchParams, pathname, inferStartingStepForPath, persistTourState]);

  // Listen for imperative startBharatVaaniAiTour() calls from header/banner
  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ stepIndex?: number }>).detail;
      const startAt =
        typeof detail?.stepIndex === "number"
          ? Math.min(TOUR_STEPS.length - 1, Math.max(0, detail.stepIndex))
          : inferStartingStepForPath(window.location.pathname || pathname);
      const targetSpec = TOUR_STEPS[startAt];
      setStepIndex(startAt);
      setMinimized(false);
      setIsOpen(true);
      persistTourState(true, startAt, false);

      const currentPath = window.location.pathname || pathname;
      if (!currentPath.startsWith(targetSpec.routePath)) {
        router.push(targetSpec.buildHref(targetExam || "SSC CGL (Tier 1)"));
      }
    };

    window.addEventListener("pp:ai-tour-open", handleOpen);
    return () => window.removeEventListener("pp:ai-tour-open", handleOpen);
  }, [inferStartingStepForPath, pathname, persistTourState, router, targetExam]);

  const handleCloseTour = useCallback(() => {
    setIsOpen(false);
    setSpotlightRect(null);
    persistTourState(false, 0, false);
  }, [persistTourState]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      const clamped = Math.min(TOUR_STEPS.length - 1, Math.max(0, nextIdx));
      const spec = TOUR_STEPS[clamped];
      setStepIndex(clamped);
      setMinimized(false);
      persistTourState(true, clamped, false);

      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : pathname;
      const onMatchingRoute =
        spec.routePath === "/exam"
          ? currentPath === "/exam" || currentPath.startsWith("/exam/")
          : currentPath.startsWith(spec.routePath);

      if (!onMatchingRoute) {
        router.push(spec.buildHref(targetExam || "SSC CGL (Tier 1)"));
      }
    },
    [pathname, persistTourState, router, targetExam]
  );

  const triggerLiveAction = useCallback(
    (action: AiTourDemoActionType) => {
      setRanDemoForStep((prev) => ({ ...prev, [activeStep.index]: true }));

      // Auto-minimize on narrow phone viewports so the live AI output has full screen room
      if (typeof window !== "undefined" && window.innerWidth < 768) {
        setMinimized(true);
        persistTourState(true, activeStep.index, true);
      }

      // ALWAYS persist the pending action first so if the target workspace is still hydrating
      // (e.g. /exam loading Q1 before <ApplePracticeWorkspace /> mounts), it executes the instant Q1 mounts!
      // If the target component IS already mounted, its event handler clears PENDING_TOUR_ACTION_KEY immediately.
      try {
        sessionStorage.setItem(
          PENDING_TOUR_ACTION_KEY,
          JSON.stringify({ action, ts: Date.now() } satisfies PendingAiTourAction)
        );
      } catch {}

      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : pathname;
      const onMatchingRoute =
        activeStep.routePath === "/exam"
          ? currentPath === "/exam" || currentPath.startsWith("/exam/")
          : currentPath.startsWith(activeStep.routePath);

      if (onMatchingRoute) {
        window.dispatchEvent(
          new CustomEvent("pp:ai-tour-action", { detail: { action } })
        );
      } else {
        router.push(activeStep.buildHref(targetExam || "SSC CGL (Tier 1)"));
      }
    },
    [activeStep, pathname, persistTourState, router, targetExam]
  );

  // Prewarm Step 6 5-Q PYQ Drill into browser RAM as soon as the tour opens so Step 6 renders in 0ms with zero loading skeleton!
  useEffect(() => {
    if (!isOpen || !mounted || typeof window === "undefined") return;
    const activeExam = targetExam || "SSC CGL (Tier 1)";
    const key = buildQuickDrillKey(activeExam, 5, "drill");
    const existing = window.__ppPrewarmedCustomDrill;
    if (
      existing &&
      existing.key === key &&
      existing.questions.length > 0 &&
      Date.now() - existing.ts < 10 * 60_000
    ) {
      return;
    }

    const controller = new AbortController();
    fetch(
      `/api/exam/quick-drill?exam=${encodeURIComponent(
        activeExam
      )}&count=5&submode=drill`,
      { signal: controller.signal }
    )
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.questions) && data.questions.length > 0) {
          window.__ppPrewarmedCustomDrill = {
            key,
            ts: Date.now(),
            questions: data.questions,
            examName: data.examName || `${activeExam} • Custom Drill (5 Qs)`,
          };
        }
      })
      .catch(() => {});

    // Also prewarm Step 1 Hindi Oral Viva Deck into RAM so clicking "Try 5-Q Oral Viva Live" starts speaking in 0ms!
    const vivaKey = `${activeExam.toLowerCase()}::Hindi`;
    const existingViva = (window as any).__ppPrewarmedOralViva;
    if (
      !existingViva ||
      existingViva.key !== vivaKey ||
      Date.now() - Number(existingViva.ts || 0) >= 10 * 60_000
    ) {
      const guestUid = localStorage.getItem("pp_guest_uid") || undefined;
      fetch("/api/ai/oral-examiner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestUid ? { "x-guest-uid": guestUid } : {}),
        },
        body: JSON.stringify({
          action: "START_VIVA",
          targetExam: activeExam,
          language: "Hindi",
          questionCount: 5,
          guestId: guestUid,
          prewarm: true,
        }),
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.success && Array.isArray(data.questions) && data.questions.length > 0) {
            (window as any).__ppPrewarmedOralViva = {
              key: vivaKey,
              ts: Date.now(),
              data,
            };
          }
        })
        .catch(() => {});
    }

    return () => controller.abort();
  }, [isOpen, mounted, targetExam]);

  // Measure and track the real DOM button for Option 2 Spotlight Ring
  useEffect(() => {
    if (!isOpen || !mounted) {
      setSpotlightRect(null);
      return;
    }

    const computeRect = () => {
      const currentPath = window.location.pathname;
      const onMatchingRoute =
        activeStep.routePath === "/exam"
          ? currentPath === "/exam" || currentPath.startsWith("/exam/")
          : currentPath.startsWith(activeStep.routePath);

      if (!onMatchingRoute) {
        setSpotlightRect(null);
        return;
      }

      const el =
        (document.querySelector(activeStep.targetSelector) as HTMLElement | null) ||
        (activeStep.fallbackSelector
          ? (document.querySelector(
              activeStep.fallbackSelector
            ) as HTMLElement | null)
          : null);

      if (!el) {
        setSpotlightRect(null);
        return;
      }

      const scrollKey = `${activeStep.id}::${currentPath}`;
      if (scrolledForStepRef.current !== scrollKey) {
        const initialBox = el.getBoundingClientRect();
        if (
          initialBox.height > 0 &&
          (initialBox.top < 56 || initialBox.bottom > window.innerHeight - 56)
        ) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        scrolledForStepRef.current = scrollKey;
      }

      const r = el.getBoundingClientRect();
      if (
        r.width < 8 ||
        r.height < 8 ||
        r.bottom < 8 ||
        r.top > window.innerHeight - 8
      ) {
        setSpotlightRect(null);
        return;
      }

      setSpotlightRect({
        top: Math.max(4, r.top - 5),
        left: Math.max(4, r.left - 5),
        width: Math.min(window.innerWidth - 8, r.width + 10),
        height: r.height + 10,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
      });
    };

    computeRect();
    const intervalId = window.setInterval(computeRect, 320);
    window.addEventListener("resize", computeRect);
    window.addEventListener("scroll", computeRect, true);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("resize", computeRect);
      window.removeEventListener("scroll", computeRect, true);
    };
  }, [isOpen, mounted, activeStep, pathname]);

  if (!mounted || !isOpen) return null;

  const StepIcon = activeStep.icon;
  const isLastStep = activeStep.index === TOUR_STEPS.length - 1;
  const demoCompleted = Boolean(ranDemoForStep[activeStep.index]);

  const pointerAbove = spotlightRect ? spotlightRect.top > 92 : false;
  const pointerLeft = spotlightRect
    ? Math.min(
        Math.max(8, spotlightRect.left),
        Math.max(8, spotlightRect.viewportW - 220)
      )
    : 8;

  return createPortal(
    <>
      {/* ── OPTION 2: NON-BLOCKING LIVE SPOTLIGHT RING AROUND REAL APP CONTROL ── */}
      {spotlightRect && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[75] pointer-events-none overflow-hidden"
        >
          <div
            style={{
              top: `${Math.round(spotlightRect.top)}px`,
              left: `${Math.round(spotlightRect.left)}px`,
              width: `${Math.round(spotlightRect.width)}px`,
              height: `${Math.round(spotlightRect.height)}px`,
            }}
            className="fixed rounded-2xl border-2 border-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.22),0_0_24px_rgba(16,185,129,0.45)] transition-all duration-200"
          >
            <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border border-white dark:border-zinc-950" />
            </span>
          </div>

          <div
            style={{
              top: pointerAbove
                ? `${Math.max(8, Math.round(spotlightRect.top - 30))}px`
                : `${Math.min(
                    spotlightRect.viewportH - 32,
                    Math.round(spotlightRect.top + spotlightRect.height + 6)
                  )}px`,
              left: `${Math.round(pointerLeft)}px`,
            }}
            className="fixed inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500 text-zinc-950 text-[10.5px] font-extrabold shadow-lg transition-all duration-200 max-w-[calc(100vw-16px)]"
          >
            <span>{pointerAbove ? "▼" : "▲"}</span>
            <span className="truncate">{activeStep.pointerLabel}</span>
          </div>
        </div>
      )}

      {/* ── OPTION 1 + 2 UNIFIED GUIDED TOUR CONTROLLER CARD (ZERO COMPOSER OVERLAP) ── */}
      <aside
        role="region"
        aria-label="Bharat Vaani Interactive AI Tour"
        className="fixed z-[80] top-14 sm:top-16 inset-x-2.5 sm:inset-x-auto sm:right-5 sm:w-[372px] font-sans"
      >
        {minimized ? (
          <div className="rounded-2xl bg-[#12131A]/95 text-white border border-emerald-500/40 backdrop-blur-xl shadow-2xl px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMinimized(false);
                persistTourState(true, activeStep.index, false);
              }}
              className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold truncate">
                AI Tour {activeStep.index + 1}/{TOUR_STEPS.length}:{" "}
                {activeStep.title}
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMinimized(false);
                  persistTourState(true, activeStep.index, false);
                }}
                aria-label="Expand AI tour card"
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Open</span>
              </button>

              {!isLastStep && (
                <button
                  type="button"
                  onClick={() => goToStep(activeStep.index + 1)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-0.5"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}

              <button
                type="button"
                onClick={handleCloseTour}
                aria-label="Close AI tour"
                className="w-7 h-7 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white/96 dark:bg-[#12131A]/96 text-zinc-900 dark:text-white border border-emerald-500/35 dark:border-emerald-500/40 backdrop-blur-2xl shadow-[0_18px_48px_rgba(0,0,0,0.28)] p-3.5 space-y-3">
            {/* Header + Clickable 1..6 Step Stepper + Minimize/Close */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-extrabold tracking-tight truncate">
                  Bharat Vaani AI Tour
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  {activeStep.index + 1}/{TOUR_STEPS.length}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMinimized(true);
                    persistTourState(true, activeStep.index, true);
                  }}
                  aria-label="Minimize AI tour"
                  title="Minimize card while testing"
                  className="w-7 h-7 rounded-lg hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-400 flex items-center justify-center cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleCloseTour}
                  aria-label="Exit AI tour"
                  title="Exit AI tour"
                  className="w-7 h-7 rounded-lg hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-400 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 6-Step Interactive Progress Dots (Tap any step to jump straight there) */}
            <div className="grid grid-cols-6 gap-1">
              {TOUR_STEPS.map((s) => {
                const isCurr = s.index === activeStep.index;
                const isDone = Boolean(ranDemoForStep[s.index]);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(s.index)}
                    title={`Step ${s.index + 1}: ${s.title}`}
                    className={`h-6 rounded-lg text-[10.5px] font-mono font-bold transition-all cursor-pointer flex items-center justify-center gap-0.5 border ${
                      isCurr
                        ? "bg-emerald-500 text-zinc-950 border-emerald-500 shadow-2xs"
                        : isDone
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                        : "bg-zinc-100 dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-400 border-transparent hover:border-emerald-500/30"
                    }`}
                  >
                    <span>{s.index + 1}</span>
                    {isDone && !isCurr && (
                      <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Feature Title + Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <StepIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="text-[13px] sm:text-sm font-extrabold leading-snug">
                    {activeStep.title}
                  </h3>
                </div>
                <AppleBadge variant="emerald" size="sm">
                  {activeStep.badge}
                </AppleBadge>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {activeStep.description}
              </p>
            </div>

            {/* Option 1: 1-Click Live Sample Action Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <AppleButton
                type="button"
                variant="emerald"
                size="sm"
                icon={<Play className="w-3 h-3 fill-current" />}
                onClick={() => triggerLiveAction(activeStep.primaryAction.action)}
                className="flex-1 min-h-[36px] text-[11.5px] font-extrabold"
              >
                {activeStep.primaryAction.label}
              </AppleButton>

              {activeStep.secondaryAction && (
                <AppleButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    triggerLiveAction(activeStep.secondaryAction!.action)
                  }
                  className="min-h-[36px] text-[11px]"
                >
                  {activeStep.secondaryAction.label}
                </AppleButton>
              )}
            </div>

            {/* Footer Navigation: Back / Spotlight Status / Next */}
            <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <AppleButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={activeStep.index === 0}
                icon={<ChevronLeft className="w-3.5 h-3.5" />}
                onClick={() => goToStep(activeStep.index - 1)}
              >
                Back
              </AppleButton>

              <span className="text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                {demoCompleted
                  ? "✓ Live demo triggered"
                  : spotlightRect
                  ? "🟢 Button highlighted"
                  : "Tap ▶ to test live"}
              </span>

              {isLastStep ? (
                <AppleButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleCloseTour}
                >
                  Finish Tour ✓
                </AppleButton>
              ) : (
                <AppleButton
                  type="button"
                  variant="primary"
                  size="sm"
                  iconRight={<ChevronRight className="w-3.5 h-3.5" />}
                  onClick={() => goToStep(activeStep.index + 1)}
                >
                  Next
                </AppleButton>
              )}
            </div>
          </div>
        )}
      </aside>
    </>,
    document.body
  );
}
