"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  CheckCircle2,
  XCircle,
  Circle,
  CalendarCheck,
  Bookmark,
  ArrowRight,
  BarChart2,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import MathText from "@/components/MathText";
import AiMarkdown from "@/components/ai/AiMarkdown";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import { submitExamAttempt } from "@/actions/exam";
import { toggleBookmarkAction } from "@/actions/bookmarks";
import {
  createInitialMentorDraft,
  finalizeDraftToIntake,
  getMentorPromptForStep,
  processStudentTurn,
  type MentorLanguage,
  type MentorQuickChip,
  type MentorSessionDraft,
  type MentorStepId,
} from "@/lib/ai/conversationalMentorFlow";
import type {
  AgentTraceStep,
  AgentWidgetPayload,
} from "@/lib/ai/tutorAgent";

export function AgentTraceBadge({ trace }: { trace?: AgentTraceStep[] }) {
  const [open, setOpen] = useState(false);

  if (!Array.isArray(trace) || trace.length === 0) return null;

  const totalMs = trace.reduce((sum, s) => sum + (s.durationMs || 0), 0);
  const hasSelfCorrection = trace.some((s) => s.selfCorrected);

  return (
    <div className="w-full space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] border border-black/[0.07] dark:border-white/[0.09] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
      >
        <Cpu className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          {trace.length} Agent {trace.length === 1 ? "Tool" : "Tools"} • {totalMs}ms
        </span>
        {hasSelfCorrection && (
          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
            ↻ Self-Corrected
          </span>
        )}
        {open ? (
          <ChevronUp className="w-3 h-3 opacity-60" />
        ) : (
          <ChevronDown className="w-3 h-3 opacity-60" />
        )}
      </button>

      {open && (
        <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#10131F] border border-zinc-200/80 dark:border-white/[0.08] space-y-2 text-xs">
          {trace.map((step) => (
            <div
              key={`${step.step}-${step.tool}`}
              className="flex items-start justify-between gap-2 pb-2 last:pb-0 border-b border-zinc-200/60 dark:border-white/[0.05] last:border-b-0"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {step.label}
                  </span>
                  <code className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.07] text-zinc-700 dark:text-emerald-300">
                    {step.tool}
                  </code>
                  {step.selfCorrected && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <RotateCcw className="w-2.5 h-2.5" /> Auto-Refined
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 break-words">
                  {step.resultSummary}
                </p>
              </div>
              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                {step.durationMs}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InlinePyqQuizWidget({
  widget,
  activeUserId,
}: {
  widget: Extract<AgentWidgetPayload, { type: "INLINE_QUIZ" }>;
  activeUserId: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedVaultIds, setSavedVaultIds] = useState<Record<string, boolean>>({});
  const [telemetrySaved, setTelemetrySaved] = useState(false);
  const [savingTelemetry, setSavingTelemetry] = useState(false);

  const questions = widget.questions;
  if (!questions || questions.length === 0) return null;

  const currentQ = questions[activeIdx] || questions[0];
  const picked = answers[currentQ.id] || null;

  const checkOptionRight = (q: (typeof questions)[number], optLabel: string, optText: string) => {
    const pseudoDbQ = {
      type: "MCQ",
      correctAnswer: q.correctAnswer,
      optA: q.options.find((o) => o.label === "A")?.text || null,
      optB: q.options.find((o) => o.label === "B")?.text || null,
      optC: q.options.find((o) => o.label === "C")?.text || null,
      optD: q.options.find((o) => o.label === "D")?.text || null,
    };
    return (
      evaluateAnswerCorrectness(pseudoDbQ, optLabel) ||
      evaluateAnswerCorrectness(pseudoDbQ, optText)
    );
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => {
    const sel = answers[q.id];
    if (!sel) return false;
    const optObj = q.options.find((o) => o.label === sel);
    return checkOptionRight(q, sel, optObj?.text || "");
  }).length;

  const handleSelectOption = (label: string) => {
    if (answers[currentQ.id]) return;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: label }));
  };

  const handleSaveToVault = async (qId: string) => {
    if (!activeUserId) return;
    setSavedVaultIds((prev) => ({ ...prev, [qId]: true }));
    try {
      await toggleBookmarkAction({
        userId: activeUserId,
        questionId: qId,
        tag: "CONCEPT_DOUBT",
        forceAction: "bookmark",
      });
    } catch {}
  };

  const handleRecordQuizTelemetry = async () => {
    if (!activeUserId || telemetrySaved || savingTelemetry) return;
    setSavingTelemetry(true);
    try {
      const payload = questions.map((q) => {
        const sel = answers[q.id] || null;
        const optObj = q.options.find((o) => o.label === sel);
        const isCorrect = sel
          ? checkOptionRight(q, sel, optObj?.text || "")
          : false;
        return {
          questionId: q.id,
          selectedOption: sel,
          isCorrect,
          timeSpent: 35,
          visits: 1,
          swaps: 0,
        };
      });
      await submitExamAttempt(
        activeUserId,
        `${widget.examName} • AI Agent PYQ Drill`,
        payload,
        questions.length * 35,
        correctCount * 2
      );
      setTelemetrySaved(true);
    } catch {
      // Fail gracefully
    } finally {
      setSavingTelemetry(false);
    }
  };

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-emerald-500/30 p-3.5 sm:p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
            {widget.title}
          </span>
        </div>
        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
          Score: {correctCount}/{questions.length}
        </span>
      </div>

      {/* Question Switcher Pills */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {questions.map((q, idx) => {
            const ans = answers[q.id];
            const isCurr = idx === activeIdx;
            const optObj = q.options.find((o) => o.label === ans);
            const right = ans ? checkOptionRight(q, ans, optObj?.text || "") : null;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  isCurr
                    ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-zinc-900 dark:border-white"
                    : right === true
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                    : right === false
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                    : "bg-white dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10"
                }`}
              >
                Q{idx + 1}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleSaveToVault(currentQ.id)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
            savedVaultIds[currentQ.id]
              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
              : "bg-white dark:bg-white/[0.04] border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300"
          }`}
        >
          <Bookmark className="w-3 h-3" />
          <span>{savedVaultIds[currentQ.id] ? "Saved" : "Vault"}</span>
        </button>
      </div>

      {/* Question Stem */}
      <div className="space-y-1">
        <span className="text-[10px] font-mono font-semibold text-zinc-400">
          {widget.examName} ({currentQ.year}) • {currentQ.chapter}
        </span>
        <div className="text-[13.5px] sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
          <MathText content={currentQ.text} />
        </div>
      </div>

      {/* Options */}
      <div className="space-y-1.5">
        {currentQ.options.map((opt) => {
          const isSelected = picked === opt.label;
          const isCorrectOpt = checkOptionRight(currentQ, opt.label, opt.text);

          let cls =
            "bg-white dark:bg-[#161926] border-zinc-200/90 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:border-emerald-500/40";
          if (picked) {
            if (isCorrectOpt) {
              cls =
                "bg-emerald-500/12 border-emerald-500/50 text-emerald-950 dark:text-emerald-100 font-semibold";
            } else if (isSelected && !isCorrectOpt) {
              cls =
                "bg-rose-500/12 border-rose-500/50 text-rose-950 dark:text-rose-100";
            } else {
              cls =
                "bg-white/60 dark:bg-[#161926]/60 border-zinc-200/60 dark:border-white/[0.05] opacity-70";
            }
          }

          return (
            <button
              key={opt.label}
              type="button"
              disabled={Boolean(picked)}
              onClick={() => handleSelectOption(opt.label)}
              className={`w-full text-left px-3 py-2 rounded-xl border text-xs sm:text-[13px] flex items-center justify-between gap-2 transition-all ${
                picked ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
              } ${cls}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-5 h-5 rounded-md bg-zinc-100 dark:bg-white/10 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                  {opt.label}
                </span>
                <div className="min-w-0 leading-snug pt-0.5">
                  <MathText content={opt.text} className="option-math" />
                </div>
              </div>
              {picked && isCorrectOpt && (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              {picked && isSelected && !isCorrectOpt && (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Instant Feedback & Next / Sync Telemetry Bar */}
      {picked && (
        <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-zinc-600 dark:text-zinc-300">
            Official Key: <strong className="text-emerald-600 dark:text-emerald-400">{currentQ.correctAnswer}</strong>
          </span>

          {activeIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setActiveIdx((i) => i + 1)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next PYQ</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          ) : answeredCount === questions.length ? (
            <button
              type="button"
              onClick={handleRecordQuizTelemetry}
              disabled={telemetrySaved || savingTelemetry}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-70 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {telemetrySaved
                  ? "Synced to Analytics ✓"
                  : savingTelemetry
                  ? "Syncing..."
                  : "Sync Score to Analytics"}
              </span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function UpdatedStudyPlanWidget({
  widget,
  activeUserId,
  onEditAnswers,
}: {
  widget: Extract<AgentWidgetPayload, { type: "UPDATED_STUDY_PLAN" }>;
  activeUserId: string;
  onEditAnswers?: () => void;
}) {
  const [tasks, setTasks] = useState(widget.todayTasks);

  useEffect(() => {
    setTasks(widget.todayTasks);
  }, [widget.todayTasks]);

  const toggleTask = async (taskId: string, nextVal: boolean) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: nextVal } : t))
    );
    try {
      await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          taskId,
          completed: nextVal,
          guestId: activeUserId,
        }),
      });
    } catch {}
  };

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-violet-500/30 p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
          <CalendarCheck className="w-4 h-4 text-violet-500 shrink-0" />
          <span>7-Day Plan Ready ({widget.dailyMinutes}m/day)</span>
        </span>
        <div className="flex items-center gap-2.5">
          {onEditAnswers && (
            <button
              type="button"
              onClick={onEditAnswers}
              className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Edit Answers</span>
            </button>
          )}
          <Link
            href="/study-plan"
            className="text-[11px] font-bold text-violet-700 dark:text-violet-400 hover:underline inline-flex items-center gap-1"
          >
            <span>Full 7-Day Plan</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {widget.aiSummary && (
        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed bg-violet-500/[0.06] dark:bg-violet-500/[0.08] border border-violet-500/15 rounded-xl px-3 py-2">
          {widget.aiSummary}
        </p>
      )}

      <div className="space-y-1.5">
        {tasks.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#161926] border border-zinc-200/80 dark:border-white/[0.07]"
          >
            <button
              type="button"
              onClick={() => toggleTask(t.id, !t.completed)}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              {t.completed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
              )}
              <span
                className={`text-xs font-medium line-clamp-1 ${
                  t.completed
                    ? "line-through text-zinc-400"
                    : "text-zinc-800 dark:text-zinc-200"
                }`}
              >
                {t.title}
              </span>
            </button>
            <span className="text-[11px] font-mono font-semibold text-zinc-500 shrink-0">
              {t.allocatedMinutes}m
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlannerIntakeChatWidget({
  widget,
  activeUserId,
}: {
  widget: Extract<AgentWidgetPayload, { type: "PLANNER_INTAKE" }>;
  activeUserId: string;
}) {
  const initLang: MentorLanguage = ["English", "Hindi", "Hinglish"].includes(
    widget.defaultLanguage
  )
    ? (widget.defaultLanguage as MentorLanguage)
    : "English";

  const [draft, setDraft] = useState<MentorSessionDraft>(() =>
    createInitialMentorDraft(initLang, true)
  );
  const [step, setStep] = useState<MentorStepId>("PREP_STAGE");
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [ackNote, setAckNote] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [builtPlan, setBuiltPlan] = useState<Extract<
    AgentWidgetPayload,
    { type: "UPDATED_STUDY_PLAN" }
  > | null>(null);

  const subjectsList =
    widget.examSubjects.length > 0
      ? widget.examSubjects
      : ["Quantitative Aptitude", "Reasoning", "English", "General Awareness"];

  const handleBuildPlan = async (completedDraft: MentorSessionDraft) => {
    setBuilding(true);
    setErrMsg(null);
    const payload = finalizeDraftToIntake(completedDraft);

    try {
      localStorage.setItem(
        `pp_planner_intake_v2_${widget.examName}`,
        JSON.stringify(payload)
      );
    } catch {}

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          targetExam: widget.examName,
          guestId: activeUserId,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.plan) {
        throw new Error(data.error || "Could not build personalized plan.");
      }

      const todayTasks = (data.plan.tasks || [])
        .filter((t: any) => t.dayOffset === 0)
        .map((t: any) => ({
          id: t.id,
          taskType: t.taskType,
          subjectName: t.subjectName,
          title: t.title,
          allocatedMinutes: t.allocatedMinutes,
          actionUrl: t.actionUrl,
          completed: Boolean(t.completed),
        }));

      setBuiltPlan({
        type: "UPDATED_STUDY_PLAN",
        planId: data.plan.id,
        examName: data.resolvedExamName || widget.examName,
        dailyMinutes: data.plan.dailyMinutes,
        focusTopic: payload.weakSubjects[0] || null,
        aiSummary: data.plan.aiSummary || null,
        todayTasks,
      });
    } catch (e: any) {
      setErrMsg(e?.message || "Failed to generate plan. Please try again.");
      setStep("MOCK_PREFERENCE");
    } finally {
      setBuilding(false);
    }
  };

  const handleSelectChip = (chip: MentorQuickChip, isMulti?: boolean) => {
    if (isMulti && chip.id !== "__BALANCED__" && chip.id !== "__NONE__") {
      setSelectedMulti((prev) =>
        prev.includes(chip.id)
          ? prev.filter((s) => s !== chip.id)
          : [...prev, chip.id]
      );
      return;
    }

    const res = processStudentTurn({
      rawInput: chip.value,
      chipId: chip.id,
      currentStep: step,
      draft,
      examName: widget.examName,
      examSubjects: subjectsList,
    });

    setSelectedMulti([]);
    setDraft(res.updatedDraft);
    setAckNote(res.ackLine);
    setStep(res.nextStep);

    if (res.nextStep === "READY_TO_BUILD") {
      handleBuildPlan(res.updatedDraft);
    }
  };

  if (builtPlan) {
    return (
      <UpdatedStudyPlanWidget
        widget={builtPlan}
        activeUserId={activeUserId}
        onEditAnswers={() => {
          setBuiltPlan(null);
          setDraft(createInitialMentorDraft(initLang, true));
          setStep("PREP_STAGE");
          setAckNote(null);
        }}
      />
    );
  }

  const promptSpec =
    step !== "READY_TO_BUILD"
      ? getMentorPromptForStep(step, widget.examName, subjectsList, draft)
      : null;

  return (
    <div className="rounded-2xl bg-zinc-50 dark:bg-[#111420] border border-violet-500/35 p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
          <Sparkles className="w-3.5 h-3.5 text-violet-500 shrink-0" />
          <span>1-by-1 Mentor Check-In</span>
        </span>
        {promptSpec && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-700 dark:text-violet-300">
            Step {promptSpec.stepNumber}/{promptSpec.totalSteps}
          </span>
        )}
      </div>

      {ackNote && !building && (
        <div className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
          <AiMarkdown content={ackNote} />
        </div>
      )}

      {building ? (
        <div className="py-3 flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Building your personalized 7-day {widget.examName} plan...</span>
        </div>
      ) : (
        promptSpec && (
          <div className="space-y-2.5">
            <div className="text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-100">
              <AiMarkdown content={promptSpec.questionMarkdown} />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {promptSpec.chips.map((chip) => {
                const active = selectedMulti.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleSelectChip(chip, promptSpec.multiSelect)}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-violet-600 text-white border-violet-600 font-bold"
                        : "bg-white dark:bg-[#161926] border-zinc-200/90 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:border-violet-500/50"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}

              {promptSpec.multiSelect && selectedMulti.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleSelectChip(
                      {
                        id: selectedMulti.join("||"),
                        label: "Confirm",
                        value: selectedMulti.join(", "),
                      },
                      false
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full bg-violet-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Confirm ({selectedMulti.length})</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )
      )}

      {errMsg && (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
          {errMsg}
        </p>
      )}
    </div>
  );
}

export function AgentWidgetsList({
  widgets,
  activeUserId,
}: {
  widgets?: AgentWidgetPayload[];
  activeUserId: string;
}) {
  if (!Array.isArray(widgets) || widgets.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-1">
      {widgets.map((w, idx) => {
        if (w.type === "PLANNER_INTAKE") {
          return (
            <PlannerIntakeChatWidget
              key={`intake-${idx}`}
              widget={w}
              activeUserId={activeUserId}
            />
          );
        }
        if (w.type === "INLINE_QUIZ") {
          return (
            <InlinePyqQuizWidget
              key={`quiz-${idx}`}
              widget={w}
              activeUserId={activeUserId}
            />
          );
        }
        if (w.type === "UPDATED_STUDY_PLAN") {
          return (
            <UpdatedStudyPlanWidget
              key={`plan-${idx}`}
              widget={w}
              activeUserId={activeUserId}
            />
          );
        }
        if (w.type === "TELEMETRY_DIAGNOSTIC") {
          return (
            <div
              key={`diag-${idx}`}
              className="rounded-xl bg-zinc-50 dark:bg-[#111420] border border-sky-500/25 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs"
            >
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-sky-500 shrink-0" />
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {w.attemptsCount > 0
                    ? `Telemetry: ${w.accuracyPct}% Accuracy (${w.totalAnswered} Qs • ${w.overtimeMistakes} overtime traps)`
                    : `Telemetry: 0 attempts yet — using high-weightage ${w.examName} chapters`}
                </span>
              </div>
              <Link
                href="/analytics"
                className="text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:underline"
              >
                Analytics →
              </Link>
            </div>
          );
        }
        if (w.type === "VAULT_SAVED") {
          return (
            <div
              key={`vault-${idx}`}
              className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <Bookmark className="w-3.5 h-3.5" />
                Saved {w.chapter} PYQ to Vault ({w.tag.replace(/_/g, " ")})
              </span>
              <Link
                href="/vault"
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
              >
                Open Vault →
              </Link>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
