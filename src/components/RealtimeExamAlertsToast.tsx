"use client";

// ============================================================================
// FILE: src/components/RealtimeExamAlertsToast.tsx
// PURPOSE: Global floating Realtime WebSocket Alert Toast for active students.
//          Subscribes to Supabase Realtime Channels, popping up high-converting,
//          non-blocking breaking news cards with 1-tap roll checks and CDN mirrors.
// ============================================================================

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  X,
  ExternalLink,
  Zap,
  Volume2,
  VolumeX,
  Trophy,
  Ticket,
  Calendar,
  BookOpen,
  KeyRound,
  FileText
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import {
  REALTIME_EXAM_ALERTS_CHANNEL,
  REALTIME_EXAM_EVENT,
  RealtimeExamAlertPayload
} from "@/lib/sentinel/realtime-types";

interface ActiveToastAlert extends RealtimeExamAlertPayload {
  receivedAt: number;
  durationMs: number;
}

export default function RealtimeExamAlertsToast() {
  const [alerts, setAlerts] = useState<ActiveToastAlert[]>([]);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("prepplatform_alerts_muted") === "true";
    } catch {
      return false;
    }
  });
  const [isHoveredId, setIsHoveredId] = useState<string | null>(null);
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("prepplatform_alerts_muted", String(next));
      } catch {}
      return next;
    });
  };

  // Play subtle harmonic notification chime using Web Audio API
  const playAlertChime = useCallback(() => {
    if (isMuted || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      // Tone 1: D5 (587.33 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0.04, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.12);

      // Tone 2: A5 (880.00 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880.0, now + 0.08);
      gain2.gain.setValueAtTime(0.04, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.22);

      // Trigger mobile haptic pulse
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([40, 20, 40]);
      }
    } catch {
      // Audio autoplay policy or browser restriction safe fallback
    }
  }, [isMuted]);

  // Handle incoming alert
  const handleIncomingAlert = useCallback(
    (payload: RealtimeExamAlertPayload) => {
      if (!payload || !payload.id) return;

      // Session deduplication gate
      if (seenAlertIdsRef.current.has(payload.id)) return;
      seenAlertIdsRef.current.add(payload.id);

      const toastItem: ActiveToastAlert = {
        ...payload,
        receivedAt: Date.now(),
        durationMs: 12000 // 12 seconds auto-dismiss
      };

      setAlerts((prev) => [toastItem, ...prev.slice(0, 2)]);
      playAlertChime();
    },
    [playAlertChime]
  );

  // Subscribe to Supabase Realtime WebSocket Channels
  useEffect(() => {
    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch (err) {
      console.warn("[RealtimeToast] Supabase client init skipped:", err);
      return;
    }

    const channel = supabase.channel(REALTIME_EXAM_ALERTS_CHANNEL);

    // 1. Listen for server broadcast events
    channel.on(
      "broadcast",
      { event: REALTIME_EXAM_EVENT },
      (message: { payload: RealtimeExamAlertPayload }) => {
        if (message?.payload) {
          handleIncomingAlert(message.payload);
        }
      }
    );

    // 2. Listen for PostgreSQL ExamUpdate table inserts & published updates
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "ExamUpdate",
        filter: "status=eq.PUBLISHED"
      },
      (payload) => {
        const record = payload.new as Record<string, unknown> | null;
        if (record && record.id && record.title) {
          const transformed: RealtimeExamAlertPayload = {
            id: String(record.id),
            examName: String(record.examName || "Competitive Examination"),
            title: String(record.title),
            category: String(record.category || "Official Update"),
            updateType: (record.updateType as RealtimeExamAlertPayload["updateType"]) || "OTHER",
            importance: (record.importance as RealtimeExamAlertPayload["importance"]) || "HIGH",
            summaryEn: String(record.summaryEn || record.title),
            summaryHi: record.summaryHi ? String(record.summaryHi) : undefined,
            officialUrl: record.officialUrl ? String(record.officialUrl) : undefined,
            sourcePortal: record.sourcePortal ? String(record.sourcePortal) : undefined,
            publishedAt: record.publishedAt ? String(record.publishedAt) : new Date().toISOString(),
            timelineUrl: `/updates#notice-${record.id}`,
            checkRollNumberUrl:
              record.updateType === "RESULT" ? `/updates/${record.id}/check` : undefined,
            hasCutoffs: false,
            hasSyllabusDiff: false,
            hasRollNumbers: false
          };
          handleIncomingAlert(transformed);
        }
      }
    );

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        console.log(`[RealtimeToast] ⚡ Connected to ${REALTIME_EXAM_ALERTS_CHANNEL}`);
      }
    });

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  }, [handleIncomingAlert]);

  // Dismiss an alert manually
  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  // Timer loop for auto-dismiss progress
  useEffect(() => {
    if (alerts.length === 0) return;

    const interval = setInterval(() => {
      const now = Date.now();
      setAlerts((prev) =>
        prev.filter((alert) => {
          if (alert.id === isHoveredId) return true; // pause countdown if hovered
          return now - alert.receivedAt < alert.durationMs;
        })
      );
    }, 200);

    return () => clearInterval(interval);
  }, [alerts.length, isHoveredId]);

  if (alerts.length === 0) return null;

  return (
    <aside
      aria-label="Breaking Exam Alerts"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 right-4 z-50 flex flex-col gap-3 w-full max-w-sm sm:max-w-md pointer-events-none px-3 sm:px-0"
    >
      {alerts.map((alert) => {
        const typeConfig = getTypeTheme(alert.updateType);
        const IconComponent = typeConfig.icon;
        const isCritical = alert.importance === "CRITICAL";

        return (
          <div
            key={alert.id}
            onMouseEnter={() => setIsHoveredId(alert.id)}
            onMouseLeave={() => setIsHoveredId(null)}
            className={`pointer-events-auto relative overflow-hidden rounded-2xl border ${typeConfig.border} ${typeConfig.bg} backdrop-blur-xl shadow-2xl transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in`}
          >
            {/* Top Glowing Header Accent Bar */}
            <div className={`h-1 w-full bg-gradient-to-r ${typeConfig.gradient}`} />

            <div className="p-4 sm:p-5">
              {/* Top Row: Type Pill + Controls */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${typeConfig.badgeBg} ${typeConfig.badgeText}`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                    {typeConfig.label}
                  </span>

                  {isCritical && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
                      <Zap className="w-2.5 h-2.5 fill-rose-400" />
                      Critical Alert
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 text-zinc-400">
                  <button
                    onClick={toggleMute}
                    aria-label={isMuted ? "Unmute alerts" : "Mute alerts"}
                    title={isMuted ? "Unmute alert sounds" : "Mute alert sounds"}
                    className="p-1 rounded-lg hover:bg-white/10 hover:text-white transition-colors"
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-zinc-300" />
                    )}
                  </button>

                  <button
                    onClick={() => dismissAlert(alert.id)}
                    aria-label="Dismiss alert"
                    className="p-1 rounded-lg hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Exam Name */}
              <p className="text-[11px] font-medium tracking-wide uppercase text-zinc-400 line-clamp-1">
                {alert.examName} • {alert.category}
              </p>

              {/* Notice Title */}
              <h4 className="text-sm sm:text-base font-bold text-white leading-snug mt-0.5 line-clamp-2">
                {alert.title}
              </h4>

              {/* Summary */}
              <p className="text-xs text-zinc-300 leading-relaxed mt-1.5 line-clamp-2">
                {alert.summaryEn}
              </p>

              {/* Quick Action Buttons */}
              <div className="mt-3.5 flex items-center gap-2 flex-wrap pt-2 border-t border-white/5">
                {alert.checkRollNumberUrl && (
                  <Link
                    href={alert.checkRollNumberUrl}
                    onClick={() => dismissAlert(alert.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-md hover:brightness-110 active:scale-95 transition-all"
                  >
                    <span>🔍</span> Check My Roll No
                  </Link>
                )}

                {alert.cdnMirrorUrl && (
                  <a
                    href={alert.cdnMirrorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors"
                  >
                    <Zap className="w-3 h-3 text-emerald-400" />
                    Direct PDF Mirror
                  </a>
                )}

                <Link
                  href={alert.timelineUrl}
                  onClick={() => dismissAlert(alert.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors ml-auto"
                >
                  View Details
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        );
      })}
    </aside>
  );
}

// ============================================================================
// THEME & BADGE CONFIGURATION
// ============================================================================

function getTypeTheme(updateType: RealtimeExamAlertPayload["updateType"]) {
  switch (updateType) {
    case "RESULT":
      return {
        label: "Result Declared",
        icon: Trophy,
        border: "border-amber-500/40",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-amber-500/20 border border-amber-500/30",
        badgeText: "text-amber-300",
        gradient: "from-amber-500 via-orange-500 to-amber-600"
      };
    case "ADMIT_CARD":
      return {
        label: "Admit Card Released",
        icon: Ticket,
        border: "border-emerald-500/40",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-emerald-500/20 border border-emerald-500/30",
        badgeText: "text-emerald-300",
        gradient: "from-emerald-500 via-teal-500 to-green-600"
      };
    case "EXAM_DATE":
      return {
        label: "Exam Dates Out",
        icon: Calendar,
        border: "border-sky-500/40",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-sky-500/20 border border-sky-500/30",
        badgeText: "text-sky-300",
        gradient: "from-sky-500 via-blue-500 to-cyan-500"
      };
    case "SYLLABUS_CHANGE":
      return {
        label: "Syllabus Revised",
        icon: BookOpen,
        border: "border-purple-500/40",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-purple-500/20 border border-purple-500/30",
        badgeText: "text-purple-300",
        gradient: "from-purple-500 via-fuchsia-500 to-indigo-500"
      };
    case "ANSWER_KEY":
      return {
        label: "Answer Key Released",
        icon: KeyRound,
        border: "border-cyan-500/40",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-cyan-500/20 border border-cyan-500/30",
        badgeText: "text-cyan-300",
        gradient: "from-cyan-500 via-teal-500 to-blue-500"
      };
    default:
      return {
        label: "Official Notice",
        icon: FileText,
        border: "border-zinc-700",
        bg: "bg-zinc-950/90",
        badgeBg: "bg-zinc-800 border border-zinc-700",
        badgeText: "text-zinc-300",
        gradient: "from-zinc-500 via-zinc-400 to-zinc-600"
      };
  }
}
