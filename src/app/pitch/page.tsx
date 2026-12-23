"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  ExternalLink,
  BookOpen,
} from "lucide-react";

const SLIDES = [
  {
    num: 1,
    title: "Team Introduction",
    src: "/pitch/slide-1.png",
  },
  {
    num: 2,
    title: "About Our Idea",
    src: "/pitch/slide-2.png",
  },
  {
    num: 3,
    title: "Technical Overview",
    src: "/pitch/slide-3.png",
  },
  {
    num: 4,
    title: "Feasibility & Viability",
    src: "/pitch/slide-4.png",
  },
  {
    num: 5,
    title: "Product Demo & Impact",
    src: "/pitch/slide-5.png",
  },
];

export default function PitchDeckViewerPage() {
  const [index, setIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const prevSlide = useCallback(() => {
    setIndex((curr) => Math.max(0, curr - 1));
  }, []);

  const nextSlide = useCallback(() => {
    setIndex((curr) => Math.min(SLIDES.length - 1, curr + 1));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        nextSlide();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        prevSlide();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextSlide, prevSlide, toggleFullscreen]);

  // Preload all 5 slide images on mount for 0ms transitions
  useEffect(() => {
    SLIDES.forEach((s) => {
      const img = new window.Image();
      img.src = s.src;
    });
  }, []);

  const active = SLIDES[index];

  return (
    <div
      ref={containerRef}
      style={{ color: "#FFFFFF" }}
      className="min-h-screen h-[100dvh] bg-[#0B1224] !text-white flex flex-col justify-between overflow-hidden select-none font-sans"
    >
      {/* ── TOP PRESENTATION BAR ───────────────────────────────────────── */}
      <header className="shrink-0 h-14 px-3 sm:px-6 bg-[#132043]/95 border-b border-white/[0.1] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#E56B2B]/20 border border-[#E56B2B]/40 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-[#F28C4B]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-sm font-extrabold tracking-tight truncate !text-white">
                Bharat Vaani — Hack Uttar Pradesh 2026
              </h1>
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#E56B2B]/20 text-[#FFB68B] border border-[#E56B2B]/35 shrink-0">
                Slide {active.num} / {SLIDES.length}
              </span>
            </div>
            <p className="text-[10.5px] text-slate-300/80 truncate hidden sm:block">
              Track: AI for Bharat &amp; Vernacular Tech • Team Bharat Vaani
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <a
            href="/Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-[11px] sm:text-xs font-semibold !text-white transition-colors"
            title="Open PDF Pitch Deck in Browser"
          >
            <FileText className="w-3.5 h-3.5 text-[#F28C4B]" />
            <span className="hidden xs:inline">Open</span>
            <span>PDF</span>
          </a>

          <a
            href="/Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pptx"
            download="Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pptx"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-[11px] sm:text-xs font-semibold !text-white transition-colors"
            title="Download PowerPoint (.pptx)"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>PPTX</span>
          </a>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen presentation"
            title="Fullscreen (F)"
            className="hidden sm:inline-flex w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] items-center justify-center !text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <Link
            href="/dashboard"
            style={{ color: "#FFFFFF" }}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#E56B2B] hover:bg-[#D55E1F] !text-white text-[11px] sm:text-xs font-extrabold transition-colors shadow-sm"
          >
            <span>Live Demo</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </header>

      {/* ── MAIN 16:9 SLIDE CANVAS ─────────────────────────────────────── */}
      <main className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-12 py-2 sm:py-4">
        {/* Previous Arrow */}
        <button
          type="button"
          onClick={prevSlide}
          disabled={index === 0}
          aria-label="Previous slide"
          className="hidden sm:flex absolute left-3 z-20 w-10 h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.2] disabled:opacity-25 disabled:pointer-events-none border border-white/[0.15] items-center justify-center !text-white transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="relative max-h-full max-w-full aspect-[16/9] rounded-xl sm:rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.65)] border border-white/[0.12] bg-[#FAF8F5]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.src}
            alt={`Slide ${active.num}: ${active.title}`}
            className="w-full h-full object-contain block"
          />
        </div>

        {/* Next Arrow */}
        <button
          type="button"
          onClick={nextSlide}
          disabled={index === SLIDES.length - 1}
          aria-label="Next slide"
          className="hidden sm:flex absolute right-3 z-20 w-10 h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.2] disabled:opacity-25 disabled:pointer-events-none border border-white/[0.15] items-center justify-center !text-white transition-all cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </main>

      {/* ── BOTTOM SLIDE STRIP + MOBILE CONTROLS ───────────────────────── */}
      <footer className="shrink-0 px-3 sm:px-6 py-2.5 bg-[#132043]/90 border-t border-white/[0.1] flex items-center justify-between sm:justify-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={prevSlide}
          disabled={index === 0}
          className="sm:hidden px-3 py-1.5 rounded-lg bg-white/[0.1] disabled:opacity-30 text-xs font-bold !text-white shrink-0"
        >
          ← Prev
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {SLIDES.map((s, idx) => {
            const selected = idx === index;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setIndex(idx)}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer shrink-0 ${
                  selected
                    ? "bg-[#E56B2B]/25 border-[#E56B2B] shadow-xs"
                    : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1]"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md text-[10.5px] font-mono font-extrabold flex items-center justify-center ${
                    selected
                      ? "bg-[#E56B2B] !text-white"
                      : "bg-white/[0.1] text-slate-300"
                  }`}
                >
                  0{s.num}
                </span>
                <span className="hidden md:inline text-xs font-semibold text-slate-100">
                  {s.title}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={nextSlide}
          disabled={index === SLIDES.length - 1}
          className="sm:hidden px-3 py-1.5 rounded-lg bg-[#E56B2B] disabled:opacity-30 text-xs font-bold !text-white shrink-0"
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
