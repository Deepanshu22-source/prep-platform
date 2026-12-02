"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  History, 
  ExternalLink, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Target, 
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Search,
  Filter
} from "lucide-react";
import type { AttemptHistoryItem } from "@/lib/analytics/deepAnalyticsEngine";

interface TestHistoryLayerProps {
  attempts: AttemptHistoryItem[];
  targetExam: string;
  cutoffMarks?: number;
  initialFilter?: "ALL" | "MOCK" | "DRILL";
  hideFilterTabs?: boolean;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "--";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

export default function TestHistoryLayer({
  attempts,
  targetExam,
  cutoffMarks = 142,
  initialFilter = "ALL",
  hideFilterTabs = false,
}: TestHistoryLayerProps) {
  const [filterMode, setFilterMode] = useState<"ALL" | "MOCK" | "DRILL">(initialFilter);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAttempts = attempts.filter((att) => {
    if (filterMode !== "ALL" && att.mode !== filterMode) return false;
    if (searchQuery.trim()) {
      return att.title.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  return (
    <div className="space-y-4 font-sans animate-in fade-in duration-150">
      {/* ── Layer Controls & Filter Bar ── */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {hideFilterTabs ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-zinc-900 dark:text-white">
                {filterMode === "MOCK" ? "Completed Full Shifts" : "Completed Practice Sprints"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-zinc-100 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300">
                {filteredAttempts.length}
              </span>
            </div>
          ) : (
            <div className="p-1 bg-zinc-100 dark:bg-white/[0.06] rounded-xl flex items-center text-xs font-medium">
              <button
                type="button"
                onClick={() => setFilterMode("ALL")}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterMode === "ALL"
                    ? "bg-white dark:bg-[#1A1C26] text-zinc-900 dark:text-white font-bold shadow-2xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                All Sessions ({attempts.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("MOCK")}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterMode === "MOCK"
                    ? "bg-white dark:bg-[#1A1C26] text-zinc-900 dark:text-white font-bold shadow-2xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Mocks ({attempts.filter((a) => a.mode === "MOCK").length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("DRILL")}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterMode === "DRILL"
                    ? "bg-white dark:bg-[#1A1C26] text-zinc-900 dark:text-white font-bold shadow-2xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Chapter PYQs ({attempts.filter((a) => a.mode === "DRILL").length})
              </button>
            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search papers or chapters..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </div>

      {/* ── Table Container ── */}
      {filteredAttempts.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] flex items-center justify-center mx-auto text-zinc-400">
            <History className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
            No Test Telemetry Recorded Yet
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
            Solve a full simulation mock or a chapter practice sprint to see your paper breakdowns, score progression, and question-level reviews here.
          </p>
          <div className="pt-2">
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <span>Explore PYQ Papers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02] text-zinc-500 dark:text-zinc-400 font-medium">
                  <th className="py-3 px-4 font-semibold">Test Session</th>
                  <th className="py-3 px-4 font-semibold">Date & Time</th>
                  <th className="py-3 px-4 font-semibold text-center">Net Score</th>
                  <th className="py-3 px-4 font-semibold text-center">Cutoff Status</th>
                  <th className="py-3 px-4 font-semibold text-center">Accuracy</th>
                  <th className="py-3 px-4 font-semibold text-center">Q Breakdown</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.04]">
                {filteredAttempts.map((att) => {
                  const isCleared = att.netScore >= cutoffMarks;
                  const scoreDisplay = att.netScore >= 0 ? `+${att.netScore}` : `${att.netScore}`;
                  
                  return (
                    <tr 
                      key={att.id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-900 dark:text-white max-w-[240px] sm:max-w-xs truncate block">
                              {att.title}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                              att.mode === "MOCK"
                                ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20"
                                : "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20"
                            }`}>
                              {att.mode === "MOCK" ? "Full Mock" : "PYQ Sprint"}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-400 block">
                            {att.attempted} questions attempted
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap font-mono text-[11px]">
                        {att.dateLabel || "Recent"}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-mono font-extrabold text-sm text-zinc-900 dark:text-white">
                          {scoreDisplay}
                        </span>
                        <span className="text-[10px] text-zinc-400 block font-mono">
                          /{att.maxPossibleMarks}m
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {att.mode !== "MOCK" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/[0.08]">
                            <span>Practice ({att.percentage}%)</span>
                          </span>
                        ) : isCleared ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <ShieldCheck className="w-3 h-3 text-emerald-500" />
                            <span>Cleared</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                            <ShieldAlert className="w-3 h-3 text-rose-500" />
                            <span>-{Number(Math.abs(cutoffMarks - att.netScore).toFixed(1))}m to Cutoff</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="space-y-1 inline-block min-w-[70px]">
                          <span className={`font-mono font-bold text-xs ${
                            att.accuracy >= 75
                              ? "text-emerald-600 dark:text-emerald-400"
                              : att.accuracy >= 50
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}>
                            {att.accuracy}%
                          </span>
                          <div className="w-full h-1 bg-zinc-100 dark:bg-white/[0.08] rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                att.accuracy >= 75 ? "bg-emerald-500" : att.accuracy >= 50 ? "bg-amber-500" : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, att.accuracy))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-mono">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{att.correct}C</span>
                          <span className="text-zinc-300 dark:text-white/20">•</span>
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">{att.wrong}W</span>
                          {att.skipped > 0 && (
                            <>
                              <span className="text-zinc-300 dark:text-white/20">•</span>
                              <span className="text-zinc-400">{att.skipped}S</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/results?attemptId=${encodeURIComponent(att.id)}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/10 text-zinc-900 dark:text-white text-xs font-semibold transition-all group-hover:border-zinc-300 dark:group-hover:border-white/20"
                        >
                          <span>Review</span>
                          <ExternalLink className="w-3 h-3 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
