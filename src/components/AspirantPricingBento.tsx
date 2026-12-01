"use client";

import React from "react";
import Link from "next/link";
import { Check, Sparkles, Zap, ArrowRight, ShieldCheck } from "lucide-react";

export default function AspirantPricingBento() {
  return (
    <section
      id="pricing"
      className="py-20 px-4 sm:px-6 max-w-5xl mx-auto border-t border-black/[0.08] dark:border-white/[0.08] font-sans"
    >
      {/* 1. HEADER */}
      <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
          <Zap className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          <span>Early Access Release • 100% Free</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white leading-tight">
          Full Pro intelligence, unlocked for every aspirant.
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl mx-auto">
          During our Early Access launch, every verified PYQ shift, AI step-by-step derivation, adaptive 7-day study plan, and Revision Hub tool is completely free—no credit card required.
        </p>
      </div>

      {/* 2. UNIFIED TWO-TIER EARLY ACCESS CARDS (MATCHES /pricing 1:1) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* TIER 1: INSTANT GUEST MODE */}
        <div className="bg-white dark:bg-[#12131A] rounded-3xl p-7 sm:p-8 flex flex-col justify-between border border-black/[0.08] dark:border-white/[0.08] shadow-sm">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-zinc-900 dark:text-white">
                Instant Guest Mode
              </span>
              <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.1] font-semibold">
                No Login Needed
              </span>
            </div>

            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                ₹0
              </span>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                / forever
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Jump straight into official PYQs and mock papers from this browser with private per-device progress tracking.
            </p>

            <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3 text-xs">
              {[
                "262,000+ verified Past Year Questions across active exams",
                "Chapter-wise, Sectional, Custom & Full Shift practice",
                "Instant official marking scheme & cutoff evaluation",
                "Device-local Revision Hub (Mistakes & Saved PYQs)",
              ].map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium"
                >
                  <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/library"
              className="w-full py-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/[0.1] dark:border-white/[0.1] text-zinc-900 dark:text-zinc-100 font-semibold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <span>Browse PYQ Library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* TIER 2: PREPPLATFORM PRO (FREE EARLY ACCESS) */}
        <div className="bg-white dark:bg-[#12131A] rounded-3xl p-7 sm:p-8 flex flex-col justify-between relative border-2 border-emerald-500/60 shadow-xl dark:shadow-[0_0_45px_rgba(16,185,129,0.14)]">
          <div className="absolute -top-3 right-6 px-3.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-[10px] uppercase font-mono tracking-wider shadow-md">
            Free Early Access
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                PrepPlatform PRO
                <Sparkles className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              </span>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">
                12 Months Included
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                ₹0
              </span>
              <span className="text-sm text-zinc-400 line-through font-mono">
                ₹50/mo
              </span>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                Early Access Beta
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-6 leading-relaxed">
              Sign in to sync your telemetry, saved PYQs, mistake tags, and 7-day study plan across mobile and desktop.
            </p>

            <div className="pt-5 border-t border-black/[0.08] dark:border-white/[0.08] space-y-3 text-xs">
              {[
                "Cross-device cloud sync for Attempts, Analytics & Revision Hub",
                "80 daily AI Tutor doubt derivations & interactive PYQ quizzes",
                "Personalized 7-Day Adaptive Study Plan with auto-completion",
                "Pacing Quadrant & Behavioral Speed Diagnosis",
                "100% Ad-Free & Distraction-Free Midnight Obsidian UI",
              ].map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-zinc-900 dark:text-zinc-100 font-medium"
                >
                  <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/pricing"
              className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <span>Claim Free Early Access Pro</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3. TRUST NOTE */}
      <div className="mt-8 flex items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>Zero hidden paywalls, zero dark-pattern countdowns, zero credit card required.</span>
      </div>
    </section>
  );
}
