"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FlaskConical,
  Cpu,
  Train,
  Briefcase,
  Building2,
  ChevronRight,
  BookOpen,
  Clock,
  Target,
  Sparkles,
  GraduationCap,
} from "lucide-react";

// ── Per-exam data ────────────────────────────────────────────────────────────
const EXAMS = {
  boards: {
    label: "Boards",
    icon: GraduationCap,
    color: "text-indigo-400",
    border: "border-indigo-500/30",
    bg: "bg-indigo-500/[0.07]",
    activeBg: "bg-indigo-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(99,102,241,0.25)]",
    exams: [
      { name: "CBSE Class 12 Science", qs: "18,102", chapters: 56, date: "Feb – Mar 2026", href: "/library?exam=CBSE_Class_12th_Board_(Science)", tag: "Full Solutions" },
      { name: "CBSE Class 12 Commerce", qs: "2,400", chapters: 48, date: "Feb – Mar 2026", href: "/library?exam=CBSE_Class_12th_Board_(Commerce)", tag: "Step Rubrics" },
      { name: "CBSE Class 10th Board", qs: "1,850", chapters: 60, date: "Feb – Mar 2026", href: "/library?exam=CBSE_Class_10th_Board", tag: "Board Pattern" },
    ],
    headline: "Score 95%+ in CBSE with 18,100+ verified PYQs",
    sub: "Official CBSE marking schemes with step rubrics, pen-and-paper workspace, and 2015–2026 solved board papers.",
    stat1: "18,102 Questions", stat2: "Official CBSE Keys", stat3: "Step-wise Rubrics",
  },
  medical: {
    label: "Medical",
    icon: FlaskConical,
    color: "text-rose-400",
    border: "border-rose-500/30",
    bg: "bg-rose-500/[0.07]",
    activeBg: "bg-rose-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(244,63,94,0.25)]",
    exams: [
      { name: "NEET UG 2026", qs: "7,235", chapters: 256, date: "May 3, 2026", href: "/exams/neet-ug-2026", tag: "Rationalized" },
      { name: "AIIMS MBBS", qs: "2,890", chapters: 44, date: "May 2026", href: "/library?exam=NEET_UG", tag: "Legacy" },
    ],
    headline: "Crack NEET with 7,235 official PYQs",
    sub: "Rationalized 2026 NCERT syllabus, chapter-wise CBT mocks and step-by-step tutor derivations — built for NEET aspirants.",
    stat1: "7,235 Questions", stat2: "256 Chapters", stat3: "NTA CBT Pattern",
  },
  engineering: {
    label: "Engineering",
    icon: Cpu,
    color: "text-cyan-400",
    border: "border-cyan-500/30",
    bg: "bg-cyan-500/[0.07]",
    activeBg: "bg-cyan-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(6,182,212,0.25)]",
    exams: [
      { name: "JEE Main 2026", qs: "15,733", chapters: 257, date: "Jan 24, 2026", href: "/exams/jee-main-2026", tag: "CBT Mode" },
      { name: "JEE Advanced", qs: "3,200", chapters: 98, date: "May 2026", href: "/library?exam=JEE_Main", tag: "IIT Pattern" },
      { name: "BITSAT 2026", qs: "2,640", chapters: 76, date: "June 2026", href: "/library?exam=JEE_Main", tag: "Speed Test" },
    ],
    headline: "Ace JEE with 15,733 official shift questions",
    sub: "Authentic NTA CBT simulation, subject-wise pacing analytics and AI derivations for JEE Main & Advanced.",
    stat1: "15,733 Questions", stat2: "257 Chapters", stat3: "NTA CBT Pattern",
  },
  railways: {
    label: "Railways",
    icon: Train,
    color: "text-amber-400",
    border: "border-amber-500/30",
    bg: "bg-amber-500/[0.07]",
    activeBg: "bg-amber-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(245,158,11,0.25)]",
    exams: [
      { name: "RRB NTPC Graduate (CBT 1 & 2)", qs: "21,980", chapters: 84, date: "June & Aug 2026", href: "/exams/rrb-ntpc-2026", tag: "Levels 4,5,6" },
      { name: "RRB NTPC Undergrad (12th Pass)", qs: "23,200", chapters: 84, date: "June & Aug 2026", href: "/exams/rrb-ntpc-undergraduate-2026", tag: "Levels 2,3" },
      { name: "RRB Group D (CBT)", qs: "32,100", chapters: 45, date: "Oct 2026", href: "/exams/rrb-group-d-2026", tag: "321 Shifts Live" },
      { name: "RRB ALP (CBT 1 & 2)", qs: "122 Ch", chapters: 122, date: "Nov 2026", href: "/exams/rrb-alp-2026", tag: "CBT 1 & 2 Trade" },
    ],
    headline: "Dominate Railways with 77,280 official shift questions",
    sub: "Every RRB shift captured — NTPC Graduate, NTPC 12th Pass, Group D & ALP — with TCS iON exact CBT interface and bilingual support.",
    stat1: "77,280 Questions", stat2: "769 Live Shifts", stat3: "TCS iON Pattern",
  },
  ssc: {
    label: "SSC",
    icon: Building2,
    color: "text-violet-400",
    border: "border-violet-500/30",
    bg: "bg-violet-500/[0.07]",
    activeBg: "bg-violet-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(139,92,246,0.25)]",
    exams: [
      { name: "SSC CGL (Tier 1 & 2)", qs: "27,900", chapters: 71, date: "Sept & Dec 2026", href: "/exams/ssc-cgl-2026", tag: "Tier 1 & 2" },
      { name: "SSC GD Constable", qs: "32,000", chapters: 78, date: "Jan – Feb 2027", href: "/exams/ssc-gd-constable-2026", tag: "Paramilitary CBT" },
      { name: "SSC CHSL (Tier 1 & 2)", qs: "25,013", chapters: 61, date: "July 2026", href: "/exams/ssc-chsl-2026", tag: "Tier 1 & 2" },
    ],
    headline: "Clear SSC with 120,763 official shift questions",
    sub: "TCS iON CBT simulation for CGL, CHSL, GD Constable and MTS — sectional timers, topic analytics and AI diagnostics.",
    stat1: "120,763 Questions", stat2: "1,200+ Shifts", stat3: "TCS iON Pattern",
  },
  banking: {
    label: "Banking",
    icon: Briefcase,
    color: "text-emerald-400",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/[0.07]",
    activeBg: "bg-emerald-500/[0.14]",
    glow: "shadow-[0_0_32px_rgba(16,185,129,0.25)]",
    exams: [
      { name: "SBI PO (Prelims & Mains)", qs: "4,615", chapters: 124, date: "Nov & Dec 2026", href: "/library?exam=SBI_PO_(Prelims)", tag: "High Competition" },
      { name: "IBPS PO (Prelims & Mains)", qs: "3,730", chapters: 90, date: "Oct & Nov 2026", href: "/exams/ibps-po-2026", tag: "Sectional Timer" },
      { name: "SBI Clerk (Prelims & Mains)", qs: "4,490", chapters: 101, date: "Jan & Feb 2027", href: "/exams/sbi-clerk-2026", tag: "Speed Pacing" },
    ],
    headline: "Clear Banking with 24,365 verified shift questions",
    sub: "Sectional timers, Mains-pattern mocks and AI speed diagnostics built for SBI PO, IBPS PO, and Clerk exams.",
    stat1: "24,365 Questions", stat2: "240+ Shifts", stat3: "TCS iON Pattern",
  },
};

type ExamKey = keyof typeof EXAMS;
const STORAGE_KEY = "pp_exam_focus";

export default function PersonalisedHero() {
  const [selected, setSelected] = useState<ExamKey | null>(null);
  const [animating, setAnimating] = useState(false);

  // Restore from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ExamKey | null;
    if (saved && EXAMS[saved]) setSelected(saved);
  }, []);

  function choose(key: ExamKey) {
    setAnimating(true);
    setTimeout(() => {
      setSelected(key);
      localStorage.setItem(STORAGE_KEY, key);
      setAnimating(false);
    }, 180);
  }

  const data = selected ? EXAMS[selected] : null;

  return (
    <section className="relative pt-16 pb-12 sm:pt-24 sm:pb-16 px-4 sm:px-6 max-w-6xl mx-auto">

      {/* Ambient glow — changes with exam */}
      <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-72 blur-3xl pointer-events-none rounded-full transition-all duration-700 ${
        selected === "medical"     ? "bg-rose-500/12"   :
        selected === "engineering" ? "bg-cyan-500/12"   :
        selected === "railways"    ? "bg-amber-500/12"  :
        selected === "ssc"         ? "bg-violet-500/12" :
        selected === "banking"     ? "bg-emerald-500/12":
        "bg-emerald-500/10"
      }`} />

      <div className="relative z-10">

        {/* ── STEP 1: Exam picker ─────────────────────────────────────── */}
        <div className="text-center mb-10">
          <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest mb-4">
            What are you preparing for?
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {(Object.entries(EXAMS) as [ExamKey, typeof EXAMS[ExamKey]][]).map(([key, val]) => {
              const Icon = val.icon;
              const active = selected === key;
              return (
                <button
                  key={key}
                  onClick={() => choose(key)}
                  className={`
                    flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold
                    border transition-all duration-200 cursor-pointer
                    ${active
                      ? `${val.activeBg} ${val.border} ${val.color} ${val.glow} scale-105`
                      : "bg-white dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.10] text-zinc-700 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.08] hover:text-black dark:hover:text-white hover:border-black/[0.16] dark:hover:border-white/[0.2] shadow-sm"
                    }
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {val.label}
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-current ml-0.5 opacity-70" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── STEP 2: Personalised content ────────────────────────────── */}
        {!data && (
          /* Default state — before any selection */
          <div className="text-center py-6 sm:py-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/[0.08] border border-emerald-500/[0.25] text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold mb-6">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Bharat Vaani AI · 2,62,559 Official PYQs · 15 Bharat Languages
            </div>
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-zinc-900 dark:text-white max-w-4xl mx-auto leading-[1.12] mb-5">
              Master Official PYQs with<br className="hidden sm:inline" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 dark:from-emerald-400 dark:via-teal-300 dark:to-cyan-400">
                {" "}Your Vernacular AI Tutor.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed mb-8">
              1-on-1 Live Voice Call in 15 Indian languages (Hindi, Awadhi, Bhojpuri, Urdu &amp; more), handwritten rough-sheet mistake check, 10-Q mixed-chapter quizzes, and live exam dates &amp; seats.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 max-w-md sm:max-w-none mx-auto">
              <Link
                href="/dashboard?tour=1"
                className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-extrabold text-sm transition-all flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(5,150,105,0.38)] hover:scale-[1.02]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start 60-Sec Live AI Tour</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/dashboard"
                className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-white dark:bg-white/[0.06] hover:bg-zinc-100 dark:hover:bg-white/[0.1] border border-black/[0.1] dark:border-white/[0.12] text-zinc-800 dark:text-zinc-100 font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-2xs"
              >
                <span>Open Practice Hub</span>
                <ArrowRight className="w-4 h-4 text-emerald-500" />
              </Link>
            </div>
          </div>
        )}

        {data && (
          <div className={`transition-opacity duration-200 ${animating ? "opacity-0" : "opacity-100"}`}>

            {/* Personalised headline */}
            <div className="text-center mb-10">
              <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-zinc-900 dark:text-white max-w-4xl mx-auto leading-[1.14] mb-4">
                {data.headline}
              </h1>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto leading-relaxed">
                {data.sub}
              </p>

              {/* Personalised stat pills */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {[
                  { icon: BookOpen, label: data.stat1 },
                  { icon: Target,   label: data.stat2 },
                  { icon: Clock,    label: data.stat3 },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold border ${data.border} ${data.bg} ${data.color}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </div>
                ))}
              </div>
            </div>

            {/* Exam cards — only the 3 for selected category */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
              {data.exams.map((exam) => (
                <Link
                  key={exam.name}
                  href={exam.href}
                  className={`
                    group relative rounded-2xl p-4 border ${data.border} ${data.bg}
                    hover:brightness-105 dark:hover:brightness-110 transition-all duration-200
                    flex flex-col gap-2 shadow-sm
                  `}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-zinc-900 dark:text-white text-sm leading-snug">{exam.name}</span>
                    <span className={`shrink-0 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${data.border} ${data.color} bg-black/10 dark:bg-black/20`}>
                      {exam.tag}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500">
                    <span>{exam.qs} Qs</span>
                    <span>·</span>
                    <span>{exam.chapters} Ch</span>
                    <span>·</span>
                    <span>{exam.date}</span>
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-semibold mt-1 ${data.color} group-hover:gap-2 transition-all`}>
                    <span>Open Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              ))}
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
              <Link
                href="/onboarding"
                className={`
                  w-full sm:w-auto px-8 py-4 rounded-full
                  bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600
                  hover:from-emerald-500 hover:to-cyan-500
                  text-white font-extrabold text-sm transition-all
                  flex items-center justify-center gap-2
                  shadow-[0_0_32px_rgba(5,150,105,0.45)] hover:scale-105
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70
                `}
                aria-label="Start free practice for your exam"
              >
                <Sparkles className="w-4 h-4 text-white" />
                Start Free {data.label} Practice
                <ArrowRight className="w-4 h-4 text-white" />
              </Link>

              <Link
                href="/dashboard?tour=1"
                className="w-full sm:w-auto px-7 py-4 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 font-extrabold text-sm transition-all flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>60-Sec Live AI Tour</span>
                <ChevronRight className="w-4 h-4" />
              </Link>

              <a
                href="#exams"
                className="w-full sm:w-auto px-7 py-4 rounded-full bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.09] border border-black/[0.1] dark:border-white/[0.12] hover:border-black/[0.2] dark:hover:border-white/[0.22] text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white font-semibold text-sm transition-all flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/30"
              >
                See All {data.label} Exams
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>

          </div>
        )}
      </div>
    </section>
  );
}
