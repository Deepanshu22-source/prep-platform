"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ArrowRight,
  Calendar,
  FlaskConical,
  Cpu,
  Train,
  Building2,
  Briefcase,
  ChevronDown,
  GraduationCap,
} from "lucide-react";

// ── Exam data ────────────────────────────────────────────────────────────────
interface ExamCardData {
  slug: string;
  name: string;
  category: "Boards" | "Medical" | "Engineering" | "Railways" | "SSC" | "Banking";
  date: string;
  chapters: number;
  questions: number;
  badge: string;
  badgeColor: string;
}

const CATEGORY_META: Record<string, { icon: React.ElementType; color: string; border: string; bg: string; label: string; heading: string; sub: string }> = {
  Boards: {
    icon: GraduationCap,
    color: "text-indigo-400",
    border: "border-indigo-500/30",
    bg: "bg-indigo-500/[0.07]",
    label: "School Boards (CBSE)",
    heading: "Your CBSE Board Exam Portal",
    sub: "CBSE Class 10th & Class 12th — authentic 10-year question papers, official marking rubrics, and diagram solutions.",
  },
  Medical: {
    icon: FlaskConical,
    color: "text-rose-400",
    border: "border-rose-500/30",
    bg: "bg-rose-500/[0.07]",
    label: "Medical (NEET)",
    heading: "Your Medical Exam Portal",
    sub: "NEET UG, NEET PG and AIIMS — rationalized syllabus, full CBT mocks, official PYQs.",
  },
  Engineering: {
    icon: Cpu,
    color: "text-cyan-400",
    border: "border-cyan-500/30",
    bg: "bg-cyan-500/[0.07]",
    label: "Engineering (JEE)",
    heading: "Your Engineering Exam Portal",
    sub: "JEE Main, JEE Advanced and BITSAT — authentic NTA CBT, shift-wise PYQs and AI pacing.",
  },
  Railways: {
    icon: Train,
    color: "text-amber-400",
    border: "border-amber-500/30",
    bg: "bg-amber-500/[0.07]",
    label: "Railways (RRB)",
    heading: "Your Railways Exam Portal",
    sub: "RRB NTPC, Group D and ALP — every shift captured with TCS iON CBT simulation.",
  },
  SSC: {
    icon: Building2,
    color: "text-violet-400",
    border: "border-violet-500/30",
    bg: "bg-violet-500/[0.07]",
    label: "SSC (CGL, CHSL, CPO)",
    heading: "Your SSC Exam Portal",
    sub: "CGL, CHSL, CPO and MTS — TCS iON sectional timers, topic analysis and AI diagnostics.",
  },
  Banking: {
    icon: Briefcase,
    color: "text-emerald-400",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/[0.07]",
    label: "Banking (IBPS, SBI)",
    heading: "Your Banking Exam Portal",
    sub: "IBPS PO, SBI PO, SBI Clerk and RRB Clerk — sectional timers, Mains mock tests and speed drills.",
  },
};

const STORAGE_KEY = "pp_exam_focus";

const ALL_EXAMS: ExamCardData[] = [
  { slug: "library?exam=CBSE_Class_12th_Board_(Science)", name: "CBSE Class 12 (Science)", category: "Boards", date: "Feb – Mar 2026", chapters: 90, questions: 18102, badge: "Official Rubrics", badgeColor: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  { slug: "library?exam=CBSE_Class_12th_Board_(Commerce)", name: "CBSE Class 12 (Commerce)", category: "Boards", date: "Feb – Mar 2026", chapters: 59, questions: 55, badge: "Commerce Stream", badgeColor: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  { slug: "library?exam=CBSE_Class_10th_Board", name: "CBSE Class 10th Board", category: "Boards", date: "Feb – Mar 2026", chapters: 95, questions: 8, badge: "Board Pattern", badgeColor: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
  { slug: "neet-ug-2026", name: "NEET UG 2026", category: "Medical", date: "May 3, 2026", chapters: 256, questions: 7235, badge: "Rationalized", badgeColor: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  { slug: "jee-main-2026", name: "JEE Main 2026", category: "Engineering", date: "Jan 24, 2026", chapters: 257, questions: 15733, badge: "CBT Mode", badgeColor: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
  
  // Railways (RRB)
  { slug: "rrb-ntpc-2026", name: "RRB NTPC Graduate (CBT 1)", category: "Railways", date: "June 2026", chapters: 84, questions: 19940, badge: "Levels 4, 5, 6", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "library?exam=RRB%20NTPC%20Graduate%20(CBT%202)", name: "RRB NTPC Graduate (CBT 2 Mains)", category: "Railways", date: "Aug 2026", chapters: 84, questions: 2040, badge: "17 CBT 2 Shifts", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "rrb-ntpc-undergraduate-2026", name: "RRB NTPC Undergrad (CBT 1)", category: "Railways", date: "June 2026", chapters: 84, questions: 22000, badge: "12th Pass (Levels 2, 3)", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "library?exam=RRB%20NTPC%20Undergraduate%20(CBT%202)", name: "RRB NTPC Undergrad (CBT 2 Mains)", category: "Railways", date: "Aug 2026", chapters: 84, questions: 1200, badge: "10 CBT 2 Shifts", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "rrb-group-d-2026", name: "RRB Group D (CBT)", category: "Railways", date: "Oct 2026", chapters: 45, questions: 32100, badge: "321 Shifts Live", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "rrb-alp-2026", name: "RRB ALP (CBT 1)", category: "Railways", date: "Nov 2026", chapters: 39, questions: 0, badge: "39 Ch • CBT 1", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { slug: "library?exam=RRB%20ALP%20(CBT%202)", name: "RRB ALP (CBT 2 Mains)", category: "Railways", date: "Early 2027", chapters: 83, questions: 0, badge: "Part A & B Trade", badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30" },

  // Staff Selection Commission (SSC)
  { slug: "ssc-cgl-2026", name: "SSC CGL (Tier 1)", category: "SSC", date: "Sept – Oct 2026", chapters: 71, questions: 20200, badge: "Tier 1 CBT", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-cgl-tier-2-2026", name: "SSC CGL (Tier 2 Mains)", category: "SSC", date: "Dec 2026", chapters: 69, questions: 7700, badge: "Tier 2 Mains", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-chsl-2026", name: "SSC CHSL (Tier 1)", category: "SSC", date: "July 2026", chapters: 61, questions: 24000, badge: "Tier 1 CBT", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-chsl-tier-2-2026", name: "SSC CHSL (Tier 2 Mains)", category: "SSC", date: "Oct 2026", chapters: 63, questions: 1013, badge: "Tier 2 Mains", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-gd-constable-2026", name: "SSC GD Constable", category: "SSC", date: "Jan – Feb 2027", chapters: 78, questions: 32000, badge: "Paramilitary CBT", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-mts-2026", name: "SSC MTS (Session 1 & 2)", category: "SSC", date: "Oct – Nov 2026", chapters: 58, questions: 19650, badge: "Havaldar & MTS", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  { slug: "ssc-cpo-2026", name: "SSC CPO (Paper 1 & 2)", category: "SSC", date: "May – June 2026", chapters: 68, questions: 16200, badge: "Delhi Police SI", badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30" },

  // Banking & Insurance
  { slug: "library?exam=SBI_PO_(Prelims)", name: "SBI PO (Prelims)", category: "Banking", date: "Nov 2026", chapters: 91, questions: 3500, badge: "Speed Pacing", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "library?exam=SBI_PO_(Mains)", name: "SBI PO (Mains)", category: "Banking", date: "Dec 2026", chapters: 124, questions: 1115, badge: "High Difficulty", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "ibps-po-2026", name: "IBPS PO (Prelims)", category: "Banking", date: "Oct 2026", chapters: 52, questions: 2500, badge: "Sectional Timer", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "ibps-po-mains-2026", name: "IBPS PO (Mains)", category: "Banking", date: "Nov 2026", chapters: 90, questions: 1230, badge: "Mains Analytics", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "sbi-clerk-2026", name: "SBI Clerk (Prelims)", category: "Banking", date: "Jan 2027", chapters: 74, questions: 2400, badge: "Junior Associate", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "sbi-clerk-mains-2026", name: "SBI Clerk (Mains)", category: "Banking", date: "Feb 2027", chapters: 101, questions: 2090, badge: "Speed Drill", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "library?exam=RRB_Clerk_(Prelims)", name: "IBPS RRB Clerk (Prelims)", category: "Banking", date: "Aug 2026", chapters: 42, questions: 2320, badge: "Office Assistant", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  { slug: "library?exam=RRB_PO_(Prelims)", name: "IBPS RRB PO (Prelims)", category: "Banking", date: "Aug 2026", chapters: 124, questions: 2160, badge: "Officer Scale I", badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
];

// Map localStorage keys to category names
const KEY_TO_CATEGORY: Record<string, string> = {
  boards: "Boards",
  medical: "Medical",
  engineering: "Engineering",
  railways: "Railways",
  ssc: "SSC",
  banking: "Banking",
};

export default function HomeExamDirectory() {
  const [userCategory, setUserCategory] = useState<string | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Read user's exam preference from the same localStorage key as PersonalisedHero
  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && KEY_TO_CATEGORY[saved]) {
      setUserCategory(KEY_TO_CATEGORY[saved]);
    }
  }, []);

  // Listen for changes (when user picks a different exam in the hero)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue && KEY_TO_CATEGORY[e.newValue]) {
        setUserCategory(KEY_TO_CATEGORY[e.newValue]);
        setShowOthers(false);
      }
    };
    window.addEventListener("storage", onStorage);

    // Also poll periodically since same-tab storage changes don't fire StorageEvent
    const interval = setInterval(() => {
      const current = localStorage.getItem(STORAGE_KEY);
      if (current && KEY_TO_CATEGORY[current] && KEY_TO_CATEGORY[current] !== userCategory) {
        setUserCategory(KEY_TO_CATEGORY[current]);
        setShowOthers(false);
      }
    }, 1000);

    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(interval);
    };
  }, [userCategory]);

  if (!mounted) return null;

  const meta = userCategory ? CATEGORY_META[userCategory] : null;
  const primaryExams = userCategory
    ? ALL_EXAMS.filter((e) => e.category === userCategory)
    : ALL_EXAMS.slice(0, 4); // fallback: show top 4

  const otherExams = userCategory
    ? ALL_EXAMS.filter((e) => e.category !== userCategory)
    : ALL_EXAMS.slice(4);

  const Icon = meta?.icon;

  return (
    <section id="exams" className="py-16 sm:py-20 px-4 sm:px-6 max-w-6xl mx-auto font-sans">

      {/* SECTION HEADER — personalised */}
      <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          {meta && Icon && (
            <div className={`inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest ${meta.color} mb-2 font-bold`}>
              <Icon className="w-3.5 h-3.5" />
              <span>{meta.label}</span>
            </div>
          )}
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
            {meta ? meta.heading : "Explore Exam Portals"}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-500 mt-2 max-w-xl">
            {meta ? meta.sub : "Pick your exam from the hero above, or browse the popular portals below."}
          </p>
        </div>

        {meta && (
          <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full ${meta.bg} border ${meta.border} text-xs font-mono ${meta.color} self-start md:self-auto font-semibold`}>
            <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
            <span>100% Verified Answer Keys</span>
          </div>
        )}
      </div>

      {/* PRIMARY EXAM CARDS — only the user's category */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {primaryExams.map((exam) => (
          <Link
            key={exam.slug}
            href={exam.slug.startsWith("exam?") || exam.slug.startsWith("library") ? `/${exam.slug}` : `/exams/${exam.slug}`}
            className="bg-white dark:bg-[#12131A] rounded-2xl p-5 flex flex-col justify-between border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.14] dark:hover:border-white/[0.16] shadow-xs hover:shadow-sm transition-all duration-200 group relative"
          >
            <div>
              {/* Badge */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold">
                  {exam.category}
                </span>
                <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${exam.badgeColor} font-medium`}>
                  {exam.badge}
                </span>
              </div>

              {/* Title */}
              <h3 className="text-base font-bold text-zinc-900 dark:text-white group-hover:text-black dark:group-hover:text-zinc-200 transition-colors">
                {exam.name}
              </h3>

              {/* Date */}
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
                <span>Date: <strong className="text-zinc-800 dark:text-zinc-300 font-medium">{exam.date}</strong></span>
              </p>
            </div>

            {/* Bottom Meta */}
            <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between text-xs">
              <span className="font-mono text-zinc-500 text-[11px]">
                {exam.questions > 0
                  ? `${exam.questions.toLocaleString()} Qs · ${exam.chapters} Ch`
                  : `${exam.chapters} Ch · Syllabus Ready`}
              </span>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300 group-hover:text-black dark:group-hover:text-white flex items-center gap-1 text-xs transition-colors">
                <span>Portal</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform text-zinc-400" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* EXPAND TO SEE OTHER EXAMS — collapsed by default */}
      {otherExams.length > 0 && (
        <div className="mt-8">
          {!showOthers ? (
            <button
              onClick={() => setShowOthers(true)}
              className="mx-auto flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors px-4 py-2.5 rounded-full border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] bg-white dark:bg-white/[0.04] shadow-sm cursor-pointer"
            >
              <span>Also preparing for other exams? View {otherExams.length} more</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.06]" />
                <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-600 uppercase tracking-wider font-semibold">Other Exams</span>
                <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.06]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {otherExams.map((exam) => (
                  <Link
                    key={exam.slug}
                    href={exam.slug.startsWith("exam?") || exam.slug.startsWith("library") ? `/${exam.slug}` : `/exams/${exam.slug}`}
                    className="bg-white dark:bg-[#12131A] rounded-xl p-4 flex flex-col justify-between border border-black/[0.08] dark:border-white/[0.06] hover:border-black/[0.14] dark:hover:border-white/[0.14] shadow-xs hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-300 group-hover:text-black dark:group-hover:text-white transition-colors leading-snug">
                        {exam.name}
                      </h3>
                      <span className={`shrink-0 text-[9px] font-mono px-1.5 py-0.5 rounded-full border ${exam.badgeColor} font-semibold`}>
                        {exam.badge}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-600 font-mono">
                      <span>{exam.questions.toLocaleString()} Qs</span>
                      <span className="text-zinc-500 group-hover:text-emerald-500 dark:group-hover:text-emerald-400 flex items-center gap-0.5 transition-colors font-medium">
                        Portal <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Library link */}
      <div className="mt-8 text-center">
        <Link
          href="/library"
          className="inline-flex items-center gap-2 text-xs font-mono font-bold text-zinc-500 dark:text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
        >
          <span>Complete 24-Year Shift Archive in Library</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
