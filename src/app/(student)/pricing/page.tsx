"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Check, Zap, Sparkles, ArrowUpRight } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { upgradeToProAction, getUserProfile } from "@/actions/user";

export default function PricingPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [activated, setActivated] = useState(false);
  const [isProFromDb, setIsProFromDb] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    getUserProfile(user.id)
      .then((p) => {
        if (p?.isPro) setIsProFromDb(true);
      })
      .catch(() => {});
  }, [user?.id]);

  const handleActivateEarlyAccess = async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await upgradeToProAction();
    setLoading(false);
    if (res.success) {
      setActivated(true);
      setIsProFromDb(true);
    } else {
      setErrorMsg(res.error || "Sign in to bind Early Access Pro to your account.");
    }
  };

  const proActive = Boolean(isProFromDb || activated);

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 font-sans">
      {/* Header */}
      <div className="text-center mb-12 space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/25 rounded-full text-xs font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
          <Zap className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          Early Access Release • 100% Free
        </div>
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
          Full Pro intelligence, unlocked for every aspirant.
        </h1>
        <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto leading-relaxed">
          During our Early Access launch, every verified PYQ shift, AI step-by-step derivation, and mistake-tracking tool is completely free—no credit card required.
        </p>
      </div>

      {activated && (
        <div className="mb-8 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-center text-sm font-medium text-emerald-700 dark:text-emerald-300 shadow-lg shadow-emerald-500/10">
          Early Access Pro is linked to your account for 12 months at ₹0.
        </div>
      )}

      {errorMsg && (
        <div className="mb-8 p-4 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-center text-xs font-medium text-amber-800 dark:text-amber-300">
          {errorMsg}
        </div>
      )}

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* 1. GUEST INSTANT ACCESS */}
        <div className="p-8 glass-panel rounded-3xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                Instant Guest Mode
              </h2>
              <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 uppercase px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] font-semibold">
                No Login Needed
              </span>
            </div>

            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                ₹0
              </span>
              <span className="text-xs text-zinc-500 font-mono">/ forever</span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Jump straight into official PYQs and mock papers from this browser with private per-device progress tracking.
            </p>

            <div className="space-y-3 pt-4 border-t border-black/[0.06] dark:border-white/[0.06]">
              {[
                "262,000+ verified Past Year Questions across 28 active exams",
                "Chapter-wise & shift-wise practice workspace",
                "Instant score evaluation & cached AI explanations",
                "Device-local Error Log & Revision Vault",
              ].map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300"
                >
                  <Check className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <Link
            href="/library"
            className="w-full mt-8 py-3 bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.05] dark:hover:bg-white/[0.09] text-zinc-800 dark:text-zinc-200 font-semibold text-xs rounded-xl text-center transition-colors border border-black/[0.08] dark:border-white/[0.08]"
          >
            Browse PYQ Library
          </Link>
        </div>

        {/* 2. EARLY ACCESS PRO */}
        <div className="p-8 glass-panel border border-emerald-500/40 rounded-3xl flex flex-col justify-between relative shadow-2xl shadow-emerald-950/15">
          <div className="absolute -top-3 right-6 px-3 py-0.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-[10px] tracking-wider uppercase rounded-full shadow-md">
            Free Early Access
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                PrepPlatform PRO{" "}
                <Sparkles className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              </h2>
            </div>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
                ₹0
              </span>
              <span className="text-sm text-zinc-400 line-through font-mono">
                ₹50/mo
              </span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                Early Access Beta
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-6 leading-relaxed">
              Sign in to sync your telemetry, bookmarks, mistake tags, and national leaderboard rank across mobile and desktop.
            </p>

            <div className="space-y-3 pt-4 border-t border-black/[0.08] dark:border-white/[0.08]">
              {[
                "Cross-device cloud sync for Attempts, Vault & Error Log",
                "Unlimited Full Mock Tests & Printable CBSE Board Papers",
                "On-demand AI Topper Derivations & Mistake Diagnosis",
                "Behavioral Speed Badges & 1-Tap Mistake Tagging",
                "100% Ad-Free & Distraction-Free Midnight Obsidian UI",
              ].map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-zinc-800 dark:text-zinc-100"
                >
                  <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="font-medium">{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {user?.id ? (
            <button
              onClick={handleActivateEarlyAccess}
              disabled={loading || proActive}
              className="w-full mt-8 py-3 bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-bold text-xs rounded-xl transition-all text-center cursor-pointer disabled:opacity-60 shadow-md shadow-black/10 dark:shadow-white/10"
            >
              {loading
                ? "Activating Early Access..."
                : proActive
                ? "✓ Early Access Pro Active"
                : "Claim Free Early Access Pro →"}
            </button>
          ) : (
            <Link
              href="/login"
              className="w-full mt-8 py-3 bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-bold text-xs rounded-xl transition-all inline-flex items-center justify-center gap-1.5 shadow-md shadow-black/10 dark:shadow-white/10"
            >
              <span>Sign In to Sync Free Pro</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-zinc-500 font-mono mt-8">
        No payment gateway or card required during Early Access • All 28 active exam banks unlocked
      </p>
    </div>
  );
}
