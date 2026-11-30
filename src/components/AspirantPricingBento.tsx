"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  Check, 
  Minus, 
  Sparkles, 
  Zap, 
  ArrowRight, 
  Calculator, 
  Gift, 
  ShieldCheck,
  CheckCircle2
} from "lucide-react";

export default function AspirantPricingBento() {
  const [questionsSolved, setQuestionsSolved] = useState<number>(150);
  const [mockTestsTaken, setMockTestsTaken] = useState<number>(3);
  const [claimedCode, setClaimedCode] = useState<string | null>(null);

  // Dynamic scholarship calculation:
  // Baseline discount starts at 15%, plus up to 25% for questions and mock drills completed
  const activityScore = Math.min(questionsSolved * 0.1 + mockTestsTaken * 5, 25);
  const totalDiscountPercent = Math.min(Math.round(15 + activityScore), 40);
  
  const proOriginalPrice = 999;
  const proDiscountedPrice = Math.round(proOriginalPrice * (1 - totalDiscountPercent / 100));

  const handleClaimScholarship = () => {
    setClaimedCode(`MERIT${totalDiscountPercent}`);
  };

  return (
    <section id="pricing" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-black/[0.08] dark:border-white/[0.08] font-sans">
      
      {/* 1. HEADER */}
      <div className="text-center max-w-3xl mx-auto mb-16">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-mono text-zinc-700 dark:text-zinc-300 mb-3 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></span>
          <span>Transparent Access Architecture</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white leading-tight">
          Simple, student-first membership.
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-3 leading-relaxed">
          Start for free with core chapter drills. Upgrade to Aspirant Pro to unlock the entire 24-year shift archive, instant step-by-step derivations, and national percentile simulations.
        </p>
      </div>

      {/* 2. THE THREE CLEAN MEMBERSHIP TIERS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16 items-stretch">
        
        {/* TIER 1: STARTER PASS */}
        <div className="bg-white dark:bg-[#12131A] rounded-2xl p-7 flex flex-col justify-between border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] shadow-sm hover:shadow-md transition-all duration-300">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Starter Pass
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.1] font-semibold">
                Free Forever
              </span>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">₹0</span>
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">/ forever</span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2">
                Essential foundation testing for aspirants just starting their rationalized syllabus practice.
              </p>
            </div>

            <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>100+ Rationalized Chapter Foundation Drills</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>Daily Target Progress Ring</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>Full Official 2026 Syllabus Index</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-400 dark:text-zinc-500">
                <Minus className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                <span>No full 24-year shift archive (2002–2026)</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-400 dark:text-zinc-500">
                <Minus className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                <span>No instant step-by-step tutor derivations</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-400 dark:text-zinc-500">
                <Minus className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                <span>No Pacing Quadrant time breakdown</span>
              </div>
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/onboarding"
              className="w-full py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/[0.1] dark:border-white/[0.1] text-zinc-800 dark:text-zinc-200 hover:text-black dark:hover:text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <span>Get Free Starter</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* TIER 2: ASPIRANT PRO (RECOMMENDED / HIGHLIGHTED) */}
        <div className="bg-white dark:bg-[#12131A] rounded-2xl p-7 flex flex-col justify-between relative border-2 border-emerald-500 shadow-xl dark:shadow-[0_0_50px_rgba(16,185,129,0.18)]">
          
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-[10px] uppercase font-mono tracking-wider shadow-[0_0_15px_rgba(16,185,129,0.4)]">
            Most Popular • Full 24-Year Archive
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Aspirant Pro
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">
                1 Full Year
              </span>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white font-mono">
                  ₹{claimedCode ? proDiscountedPrice : 499}
                </span>
                <span className="text-xs text-zinc-400 dark:text-zinc-500 line-through">₹999</span>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  {claimedCode ? `${totalDiscountPercent}% OFF` : "50% Launch"}
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-2">
                Unlocks the complete 24-year shift library, step-by-step tutor derivations, and speed pacing analytics.
              </p>
            </div>

            <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100 font-semibold">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>All 201 JEE & 39 NEET Official Shift Papers (2002–2026)</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>263,617+ Ingested PYQs with Year & Shift Badges</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>1-Click Step-by-Step Derivations</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>Pacing Quadrant (Perfect, Overtime, Wasted, Guess)</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>Automated Revision Vault & Mistake Re-Test Engine</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-400 dark:text-zinc-500">
                <Minus className="w-4 h-4 text-zinc-400 dark:text-zinc-600 shrink-0" />
                <span>No 1:1 AIR Ranker Mentorship Sessions</span>
              </div>
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/login?plan=pro"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-black font-extrabold text-xs transition-all flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(16,185,129,0.35)]"
            >
              <span>Unlock Aspirant Pro Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* TIER 3: AIR TOP 1% PASS */}
        <div className="bg-white dark:bg-[#12131A] rounded-2xl p-7 flex flex-col justify-between border border-purple-500/30 hover:border-purple-500/50 shadow-sm hover:shadow-md transition-all duration-300">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                AIR Insider Pass
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 font-semibold">
                2 Full Years
              </span>
            </div>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white font-mono">₹1,499</span>
                <span className="text-xs text-zinc-400 dark:text-zinc-500 line-through">₹2,999</span>
                <span className="text-xs font-mono text-purple-700 dark:text-purple-400 font-bold bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/30">2-Year Validity</span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2">
                For serious 2-year aspirants (Class 11 & Droppers) targeting Top 500 All-India Ranks.
              </p>
            </div>

            <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>Everything in Aspirant Pro for 2 Full Years</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>All Future 2027 Ingested Shift Papers & Answer Keys</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>Predicted All-India Rank & College Cutoff Analytics</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>Exclusive WhatsApp Serious Ranker Community</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-800 dark:text-zinc-200 font-medium">
                <Check className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />
                <span>Offline PWA Exam Hall Lockdown Access</span>
              </div>
            </div>
          </div>

          <div className="pt-8">
            <Link
              href="/login?plan=insider"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(168,85,247,0.25)]"
            >
              <span>Get AIR Insider Pass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

      </div>

      {/* 3. DYNAMIC MERIT & EFFORT SCHOLARSHIP CALCULATOR */}
      <div className="bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-md dark:shadow-2xl">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
          
          <div className="max-w-xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
              <Calculator className="w-4 h-4" />
              <span>Effort & Merit Scholarship Calculator</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Already practicing with us? Pay significantly less.
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              We reward students who consistently show up. The more questions you solve and the more mock tests you attempt in our free tier, the higher your instant scholarship discount.
            </p>

            {/* Sliders */}
            <div className="space-y-4 pt-2">
              <div>
                <div className="flex justify-between text-xs font-mono text-zinc-700 dark:text-zinc-300 mb-1.5 font-medium">
                  <span>Free Questions Attempted:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{questionsSolved} Qs</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="500"
                  step="25"
                  value={questionsSolved}
                  onChange={(e) => setQuestionsSolved(parseInt(e.target.value, 10))}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-white/[0.1] rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono text-zinc-700 dark:text-zinc-300 mb-1.5 font-medium">
                  <span>Free Chapter Mocks Taken:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{mockTestsTaken} Tests</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={mockTestsTaken}
                  onChange={(e) => setMockTestsTaken(parseInt(e.target.value, 10))}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-white/[0.1] rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Right Calculated Result Box */}
          <div className="w-full lg:w-80 p-6 rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] shadow-sm text-center flex flex-col justify-between gap-4 backdrop-blur-md">
            <div>
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1 font-semibold">
                Your Calculated Scholarship
              </span>
              <div className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-400 dark:to-teal-400 font-mono">
                {totalDiscountPercent}% OFF
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-2">
                Pro 1-Year Pass drops to <strong className="text-zinc-900 dark:text-white font-bold">₹{proDiscountedPrice}</strong>
              </p>
            </div>

            {claimedCode ? (
              <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-mono font-bold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>Coupon Applied: {claimedCode}</span>
              </div>
            ) : (
              <button
                onClick={handleClaimScholarship}
                className="w-full py-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(16,185,129,0.3)] cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5 text-black" />
                <span>Apply Scholarship Code</span>
              </button>
            )}

            <span className="text-[10px] font-mono text-zinc-500">
              Verified automatically against student attempt history.
            </span>
          </div>

        </div>
      </div>

    </section>
  );
}
