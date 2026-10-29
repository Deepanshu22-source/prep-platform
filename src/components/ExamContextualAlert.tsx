"use client";

// ============================================================================
// FILE: src/components/ExamContextualAlert.tsx
// PURPOSE: Contextual alert banner rendered inside specific exam rooms,
//          mock tests, or subject libraries when an active official notice
//          exists for that specific exam (e.g. NDA, SSC CGL).
// ============================================================================

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ExternalLink, ChevronRight, X, Zap } from "lucide-react";
import { ExamUpdate } from "@prisma/client";
import { getLiveUpdatesAction } from "@/actions/examUpdates";

interface ExamContextualAlertProps {
  /** The exam name to match against (e.g. "NDA", "SSC CGL", "JEE Main") */
  examName: string;
}

export default function ExamContextualAlert({ examName }: ExamContextualAlertProps) {
  const [activeAlert, setActiveAlert] = useState<ExamUpdate | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (!examName) return;

    getLiveUpdatesAction({ examName, limit: 1 }).then((res) => {
      if (res.success && res.data.length > 0) {
        setActiveAlert(res.data[0]);
      }
    });
  }, [examName]);

  if (isDismissed || !activeAlert) {
    return null;
  }

  const isCritical = activeAlert.importance === "CRITICAL";

  return (
    <div
      className={`my-4 p-3.5 sm:p-4 rounded-xl border backdrop-blur-sm transition-all ${
        isCritical
          ? "bg-red-950/30 border-red-500/40 text-red-200"
          : "bg-amber-950/30 border-amber-500/40 text-amber-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="relative flex h-2.5 w-2.5 mt-1 shrink-0">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              isCritical ? "bg-red-400" : "bg-amber-400"
            }`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
              isCritical ? "bg-red-500" : "bg-amber-500"
            }`}></span>
          </span>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-black/40 border border-white/10">
                Official {activeAlert.updateType.replace("_", " ")}
              </span>
              <span className="text-xs font-bold text-white tracking-tight">
                {activeAlert.title}
              </span>
            </div>

            <p className="text-xs opacity-90 leading-relaxed max-w-2xl">
              {activeAlert.summaryEn}
            </p>

            <div className="pt-1 flex items-center gap-3 text-xs">
              {activeAlert.cloudMirrorUrl ? (
                <a
                  href={activeAlert.cloudMirrorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="font-bold text-emerald-400 hover:text-emerald-300 underline inline-flex items-center gap-1"
                  title="High-speed Supabase CDN download (Zero 404s)"
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>⚡ Fast Cloud Mirror</span>
                </a>
              ) : activeAlert.officialUrl ? (
                <a
                  href={activeAlert.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline hover:opacity-80 inline-flex items-center gap-1"
                >
                  <span>Download Official PDF</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : null}
              <Link
                href="/updates"
                className="opacity-80 hover:opacity-100 hover:underline flex items-center gap-0.5"
              >
                <span>View All Updates</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsDismissed(true)}
          className="text-white/60 hover:text-white p-1 rounded hover:bg-white/10 transition-colors shrink-0"
          title="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
