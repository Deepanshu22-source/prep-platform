"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getDashboardAnalytics, getUserPacingAnalyticsAction } from "@/actions/analytics";
import { Activity, CheckCircle2, Clock, XCircle, HelpCircle, ArrowUpRight } from "lucide-react";
import PacingQuadrantChart from "@/components/PacingQuadrantChart";
import { CognitivePacingReport } from "@/lib/analytics/pacing";

export default function AnalyticsPage() {
  const { user, targetExam, loading: userLoading } = useUser();
  const [analytics, setAnalytics] = useState<any>(null);
  const [pacingReport, setPacingReport] = useState<CognitivePacingReport | null>(null);
  
  useEffect(() => {
    async function fetchAnalytics() {
      if (!user?.id) return;
      const [res, pacingRes] = await Promise.all([
        getDashboardAnalytics(user.id),
        getUserPacingAnalyticsAction(user.id)
      ]);

      if (res.hasData) setAnalytics(res.stats);
      if (pacingRes.hasData && pacingRes.report) {
        setPacingReport(pacingRes.report);
      }
    }
    fetchAnalytics();
  }, [user]);

  if (userLoading || (!analytics && !pacingReport)) {
    return (
      <div className="min-h-full pb-32 p-6 flex flex-col items-center justify-center pt-24 font-sans">
        {!analytics && !userLoading && (
          <div className="glass-panel rounded-3xl p-8 text-center max-w-md shadow-2xl border border-black/[0.08] dark:border-white/[0.08]">
            <div className="w-12 h-12 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center mx-auto mb-4 text-zinc-700 dark:text-zinc-300">
              <Activity className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">No Test Telemetry Yet</h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Complete any chapter test or full-length mock in the Library to generate Mathongo-grade Behavioral Buckets and Predictive Selection Probability.
            </p>
            <Link
              href="/library"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors shadow-md cursor-pointer"
            >
              <span>Go to Question Library</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-full pb-32 max-w-6xl mx-auto px-4 pt-6 font-sans">
      
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-2 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          {targetExam || "AI Insight Center"}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Performance Analytics</h1>
        <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1">Real-time accuracy calibration, behavioral time-bucketing, and cognitive pacing telemetry.</p>
      </div>

      {/* Primary KPI Grid */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {/* Predictive Probability Card */}
          <div className="md:col-span-2 glass-panel rounded-2xl p-7 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 font-semibold">
                  Predictive Selection Probability
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                  AIR Heuristic
                </span>
              </div>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-6xl sm:text-7xl font-bold tracking-tight text-zinc-900 dark:text-white font-mono">
                  {analytics.probability}%
                </span>
              </div>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-6 leading-relaxed max-w-lg">
              Calculated across {analytics.totalQuestions} questions with {analytics.accuracy}% accuracy, penalized for overtime drift and blind guesswork.
            </p>
          </div>

          {/* Mini Stats Column */}
          <div className="space-y-4">
            <div className="glass-panel rounded-2xl p-6 shadow-xl">
              <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 font-semibold">
                Raw Accuracy
              </span>
              <p className="text-3xl font-bold text-zinc-900 dark:text-white font-mono mt-2">{analytics.accuracy}%</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">Across all attempted chapters</p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-xl">
              <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 font-semibold">
                Total Mocks Taken
              </span>
              <p className="text-3xl font-bold text-zinc-900 dark:text-white font-mono mt-2">{analytics.totalAttempts}</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">Full, sectional & chapter tests</p>
            </div>
          </div>
        </div>
      )}

      {/* KILLER FEATURE PHASE 3: Cognitive Pacing Matrix & Blind Guess Radar */}
      {pacingReport && (
        <div className="mb-10">
          <PacingQuadrantChart report={pacingReport} />
        </div>
      )}

      {/* Behavioral Buckets Section */}
      {analytics?.buckets && (
        <div className="mt-10">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">Behavioral Time Breakdown</h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">Categorization of your answers against NTA & TCS cognitive benchmark thresholds.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">Perfect</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-4">Correct &lt; Ideal Time</p>
              <p className="text-3xl font-bold text-emerald-500 dark:text-emerald-400 font-mono">{analytics.buckets.perfect}</p>
            </div>

            <div className="glass-panel rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">Overtime</span>
                <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-4">Correct &gt; Ideal Time</p>
              <p className="text-3xl font-bold text-amber-500 dark:text-amber-400 font-mono">{analytics.buckets.overtime}</p>
            </div>

            <div className="glass-panel rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">Wasted</span>
                <XCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-4">Wrong &gt; Ideal Time</p>
              <p className="text-3xl font-bold text-rose-500 dark:text-rose-400 font-mono">{analytics.buckets.wasted}</p>
            </div>

            <div className="glass-panel rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-zinc-900 dark:text-white">Blind Guess</span>
                <HelpCircle className="w-4 h-4 text-orange-500 dark:text-orange-400" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-4">Wrong &lt; Cognitive Floor</p>
              <p className="text-3xl font-bold text-orange-500 dark:text-orange-400 font-mono">{analytics.buckets.blindGuess}</p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
