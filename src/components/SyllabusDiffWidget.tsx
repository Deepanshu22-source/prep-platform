"use client";

// ============================================================================
// FILE: src/components/SyllabusDiffWidget.tsx
// PURPOSE: Interactive, student-friendly visual difference engine for
//          syllabus updates, deleted chapters, and exam pattern modifications.
// ============================================================================

import React, { useState, useMemo } from "react";
import {
  SyllabusDiffReport,
  DiffAction,
} from "@/lib/sentinel/syllabus-diff-types";
import {
  Sparkles,
  PlusCircle,
  MinusCircle,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  ArrowRight,
  ListChecks,
} from "lucide-react";

interface SyllabusDiffWidgetProps {
  /** The syllabus difference data extracted from the notice */
  diff?: SyllabusDiffReport | Record<string, unknown> | null;

  /** Visual variant: 'dark' (for student /updates timeline) or 'light' (for admin) */
  variant?: "dark" | "light";

  /** Optional title override */
  title?: string;
}

export default function SyllabusDiffWidget({
  diff: rawDiff,
  variant = "dark",
  title,
}: SyllabusDiffWidgetProps) {
  const [activeTab, setActiveTab] = useState<"ALL" | "ADDED" | "REMOVED" | "MODIFIED">("ALL");
  const [copied, setCopied] = useState(false);

  // Cast or validate syllabus diff data
  const data = useMemo<SyllabusDiffReport | null>(() => {
    if (!rawDiff) return null;
    const d = rawDiff as unknown as SyllabusDiffReport;
    if (!d.hasSyllabusChanges) return null;
    return d;
  }, [rawDiff]);

  // Aggregate topics for tab display
  const allTopics = useMemo(() => {
    if (!data) return [];
    return [
      ...(data.addedTopics || []),
      ...(data.removedTopics || []),
      ...(data.modifiedTopics || []),
    ];
  }, [data]);

  // Filter topics based on active tab
  const filteredTopics = useMemo(() => {
    if (!data) return [];
    if (activeTab === "ADDED") return data.addedTopics || [];
    if (activeTab === "REMOVED") return data.removedTopics || [];
    if (activeTab === "MODIFIED") return data.modifiedTopics || [];
    return allTopics;
  }, [data, activeTab, allTopics]);

  if (!data) return null;

  const isDark = variant === "dark";
  const addedCount = data.addedTopics?.length || 0;
  const removedCount = data.removedTopics?.length || 0;
  const modifiedCount = data.modifiedTopics?.length || 0;
  const patternCount = data.patternChanges?.length || 0;

  const getActionBadge = (action: DiffAction) => {
    switch (action) {
      case "ADDED":
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
              isDark
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            <PlusCircle className="w-3 h-3" />
            <span>+ Added</span>
          </span>
        );
      case "REMOVED":
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
              isDark
                ? "bg-rose-500/10 text-rose-400 border border-rose-500/30"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            <MinusCircle className="w-3 h-3" />
            <span>- Dropped</span>
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
              isDark
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            <RefreshCw className="w-3 h-3" />
            <span>Modified</span>
          </span>
        );
    }
  };

  const copyDiffSummary = () => {
    const lines = [
      `🔄 ${data.examName} Revised Syllabus & Pattern Changes:`,
      "",
      `📌 Summary: ${data.overviewSummary}`,
      "",
    ];

    if (data.patternChanges && data.patternChanges.length > 0) {
      lines.push("⚡ Exam Pattern Shifts:");
      data.patternChanges.forEach((p) => {
        lines.push(`• ${p.parameter}: ${p.revisedPattern} (was: ${p.previousPattern})`);
      });
      lines.push("");
    }

    if (addedCount > 0) {
      lines.push(`🟢 Added Topics (${addedCount}):`);
      data.addedTopics.forEach((t) => lines.push(`• [${t.subject}] ${t.topic}`));
      lines.push("");
    }

    if (removedCount > 0) {
      lines.push(`🔴 Dropped Topics (${removedCount}):`);
      data.removedTopics.forEach((t) => lines.push(`• [${t.subject}] ${t.topic}`));
      lines.push("");
    }

    if (data.studentActionChecklist && data.studentActionChecklist.length > 0) {
      lines.push("🎯 Advice for Aspirants:");
      data.studentActionChecklist.forEach((item) => lines.push(`✓ ${item}`));
      lines.push("");
    }

    lines.push("Track live exam updates on PrepPlatform: https://prepplatform.in/updates");

    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`rounded-2xl border transition-all my-4 overflow-hidden ${
        isDark
          ? "bg-gradient-to-b from-zinc-900/90 to-zinc-950/90 border-zinc-800/80 text-zinc-100 shadow-xl"
          : "bg-white border-gray-200 text-gray-900 shadow-sm"
      }`}
    >
      {/* HEADER BAR */}
      <div
        className={`p-4 sm:p-5 border-b flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isDark ? "border-zinc-800/80 bg-zinc-900/40" : "border-gray-100 bg-gray-50/70"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`p-2 rounded-xl flex items-center justify-center ${
              isDark ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-100 text-indigo-700"
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base tracking-tight flex items-center gap-2">
              <span>{title || "Official Syllabus & Pattern Changes"}</span>
              {data.sessionOrYear && (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                    isDark ? "bg-zinc-800 text-zinc-300" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {data.sessionOrYear}
                </span>
              )}
            </h3>
            <p className={`text-[11px] ${isDark ? "text-zinc-400" : "text-gray-500"}`}>
              {data.examName} • Baseline Comparison with Active Chapters
            </p>
          </div>
        </div>

        {/* METRICS & SHARE BUTTON */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {addedCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold font-mono">
              +{addedCount} Added
            </span>
          )}
          {removedCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/30 text-[10px] font-bold font-mono">
              -{removedCount} Dropped
            </span>
          )}
          {patternCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-bold font-mono">
              {patternCount} Pattern Shifts
            </span>
          )}

          <button
            onClick={copyDiffSummary}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              copied
                ? "bg-emerald-600 text-white"
                : isDark
                ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/60"
                : "bg-gray-100 hover:bg-gray-200 text-gray-800"
            }`}
            title="Copy syllabus changes for WhatsApp/Telegram"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-zinc-400" />}
            <span>{copied ? "Copied" : "Share"}</span>
          </button>
        </div>
      </div>

      {/* OVERVIEW SUMMARY BOX */}
      <div className={`p-4 sm:p-5 border-b ${isDark ? "border-zinc-800/60 bg-zinc-950/30" : "border-gray-100 bg-blue-50/30"}`}>
        <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? "text-zinc-200" : "text-gray-800 font-medium"}`}>
          {data.overviewSummary}
        </p>
      </div>

      {/* PATTERN CHANGES COMPARISON TABLE (if any) */}
      {data.patternChanges && data.patternChanges.length > 0 && (
        <div className={`p-4 sm:p-5 border-b ${isDark ? "border-zinc-800/60" : "border-gray-100"}`}>
          <div className="flex items-center gap-1.5 mb-3 text-xs font-bold uppercase tracking-wider text-amber-500">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Structural Examination Pattern Shifts</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className={`border-b text-[10px] uppercase font-mono tracking-wider ${isDark ? "border-zinc-800 text-zinc-400" : "border-gray-200 text-gray-500"}`}>
                  <th className="py-2 pr-4 font-bold">Parameter</th>
                  <th className="py-2 px-4 font-bold">Previous Scheme</th>
                  <th className="py-2 pl-4 font-bold">Revised New Scheme</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {data.patternChanges.map((change, idx) => (
                  <tr key={idx} className="hover:bg-zinc-900/30">
                    <td className="py-2.5 pr-4 font-bold text-white whitespace-nowrap">
                      {change.parameter}
                    </td>
                    <td className={`py-2.5 px-4 ${isDark ? "text-zinc-400 line-through" : "text-gray-500 line-through"}`}>
                      {change.previousPattern}
                    </td>
                    <td className="py-2.5 pl-4 font-semibold text-emerald-400">
                      {change.revisedPattern}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TOPIC DIFF TABS */}
      {allTopics.length > 0 && (
        <>
          <div
            className={`px-4 py-2 border-b flex items-center gap-1 text-xs overflow-x-auto ${
              isDark ? "border-zinc-800/60 bg-zinc-950/40" : "border-gray-100 bg-gray-50/50"
            }`}
          >
            <button
              onClick={() => setActiveTab("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                activeTab === "ALL"
                  ? isDark
                    ? "bg-zinc-700 text-white"
                    : "bg-gray-800 text-white"
                  : isDark
                  ? "text-zinc-400 hover:text-zinc-200"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              All Topics ({allTopics.length})
            </button>

            {addedCount > 0 && (
              <button
                onClick={() => setActiveTab("ADDED")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "ADDED"
                    ? "bg-emerald-600 text-white"
                    : isDark
                    ? "text-emerald-400 hover:bg-emerald-500/10"
                    : "text-emerald-700 hover:bg-emerald-50"
                }`}
              >
                + Added ({addedCount})
              </button>
            )}

            {removedCount > 0 && (
              <button
                onClick={() => setActiveTab("REMOVED")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "REMOVED"
                    ? "bg-rose-600 text-white"
                    : isDark
                    ? "text-rose-400 hover:bg-rose-500/10"
                    : "text-rose-700 hover:bg-rose-50"
                }`}
              >
                - Dropped ({removedCount})
              </button>
            )}

            {modifiedCount > 0 && (
              <button
                onClick={() => setActiveTab("MODIFIED")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "MODIFIED"
                    ? "bg-amber-600 text-white"
                    : isDark
                    ? "text-amber-400 hover:bg-amber-500/10"
                    : "text-amber-700 hover:bg-amber-50"
                }`}
              >
                Modified ({modifiedCount})
              </button>
            )}
          </div>

          {/* TOPIC LIST */}
          <div className="p-4 sm:p-5 space-y-2.5">
            {filteredTopics.map((item, idx) => {
              const isRemoved = item.action === "REMOVED";
              const isAdded = item.action === "ADDED";

              return (
                <div
                  key={`${item.subject}-${item.topic}-${idx}`}
                  className={`p-3 rounded-xl border transition-all ${
                    isRemoved
                      ? isDark
                        ? "bg-rose-500/5 border-rose-500/20"
                        : "bg-rose-50/50 border-rose-200"
                      : isAdded
                      ? isDark
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-emerald-50/50 border-emerald-200"
                      : isDark
                      ? "bg-zinc-900/50 border-zinc-800/60"
                      : "bg-gray-50/70 border-gray-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      {getActionBadge(item.action)}
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${isDark ? "bg-zinc-800 text-zinc-300" : "bg-gray-200 text-gray-700"}`}>
                        {item.subject}
                      </span>
                    </div>

                    {item.matchedDatabaseChapterId && (
                      <span className="text-[10px] text-blue-400 font-mono flex items-center gap-1">
                        <span>Database Chapter Linked</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  <h4
                    className={`text-xs sm:text-sm font-bold ${
                      isRemoved
                        ? isDark
                          ? "text-rose-300 line-through"
                          : "text-rose-700 line-through"
                        : isAdded
                        ? isDark
                          ? "text-emerald-300"
                          : "text-emerald-800"
                        : isDark
                        ? "text-zinc-200"
                        : "text-gray-900"
                    }`}
                  >
                    {item.topic}
                  </h4>

                  {item.description && (
                    <p className={`text-[11px] mt-0.5 leading-relaxed ${isDark ? "text-zinc-400" : "text-gray-600"}`}>
                      {item.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* STUDENT ACTION CHECKLIST */}
      {data.studentActionChecklist && data.studentActionChecklist.length > 0 && (
        <div
          className={`border-t p-4 sm:p-5 text-xs ${
            isDark ? "border-zinc-800/80 bg-zinc-950/60" : "border-gray-100 bg-gray-50/50"
          }`}
        >
          <div className="flex items-center gap-1.5 mb-2 font-bold text-xs uppercase tracking-wider text-indigo-400">
            <ListChecks className="w-4 h-4" />
            <span>Preparation Guidance for Aspirants</span>
          </div>

          <div className="space-y-1.5">
            {data.studentActionChecklist.map((item, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="text-emerald-400 mt-0.5">✓</span>
                <span className={isDark ? "text-zinc-300" : "text-gray-700"}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
