"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
  ClipboardCheck,
  BarChart3,
  Calendar,
  Sparkles,
  ChevronRight,
  ArrowRight,
  Calculator,
  Check,
  Flame,
  BookMarked,
  Play,
  X,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import {
  getDashboardSummaryAction,
  type DashboardSummaryPayload,
} from "@/actions/analytics";
import {
  getUserDailyActivityAction,
  type ActivityStats,
} from "@/actions/userActivity";
import type { LastPracticedSession } from "@/components/dashboard/ResumePracticeCard";
import OralExaminerOverlay from "@/components/ai/OralExaminerOverlay";
import {
  clearPendingAiTourAction,
  consumePendingAiTourAction,
  startBharatVaaniAiTour,
  type AiTourDemoActionType,
} from "@/components/ai/BharatVaaniAiTour";
import {
  buildDailyBriefScript,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
} from "@/lib/ai/speechClient";

const STATS_CACHE_KEY = "prepplatform_dashboard_cache_v6";
const TUTORIAL_BANNER_DISMISSED_KEY = "pp_bharat_vaani_tutorial_strip_v2";

interface PlanChecklistItem {
  id: string;
  title: string;
  questionCount: number;
  completed: boolean;
  href: string;
}

function getDefaultStarterContent(examName: string): {
  subject: string;
  topic: string;
  planItems: PlanChecklistItem[];
} {
  const lower = (examName || "").toLowerCase();
  const encoded = encodeURIComponent(examName || "SSC CGL (Tier 1)");

  if (lower.includes("neet") || lower.includes("aiims")) {
    return {
      subject: "Biology & NCERT Core",
      topic: "Cell Cycle & Human Physiology",
      planItems: [
        { id: "d1", title: "Biology NCERT PYQs", questionCount: 30, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d2", title: "Organic Chemistry", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d3", title: "Physics Mechanics", questionCount: 20, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d4", title: "Previous Year Shift Revision", questionCount: 20, completed: false, href: `/study-plan` },
      ],
    };
  }

  if (lower.includes("jee") || lower.includes("bitsat") || lower.includes("nda")) {
    return {
      subject: "Mathematics & Physics",
      topic: "Calculus & Electrostatics PYQs",
      planItems: [
        { id: "d1", title: "Mathematics Calculus", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d2", title: "Physics Electrostatics", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d3", title: "Physical & Organic Chemistry", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d4", title: "Timed Shift Drill", questionCount: 20, completed: false, href: `/study-plan` },
      ],
    };
  }

  if (lower.includes("sbi") || lower.includes("ibps") || lower.includes("rbi") || lower.includes("bank")) {
    return {
      subject: "Quantitative Aptitude",
      topic: "Data Interpretation",
      planItems: [
        { id: "d1", title: "Current Affairs", questionCount: 30, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d2", title: "Data Interpretation", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d3", title: "General English", questionCount: 20, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d4", title: "Reasoning Puzzles", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
      ],
    };
  }

  if (lower.includes("up police") || lower.includes("upsi") || lower.includes("upsssc") || lower.includes("uppcs")) {
    return {
      subject: "General Studies & UP GK",
      topic: "Official Previous Year Papers",
      planItems: [
        { id: "d1", title: "General Hindi (सामान्य हिंदी)", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d2", title: "UP GK & General Awareness", questionCount: 30, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d3", title: "Numerical Ability", questionCount: 20, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d4", title: "Mental Aptitude & Reasoning", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
      ],
    };
  }

  if (lower.includes("cbse") || lower.includes("class 10") || lower.includes("class 12")) {
    return {
      subject: "NCERT Board PYQs",
      topic: "High-Weightage Chapter Solutions",
      planItems: [
        { id: "d1", title: "Core Concept MCQs", questionCount: 20, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d2", title: "Assertion & Reason PYQs", questionCount: 15, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d3", title: "Case-Study Questions", questionCount: 15, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
        { id: "d4", title: "Official Board Paper Set", questionCount: 20, completed: false, href: `/library?tab=full&exam=${encoded}` },
      ],
    };
  }

  return {
    subject: "Quantitative Aptitude",
    topic: "Percentage & Ratio PYQs",
    planItems: [
      { id: "d1", title: "General Awareness", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
      { id: "d2", title: "Quantitative Aptitude", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
      { id: "d3", title: "General English", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
      { id: "d4", title: "Reasoning Intelligence", questionCount: 25, completed: false, href: `/library?tab=chapter&exam=${encoded}` },
    ],
  };
}

export default function DashboardPage() {
  const { user, activeUserId, loading, targetExam } = useUser();

  const [storedFirstName, setStoredFirstName] = useState<string | null>(null);
  const [timeGreeting, setTimeGreeting] = useState<string>("Good Morning");
  const [summary, setSummary] = useState<DashboardSummaryPayload | null>(null);
  const [activityStats, setActivityStats] = useState<ActivityStats | null>(null);
  const [lastSession, setLastSession] = useState<LastPracticedSession | null>(null);
  const [planDayNum, setPlanDayNum] = useState<number>(1);
  const [todayTasks, setTodayTasks] = useState<PlanChecklistItem[] | null>(null);
  const [hasRealPlan, setHasRealPlan] = useState<boolean>(false);
  const [oralVivaOpen, setOralVivaOpen] = useState<boolean>(false);
  const [tutorialDismissed, setTutorialDismissed] = useState<boolean>(false);

  // 1. Instant client hydration from localStorage
  useEffect(() => {
    try {
      if (localStorage.getItem(TUTORIAL_BANNER_DISMISSED_KEY) === "1") {
        setTutorialDismissed(true);
      }
      const savedName = localStorage.getItem("pp_user_name");
      if (savedName) setStoredFirstName(savedName.split(" ")[0]);

      const hr = new Date().getHours();
      setTimeGreeting(
        hr < 12 ? "Good Morning" : hr < 17 ? "Good Afternoon" : "Good Evening"
      );

      // Hydrate last practiced chapter for targetExam
      const rawLast = localStorage.getItem("pp_last_practiced");
      if (rawLast) {
        const parsed: LastPracticedSession = JSON.parse(rawLast);
        if (parsed?.chapterId && (!parsed.examName || parsed.examName === targetExam)) {
          const rawProg = localStorage.getItem(`pp_ch_progress_${parsed.chapterId}`);
          if (rawProg) {
            const prog = JSON.parse(rawProg);
            if (typeof prog.solved === "number") parsed.solved = prog.solved;
            if (typeof prog.lastQuestionIndex === "number") {
              parsed.lastQuestionIndex = prog.lastQuestionIndex;
            }
          }
          setLastSession(parsed);
        } else {
          setLastSession(null);
        }
      } else {
        setLastSession(null);
      }

      const cachedRaw = localStorage.getItem(
        `${STATS_CACHE_KEY}_${activeUserId || "guest"}_${targetExam}`
      );
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached?.stats) setActivityStats(cached.stats);
        if (cached?.summary) setSummary(cached.summary);
      }
    } catch {}

    return () => {
      stopActiveSpeech();
    };
  }, [activeUserId, targetExam]);

  // 2. Fetch live summary + study plan silently in background
  const loadDashboardData = useCallback(async (userId: string, exam: string) => {
    try {
      const [activityRes, summaryRes, planRes] = await Promise.all([
        getUserDailyActivityAction(userId, { dailyGoal: 30 }).catch(() => null),
        getDashboardSummaryAction(userId, exam).catch(() => null),
        fetch(
          `/api/ai/study-plan?targetExam=${encodeURIComponent(
            exam
          )}&guestId=${encodeURIComponent(userId)}`,
          { headers: { "x-guest-uid": userId } }
        )
          .then((r) => r.json())
          .catch(() => null),
      ]);

      if (activityRes?.success && activityRes.stats) {
        setActivityStats(activityRes.stats);
      }
      if (summaryRes?.success) {
        setSummary(summaryRes);
      }

      if (activityRes?.stats || summaryRes?.success) {
        try {
          localStorage.setItem(
            `${STATS_CACHE_KEY}_${userId}_${exam}`,
            JSON.stringify({
              ts: Date.now(),
              stats: activityRes?.stats || null,
              summary: summaryRes?.success ? summaryRes : null,
            })
          );
        } catch {}
      }

      if (planRes?.success && planRes.plan?.tasks?.length > 0) {
        const plan = planRes.plan;
        const createdMs = plan.createdAt
          ? new Date(plan.createdAt).getTime()
          : Date.now();
        const todayOffset =
          typeof planRes.mentorPulse?.todayDayOffset === "number"
            ? planRes.mentorPulse.todayDayOffset
            : Math.min(
                6,
                Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000))
              );

        const dayTasks = plan.tasks.filter(
          (t: any) => t.dayOffset === todayOffset
        );
        const displayList = (dayTasks.length > 0 ? dayTasks : plan.tasks).slice(
          0,
          4
        );

        setPlanDayNum(Math.min(7, Math.max(1, todayOffset + 1)));
        setHasRealPlan(true);
        setTodayTasks(
          displayList.map((t: any) => {
            const rawUrl = String(t.actionUrl || "/study-plan");
            const sep = rawUrl.includes("?") ? "&" : "?";
            const href = rawUrl.includes("planTaskId=")
              ? rawUrl
              : `${rawUrl}${sep}planTaskId=${encodeURIComponent(
                  t.id
                )}&targetCount=${t.questionCount || 20}`;
            return {
              id: String(t.id),
              title: String(t.title || "Practice Block"),
              questionCount: Number(t.questionCount || 20),
              completed: Boolean(t.completed),
              href,
            };
          })
        );
      } else {
        setHasRealPlan(false);
        setPlanDayNum(1);
        setTodayTasks(null);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!loading && activeUserId) {
      loadDashboardData(activeUserId, targetExam);
    }
  }, [loading, activeUserId, targetExam, loadDashboardData]);

  // Fallback to DB analytics upNext if localStorage didn't have a session for this exam
  useEffect(() => {
    if (lastSession?.chapterId) return;
    const upNext = summary?.upNext;
    if (upNext?.chapterId) {
      setLastSession({
        examName: targetExam,
        type: "chapter",
        chapterId: upNext.chapterId,
        chapterName: upNext.chapter,
        subjectName: upNext.subject,
        totalCount: upNext.totalInChapter || 0,
        solved: upNext.solvedInChapter || 0,
        lastQuestionIndex: upNext.solvedInChapter || 0,
        timestamp: Date.now(),
      });
    }
  }, [summary, lastSession, targetExam]);

  // 3. Keep 60-Second Guided AI Tour Step 1 (Oral Viva & Spoken Brief) working cleanly without UI clutter
  useEffect(() => {
    const executeTourAction = (action: AiTourDemoActionType) => {
      if (action === "DASHBOARD_OPEN_VIVA") {
        stopActiveSpeech();
        setOralVivaOpen(true);
      } else if (action === "DASHBOARD_PLAY_BRIEF") {
        const lang = normalizeTutorLanguage(getSavedTutorLanguage());
        const firstPending = (todayTasks || []).find((t) => !t.completed);
        const script = buildDailyBriefScript({
          language: lang,
          targetExam,
          nextTaskTitle: firstPending?.title || null,
          allocatedMinutes: 25,
        });
        void speakVernacularText({
          text: script,
          language: lang,
          pace: 1.05,
          guestId: activeUserId,
        });
      }
    };

    const pending = consumePendingAiTourAction([
      "DASHBOARD_OPEN_VIVA",
      "DASHBOARD_PLAY_BRIEF",
    ]);
    if (pending) {
      clearPendingAiTourAction();
      setTimeout(() => executeTourAction(pending), 120);
    }

    const onTourEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: AiTourDemoActionType }>).detail;
      if (
        detail?.action === "DASHBOARD_OPEN_VIVA" ||
        detail?.action === "DASHBOARD_PLAY_BRIEF"
      ) {
        clearPendingAiTourAction();
        executeTourAction(detail.action);
      }
    };

    window.addEventListener("pp:ai-tour-action", onTourEvent);
    return () => window.removeEventListener("pp:ai-tour-action", onTourEvent);
  }, [activeUserId, targetExam, todayTasks]);

  const rawName =
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    storedFirstName ||
    "Aspirant";
  const isIdLike = /^[0-9a-zA-Z]{6,}$/.test(rawName) && /\d/.test(rawName);
  const userName = isIdLike
    ? user?.user_metadata?.full_name?.split(" ")[0] || "Aspirant"
    : rawName;

  const starter = useMemo(
    () => getDefaultStarterContent(targetExam),
    [targetExam]
  );

  const continueHref = useMemo(() => {
    if (lastSession?.chapterId) {
      const solved = lastSession.solved || 0;
      const total = lastSession.totalCount || 0;
      const baseIdx =
        typeof lastSession.lastQuestionIndex === "number" &&
        lastSession.lastQuestionIndex >= 0
          ? lastSession.lastQuestionIndex
          : solved;
      const startIndex =
        total > 0 ? Math.min(Math.max(0, total - 1), Math.max(0, baseIdx)) : 0;
      return `/exam?type=chapter&chapterId=${encodeURIComponent(
        lastSession.chapterId
      )}&exam=${encodeURIComponent(targetExam)}&startIndex=${startIndex}`;
    }
    return `/library?tab=chapter&exam=${encodeURIComponent(targetExam)}`;
  }, [lastSession, targetExam]);

  const continueProgressPct = useMemo(() => {
    if (!lastSession || !lastSession.totalCount) return 0;
    return Math.min(
      100,
      Math.round(((lastSession.solved || 0) / lastSession.totalCount) * 100)
    );
  }, [lastSession]);

  const totalBankQs = summary?.totalBankQuestions || 0;
  const currentStreak = activityStats?.currentStreak || 0;
  const checklistItems = todayTasks || starter.planItems;

  const featureCards = useMemo(
    () => [
      {
        id: "continue",
        title: "Continue Learning",
        subtitle: "Pick up where you left off",
        href: continueHref,
        tone: "slate" as const,
        icon: BookOpen,
      },
      {
        id: "mocks",
        title: "Mock Tests",
        subtitle: "Full-length & sectional tests",
        href: `/library?tab=full&exam=${encodeURIComponent(targetExam)}`,
        tone: "peach" as const,
        icon: ClipboardCheck,
      },
      {
        id: "pyqs",
        title: "Previous Year Questions",
        subtitle:
          totalBankQs > 0
            ? `${totalBankQs.toLocaleString("en-IN")} official solved PYQs`
            : "Official PYQs with solutions",
        href: `/library?tab=chapter&exam=${encodeURIComponent(targetExam)}`,
        tone: "slate" as const,
        icon: BookMarked,
      },
      {
        id: "analysis",
        title: "Performance Analysis",
        subtitle: "Track strengths & weak areas",
        href: "/analytics",
        tone: "peach" as const,
        icon: BarChart3,
      },
      {
        id: "plan",
        title: "Study Plan",
        subtitle: "Personalized daily schedule",
        href: "/study-plan",
        tone: "slate" as const,
        icon: Calendar,
        isNew: true,
      },
      {
        id: "tutor",
        title: "AI Tutor",
        subtitle: "Ask, speak & clear doubts",
        href: "/tutor",
        tone: "peach" as const,
        icon: Sparkles,
        isNew: true,
        tourAttr: "dashboard-ai-copilot",
      },
    ],
    [continueHref, targetExam, totalBankQs]
  );

  return (
    <div className="relative max-w-5xl mx-auto pt-2 sm:pt-3 pb-4 space-y-5 sm:space-y-6 font-sans">
      {/* Decorative Warm Geometric Arc (Top-Right Accent from Image 2, Hidden on Small Screens) */}
      <div
        aria-hidden="true"
        className="hidden md:block pointer-events-none select-none absolute -top-3 right-0 w-44 h-28 overflow-hidden opacity-90 dark:opacity-30"
      >
        <svg viewBox="0 0 180 115" fill="none" className="w-full h-full">
          <path
            d="M52 12A42 42 0 0 0 94 54V12H52Z"
            fill="#F3D9C4"
          />
          <path
            d="M180 16C124 16 80 60 80 115H116C116 79 144 51 180 51V16Z"
            fill="#D46A34"
          />
        </svg>
      </div>

      {/* ── 1. CLEAN OPEN GREETING (NO BORDERED BANNER BOX, ZERO PILL CLUTTER) ── */}
      <section className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3 pr-0 md:pr-44">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#132043] dark:text-white tracking-tight leading-tight">
            {timeGreeting}, {userName}!
          </h1>
          <p className="text-sm sm:text-[15.5px] text-[#4A5568] dark:text-slate-300 mt-1.5">
            Your one-stop platform for{" "}
            <span className="font-semibold text-[#132043] dark:text-white">
              {targetExam}
            </span>{" "}
            preparation.
          </p>
          <div className="w-14 h-1 rounded-full bg-[#E56B2B] mt-3.5" />
        </div>

        {currentStreak > 0 && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FBECE0] dark:bg-[#E56B2B]/15 border border-[#F2D5BE] dark:border-[#E56B2B]/30 text-[#132043] dark:text-[#F8B88B] text-sm font-bold self-start shrink-0">
            <Flame className="w-4 h-4 fill-[#E56B2B] text-[#E56B2B]" />
            <span>
              {currentStreak} Day{currentStreak === 1 ? "" : "s"} Streak
            </span>
          </div>
        )}
      </section>

      {/* ── 1B. CLEAN 1-LINE GUIDED AI TUTORIAL STRIP (COHESIVE BHARAT VAANI PALETTE) ── */}
      {!tutorialDismissed && (
        <section
          aria-label="Interactive AI Feature Tutorial"
          className="rounded-2xl bg-white dark:bg-[#111726] border border-[#EAD9C8] dark:border-[#E56B2B]/30 px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FBE7D6] dark:bg-[#E56B2B]/20 flex items-center justify-center text-[#C85A1E] dark:text-[#F49D6B] shrink-0">
              <Sparkles className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[13.5px] font-extrabold text-[#132043] dark:text-white truncate">
                  Interactive AI Feature Tutorial (60s)
                </p>
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-[#FBECE0] dark:bg-[#E56B2B]/20 text-[#B84E14] dark:text-[#F49D6B] border border-[#E56B2B]/30 leading-none shrink-0">
                  New
                </span>
              </div>
              <p className="text-xs text-[#556175] dark:text-slate-300 truncate mt-0.5">
                Walk through 1-on-1 Live Voice, Rough-Sheet Photo Check, 5-Q Spoken Viva &amp; Exam Guide in 1 click.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={() => startBharatVaaniAiTour(0)}
              style={{ color: "#FFFFFF" }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#132043] hover:bg-[#1D2F5F] dark:bg-[#E56B2B] dark:hover:bg-[#D55E1F] !text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Start Tutorial</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss AI tutorial strip"
              onClick={() => {
                setTutorialDismissed(true);
                try {
                  localStorage.setItem(TUTORIAL_BANNER_DISMISSED_KEY, "1");
                } catch {}
              }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6B7688] hover:text-[#132043] dark:text-slate-400 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* ── 2. ULTRA-CLEAN 6-CARD ACTION GRID (3x2 DESKTOP, ZERO BADGE SOUP) ── */}
      <section
        aria-label="Study Modules"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4"
      >
        {featureCards.map((card) => {
          const Icon = card.icon;
          const isPeach = card.tone === "peach";

          return (
            <Link
              key={card.id}
              href={card.href}
              data-ai-tour={card.tourAttr}
              className={`group rounded-2xl px-4 py-4 border flex items-center justify-between gap-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
                isPeach
                  ? "bg-[#FBF0E6] hover:bg-[#F9E8D9] border-[#F1DFCE] dark:bg-[#17141A] dark:hover:bg-[#1E1921] dark:border-[#E56B2B]/20"
                  : "bg-[#EEF1F7] hover:bg-[#E5EAF4] border-[#E0E6F1] dark:bg-[#111726] dark:hover:bg-[#161E31] dark:border-white/[0.08]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    isPeach
                      ? "bg-[#F5DEC9] text-[#B84E14] dark:bg-[#E56B2B]/20 dark:text-[#F49D6B]"
                      : "bg-[#DDE4F1] text-[#132043] dark:bg-blue-500/15 dark:text-blue-200"
                  }`}
                >
                  <Icon className="w-5 h-5 stroke-[2]" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[15px] font-extrabold text-[#132043] dark:text-white tracking-tight leading-snug truncate">
                      {card.title}
                    </h2>
                    {"isNew" in card && card.isNew && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-[#E56B2B]/15 text-[#B84E14] dark:bg-[#E56B2B]/25 dark:text-[#FFB68B] border border-[#E56B2B]/30 leading-none shrink-0">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#556175] dark:text-slate-300/85 mt-0.5 truncate">
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <span className="w-7 h-7 rounded-full bg-white/90 dark:bg-white/[0.08] border border-black/[0.05] dark:border-white/[0.08] flex items-center justify-center text-[#132043] dark:text-white shrink-0 group-hover:translate-x-0.5 transition-transform">
                <ChevronRight className="w-4 h-4 stroke-[2.2]" />
              </span>
            </Link>
          );
        })}
      </section>

      {/* ── 3. BOTTOM 2-COLUMN ROW: CONTINUE LEARNING + TODAY'S PLAN ──────── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Left: Continue Learning Card (Exact Image 2 Design) */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111726] border border-[#EAE4DC] dark:border-white/[0.08] p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-[#C85A1E] dark:text-[#F49D6B] stroke-[2.2]" />
              <h2 className="text-[17px] font-extrabold text-[#132043] dark:text-white tracking-tight">
                Continue Learning
              </h2>
            </div>

            <Link
              href={`/library?tab=chapter&exam=${encodeURIComponent(targetExam)}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#132043] dark:text-slate-200 hover:text-[#C85A1E] dark:hover:text-[#F49D6B] transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 rounded-xl bg-[#FAF7F2] dark:bg-white/[0.03] border border-[#EFE9DF] dark:border-white/[0.06] p-4 sm:p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 flex-1 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#FBE7D6] dark:bg-[#E56B2B]/20 flex items-center justify-center text-[#C85A1E] dark:text-[#F49D6B] shrink-0">
                <Calculator className="w-6 h-6 stroke-[2]" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-[15px] font-extrabold text-[#132043] dark:text-white truncate">
                  {lastSession?.subjectName || starter.subject}
                </h3>
                <p className="text-xs text-[#556175] dark:text-slate-300/85 mt-0.5 truncate">
                  {lastSession?.chapterName || starter.topic} • {targetExam}
                </p>

                <div className="flex items-center gap-3 mt-3">
                  <div className="flex-1 max-w-[240px] h-2 rounded-full bg-[#E6E2DC] dark:bg-white/[0.1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E56B2B] transition-all duration-500"
                      style={{
                        width: `${
                          lastSession
                            ? Math.max(6, continueProgressPct)
                            : 12
                        }%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-bold text-[#132043] dark:text-slate-200 shrink-0">
                    {continueProgressPct > 0
                      ? `${continueProgressPct}%`
                      : lastSession?.totalCount
                      ? `${lastSession.totalCount} Qs`
                      : "Start"}
                  </span>
                </div>
              </div>
            </div>

            <Link
              href={continueHref}
              style={{ color: "#FFFFFF" }}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#132043] hover:bg-[#1D2F5F] dark:bg-[#E56B2B] dark:hover:bg-[#D55E1F] !text-white text-xs font-bold transition-colors shrink-0 shadow-2xs"
            >
              <span>{lastSession ? "Continue" : "Start"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right: Today's Plan Card (Exact Image 1 & 2 Checklist Design) */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111726] border border-[#EAE4DC] dark:border-white/[0.08] p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-[#C85A1E] dark:text-[#F49D6B] stroke-[2.2]" />
                <h2 className="text-[17px] font-extrabold text-[#132043] dark:text-white tracking-tight">
                  Today&apos;s Plan
                </h2>
              </div>

              <Link
                href="/study-plan"
                className="px-3 py-1 rounded-full bg-[#FBECE0] hover:bg-[#F8DEC9] dark:bg-[#E56B2B]/15 text-[#B84E14] dark:text-[#F49D6B] text-xs font-bold transition-colors shrink-0"
              >
                {hasRealPlan ? `Day ${planDayNum} of 7` : "7-Day Plan"}
              </Link>
            </div>

            <ul className="mt-4 divide-y divide-[#F1ECE4] dark:divide-white/[0.06]">
              {checklistItems.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="py-2.5 flex items-center gap-3 group text-[13.5px] transition-colors"
                  >
                    {item.completed ? (
                      <span className="w-5 h-5 rounded-full bg-[#2E9E5B] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full border-[1.8px] border-[#C2CAD6] dark:border-slate-600 group-hover:border-[#E56B2B] transition-colors shrink-0" />
                    )}
                    <span
                      className={`truncate font-medium ${
                        item.completed
                          ? "text-[#556175] dark:text-slate-400"
                          : "text-[#132043] dark:text-slate-100 group-hover:text-[#C85A1E] dark:group-hover:text-[#F49D6B]"
                      }`}
                    >
                      {item.title}{" "}
                      <span className="text-[#6B7688] dark:text-slate-400 font-normal">
                        ({item.questionCount} Qs)
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Hands-Free 5-Q Oral Viva Overlay (Triggered cleanly from top-bar AI Tour) */}
      <OralExaminerOverlay
        isOpen={oralVivaOpen}
        onClose={() => setOralVivaOpen(false)}
        targetExam={targetExam}
        guestId={activeUserId}
      />
    </div>
  );
}
