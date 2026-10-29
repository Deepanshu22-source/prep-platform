"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  CheckCircle2, 
  ArrowRight, 
  Sparkles, 
  Clock, 
  BookOpen, 
  Target, 
  Layers, 
  ChevronRight,
  TrendingUp,
  RotateCcw,
  Zap
} from "lucide-react";

interface RoadmapLevel {
  id: string;
  level: string;
  number: string;
  title: string;
  subtitle: string;
  timeframe: string;
  tag: string;
  tagColor: string;
  description: string;
  checklist: string[];
  metrics: {
    label: string;
    value: string;
  }[];
  actionLink: string;
  actionText: string;
}

export default function ExamMasteryRoadmap() {
  const [activeExam, setActiveExam] = useState<"neet" | "jee">("neet");
  const [selectedLevelIndex, setSelectedLevelIndex] = useState(0);

  const levels: Record<string, RoadmapLevel[]> = {
    neet: [
      {
        id: "neet-l1",
        level: "Level 01",
        number: "01",
        title: "NCERT Rationalized Foundation",
        subtitle: "100% Core Mastery • Deleted Syllabus Stripped",
        timeframe: "Weeks 1–4",
        tag: "Core Foundations",
        tagColor: "bg-blue-50 text-blue-700 border-blue-200 font-semibold",
        description: "Zero out-of-syllabus wasted time. Every topic strictly calibrated against the official 2024–2026 NTA Rationalized NCERT curriculum across Botany (1,721 Qs), Zoology (1,883 Qs), Chemistry (1,831 Qs), and Physics (1,800 Qs).",
        checklist: [
          "Complete 102 rationalized chapter diagnostics",
          "Establish high-yield topic benchmarks (>85% target in Biology)",
          "Filter out legacy removed chapters (Cockroach anatomy, Solid State, etc.)",
          "Lock in NCERT direct assertion-reason question patterns"
        ],
        metrics: [
          { label: "Rationalized Chapters", value: "102 Chapters" },
          { label: "Active Bank", value: "7,235 Questions" },
          { label: "Syllabus Accuracy", value: "100% NTA Verified" }
        ],
        actionLink: "/library",
        actionText: "Explore 102 Chapters"
      },
      {
        id: "neet-l2",
        level: "Level 02",
        number: "02",
        title: "24-Year Shift Archive Decomposition",
        subtitle: "2002–2026 Official Papers • Shift-Tagged Practice",
        timeframe: "Weeks 5–10",
        tag: "PYQ Mastery",
        tagColor: "bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold",
        description: "Deconstruct every official NEET UG paper across all 39 shifts from 2002 to 2026. Filter questions by exact examination year and morning/afternoon shift to understand NTA paper difficulty trends.",
        checklist: [
          "Solve all 39 official NEET shift papers chapter-by-chapter",
          "Inspect verified year & shift tags on every single problem",
          "Master multi-statement match-the-column questions",
          "Identify recurring 5-year cyclical question archetypes"
        ],
        metrics: [
          { label: "Official Shift Papers", value: "39 Full Papers" },
          { label: "Ingested PYQs", value: "7,235 Questions" },
          { label: "Year Span", value: "2002 – 2026" }
        ],
        actionLink: "/library",
        actionText: "Browse Year & Shift Library"
      },
      {
        id: "neet-l3",
        level: "Level 03",
        number: "03",
        title: "Cognitive Speed & Behavioral Pacing",
        subtitle: "Pacing Quadrants • Eliminate Negative Mark Traps",
        timeframe: "Weeks 11–14",
        tag: "Speed Telemetry",
        tagColor: "bg-amber-50 text-amber-800 border-amber-200 font-semibold",
        description: "Raw accuracy without timing is fatal on NEET day. Classify every answer into Mathongo-grade behavioral buckets: Perfect Speed, Overtime (Correct but slow), Wasted (Wrong + slow), and Blind Guessing.",
        checklist: [
          "Target Biology sub-45-second per question threshold",
          "Flag 'Overtime' Physics questions draining more than 2.5 minutes",
          "Cut wasted time on question abandonment by >60%",
          "Benchmark speed against top 99th percentile aspirants"
        ],
        metrics: [
          { label: "Target Bio Pace", value: "< 45s / Question" },
          { label: "Telemetry Accuracy", value: "Sub-Second" },
          { label: "Wasted Time Reduction", value: "65% Avg" }
        ],
        actionLink: "/analytics",
        actionText: "View Pacing Telemetry"
      },
      {
        id: "neet-l4",
        level: "Level 04",
        number: "04",
        title: "Error Vault Liquidation Loop",
        subtitle: "Zero Recurring Blunders • Gemini AI Derivations",
        timeframe: "Weeks 15–18",
        tag: "Error Recovery",
        tagColor: "bg-purple-50 text-purple-700 border-purple-200 font-semibold",
        description: "Every incorrect and skipped question is automatically routed to your personal Revision Vault. Utilize 1-click Gemini AI diagnostics for isolated formulas, conceptual derivations, and re-attempt loops.",
        checklist: [
          "Auto-sync incorrect attempts into categorized weak spots",
          "Execute targeted re-test drills on marked questions only",
          "Generate step-by-step Gemini AI derivations and speed tricks",
          "Liquidate error log down to 0 unresolved mistakes"
        ],
        metrics: [
          { label: "Derivation Latency", value: "< 1.2s Gemini AI" },
          { label: "Retention Boost", value: "+34% Re-Attempt" },
          { label: "Error Capture", value: "100% Automated" }
        ],
        actionLink: "/vault",
        actionText: "Open Revision Vault"
      },
      {
        id: "neet-l5",
        level: "Level 05",
        number: "05",
        title: "National All-India CBT Simulation",
        subtitle: "3h 20m Full Lockdown • Exact NTA Protocol",
        timeframe: "Weeks 19–24",
        tag: "Exam Day Peak",
        tagColor: "bg-rose-50 text-rose-700 border-rose-200 font-semibold",
        description: "Experience the authentic NTA examination interface. Full 200-question paper, Section A & B choice handling, strict 200-minute timers, bilingual switching, and All-India percentile calculation.",
        checklist: [
          "Complete full-length 720-mark simulated mock tests",
          "Master Section B 10-out-of-15 question selection strategy",
          "Test under full screen lock-down without distraction",
          "Unlock detailed All-India Rank and predicted college cutoffs"
        ],
        metrics: [
          { label: "Simulation Mode", value: "100% NTA Standard" },
          { label: "Total Questions", value: "200 Questions" },
          { label: "Sectional Timer", value: "200 Minutes" }
        ],
        actionLink: "/exam?type=full",
        actionText: "Launch Full NTA Mock"
      }
    ],
    jee: [
      {
        id: "jee-l1",
        level: "Level 01",
        number: "01",
        title: "NCERT & JEE Rationalized Core",
        subtitle: "Physics, Chem, Math • 147 Core Chapters",
        timeframe: "Weeks 1–4",
        tag: "Foundations",
        tagColor: "bg-blue-50 text-blue-700 border-blue-200 font-semibold",
        description: "Calibrated for the 2024–2026 JEE Main rationalized curriculum. Excludes deleted topics (tangents to conics, communication systems, etc.) across 147 detailed syllabus chapters.",
        checklist: [
          "Master core theory across Physics, Chemistry, and Mathematics",
          "Solve 147 rationalized chapter foundation drills",
          "Verify topic cuts to avoid wasting hundreds of hours",
          "Build mental speed in single-correct conceptual questions"
        ],
        metrics: [
          { label: "Chapters Ingested", value: "147 Chapters" },
          { label: "Question Pool", value: "15,733 Questions" },
          { label: "Syllabus Status", value: "2026 Aligned" }
        ],
        actionLink: "/library",
        actionText: "Explore 147 Chapters"
      },
      {
        id: "jee-l2",
        level: "Level 02",
        number: "02",
        title: "201 Official Shift Papers (2002–2026)",
        subtitle: "15,733 Official PYQs • Shift & Year Tagged",
        timeframe: "Weeks 5–12",
        tag: "Archive Power",
        tagColor: "bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold",
        description: "India's most exhaustive official JEE Main question archive. Every January and April morning/evening shift paper from 2002 to 2026 fully indexed with exact difficulty tags.",
        checklist: [
          "Filter questions by specific year (2002 to 2026) and shift",
          "Tackle numerical integer-type questions with negative marking",
          "Master recurring high-weightage chapters (Calculus, Electrodynamics)",
          "Practice multi-concept bridge problems"
        ],
        metrics: [
          { label: "Official Papers", value: "201 Shift Papers" },
          { label: "Total JEE Questions", value: "15,733 Qs" },
          { label: "Years Covered", value: "24 Years Archive" }
        ],
        actionLink: "/library",
        actionText: "Explore Shift Archive"
      },
      {
        id: "jee-l3",
        level: "Level 03",
        number: "03",
        title: "Integer Numerical Accuracy & Time Bounds",
        subtitle: "Pacing Quadrants • Numerical Section Strategy",
        timeframe: "Weeks 13–16",
        tag: "Precision Control",
        tagColor: "bg-amber-50 text-amber-800 border-amber-200 font-semibold",
        description: "Section B numericals make or break JEE Main percentiles. Learn which 5 out of 10 to pick in under 90 seconds and prevent cognitive overtime fatigue.",
        checklist: [
          "Classify questions into Instant Solves vs Methodical Derivations",
          "Identify trap questions designed to steal 4+ minutes",
          "Calculate accuracy in integer response without options feedback",
          "Benchmark sectional velocity against 99.5+ percentile aspirants"
        ],
        metrics: [
          { label: "Section B Selection", value: "5 of 10 Numerical" },
          { label: "Target Math Pace", value: "< 2.5m / Question" },
          { label: "Telemetry Precision", value: "Milliseconds" }
        ],
        actionLink: "/analytics",
        actionText: "Check Speed Analytics"
      },
      {
        id: "jee-l4",
        level: "Level 04",
        number: "04",
        title: "Concept Liquidation & AI Derivations",
        subtitle: "Formula Diagnostics • Error Vault Re-Attempts",
        timeframe: "Weeks 17–20",
        tag: "Mistake Mastery",
        tagColor: "bg-purple-50 text-purple-700 border-purple-200 font-semibold",
        description: "Transform every calculation slip and conceptual misunderstanding into permanent memory. Gemini AI breaks down formula derivations and competitive shortcuts.",
        checklist: [
          "Categorize mistakes: Calculation Slip vs Concept Gap",
          "1-Click Gemini AI step-by-step mathematical derivation",
          "Run dedicated 20-question re-tests on bookmarked traps",
          "Verify mastery until the chapter error count drops to zero"
        ],
        metrics: [
          { label: "Derivation Engine", value: "Gemini AI Fast" },
          { label: "Re-Attempt Pass Rate", value: "88% Target" },
          { label: "Revision Vault", value: "Persistent Sync" }
        ],
        actionLink: "/vault",
        actionText: "Access Revision Vault"
      },
      {
        id: "jee-l5",
        level: "Level 05",
        number: "05",
        title: "Official TCS iON 3-Hour Simulation",
        subtitle: "Real CBT Screen • Percentile & College Predictor",
        timeframe: "Weeks 21–26",
        tag: "National Simulation",
        tagColor: "bg-rose-50 text-rose-700 border-rose-200 font-semibold",
        description: "Replicate the exact TCS iON exam engine used on JEE Main day. Standard color states (Red, Green, Violet, Gray), question palette, and All-India percentile benchmark.",
        checklist: [
          "Complete full 300-mark simulated examinations",
          "Practice under rigorous 180-minute countdown timers",
          "Review detailed question-by-question cognitive audit",
          "Receive NIT & IIT cutoff predictions based on test score"
        ],
        metrics: [
          { label: "Exam Engine", value: "100% TCS iON Fidelity" },
          { label: "Total Marks", value: "300 Marks" },
          { label: "Duration", value: "180 Minutes" }
        ],
        actionLink: "/exam?type=full",
        actionText: "Launch JEE Simulation"
      }
    ]
  };

  const currentLevels = levels[activeExam] || levels.neet;
  const selectedLevel = currentLevels[selectedLevelIndex] || currentLevels[0];

  return (
    <section className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-black/[0.08] dark:border-white/[0.08] font-sans">
      
      {/* 1. SECTION HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-mono text-zinc-700 dark:text-zinc-300 mb-3 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
            <span>Structured Progression</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white leading-tight">
            The Roadmap to Top 1% Percentile
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-2 max-w-xl leading-relaxed">
            Five sequential, data-driven stages from fundamental syllabus mastery to official national exam hall simulation. No guesswork. Commit to the order.
          </p>
        </div>

        {/* Exam Switcher Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] self-start md:self-auto">
          <button
            onClick={() => { setActiveExam("neet"); setSelectedLevelIndex(0); }}
            className={`px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
              activeExam === "neet"
                ? "bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white font-bold shadow-sm border border-black/[0.08] dark:border-white/[0.16]"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
            }`}
          >
            NEET UG (7,235 Qs)
          </button>
          <button
            onClick={() => { setActiveExam("jee"); setSelectedLevelIndex(0); }}
            className={`px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
              activeExam === "jee"
                ? "bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white font-bold shadow-sm border border-black/[0.08] dark:border-white/[0.16]"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
            }`}
          >
            JEE Main (15,733 Qs)
          </button>
        </div>
      </div>

      {/* 2. LEVEL PROGRESSION STEPS DOCK */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mb-8">
        {currentLevels.map((lvl, idx) => {
          const isSelected = idx === selectedLevelIndex;
          return (
            <button
              key={lvl.id}
              onClick={() => setSelectedLevelIndex(idx)}
              className={`p-4 rounded-xl border text-left transition-all duration-200 relative overflow-hidden group flex flex-col justify-between min-h-[105px] cursor-pointer ${
                isSelected
                  ? "bg-emerald-500/10 border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/50"
                  : "bg-white dark:bg-[#12131A] border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] hover:bg-zinc-50 dark:hover:bg-white/[0.04] shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className={`text-[10px] font-mono tracking-wider font-bold uppercase ${
                  isSelected ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
                }`}>
                  {lvl.level}
                </span>
                <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                  {lvl.timeframe}
                </span>
              </div>

              <div>
                <h4 className={`text-xs font-semibold tracking-tight line-clamp-1 mt-2 ${
                  isSelected ? "text-zinc-900 dark:text-white font-bold" : "text-zinc-700 dark:text-zinc-300 group-hover:text-black dark:group-hover:text-white"
                }`}>
                  {lvl.title}
                </h4>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {lvl.tag}
                </p>
              </div>

              {isSelected && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-400 to-teal-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* 3. ACTIVE LEVEL SPOTLIGHT CARD */}
      <div className="bg-white dark:bg-[#12131A] rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-md dark:shadow-2xl border border-black/[0.08] dark:border-white/[0.08]">
        
        <div className="relative z-10 flex flex-col lg:flex-row gap-8 justify-between">
          
          {/* Left Column: Details & Checklist */}
          <div className="lg:max-w-2xl space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-xs font-mono font-bold text-zinc-500 dark:text-zinc-400">
                  {selectedLevel.level} • {selectedLevel.timeframe}
                </span>
                <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${selectedLevel.tagColor}`}>
                  {selectedLevel.tag}
                </span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white mb-2">
                {selectedLevel.title}
              </h3>
              <p className="text-xs sm:text-sm font-medium text-emerald-600 dark:text-emerald-400">
                {selectedLevel.subtitle}
              </p>
            </div>

            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {selectedLevel.description}
            </p>

            {/* Tactical Checklist */}
            <div className="space-y-2.5 pt-2">
              <h5 className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                Milestone Deliverables
              </h5>
              <div className="space-y-2">
                {selectedLevel.checklist.map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs text-zinc-800 dark:text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action CTA */}
            <div className="pt-4 flex flex-wrap items-center gap-3">
              <Link
                href={selectedLevel.actionLink}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-xs hover:from-emerald-400 hover:to-teal-400 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] inline-flex items-center gap-2"
              >
                <span>{selectedLevel.actionText}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                Level {selectedLevel.number} of 05 • Fully Integrated in Platform
              </span>
            </div>
          </div>

          {/* Right Column: Key Metrics Bento */}
          <div className="lg:w-72 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-black/[0.08] dark:border-white/[0.08] pt-6 lg:pt-0 lg:pl-8">
            <div className="space-y-3">
              <h5 className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                Stage Specifications
              </h5>

              {selectedLevel.metrics.map((m, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08]">
                  <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 block mb-0.5">
                    {m.label}
                  </span>
                  <span className="text-sm font-bold text-zinc-900 dark:text-white font-mono">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold mb-1">
                <Zap className="w-3.5 h-3.5" />
                <span>Next-Gen CBT Standard</span>
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Every level links directly to real-time question telemetry and verified year/shift historical archives.
              </p>
            </div>
          </div>

        </div>

      </div>

    </section>
  );
}
