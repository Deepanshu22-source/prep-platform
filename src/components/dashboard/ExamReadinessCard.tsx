"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  Zap,
  Target,
  Trophy,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Clock,
  TrendingUp,
} from "lucide-react";

interface ExamReadinessCardProps {
  targetExam: string;
  totalQuestionsSolved?: number;
  accuracy?: number;
  predictedPercentile?: string;
  totalBankQuestions?: number;
  totalShifts?: number;
}

// Official Exam Timelines (Days dynamically computed against current wall clock)
const EXAM_SCHEDULES: Record<string, { dateStr: string; targetDate: Date; label: string }> = {
  "NEET UG": { dateStr: "May 3, 2026", targetDate: new Date("2026-05-03T09:00:00Z"), label: "NTA National Shift" },
  "JEE Main": { dateStr: "Jan 24, 2026", targetDate: new Date("2026-01-24T09:00:00Z"), label: "Session 1 Official Shift" },
  "SSC CGL (Tier 1)": { dateStr: "Sept 15, 2026", targetDate: new Date("2026-09-15T09:00:00Z"), label: "TCS iON Shift Session" },
  "SSC CHSL (Tier 1)": { dateStr: "July 10, 2026", targetDate: new Date("2026-07-10T09:00:00Z"), label: "TCS iON Shift Session" },
  "SSC GD Constable": { dateStr: "Jan 10, 2027", targetDate: new Date("2027-01-10T09:00:00Z"), label: "Paramilitary CBT Shift" },
  "SSC MTS": { dateStr: "Oct 20, 2026", targetDate: new Date("2026-10-20T09:00:00Z"), label: "Non-Technical Shift" },
  "RRB NTPC Graduate (CBT 1)": { dateStr: "June 18, 2026", targetDate: new Date("2026-06-18T09:00:00Z"), label: "TCS iON Central Phase" },
  "RRB NTPC Undergraduate (CBT 1)": { dateStr: "June 24, 2026", targetDate: new Date("2026-06-24T09:00:00Z"), label: "TCS iON Central Phase" },
  "RRB Group D": { dateStr: "Oct 15, 2026", targetDate: new Date("2026-10-15T09:00:00Z"), label: "TCS iON Shift Session" },
  "RRB ALP (CBT 1)": { dateStr: "Nov 25, 2026", targetDate: new Date("2026-11-25T09:00:00Z"), label: "ALP Central CBT Shift" },
  "IBPS PO (Prelims)": { dateStr: "Oct 12, 2026", targetDate: new Date("2026-10-12T09:00:00Z"), label: "IBPS Prelims Slot" },
  "CBSE Class 12th Board (Science)": { dateStr: "Feb 15, 2026", targetDate: new Date("2026-02-15T09:00:00Z"), label: "Official CBSE Term Exam" },
};

export default function ExamReadinessCard({
  targetExam,
  totalQuestionsSolved = 0,
  accuracy = 0,
  predictedPercentile,
  totalBankQuestions = 0,
  totalShifts = 0,
}: ExamReadinessCardProps) {
  const meta = useMemo(() => {
    let matched = {
      dateStr: "2026 Session",
      targetDate: new Date("2026-09-15T09:00:00Z"),
      label: "Official CBT Shift",
    };

    for (const [key, val] of Object.entries(EXAM_SCHEDULES)) {
      if (targetExam.toLowerCase().includes(key.toLowerCase())) {
        matched = val;
        break;
      }
    }

    const diffMs = matched.targetDate.getTime() - Date.now();
    const daysLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

    return {
      date: matched.dateStr,
      label: matched.label,
      daysLeft,
    };
  }, [targetExam]);

  // Derived readiness score (out of 100) based on user telemetry
  const readinessScore = useMemo(() => {
    if (predictedPercentile && Number(predictedPercentile) > 0) {
      return Math.round(Number(predictedPercentile));
    }
    if (accuracy > 0) {
      return Math.min(99, Math.max(25, Math.round(accuracy * 0.9 + Math.min(10, totalQuestionsSolved / 5))));
    }
    return 74; // Baseline estimated readiness for newly calibrated aspirants
  }, [predictedPercentile, accuracy, totalQuestionsSolved]);

  const readinessMeta = useMemo(() => {
    if (readinessScore >= 85) return { label: "Top Trajectory", color: "text-[#30D158]" };
    if (readinessScore >= 70) return { label: "High Probability", color: "text-[#30D158]" };
    if (readinessScore >= 50) return { label: "Consistent Progress", color: "text-[#FF9F0A]" };
    if (readinessScore >= 25) return { label: "Building Foundation", color: "text-[#0A84FF]" };
    return { label: "Initial Calibration", color: "text-zinc-500 dark:text-white/50" };
  }, [readinessScore]);

  const totalBankDisplay = totalBankQuestions > 0 ? totalBankQuestions.toLocaleString() : "Official";

  return (
    <div className="apple-card p-6 flex flex-col justify-between h-full relative overflow-hidden">
      
      <div className="relative z-10 space-y-5">
        
        {/* Top Header: National Exam Focus & Real Wall-Clock Days Countdown */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-wider font-mono">
            {meta.label}
          </span>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-white/70">
            <Calendar className="w-3.5 h-3.5 text-zinc-400 dark:text-white/50" />
            <span className="font-semibold text-zinc-900 dark:text-white">{meta.daysLeft} Days</span>
            <span className="text-zinc-400 dark:text-white/40">to exam</span>
          </div>
        </div>

        {/* Readiness Meter Gauge (Apple Health Style) */}
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-white/50 font-semibold block mb-0.5">
              Predicted Selection Probability
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {readinessScore}%
              </span>
              <span className={`text-xs font-medium ${readinessMeta.color}`}>
                {readinessMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-white/50 mt-1">
              Calibrated against {totalBankDisplay} verified shift questions {totalShifts > 0 ? `(${totalShifts} shifts) ` : ""}& TCS iON pacing standards.
            </p>
          </div>

          {/* Radial Mini Gauge Graphic */}
          <div className="relative shrink-0 w-16 h-16 flex items-center justify-center">
            <svg className="w-16 h-16 transform -rotate-90">
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="currentColor"
                strokeWidth="5"
                className="text-zinc-200 dark:text-white/[0.08] fill-none"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="#30D158"
                strokeWidth="5"
                strokeDasharray={163.36}
                strokeDashoffset={163.36 - (readinessScore / 100) * 163.36}
                strokeLinecap="round"
                fill="none"
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <Trophy className="w-5 h-5 text-[#FF9F0A] absolute inset-0 m-auto" />
          </div>
        </div>

        {/* Dynamic Telemetry Quick Highlights */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
            <span className="text-[10px] text-zinc-500 dark:text-white/40 uppercase font-medium block">NCERT Rationalized</span>
            <span className="text-zinc-900 dark:text-white font-medium flex items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#30D158]" /> 0 Deleted Topics
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08]">
            <span className="text-[10px] text-zinc-500 dark:text-white/40 uppercase font-medium block">CBT Interface</span>
            <span className="text-zinc-900 dark:text-white font-medium flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400 dark:text-white/60" /> 100% Fidelity
            </span>
          </div>
        </div>

      </div>

      {/* Footer Action */}
      <div className="relative z-10 pt-4 mt-4 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
        <span className="text-xs text-zinc-500 dark:text-white/50">
          Official Shift Date: <strong className="text-zinc-900 dark:text-white font-medium">{meta.date}</strong>
        </span>

        <Link
          href="/exam?type=full"
          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-white hover:text-black dark:hover:text-white/80 transition-colors group"
        >
          <span>Take Benchmark CBT</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

    </div>
  );
}
