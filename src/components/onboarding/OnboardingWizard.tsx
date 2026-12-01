"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { useUser } from "@/context/UserContext";
import {
  POPULATED_EXAMS,
  POPULATED_EXAM_COUNTS,
} from "@/components/SearchableDropdown";
import MagneticButton from "@/components/motion/MagneticButton";
import ThemeToggle from "@/components/ThemeToggle";
import {
  Sparkles,
  Search,
  CheckCircle2,
  ArrowRight,
  FlaskConical,
  Cpu,
  Train,
  Building2,
  Briefcase,
  Shield,
  Layers,
  Clock,
  Target,
  Brain,
  BarChart3,
  Calendar,
  Zap,
  Globe2,
  GraduationCap,
  ChevronRight,
  ChevronLeft,
  Flame,
  Check,
  X,
  History,
  AlertCircle
} from "lucide-react";

// Master Stream Definitions with deep metadata and lifecycle status
export interface ExamInfo {
  id: string; // Database matching key e.g. "NEET UG", "JEE Main", "SSC CGL (Tier 1)"
  baseName: string; // e.g. "NEET UG", "JEE Main"
  category: "Boards" | "Medical" | "Engineering" | "SSC" | "Railways" | "Banking" | "Defence" | "UPSC";
  streamLabel: string;
  badge: string;
  badgeColor: string;
  questions: number;
  chapters: number;
  upcomingDate: string; // Real upcoming schedule
  conductingBody: "NTA" | "TCS iON" | "IBPS" | "UPSC" | "State" | "CBSE";
  subjects: string[];
  themeColor: string;
  borderColor: string;
  glowColor: string;
  archivedYears: string; // e.g. "2002–2026 Shifts Archived"
  lifecycleStatus: "TO_BE_HELD" | "IMMINENT";
}

const MASTER_EXAMS: ExamInfo[] = [
  // School Boards (CBSE)
  {
    id: "CBSE Class 12th Board (Science)",
    baseName: "CBSE Class 12 Science",
    category: "Boards",
    streamLabel: "School Boards",
    badge: "Official CBSE Papers",
    badgeColor: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    questions: 17046,
    chapters: 56,
    upcomingDate: "Feb 15, 2026",
    conductingBody: "CBSE",
    subjects: ["Mathematics", "Physics", "Chemistry", "Biology", "English Core"],
    themeColor: "from-indigo-500 to-blue-500",
    borderColor: "border-indigo-500/30 hover:border-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.3)",
    archivedYears: "2015–2026 Official Papers Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "CBSE Class 12th Board (Commerce)",
    baseName: "CBSE Class 12 Commerce",
    category: "Boards",
    streamLabel: "School Boards",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 48,
    upcomingDate: "Feb 15, 2026",
    conductingBody: "CBSE",
    subjects: ["Accountancy", "Economics", "Business Studies", "Mathematics", "English Core"],
    themeColor: "from-indigo-500 to-blue-500",
    borderColor: "border-indigo-500/30 hover:border-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "CBSE Class 10th Board",
    baseName: "CBSE Class 10th Board",
    category: "Boards",
    streamLabel: "School Boards",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 60,
    upcomingDate: "Feb 15, 2026",
    conductingBody: "CBSE",
    subjects: ["Science", "Mathematics", "Social Science"],
    themeColor: "from-indigo-500 to-blue-500",
    borderColor: "border-indigo-500/30 hover:border-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.3)",
    archivedYears: "2015–2026 Official Papers Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },

  // Medical
  {
    id: "NEET UG",
    baseName: "NEET UG",
    category: "Medical",
    streamLabel: "Medical Entrance",
    badge: "Rationalized NCERT",
    badgeColor: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    questions: 7235,
    chapters: 102,
    upcomingDate: "May 2, 2027",
    conductingBody: "NTA",
    subjects: ["Physics", "Chemistry", "Botany", "Zoology"],
    themeColor: "from-rose-500 to-pink-500",
    borderColor: "border-rose-500/30 hover:border-rose-400",
    glowColor: "rgba(244, 63, 94, 0.3)",
    archivedYears: "2002–2026 Solved Papers Active",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "AIIMS Nursing",
    baseName: "AIIMS B.Sc Nursing",
    category: "Medical",
    streamLabel: "Medical Entrance",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 78,
    upcomingDate: "June 2027",
    conductingBody: "NTA",
    subjects: ["Physics", "Chemistry", "Biology", "GK"],
    themeColor: "from-rose-500 to-pink-500",
    borderColor: "border-rose-500/30 hover:border-rose-400",
    glowColor: "rgba(244, 63, 94, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },

  // Engineering
  {
    id: "JEE Main",
    baseName: "JEE Main",
    category: "Engineering",
    streamLabel: "Engineering Entrance",
    badge: "NTA CBT Fidelity",
    badgeColor: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    questions: 15733,
    chapters: 147,
    upcomingDate: "Jan & April 2027 (Sess 1 & 2)",
    conductingBody: "NTA",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    themeColor: "from-cyan-500 to-blue-500",
    borderColor: "border-cyan-500/30 hover:border-cyan-400",
    glowColor: "rgba(6, 182, 212, 0.3)",
    archivedYears: "2002–2026 All Shifts Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "JEE Advanced",
    baseName: "JEE Advanced",
    category: "Engineering",
    streamLabel: "Engineering Entrance",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 120,
    upcomingDate: "May 2027",
    conductingBody: "NTA",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    themeColor: "from-cyan-500 to-blue-500",
    borderColor: "border-cyan-500/30 hover:border-cyan-400",
    glowColor: "rgba(6, 182, 212, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "BITSAT",
    baseName: "BITSAT",
    category: "Engineering",
    streamLabel: "Engineering Entrance",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 94,
    upcomingDate: "May – June 2027",
    conductingBody: "State",
    subjects: ["Physics", "Chemistry", "Maths", "Logic & English"],
    themeColor: "from-cyan-500 to-blue-500",
    borderColor: "border-cyan-500/30 hover:border-cyan-400",
    glowColor: "rgba(6, 182, 212, 0.3)",
    archivedYears: "Official Shift PYQs Active",
    lifecycleStatus: "TO_BE_HELD",
  },

  // SSC
  {
    id: "SSC CGL (Tier 1)",
    baseName: "SSC CGL (Tier 1)",
    category: "SSC",
    streamLabel: "Staff Selection",
    badge: "TCS Pattern",
    badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    questions: 20200,
    chapters: 71,
    upcomingDate: "Sept – Oct 2026",
    conductingBody: "TCS iON",
    subjects: ["General Intelligence", "General Awareness", "Quantitative Aptitude", "English"],
    themeColor: "from-violet-500 to-purple-500",
    borderColor: "border-violet-500/30 hover:border-violet-400",
    glowColor: "rgba(139, 92, 246, 0.3)",
    archivedYears: "2018–2026 All Shifts Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "SSC CHSL (Tier 1)",
    baseName: "SSC CHSL (10+2)",
    category: "SSC",
    streamLabel: "Staff Selection",
    badge: "High Speed",
    badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    questions: 24000,
    chapters: 61,
    upcomingDate: "July 2026",
    conductingBody: "TCS iON",
    subjects: ["Reasoning", "General Awareness", "Quantitative Aptitude", "English"],
    themeColor: "from-violet-500 to-purple-500",
    borderColor: "border-violet-500/30 hover:border-violet-400",
    glowColor: "rgba(139, 92, 246, 0.3)",
    archivedYears: "2018–2026 Official Shifts Active",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "SSC GD Constable",
    baseName: "SSC GD Constable",
    category: "SSC",
    streamLabel: "Staff Selection",
    badge: "Paramilitary CBT",
    badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    questions: 32000,
    chapters: 78,
    upcomingDate: "Jan – Feb 2027",
    conductingBody: "TCS iON",
    subjects: ["General Intelligence", "General Knowledge", "Elementary Mathematics", "English / Hindi"],
    themeColor: "from-violet-500 to-purple-500",
    borderColor: "border-violet-500/30 hover:border-violet-400",
    glowColor: "rgba(139, 92, 246, 0.3)",
    archivedYears: "32,000 Authentic PYQs Live",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "SSC MTS",
    baseName: "SSC MTS (Multi-Tasking)",
    category: "SSC",
    streamLabel: "Staff Selection",
    badge: "Havaldar & MTS",
    badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    questions: 19650,
    chapters: 58,
    upcomingDate: "Oct – Nov 2026",
    conductingBody: "TCS iON",
    subjects: ["Numerical Ability", "Reasoning", "English Language", "General Awareness"],
    themeColor: "from-violet-500 to-purple-500",
    borderColor: "border-violet-500/30 hover:border-violet-400",
    glowColor: "rgba(139, 92, 246, 0.3)",
    archivedYears: "19,650 Shifts Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "SSC CPO (Paper 1)",
    baseName: "SSC CPO (Delhi Police SI)",
    category: "SSC",
    streamLabel: "Staff Selection",
    badge: "Police SI",
    badgeColor: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    questions: 14800,
    chapters: 68,
    upcomingDate: "May – June 2026",
    conductingBody: "TCS iON",
    subjects: ["Reasoning", "General Knowledge", "Quantitative Aptitude", "English Comprehension"],
    themeColor: "from-violet-500 to-purple-500",
    borderColor: "border-violet-500/30 hover:border-violet-400",
    glowColor: "rgba(139, 92, 246, 0.3)",
    archivedYears: "Paper 1 & 2 Shifts Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },

  // Railways
  {
    id: "RRB NTPC Graduate (CBT 1)",
    baseName: "RRB NTPC Graduate",
    category: "Railways",
    streamLabel: "Railways (RRB)",
    badge: "TCS iON Exam",
    badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    questions: 19940,
    chapters: 84,
    upcomingDate: "Late 2026 / Early 2027 CBT",
    conductingBody: "TCS iON",
    subjects: ["General Awareness", "Mathematics", "General Intelligence & Reasoning"],
    themeColor: "from-amber-500 to-orange-500",
    borderColor: "border-amber-500/30 hover:border-amber-400",
    glowColor: "rgba(245, 158, 11, 0.3)",
    archivedYears: "205 Official Shifts Active",
    lifecycleStatus: "IMMINENT",
  },
  {
    id: "RRB NTPC Undergraduate (CBT 1)",
    baseName: "RRB NTPC Undergrad",
    category: "Railways",
    streamLabel: "Railways (RRB)",
    badge: "228 Shifts Live",
    badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    questions: 22000,
    chapters: 84,
    upcomingDate: "Early 2027 CBT",
    conductingBody: "TCS iON",
    subjects: ["General Awareness", "Mathematics", "General Intelligence & Reasoning"],
    themeColor: "from-amber-500 to-orange-500",
    borderColor: "border-amber-500/30 hover:border-amber-400",
    glowColor: "rgba(245, 158, 11, 0.3)",
    archivedYears: "228 Official Shifts Active",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "RRB Group D",
    baseName: "RRB Group D (CBT)",
    category: "Railways",
    streamLabel: "Railways (RRB)",
    badge: "321 Shifts Live",
    badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    questions: 32100,
    chapters: 45,
    upcomingDate: "2026-2027 CBT Cycle",
    conductingBody: "TCS iON",
    subjects: ["General Science", "Mathematics", "General Intelligence", "Current Affairs"],
    themeColor: "from-amber-500 to-orange-500",
    borderColor: "border-amber-500/30 hover:border-amber-400",
    glowColor: "rgba(245, 158, 11, 0.3)",
    archivedYears: "321 Shifts (32,100 Qs) Ingested",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "RRB ALP (CBT 1)",
    baseName: "RRB ALP (Assistant Loco Pilot)",
    category: "Railways",
    streamLabel: "Railways (RRB)",
    badge: "39 Ch • CBT 1",
    badgeColor: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    questions: 0,
    chapters: 39,
    upcomingDate: "Nov 2026 / 2027 CBT",
    conductingBody: "TCS iON",
    subjects: ["Mathematics", "General Intelligence", "General Science", "GA on Current Affairs"],
    themeColor: "from-amber-500 to-orange-500",
    borderColor: "border-amber-500/30 hover:border-amber-400",
    glowColor: "rgba(245, 158, 11, 0.3)",
    archivedYears: "39 Chapters Syllabus Ready",
    lifecycleStatus: "IMMINENT",
  },

  // Banking
  {
    id: "IBPS PO (Prelims)",
    baseName: "IBPS PO",
    category: "Banking",
    streamLabel: "Banking & Insurance",
    badge: "Sectional Timer",
    badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    questions: 3730,
    chapters: 90,
    upcomingDate: "Sept – Nov 2027",
    conductingBody: "IBPS",
    subjects: ["Quantitative Aptitude", "Reasoning Ability", "English Language", "General Awareness"],
    themeColor: "from-emerald-500 to-teal-500",
    borderColor: "border-emerald-500/30 hover:border-emerald-400",
    glowColor: "rgba(16, 185, 129, 0.3)",
    archivedYears: "2018–2026 Papers Active",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "SBI PO (Prelims)",
    baseName: "SBI PO",
    category: "Banking",
    streamLabel: "Banking & Insurance",
    badge: "High Competition",
    badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    questions: 4615,
    chapters: 124,
    upcomingDate: "Dec 2026 – Jan 2027",
    conductingBody: "IBPS",
    subjects: ["Quantitative Aptitude", "Reasoning Ability", "English Language", "Banking Awareness"],
    themeColor: "from-emerald-500 to-teal-500",
    borderColor: "border-emerald-500/30 hover:border-emerald-400",
    glowColor: "rgba(16, 185, 129, 0.3)",
    archivedYears: "2018–2026 Shifts Ingested",
    lifecycleStatus: "IMMINENT",
  },
  {
    id: "SBI Clerk (Prelims)",
    baseName: "SBI Clerk",
    category: "Banking",
    streamLabel: "Banking & Insurance",
    badge: "Speed Pacing",
    badgeColor: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    questions: 4490,
    chapters: 101,
    upcomingDate: "January 2027 (Upcoming Prelims)",
    conductingBody: "IBPS",
    subjects: ["Numerical Ability", "Reasoning Ability", "English Language"],
    themeColor: "from-emerald-500 to-teal-500",
    borderColor: "border-emerald-500/30 hover:border-emerald-400",
    glowColor: "rgba(16, 185, 129, 0.3)",
    archivedYears: "2018–2026 Shifts Ingested",
    lifecycleStatus: "IMMINENT",
  },

  // Defence
  {
    id: "NDA (Paper 1 - Mathematics)",
    baseName: "NDA (UPSC)",
    category: "Defence",
    streamLabel: "Defence Entrance",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 64,
    upcomingDate: "April 18, 2027 (NDA-I 2027)",
    conductingBody: "UPSC",
    subjects: ["Mathematics", "General Ability Test (GAT)"],
    themeColor: "from-indigo-500 to-sky-500",
    borderColor: "border-indigo-500/30 hover:border-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },
  {
    id: "CDS",
    baseName: "CDS (UPSC)",
    category: "Defence",
    streamLabel: "Defence Entrance",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 71,
    upcomingDate: "April 18, 2027 (CDS-I 2027)",
    conductingBody: "UPSC",
    subjects: ["English", "General Knowledge", "Elementary Mathematics"],
    themeColor: "from-indigo-500 to-sky-500",
    borderColor: "border-indigo-500/30 hover:border-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },

  // UPSC
  {
    id: "UPSC CSE (Prelims)",
    baseName: "UPSC CSE Prelims",
    category: "UPSC",
    streamLabel: "Civil Services",
    badge: "Coming Soon",
    badgeColor: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    questions: 0,
    chapters: 110,
    upcomingDate: "May 30, 2027",
    conductingBody: "UPSC",
    subjects: ["General Studies 1", "CSAT (Paper 2)"],
    themeColor: "from-amber-500 to-yellow-500",
    borderColor: "border-amber-500/30 hover:border-amber-400",
    glowColor: "rgba(245, 158, 11, 0.3)",
    archivedYears: "Coming Soon",
    lifecycleStatus: "TO_BE_HELD",
  },
];

const STREAM_CATEGORIES = [
  {
    id: "Railways",
    title: "Railways",
    subtitle: "RRB NTPC, ALP, Group D",
    badge: "74,000+ PYQs",
    icon: Train,
    accent: "text-amber-400",
    bgGradient: "from-amber-500/10 to-orange-500/5",
  },
  {
    id: "Medical",
    title: "Medical Entrance",
    subtitle: "NEET UG, AIIMS Nursing",
    badge: "NCERT 100%",
    icon: FlaskConical,
    accent: "text-rose-400",
    bgGradient: "from-rose-500/10 to-pink-500/5",
  },
  {
    id: "Engineering",
    title: "Engineering Entrance",
    subtitle: "JEE Main, Advanced, BITSAT",
    badge: "NTA Standard",
    icon: Cpu,
    accent: "text-cyan-400",
    bgGradient: "from-cyan-500/10 to-blue-500/5",
  },
  {
    id: "SSC",
    title: "Staff Selection (SSC)",
    subtitle: "CGL, CHSL, MTS, GD Constable",
    badge: "60,000+ PYQs",
    icon: Building2,
    accent: "text-violet-400",
    bgGradient: "from-violet-500/10 to-purple-500/5",
  },
  {
    id: "Boards",
    title: "School Boards (CBSE)",
    subtitle: "Class 10th & 12th Board",
    badge: "Official Marking Scheme",
    icon: GraduationCap,
    accent: "text-indigo-400",
    bgGradient: "from-indigo-500/10 to-blue-500/5",
  },
  {
    id: "Banking",
    title: "Banking & Insurance",
    subtitle: "IBPS PO, Clerk, SBI PO",
    badge: "Speed Mocks",
    icon: Briefcase,
    accent: "text-emerald-400",
    bgGradient: "from-emerald-500/10 to-teal-500/5",
  },
  {
    id: "Defence",
    title: "Defence Services",
    subtitle: "NDA, CDS (UPSC Standard)",
    badge: "NDA PYQs Active",
    icon: Shield,
    accent: "text-sky-400",
    bgGradient: "from-sky-500/10 to-blue-500/5",
  },
  {
    id: "UPSC",
    title: "Civil Services (UPSC)",
    subtitle: "UPSC CSE Prelims (GS-1 & CSAT)",
    badge: "Coming Soon",
    icon: Target,
    accent: "text-yellow-400",
    bgGradient: "from-yellow-500/10 to-amber-500/5",
  },
];

// Synchronize every exam card's PYQ & Chapter counts with the single shared catalog in SearchableDropdown.tsx
const SYNCED_MASTER_EXAMS: ExamInfo[] = MASTER_EXAMS.map((exam) => {
  const liveStats = POPULATED_EXAM_COUNTS[exam.id];
  if (!liveStats) return exam;
  return {
    ...exam,
    questions: liveStats.questions,
    chapters: liveStats.chapters,
    badge: exam.badge === "Coming Soon" ? "Official PYQs" : exam.badge,
    badgeColor:
      exam.badge === "Coming Soon"
        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
        : exam.badgeColor,
  };
});

export default function OnboardingWizard() {
  const router = useRouter();
  const { setTargetExam } = useUser();

  // Fast 2-step state: 1 = Choose Goal, 2 = Choose Exam (Instant Launch!)
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [selectedCategory, setSelectedCategory] = useState<string>("Railways");
  const [selectedExamId, setSelectedExamId] = useState<string>("RRB NTPC Graduate (CBT 1)");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Calibrating Overlay State
  const [isCalibrating, setIsCalibrating] = useState<boolean>(false);
  const [calibrationPhase, setCalibrationPhase] = useState<number>(1);

  // Sync initial state from home page localStorage or targetExam
  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedFocus = localStorage.getItem("pp_exam_focus");
    const savedExam = localStorage.getItem("targetExam");

    if (savedExam && SYNCED_MASTER_EXAMS.some((e) => e.id === savedExam)) {
      setSelectedExamId(savedExam);
      const match = SYNCED_MASTER_EXAMS.find((e) => e.id === savedExam);
      if (match) setSelectedCategory(match.category);
    } else if (savedFocus) {
      if (savedFocus === "medical") {
        setSelectedExamId("NEET UG");
        setSelectedCategory("Medical");
      } else if (savedFocus === "engineering") {
        setSelectedExamId("JEE Main");
        setSelectedCategory("Engineering");
      } else if (savedFocus === "railways") {
        setSelectedExamId("RRB NTPC Graduate (CBT 1)");
        setSelectedCategory("Railways");
      } else if (savedFocus === "ssc") {
        setSelectedExamId("SSC CGL (Tier 1)");
        setSelectedCategory("SSC");
      } else if (savedFocus === "banking") {
        setSelectedExamId("IBPS PO (Prelims)");
        setSelectedCategory("Banking");
      }
    }
  }, []);

  const selectedExam = useMemo(() => {
    return SYNCED_MASTER_EXAMS.find((e) => e.id === selectedExamId) || SYNCED_MASTER_EXAMS[0];
  }, [selectedExamId]);

  const categoryExams = useMemo(() => {
    return SYNCED_MASTER_EXAMS.filter((e) => e.category === selectedCategory);
  }, [selectedCategory]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return SYNCED_MASTER_EXAMS.filter(
      (e) =>
        e.baseName.toLowerCase().includes(q) ||
        e.streamLabel.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.subjects.some((s) => s.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    const firstInCat = SYNCED_MASTER_EXAMS.find((e) => e.category === catId);
    if (firstInCat) {
      setSelectedExamId(firstInCat.id);
    }
    setCurrentStep(2);
  };

  // Instant Launch Flow: Saves smart defaults and routes immediately to dashboard!
  const handleLaunchDashboard = (examToLaunch: ExamInfo = selectedExam) => {
    if (!POPULATED_EXAMS.has(examToLaunch.id) || examToLaunch.questions === 0) return;
    setSelectedExamId(examToLaunch.id);
    setTargetExam(examToLaunch.id);
    localStorage.setItem("targetExam", examToLaunch.id);
    localStorage.setItem("targetYear", "2027");
    localStorage.setItem("prepCohort", "Aspirant");
    localStorage.setItem("preferredLanguage", "Bilingual");

    setIsCalibrating(true);
    setCalibrationPhase(1);

    try {
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#34d399", "#22d3ee", "#fbbf24", "#c084fc"],
      });
    } catch {}

    setTimeout(() => setCalibrationPhase(2), 500);
    setTimeout(() => setCalibrationPhase(3), 1000);
    setTimeout(() => router.push("/dashboard"), 1400);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 selection:bg-emerald-500/25 selection:text-emerald-800 dark:selection:text-emerald-300 font-sans relative overflow-x-hidden flex flex-col transition-colors duration-200">
      {/* ── BACKGROUND AMBIENT GLOW MESH ───────────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-600/5 dark:bg-emerald-600/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] bg-cyan-600/5 dark:bg-cyan-600/10 rounded-full blur-[160px]" />
        <div className="absolute -bottom-40 left-1/3 w-[36rem] h-[36rem] bg-indigo-600/5 dark:bg-indigo-600/10 rounded-full blur-[180px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#00000008_1px,transparent_1px),linear-gradient(to_bottom,#00000008_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      {/* ── TOP NAV STRIP ──────────────────────────────────────────────────────── */}
      <header className="border-b border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#060813]/80 backdrop-blur-xl sticky top-0 z-40 transition-colors duration-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center font-mono font-black text-sm shadow-[0_0_15px_rgba(245,158,11,0.25)] group-hover:scale-105 transition-transform">
              P
            </div>
            <span className="font-bold tracking-tight text-zinc-900 dark:text-white text-base">
              Prep<span className="text-zinc-500 dark:text-zinc-400 font-normal">Platform</span>
            </span>
          </Link>

          {/* Apple Step Indicator Pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] text-xs font-mono text-zinc-600 dark:text-zinc-400">
            <span
              className={`w-2 h-2 rounded-full transition-colors ${
                currentStep === 1 ? "bg-amber-500" : "bg-emerald-500"
              }`}
            />
            <span>
              Step {currentStep} of 2:{" "}
              <strong className="text-zinc-900 dark:text-zinc-200">
                {currentStep === 1 ? "Choose Goal" : "Select Exam"}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="toggle" />
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-white/[0.04] hover:bg-zinc-200 dark:hover:bg-white/[0.08] border border-zinc-200/80 dark:border-white/[0.08] transition-all"
            >
              Cancel
            </Link>
          </div>
        </div>
      </header>

      {/* ── MAIN PROGRESSIVE CONTAINER ────────────────────────────────────────── */}
      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* ═════════════════════════════════════════════════════════════════════ */}
          {/* STEP 1: CHOOSE GOAL / CATEGORY                                      */}
          {/* ═════════════════════════════════════════════════════════════════════ */}
          {currentStep === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-8"
            >
              {/* Header */}
              <div className="text-center max-w-xl mx-auto space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 font-medium">
                  Step 1 • Target Field
                </span>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">
                  What exam are you preparing for?
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Select your target stream. Your question bank, timers, and syllabus cuts will be calibrated accordingly.
                </p>
              </div>

              {/* Instant Search Bar */}
              <div className="max-w-md mx-auto relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Or search any exam (e.g. NTPC, NEET, CGL, JEE, CBSE)..."
                  className="w-full bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] focus:border-zinc-400 dark:focus:border-white/20 rounded-xl pl-10 pr-9 py-2.5 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 outline-none transition-all shadow-xs"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* If Searching: Live Filtered Results (1-Click Instant Launch!) */}
              {searchQuery.trim().length > 0 ? (
                <div className="space-y-2 max-w-lg mx-auto">
                  <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 px-1">
                    Found {searchResults.length} matching exams (click to start immediately):
                  </div>
                  {searchResults.length === 0 ? (
                    <div className="text-center py-8 rounded-2xl bg-zinc-100/60 dark:bg-white/[0.02] border border-zinc-200 dark:border-white/[0.06] text-zinc-500 dark:text-zinc-400 text-xs">
                      No exams match &ldquo;{searchQuery}&rdquo;. Try browsing categories below.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                      {searchResults.map((exam) => {
                        const isReady = POPULATED_EXAMS.has(exam.id) && exam.questions > 0;
                        return (
                          <div
                            key={exam.id}
                            onClick={() => isReady && handleLaunchDashboard(exam)}
                            className={`p-3.5 rounded-xl bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.07] transition-all flex items-center justify-between group ${
                              isReady
                                ? "hover:bg-zinc-50 dark:hover:bg-[#181926] hover:border-emerald-500/40 shadow-xs hover:shadow-md cursor-pointer"
                                : "opacity-55 cursor-not-allowed"
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 font-medium">
                                  {exam.category}
                                </span>
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.05] text-zinc-700 dark:text-zinc-300">
                                  {exam.conductingBody}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-zinc-900 dark:text-white mt-0.5">
                                {exam.baseName}
                              </h4>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                                {isReady ? `${exam.questions.toLocaleString()} PYQs` : "Coming Soon"} • {exam.upcomingDate}
                              </p>
                            </div>
                            {isReady ? (
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                <span>Start Now</span>
                                <ArrowRight className="w-4 h-4" />
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-200/60 dark:bg-white/[0.06] text-zinc-500">
                                Soon
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* Standard Clean Category Cards Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {STREAM_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleSelectCategory(cat.id)}
                        className="cursor-pointer rounded-2xl p-5 bg-white dark:bg-[#12131A] hover:bg-zinc-50 dark:hover:bg-[#181926] border border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/25 transition-all duration-200 flex flex-col justify-between group relative overflow-hidden shadow-xs hover:shadow-md"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center group-hover:scale-105 transition-transform">
                              <Icon className={`w-5 h-5 ${cat.accent}`} />
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-white/[0.06]">
                              {cat.badge}
                            </span>
                          </div>

                          <div>
                            <h3 className="font-semibold text-base text-zinc-900 dark:text-white group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
                              {cat.title}
                            </h3>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {cat.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 pt-3 border-t border-zinc-100 dark:border-white/[0.05] flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          <span className="font-mono text-[11px]">View Exams</span>
                          <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ═════════════════════════════════════════════════════════════════════ */}
          {/* STEP 2: CHOOSE SPECIFIC EXAM (1-CLICK DIRECT LAUNCH TO DASHBOARD!)  */}
          {/* ═════════════════════════════════════════════════════════════════════ */}
          {currentStep === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-6 max-w-2xl mx-auto w-full"
            >
              {/* Back button */}
              <button
                onClick={() => setCurrentStep(1)}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] hover:bg-zinc-200/60 dark:hover:bg-white/[0.06]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Goals</span>
              </button>

              {/* Header */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 font-medium">
                  Step 2 • {selectedCategory} Exams
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
                  Which {selectedCategory} exam are you targeting?
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  Click your target exam to enter your customized portal immediately.
                </p>
              </div>

              {/* Specific Exam Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {categoryExams.map((exam) => {
                  const isReady = POPULATED_EXAMS.has(exam.id) && exam.questions > 0;
                  return (
                    <div
                      key={exam.id}
                      onClick={() => isReady && handleLaunchDashboard(exam)}
                      className={`rounded-2xl p-5 border bg-white dark:bg-[#12131A] border-zinc-200/80 dark:border-white/[0.08] transition-all duration-200 relative flex flex-col justify-between group shadow-xs ${
                        isReady
                          ? "cursor-pointer hover:bg-zinc-50 dark:hover:bg-[#181926] hover:border-emerald-500/50 hover:shadow-md"
                          : "opacity-55 cursor-not-allowed"
                      }`}
                    >
                      <div>
                        {/* Stream tag & badge */}
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            {exam.conductingBody} Pattern
                          </span>
                          <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${exam.badgeColor}`}>
                            {isReady ? exam.badge : "Coming Soon"}
                          </span>
                        </div>

                        {/* Exam Title & Arrow */}
                        <div className="flex items-start justify-between gap-2">
                          <h3 className={`font-semibold text-base text-zinc-900 dark:text-white transition-colors leading-snug ${isReady ? "group-hover:text-emerald-600 dark:group-hover:text-emerald-400" : ""}`}>
                            {exam.baseName}
                          </h3>
                          {isReady && (
                            <div className="w-6 h-6 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-600 dark:text-zinc-400 group-hover:text-white group-hover:bg-emerald-500 group-hover:border-emerald-500 transition-all shrink-0">
                              <ArrowRight className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>

                        {/* Date */}
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
                          <span>Target: <strong className="text-zinc-800 dark:text-zinc-200 font-medium">{exam.upcomingDate}</strong></span>
                        </p>
                      </div>

                      {/* Bottom Footer */}
                      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-500 dark:text-zinc-400">
                        <span className={isReady ? "text-emerald-600 dark:text-emerald-400 font-medium" : "text-zinc-400"}>
                          {isReady ? `${exam.questions.toLocaleString()} PYQs` : "Coming Soon"}
                        </span>
                        <span className="text-zinc-400 dark:text-zinc-500">
                          {exam.chapters} Chapters
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── CALIBRATING OVERLAY MODAL (TRIGGERED ON CLICK) ────────────────────── */}
      <AnimatePresence>
        {isCalibrating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 dark:bg-[#060813]/95 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="max-w-md w-full bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.12] rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-emerald-500/20 blur-2xl rounded-full pointer-events-none" />

              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white dark:text-black mx-auto flex items-center justify-center font-bold mb-6 shadow-lg">
                <Zap className="w-8 h-8 text-white dark:text-black" />
              </div>

              <h3 className="text-2xl font-extrabold text-zinc-900 dark:text-white mb-2">
                Calibrating Your Portal
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-6">
                Personalizing question bank, speed analytics, and tutor explanations for{" "}
                <strong className="text-emerald-600 dark:text-emerald-300 font-bold">{selectedExam.baseName}</strong>.
              </p>

              <div className="w-full bg-zinc-100 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden mb-5">
                <motion.div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                  animate={{
                    width:
                      calibrationPhase === 1
                        ? "35%"
                        : calibrationPhase === 2
                        ? "80%"
                        : "100%",
                  }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                />
              </div>

              <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>
                  {calibrationPhase === 1 &&
                    (selectedExam.questions > 0
                      ? `Indexing ${selectedExam.questions.toLocaleString()} official shift questions...`
                      : `Indexing ${selectedExam.chapters} authoritative syllabus chapters...`)}
                  {calibrationPhase === 2 &&
                    "Synchronizing latest rationalized syllabus cuts & answer keys..."}
                  {calibrationPhase === 3 &&
                    "Diagnostic Engine Ready! Launching dashboard..."}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
