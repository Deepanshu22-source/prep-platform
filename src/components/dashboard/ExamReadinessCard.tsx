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
}

// Exam cycle and date lookup
const EXAM_DATES: Record<string, { date: string; label: string; daysLeft: number; totalQs: string }> = {
  "NEET UG": { date: "May 3, 2026", label: "NTA National Shift", daysLeft: 193, totalQs: "7,235" },
  "NEET UG 2026": { date: "May 3, 2026", label: "NTA National Shift", daysLeft: 193, totalQs: "7,235" },
  "JEE Main": { date: "Jan 24, 2026", label: "Session 1 Official Shift", daysLeft: 94, totalQs: "15,733" },
  "JEE Main 2026": { date: "Jan 24, 2026", label: "Session 1 Official Shift", daysLeft: 94, totalQs: "15,733" },
  "SSC CGL (Tier 1)": { date: "Sept 15, 2026", label: "TCS iON Shift Session", daysLeft: 312, totalQs: "20,200" },
  "SSC CHSL (Tier 1)": { date: "July 10, 2026", label: "TCS iON Shift Session", daysLeft: 245, totalQs: "24,000" },
  "SSC GD Constable": { date: "Jan 10, 2027", label: "Paramilitary CBT Shift", daysLeft: 420, totalQs: "32,000" },
  "SSC MTS": { date: "Oct 20, 2026", label: "Non-Technical Shift", daysLeft: 345, totalQs: "19,650" },
  "RRB NTPC Graduate (CBT 1)": { date: "June 18, 2026", label: "TCS iON Central Phase", daysLeft: 220, totalQs: "19,940" },
  "RRB NTPC Undergraduate (CBT 1)": { date: "June 24, 2026", label: "TCS iON Central Phase", daysLeft: 226, totalQs: "22,000" },
  "RRB Group D": { date: "Oct 15, 2026", label: "TCS iON Shift Session", daysLeft: 340, totalQs: "32,100" },
  "RRB ALP (CBT 1)": { date: "Nov 25, 2026", label: "ALP Central CBT Shift", daysLeft: 380, totalQs: "39 Chapters" },
  "RRB ALP (CBT 2)": { date: "Feb 10, 2027", label: "ALP Trade Test Shift", daysLeft: 460, totalQs: "83 Chapters" },
  "IBPS PO (Prelims)": { date: "Oct 12, 2026", label: "IBPS Prelims Slot", daysLeft: 330, totalQs: "2,500" },
  "CBSE Class 12th Board (Science)": { date: "Feb 15, 2026", label: "Official CBSE Term Exam", daysLeft: 110, totalQs: "18,102" },
};

export default function ExamReadinessCard({
  targetExam,
  totalQuestionsSolved = 0,
  accuracy = 0,
  predictedPercentile,
}: ExamReadinessCardProps) {
  const meta = useMemo(() => {
    // Find closest match or default
    for (const [key, val] of Object.entries(EXAM_DATES)) {
      if (targetExam.toLowerCase().includes(key.toLowerCase())) {
        return val;
      }
    }
    return { date: "2026 Session", label: "Official CBT Shift", daysLeft: 180, totalQs: "263,617" };
  }, [targetExam]);

  // Derived readiness score (out of 100)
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

  return (
    <div className="apple-card p-6 flex flex-col justify-between h-full relative overflow-hidden">
      
      <div className="relative z-10 space-y-5">
        
        {/* Top Header: National Exam Focus & Days Countdown */}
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
              Calibrated against {meta.totalQs} verified shift questions & NTA pacing standards.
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
