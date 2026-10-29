"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Clock, 
  CheckCircle2, 
  RotateCcw, 
  Sparkles, 
  Zap, 
  HelpCircle, 
  ChevronRight,
  ShieldCheck,
  Award
} from "lucide-react";

export default function HeroCbtSimulatorWidget() {
  const [selectedOption, setSelectedOption] = useState<string>("B");
  const [activeQuestion, setActiveQuestion] = useState<number>(14);
  const [secondsLeft, setSecondsLeft] = useState<number>(10459); // ~2h 54m 19s
  const [isMarkedReview, setIsMarkedReview] = useState<boolean>(false);

  // Live timer tick
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const options = [
    { id: "A", text: "τ = 0 ,  F_net = I · L · B", isCorrect: false },
    { id: "B", text: "τ = N · I · A · B sin(θ) ,  F_net = 0", isCorrect: true },
    { id: "C", text: "τ = 0 ,  F_net = 0 (At all orientations)", isCorrect: false },
    { id: "D", text: "τ = I · A / B ,  F_net = 2 · I · L · B", isCorrect: false },
  ];

  return (
    <div className="w-full max-w-5xl mx-auto rounded-3xl p-1 bg-gradient-to-b from-emerald-500/30 via-teal-500/10 to-transparent shadow-[0_0_80px_rgba(16,185,129,0.15)] relative">
      
      {/* Glow Halo */}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-3/4 h-20 bg-emerald-500/20 blur-3xl rounded-full pointer-events-none" />

      {/* Main Terminal Body */}
      <div className="bg-[#090d1f] rounded-[22px] border border-white/[0.12] overflow-hidden backdrop-blur-2xl">
        
        {/* Terminal Header Bar (Authentic CBT Navbar) */}
        <div className="bg-[#060814] px-4 sm:px-6 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
          
          {/* Exam Title & Subject Tab */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono font-bold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE CBT SIMULATOR</span>
            </div>

            <span className="hidden sm:inline-block text-zinc-400 font-medium">|</span>

            <span className="text-zinc-200 font-semibold text-xs sm:text-sm">
              JEE Main 2026 • Physics (Section A)
            </span>
          </div>

          {/* Center / Right: Countdown Timer & Language Toggle */}
          <div className="flex items-center gap-3 sm:gap-4 font-mono">
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-white/[0.06] border border-white/[0.1]">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300 font-bold tracking-wider">{formatTime(secondsLeft)}</span>
            </div>

            <div className="hidden sm:flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 text-[10px]">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">EN</span>
              <span className="px-2 py-0.5 text-zinc-500 hover:text-zinc-300 cursor-pointer">HI</span>
            </div>

            <div className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-[11px]">
              <span>+4</span>
              <span className="text-zinc-500">/</span>
              <span className="text-rose-400">-1</span>
            </div>
          </div>

        </div>

        {/* Question Canvas & Palette Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[380px]">
          
          {/* Question Stem & Interactive Options (Col 1-8) */}
          <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.08]">
            <div>
              {/* Question Meta Row */}
              <div className="flex items-center justify-between mb-4 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.1] text-zinc-300 font-bold">
                  Question 14 of 30
                </span>
                <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Single Correct MCQ • Electromagnetism</span>
                </span>
              </div>

              {/* Question Text */}
              <h4 className="text-sm sm:text-base font-medium text-zinc-100 leading-relaxed mb-4">
                A rectangular planar coil of <span className="text-emerald-300 font-mono">N = 50</span> turns and area <span className="text-emerald-300 font-mono">A = 0.04 m²</span> carries a current of <span className="text-emerald-300 font-mono">I = 2.5 A</span> in a uniform magnetic field of <span className="text-emerald-300 font-mono">B = 0.6 T</span>. The magnetic dipole moment vector makes an angle <span className="text-emerald-300 font-mono">θ = 30°</span> with the field direction.
              </h4>

              <p className="text-xs sm:text-sm text-zinc-300 font-semibold mb-6">
                Determine the magnitude of the net magnetic torque <span className="font-mono text-cyan-300">(τ)</span> and net translational force <span className="font-mono text-cyan-300">(F_net)</span> exerted on the coil:
              </p>

              {/* Interactive Option Cards */}
              <div className="space-y-2.5">
                {options.map((opt) => {
                  const isSelected = selectedOption === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => setSelectedOption(opt.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 flex items-center justify-between group ${
                        isSelected
                          ? "bg-emerald-500/15 border-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/50"
                          : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.18] hover:bg-white/[0.06] text-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center transition-colors ${
                          isSelected
                            ? "bg-emerald-500 text-black shadow-sm"
                            : "bg-white/[0.08] text-zinc-300 group-hover:bg-white/[0.15]"
                        }`}>
                          {opt.id}
                        </span>
                        <span className="text-xs sm:text-sm font-mono tracking-tight font-medium">
                          {opt.text}
                        </span>
                      </div>

                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom CBT Navigation Controls */}
            <div className="mt-6 pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsMarkedReview(!isMarkedReview)}
                  className={`px-3.5 py-2 rounded-lg font-semibold transition-all border ${
                    isMarkedReview
                      ? "bg-purple-600/30 text-purple-300 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]"
                      : "bg-white/[0.04] text-purple-300 border-purple-500/30 hover:bg-purple-500/15"
                  }`}
                >
                  {isMarkedReview ? "★ Marked for Review" : "Mark for Review"}
                </button>

                <button
                  onClick={() => setSelectedOption("")}
                  className="px-3 py-2 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors font-medium"
                >
                  Clear Response
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/exam?type=full&year=2024&shift=04%20Apr%20Shift%201&submode=drill"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-bold text-xs transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center gap-1.5"
                >
                  <span>Save & Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

          </div>

          {/* Right Sidebar: Real-time Question Palette & Pacing Telemetry (Col 9-12) */}
          <div className="lg:col-span-4 p-5 sm:p-6 bg-[#070a17]/70 flex flex-col justify-between">
            <div>
              {/* Telemetry Pill */}
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 mb-5">
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    <span>Cognitive Telemetry</span>
                  </span>
                  <span className="text-zinc-400">Time: 42s</span>
                </div>
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>Pacing Classification</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-mono text-[10px] uppercase font-black">
                    PERFECT SPEED
                  </span>
                </div>
              </div>

              {/* Status Legend */}
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono mb-4 text-zinc-300">
                <div className="flex items-center gap-2 bg-white/[0.03] p-1.5 rounded border border-white/[0.05]">
                  <span className="w-3 h-3 rounded bg-emerald-500 shrink-0 font-bold text-[8px] text-black flex items-center justify-center">✓</span>
                  <span>Answered (22)</span>
                </div>
                <div className="flex items-center gap-2 bg-white/[0.03] p-1.5 rounded border border-white/[0.05]">
                  <span className="w-3 h-3 rounded bg-rose-500 shrink-0 font-bold text-[8px] text-white flex items-center justify-center">✗</span>
                  <span>Not Answered (4)</span>
                </div>
                <div className="flex items-center gap-2 bg-white/[0.03] p-1.5 rounded border border-white/[0.05]">
                  <span className="w-3 h-3 rounded bg-purple-500 shrink-0 font-bold text-[8px] text-white flex items-center justify-center">★</span>
                  <span>Marked (3)</span>
                </div>
                <div className="flex items-center gap-2 bg-white/[0.03] p-1.5 rounded border border-white/[0.05]">
                  <span className="w-3 h-3 rounded bg-zinc-700 shrink-0 font-bold text-[8px] text-zinc-300 flex items-center justify-center">1</span>
                  <span>Not Visited (1)</span>
                </div>
              </div>

              {/* Question Palette Grid (30 numbers) */}
              <div className="border border-white/[0.08] rounded-xl p-3 bg-black/30">
                <p className="text-[10px] font-mono uppercase text-zinc-400 mb-2 font-bold tracking-wider">
                  Physics (Section A) Palette
                </p>
                <div className="grid grid-cols-6 gap-1.5 font-mono text-xs">
                  {Array.from({ length: 30 }, (_, i) => {
                    const qNum = i + 1;
                    const isCurrent = qNum === 14;
                    let style = "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"; // answered
                    if (qNum === 14) style = "bg-emerald-500 text-black font-black border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]";
                    else if (qNum === 8 || qNum === 21) style = "bg-rose-500/20 text-rose-300 border-rose-500/40";
                    else if (qNum === 5 || qNum === 18) style = "bg-purple-500/20 text-purple-300 border-purple-500/40";
                    else if (qNum > 26) style = "bg-white/[0.04] text-zinc-500 border-white/[0.08]";

                    return (
                      <div
                        key={qNum}
                        onClick={() => setActiveQuestion(qNum)}
                        className={`h-7 rounded flex items-center justify-center cursor-pointer border text-[11px] transition-all hover:scale-105 ${style}`}
                      >
                        {qNum}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Quick Test Launcher */}
            <div className="mt-4 pt-3 border-t border-white/[0.08] text-center">
              <Link
                href="/exam?type=full&year=2024&shift=04%20Apr%20Shift%201&submode=drill"
                className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center justify-center gap-1 group"
              >
                <span>Launch Full NTA Screen Mode</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
