"use client";

import React, { useEffect, useState, useTransition } from "react";
import {
  Radio,
  ExternalLink,
  CheckCircle2,
  RefreshCw,
  FileText,
  Calendar,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import { AppleCard, AppleBadge } from "@/components/ui";
import { getExamScopedUpdatesAction } from "@/actions/examUpdates";

interface ExamUpdateItem {
  id: string;
  examName: string;
  category: string;
  updateType: string;
  importance: string;
  title: string;
  summaryEn: string;
  sourcePortal: string;
  officialUrl: string;
  publishedAt: Date | string | null;
  detectedAt: Date | string;
}

interface ExamPulseWidgetProps {
  targetExam?: string;
  className?: string;
}

// Map update types to AppleBadge variants and readable labels
function getUpdateTypeBadge(type: string): {
  label: string;
  variant: "rose" | "amber" | "sky" | "purple" | "emerald" | "neutral";
} {
  switch (type) {
    case "ADMIT_CARD":
      return { label: "Admit Card", variant: "rose" };
    case "EXAM_DATE":
      return { label: "Exam Date", variant: "amber" };
    case "ANSWER_KEY":
      return { label: "Answer Key", variant: "sky" };
    case "RESULT":
      return { label: "Result", variant: "purple" };
    case "APPLICATION_FORM":
      return { label: "Application", variant: "emerald" };
    case "SYLLABUS_CHANGE":
      return { label: "Syllabus Alert", variant: "rose" };
    default:
      return { label: "Official Notice", variant: "neutral" };
  }
}

function formatDate(dateValue: Date | string | null | undefined): string {
  if (!dateValue) return "Recent";
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return "Recent";

  const now = new Date();
  const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ExamPulseWidget({ targetExam, className = "" }: ExamPulseWidgetProps) {
  const [updates, setUpdates] = useState<ExamUpdateItem[]>([]);
  const [streamLabel, setStreamLabel] = useState<string>("Target Exam");
  const [loading, setLoading] = useState<boolean>(true);
  const [isPending, startTransition] = useTransition();

  const fetchUpdates = (exam?: string) => {
    setLoading(true);
    startTransition(async () => {
      try {
        const res = await getExamScopedUpdatesAction(exam, 5);
        if (res.success && res.data) {
          setUpdates(res.data as unknown as ExamUpdateItem[]);
          setStreamLabel(res.streamLabel || "Target Exam");
        } else {
          setUpdates([]);
        }
      } catch (err) {
        console.error("Failed to load exam pulse updates", err);
        setUpdates([]);
      } finally {
        setLoading(false);
      }
    });
  };

  useEffect(() => {
    fetchUpdates(targetExam);
  }, [targetExam]);

  return (
    <AppleCard
      variant="default"
      padding="none"
      className={`overflow-hidden border border-zinc-200/90 dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] dark:shadow-none ${className}`}
    >
      {/* ── HEADER ── */}
      <div className="p-5 sm:p-6 pb-4 border-b border-zinc-100 dark:border-white/[0.06] bg-zinc-50/60 dark:bg-white/[0.01]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Exam Pulse
                </h3>
                <AppleBadge variant="emerald" size="sm" dot>
                  {streamLabel}
                </AppleBadge>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Official notices verified & filtered exclusively for your target stream
              </p>
            </div>
          </div>

          {/* Sync indicator + Refresh button */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.05] text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              <span>Live Synced</span>
            </span>
            <button
              onClick={() => fetchUpdates(targetExam)}
              disabled={loading || isPending}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors disabled:opacity-50 cursor-pointer"
              title="Refresh Exam Pulse"
              aria-label="Refresh updates"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading || isPending ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ── BODY: LIST OR EMPTY STATE ── */}
      <div className="p-4 sm:p-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-3.5 rounded-xl border border-zinc-100 dark:border-white/[0.04] bg-zinc-50/50 dark:bg-white/[0.02] animate-pulse space-y-2"
              >
                <div className="flex items-center gap-2">
                  <div className="w-16 h-4 bg-zinc-200 dark:bg-white/[0.08] rounded-full" />
                  <div className="w-20 h-3 bg-zinc-200 dark:bg-white/[0.06] rounded" />
                </div>
                <div className="w-3/4 h-4 bg-zinc-200 dark:bg-white/[0.08] rounded" />
              </div>
            ))}
          </div>
        ) : updates.length === 0 ? (
          /* Zero-Spam Clean State */
          <div className="py-8 px-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
              All quiet on official portals
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              No new circulars or urgent admit cards issued for{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {streamLabel}
              </span>{" "}
              in the last 48 hours. Sentinel actively monitors official portals every 15 minutes.
            </p>
          </div>
        ) : (
          /* List of Updates */
          <div className="space-y-2.5">
            {updates.map((item) => {
              const badge = getUpdateTypeBadge(item.updateType);
              return (
                <div
                  key={item.id}
                  className="group relative p-3.5 sm:p-4 rounded-xl border border-zinc-200/70 dark:border-white/[0.06] bg-white dark:bg-[#151620] hover:border-zinc-300 dark:hover:border-white/15 hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <AppleBadge variant={badge.variant} size="sm">
                        {badge.label}
                      </AppleBadge>
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(item.publishedAt || item.detectedAt)}
                      </span>
                      {item.sourcePortal && (
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[150px]">
                          via {item.sourcePortal}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                      {item.title}
                    </h4>

                    {item.summaryEn && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                        {item.summaryEn}
                      </p>
                    )}
                  </div>

                  {/* Direct Link to Official Document */}
                  {item.officialUrl && (
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-xs font-medium text-zinc-700 dark:text-zinc-200 shrink-0 transition-colors cursor-pointer self-start sm:self-center"
                    >
                      <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                      <span>Official PDF</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── FOOTER HINT ── */}
      <div className="px-5 py-3 border-t border-zinc-100 dark:border-white/[0.04] bg-zinc-50/40 dark:bg-white/[0.01] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>
          Showing filtered bulletins for: <span className="font-semibold text-zinc-700 dark:text-zinc-300">{streamLabel}</span>
        </span>
        <span className="hidden sm:inline text-zinc-400 dark:text-zinc-500 font-mono">
          Anti-Spam Verified ✓
        </span>
      </div>
    </AppleCard>
  );
}
