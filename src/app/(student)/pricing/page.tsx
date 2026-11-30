"use client";

import React, { useState } from "react";
import { Check, Zap, Sparkles } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { upgradeToProAction } from "@/actions/user";

export default function PricingPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    if (user?.id) {
      await upgradeToProAction(user.id);
    }
    setLoading(false);
    setSuccess(true);
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 font-sans">
      
      {/* Header */}
      <div className="text-center mb-12 space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-full text-xs font-mono text-zinc-600 dark:text-zinc-400 font-semibold">
          <Zap className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> Transparent Pricing
        </div>
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
          Straightforward plans for every aspirant.
        </h1>
        <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto leading-relaxed">
          Access verified past year questions, smart chapter-level tests, and real-time mistake tracking and speed analysis.
        </p>
      </div>

      {success && (
        <div className="mb-8 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-center text-sm font-medium text-emerald-700 dark:text-emerald-300 shadow-lg shadow-emerald-500/10">
          🎉 PrepPlatform PRO successfully activated! Full mock tests and AI analysis are now unlocked.
        </div>
      )}

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        
        {/* 1. FREE STARTER */}
        <div className="p-8 glass-panel rounded-3xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">Basic Starter</h2>
              <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] font-semibold">Active Plan</span>
            </div>

            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">₹0</span>
              <span className="text-xs text-zinc-500 font-mono">/ forever</span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Ideal for exploring syllabus chapters and taking foundational mock tests.
            </p>

            <div className="space-y-3 pt-4 border-t border-black/[0.06] dark:border-white/[0.06]">
              {[
                "Access to foundational chapter practice tests",
                "Full syllabus breakdowns for 52 competitive exams",
                "Basic timer and instant score evaluation",
                "Standard community ranking updates"
              ].map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <Check className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <button 
            disabled 
            className="w-full mt-8 py-3 bg-black/[0.04] dark:bg-white/[0.04] text-zinc-500 font-semibold text-xs rounded-xl cursor-default border border-black/[0.06] dark:border-white/[0.06]"
          >
            Current Plan
          </button>
        </div>

        {/* 2. PRO ACCESS */}
        <div className="p-8 glass-panel border border-purple-500/40 rounded-3xl flex flex-col justify-between relative shadow-2xl shadow-purple-950/20">
          
          <div className="absolute -top-3 right-6 px-3 py-0.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold text-[10px] tracking-wider uppercase rounded-full shadow-md">
            Recommended
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                PrepPlatform PRO <Sparkles className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400" />
              </h2>
            </div>

            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">₹50</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">/ month</span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-6 leading-relaxed">
              Complete access to high-yield PYQ tests, AI doubt explanation, and topper analytics.
            </p>

            <div className="space-y-3 pt-4 border-t border-black/[0.08] dark:border-white/[0.08]">
              {[
                "Unlimited Full Mock Tests & Official Shift PYQs",
                "Instant AI Explanations & Step-by-Step Solutions",
                "Deep Behavioral Telemetry (Answer swaps, guess detection)",
                "Full Error Log tracking with one-click re-testing",
                "100% Ad-Free & Distraction-Free Test Environment"
              ].map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-800 dark:text-zinc-100">
                  <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="font-medium">{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <button 
            onClick={handleUpgrade}
            disabled={loading || success}
            className="w-full mt-8 py-3 bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-bold text-xs rounded-xl transition-all text-center cursor-pointer disabled:opacity-50 shadow-md shadow-black/10 dark:shadow-white/10"
          >
            {loading ? "Activating Pro..." : success ? "✓ Pro Plan Active" : "Upgrade to Pro — ₹50/mo ➔"}
          </button>
        </div>

      </div>

      <p className="text-center text-[11px] text-zinc-500 font-mono mt-8">
        Secured encrypted checkout • Cancel anytime from settings
      </p>

    </div>
  );
}
