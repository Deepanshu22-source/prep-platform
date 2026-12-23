"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ShieldCheck,
  CalendarCheck,
  BarChart2,
  ArrowRight,
  CheckCircle2,
  Volume2,
  Square,
  Globe,
  RotateCcw,
  Loader2,
  Mic,
} from "lucide-react";
import AppleBadge from "@/components/ui/AppleBadge";
import OralExaminerOverlay from "@/components/ai/OralExaminerOverlay";
import {
  clearPendingAiTourAction,
  consumePendingAiTourAction,
  type AiTourDemoActionType,
} from "@/components/ai/BharatVaaniAiTour";
import {
  getDueSpacedReviewCount,
  getExamTopicMasterySummary,
} from "@/lib/learningEngine";
import {
  INDIC_LANGUAGES,
  buildDailyBriefScript,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
} from "@/lib/ai/speechClient";

interface AiCopilotLoopCardProps {
  activeUserId: string;
  targetExam: string;
  urgentNoticeTitle?: string | null;
}

export default function AiCopilotLoopCard({
  activeUserId,
  targetExam,
  urgentNoticeTitle = null,
}: AiCopilotLoopCardProps) {
  const [nextTask, setNextTask] = useState<{
    title: string;
    allocatedMinutes: number;
    actionUrl: string;
    completedCount: number;
    totalToday: number;
  } | null>(null);
  const [playingBrief, setPlayingBrief] = useState(false);
  const [oralVivaOpen, setOralVivaOpen] = useState(false);
  const [briefLang, setBriefLang] = useState<TutorLanguage>("English");
  const [readinessPct, setReadinessPct] = useState<number | null>(null);
  const [dueReviewCount, setDueReviewCount] = useState<number>(0);
  const [planId, setPlanId] = useState<string | null>(null);
  const [overdueCount, setOverdueCount] = useState<number>(0);
  const [rebalancing, setRebalancing] = useState(false);
  const [rebalanceNote, setRebalanceNote] = useState<string | null>(null);
  const [recentAttemptHint, setRecentAttemptHint] = useState<{
    accuracyPct: number;
    chapterName: string;
  } | null>(null);

  useEffect(() => {
    setBriefLang(getSavedTutorLanguage());
    return () => {
      stopActiveSpeech();
    };
  }, []);

  useEffect(() => {
    const mastery = getExamTopicMasterySummary(targetExam);
    setReadinessPct(mastery.trackedCount > 0 ? mastery.avgMasteryPct : null);
    setDueReviewCount(getDueSpacedReviewCount(targetExam));
  }, [targetExam]);

  const hydrateNextTaskFromPlan = (plan: any, overrideTodayOffset?: number) => {
    if (!plan?.tasks?.length) {
      setNextTask(null);
      return;
    }
    const createdMs = plan.createdAt ? new Date(plan.createdAt).getTime() : Date.now();
    const todayDayOffset =
      typeof overrideTodayOffset === "number"
        ? overrideTodayOffset
        : Math.min(6, Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000)));
    const todayTasks = plan.tasks.filter((t: any) => t.dayOffset === todayDayOffset);
    const pending = todayTasks.find((t: any) => !t.completed) || todayTasks[0];
    if (pending) {
      const rawUrl = String(pending.actionUrl || "/study-plan");
      const sep = rawUrl.includes("?") ? "&" : "?";
      const trackedUrl = rawUrl.includes("planTaskId=")
        ? rawUrl
        : `${rawUrl}${sep}planTaskId=${encodeURIComponent(
            pending.id
          )}&targetCount=${pending.questionCount || 15}`;
      setNextTask({
        title: pending.title,
        allocatedMinutes: pending.allocatedMinutes,
        actionUrl: trackedUrl,
        completedCount: todayTasks.filter((t: any) => t.completed).length,
        totalToday: todayTasks.length,
      });
    } else {
      setNextTask(null);
    }
  };

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;

    fetch(
      `/api/ai/study-plan?targetExam=${encodeURIComponent(
        targetExam
      )}&guestId=${encodeURIComponent(activeUserId)}`,
      { headers: { "x-guest-uid": activeUserId } }
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success) {
          setPlanId(data.plan?.id || null);
          hydrateNextTaskFromPlan(data.plan, data.mentorPulse?.todayDayOffset);

          const pulse = data.mentorPulse;
          setOverdueCount(Number(pulse?.overdueCount || 0));

          const la = pulse?.latestAttempt;
          const ageMs = la?.createdAt
            ? Date.now() - new Date(la.createdAt).getTime()
            : Infinity;
          if (
            la &&
            ageMs <= 18 * 3_600_000 &&
            la.worstChapter?.chapterName
          ) {
            setRecentAttemptHint({
              accuracyPct: la.accuracyPct,
              chapterName: la.worstChapter.chapterName,
            });
          } else {
            setRecentAttemptHint(null);
          }
        } else {
          setNextTask(null);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeUserId, targetExam]);

  const handleRebalanceNow = async () => {
    if (!activeUserId || rebalancing) return;
    setRebalancing(true);
    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          action: "REBALANCE_BACKLOG",
          planId: planId || undefined,
          targetExam,
          guestId: activeUserId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setOverdueCount(0);
        setRebalanceNote("Backlog smoothly redistributed across remaining days.");
        if (data.plan) {
          hydrateNextTaskFromPlan(data.plan);
        }
      }
    } catch {
      // Fail silently and let student open /study-plan normally
    } finally {
      setRebalancing(false);
    }
  };

  const handleToggleDailyBrief = async () => {
    if (playingBrief) {
      stopActiveSpeech();
      setPlayingBrief(false);
      return;
    }

    const lang = normalizeTutorLanguage(briefLang);

    const script = buildDailyBriefScript({
      language: lang,
      targetExam,
      nextTaskTitle: nextTask?.title || null,
      allocatedMinutes: nextTask?.allocatedMinutes || null,
      completedCount: nextTask?.completedCount,
      totalToday: nextTask?.totalToday,
      urgentNoticeTitle,
    });

    setPlayingBrief(true);
    await speakVernacularText({
      text: script,
      language: lang,
      pace: 1.05,
      guestId: activeUserId,
      onEnd: () => setPlayingBrief(false),
    });
  };

  useEffect(() => {
    const executeAction = (action: AiTourDemoActionType) => {
      if (action === "DASHBOARD_OPEN_VIVA") {
        stopActiveSpeech();
        setPlayingBrief(false);
        const targetLang: TutorLanguage =
          briefLang === "English" ? "Hindi" : briefLang;
        setBriefLang(targetLang);
        setSavedTutorLanguage(targetLang);
        setOralVivaOpen(true);
      } else if (action === "DASHBOARD_PLAY_BRIEF") {
        stopActiveSpeech();
        const targetLang: TutorLanguage = "Hindi";
        setBriefLang(targetLang);
        setSavedTutorLanguage(targetLang);
        const script = buildDailyBriefScript({
          language: targetLang,
          targetExam,
          nextTaskTitle: nextTask?.title || null,
          allocatedMinutes: nextTask?.allocatedMinutes || null,
          completedCount: nextTask?.completedCount,
          totalToday: nextTask?.totalToday,
          urgentNoticeTitle,
        });
        setPlayingBrief(true);
        void speakVernacularText({
          text: script,
          language: targetLang,
          pace: 1.05,
          guestId: activeUserId,
          onEnd: () => setPlayingBrief(false),
        });
      }
    };

    const pending = consumePendingAiTourAction([
      "DASHBOARD_OPEN_VIVA",
      "DASHBOARD_PLAY_BRIEF",
    ]);
    if (pending) {
      executeAction(pending);
    }

    const onTourAction = (e: Event) => {
      const action = (e as CustomEvent<{ action?: AiTourDemoActionType }>)
        .detail?.action;
      if (
        action === "DASHBOARD_OPEN_VIVA" ||
        action === "DASHBOARD_PLAY_BRIEF"
      ) {
        clearPendingAiTourAction();
        executeAction(action);
      }
    };
    window.addEventListener("pp:ai-tour-action", onTourAction);
    return () => window.removeEventListener("pp:ai-tour-action", onTourAction);
  }, [activeUserId, briefLang, nextTask, targetExam, urgentNoticeTitle]);

  return (
    <div
      data-ai-tour="dashboard-ai-copilot"
      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 shadow-2xs space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
            AI Copilot
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 leading-none">
            New
          </span>
          {readinessPct !== null && (
            <AppleBadge
              variant={readinessPct >= 65 ? "emerald" : "amber"}
              size="sm"
            >
              Readiness: {readinessPct}%
            </AppleBadge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {nextTask && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {nextTask.completedCount}/{nextTask.totalToday} done
            </span>
          )}

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-[10.5px] font-bold text-zinc-700 dark:text-zinc-200">
            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <select
              aria-label="Daily voice briefing language"
              value={briefLang}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                stopActiveSpeech();
                setPlayingBrief(false);
                setBriefLang(next);
                setSavedTutorLanguage(next);
              }}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
            <span className="hidden sm:inline px-1 py-0.2 rounded text-[8.5px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 leading-none">
              New
            </span>
          </label>

          <button
            type="button"
            onClick={() => {
              stopActiveSpeech();
              setPlayingBrief(false);
              setOralVivaOpen(true);
            }}
            title="Start a 5-question hands-free spoken Oral Viva in your selected language"
            style={{ color: "#ffffff" }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-zinc-900 hover:bg-zinc-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 !text-white border-transparent transition-all cursor-pointer shadow-2xs"
          >
            <Mic className="w-3 h-3 shrink-0 text-emerald-400 dark:text-white" />
            <span>Viva</span>
            <span className="text-[8.5px] font-mono uppercase px-1 py-0.2 rounded bg-white/20 !text-white">
              New
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleDailyBrief}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
              playingBrief
                ? "bg-emerald-500 text-zinc-950 border-emerald-500"
                : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/30"
            }`}
          >
            {playingBrief ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>Brief</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Contextual 1-Line Morning Mentor Strip (only rendered when actionable) */}
      {rebalanceNote ? (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
          <span className="font-medium truncate">✓ {rebalanceNote}</span>
          <Link
            href="/study-plan"
            className="font-bold whitespace-nowrap hover:underline shrink-0"
          >
            View Plan →
          </Link>
        </div>
      ) : overdueCount > 0 ? (
        <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 flex-wrap text-xs">
          <span className="font-medium text-amber-900 dark:text-amber-200">
            {overdueCount} study block{overdueCount > 1 ? "s" : ""} pending from earlier days
          </span>
          <button
            type="button"
            disabled={rebalancing}
            onClick={handleRebalanceNow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500 text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer disabled:opacity-60"
          >
            {rebalancing ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RotateCcw className="w-3 h-3" />
            )}
            <span>{rebalancing ? "Rebalancing..." : "Rebalance Now"}</span>
          </button>
        </div>
      ) : dueReviewCount > 0 ? (
        <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-rose-800 dark:text-rose-200 truncate">
            {dueReviewCount} past mistake{dueReviewCount > 1 ? "s" : ""} due for 1–3–7d memory lock
          </span>
          <Link
            href="/revision?due=1"
            className="font-bold text-rose-700 dark:text-rose-300 whitespace-nowrap hover:underline shrink-0"
          >
            Review Due →
          </Link>
        </div>
      ) : recentAttemptHint ? (
        <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-sky-900 dark:text-sky-200 truncate">
            Last test: {recentAttemptHint.accuracyPct}% • Fix{" "}
            <strong className="font-bold">{recentAttemptHint.chapterName}</strong> next
          </span>
          <Link
            href={`/tutor?mode=TEACH&topic=${encodeURIComponent(
              recentAttemptHint.chapterName
            )}`}
            className="font-bold text-sky-700 dark:text-sky-300 whitespace-nowrap hover:underline shrink-0"
          >
            Teach Me →
          </Link>
        </div>
      ) : null}

      {/* Centered 4-System AI Copilot Hub */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Link
          href="/tutor"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">AI Tutor</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Voice &amp; PYQ doubts
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href="/exam-guide"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">Exam Guide</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Eligibility &amp; forms
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href={nextTask ? nextTask.actionUrl : "/study-plan"}
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 truncate">
              <CalendarCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">
                {nextTask ? nextTask.title : "Study Plan"}
              </span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {nextTask
                ? `${nextTask.allocatedMinutes}m today`
                : "7-day schedule"}
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>

        <Link
          href="/analytics"
          className="group p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.12] border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/35 transition-all flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <BarChart2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">Mistake Audit</span>
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Accuracy &amp; cutoff
            </p>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-500 shrink-0" />
        </Link>
      </div>

      <OralExaminerOverlay
        isOpen={oralVivaOpen}
        onClose={() => {
          setOralVivaOpen(false);
          const mastery = getExamTopicMasterySummary(targetExam);
          setReadinessPct(mastery.trackedCount > 0 ? mastery.avgMasteryPct : null);
          setDueReviewCount(getDueSpacedReviewCount(targetExam));
        }}
        targetExam={targetExam}
        guestId={activeUserId}
        language={briefLang}
        onLanguageChange={(next) => {
          setBriefLang(next);
          setSavedTutorLanguage(next);
        }}
      />
    </div>
  );
}
