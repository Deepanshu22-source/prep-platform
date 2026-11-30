"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Radio,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileText,
  Calendar,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { AppleBadge } from "@/components/ui";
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
  defaultExpanded?: boolean;
}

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
  });
}

export default function ExamPulseWidget({
  targetExam,
  className = "",
  defaultExpanded = false,
}: ExamPulseWidgetProps) {
  const [updates, setUpdates] = useState<ExamUpdateItem[]>([]);
  const [streamLabel, setStreamLabel] = useState<string>("Target Exam");
  const [loading, setLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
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

  // Loading state skeleton (compact bar)
  if (loading) {
    return (
      <div className={`p-3 rounded-2xl bg-zinc-50/80 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-3 animate-pulse ${className}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-white/20" />
          <div className="w-24 h-4 bg-zinc-200 dark:bg-white/10 rounded-md" />
          <div className="w-48 h-3.5 bg-zinc-200 dark:bg-white/10 rounded hidden sm:block" />
        </div>
        <div className="w-16 h-6 bg-zinc-200 dark:bg-white/10 rounded-lg shrink-0" />
      </div>
    );
  }

  // Zero updates state (calm, reassuring status)
  if (updates.length === 0) {
    return (
      <div className={`px-4 py-2.5 rounded-2xl bg-zinc-50/80 dark:bg-white/[0.02] border border-zinc-200/70 dark:border-white/[0.05] flex items-center justify-between gap-3 text-xs font-sans ${className}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-zinc-600 dark:text-zinc-400 truncate">
            <strong className="text-zinc-900 dark:text-zinc-200 font-semibold">{streamLabel} Pulse:</strong> All quiet on official portals. Zero urgent notices in last 48h.
          </span>
        </div>
        <Link
          href={`/updates?category=${encodeURIComponent(streamLabel)}`}
          className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
        >
          <span>All Bulletins</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  const primaryNotice = updates[0];
  const primaryBadge = getUpdateTypeBadge(primaryNotice.updateType);
  const isUrgent =
    primaryNotice.updateType === "ADMIT_CARD" ||
    primaryNotice.updateType === "EXAM_DATE" ||
    primaryNotice.updateType === "RESULT";

  return (
    <div
      className={`rounded-2xl transition-all duration-200 overflow-hidden font-sans border shadow-xs ${
        isUrgent
          ? "bg-amber-500/[0.04] dark:bg-amber-500/[0.06] border-amber-500/25 dark:border-amber-500/30"
          : "bg-white dark:bg-[#12131A] border-zinc-200/80 dark:border-white/[0.07]"
      } ${className}`}
    >
      {/* ── 1. COMPACT HERO BAR (Always Visible) ── */}
      <div className="p-3 sm:p-3.5 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        {/* Left: Stream Indicator & Headline */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isUrgent ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                isUrgent ? "bg-amber-500" : "bg-emerald-500"
              }`}
            />
          </span>

          <AppleBadge variant={primaryBadge.variant} size="sm">
            {primaryBadge.label}
          </AppleBadge>

          <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
            {primaryNotice.title}
          </span>

          <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0 hidden md:inline">
            • {formatDate(primaryNotice.publishedAt || primaryNotice.detectedAt)}
          </span>
        </div>

        {/* Right: Quick Actions */}
        <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
          {primaryNotice.officialUrl && (
            <a
              href={primaryNotice.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <FileText className="w-3 h-3 text-zinc-500" />
              <span>Official PDF</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>
          )}

          {updates.length > 1 && (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white bg-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <span>{isExpanded ? "Hide" : `${updates.length} Notices`}</span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <Link
            href={`/updates?category=${encodeURIComponent(streamLabel)}`}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 px-2 py-1 transition-colors flex items-center gap-1"
            title={`View full ${streamLabel} timeline`}
          >
            <span className="hidden xs:inline">Feed</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* ── 2. EXPANDED ACCORDION: Additional Goal Notices ── */}
      {isExpanded && updates.length > 1 && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-black/[0.06] dark:border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pb-1">
            <span>Official Circulars for {streamLabel}</span>
            <span>Anti-Spam Verified ✓</span>
          </div>

          <div className="space-y-2">
            {updates.slice(1).map((item) => {
              const badge = getUpdateTypeBadge(item.updateType);
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.04] flex items-center justify-between gap-3 hover:border-black/[0.08] dark:hover:border-white/10 transition-colors"
                >
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AppleBadge variant={badge.variant} size="sm">
                        {badge.label}
                      </AppleBadge>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {formatDate(item.publishedAt || item.detectedAt)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {item.title}
                    </p>
                  </div>

                  {item.officialUrl && (
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-300 shrink-0 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>PDF</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
