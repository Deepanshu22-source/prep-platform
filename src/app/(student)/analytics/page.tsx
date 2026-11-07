"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import {
  getUserPacingAnalyticsAction,
  getMarksComparativeAnalytics,
  type MarksComparativeAnalyticsResult
} from "@/actions/analytics";
import {
  Activity,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  Zap,
  RotateCcw
} from "lucide-react";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import MarksDetailedAnalysis from "@/components/analytics/MarksDetailedAnalysis";
import { CognitivePacingReport } from "@/lib/analytics/pacing";

const CACHE_KEY_PREFIX = "prepplatform_analytics_v5_";

export default function AnalyticsPage() {
  const { user, targetExam, loading: userLoading } = useUser();

  // Instant 0ms hydration from localStorage cache
  const [marksData, setMarksData] = useState<MarksComparativeAnalyticsResult | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${targetExam || "SSC CGL (Tier 1)"}`);
        if (raw) return JSON.parse(raw).marksData || null;
      } catch {}
    }
    return null;
  });

  const [pacingReport, setPacingReport] = useState<CognitivePacingReport | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${targetExam || "SSC CGL (Tier 1)"}`);
        if (raw) return JSON.parse(raw).pacingReport || null;
      } catch {}
    }
    return null;
  });

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${targetExam || "SSC CGL (Tier 1)"}`);
        if (raw) return false;
      } catch {}
    }
    return true;
  });

  // Calculate behavioral buckets directly from cognitive pacing telemetry
  const buckets = useMemo(() => {
    if (pacingReport?.quadrants) {
      return {
        perfect: pacingReport.quadrants.pacesetter?.count || 0,
        overtime: pacingReport.quadrants.steadySolver?.count || 0,
        wasted: pacingReport.quadrants.timeSink?.count || 0,
        blindGuess: pacingReport.quadrants.blindGuess?.count || 0,
      };
    }
    return { perfect: 0, overtime: 0, wasted: 0, blindGuess: 0 };
  }, [pacingReport]);

  useEffect(() => {
    // Prevent double/triple firing while user auth session is still hydrating
    if (userLoading) return;

    let isMounted = true;
    const activeUserId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";

    // Only show full blocking loader if we have zero cached data to display
    if (!marksData && !pacingReport) {
      setLoading(true);
    }

    Promise.all([
      getUserPacingAnalyticsAction(activeUserId),
      getMarksComparativeAnalytics(activeUserId, targetExam)
    ])
      .then(([pacingRes, compRes]) => {
        if (!isMounted) return;

        let nextPacing = pacingReport;
        let nextMarks = marksData;

        if (pacingRes.success && pacingRes.report) {
          nextPacing = pacingRes.report;
          setPacingReport(nextPacing);
        }
        if (compRes.success) {
          nextMarks = compRes;
          setMarksData(nextMarks);
        }

        // Cache fresh telemetry in localStorage
        try {
          localStorage.setItem(
            `${CACHE_KEY_PREFIX}${targetExam}`,
            JSON.stringify({
              marksData: nextMarks,
              pacingReport: nextPacing
            })
          );
        } catch {}

        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch fresh analytics:", err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userLoading, user?.id, targetExam]);

  // Loading skeleton when no cache exists
  if (loading && !marksData) {
    return (
      <div className="min-h-full pb-36 max-w-5xl mx-auto px-4 sm:px-6 pt-6 font-sans space-y-8 animate-pulse">
        <div className="border-b border-zinc-200/80 dark:border-white/[0.08] pb-6 space-y-2">
          <div className="w-32 h-6 bg-zinc-200 dark:bg-white/[0.06] rounded-full" />
          <div className="w-48 h-8 bg-zinc-200 dark:bg-white/[0.06] rounded-xl" />
          <div className="w-72 h-4 bg-zinc-100 dark:bg-white/[0.04] rounded" />
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] space-y-4 shadow-xs">
          <div className="w-40 h-6 bg-zinc-200 dark:bg-white/[0.06] rounded" />
          <div className="w-full h-4 bg-zinc-100 dark:bg-white/[0.04] rounded-full" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-zinc-100 dark:bg-white/[0.03]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full pb-36 max-w-5xl mx-auto px-4 sm:px-6 pt-6 font-sans space-y-8">
      
      {/* ── 1. CLEAN APPLE / MARKS-STYLE HEADER STRIP ────── */}
      <div className="text-center sm:text-left border-b border-zinc-200/80 dark:border-white/[0.08] pb-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-500/20 text-[11px] font-mono text-blue-600 dark:text-blue-400 mb-2 font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          {targetExam || "Official PYQ Engine"}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
          Analysis
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-1">
          Analysis of your attempted PYQs and syllabus coverage
        </p>
      </div>

      {/* ── 2. MARKS-STYLE SERENE DASHBOARD (PROGRESS + 3 BAR CHARTS) ────── */}
      {marksData && (
        <MarksDetailedAnalysis data={marksData} targetExam={targetExam || "Official"} />
      )}

      {/* ── 3. PREPPLATFORM KILLER DIAGNOSTICS: COGNITIVE PACING RADAR ────── */}
      <div className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
            <Zap className="w-4 h-4 fill-current" />
            <span>Deep Cognitive Telemetry</span>
          </div>
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
            Cognitive Pacing & Behavioral Breakdown
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Real-time speed vs. accuracy calibration and blind guesswork detection against TCS & NTA cognitive benchmark thresholds.
          </p>
        </div>

        {/* Pacing Quadrant Chart */}
        {pacingReport ? (
          <div className="mb-6">
            <PacingQuadrantChart report={pacingReport} />
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-zinc-50 dark:bg-white/[0.02] border border-dashed border-zinc-200 dark:border-white/[0.08] text-center">
            <Activity className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
              Solve at least 5 questions in any Chapter Sprint to unlock your Speed vs. Accuracy Pacing Quadrant.
            </p>
          </div>
        )}

        {/* Behavioral Buckets Section */}
        {pacingReport && (
          <div>
            <div className="mb-3">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                Behavioral Time Buckets
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Perfect</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Correct &lt; Ideal Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-emerald-500 font-mono">
                  {buckets.perfect}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Overtime</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Correct &gt; Ideal Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-amber-500 font-mono">
                  {buckets.overtime}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Wasted</span>
                  <XCircle className="w-4 h-4 text-rose-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Wrong &gt; Ideal Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-rose-500 font-mono">
                  {buckets.wasted}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Blind Guess</span>
                  <HelpCircle className="w-4 h-4 text-orange-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Wrong &lt; Cognitive Floor</p>
                <p className="text-2xl sm:text-3xl font-bold text-orange-500 font-mono">
                  {buckets.blindGuess}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Actionable Re-attempt Weak Areas Banner */}
        <div className="bg-gradient-to-r from-rose-50 to-orange-50 dark:from-rose-950/20 dark:to-orange-950/20 rounded-2xl p-5 border border-rose-200/80 dark:border-rose-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-bold text-rose-950 dark:text-rose-200">
              Recover Lost Marks From Wasted & Guess Questions
            </h4>
            <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-0.5">
              Launch an immediate adaptive sprint targeting only your incorrect & overtime questions.
            </p>
          </div>
          <Link
            href="/error-log"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Open Mistake Vault</span>
          </Link>
        </div>

      </div>

    </div>
  );
}
