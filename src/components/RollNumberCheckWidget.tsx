"use client";

// ============================================================================
// FILE: src/components/RollNumberCheckWidget.tsx
// PURPOSE: Interactive Micro-App for instant roll number qualification checks.
//          Allows students to enter their roll number and see if they are
//          shortlisted in < 100ms without opening a 200-page PDF.
// ============================================================================

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  XCircle,
  Sparkles,
  Share2,
  ArrowRight,
  ShieldCheck,
  RefreshCw
} from "lucide-react";
import { RollNumberCheckResult } from "@/lib/sentinel/roll-number-types";
import { checkRollNumberAction } from "@/actions/examUpdates";

interface RollNumberCheckWidgetProps {
  updateId: string;
  examName: string;
  totalShortlisted?: number;
  variant?: "dark" | "light";
  initialRollNumber?: string;
}

export default function RollNumberCheckWidget({
  updateId,
  examName,
  totalShortlisted,
  variant = "dark",
  initialRollNumber = ""
}: RollNumberCheckWidgetProps) {
  const [rollInput, setRollInput] = useState(initialRollNumber);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RollNumberCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDark = variant === "dark";

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = rollInput.trim();
    if (!clean) {
      setError("Please enter your roll number");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await checkRollNumberAction(updateId, clean);
      if (res.success && res.result) {
        setResult(res.result);
      } else {
        setError(res.error || "Failed to search roll number. Please try again.");
      }
    } catch {
      setError("Network error while searching result. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const shareQualification = (res: RollNumberCheckResult) => {
    const targetExam = res.examName || examName || "Official Exam";
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://prep-platform-gray.vercel.app";
    const text = encodeURIComponent(
      `🎉 I am QUALIFIED for ${targetExam}!\n\nRoll Number: ${res.searchedRollNumber}\nCheck your result instantly on PrepPlatform:\n${origin}/updates/${updateId}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-6 transition-all duration-200 ${
        isDark
          ? "bg-gradient-to-b from-zinc-900/90 via-zinc-950/90 to-zinc-950 border-zinc-800 shadow-xl"
          : "bg-gradient-to-b from-white via-gray-50/80 to-gray-50 border-gray-200 shadow-md"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isDark
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-emerald-50 border border-emerald-200 text-emerald-600"
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4
              className={`text-sm font-bold tracking-tight flex items-center gap-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              <span>Instant Qualification Finder</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold uppercase">
                Fast Search
              </span>
            </h4>
            <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-400" : "text-gray-500"}`}>
              {examName
                ? `Enter your roll number to check if shortlisted for ${examName}`
                : "Enter your roll number to check if you are shortlisted (no 200-page PDF search needed)"}
            </p>
          </div>
        </div>

        {totalShortlisted && (
          <div
            className={`px-3 py-1 rounded-xl text-xs font-mono font-semibold ${
              isDark
                ? "bg-zinc-900 text-zinc-300 border border-zinc-800"
                : "bg-gray-100 text-gray-700 border border-gray-200"
            }`}
          >
            {totalShortlisted.toLocaleString("en-IN")} Shortlisted Candidates
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
              isDark ? "text-zinc-500" : "text-gray-400"
            }`}
          />
          <input
            type="text"
            inputMode="numeric"
            value={rollInput}
            onChange={(e) => {
              setRollInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Enter Roll Number (e.g. 0812345, 2201048592)..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm font-mono tracking-wide focus:outline-none transition-all ${
              isDark
                ? "bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/60"
                : "bg-white border border-gray-300 text-gray-900 placeholder-gray-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs"
            }`}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-all disabled:opacity-50 shrink-0 shadow-lg shadow-emerald-600/20 active:scale-95"
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Searching...</span>
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5" />
              <span>Check Result ⚡</span>
            </>
          )}
        </button>
      </form>

      {error && <p className="text-xs text-red-400 mt-2 font-mono">⚠️ {error}</p>}

      {/* Result Display Banner */}
      {result && (
        <div
          className={`mt-4 p-4 sm:p-5 rounded-2xl border animate-in fade-in zoom-in-95 duration-200 ${
            result.isQualified
              ? isDark
                ? "bg-gradient-to-r from-emerald-950/70 via-emerald-900/40 to-zinc-950 border-emerald-500/50 text-white"
                : "bg-emerald-50/90 border-emerald-300 text-emerald-950"
              : isDark
              ? "bg-zinc-900/60 border-zinc-800 text-zinc-300"
              : "bg-gray-100/80 border-gray-300 text-gray-800"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                result.isQualified
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                  : "bg-zinc-800 text-zinc-400 border border-zinc-700"
              }`}
            >
              {result.isQualified ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-zinc-400" />
              )}
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                    result.isQualified
                      ? "bg-emerald-500 text-black shadow-sm"
                      : "bg-zinc-700 text-zinc-200"
                  }`}
                >
                  {result.isQualified ? "QUALIFIED / SHORTLISTED" : "NOT FOUND IN LIST"}
                </span>

                <span className="text-xs font-mono font-semibold opacity-75">
                  Roll: {result.searchedRollNumber}
                </span>

                {result.category && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-800/60 text-zinc-300">
                    Category: {result.category}
                  </span>
                )}
              </div>

              <h5 className="font-bold text-sm sm:text-base leading-snug mt-1">
                {result.celebrationMessage}
              </h5>

              <p className="text-xs opacity-80 mt-1 leading-relaxed">
                {result.adviceMessage}
              </p>

              {/* Action Buttons */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                {result.isQualified && (
                  <button
                    onClick={() => shareQualification(result)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md active:scale-95"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp 🎉</span>
                  </button>
                )}

                <Link
                  href={`/library?exam=${encodeURIComponent(examName || "SSC CGL (Tier 1)")}`}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isDark
                      ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                      : "bg-white hover:bg-gray-100 text-gray-800 border border-gray-300"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Practice Next Stage PYQs</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
