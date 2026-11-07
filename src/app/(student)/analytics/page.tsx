"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import {
  getDashboardAnalytics,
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
  ArrowUpRight,
  Zap,
  Target,
  RotateCcw,
  Sparkles
} from "lucide-react";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import MarksDetailedAnalysis from "@/components/analytics/MarksDetailedAnalysis";
import { CognitivePacingReport } from "@/lib/analytics/pacing";

export default function AnalyticsPage() {
  const { user, targetExam, loading: userLoading } = useUser();
  const [analytics, setAnalytics] = useState<any>(null);
  const [pacingReport, setPacingReport] = useState<CognitivePacingReport | null>(null);
  const [marksData, setMarksData] = useState<MarksComparativeAnalyticsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchAllAnalytics() {
      const activeUserId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
      setLoading(true);
      try {
        const [res, pacingRes, compRes] = await Promise.all([
          getDashboardAnalytics(activeUserId),
          getUserPacingAnalyticsAction(activeUserId),
          getMarksComparativeAnalytics(activeUserId, targetExam)
        ]);

        if (res.hasData) setAnalytics(res.stats);
        if (pacingRes.hasData && pacingRes.report) {
          setPacingReport(pacingRes.report);
        }
        if (compRes.success) {
          setMarksData(compRes);
        }
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchAllAnalytics();
  }, [user, targetExam]);

  if (userLoading || loading) {
    return (
      <div className="min-h-full pb-32 p-6 flex flex-col items-center justify-center pt-24 font-sans">
        <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mb-4" />
        <p className="text-xs text-zinc-500 font-medium">Calibrating attempt telemetry...</p>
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
        {analytics?.buckets && (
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
                  {analytics.buckets.perfect}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Overtime</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Correct &gt; Ideal Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-amber-500 font-mono">
                  {analytics.buckets.overtime}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Wasted</span>
                  <XCircle className="w-4 h-4 text-rose-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Wrong &gt; Ideal Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-rose-500 font-mono">
                  {analytics.buckets.wasted}
                </p>
              </div>

              <div className="bg-white dark:bg-[#12131A] rounded-2xl p-4 sm:p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Blind Guess</span>
                  <HelpCircle className="w-4 h-4 text-orange-500" />
                </div>
                <p className="text-[10px] text-zinc-400 mb-3">Wrong &lt; Cognitive Floor</p>
                <p className="text-2xl sm:text-3xl font-bold text-orange-500 font-mono">
                  {analytics.buckets.blindGuess}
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