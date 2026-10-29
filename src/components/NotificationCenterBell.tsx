"use client";

// ============================================================================
// FILE: src/components/NotificationCenterBell.tsx
// PURPOSE: Interactive In-App Notification Center with Realtime Bell Counter,
//          Unread State Tracking, Category Filters, and Deep Linking (Subphase 5.2).
// ============================================================================

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCheck,
  ChevronRight,
  Radio,
  X,
  Zap,
} from "lucide-react";
import { ExamUpdate } from "@prisma/client";
import { createClient } from "@/utils/supabase/client";
import {
  REALTIME_EXAM_ALERTS_CHANNEL,
  REALTIME_EXAM_EVENT,
  RealtimeExamAlertPayload,
} from "@/lib/sentinel/realtime-types";
import { useUser } from "@/context/UserContext";
import { getRecentNotificationsAction } from "@/actions/examUpdates";
import { isNoticeMatchingTargetExam } from "@/lib/sentinel/subscription-matcher";

interface NotificationCenterBellProps {
  className?: string;
  buttonClassName?: string;
}

type FilterCategory = "ALL" | "RESULT" | "ADMIT_CARD" | "EXAM_DATE" | "MY_GOAL";

const STORAGE_KEY = "prepplatform_read_notices";

function formatNoticeTimestamp(dateInput: Date | string | null): string {
  if (!dateInput) return "Recently";
  const date = new Date(dateInput);
  return date.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTypeStyle(type: string) {
  switch (type) {
    case "RESULT":
      return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
    case "ADMIT_CARD":
      return "bg-blue-500/10 text-blue-400 border-blue-500/30";
    case "EXAM_DATE":
      return "bg-amber-500/10 text-amber-400 border-amber-500/30";
    case "ANSWER_KEY":
      return "bg-purple-500/10 text-purple-400 border-purple-500/30";
    case "APPLICATION_FORM":
      return "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
    default:
      return "bg-zinc-800 text-zinc-300 border-zinc-700";
  }
}

export default function NotificationCenterBell({
  className = "",
  buttonClassName = "",
}: NotificationCenterBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notices, setNotices] = useState<ExamUpdate[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterCategory>("ALL");
  const [hasNewAlertPing, setHasNewAlertPing] = useState(false);

  // 1. Hydrate read state from localStorage lazily
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch {
      // Fallback
    }
    return new Set();
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const { targetExam } = useUser();

  // 2. Fetch initial recent notifications asynchronously
  useEffect(() => {
    let active = true;
    getRecentNotificationsAction({ limit: 25 })
      .then((res) => {
        if (active && res.success && res.data) {
          setNotices(res.data);
        }
      })
      .catch((err) => {
        console.warn("[NotificationCenter] Error loading notices:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  // 3. Subscribe to Realtime Exam Broadcasts via Supabase WebSockets
  useEffect(() => {
    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch {
      return;
    }

    const channel = supabase.channel(`bell-${REALTIME_EXAM_ALERTS_CHANNEL}`);

    channel.on(
      "broadcast",
      { event: REALTIME_EXAM_EVENT },
      (message: { payload: RealtimeExamAlertPayload }) => {
        if (!message?.payload?.id) return;
        const payload = message.payload;

        setNotices((current) => {
          if (current.some((n) => n.id === payload.id)) return current;
          const newRecord: ExamUpdate = {
            id: payload.id,
            examName: payload.examName,
            title: payload.title,
            category: payload.category,
            updateType: payload.updateType,
            importance: payload.importance,
            summaryEn: payload.summaryEn,
            summaryHi: payload.summaryHi || null,
            officialUrl: payload.officialUrl || "",
            cloudMirrorUrl: payload.cdnMirrorUrl || null,
            pdfText: null,
            pdfInspectionMethod: null,
            pdfMetadata: null,
            detectedAt: new Date(payload.publishedAt),
            publishedAt: new Date(payload.publishedAt),
            approvedBy: "realtime:broadcast",
            detectionSlaMs: null,
            examPhaseId: null,
            rawTitle: payload.title,
            pdfPageCount: null,
            isScannedPdf: false,
            sourcePortal: payload.sourcePortal || "https://gov.in",
            status: "PUBLISHED",
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          return [newRecord, ...current];
        });

        // Trigger pulse/ping effect on the bell
        setHasNewAlertPing(true);
        setTimeout(() => setHasNewAlertPing(false), 4000);
      }
    );

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  }, []);

  // 4. Close popover on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // 5. Mark single notice as read
  const markAsRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch (e) {
        console.warn("[NotificationCenter] Error persisting read state:", e);
      }
      return next;
    });
  }, []);

  // 6. Mark all loaded notices as read
  const markAllAsRead = useCallback(() => {
    setReadIds((prev) => {
      const next = new Set(prev);
      notices.forEach((n) => next.add(n.id));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch (e) {
        console.warn("[NotificationCenter] Error persisting read state:", e);
      }
      return next;
    });
  }, [notices]);

  // 7. Calculate unread count
  const unreadCount = useMemo(() => {
    return notices.filter((n) => !readIds.has(n.id)).length;
  }, [notices, readIds]);

  // 8. Filter notices by active tab
  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      if (activeFilter === "ALL") return true;
      if (activeFilter === "RESULT") return n.updateType === "RESULT";
      if (activeFilter === "ADMIT_CARD") return n.updateType === "ADMIT_CARD";
      if (activeFilter === "EXAM_DATE") return n.updateType === "EXAM_DATE";
      if (activeFilter === "MY_GOAL") {
        if (!targetExam) return true;
        return (
          isNoticeMatchingTargetExam(n.examName, n.category, targetExam) ||
          n.title.toLowerCase().includes(targetExam.toLowerCase())
        );
      }
      return true;
    });
  }, [notices, activeFilter, targetExam]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* BELL TRIGGER BUTTON */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative w-9 h-9 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] transition-all focus:outline-none cursor-pointer ${
          isOpen ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-900 dark:text-white" : ""
        } ${buttonClassName}`}
        aria-label="Notification Center"
        title="Breaking Exam Alerts & Circulars"
      >
        {hasNewAlertPing ? (
          <BellRing className="w-4 h-4 text-amber-500 animate-bounce" />
        ) : (
          <Bell className="w-4 h-4 transition-transform active:scale-95" />
        )}

        {/* APPLE-STYLE UNREAD INDICATOR DOT */}
        {unreadCount > 0 && (
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#060813]"
            title={`${unreadCount} new notices`}
          />
        )}
      </button>

      {/* DROPDOWN NOTIFICATION PANEL */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[340px] sm:w-[420px] max-h-[580px] bg-zinc-950/95 backdrop-blur-xl border border-zinc-800 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden text-left animate-fadeIn">
          {/* HEADER */}
          <div className="p-4 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <h3 className="text-xs font-bold text-white tracking-wide uppercase font-mono">
                Live Exam Radar
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-mono font-semibold">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200 transition-colors rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CATEGORY FILTER TABS */}
          <div className="px-3 py-2 border-b border-zinc-900 bg-black/40 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px] shrink-0">
            <button
              onClick={() => setActiveFilter("ALL")}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                activeFilter === "ALL"
                  ? "bg-zinc-800 text-white shadow-xs"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              }`}
            >
              All Alerts
            </button>
            <button
              onClick={() => setActiveFilter("RESULT")}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                activeFilter === "RESULT"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              }`}
            >
              🏆 Results
            </button>
            <button
              onClick={() => setActiveFilter("ADMIT_CARD")}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                activeFilter === "ADMIT_CARD"
                  ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              }`}
            >
              🎫 Admit Cards
            </button>
            <button
              onClick={() => setActiveFilter("EXAM_DATE")}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                activeFilter === "EXAM_DATE"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              }`}
            >
              📅 Dates
            </button>
            {targetExam && (
              <button
                onClick={() => setActiveFilter("MY_GOAL")}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
                  activeFilter === "MY_GOAL"
                    ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                }`}
                title={`Filter by your goal: ${targetExam}`}
              >
                🎯 My Goal
              </button>
            )}
          </div>

          {/* NOTIFICATION FEED LIST */}
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/80 custom-scrollbar max-h-[380px]">
            {filteredNotices.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Bell className="w-8 h-8 text-zinc-700 mx-auto mb-2.5" />
                <p className="text-xs font-semibold text-zinc-400">
                  No notifications in this category
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  You are all caught up! Breaking circulars will appear here instantly.
                </p>
              </div>
            ) : (
              filteredNotices.map((notice) => {
                const isRead = readIds.has(notice.id);
                const isResult = notice.updateType === "RESULT";
                const isAdmitCard = notice.updateType === "ADMIT_CARD";

                return (
                  <div
                    key={notice.id}
                    onClick={() => markAsRead(notice.id)}
                    className={`p-3.5 transition-colors relative hover:bg-zinc-900/50 flex flex-col gap-2 ${
                      !isRead ? "bg-zinc-900/25" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 overflow-hidden">
                        {!isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-blue-500 shrink-0"
                            title="Unread notification"
                          />
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border shrink-0 ${getTypeStyle(
                            notice.updateType
                          )}`}
                        >
                          {notice.updateType.replace("_", " ")}
                        </span>
                        <span className="font-semibold text-zinc-300 truncate">
                          {notice.examName}
                        </span>
                      </div>
                      <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                        {formatNoticeTimestamp(notice.publishedAt || notice.detectedAt)}
                      </span>
                    </div>

                    <h4 className="text-xs font-medium text-white leading-snug line-clamp-2">
                      {notice.title}
                    </h4>

                    {/* Action Bar */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-2">
                        {isResult ? (
                          <Link
                            href={`/updates/${notice.id}/check`}
                            onClick={() => {
                              markAsRead(notice.id);
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold transition-all shadow-xs"
                          >
                            <span>🔍 Check Roll No</span>
                          </Link>
                        ) : isAdmitCard ? (
                          <Link
                            href={`/updates/${notice.id}`}
                            onClick={() => {
                              markAsRead(notice.id);
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[11px] font-bold transition-all shadow-xs"
                          >
                            <span>🎫 Admit Card</span>
                          </Link>
                        ) : (
                          <Link
                            href={`/updates/${notice.id}`}
                            onClick={() => {
                              markAsRead(notice.id);
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-medium transition-colors"
                          >
                            <span>⚡ Circular</span>
                          </Link>
                        )}

                        {notice.cloudMirrorUrl && (
                          <a
                            href={notice.cloudMirrorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/60 text-[11px] font-medium transition-colors"
                            title="Direct PDF Mirror"
                          >
                            <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
                            <span>PDF</span>
                          </a>
                        )}
                      </div>

                      <Link
                        href={`/updates/${notice.id}`}
                        onClick={() => {
                          markAsRead(notice.id);
                          setIsOpen(false);
                        }}
                        className="text-zinc-500 hover:text-zinc-300 p-1"
                        title="View Full Notice Details"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* FOOTER */}
          <div className="p-3 border-t border-zinc-800/80 bg-zinc-900/50 flex items-center justify-between text-xs shrink-0">
            <span className="text-[11px] text-zinc-500 flex items-center gap-1">
              <Radio className="w-3 h-3 text-emerald-500 animate-pulse" />
              <span>Realtime Sync Active</span>
            </span>
            <Link
              href="/updates"
              onClick={() => setIsOpen(false)}
              className="font-bold text-zinc-300 hover:text-white transition-colors flex items-center gap-1 text-[11px]"
            >
              <span>View All Circulars</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
