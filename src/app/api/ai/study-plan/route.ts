import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import {
  computePlanTodayOffset,
  generatePersonalizedStudyPlan,
  mutateActiveStudyPlan,
  normalizePlannerIntake,
  type MentorPlanActionType,
} from "@/lib/ai/studyPlannerEngine";
import { ensureActorUserRow, resolveAiActor } from "@/lib/ai/usageGuard";

export interface LatestAttemptPulse {
  id: string;
  examName: string;
  totalScore: number;
  totalTimeSec: number;
  createdAt: string;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  accuracyPct: number;
  slowCount: number;
  panicSwaps: number;
  rushGuesses: number;
  worstChapter: {
    chapterId: string | null;
    chapterName: string;
    subjectName: string;
    wrongCount: number;
    attemptedCount: number;
    accuracyPct: number;
  } | null;
}

export interface MentorPulsePayload {
  latestAttempt: LatestAttemptPulse | null;
  lastThreeAccuracies: number[];
  isPlateau: boolean;
  negativeMarkingAlert: boolean;
  lastActiveAt: string | null;
  daysSinceLastActive: number;
  overdueCount: number;
  overdueChapters: string[];
  todayDayOffset: number;
}

const VALID_MUTATION_ACTIONS = new Set<Exclude<MentorPlanActionType, "NONE">>([
  "REBALANCE_BACKLOG",
  "CRUNCH_TODAY",
  "INJECT_REMEDIAL",
  "CONVERT_HARD_TO_LEARN",
]);

const studyPlanExamMetaCache = new Map<
  string,
  { examSubjects: string[]; latestNoticeTitle: string | null; expiresAt: number }
>();
const STUDY_PLAN_META_TTL_MS = 15 * 60 * 1000;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const targetExam = searchParams.get("targetExam") || "SSC CGL (Tier 1)";
    const guestId = searchParams.get("guestId");

    const [actor, phase] = await Promise.all([
      resolveAiActor(req, guestId),
      resolveExamPhaseRecord(targetExam),
    ]);
    const examName = phase?.name || targetExam;
    const metaKey = phase?.id || examName;
    const cachedMeta = studyPlanExamMetaCache.get(metaKey);
    const hasFreshMeta = Boolean(
      cachedMeta && cachedMeta.expiresAt > Date.now()
    );

    const [subjects, existingUser, latestCircular] = await Promise.all([
      !hasFreshMeta && phase
        ? prisma.subject.findMany({
            where: { examPhaseId: phase.id },
            select: { name: true, _count: { select: { questions: true } } },
          })
        : Promise.resolve([]),
      prisma.user.findUnique({
        where: { id: actor.userId },
        select: { id: true },
      }),
      !hasFreshMeta
        ? prisma.examUpdate.findFirst({
            where: {
              status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
              examName: {
                contains: examName.split("(")[0].trim(),
                mode: "insensitive",
              },
            },
            orderBy: { publishedAt: "desc" },
            select: { title: true, updateType: true },
          })
        : Promise.resolve(null),
    ]);

    let examSubjects: string[];
    let latestNoticeTitle: string | null;
    if (hasFreshMeta && cachedMeta) {
      examSubjects = cachedMeta.examSubjects;
      latestNoticeTitle = cachedMeta.latestNoticeTitle;
    } else {
      examSubjects = subjects
        .filter((s) => s._count.questions > 0)
        .map((s) => s.name);
      latestNoticeTitle = latestCircular?.title || null;
      studyPlanExamMetaCache.set(metaKey, {
        examSubjects,
        latestNoticeTitle,
        expiresAt: Date.now() + STUDY_PLAN_META_TTL_MS,
      });
    }

    const emptyPulse: MentorPulsePayload = {
      latestAttempt: null,
      lastThreeAccuracies: [],
      isPlateau: false,
      negativeMarkingAlert: false,
      lastActiveAt: null,
      daysSinceLastActive: 0,
      overdueCount: 0,
      overdueChapters: [],
      todayDayOffset: 0,
    };

    if (!existingUser) {
      return NextResponse.json({
        success: true,
        plan: null,
        examSubjects,
        resolvedExamName: examName,
        telemetrySnapshot: {
          attemptCount: 0,
          avgAccuracy: null,
          weakChapters: [],
          latestNoticeTitle,
        },
        mentorPulse: emptyPulse,
      });
    }

    const [activePlan, recentAttempts] = await Promise.all([
      prisma.studyPlan.findFirst({
        where: {
          userId: existingUser.id,
          targetExam: examName,
          status: "ACTIVE",
        },
        orderBy: { createdAt: "desc" },
        include: {
          tasks: {
            orderBy: [{ dayOffset: "asc" }, { priorityScore: "desc" }],
          },
        },
      }),
      prisma.attempt.findMany({
        where: {
          userId: existingUser.id,
          ...(phase
            ? {
                OR: [
                  { telemetry: { some: { question: { examPhaseId: phase.id } } } },
                  {
                    examName: {
                      contains: examName.split("(")[0].trim(),
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          examName: true,
          totalScore: true,
          totalTime: true,
          createdAt: true,
          telemetry: {
            select: {
              timeSpent: true,
              answerSwaps: true,
              isCorrect: true,
              studentAnswer: true,
              question: {
                select: {
                  chapterId: true,
                  chapter: {
                    select: {
                      id: true,
                      name: true,
                      subject: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    let totalAnswered = 0;
    let totalCorrect = 0;
    const chapAgg = new Map<
      string,
      {
        chapterId: string | null;
        chapterName: string;
        subjectName: string;
        attempted: number;
        correct: number;
      }
    >();

    const perAttemptAccuracies: number[] = [];

    for (const att of recentAttempts) {
      let attAns = 0;
      let attCorr = 0;
      for (const t of att.telemetry) {
        if (!t.studentAnswer || !String(t.studentAnswer).trim()) continue;
        totalAnswered += 1;
        attAns += 1;
        if (t.isCorrect) {
          totalCorrect += 1;
          attCorr += 1;
        }
        const cName = t.question?.chapter?.name;
        const cId = t.question?.chapter?.id || t.question?.chapterId || null;
        const sName = t.question?.chapter?.subject?.name || "General";
        if (cName) {
          const cur = chapAgg.get(cName) || {
            chapterId: cId,
            chapterName: cName,
            subjectName: sName,
            attempted: 0,
            correct: 0,
          };
          cur.attempted += 1;
          if (t.isCorrect) cur.correct += 1;
          chapAgg.set(cName, cur);
        }
      }
      if (attAns >= 2) {
        perAttemptAccuracies.push(Math.round((attCorr / attAns) * 100));
      }
    }

    const weakChapters = Array.from(chapAgg.values())
      .filter((c) => c.attempted >= 2 && c.correct / c.attempted < 0.65)
      .sort((a, b) => a.correct / a.attempted - b.correct / b.attempted)
      .slice(0, 3)
      .map((c) => ({
        chapterId: c.chapterId,
        chapterName: c.chapterName,
        subjectName: c.subjectName,
        accuracy: Math.round((c.correct / c.attempted) * 100),
      }));

    // Build Rich Latest Attempt Debrief Signal
    let latestAttemptPulse: LatestAttemptPulse | null = null;
    if (recentAttempts.length > 0) {
      const la = recentAttempts[0];
      let ans = 0;
      let corr = 0;
      let wrong = 0;
      let slow = 0;
      let swaps = 0;
      let rush = 0;
      const laChapMap = new Map<
        string,
        {
          chapterId: string | null;
          chapterName: string;
          subjectName: string;
          attempted: number;
          wrong: number;
        }
      >();

      for (const t of la.telemetry) {
        if (!t.studentAnswer || !String(t.studentAnswer).trim()) continue;
        ans += 1;
        if (t.isCorrect) {
          corr += 1;
        } else {
          wrong += 1;
          if ((t.answerSwaps || 0) > 0) swaps += 1;
          if ((t.timeSpent || 0) > 0 && t.timeSpent < 7) rush += 1;
        }
        if ((t.timeSpent || 0) >= 90) slow += 1;

        const cName = t.question?.chapter?.name;
        if (cName) {
          const cur = laChapMap.get(cName) || {
            chapterId: t.question?.chapter?.id || t.question?.chapterId || null,
            chapterName: cName,
            subjectName: t.question?.chapter?.subject?.name || "General",
            attempted: 0,
            wrong: 0,
          };
          cur.attempted += 1;
          if (!t.isCorrect) cur.wrong += 1;
          laChapMap.set(cName, cur);
        }
      }

      if (ans > 0) {
        const worstEntry =
          Array.from(laChapMap.values())
            .filter((x) => x.wrong > 0)
            .sort(
              (a, b) =>
                b.wrong - a.wrong ||
                a.attempted - a.wrong - (b.attempted - b.wrong)
            )[0] || null;

        latestAttemptPulse = {
          id: la.id,
          examName: la.examName || examName,
          totalScore: Number((la.totalScore ?? 0).toFixed(2)),
          totalTimeSec: la.totalTime || 0,
          createdAt: la.createdAt.toISOString(),
          answeredCount: ans,
          correctCount: corr,
          wrongCount: wrong,
          accuracyPct: Math.round((corr / ans) * 100),
          slowCount: slow,
          panicSwaps: swaps,
          rushGuesses: rush,
          worstChapter: worstEntry
            ? {
                chapterId: worstEntry.chapterId,
                chapterName: worstEntry.chapterName,
                subjectName: worstEntry.subjectName,
                wrongCount: worstEntry.wrong,
                attemptedCount: worstEntry.attempted,
                accuracyPct: Math.round(
                  ((worstEntry.attempted - worstEntry.wrong) /
                    worstEntry.attempted) *
                    100
                ),
              }
            : null,
        };
      }
    }

    // Compute Absence / Streak Gap & Overdue Blocks Signal
    const todayDayOffset = computePlanTodayOffset(activePlan?.createdAt);
    const overdueTasks = activePlan
      ? activePlan.tasks.filter(
          (t) => !t.completed && t.dayOffset < todayDayOffset
        )
      : [];
    const overdueChapters = Array.from(
      new Set(overdueTasks.map((t) => t.chapterName))
    ).slice(0, 3);

    const latestCompletedTaskAt = activePlan
      ? activePlan.tasks
          .filter((t) => t.completed && t.completedAt)
          .map((t) => new Date(t.completedAt!).getTime())
          .sort((a, b) => b - a)[0] || 0
      : 0;
    const latestAttemptMs =
      recentAttempts.length > 0 ? recentAttempts[0].createdAt.getTime() : 0;
    const planCreatedMs = activePlan ? activePlan.createdAt.getTime() : 0;

    const mostRecentActivityMs = Math.max(latestCompletedTaskAt, latestAttemptMs);
    const referenceMs = mostRecentActivityMs || planCreatedMs;

    let daysSinceLastActive = 0;
    if (referenceMs > 0) {
      const refDate = new Date(referenceMs);
      const now = new Date();
      const refMid = new Date(
        refDate.getFullYear(),
        refDate.getMonth(),
        refDate.getDate()
      ).getTime();
      const nowMid = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      ).getTime();
      daysSinceLastActive = Math.max(
        0,
        Math.floor((nowMid - refMid) / (1000 * 60 * 60 * 24))
      );
    }

    const lastThreeAccuracies = perAttemptAccuracies.slice(0, 3);
    const isPlateau =
      lastThreeAccuracies.length >= 3 &&
      Math.max(...lastThreeAccuracies) - Math.min(...lastThreeAccuracies) <= 5 &&
      lastThreeAccuracies[0] < 72;
    const negativeMarkingAlert = Boolean(
      latestAttemptPulse &&
        (latestAttemptPulse.panicSwaps >= 2 || latestAttemptPulse.rushGuesses >= 3)
    );

    const mentorPulse: MentorPulsePayload = {
      latestAttempt: latestAttemptPulse,
      lastThreeAccuracies,
      isPlateau,
      negativeMarkingAlert,
      lastActiveAt:
        mostRecentActivityMs > 0
          ? new Date(mostRecentActivityMs).toISOString()
          : null,
      daysSinceLastActive,
      overdueCount: overdueTasks.length,
      overdueChapters,
      todayDayOffset,
    };

    return NextResponse.json({
      success: true,
      plan: activePlan,
      examSubjects,
      resolvedExamName: examName,
      telemetrySnapshot: {
        attemptCount: recentAttempts.length,
        avgAccuracy:
          totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null,
        weakChapters,
        latestNoticeTitle: latestCircular?.title || null,
      },
      mentorPulse,
    });
  } catch (error) {
    console.error("[GET /api/ai/study-plan] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load study plan." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;

    const actor = await resolveAiActor(req, guestId);
    const phase = await resolveExamPhaseRecord(targetExam);
    if (!phase) {
      return NextResponse.json(
        { success: false, error: "Target exam syllabus not found." },
        { status: 404 }
      );
    }

    const dbUserId = await ensureActorUserRow(actor, phase.name);
    const intake = normalizePlannerIntake(body);

    const createdPlan = await generatePersonalizedStudyPlan({
      actor,
      dbUserId,
      examPhaseId: phase.id,
      examName: phase.name,
      intake,
    });

    return NextResponse.json({
      success: true,
      plan: createdPlan,
      intake,
      resolvedExamName: phase.name,
    });
  } catch (error: any) {
    console.error("[POST /api/ai/study-plan] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to generate adaptive study plan.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;
    const actor = await resolveAiActor(req, guestId);

    // Branch A: Atomic Mentor Schedule Mutation (Rebalance, 25m Crunch, Post-Test Remedial, Hard->Learn)
    const rawAction = String(body.action || "").trim().toUpperCase();
    if (
      VALID_MUTATION_ACTIONS.has(
        rawAction as Exclude<MentorPlanActionType, "NONE">
      )
    ) {
      const result = await mutateActiveStudyPlan({
        userId: actor.userId,
        planId: typeof body.planId === "string" ? body.planId : undefined,
        targetExam:
          typeof body.targetExam === "string" ? body.targetExam : undefined,
        action: rawAction as Exclude<MentorPlanActionType, "NONE">,
        todayOffsetOverride:
          typeof body.todayOffset === "number" ? body.todayOffset : undefined,
        remedialChapterName:
          typeof body.remedialChapterName === "string"
            ? body.remedialChapterName
            : null,
        remedialSubjectName:
          typeof body.remedialSubjectName === "string"
            ? body.remedialSubjectName
            : null,
        remedialChapterId:
          typeof body.remedialChapterId === "string"
            ? body.remedialChapterId
            : null,
      });

      return NextResponse.json({
        success: true,
        plan: result.updatedPlan,
        actionApplied: result.actionApplied,
        actionSummary: result.actionSummary,
        mutatedCount: result.mutatedCount,
      });
    }

    // Branch B: Individual Task Checkbox Toggle
    const taskId = String(body.taskId || "").trim();
    const completed = Boolean(body.completed);

    if (!taskId) {
      return NextResponse.json(
        { success: false, error: "Task ID or valid Mentor action is required." },
        { status: 400 }
      );
    }

    const existingTask = await prisma.studyPlanTask.findUnique({
      where: { id: taskId },
      include: { plan: { select: { userId: true } } },
    });

    if (!existingTask || existingTask.plan.userId !== actor.userId) {
      return NextResponse.json(
        { success: false, error: "Study plan task not found." },
        { status: 404 }
      );
    }

    const updated = await prisma.studyPlanTask.update({
      where: { id: taskId },
      data: {
        completed,
        completedAt: completed ? new Date() : null,
      },
    });

    return NextResponse.json({ success: true, task: updated });
  } catch (error: any) {
    console.error("[PATCH /api/ai/study-plan] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update study plan.",
      },
      { status: 500 }
    );
  }
}
