"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Target,
  Plus,
  History,
  ThumbsUp,
  ThumbsDown,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Loader2,
  X,
  ArrowRight,
  CalendarCheck,
  BarChart2,
  Pin,
  Mic,
  Volume2,
  Square,
  Check,
  Globe,
  ChevronDown,
  Activity,
  BellRing,
  AudioLines,
  Zap,
  Camera,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import {
  getExamTopicMasterySummary,
  recordObservedTopicAttempt,
  recordSpacedReviewOutcome,
} from "@/lib/learningEngine";
import AiMarkdown from "@/components/ai/AiMarkdown";
import MathText from "@/components/MathText";
import { AgentTraceBadge, AgentWidgetsList } from "@/components/ai/AgentWidgets";
import LiveVoiceOrbOverlay from "@/components/ai/LiveVoiceOrbOverlay";
import OralExaminerOverlay from "@/components/ai/OralExaminerOverlay";
import {
  clearPendingAiTourAction,
  consumePendingAiTourAction,
  type AiTourDemoActionType,
} from "@/components/ai/BharatVaaniAiTour";
import { useVoiceDictation } from "@/lib/ai/useVoiceDictation";
import {
  DIALECT_TUTOR_LANGUAGES,
  PRIMARY_TUTOR_LANGUAGES,
  detectTargetLanguageFromUtterance,
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  getSavedVoiceEngine,
  setSavedVoiceEngine,
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
  type VoiceEngineMode,
} from "@/lib/ai/speechClient";
import { useWakeWordStandby } from "@/lib/ai/useWakeWordStandby";
import {
  getCachedBilingualQuestion,
  translateQuestionOnDemand,
  type BilingualTranslatedQuestion,
} from "@/lib/ai/useBilingualPaper";
import type { AgentTraceStep, AgentWidgetPayload } from "@/lib/ai/tutorAgent";

type TutorMode = "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
type VoiceComposerState = "idle" | "recording" | "transcribing";

interface PyqCitation {
  id: string;
  exam: string;
  year: number;
  shift: string | null;
  subject: string;
  chapterId: string;
  chapter: string;
  difficulty?: string;
  text: string;
  correctAnswer: string;
}

interface PinnedQuestionContext {
  id: string;
  text: string;
  year: number;
  shift: string | null;
  chapterId: string;
  chapter: string;
  subject: string;
  exam: string;
  correctAnswer: string;
  options: { label: string; text: string }[];
}

interface HandoffCta {
  title: string;
  subtitle: string;
  href: string;
  kind: "STUDY_PLAN" | "ANALYTICS";
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  imagePreviewUrl?: string;
  sources?: PyqCitation[];
  agentTrace?: AgentTraceStep[];
  widgets?: AgentWidgetPayload[];
  handoffCta?: HandoffCta;
  contextSufficient?: boolean;
  feedback?: string | null;
}

interface ConversationSummary {
  id: string;
  title: string;
  targetExam: string;
  mode: string;
  language: string;
  updatedAt: string;
}

const MODE_OPTIONS: Array<{
  id: "TEACH" | "PRACTICE";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "TEACH", label: "Learn / Doubt", icon: BookOpen },
  { id: "PRACTICE", label: "Quiz Me", icon: Target },
];

const ISSUE_REASONS = [
  { id: "INCORRECT", label: "Wrong Answer" },
  { id: "POOR", label: "Unclear Steps" },
  { id: "IRRELEVANT", label: "Irrelevant PYQ" },
  { id: "WRONG_LANGUAGE", label: "Wrong Language" },
];

// VAD tuning constants (matches conversational voice UX: ignores brief breath pauses, auto-sends after ~1.35s silence)
const VAD_SPEECH_RMS_THRESHOLD = 0.02;
const VAD_SILENCE_RMS_THRESHOLD = 0.013;
const VAD_SILENCE_AUTOSEND_MS = 1350;
// Guardrail: auto-sleep after 5.0s of silence so open tabs never waste API credits
const VAD_NO_SPEECH_TIMEOUT_MS = 5000;

async function compressRoughSheetFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose a JPEG, PNG, or WebP image.");
  }
  if (file.size > 14 * 1024 * 1024) {
    throw new Error("Image is larger than 14 MB. Please take a closer photo.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unsupported image encoding."));
    el.src = rawDataUrl;
  });

  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawDataUrl;

  // White backing prevents transparent PNG screenshots from turning black in JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL("image/jpeg", 0.85);
}

function generateSampleRoughSheetDataUrl(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 620;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Warm ruled notebook background
  ctx.fillStyle = "#fcfbf7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Horizontal blue notebook rules
  ctx.strokeStyle = "#dbeafe";
  ctx.lineWidth = 1.5;
  for (let y = 76; y < canvas.height; y += 46) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Vertical red notebook margin
  ctx.strokeStyle = "#fca5a5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 0);
  ctx.lineTo(86, canvas.height);
  ctx.stroke();

  // Printed / copied problem header
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 22px Georgia, serif";
  ctx.fillText(
    "Q. Marked Price = Rs 2000. Successive discounts of 20% and 10%.",
    108,
    66
  );
  ctx.fillText("Find the final Selling Price (SP).", 108, 112);

  // Handwritten blue-ink student steps (with deliberate Step 3 successive-discount trap!)
  ctx.fillStyle = "#1d4ed8";
  ctx.font = "italic 26px 'Comic Sans MS', 'Bradley Hand', cursive, sans-serif";
  ctx.fillText("Step 1:  MP = Rs 2000", 112, 204);
  ctx.fillText("Step 2:  First discount 20% of 2000 = Rs 400  =>  Rs 1600", 112, 296);
  ctx.fillText(
    "Step 3:  Total discount = 20% + 10% = 30%  =>  30% of 2000 = 600",
    112,
    388
  );
  ctx.fillText("Step 4:  Final SP = 2000 - 600 = Rs 1400   (Ans)", 112, 480);

  return canvas.toDataURL("image/jpeg", 0.88);
}

function TutorWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { targetExam, activeUserId } = useUser();

  const initialModeParam = (searchParams.get("mode") || "").toUpperCase();
  const initialQuestionId = searchParams.get("questionId") || "";
  const initialStudentAnswer = searchParams.get("studentAnswer") || "";
  const initialLangParam = searchParams.get("lang") || "";
  const initialAutoExplain = searchParams.get("autoExplain") === "1";
  const initialTopic = searchParams.get("topic") || "";
  const initialDirectQuery = searchParams.get("q") || "";
  const initialPlanTaskId = searchParams.get("planTaskId") || "";
  const planTaskMarkedRef = useRef(false);
  const [planTaskCompleted, setPlanTaskCompleted] = useState(false);

  const [mode, setMode] = useState<"TEACH" | "PRACTICE">(
    initialModeParam === "PRACTICE" ? "PRACTICE" : "TEACH"
  );
  const resolvedInitialLang: TutorLanguage = initialLangParam
    ? normalizeTutorLanguage(initialLangParam)
    : "English";
  const [language, setLanguage] = useState<TutorLanguage>(resolvedInitialLang);
  const languageRef = useRef<TutorLanguage>(resolvedInitialLang);
  const [autoSwitchBadge, setAutoSwitchBadge] = useState<string | null>(null);

  const [dialectMenuOpen, setDialectMenuOpen] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>("sarvam_hd");
  const [liveVoiceLoop, setLiveVoiceLoop] = useState(false);
  const liveVoiceLoopRef = useRef(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [oralVivaOpen, setOralVivaOpen] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);

  const [voiceState, setVoiceState] = useState<VoiceComposerState>("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveVoicePreview, setLiveVoicePreview] = useState("");
  const [vadBars, setVadBars] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2]);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speakingProvider, setSpeakingProvider] =
    useState<SpeechProviderType | null>(null);
  const [speechPace, setSpeechPace] = useState<1 | 1.2>(1);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const conversationIdRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [pinnedQuestion, setPinnedQuestion] =
    useState<PinnedQuestionContext | null>(null);
  const [translatedPinned, setTranslatedPinned] =
    useState<BilingualTranslatedQuestion | null>(null);
  const [loadingPinnedQuestion, setLoadingPinnedQuestion] = useState(
    Boolean(initialQuestionId)
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [input, setInput] = useState("");
  const [attachedRoughImage, setAttachedRoughImage] = useState<string | null>(
    null
  );
  const [compressingImage, setCompressingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const roughSheetInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quota, setQuota] = useState<{
    usedToday: number;
    dailyLimit: number;
    remaining: number;
  } | null>(null);

  const [openFlagMenuFor, setOpenFlagMenuFor] = useState<string | null>(null);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>(
    {}
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const dialectMenuRef = useRef<HTMLDivElement | null>(null);
  const autoTriggeredKeyRef = useRef<string>("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const vadIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordingRef = useRef(false);
  const speechRecognitionRef = useRef<any>(null);
  const previewRecognitionRef = useRef<any>(null);
  const autoSwitchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeLangConfig = getLanguageConfig(language);
  const isDialectActive = activeLangConfig.isDialect;

  const syncLanguageState = (nextLang: TutorLanguage, showAutoBadge = false) => {
    languageRef.current = nextLang;
    setLanguage(nextLang);
    try {
      localStorage.setItem("pp_ai_lang", nextLang);
    } catch {}

    if (showAutoBadge) {
      const cfg = getLanguageConfig(nextLang);
      setAutoSwitchBadge(`Auto → ${cfg.nativeName}`);
      if (autoSwitchTimerRef.current) clearTimeout(autoSwitchTimerRef.current);
      autoSwitchTimerRef.current = setTimeout(() => {
        setAutoSwitchBadge(null);
      }, 3600);
    }
  };

  useEffect(() => {
    setMounted(true);
    try {
      if (initialLangParam) {
        const norm = normalizeTutorLanguage(initialLangParam);
        languageRef.current = norm;
        setLanguage(norm);
        localStorage.setItem("pp_ai_lang", norm);
      } else {
        const savedLang = localStorage.getItem("pp_ai_lang");
        if (savedLang) {
          const norm = normalizeTutorLanguage(savedLang);
          languageRef.current = norm;
          setLanguage(norm);
        }
      }
      const savedLoop = localStorage.getItem("pp_ai_autospeak");
      if (savedLoop === "0") {
        setLiveVoiceLoop(false);
        liveVoiceLoopRef.current = false;
      } else {
        setLiveVoiceLoop(true);
        liveVoiceLoopRef.current = true;
      }
      setVoiceEngine(getSavedVoiceEngine());
    } catch {}

    return () => {
      stopActiveSpeech();
      cleanupRecordingHardware();
      if (autoSwitchTimerRef.current) clearTimeout(autoSwitchTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (
        dialectMenuRef.current &&
        !dialectMenuRef.current.contains(e.target as Node)
      ) {
        setDialectMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const cleanupRecordingHardware = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.abort();
      } catch {}
      speechRecognitionRef.current = null;
    }
    if (previewRecognitionRef.current) {
      try {
        previewRecognitionRef.current.abort();
      } catch {}
      previewRecognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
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
  };

  const handleSelectLanguage = (lang: TutorLanguage) => {
    setDialectMenuOpen(false);
    setAutoSwitchBadge(null);
    syncLanguageState(lang, false);
  };

  const handleToggleLiveVoiceLoop = () => {
    setLiveVoiceLoop((prev) => {
      const next = !prev;
      liveVoiceLoopRef.current = next;
      try {
        localStorage.setItem("pp_ai_autospeak", next ? "1" : "0");
      } catch {}
      if (!next) {
        stopActiveSpeech();
        setSpeakingMsgId(null);
      }
      return next;
    });
  };

  const handleChangeVoiceEngine = (nextMode: VoiceEngineMode) => {
    setVoiceEngine(nextMode);
    setSavedVoiceEngine(nextMode);
  };

  const handleSpeakMessage = async (
    msgId: string,
    text: string,
    opts?: {
      overridePace?: 1 | 1.2;
      overrideLanguage?: TutorLanguage;
      continueVoiceLoopAfter?: boolean;
    }
  ) => {
    if (speakingMsgId === msgId && !opts?.overridePace) {
      stopActiveSpeech();
      setSpeakingMsgId(null);
      setSpeakingProvider(null);
      return;
    }

    const usePace = opts?.overridePace ?? speechPace;
    const useLang = opts?.overrideLanguage ?? languageRef.current;
    setSpeakingMsgId(msgId);

    await speakVernacularText({
      text,
      language: useLang,
      pace: usePace,
      forceLocal: voiceEngine === "local_free",
      guestId: activeUserId,
      onStart: (prov) => setSpeakingProvider(prov),
      onEnd: () => {
        setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
        setSpeakingProvider(null);
        // Continuous Hands-Free Turn-Taking (like ChatGPT Voice / Gemini Live) when Live Loop is ON!
        if (opts?.continueVoiceLoopAfter && liveVoiceLoopRef.current) {
          setTimeout(() => {
            if (liveVoiceLoopRef.current) {
              handleStartVoiceRecording();
            }
          }, 450);
        }
      },
    });
  };

  // Load history, quota, AND optional ₹0 pinned PYQ doubt context in a single lightweight GET
  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    if (initialQuestionId) setLoadingPinnedQuestion(true);

    const qs = new URLSearchParams({ guestId: activeUserId });
    if (initialQuestionId) qs.set("questionId", initialQuestionId);

    fetch(`/api/ai/tutor?${qs.toString()}`, {
      headers: { "x-guest-uid": activeUserId },
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.conversations)) {
          setConversations(data.conversations);
        }
        if (data.quota) {
          setQuota(data.quota);
        }
        if (data.questionContext) {
          setPinnedQuestion(data.questionContext);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPinnedQuestion(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeUserId, initialQuestionId]);

  useEffect(() => {
    if (!pinnedQuestion?.id || language === "English") {
      setTranslatedPinned(null);
      return;
    }
    const qShape = {
      id: pinnedQuestion.id,
      text: pinnedQuestion.text,
      optA: pinnedQuestion.options?.[0]?.text,
      optB: pinnedQuestion.options?.[1]?.text,
      optC: pinnedQuestion.options?.[2]?.text,
      optD: pinnedQuestion.options?.[3]?.text,
      optE: pinnedQuestion.options?.[4]?.text,
    };
    const immediate = getCachedBilingualQuestion(qShape, language);
    if (immediate) {
      setTranslatedPinned(immediate);
      return;
    }
    let cancelled = false;
    translateQuestionOnDemand(qShape, language, activeUserId).then((res) => {
      if (!cancelled) setTranslatedPinned(res);
    });
    return () => {
      cancelled = true;
    };
  }, [pinnedQuestion, language, activeUserId]);

  useEffect(() => {
    if (messages.length > 0 || sending) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, sending]);

  const handleAttachRoughSheetFile = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setCompressingImage(true);
    try {
      const normalized = await compressRoughSheetFile(file);
      setAttachedRoughImage(normalized);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not process rough-sheet photo.");
    } finally {
      setCompressingImage(false);
      if (roughSheetInputRef.current) {
        roughSheetInputRef.current.value = "";
      }
    }
  };

  const handlePasteRoughSheet = (
    e: React.ClipboardEvent<HTMLTextAreaElement>
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleAttachRoughSheetFile(file);
          return;
        }
      }
    }
  };

  const handleTrySampleRoughSheet = () => {
    if (sending) return;
    const sampleUrl = generateSampleRoughSheetDataUrl();
    if (!sampleUrl) return;
    void sendTutorQuery({
      text: "Check my rough-sheet steps and tell me where my calculation went wrong.",
      imageDataUrl: sampleUrl,
    });
  };

  const sendTutorQuery = async (opts: {
    text?: string;
    overrideMode?: TutorMode;
    overrideLanguage?: TutorLanguage;
    fromVoice?: boolean;
    questionId?: string;
    studentAnswer?: string;
    imageDataUrl?: string;
    teachingStyle?: "AUTO" | "BASICS_FIRST" | "FAST_SHORTCUT";
  }) => {
    const promptText = (opts.text ?? input).trim();
    const effectiveImage =
      opts.imageDataUrl ?? attachedRoughImage ?? undefined;
    const isPracticeQuizFollowup =
      opts.overrideMode === "PRACTICE" && !opts.questionId && !effectiveImage;
    const effectiveQuestionId = isPracticeQuizFollowup
      ? undefined
      : opts.questionId ?? pinnedQuestion?.id;
    const effectiveStudentAnswer = isPracticeQuizFollowup
      ? undefined
      : opts.studentAnswer ??
        (pinnedQuestion ? initialStudentAnswer || undefined : undefined);

    if ((!promptText && !effectiveQuestionId && !effectiveImage) || sending) {
      return;
    }

    stopActiveSpeech();
    setSpeakingMsgId(null);

    // Automatically detect target language from explicit user intent ("tell me in hindi") or script!
    let effectiveLanguage = opts.overrideLanguage || languageRef.current;
    if (!opts.overrideLanguage && promptText) {
      const detected = detectTargetLanguageFromUtterance({
        text: promptText,
        currentLanguage: languageRef.current,
      });
      if (detected.autoSwitched) {
        effectiveLanguage = detected.language;
        syncLanguageState(detected.language, true);
      }
    } else if (opts.overrideLanguage && opts.overrideLanguage !== languageRef.current) {
      syncLanguageState(opts.overrideLanguage, true);
    }

    const askedToSpeakAloud =
      /\b(speak\s+aloud|read\s+aloud|bol\s+kar\s+sunao|bolke\s+batao)\b/i.test(
        promptText
      );
    const shouldSpeakAnswer = askedToSpeakAloud;

    // ── ₹0 Client-Side Handoff to Canonical Surfaces (0 LLM cost, 0 quota burned!) ──
    if (!effectiveQuestionId && !effectiveImage && promptText) {
      const isStudyPlanIntent =
        /\b(study\s*plan|7[\s-]*day\s*plan|timetable|time\s*table|plan\s*banao|schedule\s*banao|make\s*a\s*plan|build\s*a\s*plan)\b/i.test(
          promptText
        );
      if (isStudyPlanIntent) {
        if (!opts.text) setInput("");
        const handoffId = `a-handoff-${Date.now() + 1}`;
        const handoffReply =
          effectiveLanguage === "Hindi" ||
          effectiveLanguage === "Bhojpuri" ||
          effectiveLanguage === "Awadhi"
            ? `आपका **7-डे पर्सनलाइज़्ड स्टडी प्लान** हमारे समर्पित **Study Planner** में बनता है ताकि आपकी रोज़ाना की पढ़ाई के घंटे, कमज़ोर विषय और मॉक लक्ष्य साफ़ तरीके से सेट हों।`
            : effectiveLanguage === "Urdu"
            ? `آپ کا **7 روزہ ذاتی اسٹڈی پلان** ہمارے مخصوص **Study Planner** میں بنتا ہے جہاں ہم آپ کے روزانہ کے اوقات، کمزور مضامین اور ماک ہدف ترتیب دیتے ہیں۔`
            : effectiveLanguage === "Hinglish"
            ? `Aapka **7-Day Personalized Study Plan** dedicated **Study Planner** mein banta hai jahan hum 1-by-1 aapke daily hours, weak subjects aur mock target set karte hain.`
            : `Your **7-Day Personalized Study Plan** lives in our dedicated **1-by-1 Study Planner** so we can tailor your daily hours, weak subjects, and mock targets cleanly.`;

        setMessages((prev) => [
          ...prev,
          { id: `u-handoff-${Date.now()}`, role: "user", content: promptText },
          {
            id: handoffId,
            role: "assistant",
            content: handoffReply,
            contextSufficient: true,
            handoffCta: {
              title: "Open 7-Day Study Planner →",
              subtitle: `Tailor daily study blocks & auto-sync progress for ${targetExam}`,
              href: "/study-plan?replan=1",
              kind: "STUDY_PLAN",
            },
          },
        ]);
        if (shouldSpeakAnswer) {
          handleSpeakMessage(handoffId, handoffReply, {
            overrideLanguage: effectiveLanguage,
          });
        }
        return;
      }

      const isFullAnalyticsIntent =
        /\b(my\s*analytics|full\s*score\s*report|performance\s*report|overall\s*rank|pacing\s*quadrant)\b/i.test(
          promptText
        );
      if (isFullAnalyticsIntent) {
        if (!opts.text) setInput("");
        const handoffId = `a-handoff-${Date.now() + 1}`;
        const handoffReply =
          "Your verified **Accuracy, Pacing Quadrant, and AI Performance Analyst** report is ready in **Analytics**.";
        setMessages((prev) => [
          ...prev,
          { id: `u-handoff-${Date.now()}`, role: "user", content: promptText },
          {
            id: handoffId,
            role: "assistant",
            content: handoffReply,
            contextSufficient: true,
            handoffCta: {
              title: "Open Score & Analytics →",
              subtitle: `View Full Mocks, Weak Leaks & Pacing Habit for ${targetExam}`,
              href: "/analytics",
              kind: "ANALYTICS",
            },
          },
        ]);
        if (shouldSpeakAnswer) {
          handleSpeakMessage(handoffId, handoffReply, {
            overrideLanguage: effectiveLanguage,
          });
        }
        return;
      }
    }

    const activeMode: TutorMode =
      opts.overrideMode ||
      (effectiveQuestionId && mode !== "PRACTICE" ? "EXPLAIN_PYQ" : mode);

    setErrorMsg(null);
    setSending(true);
    if (!opts.text) setInput("");
    if (!opts.imageDataUrl && attachedRoughImage) {
      setAttachedRoughImage(null);
    }

    const optimisticUserText =
      promptText ||
      (effectiveImage
        ? "📸 Audit my rough-sheet steps and pinpoint any mistake."
        : effectiveQuestionId
        ? effectiveLanguage === "Hindi"
          ? `इस आधिकारिक PYQ को स्टेप-बाय-स्टेप और 30-सेकंड शॉर्टकट के साथ समझाएं${
              effectiveStudentAnswer ? ` (मेरा विकल्प: ${effectiveStudentAnswer})` : ""
            }।`
          : effectiveLanguage === "Awadhi"
          ? `एह PYQ सवाल का स्टेप-बाय-स्टेप अउर 30-सेकंड शॉर्टकट ट्रिक से समुझाईं${
              effectiveStudentAnswer ? ` (हमर विकल्प: ${effectiveStudentAnswer})` : ""
            }।`
          : effectiveLanguage === "Bhojpuri"
          ? `ई PYQ सवाल के स्टेप-बाय-स्टेप अउर 30-सेकंड शॉर्टकट ट्रिक से बुझाईं${
              effectiveStudentAnswer ? ` (हमार विकल्प: ${effectiveStudentAnswer})` : ""
            }।`
          : effectiveLanguage === "Urdu"
          ? `اس سرکاری PYQ سوال کو قدم بہ قدم اور 30 سیکنڈ شارٹ کٹ کے ساتھ سمجھائیں${
              effectiveStudentAnswer ? ` (میرا انتخاب: ${effectiveStudentAnswer})` : ""
            }۔`
          : effectiveLanguage === "Hinglish"
          ? `Is official PYQ ko step-by-step aur 30-sec shortcut ke saath samjhao${
              effectiveStudentAnswer ? ` (mera choice: ${effectiveStudentAnswer})` : ""
            }.`
          : effectiveLanguage !== "English"
          ? `${getLanguageConfig(effectiveLanguage).nativeName} • Explain this official PYQ step-by-step${
              effectiveStudentAnswer ? ` (my choice: ${effectiveStudentAnswer})` : ""
            }.`
          : `Explain this official PYQ step-by-step${
              effectiveStudentAnswer ? ` (my choice: ${effectiveStudentAnswer})` : ""
            }.`
        : "");

    const tempUserId = `temp-user-${Date.now()}`;
    const streamPlaceholderId = `stream-assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        role: "user",
        content: optimisticUserText,
        imagePreviewUrl: effectiveImage,
      },
    ]);

    try {
      const masterySummary = getExamTopicMasterySummary(targetExam);
      const learnerProfilePayload = {
        avgMasteryPct: masterySummary.avgMasteryPct,
        weakestTopics: masterySummary.weakestTopics.map((t) => ({
          chapterName: t.chapterName,
          masteryPct: t.masteryPct,
        })),
        teachingStyle: opts.teachingStyle || "AUTO",
      };

      const useStreaming = !effectiveImage;

      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          message: promptText,
          mode: activeMode,
          language: effectiveLanguage,
          targetExam,
          conversationId: conversationIdRef.current,
          questionId: effectiveQuestionId,
          studentAnswer: effectiveStudentAnswer,
          imageDataUrl: effectiveImage,
          learnerProfile: learnerProfilePayload,
          guestId: activeUserId,
          stream: useStreaming,
        }),
      });

      let data: any = null;
      const contentType = res.headers.get("content-type") || "";

      if (
        res.ok &&
        useStreaming &&
        res.body &&
        contentType.includes("application/x-ndjson")
      ) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamedText = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            const evt = JSON.parse(trimmed);
            if (evt.type === "delta" && typeof evt.text === "string") {
              streamedText += evt.text;
              const snap = streamedText;
              setMessages((prev) => {
                const exists = prev.some((m) => m.id === streamPlaceholderId);
                return exists
                  ? prev.map((m) =>
                      m.id === streamPlaceholderId ? { ...m, content: snap } : m
                    )
                  : [
                      ...prev,
                      {
                        id: streamPlaceholderId,
                        role: "assistant",
                        content: snap,
                        sources: [],
                        agentTrace: [],
                        widgets: [],
                        contextSufficient: true,
                        feedback: null,
                      },
                    ];
              });
            } else if (evt.type === "done") {
              data = evt;
            } else if (evt.type === "error") {
              data = { success: false, error: evt.error };
            }
          }
        }
        if (!data && streamedText.trim()) {
          data = {
            success: true,
            answer: streamedText,
            sources: [],
            agentTrace: [],
            widgets: [],
          };
        }
      } else {
        data = await res.json();
      }

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Unable to get response from AI Tutor.");
        if (data?.quota) setQuota(data.quota);
        if (effectiveImage && !opts.imageDataUrl) {
          setAttachedRoughImage(effectiveImage);
        }
        setMessages((prev) =>
          prev.filter(
            (m) => m.id !== tempUserId && m.id !== streamPlaceholderId
          )
        );
        return;
      }

      if (data.conversationId) {
        conversationIdRef.current = data.conversationId;
        setConversationId(data.conversationId);
      }
      if (data.quota) {
        setQuota(data.quota);
      }

      if (initialPlanTaskId && activeUserId && !planTaskMarkedRef.current) {
        planTaskMarkedRef.current = true;
        fetch("/api/ai/study-plan", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-guest-uid": activeUserId,
          },
          body: JSON.stringify({
            taskId: initialPlanTaskId,
            completed: true,
            guestId: activeUserId,
          }),
        })
          .then((r) => {
            if (r.ok) setPlanTaskCompleted(true);
          })
          .catch(() => {});
      }

      const displayWidgets: AgentWidgetPayload[] = Array.isArray(data.widgets)
        ? data.widgets
        : [];
      const assistantMsgId = data.messageId || `assistant-${Date.now()}`;

      // Closed-loop sync: feed Rough-Sheet Forensic result directly into Topic Mastery & 1-3-7d Spaced Review!
      const forensicsWidget = displayWidgets.find(
        (w): w is Extract<AgentWidgetPayload, { type: "ROUGH_SHEET_FORENSICS" }> =>
          w.type === "ROUGH_SHEET_FORENSICS"
      );
      if (forensicsWidget) {
        const rep = forensicsWidget.report;
        if (rep.modeDetected === "HANDWRITTEN_ERROR_FOUND") {
          recordObservedTopicAttempt({
            examName: targetExam,
            chapterName: rep.detectedChapter,
            questionId: `rough-${assistantMsgId}`,
            isCorrect: false,
            timeSpentSec: 60,
          });
          const topMatchedPyqId = Array.isArray(data.sources)
            ? data.sources[0]?.id
            : undefined;
          if (topMatchedPyqId) {
            recordSpacedReviewOutcome({
              questionId: topMatchedPyqId,
              examName: targetExam,
              chapterName: rep.detectedChapter,
              isCorrect: false,
              initialImmediateDue: true,
            });
          }
        } else if (rep.modeDetected === "HANDWRITTEN_ALL_CORRECT") {
          recordObservedTopicAttempt({
            examName: targetExam,
            chapterName: rep.detectedChapter,
            questionId: `rough-${assistantMsgId}`,
            isCorrect: true,
            timeSpentSec: 45,
          });
        }
      }

      setMessages((prev) => {
        const finalAssistantItem: ChatMessageItem = {
          id: assistantMsgId,
          role: "assistant",
          content: data.answer,
          sources: Array.isArray(data.sources) ? data.sources : [],
          agentTrace: Array.isArray(data.agentTrace) ? data.agentTrace : [],
          widgets: displayWidgets,
          contextSufficient: data.contextSufficient !== false,
          feedback: null,
        };
        const hadStreamMsg = prev.some((m) => m.id === streamPlaceholderId);
        const updated = prev.map((m) => {
          if (m.id === tempUserId && data.userPrompt) {
            return { ...m, content: data.userPrompt };
          }
          if (m.id === streamPlaceholderId) {
            return finalAssistantItem;
          }
          return m;
        });
        return hadStreamMsg ? updated : [...updated, finalAssistantItem];
      });

      // Every Voice Turn (or Live Loop turn) automatically speaks the answer in the detected language!
      if (shouldSpeakAnswer && data.answer) {
        handleSpeakMessage(assistantMsgId, data.answer, {
          overrideLanguage: effectiveLanguage,
          continueVoiceLoopAfter: Boolean(opts.fromVoice) && liveVoiceLoopRef.current,
        });
      }

      if (activeUserId) {
        fetch(`/api/ai/tutor?guestId=${encodeURIComponent(activeUserId)}`, {
          headers: { "x-guest-uid": activeUserId },
        })
          .then((r) => r.json())
          .then((listData) => {
            if (Array.isArray(listData.conversations)) {
              setConversations(listData.conversations);
            }
          })
          .catch(() => {});
      }
    } catch {
      setErrorMsg("Network connection interrupted. Please try again.");
      if (effectiveImage && !opts.imageDataUrl) {
        setAttachedRoughImage(effectiveImage);
      }
      setMessages((prev) =>
        prev.filter((m) => m.id !== tempUserId && m.id !== streamPlaceholderId)
      );
    } finally {
      setSending(false);
    }
  };

  // ── TOP-COMPANY VOICE ENGINE: Web Audio VAD Silence Auto-Stop + Auto Language Switch + Auto-Send + Auto-Speak ──
  const attachWebAudioVad = (
    stream: MediaStream,
    onSilenceAutoFinish: () => void,
    onNoSpeechCancel: () => void
  ) => {
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx: AudioContext = new AudioCtx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const timeDomain = new Float32Array(analyser.fftSize);
      const freqBins = new Uint8Array(analyser.frequencyBinCount);
      const startedAt = Date.now();
      let speechHeardAt: number | null = null;
      let silenceStartedAt: number | null = null;
      let activeSpeechFrames = 0;

      vadIntervalRef.current = setInterval(() => {
        analyser.getFloatTimeDomainData(timeDomain);
        let sumSq = 0;
        for (let i = 0; i < timeDomain.length; i++) {
          sumSq += timeDomain[i] * timeDomain[i];
        }
        const rms = Math.sqrt(sumSq / timeDomain.length);

        analyser.getByteFrequencyData(freqBins);
        const step = Math.max(1, Math.floor(freqBins.length / 8));
        const nextBars = [0, 1, 2, 3, 4].map((idx) => {
          const v = (freqBins[(idx + 1) * step] || 0) / 255;
          return Math.min(1, Math.max(0.18, v * 1.4));
        });
        setVadBars(nextBars);

        const now = Date.now();
        if (rms >= VAD_SPEECH_RMS_THRESHOLD) {
          activeSpeechFrames += 1;
          if (activeSpeechFrames >= 2 && !speechHeardAt) {
            speechHeardAt = now;
          }
          silenceStartedAt = null;
        } else if (speechHeardAt && rms < VAD_SILENCE_RMS_THRESHOLD) {
          if (!silenceStartedAt) {
            silenceStartedAt = now;
          } else if (now - silenceStartedAt >= VAD_SILENCE_AUTOSEND_MS) {
            if (vadIntervalRef.current) {
              clearInterval(vadIntervalRef.current);
              vadIntervalRef.current = null;
            }
            onSilenceAutoFinish();
          }
        } else if (!speechHeardAt && now - startedAt >= VAD_NO_SPEECH_TIMEOUT_MS) {
          if (vadIntervalRef.current) {
            clearInterval(vadIntervalRef.current);
            vadIntervalRef.current = null;
          }
          onNoSpeechCancel();
        }
      }, 80);
    } catch {
      // If Web Audio API is restricted, manual tick/25s timer still works seamlessly
    }
  };

  const handleStartVoiceRecording = async () => {
    if (sending || voiceState !== "idle") return;
    setErrorMsg(null);
    stopActiveSpeech();
    setSpeakingMsgId(null);

    // Tier-3 ₹0 Local Browser SpeechRecognition when user explicitly chose "₹0 Local" engine
    const SpeechRecCtor =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (voiceEngine === "local_free" && SpeechRecCtor) {
      try {
        const recognition = new SpeechRecCtor();
        speechRecognitionRef.current = recognition;
        recognition.lang = getLanguageConfig(languageRef.current).webSpeechLang;
        recognition.continuous = false; // Auto-stops on silence natively!
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        let finalTranscript = "";
        setLiveVoicePreview("");
        setRecordingSeconds(0);
        setVoiceState("recording");
        recordTimerRef.current = setInterval(() => {
          setRecordingSeconds((s) => {
            if (s >= 24) {
              try {
                recognition.stop();
              } catch {}
              return 25;
            }
            return s + 1;
          });
        }, 1000);

        recognition.onresult = (event: any) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + " ";
          }
          finalTranscript = combined.trim();
          setLiveVoicePreview(finalTranscript);
        };

        recognition.onerror = () => {
          cleanupRecordingHardware();
          setVoiceState("idle");
          setErrorMsg(
            "Browser voice dictation wasn't available—switch Voice Engine to Sarvam HD or allow microphone access."
          );
        };

        recognition.onend = () => {
          if (recordTimerRef.current) {
            clearInterval(recordTimerRef.current);
            recordTimerRef.current = null;
          }
          speechRecognitionRef.current = null;
          if (cancelRecordingRef.current) {
            cancelRecordingRef.current = false;
            setLiveVoicePreview("");
            setVoiceState("idle");
            return;
          }
          setLiveVoicePreview("");
          setVoiceState("idle");
          if (finalTranscript) {
            const detected = detectTargetLanguageFromUtterance({
              text: finalTranscript,
              currentLanguage: languageRef.current,
            });
            if (detected.autoSwitched) {
              syncLanguageState(detected.language, true);
            }
            // Auto-send immediately & auto-speak answer!
            sendTutorQuery({
              text: finalTranscript,
              overrideLanguage: detected.language,
              fromVoice: true,
            });
          }
        };

        cancelRecordingRef.current = false;
        recognition.start();
        return;
      } catch {
        // Fall through to MediaRecorder -> /api/ai/speech/stt
      }
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMsg("Microphone recording is not supported on this browser.");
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
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const supportedMime =
        candidates.find((c) => {
          try {
            return MediaRecorder.isTypeSupported(c);
          } catch {
            return false;
          }
        }) || "";

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        if (vadIntervalRef.current) {
          clearInterval(vadIntervalRef.current);
          vadIntervalRef.current = null;
        }
        if (audioContextRef.current) {
          try {
            audioContextRef.current.close();
          } catch {}
          audioContextRef.current = null;
        }
        if (previewRecognitionRef.current) {
          try {
            previewRecognitionRef.current.abort();
          } catch {}
          previewRecognitionRef.current = null;
        }
        if (mediaStreamRef.current) {
          for (const t of mediaStreamRef.current.getTracks()) {
            try {
              t.stop();
            } catch {}
          }
          mediaStreamRef.current = null;
        }

        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          audioChunksRef.current = [];
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        const finalMime = recorder.mimeType || supportedMime || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        audioChunksRef.current = [];

        if (blob.size < 200) {
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        setVoiceState("transcribing");
        try {
          const fd = new FormData();
          const ext = finalMime.includes("mp4") ? "m4a" : "webm";
          fd.append("audio", blob, `doubt.${ext}`);
          fd.append("language", languageRef.current);
          if (activeUserId) fd.append("guestId", activeUserId);

          const sttRes = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: activeUserId ? { "x-guest-uid": activeUserId } : undefined,
            body: fd,
          });
          const sttData = await sttRes.json();
          setLiveVoicePreview("");
          setVoiceState("idle");

          if (!sttRes.ok || !sttData?.success || !sttData.transcript) {
            setErrorMsg(
              sttData?.error ||
                "Could not hear clear speech. Tap the mic and speak again."
            );
            return;
          }

          const cleanText = String(sttData.transcript).trim();
          const detectedLang: TutorLanguage = sttData.detectedLanguage
            ? normalizeTutorLanguage(sttData.detectedLanguage)
            : detectTargetLanguageFromUtterance({
                text: cleanText,
                currentLanguage: languageRef.current,
              }).language;

          if (detectedLang !== languageRef.current) {
            syncLanguageState(detectedLang, true);
          }

          // Top-Company Seamless Flow: Auto-submit immediately (no Enter needed!) & Auto-speak answer in detectedLang!
          sendTutorQuery({
            text: cleanText,
            overrideLanguage: detectedLang,
            fromVoice: true,
          });
        } catch {
          setLiveVoicePreview("");
          setVoiceState("idle");
          setErrorMsg("Voice upload failed. Check connection or type your doubt.");
        }
      };

      setLiveVoicePreview("");
      setRecordingSeconds(0);
      setVoiceState("recording");
      recorder.start();

      // Attach lightweight non-blocking live word preview while MediaRecorder captures full audio
      if (SpeechRecCtor) {
        try {
          const previewRec = new SpeechRecCtor();
          previewRecognitionRef.current = previewRec;
          previewRec.lang = getLanguageConfig(languageRef.current).webSpeechLang;
          previewRec.continuous = true;
          previewRec.interimResults = true;
          previewRec.maxAlternatives = 1;
          previewRec.onresult = (ev: any) => {
            let interim = "";
            for (let i = 0; i < ev.results.length; i++) {
              interim += ev.results[i][0].transcript + " ";
            }
            if (interim.trim()) {
              setLiveVoicePreview(interim.trim());
            }
          };
          previewRec.onerror = () => {};
          previewRec.start();
        } catch {}
      }

      // Attach Web Audio VAD so stopping speech for ~1.35s automatically submits!
      attachWebAudioVad(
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
          cancelRecordingRef.current = true;
          cleanupRecordingHardware();
          setVoiceState("idle");
        }
      );

      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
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
      cleanupRecordingHardware();
      setVoiceState("idle");
      setErrorMsg(
        "Microphone permission was denied. Allow mic access in browser settings to speak."
      );
    }
  };

  const dictation = useVoiceDictation({
    language,
    guestId: activeUserId,
    onDictatedText: (text, det) => {
      if (det && det !== languageRef.current) {
        syncLanguageState(det, true);
      }
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
    },
    onError: (msg) => setErrorMsg(msg),
  });

  const wakeStandby = useWakeWordStandby({
    enabled: wakeWordEnabled,
    suspended:
      sending ||
      dictation.state !== "idle" ||
      liveVoiceOpen ||
      Boolean(speakingMsgId) ||
      historyOpen,
    language,
    onWakeOpenMic: () => {
      setLiveVoiceOpen(true);
    },
    onWakeWithDirectQuery: () => {
      setLiveVoiceOpen(true);
    },
    onUnsupported: () => {
      setWakeWordEnabled(false);
      setErrorMsg(
        "Wake-word standby requires Chrome, Edge, or Safari with SpeechRecognition support."
      );
    },
  });

  const handleFinishVoiceRecording = () => {
    cancelRecordingRef.current = false;
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      return;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      setVoiceState("idle");
    }
  };

  const handleCancelVoiceRecording = () => {
    cancelRecordingRef.current = true;
    cleanupRecordingHardware();
    setVoiceState("idle");
  };

  // Auto-trigger for Practice Mode "Ask Tutor" handoffs (?questionId=...&autoExplain=1&lang=...), explicit topic lessons, or Exam Guide handoffs (?q=...)
  useEffect(() => {
    if (!activeUserId) return;
    if (initialQuestionId) {
      if (!initialAutoExplain) return;
      const lockedLang = initialLangParam
        ? normalizeTutorLanguage(initialLangParam)
        : languageRef.current;
      const pqKey = `pq::${initialQuestionId}::${lockedLang}`;
      if (autoTriggeredKeyRef.current === pqKey) return;
      autoTriggeredKeyRef.current = pqKey;
      if (lockedLang !== languageRef.current) {
        syncLanguageState(lockedLang, false);
      }
      void sendTutorQuery({
        text: "",
        overrideMode: "EXPLAIN_PYQ",
        overrideLanguage: lockedLang,
        questionId: initialQuestionId,
        studentAnswer: initialStudentAnswer || undefined,
      });
      return;
    }
    if (initialDirectQuery) {
      const qKey = `q::${initialDirectQuery}`;
      if (autoTriggeredKeyRef.current === qKey) return;
      autoTriggeredKeyRef.current = qKey;
      sendTutorQuery({ text: initialDirectQuery, overrideMode: "TEACH" });
      return;
    }
    if (!initialTopic) return;
    const key = `topic::${initialTopic}`;
    if (autoTriggeredKeyRef.current === key) return;
    autoTriggeredKeyRef.current = key;

    const nextMode = initialModeParam === "PRACTICE" ? "PRACTICE" : "TEACH";
    setMode(nextMode);
    sendTutorQuery({
      text:
        nextMode === "PRACTICE"
          ? `Give me an official PYQ practice drill on "${initialTopic}" for ${targetExam}.`
          : `Teach me "${initialTopic}" for ${targetExam} with key formulas, 30-second shortcuts, and a real PYQ example.`,
      overrideMode: nextMode,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeUserId,
    initialQuestionId,
    initialAutoExplain,
    initialLangParam,
    initialStudentAnswer,
    initialTopic,
    initialDirectQuery,
  ]);

  const handleLoadConversation = async (convId: string) => {
    if (!activeUserId) return;
    setHistoryOpen(false);
    setErrorMsg(null);
    setPinnedQuestion(null);
    stopActiveSpeech();
    setSpeakingMsgId(null);
    try {
      const res = await fetch(
        `/api/ai/tutor?conversationId=${encodeURIComponent(
          convId
        )}&guestId=${encodeURIComponent(activeUserId)}`,
        { headers: { "x-guest-uid": activeUserId } }
      );
      const data = await res.json();
      if (data.success && data.conversation) {
        conversationIdRef.current = data.conversation.id;
        setConversationId(data.conversation.id);
        setMode(data.conversation.mode === "PRACTICE" ? "PRACTICE" : "TEACH");
        if (data.conversation.language) {
          syncLanguageState(normalizeTutorLanguage(data.conversation.language), false);
        }
        setMessages(
          (data.messages || []).map((m: any) => ({
            id: m.id,
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
            sources: Array.isArray(m.sources) ? m.sources : [],
            agentTrace: Array.isArray(m.agentTrace) ? m.agentTrace : [],
            widgets: Array.isArray(m.widgets) ? m.widgets : [],
            contextSufficient: m.contextSufficient !== false,
            feedback: m.feedback || null,
          }))
        );
      }
    } catch {
      setErrorMsg("Could not load saved conversation.");
    }
  };

  const handleNewChat = () => {
    stopActiveSpeech();
    setSpeakingMsgId(null);
    conversationIdRef.current = null;
    setConversationId(null);
    setMessages([]);
    setErrorMsg(null);
    setHistoryOpen(false);
    setPinnedQuestion(null);
    setAttachedRoughImage(null);
  };

  // Interactive Bharat Vaani AI Tour 1-click live demo handlers (Steps 2, 3, 4)
  useEffect(() => {
    if (!activeUserId) return;

    const runTourAction = (action: AiTourDemoActionType) => {
      if (action === "TUTOR_OPEN_LIVE_VOICE") {
        stopActiveSpeech();
        setSpeakingMsgId(null);
        if (languageRef.current === "English") {
          syncLanguageState("Hindi", true);
        }
        setLiveVoiceOpen(true);
      } else if (action === "TUTOR_RUN_AWADHI_DEMO") {
        handleNewChat();
        syncLanguageState("Awadhi", true);
        void sendTutorQuery({
          text: `${targetExam} के साधारण ब्याज (Simple Interest) के 1 असली PYQ अउर 30-सेकंड ट्रिक अवधी मा समुझाय देईं`,
          overrideMode: "TEACH",
          overrideLanguage: "Awadhi",
        });
      } else if (action === "TUTOR_RUN_SAMPLE_ROUGH_SHEET") {
        handleNewChat();
        setMode("TEACH");
        const sampleUrl = generateSampleRoughSheetDataUrl();
        if (sampleUrl) {
          void sendTutorQuery({
            text: "Check my handwritten rough-sheet steps and tell me where my calculation went wrong.",
            imageDataUrl: sampleUrl,
            overrideMode: "TEACH",
          });
        }
      } else if (action === "TUTOR_RUN_MIXED_QUIZ") {
        handleNewChat();
        setMode("PRACTICE");
        void sendTutorQuery({
          text: `Make a 5-question mixed chapter PYQ quiz across high-weightage syllabus topics for ${targetExam}`,
          overrideMode: "PRACTICE",
        });
      }
    };

    const pending = consumePendingAiTourAction([
      "TUTOR_OPEN_LIVE_VOICE",
      "TUTOR_RUN_AWADHI_DEMO",
      "TUTOR_RUN_SAMPLE_ROUGH_SHEET",
      "TUTOR_RUN_MIXED_QUIZ",
    ]);
    if (pending) {
      runTourAction(pending);
    }

    const onTourEvent = (e: Event) => {
      const action = (e as CustomEvent<{ action?: AiTourDemoActionType }>)
        .detail?.action;
      if (
        action === "TUTOR_OPEN_LIVE_VOICE" ||
        action === "TUTOR_RUN_AWADHI_DEMO" ||
        action === "TUTOR_RUN_SAMPLE_ROUGH_SHEET" ||
        action === "TUTOR_RUN_MIXED_QUIZ"
      ) {
        clearPendingAiTourAction();
        runTourAction(action);
      }
    };

    window.addEventListener("pp:ai-tour-action", onTourEvent);
    return () => window.removeEventListener("pp:ai-tour-action", onTourEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, targetExam]);

  const handleFeedback = async (messageId: string, feedbackValue: string) => {
    setOpenFlagMenuFor(null);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: feedbackValue } : m))
    );
    try {
      await fetch("/api/ai/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          messageId,
          feedback: feedbackValue,
          guestId: activeUserId,
        }),
      });
    } catch {}
  };

  const starterChips =
    mode === "PRACTICE"
      ? [
          {
            badge: "🔀 10-Q Mixed",
            label: `Make a 10-question mixed chapter quiz for ${targetExam}`,
            prompt: `Make a 10-question mixed chapter PYQ quiz across key syllabus topics for ${targetExam}`,
          },
          {
            badge: "🎯 Chapter Quiz",
            label: "Quiz me with 5 PYQs on my #1 priority topic",
            prompt: `Inspect my recent attempts and launch a 5-question interactive PYQ quiz on my #1 priority topic for ${targetExam}`,
          },
          {
            badge: "⚡ Custom Mix",
            label: "Make an 8-Q quiz mixing 2–3 key chapters",
            prompt: `Make an 8-question mixed PYQ quiz combining high-weightage chapters for ${targetExam}`,
          },
        ]
      : [
          {
            badge: "📐 Shortcut",
            label: "Time, Speed & Distance ratio method",
            prompt: `Explain Time, Speed & Distance ratios with a 30-second exam shortcut and 1 official ${targetExam} PYQ`,
          },
          {
            badge: "🇮🇳 Vernacular",
            label: "चक्रवृद्धि ब्याज की 30-सेकंड PYQ ट्रिक समझाओ",
            prompt: `मुझे ${targetExam} के चक्रवृद्धि ब्याज (Compound Interest) की 30-सेकंड PYQ शॉर्टकट ट्रिक उदाहरण सहित समझाओ`,
          },
          {
            badge: "🏛️ Official",
            label: `Check ${targetExam} admit card & official exam circulars`,
            prompt: `Check official admit card, exam date, and government notification updates for ${targetExam}`,
          },
        ];

  const pinnedDoubtChips = pinnedQuestion
    ? [
        {
          badge: initialStudentAnswer ? `❌ Option ${initialStudentAnswer}` : "📖 Steps",
          label: initialStudentAnswer
            ? `Why is my choice (${initialStudentAnswer}) wrong?`
            : "Explain this PYQ step-by-step from basics",
          prompt: initialStudentAnswer
            ? `Why is Option ${initialStudentAnswer} wrong here, and why is ${pinnedQuestion.correctAnswer} right?`
            : "Break down this PYQ step-by-step from basics so I never miss this pattern.",
          overrideMode: "EXPLAIN_PYQ" as TutorMode,
        },
        {
          badge: "⚡ 30s Trick",
          label: "Show the fastest exam-hall shortcut",
          prompt:
            "Show me the fastest 30-second topper shortcut or option-elimination trick to solve this PYQ without long calculation.",
          overrideMode: "EXPLAIN_PYQ" as TutorMode,
        },
        {
          badge: "🎯 Similar Q",
          label: `Test me with 2 similar ${pinnedQuestion.chapter} PYQs`,
          prompt: `Launch a 2-question interactive PYQ quiz on "${pinnedQuestion.chapter}" with similar exam patterns.`,
          overrideMode: "PRACTICE" as TutorMode,
          unpinForQuiz: true,
        },
      ]
    : [];

  return (
    <div className="h-[calc(100dvh-6.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-6.25rem)] w-full max-w-4xl mx-auto flex overflow-hidden">
      {/* ── UNIFIED SINGLE-PANE CHAT WORKSPACE (100% MOBILE & DESKTOP PARITY) ── */}
      <section className="flex-1 min-h-0 h-full flex flex-col bg-white dark:bg-[#060813] lg:dark:bg-[#10121C] lg:rounded-2xl lg:border lg:border-zinc-200/80 lg:dark:border-white/[0.08] overflow-hidden">
        {/* 1. Single Slim Top Sub-Bar (Zero Overflow on 360px) */}
        <div className="shrink-0 h-11 px-2.5 sm:px-5 border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {initialQuestionId || initialTopic ? (
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Go back"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                aria-label="Open chat history"
                title="Saved Doubt Threads"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <History className="w-4 h-4" />
              </button>
            )}

            <h1 className="text-[14px] sm:text-[15px] font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
              AI Tutor
            </h1>

            {autoSwitchBadge ? (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 animate-in fade-in">
                <span>{autoSwitchBadge}</span>
              </span>
            ) : planTaskCompleted ? (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                <span>Plan Block ✓</span>
              </span>
            ) : null}
          </div>

          {/* Progressive 7-Language Selector + New Chat */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              ref={dialectMenuRef}
              data-ai-tour="tutor-lang-bar"
              className="relative flex items-center bg-zinc-100 dark:bg-white/[0.06] p-0.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08]"
            >
              {PRIMARY_TUTOR_LANGUAGES.map((lang) => {
                const active = language === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleSelectLanguage(lang.id)}
                    className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-white dark:bg-emerald-500 text-zinc-950 dark:text-zinc-950 font-bold shadow-2xs"
                        : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    }`}
                  >
                    <span className="sm:hidden">{lang.shortLabel}</span>
                    <span className="hidden sm:inline">{lang.fullLabel}</span>
                  </button>
                );
              })}

              {/* Regional Dialect & Voice Engine Popover Trigger */}
              <button
                type="button"
                onClick={() => setDialectMenuOpen((p) => !p)}
                aria-label="Regional Indian languages and voice settings"
                className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                  isDialectActive
                    ? "bg-white dark:bg-emerald-500 text-zinc-950 dark:text-zinc-950 font-bold shadow-2xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                }`}
              >
                <Globe className="w-3 h-3 shrink-0" />
                {isDialectActive ? (
                  <span>{activeLangConfig.shortLabel}</span>
                ) : (
                  <span className="hidden sm:inline">भाषा</span>
                )}
                <ChevronDown className="w-2.5 h-2.5 opacity-70 shrink-0" />
              </button>

              {dialectMenuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-1.5 w-[min(17.5rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#141726] border border-zinc-200 dark:border-white/12 shadow-xl p-2.5 z-50 space-y-2">
                  <div className="px-1.5 pt-0.5 flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                    <span>10 Regional Languages</span>
                    <span className="text-emerald-600 dark:text-emerald-400">Auto-Detect</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-60 overflow-y-auto pr-0.5">
                    {DIALECT_TUTOR_LANGUAGES.map((d) => {
                      const active = language === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => handleSelectLanguage(d.id)}
                          className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl text-[11.5px] transition-colors cursor-pointer text-left ${
                            active
                              ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/30"
                              : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-transparent"
                          }`}
                        >
                          <span className="truncate">{d.shortLabel}</span>
                          {active ? (
                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                          ) : (
                            <span className="text-[9px] text-zinc-400 truncate">
                              {d.id}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1.5 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-1.5">
                    <div className="px-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                      Voice Engine
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.05]">
                      <button
                        type="button"
                        onClick={() => handleChangeVoiceEngine("sarvam_hd")}
                        className={`py-1 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                          voiceEngine === "sarvam_hd"
                            ? "bg-white dark:bg-emerald-500 text-zinc-950 shadow-2xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        Neural HD
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeVoiceEngine("local_free")}
                        className={`py-1 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                          voiceEngine === "local_free"
                            ? "bg-white dark:bg-emerald-500 text-zinc-950 shadow-2xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        ₹0 Local
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Start new chat"
              title="New Doubt"
              className="w-8 h-8 sm:w-auto sm:px-2.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center gap-1 hover:opacity-90 transition-opacity cursor-pointer shrink-0 text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New</span>
            </button>
          </div>
        </div>

        {/* Compact Pinned PYQ Context Bar once conversation starts */}
        {pinnedQuestion && messages.length > 0 && (
          <div className="shrink-0 px-3 sm:px-5 py-1.5 bg-emerald-500/[0.07] border-b border-emerald-500/20 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <Pin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                {pinnedQuestion.exam} ({pinnedQuestion.year}) •{" "}
                {pinnedQuestion.chapter}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPinnedQuestion(null)}
              className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white shrink-0 cursor-pointer"
            >
              Unpin ✕
            </button>
          </div>
        )}

        {/* 2. Scrollable Conversation / ₹0 Preloaded PYQ Doubt Context / Minimalist Empty State */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 py-4">
          {messages.length === 0 && !sending ? (
            loadingPinnedQuestion ? (
              <div className="min-h-full flex items-center justify-center text-xs text-zinc-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                <span>Loading official PYQ context...</span>
              </div>
            ) : pinnedQuestion ? (
              <div className="max-w-xl mx-auto py-2 space-y-4">
                <div className="p-3.5 sm:p-4 rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-emerald-500/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      <Pin className="w-3 h-3" />
                      <span>
                        {pinnedQuestion.exam} ({pinnedQuestion.year}) •{" "}
                        {pinnedQuestion.chapter}
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {initialStudentAnswer && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                          Your Choice: {initialStudentAnswer}
                        </span>
                      )}
                      {pinnedQuestion.correctAnswer &&
                        pinnedQuestion.correctAnswer.length <= 12 && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                            Official Key: {pinnedQuestion.correctAnswer}
                          </span>
                        )}
                    </div>
                  </div>
                  <div className="text-xs sm:text-[13.5px] text-zinc-800 dark:text-zinc-200 leading-relaxed line-clamp-5">
                    <MathText
                      content={
                        language !== "English" && translatedPinned?.questionText
                          ? translatedPinned.questionText
                          : pinnedQuestion.text
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
                    Which step or option confused you?
                  </h2>
                  {language !== "English" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      <Globe className="w-3 h-3" />
                      <span>Replying in {activeLangConfig.nativeName}</span>
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 flex items-center justify-between gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => roughSheetInputRef.current?.click()}
                    className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>📸 Snap your handwritten rough sheet for this PYQ</span>
                  </button>
                  <span className="text-[10.5px] font-mono text-zinc-500">
                    Finds exact broken line
                  </span>
                </div>

                <div className="space-y-2">
                  {pinnedDoubtChips.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        sendTutorQuery({
                          text: chip.prompt,
                          overrideMode: chip.overrideMode,
                          overrideLanguage: languageRef.current,
                          questionId: (chip as any).unpinForQuiz
                            ? undefined
                            : pinnedQuestion.id,
                          studentAnswer: (chip as any).unpinForQuiz
                            ? undefined
                            : initialStudentAnswer || undefined,
                        })
                      }
                      className="group w-full text-left px-4 py-2.5 rounded-2xl bg-zinc-50 dark:bg-[#111420] hover:bg-zinc-100 dark:hover:bg-[#171b2b] border border-zinc-200/80 dark:border-white/[0.08] transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <span className="text-xs sm:text-[13.5px] font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {chip.label}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="min-h-full flex flex-col justify-center max-w-md mx-auto py-2 space-y-5">
                <h2 className="text-center text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  What should we solve?
                </h2>

                {/* Rough-Sheet Error Forensics Hero CTA (Camera / Photo + 1-Tap Sample Notebook) */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/[0.07] border border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => roughSheetInputRef.current?.click()}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-2xs">
                        <Camera className="w-4 h-4 stroke-[2.2]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13.5px] font-extrabold text-zinc-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors flex items-center gap-1.5">
                          <span className="truncate">Snap Handwritten Rough Sheet</span>
                          <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 leading-none">
                            New
                          </span>
                        </p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                          Pinpoints your exact broken step + matches 262k PYQs
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handleTrySampleRoughSheet}
                      disabled={sending}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.08] hover:bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer"
                    >
                      Try Sample →
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {starterChips.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendTutorQuery({ text: chip.prompt })}
                      className="group w-full text-left px-4 py-2.5 rounded-2xl bg-zinc-50 dark:bg-[#111420] hover:bg-zinc-100 dark:hover:bg-[#171b2b] border border-zinc-200/80 dark:border-white/[0.08] transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <span dir="auto" className="text-xs sm:text-[13.5px] font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {chip.label}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
                    </button>
                  ))}
                </div>

                {/* 1-Tap UP Heartland & Bharat Vernacular Trial Strip */}
                <div className="pt-1 flex flex-col items-center gap-2">
                  <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                    Try 1-tap regional PYQ doubt:
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {[
                      {
                        pill: "हिंदी",
                        lang: "Hindi" as TutorLanguage,
                        prompt: `मुझे ${targetExam} के प्रतिशत (Percentage) का 1 असली PYQ और 30-सेकंड शॉर्टकट ट्रिक हिंदी में समझाओ`,
                      },
                      {
                        pill: "भोजपुरी",
                        lang: "Bhojpuri" as TutorLanguage,
                        prompt: `रउआ ${targetExam} के लाभ-हानि (Profit & Loss) वाला 1 असली PYQ अउर 30-सेकंड शॉर्टकट ट्रिक भोजपुरी में बुझाईं`,
                      },
                      {
                        pill: "अवधी",
                        lang: "Awadhi" as TutorLanguage,
                        prompt: `${targetExam} के साधारण ब्याज (Simple Interest) के 1 असली PYQ अउर 30-सेकंड ट्रिक अवधी मा समुझाय देईं`,
                      },
                      {
                        pill: "اردو",
                        lang: "Urdu" as TutorLanguage,
                        prompt: `${targetExam} کے منافع اور نقصان (Profit & Loss) کا ایک اصلی PYQ اور 30 سیکنڈ شارٹ کٹ ٹرک اردو میں سمجھائیں`,
                      },
                    ].map((item) => (
                      <button
                        key={item.pill}
                        type="button"
                        onClick={() =>
                          sendTutorQuery({
                            text: item.prompt,
                            overrideLanguage: item.lang,
                          })
                        }
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer active:scale-95"
                      >
                        {item.pill}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-6 pb-2">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div
                        dir="auto"
                        className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm px-4 py-2.5 bg-zinc-900 dark:bg-emerald-600 text-white text-[14.5px] leading-relaxed space-y-2"
                      >
                        {msg.imagePreviewUrl && (
                          <img
                            src={msg.imagePreviewUrl}
                            alt="Uploaded rough sheet"
                            className="max-h-44 w-auto rounded-xl border border-white/20 object-contain bg-white"
                          />
                        )}
                        <div>{msg.content}</div>
                      </div>
                    </div>
                  );
                }

                const hasSources =
                  Array.isArray(msg.sources) && msg.sources.length > 0;
                const isSourcesOpen = Boolean(expandedSources[msg.id]);
                const isThisSpeaking = speakingMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className="w-full space-y-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.06] last:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                        <span>AI Tutor</span>
                      </span>

                      {hasSources ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSources((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {msg.sources!.length} Official PYQ
                            {msg.sources!.length > 1 ? "s" : ""}{" "}
                            {isSourcesOpen ? "▲" : "▾"}
                          </span>
                        </button>
                      ) : !msg.handoffCta &&
                        !(Array.isArray(msg.widgets) && msg.widgets.length > 0) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Concept Mode</span>
                        </span>
                      ) : null}
                    </div>

                    <AgentTraceBadge trace={msg.agentTrace} />

                    <AiMarkdown content={msg.content} />

                    {msg.handoffCta && (
                      <Link
                        href={msg.handoffCta.href}
                        className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14] border border-emerald-500/30 transition-all"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {msg.handoffCta.kind === "STUDY_PLAN" ? (
                            <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <BarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
                              {msg.handoffCta.title}
                            </p>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                              {msg.handoffCta.subtitle}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </Link>
                    )}

                    <AgentWidgetsList
                      widgets={msg.widgets}
                      activeUserId={activeUserId}
                      activeLanguage={language}
                      onRequestPracticeTopic={(topic) =>
                        sendTutorQuery({
                          text: `Give me 2 official PYQs on "${topic}" right now so I can practice this exact trap.`,
                          overrideMode: "PRACTICE",
                        })
                      }
                    />

                    {hasSources && (
                      <div className="pt-1 space-y-2">
                        {!isSourcesOpen ? (
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            {msg.sources!.slice(0, 3).map((src) => (
                              <Link
                                key={src.id}
                                href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                  src.chapterId
                                )}&exam=${encodeURIComponent(src.exam)}`}
                                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.05] hover:bg-emerald-500/10 border border-black/[0.06] dark:border-white/[0.08] text-[11px] text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
                              >
                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                  {src.year}
                                </span>
                                <span className="truncate max-w-[160px]">
                                  {src.chapter}
                                </span>
                                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1">
                            {msg.sources!.map((src, sIdx) => (
                              <div
                                key={src.id}
                                className="p-3 rounded-xl bg-zinc-50 dark:bg-[#111420] border border-zinc-200/80 dark:border-white/[0.08] space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                    PYQ #{sIdx + 1} • {src.year} • {src.chapter}
                                  </span>
                                  {src.correctAnswer &&
                                    src.correctAnswer.length <= 12 && (
                                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                        Key: {src.correctAnswer}
                                      </span>
                                    )}
                                </div>
                                <div className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-3">
                                  <MathText content={src.text} />
                                </div>
                                <div className="flex justify-end">
                                  <Link
                                    href={`/exam?type=chapter&chapterId=${encodeURIComponent(
                                      src.chapterId
                                    )}&exam=${encodeURIComponent(src.exam)}`}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                  >
                                    <span>Practice Chapter</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 1-Tap Personal Teacher Follow-Up Action Pills (non-quiz teaching turns) */}
                    {!msg.handoffCta &&
                      !(
                        Array.isArray(msg.widgets) &&
                        msg.widgets.some(
                          (w) =>
                            w.type === "INLINE_QUIZ" ||
                            w.type === "ROUGH_SHEET_FORENSICS" ||
                            w.type === "WORKFLOW_BRIEF" ||
                            w.type === "CAREER_EXAM_ADVISOR"
                        )
                      ) && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              sendTutorQuery({
                                text: "Give me 2 similar PYQs to solve right now so I can test myself.",
                                overrideMode: "PRACTICE",
                              })
                            }
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Target className="w-3 h-3 shrink-0" />
                            <span>🎯 Test me with 2 PYQs</span>
                          </button>

                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              sendTutorQuery({
                                text: "Explain this concept again more simply from zero basics with a base-100 analogy and warn me about the common exam trap.",
                                overrideMode: "TEACH",
                                teachingStyle: "BASICS_FIRST",
                              })
                            }
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200/70 dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-300 border border-black/[0.06] dark:border-white/[0.08] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <BookOpen className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>🪜 Simpler from basics</span>
                          </button>

                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              sendTutorQuery({
                                text: "Give me the fastest 20-second exam-hall topper shortcut or option-elimination trick for this.",
                                overrideMode: "TEACH",
                                teachingStyle: "FAST_SHORTCUT",
                              })
                            }
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200/70 dark:hover:bg-white/[0.1] text-zinc-700 dark:text-zinc-300 border border-black/[0.06] dark:border-white/[0.08] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Zap className="w-3 h-3 text-sky-500 shrink-0" />
                            <span>⚡ 20-sec exam trick</span>
                          </button>
                        </div>
                      )}

                    {/* Per-Message Vernacular Voice Bar + Feedback + Follow-up */}
                    {!msg.handoffCta && (
                      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg.id, msg.content)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                              isThisSpeaking
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                                : "bg-zinc-100 dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/35"
                            }`}
                          >
                            {isThisSpeaking ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                <span>Stop</span>
                                {(speakingProvider === "sarvam" ||
                                  speakingProvider === "gemini_neural") && (
                                  <span className="text-[9px] font-mono uppercase px-1 rounded bg-emerald-500/20">
                                    HD
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>

                          {isThisSpeaking && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextPace: 1 | 1.2 = speechPace === 1 ? 1.2 : 1;
                                setSpeechPace(nextPace);
                                handleSpeakMessage(msg.id, msg.content, {
                                  overridePace: nextPace,
                                });
                              }}
                              className="px-2 py-1 rounded-full text-[10px] font-mono font-bold bg-zinc-100 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 cursor-pointer"
                            >
                              {speechPace}x
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleFeedback(msg.id, "HELPFUL")}
                            aria-label="Helpful"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              msg.feedback === "HELPFUL"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFlagMenuFor((prev) =>
                                prev === msg.id ? null : msg.id
                              )
                            }
                            aria-label="Report issue"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              msg.feedback && msg.feedback !== "HELPFUL"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            sendTutorQuery({
                              text: "Give me 2 similar PYQs to solve right now so I can test myself.",
                              overrideMode: "PRACTICE",
                            })
                          }
                          disabled={sending}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                        >
                          <Target className="w-3 h-3" />
                          <span>Quiz me on this →</span>
                        </button>
                      </div>
                    )}

                    {openFlagMenuFor === msg.id && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ISSUE_REASONS.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleFeedback(msg.id, r.id)}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 cursor-pointer"
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && messages[messages.length - 1]?.role !== "assistant" && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  <span>Retrieving {targetExam} PYQs &amp; solving...</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                  <span>{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="font-bold px-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* 3. Always-Visible Voice-First Docked Bottom Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (voiceState === "idle") {
              sendTutorQuery({});
            }
          }}
          className="shrink-0 px-3 sm:px-5 pt-2 pb-2.5 bg-white dark:bg-[#060813] lg:dark:bg-[#10121C] border-t border-black/[0.06] dark:border-white/[0.06]"
        >
          {/* Mode Strip + Hands-Free Live Loop Toggle */}
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
              {MODE_OPTIONS.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-ai-tour={
                      m.id === "PRACTICE" ? "tutor-quiz-mode-btn" : undefined
                    }
                    onClick={() => setMode(m.id)}
                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[11px] border transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-emerald-500/12 dark:bg-emerald-500/18 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-bold"
                        : "bg-zinc-50 dark:bg-white/[0.04] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="sm:hidden">
                      {m.id === "TEACH" ? "Doubt" : "Quiz"}
                    </span>
                    <span className="hidden sm:inline">{m.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  stopActiveSpeech();
                  setSpeakingMsgId(null);
                  setOralVivaOpen(true);
                }}
                disabled={sending}
                title="Hands-free 5-PYQ spoken Oral Viva Examiner in 15 languages"
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[11px] border bg-emerald-500/10 hover:bg-emerald-500/18 border-emerald-500/35 text-emerald-800 dark:text-emerald-300 font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-3 h-3 shrink-0" />
                <span>Oral Viva</span>
                <span className="px-1 py-0.2 rounded text-[8.5px] font-mono uppercase bg-emerald-500/20">
                  New
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  sendTutorQuery({
                    text: `Check official admit card, exam date, and government notification updates for ${targetExam}`,
                  })
                }
                disabled={sending}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border bg-zinc-50 dark:bg-white/[0.04] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium transition-all cursor-pointer whitespace-nowrap"
              >
                <BellRing className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Exam Alerts</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {wakeStandby.supported && (
                <button
                  type="button"
                  onClick={() => setWakeWordEnabled((p) => !p)}
                  title='Hands-free wake phrase ("Hello Teacher" / "Hey Tutor" / "Namaste Guruji") — opens Live Voice'
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap ${
                    wakeWordEnabled
                      ? "bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-300"
                      : "bg-zinc-50 dark:bg-white/[0.04] border-zinc-200/80 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {wakeStandby.standbyListening && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping shrink-0" />
                  )}
                  <span>Wake {wakeWordEnabled ? "ON" : "OFF"}</span>
                </button>
              )}

              {quota && (
                <span className="hidden sm:inline text-[10px] font-mono text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                  {quota.remaining}/{quota.dailyLimit}
                </span>
              )}
            </div>
          </div>

          <input
            ref={roughSheetInputRef}
            type="file"
            accept="image/*"
            onChange={(e) =>
              void handleAttachRoughSheetFile(e.target.files?.[0])
            }
            className="hidden"
          />

          {attachedRoughImage && (
            <div className="mb-2 px-3 py-2 rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/35 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={attachedRoughImage}
                  alt="Rough sheet preview"
                  className="w-11 h-11 rounded-lg object-cover border border-emerald-500/30 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                    Rough-sheet photo attached
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Tap send (or add a note) to audit every handwritten line
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachedRoughImage(null)}
                aria-label="Remove attached rough sheet"
                className="w-7 h-7 rounded-full bg-black/[0.06] dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 flex items-center justify-center hover:opacity-80 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ChatGPT / Gemini Composer: 📷 Rough-Sheet Vision + 🎙️ Dictate-to-Text + ((•)) Full-Screen Live Voice Orb */}
          {dictation.state === "recording" ? (
            <div className="rounded-[24px] bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border border-emerald-500/40 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                  {dictation.bars.map((level, bIdx) => (
                    <span
                      key={bIdx}
                      style={{ height: `${Math.round(level * 16)}px` }}
                      className="w-1 rounded-full bg-emerald-500 transition-all duration-75"
                    />
                  ))}
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  0:{String(dictation.seconds).padStart(2, "0")}
                </span>
                <span className="text-xs text-zinc-700 dark:text-zinc-200 truncate">
                  {dictation.interimText
                    ? dictation.interimText
                    : "Dictating to text..."}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={dictation.cancelDictation}
                  aria-label="Cancel dictation"
                  className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={dictation.finishDictation}
                  aria-label="Insert dictated text"
                  title="Insert into text box"
                  className="w-8 h-8 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ) : dictation.state === "transcribing" ? (
            <div className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-emerald-500/35 px-4 py-2.5 flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
              <span className="truncate">Transcribing to text box...</span>
            </div>
          ) : (
            <div className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.1] focus-within:border-zinc-400 dark:focus-within:border-emerald-500/50 pl-2 pr-1.5 py-1.5 flex items-end gap-1.5 transition-colors">
              <button
                type="button"
                data-ai-tour="tutor-rough-sheet-btn"
                onClick={() => roughSheetInputRef.current?.click()}
                disabled={sending || compressingImage}
                aria-label="Snap or upload rough-sheet photo"
                title="Snap or upload handwritten rough sheet / book question (or paste Ctrl+V)"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95 ${
                  attachedRoughImage
                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    : "hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300"
                } disabled:opacity-40`}
              >
                {compressingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePasteRoughSheet}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendTutorQuery({});
                  }
                }}
                placeholder={
                  attachedRoughImage
                    ? "Optional: add a note (e.g. 'check my step 3' or 'Hindi mein samjhao')..."
                    : pinnedQuestion
                    ? "Ask your specific doubt on this PYQ..."
                    : mode === "PRACTICE"
                    ? `Make up to a 10-Q chapter or mixed quiz for ${targetExam} (e.g. "10-Q mixed quiz" or "8 Qs on Profit & Loss")...`
                    : activeLangConfig.placeholder
                }
                className="flex-1 min-w-0 bg-transparent resize-none max-h-28 py-1 text-[14px] sm:text-[14.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none leading-snug"
              />

              {/* 1. Mic = Voice-to-Text Dictation ONLY */}
              <button
                type="button"
                onClick={dictation.startDictation}
                disabled={sending}
                aria-label="Dictate voice to text"
                title="Dictate voice into text box"
                className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Mic className="w-4 h-4" />
              </button>

              {/* 2. Send (when input OR rough-sheet photo is ready) OR Live Voice Mode Orb */}
              {input.trim() || attachedRoughImage ? (
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Send message"
                  title="Send text message"
                  className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                </button>
              ) : (
                <button
                  type="button"
                  data-ai-tour="tutor-live-voice-btn"
                  onClick={() => setLiveVoiceOpen(true)}
                  disabled={sending}
                  aria-label="Open Live Voice Mode"
                  title="Live Voice Mode — talk back & forth naturally"
                  className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 hover:opacity-90 text-white dark:text-zinc-950 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <AudioLines className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </form>
      </section>

      {/* ── FULL-SCREEN HANDS-FREE VERNACULAR ORAL EXAMINER (5-PYQ VIVA) ── */}
      <OralExaminerOverlay
        isOpen={oralVivaOpen}
        onClose={() => setOralVivaOpen(false)}
        targetExam={targetExam}
        guestId={activeUserId}
        language={language}
        onLanguageChange={(nextLang) => syncLanguageState(nextLang, false)}
        topicOverride={pinnedQuestion?.chapter || initialTopic || undefined}
      />

      {/* ── FULL-SCREEN LIVE VOICE ORB (CHATGPT VOICE / GEMINI LIVE EXPERIENCE) ── */}
      <LiveVoiceOrbOverlay
        isOpen={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        domain="TUTOR"
        title="AI Tutor Live"
        targetExam={targetExam}
        questionId={pinnedQuestion?.id}
        contextData={pinnedQuestion ? pinnedQuestion.text : ""}
        guestId={activeUserId}
        language={language}
        onLanguageChange={(nextLang) => syncLanguageState(nextLang, false)}
        onTurnCompleted={({ userText, assistantSpokenText }) => {
          setMessages((prev) => [
            ...prev,
            { id: `vu-${Date.now()}`, role: "user", content: userText },
            {
              id: `va-${Date.now() + 1}`,
              role: "assistant",
              content: assistantSpokenText,
            },
          ]);
        }}
      />

      {/* ── PORTALED SLIDE-OVER HISTORY DRAWER (SHARED ON MOBILE & DESKTOP) ── */}
      {mounted &&
        historyOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex">
            <div
              onClick={() => setHistoryOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              aria-hidden="true"
            />
            <aside
              aria-label="Chat History Drawer"
              className="relative w-72 max-w-[84vw] h-[100dvh] bg-white dark:bg-[#0d101b] border-r border-zinc-200 dark:border-white/10 p-4 flex flex-col z-10 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-white/10">
                <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-500" />
                  <span>Recent Doubts</span>
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                className="mt-3 w-full py-2.5 px-3 rounded-xl bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Doubt</span>
              </button>

              <div className="mt-3 flex-1 min-h-0 overflow-y-auto space-y-1.5">
                {conversations.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-8">
                    No saved doubt threads yet.
                  </p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleLoadConversation(c.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        c.id === conversationId
                          ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-300"
                          : "border-zinc-200/70 dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <p className="text-xs font-semibold truncate">{c.title}</p>
                      <p className="text-[10px] font-mono text-zinc-400 mt-0.5">
                        {c.mode === "PRACTICE" ? "Quiz" : "Doubt"} • {c.language}
                      </p>
                    </button>
                  ))
                )}
              </div>

              <div className="pt-3 mt-2 border-t border-zinc-200 dark:border-white/10 space-y-2">
                {quota && (
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    <span>Daily AI Quota</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {quota.remaining}/{quota.dailyLimit} left
                    </span>
                  </div>
                )}
                <Link
                  href="/ai-evals"
                  onClick={() => setHistoryOpen(false)}
                  className="w-full py-2 px-2.5 rounded-xl bg-zinc-100 dark:bg-white/[0.05] hover:bg-emerald-500/12 border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Live AI Evals &amp; Cost</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                </Link>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function AiTutorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
          Loading AI Tutor...
        </div>
      }
    >
      <TutorWorkspaceInner />
    </Suspense>
  );
}
