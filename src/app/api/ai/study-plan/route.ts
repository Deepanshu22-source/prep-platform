import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import { callGeminiText } from "@/lib/ai/geminiClient";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

interface ScoredChapterCandidate {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  pyqCount: number;
  attempted: number;
  accuracy: number;
  examWeight: number;
  recencyNeed: number;
  priorityScore: number;
  reasonTag: string;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const targetExam = searchParams.get("targetExam") || "SSC CGL (Tier 1)";
    const guestId = searchParams.get("guestId");

    const actor = await resolveAiActor(req, guestId);
    const phase = await resolveExamPhaseRecord(targetExam);
    const examName = phase?.name || targetExam;

    const existingUser = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true },
    });

    if (!existingUser) {
      return NextResponse.json({
        success: true,
        plan: null,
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
    const dailyMinutes = Math.min(
      Math.max(Number(body.dailyMinutes) || 120, 60),
      360
    );
    const language = ["English", "Hindi", "Hinglish"].includes(body.language)
      ? String(body.language)
      : "English";
    const examDateRaw = body.examDate ? new Date(body.examDate) : null;
    const validExamDate =
      examDateRaw && !Number.isNaN(examDateRaw.getTime()) ? examDateRaw : null;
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

    // 1. Fetch populated chapters for this exam phase
    const rawChapters = await prisma.chapter.findMany({
      where: {
        subject: { examPhaseId: phase.id },
        OR: [{ status: null }, { status: { not: "REMOVED" } }],
      },
      select: {
        id: true,
        name: true,
        subject: { select: { name: true } },
        _count: { select: { questions: true } },
      },
    });

    const populated = rawChapters.filter((c) => c._count.questions > 0);
    if (populated.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `No populated PYQ chapters available yet for ${phase.name}.`,
        },
        { status: 400 }
      );
    }

    const maxPyqs = Math.max(...populated.map((c) => c._count.questions), 1);

    // 2. Fetch student's past telemetry in this exam phase for deterministic Accuracy & RecencyNeed
    const attempts = await prisma.attempt.findMany({
      where: {
        userId: actor.userId,
        telemetry: { some: { question: { examPhaseId: phase.id } } },
      },
      select: {
        createdAt: true,
        telemetry: {
          select: {
            isCorrect: true,
            studentAnswer: true,
            question: { select: { chapterId: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    const statsByChapter = new Map<
      string,
      { attempted: number; correct: number; lastSeenMs: number }
    >();

    for (const att of attempts) {
      const seenMs = att.createdAt.getTime();
      for (const t of att.telemetry) {
        const chId = t.question?.chapterId;
        if (!chId) continue;
        if (
          t.studentAnswer === null ||
          t.studentAnswer === undefined ||
          String(t.studentAnswer).trim() === ""
        ) {
          continue;
        }
        const cur = statsByChapter.get(chId) || {
          attempted: 0,
          correct: 0,
          lastSeenMs: seenMs,
        };
        cur.attempted += 1;
        if (t.isCorrect) cur.correct += 1;
        if (seenMs > cur.lastSeenMs) cur.lastSeenMs = seenMs;
        statsByChapter.set(chId, cur);
      }
    }

    const nowMs = Date.now();

    // 3. Deterministic Priority Formula:
    // Priority = 0.50 * (1 - Accuracy) + 0.30 * ExamWeight + 0.20 * RecencyNeed
    const scoredChapters: ScoredChapterCandidate[] = populated.map((c) => {
      const st = statsByChapter.get(c.id);
      const examWeight = c._count.questions / maxPyqs;

      let accuracy = 0.45; // Unseen baseline
      let recencyNeed = 0.9;
      let reasonTag = `High-yield topic • ${c._count.questions} official PYQs`;

      if (st && st.attempted >= 3) {
        accuracy = st.correct / st.attempted;
        const daysSince = Math.max(
          0,
          (nowMs - st.lastSeenMs) / (1000 * 60 * 60 * 24)
        );
        recencyNeed = Math.min(1.0, daysSince / 14);
        const accPct = Math.round(accuracy * 100);
        if (accPct < 60) {
          reasonTag = `Weak area (${accPct}% acc across ${st.attempted} Qs) • Fix first`;
        } else if (daysSince >= 7) {
          reasonTag = `Due for spaced revision (${Math.round(daysSince)}d ago • ${accPct}% acc)`;
        } else {
          reasonTag = `Reinforce mastery (${accPct}% acc • ${c._count.questions} PYQs)`;
        }
      } else if (st && st.attempted > 0) {
        accuracy = 0.55;
        recencyNeed = 0.75;
        reasonTag = `Low sample (${st.attempted} Qs solved) • Complete 15-Q baseline`;
      }

      const priorityScore =
        Math.round(
          (0.5 * (1 - accuracy) + 0.3 * examWeight + 0.2 * recencyNeed) * 1000
        ) / 1000;

      return {
        chapterId: c.id,
        chapterName: c.name,
        subjectName: c.subject.name,
        pyqCount: c._count.questions,
        attempted: st?.attempted || 0,
        accuracy,
        examWeight,
        recencyNeed,
        priorityScore,
        reasonTag,
      };
    });

    // Interleave subjects among top priority chapters for balanced cognitive load
    scoredChapters.sort((a, b) => b.priorityScore - a.priorityScore);
    const bySubject = new Map<string, ScoredChapterCandidate[]>();
    for (const sc of scoredChapters) {
      const arr = bySubject.get(sc.subjectName) || [];
      arr.push(sc);
      bySubject.set(sc.subjectName, arr);
    }

    const interleaved: ScoredChapterCandidate[] = [];
    let added = true;
    while (added && interleaved.length < 24) {
      added = false;
      for (const [, queue] of bySubject) {
        if (queue.length > 0) {
          interleaved.push(queue.shift()!);
          added = true;
        }
      }
    }

    // 4. Build 7-Day Task Schedule strictly respecting `dailyMinutes` budget every single day
    const plannedTasks: Array<{
      dayOffset: number;
      subjectName: string;
      chapterId: string | null;
      chapterName: string;
      taskType: string;
      title: string;
      reason: string;
      priorityScore: number;
      allocatedMinutes: number;
      questionCount: number;
      actionUrl: string;
    }> = [];

    let cursor = 0;
    const nextChapter = () => {
      const item = interleaved[cursor % interleaved.length];
      cursor += 1;
      return item;
    };

    for (let day = 0; day < 7; day++) {
      // Day 6 (Sunday / Day 7): Mock + Mistake Revision Day
      if (day === 6) {
        const mockMins = Math.min(60, Math.round(dailyMinutes * 0.6));
        const revMins = Math.max(20, dailyMinutes - mockMins);
        const topRev = interleaved[0];

        plannedTasks.push({
          dayOffset: day,
          subjectName: "Full Exam Simulation",
          chapterId: null,
          chapterName: `${phase.name} Official Shift`,
          taskType: "MOCK",
          title: `Attempt 1 Official ${phase.name} Shift Paper`,
          reason: `Weekly exam-temperament & pacing benchmark`,
          priorityScore: 0.95,
          allocatedMinutes: mockMins,
          questionCount: 50,
          actionUrl: `/library?exam=${encodeURIComponent(phase.name)}&tab=full`,
        });

        plannedTasks.push({
          dayOffset: day,
          subjectName: topRev.subjectName,
          chapterId: topRev.chapterId,
          chapterName: topRev.chapterName,
          taskType: "REVISION",
          title: `Mistake Log & AI Tutor Doubt Cleanup`,
          reason: `Eliminate negative-marking traps from this week's sprints`,
          priorityScore: 0.9,
          allocatedMinutes: revMins,
          questionCount: 15,
          actionUrl: `/error-log`,
        });
        continue;
      }

      if (dailyMinutes <= 75) {
        // Compact 2-block day (e.g. 60m = 25m LEARN + 35m PRACTICE)
        const ch = nextChapter();
        const learnMins = Math.round(dailyMinutes * 0.42);
        const pracMins = dailyMinutes - learnMins;

        plannedTasks.push({
          dayOffset: day,
          subjectName: ch.subjectName,
          chapterId: ch.chapterId,
          chapterName: ch.chapterName,
          taskType: "LEARN",
          title: `Learn ${ch.chapterName} Shortcuts with AI Tutor`,
          reason: ch.reasonTag,
          priorityScore: ch.priorityScore,
          allocatedMinutes: learnMins,
          questionCount: 5,
          actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(ch.chapterName)}`,
        });

        plannedTasks.push({
          dayOffset: day,
          subjectName: ch.subjectName,
          chapterId: ch.chapterId,
          chapterName: ch.chapterName,
          taskType: "PRACTICE",
          title: `Solve 15 Verified PYQs: ${ch.chapterName}`,
          reason: `Apply concepts immediately under timed conditions`,
          priorityScore: ch.priorityScore,
          allocatedMinutes: pracMins,
          questionCount: 15,
          actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
            ch.chapterId
          )}&exam=${encodeURIComponent(phase.name)}`,
        });
      } else {
        // 3-block balanced day (e.g. 120m = 35m LEARN + 45m PRACTICE Ch1 + 40m PRACTICE/REVISION Ch2)
        const ch1 = nextChapter();
        const ch2 = nextChapter();
        const learnMins = Math.round(dailyMinutes * 0.3);
        const prac1Mins = Math.round(dailyMinutes * 0.38);
        const prac2Mins = dailyMinutes - learnMins - prac1Mins;
        const qCount1 = Math.max(15, Math.round(prac1Mins * 0.5));
        const qCount2 = Math.max(15, Math.round(prac2Mins * 0.45));

        plannedTasks.push({
          dayOffset: day,
          subjectName: ch1.subjectName,
          chapterId: ch1.chapterId,
          chapterName: ch1.chapterName,
          taskType: "LEARN",
          title: `AI Tutor Concept & Formula Sheet: ${ch1.chapterName}`,
          reason: ch1.reasonTag,
          priorityScore: ch1.priorityScore,
          allocatedMinutes: learnMins,
          questionCount: 5,
          actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(ch1.chapterName)}`,
        });

        plannedTasks.push({
          dayOffset: day,
          subjectName: ch1.subjectName,
          chapterId: ch1.chapterId,
          chapterName: ch1.chapterName,
          taskType: "PRACTICE",
          title: `Practice ${qCount1} Official PYQs: ${ch1.chapterName}`,
          reason: ch1.reasonTag,
          priorityScore: ch1.priorityScore,
          allocatedMinutes: prac1Mins,
          questionCount: qCount1,
          actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
            ch1.chapterId
          )}&exam=${encodeURIComponent(phase.name)}`,
        });

        plannedTasks.push({
          dayOffset: day,
          subjectName: ch2.subjectName,
          chapterId: ch2.chapterId,
          chapterName: ch2.chapterName,
          taskType: day % 2 === 1 ? "REVISION" : "PRACTICE",
          title: `${day % 2 === 1 ? "Speed Drill" : "PYQ Sprint"} (${qCount2} Qs): ${
            ch2.chapterName
          }`,
          reason: ch2.reasonTag,
          priorityScore: ch2.priorityScore,
          allocatedMinutes: prac2Mins,
          questionCount: qCount2,
          actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
            ch2.chapterId
          )}&exam=${encodeURIComponent(phase.name)}`,
        });
      }
    }

    // 5. Generate concise personalized AI Coach Strategy Summary
    const topThreeNames = interleaved
      .slice(0, 3)
      .map((c) => `${c.chapterName} (${c.subjectName})`)
      .join(", ");

    let aiSummary = `Your 7-day ${phase.name} plan allocates exactly ${dailyMinutes} minutes/day across high-priority chapters (${topThreeNames}), pairing AI Tutor concept walkthroughs with timed PYQ sprints and a Day 7 shift simulation.`;

    const quota = await checkAiQuota(actor);
    if (quota.allowed) {
      try {
        const langRule =
          language === "Hindi"
            ? "Write in clear, motivating Hindi (Devanagari)."
            : language === "Hinglish"
            ? "Write in natural, motivating Hinglish (Roman script)."
            : "Write in crisp, motivating Indian exam-coach English.";

        const daysRemainingNote = validExamDate
          ? `Days until exam: ${Math.max(
              1,
              Math.ceil((validExamDate.getTime() - nowMs) / (1000 * 60 * 60 * 24))
            )} days.`
          : "Flexible exam timeline.";

        const gen = await callGeminiText({
          tier: "fast",
          temperature: 0.25,
          maxOutputTokens: 240,
          prompt: `You are PrepPlatform Personal Study Coach for ${phase.name}. ${langRule}
Write a concise 2-3 sentence strategy note explaining this student's new 7-day adaptive study plan:
- Daily Study Budget: ${dailyMinutes} minutes/day (${(dailyMinutes / 60).toFixed(
            1
          )} hrs/day)
- ${daysRemainingNote}
- Past Attempts Analyzed: ${attempts.length}
- Highest Priority Chapters Scheduled First: ${topThreeNames}
Keep it direct, specific, and plain text (no markdown headings).`,
        });

        aiSummary = gen.text.replace(/^#+\s*/gm, "").trim();

        await recordAiUsage({
          userId: actor.userId,
          endpoint: "STUDY_PLAN",
          model: gen.modelUsed,
          inputTokens: gen.inputTokens,
          outputTokens: gen.outputTokens,
          latencyMs: gen.latencyMs,
          status: "SUCCESS",
        });
      } catch (err) {
        console.warn("[StudyPlan AI Summary] Using deterministic summary:", err);
      }
    }

    // 6. Archive older active plans for this exam & persist new plan + tasks atomically
    const createdPlan = await prisma.$transaction(async (tx) => {
      await tx.studyPlan.updateMany({
        where: {
          userId: dbUserId,
          targetExam: phase.name,
          status: "ACTIVE",
        },
        data: { status: "ARCHIVED" },
      });

      return tx.studyPlan.create({
        data: {
          userId: dbUserId,
          targetExam: phase.name,
          dailyMinutes,
          examDate: validExamDate,
          language,
          status: "ACTIVE",
          aiSummary,
          tasks: {
            create: plannedTasks,
          },
        },
        include: {
          tasks: {
            orderBy: [{ dayOffset: "asc" }, { priorityScore: "desc" }],
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      plan: createdPlan,
      resolvedExamName: phase.name,
    });
  } catch (error: any) {
    console.error("[POST /api/ai/study-plan] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate adaptive study plan." },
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
