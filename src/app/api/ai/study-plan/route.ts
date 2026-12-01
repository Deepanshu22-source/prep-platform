import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import {
  generatePersonalizedStudyPlan,
  normalizePlannerIntake,
} from "@/lib/ai/studyPlannerEngine";
import { ensureActorUserRow, resolveAiActor } from "@/lib/ai/usageGuard";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const targetExam = searchParams.get("targetExam") || "SSC CGL (Tier 1)";
    const guestId = searchParams.get("guestId");

    const actor = await resolveAiActor(req, guestId);
    const phase = await resolveExamPhaseRecord(targetExam);
    const examName = phase?.name || targetExam;

    const [subjects, existingUser] = await Promise.all([
      phase
        ? prisma.subject.findMany({
            where: { examPhaseId: phase.id },
            select: { name: true, _count: { select: { questions: true } } },
          })
        : Promise.resolve([]),
      prisma.user.findUnique({
        where: { id: actor.userId },
        select: { id: true },
      }),
    ]);

    const examSubjects = subjects
      .filter((s) => s._count.questions > 0)
      .map((s) => s.name);

    if (!existingUser) {
      return NextResponse.json({
        success: true,
        plan: null,
        examSubjects,
        resolvedExamName: examName,
      });
    }

    const activePlan = await prisma.studyPlan.findFirst({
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
    });

    return NextResponse.json({
      success: true,
      plan: activePlan,
      examSubjects,
      resolvedExamName: examName,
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
    const body = await req.json();
    const taskId = String(body.taskId || "").trim();
    const completed = Boolean(body.completed);
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;

    if (!taskId) {
      return NextResponse.json(
        { success: false, error: "Task ID is required." },
        { status: 400 }
      );
    }

    const actor = await resolveAiActor(req, guestId);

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
  } catch (error) {
    console.error("[PATCH /api/ai/study-plan] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update task status." },
      { status: 500 }
    );
  }
}
