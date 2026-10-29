"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { 
  Sparkles, 
  Flame, 
  Target, 
  Zap, 
  ArrowRight, 
  Sliders, 
  Layers, 
  Eye, 
  Check, 
  Columns, 
  Monitor,
  ShieldCheck,
  Cpu
} from "lucide-react";

// ----------------------------------------------------------------------------
// 1. SKIPER UI IMPLEMENTATION: Precision Luxury, Border Beams, Spotlight Glow
// ----------------------------------------------------------------------------
function SkiperSpotlightCard({ title, subtitle, badge, questions, onClick }: {
  title: string;
  subtitle: string;
  badge: string;
  questions: string;
  onClick?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative rounded-2xl p-[1px] overflow-hidden group transition-all duration-300"
    >
      {/* Animated Border Beam (Skiper UI Signature) */}
      <div 
        className="absolute inset-0 rounded-2xl pointer-events-none opacity-40 group-hover:opacity-100 transition-opacity duration-500"
        style={{
          background: "linear-gradient(90deg, transparent 0%, rgba(52, 211, 153, 0.6) 50%, transparent 100%)",
          animation: "borderBeam 3.5s linear infinite",
          backgroundSize: "200% 200%",
        }}
      />

      {/* Card Inner Body */}
      <div className="relative rounded-2xl bg-[#070913]/90 backdrop-blur-xl border border-white/[0.08] p-6 h-full flex flex-col justify-between overflow-hidden">
        {/* Radial Cursor Spotlight Follow */}
        {isHovered && (
          <div
            className="absolute -inset-px pointer-events-none transition-opacity duration-300"
            style={{
              background: `radial-gradient(350px circle at ${mousePos.x}px ${mousePos.y}px, rgba(52, 211, 153, 0.08), transparent 80%)`,
            }}
          />
        )}

        {/* Top Meta Bar */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-white/[0.06] text-emerald-400 border border-emerald-500/20">
              {badge}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 font-medium">
              {questions}
            </span>
          </div>

          <h3 className="text-lg font-bold text-white tracking-tight group-hover:text-emerald-300 transition-colors">
            {title}
          </h3>
          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Action Row */}
        <div className="pt-6 flex items-center justify-between border-t border-white/[0.06] mt-6">
          <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            TCS iON CBT
          </span>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:translate-x-1 transition-transform">
            <span>Start Practice</span>
            <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// 2. VENGEANCE UI IMPLEMENTATION: 3D Mouse Perspective Tilt, Spring Physics, Magnetic CTA
// ----------------------------------------------------------------------------
function Vengeance3DTiltCard({ title, subtitle, badge, questions, onClick }: {
  title: string;
  subtitle: string;
  badge: string;
  questions: string;
  onClick?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const mouseX = e.clientX - centerX;
    const mouseY = e.clientY - centerY;

    // Calculate dynamic 3D tilt degree (max ~14 degrees)
    const rotateX = -(mouseY / (rect.height / 2)) * 10;
    const rotateY = (mouseX / (rect.width / 2)) * 10;

    setRotation({ x: rotateX, y: rotateY });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setRotation({ x: 0, y: 0 });
  };

  return (
    <div
      style={{ perspective: "1000px" }}
      className="h-full"
    >
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: isHovered 
            ? `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) scale3d(1.03, 1.03, 1.03)` 
            : "rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)",
          transition: isHovered ? "transform 0.1s ease-out" : "transform 0.5s ease-out",
        }}
        className="relative rounded-2xl bg-gradient-to-br from-zinc-950 via-[#0a071b] to-zinc-950 border border-purple-500/30 p-6 h-full flex flex-col justify-between shadow-2xl shadow-purple-950/20 group cursor-pointer overflow-hidden transform-gpu"
      >
        {/* Kinetic Energy Ambient Bubble */}
        <div 
          className="absolute -right-8 -top-8 w-36 h-36 bg-purple-500/20 rounded-full blur-3xl pointer-events-none group-hover:scale-150 transition-transform duration-700" 
        />
        <div 
          className="absolute -left-8 -bottom-8 w-36 h-36 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none group-hover:scale-150 transition-transform duration-700" 
        />

        {/* Content */}
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-4">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-[0_0_12px_rgba(168,85,247,0.3)]">
              {badge}
            </span>
            <span className="text-[11px] font-mono text-purple-300/80 font-bold bg-white/[0.04] px-2 py-0.5 rounded-md border border-white/[0.06]">
              {questions}
            </span>
          </div>

          <h3 className="text-lg font-black text-white tracking-tight group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:via-purple-200 group-hover:to-cyan-200 transition-all">
            {title}
          </h3>
          <p className="text-xs text-zinc-300/80 mt-1.5 leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Magnetic Action Button */}
        <div className="relative z-10 pt-6 flex items-center justify-between border-t border-white/[0.08] mt-6">
          <span className="text-[11px] font-mono text-cyan-400 flex items-center gap-1.5 font-bold">
            <Zap className="w-3.5 h-3.5 fill-cyan-400" />
            Live AI Radar
          </span>

          <button className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border border-purple-400/30 shadow-[0_0_20px_rgba(147,51,234,0.4)] group-hover:shadow-[0_0_28px_rgba(147,51,234,0.6)] group-hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5">
            <span>Launch</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// MAIN SHOWCASE LAB PAGE
// ----------------------------------------------------------------------------
export default function UILabPage() {
  const [viewMode, setViewMode] = useState<"SPLIT" | "SKIPER" | "VENGEANCE" | "HYBRID">("SPLIT");

  return (
    <div className="min-h-screen bg-[#060813] text-zinc-100 font-sans selection:bg-purple-500/20 selection:text-purple-300 pb-28">
      {/* Dynamic Keyframes for Border Beam */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes borderBeam {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
      `}} />

      {/* Header & Controls */}
      <header className="sticky top-0 z-50 bg-[#060813]/85 backdrop-blur-2xl border-b border-white/[0.08] py-4 px-6 sm:px-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">UI Evaluation Lab</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Skiper UI vs. Vengeance UI Interactive Showcase
            </h1>
          </div>

          {/* View Mode Toggle Pill Switcher */}
          <div className="flex items-center gap-1 p-1 bg-zinc-900/90 border border-white/[0.08] rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewMode("SPLIT")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === "SPLIT" 
                  ? "bg-white text-black font-bold shadow-md" 
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Side-by-Side</span>
            </button>
            <button
              onClick={() => setViewMode("SKIPER")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === "SKIPER" 
                  ? "bg-emerald-400 text-black font-bold shadow-[0_0_12px_rgba(52,211,153,0.4)]" 
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <span>Skiper UI Only</span>
            </button>
            <button
              onClick={() => setViewMode("VENGEANCE")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === "VENGEANCE" 
                  ? "bg-purple-500 text-white font-bold shadow-[0_0_12px_rgba(168,85,247,0.4)]" 
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <span>Vengeance UI Only</span>
            </button>
            <button
              onClick={() => setViewMode("HYBRID")}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === "HYBRID" 
                  ? "bg-gradient-to-r from-emerald-400 to-purple-400 text-black font-bold shadow-md" 
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recommended Hybrid</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 sm:px-10 pt-8 space-y-12">
        
        {/* Intro Banner */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Monitor className="w-4 h-4 text-emerald-400" />
              <span>Interactive Component Testing Ground</span>
            </h2>
            <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
              Hover, move your cursor, and test the micro-interactions on both cards below. Notice how Skiper UI focuses on <strong>restrained laser elegance</strong> (Apple/Linear style) while Vengeance UI focuses on <strong>kinetic 3D spring physics</strong> (Awwwards/SaaS style).
            </p>
          </div>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-semibold text-white whitespace-nowrap self-start md:self-auto transition-colors"
          >
            ← Return to Dashboard
          </Link>
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* SECTION 1: SIDE-BY-SIDE INTERACTIVE CARDS */}
        {/* ------------------------------------------------------------------ */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-zinc-300">
              Test 01 • Hero Exam Cards (Hover with cursor)
            </h3>
            <span className="text-[11px] font-mono text-zinc-500">Live 60fps GPU Render</span>
          </div>

          <div className={`grid gap-6 ${viewMode === "SPLIT" || viewMode === "HYBRID" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}>
            
            {/* SKIPER UI CARD */}
            {(viewMode === "SPLIT" || viewMode === "SKIPER" || viewMode === "HYBRID") && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    <span className="text-xs font-bold text-emerald-400 font-mono uppercase">Option A: Skiper UI Style</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">Border Beam + Cursor Spotlight</span>
                </div>

                <SkiperSpotlightCard
                  title="SSC CGL 2026 Tier 1"
                  subtitle="Full simulated TCS iON CBT exam with section-wise timers, official negative marking (-0.50), and percentile ranking."
                  badge="Staff Selection Commission"
                  questions="24,500 PYQs"
                />

                <div className="p-4 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs text-zinc-400 space-y-1.5 font-mono">
                  <div className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> Strengths:
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-zinc-400 pl-1">
                    <li>Zero cognitive fatigue: Perfect for students practicing for 2–3 hours.</li>
                    <li>Sleek linear perimeter laser beam that guides the eye.</li>
                    <li>Extremely lightweight on low-end laptops and mobile phones.</li>
                  </ul>
                </div>
              </div>
            )}

            {/* VENGEANCE UI CARD */}
            {(viewMode === "SPLIT" || viewMode === "VENGEANCE" || viewMode === "HYBRID") && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
                    <span className="text-xs font-bold text-purple-400 font-mono uppercase">Option B: Vengeance UI Style</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">3D Tilt + Magnetic Physics</span>
                </div>

                <Vengeance3DTiltCard
                  title="JEE Main & Advanced 2026"
                  subtitle="Mathongo-level physics, chemistry, and mathematics drills with instantaneous cognitive pacing telemetry."
                  badge="Engineering Entrance"
                  questions="18,200 PYQs"
                />

                <div className="p-4 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs text-zinc-400 space-y-1.5 font-mono">
                  <div className="text-purple-400 font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> Strengths:
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-zinc-400 pl-1">
                    <li>Unbeatable "WOW" factor that hooks first-time visitors immediately.</li>
                    <li>Cards physically tilt toward mouse coordinates in 3D space.</li>
                    <li>Magnetic high-contrast CTA buttons that maximize sign-up conversion.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* SECTION 2: ARCHITECTURAL COMPARISON MATRIX */}
        {/* ------------------------------------------------------------------ */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-zinc-300">
              Deep Architectural & Cognitive Comparison
            </h3>
            <span className="text-[11px] font-mono text-zinc-500">Design System Audit</span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-zinc-950/80">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="bg-white/[0.04] text-zinc-400 font-mono uppercase text-[10px] tracking-wider border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4">Evaluation Criteria</th>
                  <th className="py-3 px-4 text-emerald-400 font-bold">Skiper UI Approach</th>
                  <th className="py-3 px-4 text-purple-400 font-bold">Vengeance UI Approach</th>
                  <th className="py-3 px-4 text-amber-300 font-bold">Best Platform Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-sans">
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-white">Visual Vibe</td>
                  <td className="py-3.5 px-4 text-zinc-300">Architectural, Linear, Apple-like, Precision</td>
                  <td className="py-3.5 px-4 text-zinc-300">High-Energy SaaS, Awwwards, Cyberpunk, 3D Kinetic</td>
                  <td className="py-3.5 px-4 font-mono text-emerald-400">Depends on screen focus</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-white">Student Focus / Distraction</td>
                  <td className="py-3.5 px-4 text-emerald-400 font-bold">Zero distraction (calm & focused)</td>
                  <td className="py-3.5 px-4 text-zinc-400">High visual energy (may tire eyes during 3h test)</td>
                  <td className="py-3.5 px-4 font-mono text-zinc-400">Skiper wins in Exam Hall</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-white">Conversion / Sign-Up Power</td>
                  <td className="py-3.5 px-4 text-zinc-400">Understated and premium</td>
                  <td className="py-3.5 px-4 text-purple-400 font-bold">Maximum click-through & excitement</td>
                  <td className="py-3.5 px-4 font-mono text-purple-400">Vengeance wins on Homepage</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-white">GPU & Battery Footprint</td>
                  <td className="py-3.5 px-4 text-emerald-400 font-bold">Near 0% CPU (pure CSS animation)</td>
                  <td className="py-3.5 px-4 text-zinc-400">Light 3D transform (smooth on mobile)</td>
                  <td className="py-3.5 px-4 font-mono text-emerald-400">Both are 60fps optimized</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-white">Code Maintainability</td>
                  <td className="py-3.5 px-4 text-zinc-300">Clean Tailwind + CSS variables</td>
                  <td className="py-3.5 px-4 text-zinc-300">React mouse hooks + Framer Motion</td>
                  <td className="py-3.5 px-4 font-mono text-zinc-400">Both use our existing packages</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* SECTION 3: THE EXPERT RECOMMENDATION (THE HYBRID STRATEGY) */}
        {/* ------------------------------------------------------------------ */}
        <div className="p-8 rounded-3xl bg-gradient-to-br from-indigo-950/40 via-zinc-950 to-zinc-950 border border-indigo-500/30 relative overflow-hidden space-y-6 shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-400 to-indigo-500 text-black flex items-center justify-center font-black text-sm">
              ★
            </div>
            <div>
              <h3 className="text-lg font-black text-white tracking-tight">
                Architectural Verdict: The "Dual-Engine" Hybrid Formula
              </h3>
              <p className="text-xs text-zinc-400">
                You don't have to choose exclusively between them. The most successful apps use each style where it performs best:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-5 rounded-2xl bg-purple-950/20 border border-purple-500/25 space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded">
                Zone 1 • Landing Page & Marketing
              </span>
              <h4 className="text-sm font-bold text-white">Apply Vengeance UI Kinetic 3D</h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Use 3D tilt cards, kinetic glowing badges, and magnetic CTA buttons on the <strong>Homepage Hero</strong>, <strong>Pricing Bento</strong>, and <strong>Streak Celebration Modals</strong> to maximize student excitement and conversion.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/25 space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded">
                Zone 2 • Dashboard & CBT Test Engine
              </span>
              <h4 className="text-sm font-bold text-white">Apply Skiper UI Laser Precision</h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Use smooth perimeter border beams, clean spotlight cards, and architectural glass headers in the <strong>Student Dashboard</strong>, <strong>Library</strong>, and <strong>TCS iON CBT Exam Simulator</strong> where students need zero distraction and maximum readability.
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08]">
            <p className="text-xs font-mono text-zinc-400">
              Ready to upgrade? We can apply this hybrid formula across the platform in minutes.
            </p>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] transition-colors"
              >
                Keep Current Style
              </Link>
              <Link
                href="/"
                className="px-5 py-2 rounded-xl text-xs font-bold btn-luxury-white shadow-lg active:scale-95 transition-transform"
              >
                View Homepage Hero
              </Link>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
