"use client";

import React, { useEffect, useRef, useState } from "react";
import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from "@google/genai";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Send,
  Sparkles,
  Loader2,
  Radio,
} from "lucide-react";
import { AppleBadge, AppleButton, AppleCard } from "@/components/ui";
import AiMarkdown from "@/components/ai/AiMarkdown";
import { getVernacularLanguageMeta, type PracticeLanguageCode } from "@/lib/vernacularLanguages";
import { triggerHaptic } from "@/lib/haptics";

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript?: string }> & { isFinal?: boolean }>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

type WindowWithSpeechAndAudio = Window &
  typeof globalThis & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

export interface RealtimeVoiceMicProps {
  question: {
    id: string;
    text: string;
    correctAnswer?: string;
    year?: number;
    chapter?: { name?: string } | string;
    subject?: { name?: string };
  };
  options: string[];
  selectedOption: string | null;
  examTitle: string;
  language: PracticeLanguageCode;
  paperMode?: boolean;
  userId?: string | null;
  sidebarCollapsed?: boolean;
}

interface VoiceChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  pending?: boolean;
}

function floatTo16BitPcmBase64(input: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  let samples = input;
  if (inputSampleRate !== targetRate && inputSampleRate > targetRate) {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.floor(input.length / ratio);
    const downsampled = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      downsampled[i] = input[Math.floor(i * ratio)];
    }
    samples = downsampled;
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function decodeBase64Pcm24kToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const numSamples = Math.floor(bytes.byteLength / 2);
  const floats = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

export default function RealtimeVoiceMic({
  question,
  options,
  selectedOption,
  examTitle,
  language,
  paperMode = false,
  userId,
  sidebarCollapsed = false,
}: RealtimeVoiceMicProps) {
  const langMeta = getVernacularLanguageMeta(language);

  const [isOpen, setIsOpen] = useState(false);
  const [engineMode, setEngineMode] = useState<"idle" | "connecting" | "live" | "speech">("idle");
  const [isMicActive, setIsMicActive] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isMutedOutput, setIsMutedOutput] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState<string>("");
  const [textDraft, setTextDraft] = useState("");
  const [turns, setTurns] = useState<VoiceChatTurn[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  // Refs for Live WebSocket + WebAudio
  const liveSessionRef = useRef<Session | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const mutedOutputRef = useRef(isMutedOutput);

  useEffect(() => {
    mutedOutputRef.current = isMutedOutput;
  }, [isMutedOutput]);

  useEffect(() => {
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns, isThinking]);

  const stopPlaybackQueue = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current = [];
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setIsAiSpeaking(false);
  };

  const cleanupAllAudioAndSockets = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {}
    recognitionRef.current = null;

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }

    if (captureCtxRef.current) {
      try {
        captureCtxRef.current.close();
      } catch {}
      captureCtxRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (liveSessionRef.current) {
      try {
        liveSessionRef.current.close();
      } catch {}
      liveSessionRef.current = null;
    }

    stopPlaybackQueue();
    setIsMicActive(false);
    setMicLevel(0);
    setEngineMode("idle");
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
        } catch {}
      }
      if (captureCtxRef.current) {
        try {
          captureCtxRef.current.close();
        } catch {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (liveSessionRef.current) {
        try {
          liveSessionRef.current.close();
        } catch {}
      }
      if (playbackCtxRef.current) {
        try {
          playbackCtxRef.current.close();
        } catch {}
      }
    };
  }, []);

  const enqueuePcmAudio = (base64Pcm: string) => {
    if (mutedOutputRef.current || typeof window === "undefined") return;
    try {
      if (!playbackCtxRef.current || playbackCtxRef.current.state === "closed") {
        const win = window as WindowWithSpeechAndAudio;
        const AudioCtx = win.AudioContext || win.webkitAudioContext;
        if (!AudioCtx) return;
        playbackCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
      }
      const ctx = playbackCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const floats = decodeBase64Pcm24kToFloat32(base64Pcm);
      if (floats.length === 0) return;

      const audioBuffer = ctx.createBuffer(1, floats.length, 24000);
      audioBuffer.copyToChannel(new Float32Array(floats), 0);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
      src.start(startAt);
      nextPlayTimeRef.current = startAt + audioBuffer.duration;
      setIsAiSpeaking(true);

      activeSourcesRef.current.push(src);
      src.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
        if (activeSourcesRef.current.length === 0) {
          setIsAiSpeaking(false);
        }
      };
    } catch (err) {
      console.warn("[RealtimeVoiceMic] Audio playback error:", err);
    }
  };

  const speakWithBrowserTts = (text: string) => {
    if (mutedOutputRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const plain = text
        .replace(/\$\$[\s\S]*?\$\$/g, " ")
        .replace(/\$[^$]*\$/g, " ")
        .replace(/[*_`#>]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 800);
      if (!plain) return;

      const utter = new SpeechSynthesisUtterance(plain);
      utter.lang = langMeta.speechLocale;
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === langMeta.speechLocale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langMeta.speechLocale.split("-")[0]));
      if (matchedVoice) utter.voice = matchedVoice;
      utter.rate = 1.0;

      utter.onstart = () => setIsAiSpeaking(true);
      utter.onend = () => setIsAiSpeaking(false);
      utter.onerror = () => setIsAiSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const upsertTranscriptTurn = (role: "user" | "assistant", chunk: string, isFinal: boolean) => {
    const clean = chunk.trim();
    if (!clean) return;
    setTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && last.pending) {
        const nextText = isFinal
          ? `${last.text} ${clean}`.trim()
          : `${last.text} ${clean}`.trim();
        return [
          ...prev.slice(0, -1),
          { ...last, text: nextText, pending: !isFinal },
        ];
      }
      return [
        ...prev,
        {
          id: `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: clean,
          pending: !isFinal,
        },
      ];
    });
  };

  const finalizePendingTurn = (role: "user" | "assistant") => {
    setTurns((prev) =>
      prev.map((t, idx) =>
        idx === prev.length - 1 && t.role === role && t.pending
          ? { ...t, pending: false }
          : t
      )
    );
  };

  const sendViaTutorFallback = async (messageText: string, speakOut = true) => {
    const clean = messageText.trim();
    if (!clean) return;

    setTurns((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: "user", text: clean },
    ]);
    setIsThinking(true);
    setLiveStatusText(`Thinking in ${langMeta.nativeName}...`);

    try {
      const chapterName =
        typeof question.chapter === "string"
          ? question.chapter
          : question.chapter?.name || "Practice";

      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(userId ? { "x-guest-uid": userId } : {}),
        },
        body: JSON.stringify({
          message: clean,
          mode: "EXPLAIN_PYQ",
          language: langMeta.code,
          targetExam: examTitle,
          conversationId,
          guestId: userId || undefined,
          studentAnswer: selectedOption || undefined,
          inlineQuestion: {
            id: question.id,
            text: question.text,
            chapter: chapterName,
            subject: question.subject?.name || "General",
            exam: examTitle,
            year: question.year,
            correctAnswer: question.correctAnswer || "",
            options: options.map((opt, idx) => ({
              label: ["A", "B", "C", "D", "E"][idx] || String(idx + 1),
              text: opt,
            })),
          },
        }),
      });

      const json = await res.json();
      if (json.success && json.answer) {
        if (json.conversationId) setConversationId(json.conversationId);
        setTurns((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: "assistant", text: json.answer },
        ]);
        setLiveStatusText(`Answered in ${langMeta.nativeName}`);
        if (speakOut) speakWithBrowserTts(json.answer);
      } else {
        setTurns((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: "assistant",
            text: json.error || "Could not get AI response right now. Please try again.",
          },
        ]);
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          text: "Network error while contacting AI Voice Mentor.",
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const startSpeechRecognitionFallback = () => {
    if (typeof window === "undefined") return;
    const win = window as WindowWithSpeechAndAudio;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setEngineMode("speech");
      setIsMicActive(false);
      setLiveStatusText(`Browser mic speech unavailable — type below in ${langMeta.nativeName}`);
      return;
    }

    stopPlaybackQueue();
    try {
      recognitionRef.current?.stop?.();
    } catch {}

    const recognition = new SpeechRec();
    recognition.lang = langMeta.speechLocale;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalSpoken = "";

    recognition.onstart = () => {
      setEngineMode("speech");
      setIsMicActive(true);
      setLiveStatusText(`Listening in ${langMeta.nativeName}...`);
    };

    recognition.onresult = (event: SpeechRecognitionResultEventLike) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalSpoken += ` ${transcript}`;
        } else {
          interim += transcript;
        }
      }
      if (interim.trim()) {
        setLiveStatusText(`"${interim.trim()}"`);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setIsMicActive(false);
      if (event?.error === "not-allowed") {
        setLiveStatusText("Microphone permission denied. Enable mic or type below.");
      } else {
        setLiveStatusText(`Tap mic to speak in ${langMeta.nativeName}`);
      }
    };

    recognition.onend = () => {
      setIsMicActive(false);
      const query = finalSpoken.trim();
      if (query) {
        sendViaTutorFallback(query, true);
      } else {
        setLiveStatusText(`Tap mic to speak in ${langMeta.nativeName}`);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsMicActive(false);
    }
  };

  const startLiveAudioSession = async () => {
    setIsOpen(true);
    if (engineMode === "live" && liveSessionRef.current) {
      // Toggle mic mute/unmute
      if (isMicActive) {
        mediaStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
        setIsMicActive(false);
        setLiveStatusText("Mic paused (tap to resume)");
      } else {
        mediaStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = true));
        setIsMicActive(true);
        setLiveStatusText(`Live in ${langMeta.nativeName} — speak anytime`);
      }
      return;
    }

    if (engineMode === "speech") {
      if (isMicActive) {
        try {
          recognitionRef.current?.stop?.();
        } catch {}
        setIsMicActive(false);
      } else {
        startSpeechRecognitionFallback();
      }
      return;
    }

    setEngineMode("connecting");
    setLiveStatusText(`Connecting realtime ${langMeta.nativeName} voice...`);

    try {
      // 1. Request microphone first on direct user gesture
      if (!navigator.mediaDevices?.getUserMedia) {
        startSpeechRecognitionFallback();
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      // 2. Fetch ephemeral Live token from server
      const tokenRes = await fetch("/api/ai/live-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: langMeta.code,
          examTitle,
          questionText: question.text,
          options,
          studentAnswer: selectedOption,
          correctAnswer: question.correctAnswer,
        }),
      });
      const tokenJson = await tokenRes.json();

      if (!tokenJson.success || !tokenJson.token || tokenJson.fallbackOnly) {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        startSpeechRecognitionFallback();
        return;
      }

      const ai = new GoogleGenAI({
        apiKey: tokenJson.token,
        httpOptions: { apiVersion: "v1alpha" },
      });

      const session = await ai.live.connect({
        model: tokenJson.model || "gemini-live-2.5-flash-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: tokenJson.systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setEngineMode("live");
            setIsMicActive(true);
            setLiveStatusText(`Live in ${langMeta.nativeName} — speak naturally`);
          },
          onmessage: (msg: LiveServerMessage) => {
            const sc = msg.serverContent;
            if (!sc) return;

            if (sc.interrupted) {
              stopPlaybackQueue();
            }

            if (sc.inputTranscription?.text) {
              upsertTranscriptTurn("user", sc.inputTranscription.text, false);
            }
            if (sc.outputTranscription?.text) {
              finalizePendingTurn("user");
              upsertTranscriptTurn("assistant", sc.outputTranscription.text, false);
            }

            const parts = sc.modelTurn?.parts;
            if (Array.isArray(parts)) {
              for (const part of parts) {
                if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/")) {
                  enqueuePcmAudio(part.inlineData.data);
                }
              }
            }

            if (sc.turnComplete) {
              finalizePendingTurn("user");
              finalizePendingTurn("assistant");
            }
          },
          onerror: () => {
            cleanupAllAudioAndSockets();
            startSpeechRecognitionFallback();
          },
          onclose: () => {
            setIsMicActive(false);
            setEngineMode((prev) => (prev === "live" ? "idle" : prev));
          },
        },
      });

      liveSessionRef.current = session;

      // 3. Stream PCM16 16kHz microphone audio over WebSocket
      const win = window as WindowWithSpeechAndAudio;
      const AudioCtx = win.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) {
        cleanupAllAudioAndSockets();
        startSpeechRecognitionFallback();
        return;
      }
      const captureCtx = new AudioCtx();
      captureCtxRef.current = captureCtx;
      const source = captureCtx.createMediaStreamSource(stream);
      const processor = captureCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (ev: AudioProcessingEvent) => {
        if (!liveSessionRef.current) return;
        const trackEnabled = mediaStreamRef.current?.getAudioTracks()[0]?.enabled ?? false;
        if (!trackEnabled) return;

        const input = ev.inputBuffer.getChannelData(0);
        // Compute quick visual RMS level
        let sum = 0;
        for (let i = 0; i < input.length; i += 8) {
          sum += input[i] * input[i];
        }
        const rms = Math.sqrt(sum / Math.max(1, input.length / 8));
        setMicLevel(Math.min(1, rms * 5));

        const b64 = floatTo16BitPcmBase64(input, captureCtx.sampleRate);
        try {
          liveSessionRef.current.sendRealtimeInput({
            media: {
              data: b64,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch {}
      };

      source.connect(processor);
      processor.connect(captureCtx.destination);
    } catch (err) {
      console.warn("[RealtimeVoiceMic] Live connect fallback:", err);
      cleanupAllAudioAndSockets();
      startSpeechRecognitionFallback();
    }
  };

  const handleSendText = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const message = (overridePrompt ?? textDraft).trim();
    if (!message) return;
    if (!overridePrompt) setTextDraft("");
    triggerHaptic("light");

    if (engineMode === "live" && liveSessionRef.current) {
      setTurns((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: "user", text: message },
      ]);
      try {
        liveSessionRef.current.sendClientContent({
          turns: [{ role: "user", parts: [{ text: message }] }],
          turnComplete: true,
        });
        return;
      } catch {
        // Fall through to HTTP tutor fallback if live socket dropped
      }
    }

    await sendViaTutorFallback(message, true);
  };

  const quickPrompts = [
    {
      label: "Explain Question",
      prompt: `Explain this question step-by-step in ${langMeta.englishName} with a quick shortcut.`,
    },
    {
      label: "Give Hint",
      prompt: `Give me a short hint without revealing the final answer in ${langMeta.englishName}.`,
    },
    ...(selectedOption
      ? [
          {
            label: "Check My Answer",
            prompt: `I selected "${selectedOption}". Check if I'm right and explain why in ${langMeta.englishName}.`,
          },
        ]
      : []),
  ];

  return (
    <div
      data-no-swipe="true"
      className={`fixed bottom-[4.75rem] right-3 sm:right-6 ${
        sidebarCollapsed ? "lg:right-[4.75rem]" : "lg:right-[21.5rem]"
      } z-40 flex flex-col items-end gap-2.5 transition-all duration-200`}
    >
      {/* Expanded Realtime Voice Mentor Popover near Question */}
      {isOpen && (
        <AppleCard
          variant="glass"
          padding="none"
          className={`w-[calc(100vw-1.5rem)] sm:w-[370px] max-h-[65vh] flex flex-col shadow-2xl border ${
            paperMode
              ? "bg-white/95 border-zinc-200 text-zinc-900"
              : "bg-[#11131C]/95 border-white/[0.14] text-zinc-100"
          }`}
        >
          {/* Header */}
          <div
            className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
              paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.03] border-white/[0.08]"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  isMicActive
                    ? "bg-emerald-500 text-zinc-950 animate-pulse"
                    : "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold truncate">Realtime Voice Mentor</span>
                  <AppleBadge variant="emerald" size="sm">
                    {langMeta.nativeName}
                  </AppleBadge>
                </div>
                <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                  {liveStatusText || `Ready to chat in ${langMeta.englishName}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !isMutedOutput;
                  setIsMutedOutput(next);
                  if (next) stopPlaybackQueue();
                }}
                title={isMutedOutput ? "Unmute AI Voice" : "Mute AI Voice"}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  paperMode
                    ? "text-zinc-600 hover:bg-zinc-200"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                {isMutedOutput ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  cleanupAllAudioAndSockets();
                  setIsOpen(false);
                }}
                aria-label="Close voice mentor"
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  paperMode
                    ? "text-zinc-500 hover:bg-zinc-200"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Chips */}
          <div
            className={`px-3 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${
              paperMode ? "border-zinc-200/80" : "border-white/[0.06]"
            }`}
          >
            {quickPrompts.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={isThinking}
                onClick={() => handleSendText(undefined, qp.prompt)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap transition-all cursor-pointer active:scale-95 ${
                  paperMode
                    ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200"
                    : "bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border-white/[0.1]"
                }`}
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Live Transcript / Chat Feed */}
          <div
            ref={chatScrollRef}
            className="flex-1 min-h-[150px] max-h-[260px] overflow-y-auto p-3 space-y-2.5 custom-scrollbar"
          >
            {turns.length === 0 ? (
              <div className="py-5 text-center space-y-2">
                <Sparkles className="w-5 h-5 text-emerald-500 mx-auto" />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Tap the mic below and ask anything about this question in{" "}
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {langMeta.nativeName}
                  </span>
                  .
                </p>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      turn.role === "user"
                        ? "bg-emerald-500 text-zinc-950 font-semibold rounded-br-sm"
                        : paperMode
                        ? "bg-zinc-100 text-zinc-900 border border-zinc-200 rounded-bl-sm"
                        : "bg-white/[0.06] text-zinc-100 border border-white/[0.08] rounded-bl-sm"
                    }`}
                  >
                    {turn.role === "user" ? (
                      <span>{turn.text}</span>
                    ) : (
                      <AiMarkdown content={turn.text} />
                    )}
                  </div>
                </div>
              ))
            )}
            {isThinking && (
              <div className="flex items-center gap-2 text-[11px] text-emerald-500 font-mono px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Preparing reply in {langMeta.nativeName}...</span>
              </div>
            )}
          </div>

          {/* Mic + Input Bar */}
          <div
            className={`p-2.5 border-t space-y-2 shrink-0 ${
              paperMode ? "bg-zinc-50 border-zinc-200" : "bg-black/35 border-white/[0.08]"
            }`}
          >
            <div className="flex items-center gap-2">
              <AppleButton
                type="button"
                variant={isMicActive ? "danger" : "emerald"}
                size="sm"
                onClick={() => {
                  triggerHaptic("medium");
                  startLiveAudioSession();
                }}
                icon={
                  engineMode === "connecting" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isMicActive ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )
                }
                className="rounded-full shrink-0 min-h-[38px]"
              >
                {engineMode === "connecting"
                  ? "Connecting"
                  : isMicActive
                  ? "Mute Mic"
                  : engineMode === "live"
                  ? "Resume Mic"
                  : `Talk (${langMeta.shortLabel})`}
              </AppleButton>

              {isAiSpeaking && (
                <button
                  type="button"
                  onClick={stopPlaybackQueue}
                  className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 cursor-pointer shrink-0"
                >
                  Stop Audio
                </button>
              )}

              {isMicActive && (
                <div className="flex items-center gap-0.5 ml-auto pr-1" aria-hidden="true">
                  {[0.3, 0.7, 1, 0.6].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-emerald-500 transition-all duration-75"
                      style={{
                        height: `${Math.max(5, Math.round(6 + micLevel * mult * 16))}px`,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={(e) => handleSendText(e)} className="flex items-center gap-1.5">
              <input
                type="text"
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder={`Ask doubt in ${langMeta.nativeName}...`}
                className={`flex-1 min-w-0 text-xs px-3 py-2 rounded-xl border outline-none transition-colors ${
                  paperMode
                    ? "bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500"
                    : "bg-[#0B0D16] border-white/[0.12] text-white placeholder:text-zinc-500 focus:border-emerald-500"
                }`}
              />
              <button
                type="submit"
                disabled={!textDraft.trim() || isThinking}
                aria-label="Send doubt"
                className="w-9 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 flex items-center justify-center shrink-0 cursor-pointer transition-all"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </AppleCard>
      )}

      {/* Floating Mic Pill anchored near the Question */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic("light");
          if (!isOpen) {
            setIsOpen(true);
            startLiveAudioSession();
          } else {
            setIsOpen(false);
          }
        }}
        title={`Realtime AI Voice Mentor (${langMeta.nativeName})`}
        className={`group relative flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-full border shadow-lg backdrop-blur-xl transition-all cursor-pointer active:scale-95 ${
          isMicActive
            ? "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-emerald-500/30 font-bold"
            : paperMode
            ? "bg-white/95 hover:bg-emerald-50 text-zinc-900 border-zinc-300 shadow-zinc-900/10"
            : "bg-[#141724]/95 hover:bg-[#1a1f32] text-white border-emerald-500/35 shadow-black/50"
        }`}
      >
        {isMicActive && (
          <span className="absolute inset-0 rounded-full bg-emerald-400/35 animate-ping pointer-events-none" />
        )}
        <span
          className={`relative w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            isMicActive
              ? "bg-zinc-950/15 text-zinc-950"
              : "bg-emerald-500/15 text-emerald-500"
          }`}
        >
          {isMicActive ? <Mic className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
        </span>
        <span className="relative text-xs font-bold tracking-tight whitespace-nowrap">
          {isMicActive ? `Live • ${langMeta.shortLabel}` : `Ask Mic • ${langMeta.shortLabel}`}
        </span>
      </button>
    </div>
  );
}
