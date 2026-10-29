"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import HeroCbtSimulatorWidget from "@/components/HeroCbtSimulatorWidget";
import ExamMasteryRoadmap from "@/components/ExamMasteryRoadmap";
import { 
  Monitor, 
  Activity, 
  BookOpen, 
  Sparkles, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  FileX2, 
  Layers, 
  Zap, 
  ArrowRight,
  ShieldCheck
} from "lucide-react";
import Link from "next/link";

type TabId = "cbt" | "telemetry" | "syllabus" | "roadmap" | "ai";

interface TabItem {
  id: TabId;
  label: string;
  badge?: string;
  icon: React.ReactNode;
}

export default function InteractiveProductShowcase() {
  const [activeTab, setActiveTab] = useState<TabId>("cbt");

  const tabs: TabItem[] = [
    {
      id: "cbt",
      label: "CBT Exam Engine",
      badge: "TCS iON Fidelity",
      icon: <Monitor className="w-4 h-4" />
    },
    {
      id: "telemetry",
      label: "Cognitive Telemetry",
      badge: "Mathongo Grade",
      icon: <Activity className="w-4 h-4" />
    },
    {
      id: "syllabus",
      label: "2026 Syllabus Sync",
      badge: "NCERT Clean",
      icon: <BookOpen className="w-4 h-4" />
    },
    {
      id: "roadmap",
      label: "AIR 1 Roadmap",
      badge: "4-Level Path",
      icon: <TrendingUp className="w-4 h-4" />
    },
    {
      id: "ai",
      label: "Gemini AI Diagnostics",
      badge: "Instant Derivations",
      icon: <Sparkles className="w-4 h-4" />
    }
  ];

  return (
    <section id="features" className="py-16 sm:py-24 px-4 sm:px-6 max-w-6xl mx-auto font-sans relative">
      
      {/* SECTION HEADER */}
      <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold mb-3">
          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
          <span>Integrated Product Architecture</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 dark:text-white leading-tight">
          Every tool you need to break into the{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-600 dark:from-emerald-400 dark:via-teal-300 dark:to-cyan-400">
            99.9th percentile.
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-3 max-w-xl mx-auto leading-relaxed">
          Switch between live interactive modules to explore how our CBT interface, behavioral telemetry, and AI derivations eliminate preparation blind spots.
        </p>
      </div>

      {/* MANUS AI FLOATING TAB SWITCHER DOCK */}
      <div className="flex justify-center mb-10 overflow-x-auto pb-2 scrollbar-none">
        <div className="inline-flex items-center p-1.5 rounded-2xl bg-white/90 dark:bg-zinc-950/80 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-lg dark:shadow-2xl gap-1">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer select-none whitespace-nowrap ${
                  isActive
                    ? "text-black font-black"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                }`}
              >
                {/* Active Sliding Spring Glider */}
                {isActive && (
                  <motion.div
                    layoutId="productShowcaseGlider"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 shadow-[0_0_20px_rgba(52,211,153,0.4)] -z-10"
                  />
                )}

                <span className={isActive ? "text-black" : "text-emerald-500 dark:text-emerald-400"}>
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                      isActive
                        ? "bg-black/20 text-black font-extrabold"
                        : "bg-black/[0.05] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-500 font-medium"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB CONTENT PANELS WITH SMOOTH TRANSITIONS */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="relative"
        >
          {/* 1. CBT EXAM ENGINE TAB */}
          {activeTab === "cbt" && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs max-w-3xl mx-auto text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-white">Zero Exam Hall Surprises:</strong> Exact question palette, Section B 10-of-15 choice handling, and timer lockdowns used by NTA & TCS.
                  </span>
                </div>
                <Link 
                  href="/onboarding" 
                  className="font-mono text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-bold whitespace-nowrap flex items-center gap-1"
                >
                  Try Full Mock &rarr;
                </Link>
              </div>

              {/* RENDER THE INTERACTIVE LIVE CBT SIMULATOR */}
              <HeroCbtSimulatorWidget />
            </div>
          )}

          {/* 2. COGNITIVE TELEMETRY TAB */}
          {activeTab === "telemetry" && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs max-w-3xl mx-auto text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-white">Cognitive Pacing Engine:</strong> Identifies where you are losing marks not to lack of knowledge, but to clock mismanagement.
                  </span>
                </div>
                <Link 
                  href="/dashboard" 
                  className="font-mono text-amber-600 dark:text-amber-400 hover:text-amber-500 dark:hover:text-amber-300 font-bold whitespace-nowrap flex items-center gap-1"
                >
                  View Pacing Radar &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-emerald-500/30 space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Tier 01
                    </span>
                    <span className="text-xs font-mono text-zinc-500">&le; Ideal Time</span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Perfect Speed</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Answered correctly within standard time limits. Reinforces muscle memory and builds the base score without stressing the clock.
                  </p>
                  <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                    +4 Marks • Zero Clock Penalty
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-blue-500/30 space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                      Tier 02
                    </span>
                    <span className="text-xs font-mono text-zinc-500">&gt; Ideal Time</span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Overtime Correct</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Correct answer, but took 2–3x longer than optimal. This is a "time leak" that deprives easier questions at the end of the paper.
                  </p>
                  <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400 font-semibold pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                    Correct • Steals 90s from other Qs
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-amber-500/30 space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      Tier 03 • Danger
                    </span>
                    <span className="text-xs font-mono text-zinc-500">Slow + Wrong</span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Wasted Time Trap</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Spent over 2 minutes and still marked incorrectly or guessed under pressure. The single largest reason aspirants fail to finish papers.
                  </p>
                  <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400 font-semibold pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                    -1 Mark • 140s Lost Forever
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-rose-500/30 space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                      Tier 04 • Blind
                    </span>
                    <span className="text-xs font-mono text-zinc-500">&lt; 3 Seconds</span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Blind Guessing</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Wrong answers submitted with zero cognitive processing. Our algorithm automatically flags this to protect selection probability.
                  </p>
                  <div className="text-[11px] font-mono text-rose-700 dark:text-rose-400 font-semibold pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                    -1 Mark • Negative EV Gamble
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. 2026 RATIONALIZED SYLLABUS TAB */}
          {activeTab === "syllabus" && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs max-w-3xl mx-auto text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <FileX2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-white">Zero Deleted Content:</strong> Every question across NEET, JEE, and SSC is audited against NCERT 2024–2026 cuts.
                  </span>
                </div>
                <Link 
                  href="/library" 
                  className="font-mono text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 font-bold whitespace-nowrap flex items-center gap-1"
                >
                  Explore Library &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
                  <div className="space-y-3">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-md border border-rose-500/25 inline-block">
                      The Common Mistake
                    </span>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Outdated Test Series & Books</h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Legacy coaching books and generic test platforms still force students to solve deleted topics like Cockroach anatomy, Solid State, or obsolete SSC patterns, wasting 100+ critical hours.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-rose-600 dark:text-rose-400 font-mono font-semibold">
                    ❌ 100+ wasted revision hours
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-emerald-500/30 flex flex-col justify-between shadow-md dark:shadow-[0_0_30px_rgba(16,185,129,0.08)]">
                  <div className="space-y-3">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/25 inline-block">
                      The PrepPlatform Solution
                    </span>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white">NCERT 2026 Strict Sync</h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      All 263,617 questions are categorized against active official syllabi. Any reduced topics are clearly labeled with warning tags, while completely deleted chapters are removed from test banks.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-emerald-700 dark:text-emerald-400 font-mono font-bold">
                    ✓ 100% High-Yield Relevant Content
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-black/[0.08] dark:border-white/[0.08] flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
                  <div className="space-y-3">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-md border border-cyan-500/25 inline-block">
                      Direct PYQ Mapping
                    </span>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Chapter-by-Chapter Weightage</h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Practice by exact chapter with 25-year official question counts. See which topics have the highest probability of appearing on exam day based on recent shifts.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.06] text-xs text-cyan-700 dark:text-cyan-400 font-mono font-semibold">
                    ✓ Shift-by-Shift Trend Intelligence
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. AIR 1 ROADMAP TAB */}
          {activeTab === "roadmap" && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs max-w-3xl mx-auto text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-white">Structured AIR 1 Roadmap:</strong> Step-by-step 4-level progression designed to systematically eliminate weak concepts.
                  </span>
                </div>
                <Link 
                  href="/onboarding" 
                  className="font-mono text-purple-600 dark:text-purple-400 hover:text-purple-500 dark:hover:text-purple-300 font-bold whitespace-nowrap flex items-center gap-1"
                >
                  Start Phase 1 &rarr;
                </Link>
              </div>

              {/* RENDER THE ROADMAP COMPONENT */}
              <div className="bg-white dark:bg-transparent rounded-3xl p-1 sm:p-4 border border-black/[0.08] dark:border-none shadow-sm dark:shadow-none">
                <ExamMasteryRoadmap />
              </div>
            </div>
          )}

          {/* 5. GEMINI AI DIAGNOSTICS TAB */}
          {activeTab === "ai" && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs max-w-3xl mx-auto text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-900 dark:text-white">Gemini AI Tutor:</strong> Never get stuck on solutions. Instant formula isolation, step-by-step derivations, and competitive speed shortcuts.
                  </span>
                </div>
                <Link 
                  href="/error-log" 
                  className="font-mono text-purple-600 dark:text-purple-400 hover:text-purple-500 dark:hover:text-purple-300 font-bold whitespace-nowrap flex items-center gap-1"
                >
                  Try in Error Log &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-black/[0.08] dark:border-white/[0.08] space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-600 dark:text-purple-400">
                    <Zap className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Instant Derivations</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Clean, formatted LaTeX mathematical and conceptual breakdowns that explain the "why", not just the final letter option.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-black/[0.08] dark:border-white/[0.08] space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Isolated Formula Sheet</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Extracts the core formula used in the problem and saves it directly to your Smart Revision Vault with 1 click.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-950/80 border border-black/[0.08] dark:border-white/[0.08] space-y-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white">Speed Shortcuts</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Dimensional analysis tricks, option elimination strategies, and competitive shortcuts to solve 3-minute questions in 45 seconds.
                  </p>
                </div>
              </div>
            </div>
          )}

        </motion.div>
      </AnimatePresence>

    </section>
  );
}
