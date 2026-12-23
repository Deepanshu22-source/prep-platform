"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Target,
  Sparkles,
  CalendarCheck,
  Train,
  Landmark,
  Stethoscope,
  Atom,
  GraduationCap,
  Award,
} from "lucide-react";

export type ExamVisualStream =
  | "SSC_GOVT"
  | "RAILWAYS_STATE"
  | "BANKING"
  | "MEDICAL"
  | "ENGINEERING_DEFENCE"
  | "BOARDS";

export interface ExamStreamMeta {
  stream: ExamVisualStream;
  badgeLabel: string;
  shortExamTag: string;
  practiceHint: string;
  mockPatternLabel: string;
  bannerGradientLight: string;
  bannerGradientDark: string;
  accentText: string;
  accentPill: string;
  StreamIcon: React.ComponentType<{ className?: string }>;
}

export function resolveExamStreamMeta(rawExam: string): ExamStreamMeta {
  const name = (rawExam || "SSC CGL (Tier 1)").trim();
  const upper = name.toUpperCase();
  const shortExamTag = name.replace(/\s*\(.*?\)\s*/g, "").trim() || name;

  if (/\b(CBSE|ICSE|ISC|BOARD|CLASS\s*10|CLASS\s*12)\b/.test(upper)) {
    return {
      stream: "BOARDS",
      badgeLabel: "Board Marking-Scheme Archive",
      shortExamTag,
      practiceHint: "Chapter PYQs & Official Step Rubrics",
      mockPatternLabel: "Full Board Papers • 180m",
      bannerGradientLight: "from-indigo-50 via-amber-50/70 to-orange-50/80",
      bannerGradientDark: "dark:from-indigo-950/45 dark:via-[#151828] dark:to-amber-950/25",
      accentText: "text-indigo-700 dark:text-indigo-300",
      accentPill:
        "bg-indigo-500/12 text-indigo-800 dark:text-indigo-300 border-indigo-500/25",
      StreamIcon: GraduationCap,
    };
  }

  if (/\b(NEET|AIIMS|MEDICAL)\b/.test(upper)) {
    return {
      stream: "MEDICAL",
      badgeLabel: "NCERT Medical Entrance",
      shortExamTag,
      practiceHint: "NCERT Line-by-Line & Assertion PYQs",
      mockPatternLabel: "NTA Pattern • Full & Subject",
      bannerGradientLight: "from-rose-50 via-amber-50/60 to-emerald-50/70",
      bannerGradientDark: "dark:from-rose-950/40 dark:via-[#151824] dark:to-emerald-950/25",
      accentText: "text-rose-700 dark:text-rose-300",
      accentPill:
        "bg-rose-500/12 text-rose-800 dark:text-rose-300 border-rose-500/25",
      StreamIcon: Stethoscope,
    };
  }

  if (/\b(JEE|BITSAT|NDA|DEFENCE|CDS)\b/.test(upper)) {
    return {
      stream: "ENGINEERING_DEFENCE",
      badgeLabel: "PCM & Defence CBT",
      shortExamTag,
      practiceHint: "Concept + Numerical Shift PYQs",
      mockPatternLabel: "NTA CBT Simulation",
      bannerGradientLight: "from-cyan-50 via-sky-50/70 to-indigo-50/70",
      bannerGradientDark: "dark:from-cyan-950/40 dark:via-[#131826] dark:to-indigo-950/30",
      accentText: "text-cyan-800 dark:text-cyan-300",
      accentPill:
        "bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border-cyan-500/25",
      StreamIcon: Atom,
    };
  }

  if (/\b(SBI|IBPS|RBI|BANK|CLERK|PO)\b/.test(upper) && !/\bRRB\s+(NTPC|GROUP|ALP|JE)\b/.test(upper)) {
    return {
      stream: "BANKING",
      badgeLabel: "Banking & Finance CBT",
      shortExamTag,
      practiceHint: "DI, Puzzles & Speed Arithmetic PYQs",
      mockPatternLabel: "Sectional-Timer Banking Mocks",
      bannerGradientLight: "from-emerald-50 via-teal-50/70 to-amber-50/60",
      bannerGradientDark: "dark:from-emerald-950/40 dark:via-[#111923] dark:to-teal-950/30",
      accentText: "text-emerald-800 dark:text-emerald-300",
      accentPill:
        "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
      StreamIcon: Landmark,
    };
  }

  if (/\b(RRB|RAILWAY|NTPC|GROUP\s*D|ALP|UP\s*POLICE|UPPSC|UPSSSC)\b/.test(upper)) {
    return {
      stream: "RAILWAYS_STATE",
      badgeLabel: "Railways & State CBT",
      shortExamTag,
      practiceHint: "Official Shift PYQs in 15 Languages",
      mockPatternLabel: "TCS iON Shift Mocks",
      bannerGradientLight: "from-amber-50 via-orange-50/75 to-teal-50/60",
      bannerGradientDark: "dark:from-amber-950/40 dark:via-[#171622] dark:to-teal-950/25",
      accentText: "text-amber-800 dark:text-amber-300",
      accentPill:
        "bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/30",
      StreamIcon: Train,
    };
  }

  return {
    stream: "SSC_GOVT",
    badgeLabel: "SSC & Central Govt CBT",
    shortExamTag,
    practiceHint: "Quant, Reasoning, GK & English PYQs",
    mockPatternLabel: "TCS iON Full & Sectional Mocks",
    bannerGradientLight: "from-orange-50 via-amber-50/80 to-indigo-50/60",
    bannerGradientDark: "dark:from-orange-950/35 dark:via-[#151624] dark:to-indigo-950/30",
    accentText: "text-orange-800 dark:text-amber-300",
    accentPill:
      "bg-orange-500/12 text-orange-900 dark:text-amber-300 border-orange-500/25",
    StreamIcon: Award,
  };
}

function StreamPracticeIllustration({
  stream,
  shortTag,
}: {
  stream: ExamVisualStream;
  shortTag: string;
}) {
  return (
    <svg
      viewBox="0 0 260 96"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      {/* Soft warm decorative aura */}
      <circle cx="218" cy="22" r="34" className="fill-orange-400/15 dark:fill-amber-400/10" />
      <circle cx="36" cy="78" r="28" className="fill-emerald-400/15 dark:fill-emerald-400/10" />

      {/* Main Question Paper Sheet */}
      <rect
        x="18"
        y="12"
        width="148"
        height="74"
        rx="10"
        className="fill-white dark:fill-[#1A1E2E] stroke-orange-300/80 dark:stroke-white/15"
        strokeWidth="1.4"
      />
      {/* Exam Tag Pill inside miniature PYQ sheet */}
      <rect
        x="28"
        y="20"
        width="64"
        height="13"
        rx="6.5"
        className="fill-orange-500/15 dark:fill-amber-400/20"
      />
      <text
        x="60"
        y="29.5"
        textAnchor="middle"
        className="fill-orange-800 dark:fill-amber-300 font-bold"
        fontSize="7"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        {shortTag.slice(0, 11)}
      </text>
      <rect
        x="98"
        y="20"
        width="56"
        height="13"
        rx="6.5"
        className="fill-emerald-500/15 dark:fill-emerald-400/15"
      />
      <text
        x="126"
        y="29.5"
        textAnchor="middle"
        className="fill-emerald-800 dark:fill-emerald-300 font-bold"
        fontSize="6.5"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        PYQ SHIFT
      </text>

      {/* Question Stem Lines */}
      <rect x="28" y="39" width="118" height="4.5" rx="2.2" className="fill-zinc-300 dark:fill-white/25" />
      <rect x="28" y="47" width="88" height="4.5" rx="2.2" className="fill-zinc-200 dark:fill-white/15" />

      {/* 4 MCQ Option Pills (with B highlighted green ✓) */}
      <rect x="28" y="57" width="58" height="10" rx="5" className="fill-zinc-100 dark:fill-white/10" />
      <circle cx="34" cy="62" r="3" className="fill-zinc-300 dark:fill-white/25" />
      <rect x="92" y="57" width="62" height="10" rx="5" className="fill-emerald-500/20 stroke-emerald-500/60" strokeWidth="1" />
      <circle cx="98" cy="62" r="3.2" className="fill-emerald-500" />
      <path d="M96.6 62L97.6 63L99.6 60.8" stroke="white" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="105" y="60.5" width="38" height="3" rx="1.5" className="fill-emerald-700/70 dark:fill-emerald-300/80" />

      <rect x="28" y="70" width="58" height="9" rx="4.5" className="fill-zinc-100 dark:fill-white/10" />
      <rect x="92" y="70" width="62" height="9" rx="4.5" className="fill-zinc-100 dark:fill-white/10" />

      {/* Right Stream-Specific Visual Badge (Adapts to CHSL/SSC, Banking, Railways, NEET, JEE, Boards!) */}
      <g transform="translate(178, 18)">
        <rect
          x="0"
          y="0"
          width="64"
          height="62"
          rx="14"
          className="fill-white/95 dark:fill-[#1F2437] stroke-orange-200/90 dark:stroke-white/12"
          strokeWidth="1.3"
        />
        {stream === "BANKING" ? (
          /* Rising DI Bar Chart + Rupee Motif */
          <g>
            <rect x="14" y="34" width="8" height="14" rx="2" className="fill-emerald-400/50" />
            <rect x="27" y="25" width="8" height="23" rx="2" className="fill-emerald-500/75" />
            <rect x="40" y="15" width="8" height="33" rx="2" className="fill-emerald-600 dark:fill-emerald-400" />
            <path d="M14 28L29 19L44 12" className="stroke-amber-500" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : stream === "RAILWAYS_STATE" ? (
          /* Express Rail Front / Speed Motif */
          <g>
            <rect x="16" y="12" width="32" height="32" rx="8" className="fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.8" />
            <rect x="21" y="17" width="22" height="10" rx="3" className="fill-amber-600/80 dark:fill-amber-300/80" />
            <circle cx="23" cy="36" r="2.5" className="fill-amber-600 dark:fill-amber-300" />
            <circle cx="41" cy="36" r="2.5" className="fill-amber-600 dark:fill-amber-300" />
            <path d="M14 50L22 44M50 50L42 44" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ) : stream === "MEDICAL" ? (
          /* NCERT Biology / Medical Cross + Pulse */
          <g>
            <circle cx="32" cy="31" r="19" className="fill-rose-500/15 stroke-rose-500/60" strokeWidth="1.5" />
            <path d="M19 31H26L29.5 22L34.5 40L38 31H45" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : stream === "ENGINEERING_DEFENCE" ? (
          /* Physics / Coordinate Parabola & Atom */
          <g>
            <ellipse cx="32" cy="31" rx="20" ry="9" transform="rotate(-28 32 31)" className="stroke-cyan-500" strokeWidth="1.6" />
            <ellipse cx="32" cy="31" rx="20" ry="9" transform="rotate(28 32 31)" className="stroke-indigo-500 dark:stroke-indigo-400" strokeWidth="1.6" />
            <circle cx="32" cy="31" r="3.5" className="fill-cyan-600 dark:fill-cyan-300" />
          </g>
        ) : stream === "BOARDS" ? (
          /* Step-Rubric Answer Copy + A+ Tick */
          <g>
            <rect x="16" y="13" width="32" height="36" rx="4" className="fill-indigo-500/15 stroke-indigo-500" strokeWidth="1.6" />
            <path d="M22 23H42M22 30H38M22 37H33" className="stroke-indigo-600 dark:stroke-indigo-300" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="43" cy="41" r="7" className="fill-emerald-500" />
            <path d="M40 41L42 43L46 39" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : (
          /* SSC (CHSL / CGL / GD / MTS): Quant Geometry + Reasoning Matrix */
          <g>
            <polygon
              points="20,44 33,16 47,44"
              className="fill-orange-500/18 stroke-orange-600 dark:stroke-amber-400"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M20 44H33V16" className="stroke-orange-500/60 dark:stroke-amber-300/50" strokeWidth="1.2" strokeDasharray="2 2" />
            <text
              x="33"
              y="55"
              textAnchor="middle"
              className="fill-orange-800 dark:fill-amber-300 font-bold"
              fontSize="7"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              QUANT • GI
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}

function MockTestCbtIllustration({ durationMin }: { durationMin: number }) {
  return (
    <svg viewBox="0 0 260 96" className="w-full h-full" fill="none" aria-hidden="true">
      <circle cx="216" cy="74" r="30" className="fill-blue-400/15 dark:fill-blue-400/10" />
      {/* CBT Monitor Frame */}
      <rect
        x="20"
        y="12"
        width="150"
        height="68"
        rx="10"
        className="fill-white dark:fill-[#1A1E2E] stroke-blue-300/80 dark:stroke-white/15"
        strokeWidth="1.4"
      />
      {/* Top CBT Header Strip */}
      <rect x="20" y="12" width="150" height="16" rx="10" className="fill-blue-600/12 dark:fill-blue-500/20" />
      <circle cx="30" cy="20" r="2.5" className="fill-rose-400" />
      <circle cx="38" cy="20" r="2.5" className="fill-amber-400" />
      <circle cx="46" cy="20" r="2.5" className="fill-emerald-400" />
      <rect x="118" y="15.5" width="44" height="9" rx="4.5" className="fill-amber-500/20" />
      <text
        x="140"
        y="22.3"
        textAnchor="middle"
        className="fill-amber-800 dark:fill-amber-300 font-bold"
        fontSize="6.5"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        ⏱ {durationMin}:00
      </text>

      {/* Left Question Area */}
      <rect x="29" y="35" width="76" height="4.5" rx="2.2" className="fill-zinc-300 dark:fill-white/25" />
      <rect x="29" y="43" width="60" height="4.5" rx="2.2" className="fill-zinc-200 dark:fill-white/15" />
      <rect x="29" y="54" width="68" height="8" rx="4" className="fill-blue-500/15 stroke-blue-500/45" strokeWidth="1" />
      <rect x="29" y="65" width="68" height="7" rx="3.5" className="fill-zinc-100 dark:fill-white/10" />

      {/* Right TCS iON Question Palette Grid */}
      <g transform="translate(115, 34)">
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => {
            const idx = r * 3 + c;
            const cls =
              idx < 4
                ? "fill-emerald-500"
                : idx === 4
                ? "fill-amber-500"
                : idx === 5
                ? "fill-blue-500"
                : "fill-zinc-200 dark:fill-white/15";
            return (
              <rect
                key={`${r}-${c}`}
                x={c * 15}
                y={r * 13}
                width="11"
                height="10"
                rx="3"
                className={cls}
              />
            );
          })
        )}
      </g>

      {/* Right Stopwatch / Rank Card */}
      <g transform="translate(182, 18)">
        <rect
          x="0"
          y="0"
          width="60"
          height="62"
          rx="14"
          className="fill-white/95 dark:fill-[#1F2437] stroke-blue-200/90 dark:stroke-white/12"
          strokeWidth="1.3"
        />
        <circle cx="30" cy="29" r="16" className="stroke-blue-500/30" strokeWidth="3" />
        <path
          d="M30 13 A 16 16 0 1 1 16 37"
          className="stroke-blue-600 dark:stroke-blue-400"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M30 29L30 20M30 29L36 33" className="stroke-amber-500" strokeWidth="2" strokeLinecap="round" />
        <text
          x="30"
          y="55"
          textAnchor="middle"
          className="fill-blue-800 dark:fill-blue-300 font-bold"
          fontSize="6.8"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          CBT SHIFT
        </text>
      </g>
    </svg>
  );
}

function AiVoiceTutorIllustration() {
  return (
    <svg viewBox="0 0 260 96" className="w-full h-full" fill="none" aria-hidden="true">
      <circle cx="48" cy="24" r="28" className="fill-emerald-400/15 dark:fill-emerald-400/10" />
      <circle cx="212" cy="70" r="32" className="fill-teal-400/15 dark:fill-cyan-400/10" />

      {/* Vernacular Chat + Voice Waveform Card */}
      <rect
        x="18"
        y="13"
        width="150"
        height="72"
        rx="11"
        className="fill-white dark:fill-[#1A1E2E] stroke-emerald-300/85 dark:stroke-white/15"
        strokeWidth="1.4"
      />
      {/* Language Badges: हिंदी • अवधी • EN */}
      <rect x="28" y="21" width="34" height="13" rx="6.5" className="fill-emerald-500/18" />
      <text x="45" y="30" textAnchor="middle" className="fill-emerald-800 dark:fill-emerald-300 font-bold" fontSize="7.5">
        हिंदी
      </text>
      <rect x="66" y="21" width="40" height="13" rx="6.5" className="fill-amber-500/18" />
      <text x="86" y="30" textAnchor="middle" className="fill-amber-800 dark:fill-amber-300 font-bold" fontSize="7.2">
        अवधी
      </text>
      <rect x="110" y="21" width="46" height="13" rx="6.5" className="fill-cyan-500/15" />
      <text
        x="133"
        y="30"
        textAnchor="middle"
        className="fill-cyan-800 dark:fill-cyan-300 font-bold"
        fontSize="6.8"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        +13 MORE
      </text>

      {/* Live Voice Waveform Bars */}
      <g transform="translate(32, 43)">
        {[8, 16, 24, 14, 28, 20, 12, 25, 17, 10, 22, 15, 9].map((h, i) => (
          <rect
            key={i}
            x={i * 9}
            y={(28 - h) / 2}
            width="4.5"
            height={h}
            rx="2.2"
            className={i % 2 === 0 ? "fill-emerald-500" : "fill-teal-400"}
          />
        ))}
      </g>

      {/* Right Live Voice Orb + Rough-Sheet Check Emblem */}
      <g transform="translate(182, 18)">
        <rect
          x="0"
          y="0"
          width="60"
          height="62"
          rx="14"
          className="fill-white/95 dark:fill-[#1F2437] stroke-emerald-200/90 dark:stroke-white/12"
          strokeWidth="1.3"
        />
        <circle cx="30" cy="27" r="16" className="fill-emerald-500/18 stroke-emerald-500/50" strokeWidth="1.4" />
        <circle cx="30" cy="27" r="10" className="fill-emerald-500" />
        <rect x="28" y="21" width="4" height="8" rx="2" fill="white" />
        <path d="M25 27.5C25 30.3 27.2 32.5 30 32.5C32.8 32.5 35 30.3 35 27.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        <text
          x="30"
          y="55"
          textAnchor="middle"
          className="fill-emerald-800 dark:fill-emerald-300 font-bold"
          fontSize="6.8"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          1:1 VOICE
        </text>
      </g>
    </svg>
  );
}

function StudyPlanIllustration() {
  return (
    <svg viewBox="0 0 260 96" className="w-full h-full" fill="none" aria-hidden="true">
      <circle cx="215" cy="24" r="28" className="fill-violet-400/15 dark:fill-violet-400/10" />
      {/* 7-Day Schedule Card */}
      <rect
        x="18"
        y="13"
        width="150"
        height="72"
        rx="11"
        className="fill-white dark:fill-[#1A1E2E] stroke-violet-300/80 dark:stroke-white/15"
        strokeWidth="1.4"
      />
      <rect x="28" y="21" width="56" height="12" rx="6" className="fill-violet-500/15" />
      <text
        x="56"
        y="29.5"
        textAnchor="middle"
        className="fill-violet-800 dark:fill-violet-300 font-bold"
        fontSize="6.8"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        7-DAY PLAN
      </text>

      {/* Checklist Rows */}
      <circle cx="34" cy="44" r="4.5" className="fill-emerald-500" />
      <path d="M32 44L33.5 45.5L36.2 42.5" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="44" y="41.5" width="96" height="5" rx="2.5" className="fill-zinc-300 dark:fill-white/25" />

      <circle cx="34" cy="57" r="4.5" className="fill-emerald-500" />
      <path d="M32 57L33.5 58.5L36.2 55.5" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="44" y="54.5" width="82" height="5" rx="2.5" className="fill-zinc-300 dark:fill-white/25" />

      <circle cx="34" cy="70" r="4.5" className="stroke-amber-500" strokeWidth="1.6" />
      <rect x="44" y="67.5" width="104" height="5" rx="2.5" className="fill-amber-400/35 dark:fill-amber-400/25" />

      {/* Right 1-3-7 Spaced Revision Ring */}
      <g transform="translate(182, 18)">
        <rect
          x="0"
          y="0"
          width="60"
          height="62"
          rx="14"
          className="fill-white/95 dark:fill-[#1F2437] stroke-violet-200/90 dark:stroke-white/12"
          strokeWidth="1.3"
        />
        <circle cx="30" cy="27" r="15" className="stroke-violet-500/25" strokeWidth="3" />
        <path
          d="M30 12 A 15 15 0 1 1 17 34"
          className="stroke-violet-600 dark:stroke-violet-400"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <text
          x="30"
          y="30"
          textAnchor="middle"
          className="fill-violet-800 dark:fill-violet-300 font-bold"
          fontSize="8"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          1-3-7d
        </text>
        <text
          x="30"
          y="55"
          textAnchor="middle"
          className="fill-violet-800 dark:fill-violet-300 font-bold"
          fontSize="6.8"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          SCHEDULE
        </text>
      </g>
    </svg>
  );
}

interface ExamVisualCardsProps {
  targetExam: string;
  totalBankQuestions: number;
  totalShifts: number;
  officialDurationMin: number;
}

export default function ExamVisualCards({
  targetExam,
  totalBankQuestions,
  totalShifts,
  officialDurationMin,
}: ExamVisualCardsProps) {
  const meta = useMemo(() => resolveExamStreamMeta(targetExam), [targetExam]);

  const cards = useMemo(
    () => [
      {
        id: "ai-voice-tutor",
        href: "/tutor",
        title: "AI Voice & Vision Tutor",
        subtitle: "1-on-1 live voice, rough-sheet photo & 10-Q quiz",
        metaPill: "15 Bharat Languages",
        ctaLabel: "Ask AI Tutor",
        headerBg:
          "bg-gradient-to-br from-emerald-50 via-teal-50/75 to-cyan-50/70 dark:from-emerald-950/40 dark:via-[#101B22] dark:to-cyan-950/30",
        borderHover: "hover:border-emerald-500/55",
        pillStyle:
          "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
        icon: Sparkles,
        iconStyle: "text-emerald-600 dark:text-emerald-400",
        illustration: <AiVoiceTutorIllustration />,
      },
      {
        id: "practice-pyqs",
        href: `/library?exam=${encodeURIComponent(targetExam)}`,
        title: "Practice Questions",
        subtitle: meta.practiceHint,
        metaPill:
          totalBankQuestions > 0
            ? `${totalBankQuestions.toLocaleString("en-IN")} Official PYQs`
            : `${meta.shortExamTag} Chapter PYQs`,
        ctaLabel: "Solve PYQs",
        headerBg: `bg-gradient-to-br ${meta.bannerGradientLight} ${meta.bannerGradientDark}`,
        borderHover: "hover:border-orange-500/45 dark:hover:border-amber-400/45",
        pillStyle: meta.accentPill,
        icon: BookOpen,
        iconStyle: "text-orange-600 dark:text-amber-400",
        illustration: (
          <StreamPracticeIllustration
            stream={meta.stream}
            shortTag={meta.shortExamTag}
          />
        ),
      },
      {
        id: "mock-tests",
        href: `/library?exam=${encodeURIComponent(targetExam)}&tab=full`,
        title: "Official Mock Tests",
        subtitle: meta.mockPatternLabel,
        metaPill:
          totalShifts > 0
            ? `${totalShifts} Official Shifts • ${officialDurationMin}m`
            : `Full & Sectional • ${officialDurationMin}m`,
        ctaLabel: "Attempt Mock",
        headerBg:
          "bg-gradient-to-br from-blue-50 via-sky-50/75 to-indigo-50/70 dark:from-blue-950/40 dark:via-[#131828] dark:to-indigo-950/30",
        borderHover: "hover:border-blue-500/45",
        pillStyle:
          "bg-blue-500/12 text-blue-800 dark:text-blue-300 border-blue-500/25",
        icon: Target,
        iconStyle: "text-blue-600 dark:text-blue-400",
        illustration: (
          <MockTestCbtIllustration durationMin={officialDurationMin} />
        ),
      },
      {
        id: "study-plan",
        href: "/study-plan",
        title: "7-Day Study Plan",
        subtitle: "Personalized daily targets & 1–3–7d revision",
        metaPill: "Adaptive Daily Blocks",
        ctaLabel: "Open Plan",
        headerBg:
          "bg-gradient-to-br from-violet-50 via-purple-50/70 to-amber-50/55 dark:from-violet-950/40 dark:via-[#161527] dark:to-purple-950/30",
        borderHover: "hover:border-violet-500/45",
        pillStyle:
          "bg-violet-500/12 text-violet-800 dark:text-violet-300 border-violet-500/25",
        icon: CalendarCheck,
        iconStyle: "text-violet-600 dark:text-violet-400",
        illustration: <StudyPlanIllustration />,
      },
    ],
    [meta, officialDurationMin, targetExam, totalBankQuestions, totalShifts]
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Link
            key={card.id}
            href={card.href}
            className={`group rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/85 dark:border-white/[0.08] ${card.borderHover} shadow-2xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col active:scale-[0.99]`}
          >
            {/* Visual Exam-Adapted Illustration Banner */}
            <div
              className={`h-24 w-full ${card.headerBg} border-b border-black/[0.05] dark:border-white/[0.06] px-2 pt-1.5 pb-1 flex items-center justify-center overflow-hidden`}
            >
              <div className="w-full h-full max-w-[260px] group-hover:scale-[1.02] transition-transform duration-200">
                {card.illustration}
              </div>
            </div>

            {/* Clean Self-Explanatory Copy + Live Count Badge */}
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${card.iconStyle}`} />
                    <h3 className="text-[13.5px] sm:text-sm font-extrabold text-zinc-900 dark:text-white truncate">
                      {card.title}
                    </h3>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>

                <p className="text-[11.5px] text-zinc-600 dark:text-zinc-400 leading-snug line-clamp-2">
                  {card.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border truncate ${card.pillStyle}`}
                >
                  {card.metaPill}
                </span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
