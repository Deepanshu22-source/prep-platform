"use client";

// ============================================================================
// FILE: src/components/CutoffTableWidget.tsx
// PURPOSE: Interactive, mobile-responsive cutoff marks and merit table widget.
//          Renders category-wise cutoff scores, visual score distribution bars,
//          candidate counts, and 1-click WhatsApp/Telegram study group share.
// ============================================================================

import React, { useState, useMemo } from "react";
import {
  ExtractedCutoffTable,
  StandardExamCategory,
} from "@/lib/sentinel/cutoff-types";
import {
  Users,
  Award,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  SlidersHorizontal,
} from "lucide-react";

interface CutoffTableWidgetProps {
  /** The structured cutoff data extracted from the notice */
  cutoffs?: ExtractedCutoffTable | Record<string, unknown> | null;

  /** Visual variant: 'dark' (for student /updates timeline) or 'light' (for admin) */
  variant?: "dark" | "light";

  /** Optional title override */
  title?: string;
}

export default function CutoffTableWidget({
  cutoffs: rawCutoffs,
  variant = "dark",
  title,
}: CutoffTableWidgetProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedPostGroup, setSelectedPostGroup] = useState<string>("ALL");
  const [showNotes, setShowNotes] = useState(false);
  const [copied, setCopied] = useState(false);

  // Cast or validate cutoff data
  const data = useMemo<ExtractedCutoffTable | null>(() => {
    if (!rawCutoffs) return null;
    const c = rawCutoffs as unknown as ExtractedCutoffTable;
    if (!c.hasCutoffData || !Array.isArray(c.categories) || c.categories.length === 0) {
      return null;
    }
    return c;
  }, [rawCutoffs]);

  // Extract distinct post/tier groups if multiple exist
  const postGroups = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    data.categories.forEach((c) => {
      if (c.tierOrPost && c.tierOrPost.trim().length > 0) {
        set.add(c.tierOrPost.trim());
      }
    });
    return Array.from(set);
  }, [data]);

  // Filter categories by selected post and selected category code
  const filteredCategories = useMemo(() => {
    if (!data) return [];
    return data.categories.filter((item) => {
      if (selectedPostGroup !== "ALL" && item.tierOrPost && item.tierOrPost.trim() !== selectedPostGroup) {
        return false;
      }
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [data, selectedPostGroup, selectedCategory]);

  // Find maximum cutoff for progress bar scaling
  const maxScore = useMemo(() => {
    if (!data) return 100;
    if (data.maxMarks && data.maxMarks > 0) return data.maxMarks;
    const highest = Math.max(...data.categories.map((c) => c.cutoffMarks || 0));
    return highest > 0 ? highest * 1.15 : 100;
  }, [data]);

  if (!data) return null;

  // Category badge styles
  const getCategoryColor = (cat: StandardExamCategory | string) => {
    switch (cat) {
      case "UR":
        return variant === "dark"
          ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
          : "bg-amber-50 text-amber-800 border-amber-200";
      case "OBC":
        return variant === "dark"
          ? "bg-blue-500/10 text-blue-300 border-blue-500/30"
          : "bg-blue-50 text-blue-800 border-blue-200";
      case "EWS":
        return variant === "dark"
          ? "bg-purple-500/10 text-purple-300 border-purple-500/30"
          : "bg-purple-50 text-purple-800 border-purple-200";
      case "SC":
        return variant === "dark"
          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
          : "bg-emerald-50 text-emerald-800 border-emerald-200";
      case "ST":
        return variant === "dark"
          ? "bg-cyan-500/10 text-cyan-300 border-cyan-500/30"
          : "bg-cyan-50 text-cyan-800 border-cyan-200";
      case "ESM":
        return variant === "dark"
          ? "bg-orange-500/10 text-orange-300 border-orange-500/30"
          : "bg-orange-50 text-orange-800 border-orange-200";
      default:
        return variant === "dark"
          ? "bg-zinc-800 text-zinc-300 border-zinc-700"
          : "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  const copyCutoffSummary = () => {
    const lines = [
      `📊 ${data.examName} Official Cut-off Marks:`,
      ...data.categories.map(
        (c) =>
          `• ${c.category}: ${c.cutoffMarksFormatted}${
            c.candidatesAvailable ? ` (${c.candidatesAvailable.toLocaleString("en-IN")} candidates)` : ""
          }${c.tierOrPost ? ` [${c.tierOrPost}]` : ""}`
      ),
    ];
    if (data.totalCandidatesShortlisted) {
      lines.push(`Total Shortlisted: ${data.totalCandidatesShortlisted.toLocaleString("en-IN")}`);
    }
    lines.push("Live Exam Updates by PrepPlatform");

    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isDark = variant === "dark";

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
              isDark ? "bg-amber-500/10 text-amber-400" : "bg-amber-100 text-amber-700"
            }`}
          >
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base tracking-tight flex items-center gap-2">
              <span>{title || "Official Category-wise Cut-off Marks"}</span>
              {data.tierOrStage && (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full uppercase font-bold ${
                    isDark ? "bg-zinc-800 text-zinc-300" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {data.tierOrStage}
                </span>
              )}
            </h3>
            <p className={`text-[11px] ${isDark ? "text-zinc-400" : "text-gray-500"}`}>
              {data.examName} {data.session ? `(${data.session})` : ""}
            </p>
          </div>
        </div>

        {/* METRICS & SHARE BUTTON */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {data.totalCandidatesShortlisted && (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                isDark ? "bg-zinc-800/80 text-zinc-300 border border-zinc-700/60" : "bg-gray-100 text-gray-800"
              }`}
            >
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>{data.totalCandidatesShortlisted.toLocaleString("en-IN")} Shortlisted</span>
            </div>
          )}

          {data.maxMarks && (
            <div
              className={`px-2 py-1 rounded-lg text-xs font-mono font-semibold ${
                isDark ? "bg-zinc-800/80 text-zinc-400" : "bg-gray-100 text-gray-600"
              }`}
            >
              Max: {data.maxMarks}
            </div>
          )}

          <button
            onClick={copyCutoffSummary}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              copied
                ? "bg-emerald-600 text-white"
                : isDark
                ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/60"
                : "bg-gray-100 hover:bg-gray-200 text-gray-800"
            }`}
            title="Copy cutoffs to share on WhatsApp or Telegram"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-zinc-400" />}
            <span>{copied ? "Copied" : "Share"}</span>
          </button>
        </div>
      </div>

      {/* FILTER BAR (if multiple post groups or categories) */}
      {(postGroups.length > 1 || data.categories.length > 4) && (
        <div
          className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
            isDark ? "border-zinc-800/60 bg-zinc-950/40" : "border-gray-100 bg-gray-50/30"
          }`}
        >
          {/* Post Group Filter */}
          {postGroups.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? "text-zinc-500" : "text-gray-400"}`}>
                Post:
              </span>
              <button
                onClick={() => setSelectedPostGroup("ALL")}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                  selectedPostGroup === "ALL"
                    ? isDark
                      ? "bg-zinc-700 text-white"
                      : "bg-gray-800 text-white"
                    : isDark
                    ? "text-zinc-400 hover:text-zinc-200"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                All Lists
              </button>
              {postGroups.map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPostGroup(p)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                    selectedPostGroup === p
                      ? isDark
                        ? "bg-blue-600 text-white"
                        : "bg-blue-600 text-white"
                      : isDark
                      ? "text-zinc-400 hover:text-zinc-200"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            <SlidersHorizontal className={`w-3 h-3 ${isDark ? "text-zinc-500" : "text-gray-400"}`} />
            <button
              onClick={() => setSelectedCategory("ALL")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                selectedCategory === "ALL"
                  ? isDark
                    ? "bg-zinc-700 text-white"
                    : "bg-gray-800 text-white"
                  : isDark
                  ? "text-zinc-400 hover:text-zinc-200"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              All
            </button>
            {["UR", "OBC", "EWS", "SC", "ST", "ESM"].map((cat) => {
              const exists = data.categories.some((c) => c.category === cat);
              if (!exists) return null;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                    selectedCategory === cat
                      ? isDark
                        ? "bg-amber-600 text-white"
                        : "bg-amber-600 text-white"
                      : isDark
                      ? "text-zinc-400 hover:text-zinc-200"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CUTOFF LIST / TABLE BODY */}
      <div className="p-4 sm:p-5 space-y-3">
        {filteredCategories.length === 0 ? (
          <div className={`text-center py-6 text-xs ${isDark ? "text-zinc-500" : "text-gray-400"}`}>
            No cutoffs found matching the selected filter.
          </div>
        ) : (
          filteredCategories.map((item, idx) => {
            const percentage = Math.min(100, Math.max(10, (item.cutoffMarks / maxScore) * 100));

            return (
              <div
                key={`${item.category}-${item.tierOrPost || idx}`}
                className={`p-3.5 rounded-xl border transition-all ${
                  isDark
                    ? "bg-zinc-900/50 border-zinc-800/60 hover:border-zinc-700/80"
                    : "bg-gray-50/70 border-gray-200/80 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-mono font-black border ${getCategoryColor(
                        item.category
                      )}`}
                    >
                      {item.category}
                    </span>
                    <span className={`text-xs font-bold ${isDark ? "text-zinc-200" : "text-gray-800"}`}>
                      {item.categoryDisplay}
                    </span>
                    {item.tierOrPost && (
                      <span className={`text-[11px] ${isDark ? "text-zinc-400 font-mono" : "text-gray-500 font-mono"}`}>
                        • {item.tierOrPost}
                      </span>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="text-base sm:text-lg font-black tracking-tight text-amber-500 font-mono">
                      {item.cutoffMarksFormatted}
                    </span>
                    {item.maxMarks && (
                      <span className={`text-[11px] font-mono ml-1 ${isDark ? "text-zinc-500" : "text-gray-400"}`}>
                        / {item.maxMarks}
                      </span>
                    )}
                  </div>
                </div>

                {/* Relative Score Progress Bar */}
                <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-zinc-800" : "bg-gray-200"}`}>
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                {/* Subtext: Candidates & Tie-Breaker */}
                <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] gap-2">
                  <div className={isDark ? "text-zinc-400" : "text-gray-500"}>
                    {item.candidatesAvailable ? (
                      <span>
                        Candidates Shortlisted:{" "}
                        <strong className={isDark ? "text-zinc-200" : "text-gray-800"}>
                          {item.candidatesAvailable.toLocaleString("en-IN")}
                        </strong>
                      </span>
                    ) : null}
                  </div>

                  {item.dobOfLastCandidate && (
                    <div className={`font-mono text-[10px] ${isDark ? "text-zinc-500" : "text-gray-400"}`}>
                      DOB of last candidate: {item.dobOfLastCandidate}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* FOOTER: TIE-BREAKER CRITERIA & OFFICIAL NOTES */}
      {(data.tieBreakingCriteria || (data.notes && data.notes.length > 0)) && (
        <div
          className={`border-t px-4 py-3 text-xs ${
            isDark ? "border-zinc-800/80 bg-zinc-950/60 text-zinc-400" : "border-gray-100 bg-gray-50/50 text-gray-500"
          }`}
        >
          {data.tieBreakingCriteria && (
            <div className="flex items-start gap-1.5 mb-1.5">
              <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong className={isDark ? "text-zinc-300" : "text-gray-700"}>Tie-Breaking Rule: </strong>
                {data.tieBreakingCriteria}
              </span>
            </div>
          )}

          {data.notes && data.notes.length > 0 && (
            <div>
              <button
                onClick={() => setShowNotes(!showNotes)}
                className="flex items-center gap-1 font-bold text-[11px] hover:underline text-indigo-400"
              >
                <span>Official Notes & Caveats ({data.notes.length})</span>
                {showNotes ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showNotes && (
                <ul className="mt-2 space-y-1 list-disc list-inside text-[11px] leading-relaxed pl-1">
                  {data.notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
