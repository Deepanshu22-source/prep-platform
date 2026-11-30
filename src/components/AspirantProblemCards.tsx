"use client";

import React from "react";
import { AlertCircle, Clock, FileX2, CheckCircle2, ShieldCheck, Zap } from "lucide-react";

export default function AspirantProblemCards() {
  const problems = [
    {
      icon: <FileX2 className="w-5 h-5 text-rose-400" />,
      tag: "Syllabus Trap",
      tagColor: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      headline: "Deleted chapters quietly drain 100+ hours.",
      problemText: "Legacy books and outdated test series still test obsolete topics removed in the 2024–2026 NCERT rationalization. Solving deleted content gives false confidence while missing high-yield updates.",
      solutionHeadline: "100% NTA 2026 Rationalized Sync",
      solutionText: "Every question across our 7,235 NEET and 15,733 JEE questions is strictly calibrated against the official rationalized syllabus. Removed topics are flagged or eliminated."
    },
    {
      icon: <Clock className="w-5 h-5 text-amber-400" />,
      tag: "Cognitive Trap",
      tagColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      headline: "Raw accuracy without timing is fatal on exam day.",
      problemText: "A student with 85% accuracy who spends 3.5 minutes on Physics questions will leave 25 questions unattempted. Standard test platforms only show total marks, hiding fatal time-sink habits.",
      solutionHeadline: "Mathongo-Grade Speed & Accuracy Analytics",
      solutionText: "Our engine tracks sub-second cognitive time, categorizing every response into Perfect Speed, Overtime (Correct but slow), Wasted (Wrong + slow), and Blind Guessing."
    },
    {
      icon: <AlertCircle className="w-5 h-5 text-cyan-400" />,
      tag: "Interface Shock",
      tagColor: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
      headline: "Practicing on PDFs creates CBT exam-hall panic.",
      problemText: "Paper practice or mobile scroll apps fail to prepare students for the strict NTA & TCS iON desktop CBT interface, section bifurcations, unvisited question palettes, and countdown timers.",
      solutionHeadline: "Authentic NTA & TCS iON Simulation",
      solutionText: "Full lockdown simulation with authentic button states (Save & Next, Mark for Review), Section B 10-of-15 choices, and instant percentile analytics."
    }
  ];

  return (
    <section className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.08] font-sans">
      
      {/* HEADER */}
      <div className="max-w-3xl mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-[11px] font-mono text-zinc-300 mb-3 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
          <span>The Preparation Reality</span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight">
          Why traditional prep methods fail modern competitive exams.
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mt-3 leading-relaxed">
          The difference between a 90th percentile and 99.9th percentile is not intelligence—it is eliminating cognitive leakage, outdated syllabus traps, and unpaced attempts.
        </p>
      </div>

      {/* 3-COLUMN PROBLEM VS PLATFORM COMPARISON */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {problems.map((p, idx) => (
          <div 
            key={idx}
            className="glass-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between border border-white/[0.08] hover:border-emerald-500/30 transition-all duration-300 hover:shadow-[0_12px_32px_rgba(0,0,0,0.5)] group relative overflow-hidden"
          >
            <div>
              {/* Header Pill */}
              <div className="flex items-center justify-between mb-5">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center">
                  {p.icon}
                </div>
                <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${p.tagColor} font-semibold`}>
                  {p.tag}
                </span>
              </div>

              {/* Problem Statement */}
              <h3 className="text-lg font-bold tracking-tight text-white mb-2 leading-snug">
                {p.headline}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                {p.problemText}
              </p>
            </div>

            {/* Solution Box */}
            <div className="pt-5 border-t border-emerald-500/20 bg-emerald-950/20 -mx-6 -mb-6 p-6 rounded-b-2xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{p.solutionHeadline}</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                {p.solutionText}
              </p>
            </div>
          </div>
        ))}
      </div>

    </section>
  );
}
