"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Mic,
  MicOff,
  X,
  Globe,
  Volume2,
  RotateCcw,
  Lightbulb,
  SkipForward,
  CheckCircle2,
  XCircle,
  Flame,
  Loader2,
  Sparkles,
} from "lucide-react";
import MathText from "@/components/MathText";
import {
  INDIC_LANGUAGES,
  getLanguageConfig,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";
import {
  getExamTopicMasterySummary,
  getSpacedReviewBadgeMeta,
  getSpacedReviewMap,
  recordObservedTopicAttempt,
  recordSpacedReviewOutcome,
} from "@/lib/learningEngine";
import { getQuestionMarkingScheme } from "@/lib/analytics/examBenchmarks";
import { submitExamAttempt } from "@/actions/exam";
import type { OralVivaQuestionItem } from "@/app/api/ai/oral-examiner/route";

type VivaPhase =
  | "loading_deck"
  | "speaking"
  | "listening"
  | "grading"
  | "standby"
  | "paused"
  | "completed";

interface QuestionOutcome {
  questionId: string;
  isCorrect: boolean;
  verdict: "CORRECT" | "WRONG" | "SKIP";
  matchedOption: string | null;
  officialLetter: string;
  feedbackText: string;
  timeSpentSec: number;
}

function encodeMono16kWav(chunks: Float32Array[], inputSampleRate: number): Blob {
  let totalSamples = 0;
  for (const c of chunks) totalSamples += c.length;
  const merged = new Float32Array(totalSamples);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = inputSampleRate > 0 ? inputSampleRate / targetRate : 1;
  const outLength = Math.max(1, Math.round(merged.length / ratio));
  const pcm16 = new Int16Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(merged.length - 1, Math.round(i * ratio));
    const s = Math.max(-1, Math.min(1, merged[srcIdx]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const buffer = new ArrayBuffer(44 + pcm16.length * 2);
  const view = new DataView(buffer);
  const writeAscii = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + pcm16.length * 2, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, pcm16.length * 2, true);
  for (let i = 0; i < pcm16.length; i++) {
    view.setInt16(44 + i * 2, pcm16[i], true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export interface OralExaminerOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  targetExam?: string;
  guestId?: string | null;
  language?: TutorLanguage;
  onLanguageChange?: (lang: TutorLanguage) => void;
  /** Optional priority mistake/due question IDs (e.g. from /revision) */
  priorityQuestionIds?: string[];
  /** Optional topic focus override */
  topicOverride?: string;
  /** Optional callback fired when Leitner spaced-review state updates */
  onReviewUpdated?: () => void;
}

export default function OralExaminerOverlay({
  isOpen,
  onClose,
  targetExam = "SSC CGL (Tier 1)",
  guestId,
  language: propLanguage,
  onLanguageChange,
  priorityQuestionIds,
  topicOverride,
  onReviewUpdated,
}: OralExaminerOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [language, setLanguage] = useState<TutorLanguage>(
    propLanguage || "English"
  );
  const [phase, setPhase] = useState<VivaPhase>("loading_deck");
  const [muted, setMuted] = useState(false);
  const [levels, setLevels] = useState<number[]>([0.24, 0.4, 0.62, 0.4, 0.24]);
  const [speechProvider, setSpeechProvider] =
    useState<SpeechProviderType | null>(null);

  const [examLabel, setExamLabel] = useState<string>(targetExam);
  const [questions, setQuestions] = useState<OralVivaQuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [outcomes, setOutcomes] = useState<Record<string, QuestionOutcome>>({});
  const [streak, setStreak] = useState<number>(0);
  const [liveBanner, setLiveBanner] = useState<string>("");
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [attemptSaved, setAttemptSaved] = useState<boolean>(false);

  const isOpenRef = useRef(isOpen);
  const mutedRef = useRef(false);
  const langRef = useRef<TutorLanguage>(language);
  const questionsRef = useRef<OralVivaQuestionItem[]>([]);
  const indexRef = useRef<number>(0);
  const outcomesRef = useRef<Record<string, QuestionOutcome>>({});
  const questionStartedAtRef = useRef<number>(Date.now());
  const sessionStartedAtRef = useRef<number>(Date.now());
  const sessionTokenRef = useRef<number>(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const pcmProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bargeSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const bargeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelCaptureRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (propLanguage) {
      setLanguage(propLanguage);
      langRef.current = propLanguage;
    } else {
      const saved = getSavedTutorLanguage();
      setLanguage(saved);
      langRef.current = saved;
    }
  }, [propLanguage, isOpen]);

  const resolveActorGuestId = useCallback(() => {
    return (
      guestId ||
      (typeof window !== "undefined"
        ? localStorage.getItem("pp_guest_uid")
        : null)
    );
  }, [guestId]);

  // Keep ONE persistent unlocked AudioContext + MediaStream across all 5 Viva questions!
  // In Safari macOS/iOS, destroying & recreating AudioContext 10s after a click (after TTS ends)
  // starts the new AudioContext in "suspended" state (returning rms = 0 forever!).
  const ensurePersistentMicHardware = useCallback(async (): Promise<{
    stream: MediaStream;
    ctx: AudioContext | null;
  } | null> => {
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return null;
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        try {
          audioCtxRef.current = new AudioCtx();
        } catch {}
      }
      if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => {});
      }
    }

    const existingStream = streamRef.current;
    const hasLiveTrack = existingStream
      ?.getAudioTracks()
      .some((t) => t.readyState === "live" && t.enabled);

    if (existingStream && hasLiveTrack) {
      return { stream: existingStream, ctx: audioCtxRef.current };
    }

    const freshStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    streamRef.current = freshStream;
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return { stream: freshStream, ctx: audioCtxRef.current };
  }, []);

  const stopBargeInMonitor = useCallback(() => {
    if (bargeTimerRef.current) {
      clearInterval(bargeTimerRef.current);
      bargeTimerRef.current = null;
    }
    if (bargeSourceRef.current) {
      try {
        bargeSourceRef.current.disconnect();
      } catch {}
      bargeSourceRef.current = null;
    }
  }, []);

  const stopCaptureHardware = useCallback(() => {
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (pcmProcessorRef.current) {
      try {
        pcmProcessorRef.current.disconnect();
        pcmProcessorRef.current.onaudioprocess = null;
      } catch {}
      pcmProcessorRef.current = null;
    }
    if (vadSourceRef.current) {
      try {
        vadSourceRef.current.disconnect();
      } catch {}
      vadSourceRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    recorderRef.current = null;
  }, []);

  const releaseAllMicHardware = useCallback(() => {
    stopBargeInMonitor();
    stopCaptureHardware();
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      streamRef.current = null;
    }
  }, [stopBargeInMonitor, stopCaptureHardware]);

  const shutdownAll = useCallback(
    (releaseMic = false) => {
      cancelCaptureRef.current = true;
      stopActiveSpeech();
      stopBargeInMonitor();
      stopCaptureHardware();
      if (releaseMic) {
        releaseAllMicHardware();
      }
      setSpeechProvider(null);
    },
    [releaseAllMicHardware, stopBargeInMonitor, stopCaptureHardware]
  );

  const startBargeInMonitor = useCallback(
    async (onUserInterrupted: () => void) => {
      if (mutedRef.current || !isOpenRef.current) return;
      stopBargeInMonitor();
      try {
        const hw = await ensurePersistentMicHardware();
        if (!hw || !hw.ctx || !isOpenRef.current || mutedRef.current) return;

        void hw.ctx.resume().catch(() => {});
        const src = hw.ctx.createMediaStreamSource(hw.stream);
        bargeSourceRef.current = src;
        const analyser = hw.ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        let loudFrames = 0;

        bargeTimerRef.current = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          let sq = 0;
          for (let i = 0; i < buf.length; i++) {
            sq += buf[i] * buf[i];
          }
          const rms = Math.sqrt(sq / buf.length);
          if (rms > 0.085) {
            loudFrames += 1;
            if (loudFrames >= 5) {
              stopBargeInMonitor();
              onUserInterrupted();
            }
          } else {
            loudFrames = Math.max(0, loudFrames - 1);
          }
        }, 80);
      } catch {
        // Tap on orb always works as instant interrupt
      }
    },
    [ensurePersistentMicHardware, stopBargeInMonitor]
  );

  const persistCompletedVivaAttempt = useCallback(
    async (
      finalDeck: OralVivaQuestionItem[],
      finalOutcomes: Record<string, QuestionOutcome>,
      resolvedExam: string
    ) => {
      const uid = resolveActorGuestId();
      if (!uid || finalDeck.length === 0) return;
      try {
        const totalSecs = Math.max(
          finalDeck.length * 6,
          Math.round((Date.now() - sessionStartedAtRef.current) / 1000)
        );
        const scheme = getQuestionMarkingScheme(resolvedExam);
        let netScore = 0;
        const payload = finalDeck.map((q) => {
          const out = finalOutcomes[q.id];
          const pickedOpt = out?.matchedOption
            ? q.optionsEn.find((o) => o.label === out.matchedOption)?.text ||
              out.matchedOption
            : null;
          const isCorr = Boolean(out?.isCorrect);
          if (isCorr) netScore += scheme.posMarks;
          else if (pickedOpt) netScore -= scheme.negMarks;

          return {
            questionId: q.id,
            selectedOption: pickedOpt,
            isCorrect: isCorr,
            timeSpent: out?.timeSpentSec || 15,
            visits: 1,
            swaps: 0,
          };
        });

        await submitExamAttempt(
          uid,
          `${resolvedExam} • Vernacular Oral Viva`,
          payload,
          totalSecs,
          Math.round(netScore * 100) / 100
        );
        setAttemptSaved(true);
      } catch {
        // Non-blocking telemetry persistence
      }
    },
    [resolveActorGuestId]
  );

  // Forward reference for mutual recursion between speak -> listen -> evaluate -> speak
  const startListeningRef = useRef<() => void>(() => {});

  const speakAndThen = useCallback(
    async (
      text: string,
      speakLang: TutorLanguage,
      afterSpeak: "listen" | "complete",
      token: number
    ) => {
      if (!isOpenRef.current || token !== sessionTokenRef.current) return;
      stopActiveSpeech();
      stopBargeInMonitor();
      stopCaptureHardware();
      setPhase("speaking");

      let interrupted = false;
      if (afterSpeak === "listen" && !mutedRef.current) {
        void startBargeInMonitor(() => {
          if (token !== sessionTokenRef.current) return;
          interrupted = true;
          stopActiveSpeech();
          setSpeechProvider(null);
          startListeningRef.current();
        });
      }

      await speakVernacularText({
        text,
        language: speakLang,
        guestId: resolveActorGuestId(),
        onStart: (prov) => setSpeechProvider(prov),
        onEnd: () => {
          stopBargeInMonitor();
          setSpeechProvider(null);
          if (
            interrupted ||
            !isOpenRef.current ||
            token !== sessionTokenRef.current
          ) {
            return;
          }
          if (afterSpeak === "complete") {
            setPhase("completed");
            return;
          }
          if (!mutedRef.current) {
            setTimeout(() => {
              if (
                isOpenRef.current &&
                !mutedRef.current &&
                token === sessionTokenRef.current
              ) {
                startListeningRef.current();
              }
            }, 220);
          } else {
            setPhase("paused");
          }
        },
      });
    },
    [
      resolveActorGuestId,
      startBargeInMonitor,
      stopBargeInMonitor,
      stopCaptureHardware,
    ]
  );

  const submitStudentUtterance = useCallback(
    async (utterance: string) => {
      const token = sessionTokenRef.current;
      const deck = questionsRef.current;
      const idx = indexRef.current;
      const activeQ = deck[idx];
      if (!activeQ || !isOpenRef.current) return;

      cancelCaptureRef.current = true;
      stopActiveSpeech();
      stopBargeInMonitor();
      stopCaptureHardware();
      setErrorText(null);
      setPhase("grading");

      if (!utterance.startsWith("__") && !utterance.startsWith("OPTION_")) {
        setLastTranscript(utterance);
      } else if (utterance.startsWith("OPTION_")) {
        setLastTranscript(`Option ${utterance.replace("OPTION_", "")}`);
      }

      const nextQ = deck[idx + 1] || null;
      const priorCorrect = Object.values(outcomesRef.current).filter(
        (o) => o.isCorrect
      ).length;
      const uid = resolveActorGuestId();

      try {
        const res = await fetch("/api/ai/oral-examiner", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(uid ? { "x-guest-uid": uid } : {}),
          },
          body: JSON.stringify({
            action: "EVALUATE_TURN",
            utterance,
            language: langRef.current,
            targetExam: examLabel,
            questionIndex: idx,
            question: activeQ,
            nextQuestion: nextQ
              ? {
                  index: idx + 1,
                  total: deck.length,
                  chapter: nextQ.chapter,
                  spokenPrompt: nextQ.spokenPrompt,
                }
              : null,
            currentScore: {
              correct: priorCorrect,
              total: deck.length,
            },
            guestId: uid,
          }),
        });

        const data = await res.json();
        if (!isOpenRef.current || token !== sessionTokenRef.current) return;

        if (!res.ok || !data?.success) {
          setErrorText(data?.error || "Tap orb to try your answer again.");
          setPhase("standby");
          return;
        }

        const replyLang: TutorLanguage = data.language
          ? normalizeTutorLanguage(data.language)
          : langRef.current;
        if (replyLang !== langRef.current) {
          langRef.current = replyLang;
          setLanguage(replyLang);
          setSavedTutorLanguage(replyLang);
          onLanguageChange?.(replyLang);
        }

        // Repeat or Hint keeps current question active
        if (!data.advanceToNext) {
          setLiveBanner(String(data.spokenFeedbackOnly || ""));
          await speakAndThen(
            String(data.fullSpokenReply || activeQ.spokenPrompt),
            replyLang,
            "listen",
            token
          );
          return;
        }

        const isCorrect = Boolean(data.isCorrect);
        const spentSec = Math.max(
          4,
          Math.min(
            120,
            Math.round((Date.now() - questionStartedAtRef.current) / 1000)
          )
        );

        const outcome: QuestionOutcome = {
          questionId: activeQ.id,
          isCorrect,
          verdict: data.verdict === "SKIP" ? "SKIP" : isCorrect ? "CORRECT" : "WRONG",
          matchedOption: data.matchedOption || null,
          officialLetter: activeQ.officialLetter,
          feedbackText: String(data.spokenFeedbackOnly || ""),
          timeSpentSec: spentSec,
        };

        const nextOutcomes = {
          ...outcomesRef.current,
          [activeQ.id]: outcome,
        };
        outcomesRef.current = nextOutcomes;
        setOutcomes(nextOutcomes);
        setStreak((prev) => (isCorrect ? prev + 1 : 0));
        setLiveBanner(outcome.feedbackText);

        // Closed-Loop Sync: Bayesian Topic Mastery + 1-3-7d Leitner Spaced Review!
        recordObservedTopicAttempt({
          examName: examLabel,
          chapterName: activeQ.chapter,
          questionId: activeQ.id,
          isCorrect,
          timeSpentSec: spentSec,
          idealTimeSec: 45,
        });
        recordSpacedReviewOutcome({
          questionId: activeQ.id,
          examName: examLabel,
          chapterName: activeQ.chapter,
          isCorrect,
          timeSpentSec: spentSec,
          idealTimeSec: 45,
          initialImmediateDue: !isCorrect,
          forceTrackIfNew: activeQ.sourceTag === "DUE_MISTAKE",
        });
        onReviewUpdated?.();

        if (nextQ) {
          // Brief 450ms visual flash on the graded option, then advance index while Examiner speaks feedback + next Q!
          setTimeout(() => {
            if (token !== sessionTokenRef.current) return;
            indexRef.current = idx + 1;
            setCurrentIndex(idx + 1);
            setLastTranscript("");
            questionStartedAtRef.current = Date.now();
          }, 550);

          await speakAndThen(
            String(data.fullSpokenReply),
            replyLang,
            "listen",
            token
          );
        } else {
          void persistCompletedVivaAttempt(deck, nextOutcomes, examLabel);
          await speakAndThen(
            String(data.fullSpokenReply),
            replyLang,
            "complete",
            token
          );
        }
      } catch {
        if (isOpenRef.current) {
          setErrorText("Network hiccup — tap orb or an option pill to retry.");
          setPhase("standby");
        }
      }
    },
    [
      examLabel,
      onLanguageChange,
      onReviewUpdated,
      persistCompletedVivaAttempt,
      resolveActorGuestId,
      speakAndThen,
      stopBargeInMonitor,
      stopCaptureHardware,
    ]
  );

  const startListeningForAnswer = useCallback(async () => {
    if (!isOpenRef.current || mutedRef.current) return;
    const token = sessionTokenRef.current;
    stopActiveSpeech();
    stopBargeInMonitor();
    stopCaptureHardware();
    setErrorText(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorText("Mic unavailable — tap Option A/B/C/D below to answer.");
      setPhase("standby");
      return;
    }

    try {
      const hw = await ensurePersistentMicHardware();
      if (
        !hw ||
        !isOpenRef.current ||
        mutedRef.current ||
        token !== sessionTokenRef.current
      ) {
        return;
      }

      const { stream, ctx } = hw;
      chunksRef.current = [];
      pcmChunksRef.current = [];
      cancelCaptureRef.current = false;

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
        const capturedPcm = pcmChunksRef.current;
        const sampleRate = ctx?.sampleRate || 48000;
        pcmChunksRef.current = [];
        stopCaptureHardware();

        if (
          cancelCaptureRef.current ||
          !isOpenRef.current ||
          token !== sessionTokenRef.current
        ) {
          cancelCaptureRef.current = false;
          chunksRef.current = [];
          if (isOpenRef.current && !mutedRef.current) {
            setPhase("standby");
          }
          return;
        }

        // Prefer 16 kHz mono PCM WAV (~450ms native Sarvam STT on both Safari & Chrome!) over Safari's fragmented audio/mp4
        const hasPcmAudio =
          capturedPcm.length > 0 &&
          capturedPcm.reduce((sum, a) => sum + a.length, 0) > sampleRate * 0.15;

        const finalMime = hasPcmAudio
          ? "audio/wav"
          : recorder.mimeType || mime || "audio/webm";
        const blob = hasPcmAudio
          ? encodeMono16kWav(capturedPcm, sampleRate)
          : new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        if (blob.size < 250) {
          setPhase("standby");
          return;
        }

        setPhase("grading");
        try {
          const uid = resolveActorGuestId();
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            finalMime.includes("wav")
              ? "viva.wav"
              : `viva.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", langRef.current);
          if (uid) fd.append("guestId", uid);

          const sttRes = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: uid ? { "x-guest-uid": uid } : undefined,
            body: fd,
            signal: AbortSignal.timeout(12000),
          });
          const sttData = await sttRes.json();

          if (!isOpenRef.current || token !== sessionTokenRef.current) return;
          if (!sttRes.ok || !sttData?.success || !sttData.transcript) {
            setErrorText("Didn't catch that — tap orb to speak or tap A/B/C/D.");
            setPhase("standby");
            return;
          }

          await submitStudentUtterance(String(sttData.transcript).trim());
        } catch {
          if (isOpenRef.current) {
            setErrorText("Voice transcription timed out — tap orb to speak again.");
            setPhase("standby");
          }
        }
      };

      setPhase("listening");
      recorder.start(250);

      // Float32 Adaptive Web Audio VAD + 16 kHz PCM WAV capture (eliminates Safari audio/mp4 36s hang!)
      if (ctx) {
        try {
          void ctx.resume().catch(() => {});
          const src = ctx.createMediaStreamSource(stream);
          vadSourceRef.current = src;
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.6;
          src.connect(analyser);

          // Capture raw PCM alongside VAD so Safari submits crisp 16 kHz WAV instead of fMP4!
          try {
            const proc = ctx.createScriptProcessor(2048, 1, 1);
            pcmProcessorRef.current = proc;
            const silentGain = ctx.createGain();
            silentGain.gain.value = 0;
            proc.onaudioprocess = (ev) => {
              const ch = ev.inputBuffer.getChannelData(0);
              pcmChunksRef.current.push(new Float32Array(ch));
            };
            src.connect(proc);
            proc.connect(silentGain);
            silentGain.connect(ctx.destination);
          } catch {}
          const buf = new Float32Array(analyser.fftSize);
          const startedAt = Date.now();
          let speechHeardAt: number | null = null;
          let silenceAt: number | null = null;
          let ambientFloor = 0.004;
          let calibrationTicks = 0;

          vadTimerRef.current = setInterval(() => {
            if (ctx.state === "suspended") {
              void ctx.resume().catch(() => {});
            }
            analyser.getFloatTimeDomainData(buf);
            let sq = 0;
            for (let i = 0; i < buf.length; i++) {
              sq += buf[i] * buf[i];
            }
            const rms = Math.sqrt(sq / buf.length);

            if (!speechHeardAt && calibrationTicks < 4 && rms < 0.015) {
              ambientFloor = ambientFloor * 0.6 + rms * 0.4;
              calibrationTicks += 1;
            }
            const dynamicThreshold = Math.max(
              0.011,
              Math.min(0.032, ambientFloor * 2.4)
            );

            setLevels([
              Math.min(1, Math.max(0.22, rms * 8)),
              Math.min(1, Math.max(0.28, rms * 13)),
              Math.min(1, Math.max(0.35, rms * 18)),
              Math.min(1, Math.max(0.28, rms * 12)),
              Math.min(1, Math.max(0.22, rms * 7.5)),
            ]);

            const now = Date.now();
            if (rms > dynamicThreshold) {
              if (!speechHeardAt) speechHeardAt = now;
              silenceAt = null;
            } else if (speechHeardAt && now - speechHeardAt >= 200) {
              if (!silenceAt) silenceAt = now;
              else if (now - silenceAt >= 1100) {
                if (
                  recorderRef.current &&
                  recorderRef.current.state === "recording"
                ) {
                  try {
                    recorderRef.current.stop();
                  } catch {}
                }
              }
            } else if (!speechHeardAt && now - startedAt >= 12000) {
              cancelCaptureRef.current = true;
              if (
                recorderRef.current &&
                recorderRef.current.state === "recording"
              ) {
                try {
                  recorderRef.current.stop();
                } catch {}
              }
            }
          }, 80);
        } catch {}
      }
    } catch {
      setErrorText("Mic blocked — allow mic or tap Option A/B/C/D below.");
      setPhase("standby");
    }
  }, [
    ensurePersistentMicHardware,
    resolveActorGuestId,
    stopBargeInMonitor,
    stopCaptureHardware,
    submitStudentUtterance,
  ]);

  useEffect(() => {
    startListeningRef.current = () => {
      void startListeningForAnswer();
    };
  }, [startListeningForAnswer]);

  const startNewVivaSession = useCallback(
    async (overrideLang?: TutorLanguage) => {
      sessionTokenRef.current += 1;
      const token = sessionTokenRef.current;
      const useLang = overrideLang || langRef.current;

      shutdownAll();
      setPhase("loading_deck");
      setErrorText(null);
      setLiveBanner("");
      setLastTranscript("");
      setOutcomes({});
      outcomesRef.current = {};
      setCurrentIndex(0);
      indexRef.current = 0;
      setStreak(0);
      setAttemptSaved(false);
      sessionStartedAtRef.current = Date.now();

      // Gather due spaced-review question IDs + weakest chapters locally (`0` extra latency)
      const srMap = getSpacedReviewMap();
      const now = Date.now();
      const localDueIds = Object.values(srMap)
        .filter((e) => getSpacedReviewBadgeMeta(e, now).isDue)
        .map((e) => e.questionId);
      const mergedDueIds = Array.from(
        new Set([...(priorityQuestionIds || []), ...localDueIds])
      ).slice(0, 15);

      const mastery = getExamTopicMasterySummary(targetExam);
      const weakChapters = mastery.weakestTopics.map((w) => w.chapterName);
      const uid = resolveActorGuestId();

      // Check if AI Tour prewarmed a deck for this exact exam + language (`0ms` instant start!)
      const prewarmedViva =
        typeof window !== "undefined" &&
        mergedDueIds.length === 0 &&
        !topicOverride
          ? (window as any).__ppPrewarmedOralViva
          : null;
      if (
        prewarmedViva &&
        prewarmedViva.key === `${targetExam.toLowerCase()}::${useLang}` &&
        Array.isArray(prewarmedViva.data?.questions) &&
        prewarmedViva.data.questions.length > 0 &&
        Date.now() - Number(prewarmedViva.ts || 0) < 10 * 60_000
      ) {
        const fastData = prewarmedViva.data;
        questionsRef.current = fastData.questions;
        setQuestions(fastData.questions);
        setExamLabel(fastData.examName || targetExam);
        questionStartedAtRef.current = Date.now();
        await speakAndThen(
          String(fastData.openingSpokenText || fastData.questions[0].spokenPrompt),
          useLang,
          "listen",
          token
        );
        return;
      }

      const fetchVivaDeck = async () => {
        const res = await fetch("/api/ai/oral-examiner", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(uid ? { "x-guest-uid": uid } : {}),
          },
          body: JSON.stringify({
            action: "START_VIVA",
            targetExam,
            language: useLang,
            dueQuestionIds: mergedDueIds,
            weakChapters,
            topicOverride: topicOverride || undefined,
            questionCount: 5,
            guestId: uid,
          }),
        });
        const data = await res.json();
        return { res, data };
      };

      try {
        let attempt = await fetchVivaDeck().catch(async () => {
          await new Promise((r) => setTimeout(r, 450));
          return fetchVivaDeck();
        });
        if (!attempt.res.ok || !attempt.data?.success) {
          await new Promise((r) => setTimeout(r, 450));
          attempt = await fetchVivaDeck();
        }
        const { res, data } = attempt;
        if (!isOpenRef.current || token !== sessionTokenRef.current) return;

        if (!res.ok || !data?.success || !Array.isArray(data.questions) || data.questions.length === 0) {
          setErrorText(data?.error || "Could not load Oral Viva PYQ deck — tap orb to retry.");
          setPhase("standby");
          return;
        }

        if (typeof window !== "undefined" && mergedDueIds.length === 0 && !topicOverride) {
          (window as any).__ppPrewarmedOralViva = {
            key: `${targetExam.toLowerCase()}::${useLang}`,
            ts: Date.now(),
            data,
          };
        }

        questionsRef.current = data.questions;
        setQuestions(data.questions);
        setExamLabel(data.examName || targetExam);
        questionStartedAtRef.current = Date.now();

        await speakAndThen(
          String(data.openingSpokenText || data.questions[0].spokenPrompt),
          useLang,
          "listen",
          token
        );
      } catch {
        if (isOpenRef.current) {
          setErrorText("Connection busy — tap the green mic orb once to start immediately.");
          setPhase("standby");
        }
      }
    },
    [
      priorityQuestionIds,
      resolveActorGuestId,
      shutdownAll,
      speakAndThen,
      targetExam,
      topicOverride,
    ]
  );

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (!isOpen) {
      sessionTokenRef.current += 1;
      shutdownAll(true);
      return;
    }
    mutedRef.current = false;
    setMuted(false);
    // Unlock persistent AudioContext + mic right on modal open user gesture (critical for Safari!)
    void ensurePersistentMicHardware().catch(() => {});
    void startNewVivaSession();

    return () => {
      shutdownAll(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleOrbTap = () => {
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => {});
    }
    if (phase === "loading_deck" || phase === "grading" || phase === "completed") {
      return;
    }
    if (phase === "standby" && questionsRef.current.length === 0) {
      void startNewVivaSession();
      return;
    }
    if (muted) {
      mutedRef.current = false;
      setMuted(false);
      void startListeningForAnswer();
      return;
    }
    if (phase === "speaking") {
      stopActiveSpeech();
      stopBargeInMonitor();
      setSpeechProvider(null);
      void startListeningForAnswer();
      return;
    }
    if (phase === "listening") {
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {}
      }
      return;
    }
    if (phase === "standby") {
      void startListeningForAnswer();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      shutdownAll(true);
      if (phase !== "completed") setPhase("paused");
    } else if (phase !== "completed") {
      void startListeningForAnswer();
    }
  };

  const handleClose = () => {
    sessionTokenRef.current += 1;
    shutdownAll(true);
    onClose();
  };

  if (!mounted || !isOpen) return null;

  const langCfg = getLanguageConfig(language);
  const activeQ = questions[currentIndex] || null;
  const activeOutcome = activeQ ? outcomes[activeQ.id] : undefined;
  const correctTotal = Object.values(outcomes).filter((o) => o.isCorrect).length;
  const answeredTotal = Object.keys(outcomes).length;

  const avgLevel =
    levels.reduce((acc, v) => acc + v, 0) / Math.max(1, levels.length);
  const orbScale =
    phase === "listening"
      ? 1 + avgLevel * 0.24
      : phase === "speaking"
      ? 1.07
      : 1;

  const statusLabel =
    phase === "loading_deck"
      ? `Preparing 5 ${targetExam} PYQs in ${language}...`
      : muted
      ? "Mic muted — tap unmute or tap Option A/B/C/D"
      : phase === "speaking"
      ? "Examiner speaking — tap orb or speak to answer early"
      : phase === "listening"
      ? `${langCfg.listeningLabel} (say Option A/B/C/D or 1/2/3/4 — tap orb anytime to send)`
      : phase === "grading"
      ? "Checking your answer against Official Key..."
      : phase === "completed"
      ? "Oral Viva Complete!"
      : errorText || "Tap orb to speak your answer (or tap A/B/C/D)";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hands-Free Vernacular Oral Examiner"
      className="fixed inset-0 z-[150] bg-[#05070F] text-white flex flex-col justify-between px-4 sm:px-6 py-4 sm:py-6 select-none font-sans overflow-y-auto"
    >
      {/* 1. Top Header: Live Progress + Streak + 15-Language Switcher + Close */}
      <div className="max-w-2xl w-full mx-auto flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              phase === "listening" || phase === "speaking"
                ? "bg-emerald-400 animate-pulse"
                : "bg-zinc-600"
            }`}
          />
          <span className="text-xs sm:text-sm font-bold text-white truncate">
            Oral Viva Examiner
          </span>
          {questions.length > 0 && (
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/10 text-emerald-300">
              {phase === "completed"
                ? `${correctTotal}/${questions.length}`
                : `Q ${currentIndex + 1}/${questions.length}`}
            </span>
          )}
          {streak >= 2 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
              <Flame className="w-3 h-3" />
              {streak}
            </span>
          )}
          {(speechProvider === "sarvam" ||
            speechProvider === "gemini_neural") && (
            <span className="hidden sm:inline text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              HD
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer transition-colors">
            <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <select
              aria-label="Oral Examiner language"
              value={language}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                langRef.current = next;
                setLanguage(next);
                setSavedTutorLanguage(next);
                onLanguageChange?.(next);
                void startNewVivaSession(next);
              }}
              className="bg-transparent focus:outline-none cursor-pointer text-white font-semibold"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-zinc-900 text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Oral Viva"
            className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-rose-500/80 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Center Body: Active Viva Orb + Glanceable PYQ Card OR Final Viva Scorecard */}
      {phase === "completed" ? (
        <div className="max-w-xl w-full mx-auto my-auto py-4 space-y-4">
          <div className="rounded-3xl bg-[#101422] border border-emerald-500/30 p-5 sm:p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              Oral Viva Score: {correctTotal} / {questions.length}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              {Math.round(
                (correctTotal / Math.max(1, questions.length)) * 100
              )}
              % accuracy in {language} • Topic Mastery &amp; 1–3–7d Spaced Memory
              Queue updated automatically
              {attemptSaved ? " • Saved to Analytics" : ""}.
            </p>

            <div className="space-y-2 text-left pt-2 max-h-60 overflow-y-auto">
              {questions.map((q, idx) => {
                const out = outcomes[q.id];
                const ok = Boolean(out?.isCorrect);
                return (
                  <div
                    key={q.id}
                    className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2.5 ${
                      ok
                        ? "bg-emerald-500/[0.08] border-emerald-500/25"
                        : "bg-rose-500/[0.08] border-rose-500/25"
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-bold text-white truncate">
                        Q{idx + 1}. {q.chapter} ({q.year})
                      </p>
                      <p className="text-zinc-300 line-clamp-2">
                        {q.textVernacular}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        ok
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {ok ? `✓ ${q.officialLetter}` : `Key: ${q.officialLetter}`}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => void startNewVivaSession()}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Next 5-Q Oral Viva</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-xl w-full mx-auto my-auto py-2 flex flex-col items-center gap-4">
          {/* Reactive Voice Examiner Orb */}
          <button
            type="button"
            onClick={handleOrbTap}
            aria-label="Oral Examiner Orb — tap to speak or interrupt"
            style={{ transform: `scale(${orbScale.toFixed(3)})` }}
            className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer focus:outline-none group"
          >
            <span
              className={`absolute inset-0 rounded-full blur-2xl transition-all duration-500 ${
                phase === "speaking"
                  ? "bg-gradient-to-tr from-emerald-400/55 via-cyan-400/45 to-violet-500/50 animate-pulse scale-115"
                  : phase === "grading" || phase === "loading_deck"
                  ? "bg-gradient-to-tr from-cyan-400/45 to-emerald-500/45 animate-spin scale-105"
                  : phase === "listening"
                  ? "bg-gradient-to-tr from-emerald-500/55 to-teal-400/45 scale-110"
                  : "bg-white/10 scale-95"
              }`}
            />
            <span
              className={`relative w-24 h-24 sm:w-30 sm:h-30 rounded-full shadow-2xl border flex items-center justify-center transition-all duration-300 ${
                phase === "speaking"
                  ? "bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 border-white/30"
                  : phase === "grading" || phase === "loading_deck"
                  ? "bg-gradient-to-br from-cyan-500 via-teal-600 to-emerald-700 border-white/25 animate-pulse"
                  : phase === "listening"
                  ? "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 border-emerald-300/40"
                  : "bg-zinc-900 border-white/15 group-hover:border-emerald-400/40"
              }`}
            >
              {phase === "listening" ? (
                <div className="flex items-center gap-1 h-9" aria-hidden="true">
                  {levels.map((lvl, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${Math.round(lvl * 34)}px` }}
                      className="w-1.5 rounded-full bg-white/95 transition-all duration-75"
                    />
                  ))}
                </div>
              ) : phase === "speaking" ? (
                <Volume2 className="w-8 h-8 sm:w-9 sm:h-9 text-white animate-pulse" />
              ) : phase === "grading" || phase === "loading_deck" ? (
                <Loader2 className="w-7 h-7 text-white animate-spin" />
              ) : muted ? (
                <MicOff className="w-7 h-7 text-zinc-400" />
              ) : (
                <Mic className="w-8 h-8 text-emerald-400" />
              )}
            </span>
          </button>

          <div className="text-center space-y-1">
            <p className="text-xs sm:text-sm font-medium text-zinc-300">
              {statusLabel}
            </p>
            {lastTranscript && (
              <p className="text-[11px] font-mono text-emerald-300/90">
                Heard: &ldquo;{lastTranscript}&rdquo;
              </p>
            )}
          </div>

          {/* Glanceable PYQ Card + Noise-Safe 1-Tap Option Pills */}
          {activeQ && (
            <div className="w-full rounded-2xl bg-white/[0.04] border border-white/[0.09] p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap text-[10.5px] font-mono">
                <span className="text-emerald-300 font-bold">
                  {activeQ.exam} ({activeQ.year}) • {activeQ.chapter}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-bold ${
                    activeQ.sourceTag === "DUE_MISTAKE"
                      ? "bg-rose-500/20 text-rose-300"
                      : activeQ.sourceTag === "WEAK_CHAPTER"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-sky-500/20 text-sky-300"
                  }`}
                >
                  {activeQ.sourceTag === "DUE_MISTAKE"
                    ? "1–3–7d Due Mistake"
                    : activeQ.sourceTag === "WEAK_CHAPTER"
                    ? "Priority Weak Topic"
                    : "High-Yield PYQ"}
                </span>
              </div>

              <div
                dir="auto"
                className="text-xs sm:text-sm text-zinc-100 font-medium leading-relaxed"
              >
                <MathText content={activeQ.textVernacular} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeQ.optionsVernacular.map((opt) => {
                  const isOfficial = opt.label === activeQ.officialLetter;
                  const isPicked = activeOutcome?.matchedOption === opt.label;
                  const showGraded = Boolean(activeOutcome);

                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={
                        phase === "grading" ||
                        phase === "loading_deck" ||
                        Boolean(activeOutcome)
                      }
                      onClick={() =>
                        void submitStudentUtterance(`OPTION_${opt.label}`)
                      }
                      className={`text-left p-2.5 rounded-xl border text-xs flex items-center gap-2 transition-all cursor-pointer disabled:cursor-default ${
                        showGraded && isOfficial
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold"
                          : showGraded && isPicked && !isOfficial
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : "bg-white/[0.03] hover:bg-white/[0.08] border-white/10 text-zinc-200"
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center font-mono text-[10px] font-bold shrink-0">
                        {opt.label}
                      </span>
                      <div dir="auto" className="min-w-0 flex-1">
                        <MathText content={opt.text} />
                      </div>
                      {showGraded && isOfficial && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {showGraded && isPicked && !isOfficial && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick Spoken Assist Controls (Repeat | Spoken Hint | Pass) */}
              <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={phase === "grading" || phase === "loading_deck"}
                    onClick={() => void submitStudentUtterance("__REPEAT__")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-zinc-200 cursor-pointer disabled:opacity-40"
                  >
                    <RotateCcw className="w-3 h-3 text-emerald-400" />
                    <span>Repeat</span>
                  </button>

                  <button
                    type="button"
                    disabled={phase === "grading" || phase === "loading_deck"}
                    onClick={() => void submitStudentUtterance("__HINT__")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-zinc-200 cursor-pointer disabled:opacity-40"
                  >
                    <Lightbulb className="w-3 h-3 text-amber-400" />
                    <span>Spoken Hint</span>
                  </button>

                  <button
                    type="button"
                    disabled={phase === "grading" || phase === "loading_deck"}
                    onClick={() => void submitStudentUtterance("__SKIP__")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-zinc-200 cursor-pointer disabled:opacity-40"
                  >
                    <SkipForward className="w-3 h-3 text-sky-400" />
                    <span>Pass</span>
                  </button>
                </div>

                <span className="text-[10.5px] font-mono text-zinc-400">
                  Score: {correctTotal}/{answeredTotal}
                </span>
              </div>
            </div>
          )}

          {liveBanner && (
            <div
              dir="auto"
              className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/[0.09] border border-emerald-500/25 text-xs text-emerald-200 text-center leading-relaxed"
            >
              {liveBanner}
            </div>
          )}
        </div>
      )}

      {/* 3. Bottom Call Controls (Mute Mic | End Oral Viva) */}
      <div className="max-w-xs w-full mx-auto flex items-center justify-center gap-6 pt-2 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
          className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all cursor-pointer active:scale-95 ${
            muted
              ? "bg-white text-zinc-950 border-white"
              : "bg-white/[0.08] hover:bg-white/[0.14] text-white border-white/15"
          }`}
        >
          {muted ? (
            <MicOff className="w-5 h-5" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          aria-label="End Oral Viva"
          className="w-12 h-12 rounded-full bg-rose-500/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>
    </div>,
    document.body
  );
}
