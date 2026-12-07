import { prisma } from "@/lib/prisma";
import { buildLanguageRule, normalizeTutorLanguage } from "./indicLanguages";
import { callModelText } from "./modelGateway";
import { checkAiQuota, recordAiUsage, type AiActor } from "./usageGuard";

export type PrepStage = "BEGINNER" | "BUILDING" | "INTERMEDIATE" | "REVISION";
export type ExamTimeline =
  | "UNDER_30_DAYS"
  | "1_TO_3_MONTHS"
  | "3_TO_6_MONTHS"
  | "OVER_6_MONTHS";
export type ScoreBlocker =
  | "CONCEPTS"
  | "SPEED"
  | "ACCURACY_TRAPS"
  | "RETENTION";
export type MockPreference = "AUTO" | "YES" | "TWO_PER_WEEK" | "NO";

export interface StudyPlannerIntake {
  prepStage: PrepStage;
  examTimeline: ExamTimeline;
  weakSubjects: string[];
  strongSubjects: string[];
  primaryBlocker: ScoreBlocker;
  dailyMinutes: number;
  mockPreference: MockPreference;
  language: string;
}

interface ScoredChapterItem {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  pyqCount: number;
  attempted: number;
  accuracy: number;
  priorityScore: number;
  isWeakSubject: boolean;
  reasonTag: string;
}

export function normalizePlannerIntake(raw: Record<string, any> = {}): StudyPlannerIntake {
  const validStages: PrepStage[] = [
    "BEGINNER",
    "BUILDING",
    "INTERMEDIATE",
    "REVISION",
  ];
  const validTimelines: ExamTimeline[] = [
    "UNDER_30_DAYS",
    "1_TO_3_MONTHS",
    "3_TO_6_MONTHS",
    "OVER_6_MONTHS",
  ];
  const validBlockers: ScoreBlocker[] = [
    "CONCEPTS",
    "SPEED",
    "ACCURACY_TRAPS",
    "RETENTION",
  ];
  const validMocks: MockPreference[] = ["AUTO", "YES", "TWO_PER_WEEK", "NO"];

  const prepStage: PrepStage = validStages.includes(raw.prepStage)
    ? raw.prepStage
    : "INTERMEDIATE";
  const examTimeline: ExamTimeline = validTimelines.includes(raw.examTimeline)
    ? raw.examTimeline
    : "1_TO_3_MONTHS";
  const primaryBlocker: ScoreBlocker = validBlockers.includes(raw.primaryBlocker)
    ? raw.primaryBlocker
    : "CONCEPTS";
  const mockPreference: MockPreference = validMocks.includes(raw.mockPreference)
    ? raw.mockPreference
    : "AUTO";

  const dailyMinutes = Math.min(
    Math.max(Number(raw.dailyMinutes) || 120, 60),
    360
  );
  const language = normalizeTutorLanguage(raw.language);

  const weakSubjects = Array.isArray(raw.weakSubjects)
    ? raw.weakSubjects.map((s: any) => String(s).trim()).filter(Boolean)
    : raw.focusTopic
    ? [String(raw.focusTopic).trim()]
    : [];

  const strongSubjects = Array.isArray(raw.strongSubjects)
    ? raw.strongSubjects.map((s: any) => String(s).trim()).filter(Boolean)
    : [];

  return {
    prepStage,
    examTimeline,
    weakSubjects,
    strongSubjects,
    primaryBlocker,
    dailyMinutes,
    mockPreference,
    language,
  };
}

export async function generatePersonalizedStudyPlan(params: {
  actor: AiActor;
  dbUserId: string;
  examPhaseId: string;
  examName: string;
  intake: StudyPlannerIntake;
}) {
  const { actor, dbUserId, examPhaseId, examName, intake } = params;

  // 1. Load populated syllabus chapters
  const rawChapters = await prisma.chapter.findMany({
    where: {
      subject: { examPhaseId },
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
    throw new Error(`No populated PYQ chapters available yet for ${examName}.`);
  }

  const maxPyqs = Math.max(...populated.map((c) => c._count.questions), 1);

  // 2. Load student's past telemetry + saved/mistake counts in this exam phase (0 LLM cost)
  const [attempts, bookmarkCount, mistakeCount] = await Promise.all([
    prisma.attempt.findMany({
      where: {
        userId: actor.userId,
        telemetry: { some: { question: { examPhaseId } } },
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
    }),
    prisma.bookmark.count({
      where: {
        userId: actor.userId,
        question: { examPhaseId },
      },
    }),
    prisma.telemetry.count({
      where: {
        attempt: { userId: actor.userId },
        question: { examPhaseId },
        isCorrect: false,
        studentAnswer: { not: null },
      },
    }),
  ]);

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
  const weakSubjLower = intake.weakSubjects.map((s) => s.toLowerCase());
  const strongSubjLower = intake.strongSubjects.map((s) => s.toLowerCase());

  // 3. Score chapters using BOTH Telemetry + Student's Intake Answers
  const scoredChapters: ScoredChapterItem[] = populated.map((c) => {
    const st = statsByChapter.get(c.id);
    const examWeight = c._count.questions / maxPyqs;
    const subjL = c.subject.name.toLowerCase();
    const chL = c.name.toLowerCase();

    const isWeakSubject = weakSubjLower.some(
      (w) => subjL.includes(w) || w.includes(subjL) || chL.includes(w)
    );
    const isStrongSubject =
      !isWeakSubject &&
      strongSubjLower.some((s) => subjL.includes(s) || s.includes(subjL));

    let accuracy = 0.45;
    let recencyNeed = 0.9;
    let reasonTag = isWeakSubject
      ? `Priority weak subject • ${c._count.questions} official PYQs`
      : `High-weightage chapter • ${c._count.questions} official PYQs`;

    if (st && st.attempted >= 3) {
      accuracy = st.correct / st.attempted;
      const daysSince = Math.max(
        0,
        (nowMs - st.lastSeenMs) / (1000 * 60 * 60 * 24)
      );
      recencyNeed = Math.min(1.0, daysSince / 14);
      const accPct = Math.round(accuracy * 100);
      if (accPct < 60) {
        reasonTag = `Telemetry leak: ${accPct}% acc (${st.correct}/${st.attempted} Qs) • Fix first`;
      } else if (daysSince >= 7) {
        reasonTag = `Spaced revision due (${Math.round(daysSince)}d ago • ${accPct}% acc)`;
      } else {
        reasonTag = `Consolidate mastery (${accPct}% acc • ${c._count.questions} PYQs)`;
      }
    } else if (st && st.attempted > 0) {
      accuracy = 0.55;
      recencyNeed = 0.75;
      reasonTag = `Complete 15-Q baseline (${st.attempted} Qs solved so far)`;
    }

    let rawPriority =
      0.5 * (1 - accuracy) + 0.3 * examWeight + 0.2 * recencyNeed;

    // Apply student's self-reported subject comfort weights
    if (isWeakSubject) rawPriority += 0.32;
    if (isStrongSubject) rawPriority -= 0.18;

    return {
      chapterId: c.id,
      chapterName: c.name,
      subjectName: c.subject.name,
      pyqCount: c._count.questions,
      attempted: st?.attempted || 0,
      accuracy,
      priorityScore: Math.round(rawPriority * 1000) / 1000,
      isWeakSubject,
      reasonTag,
    };
  });

  scoredChapters.sort((a, b) => b.priorityScore - a.priorityScore);

  // Build weighted rotation: ~60% weak-subject chapters + ~40% balanced interleaving across other subjects
  const weakPool = scoredChapters.filter((c) => c.isWeakSubject);
  const otherPool = scoredChapters.filter((c) => !c.isWeakSubject);

  const orderedQueue: ScoredChapterItem[] = [];
  if (weakPool.length > 0 && otherPool.length > 0) {
    let wi = 0;
    let oi = 0;
    while (orderedQueue.length < 28 && (wi < weakPool.length || oi < otherPool.length)) {
      if (wi < weakPool.length) orderedQueue.push(weakPool[wi++]);
      if (wi < weakPool.length && intake.examTimeline === "UNDER_30_DAYS") {
        orderedQueue.push(weakPool[wi++]);
      }
      if (oi < otherPool.length) orderedQueue.push(otherPool[oi++]);
    }
  } else {
    // Interleave by subject so consecutive blocks vary subjects
    const bySubj = new Map<string, ScoredChapterItem[]>();
    for (const sc of scoredChapters) {
      const list = bySubj.get(sc.subjectName) || [];
      list.push(sc);
      bySubj.set(sc.subjectName, list);
    }
    let more = true;
    while (more && orderedQueue.length < 28) {
      more = false;
      for (const [, q] of bySubj) {
        if (q.length > 0) {
          orderedQueue.push(q.shift()!);
          more = true;
        }
      }
    }
  }

  if (orderedQueue.length === 0) {
    orderedQueue.push(...scoredChapters.slice(0, 14));
  }

  let cursor = 0;
  const pullChapter = () => {
    const ch = orderedQueue[cursor % orderedQueue.length];
    cursor += 1;
    return ch;
  };

  // 4. Determine Mock Frequency from PrepStage + ExamTimeline + MockPreference
  const skipMocks =
    intake.mockPreference === "NO" ||
    (intake.mockPreference === "AUTO" && intake.prepStage === "BEGINNER");

  const twoMocksPerWeek =
    !skipMocks &&
    (intake.mockPreference === "TWO_PER_WEEK" ||
      (intake.mockPreference === "AUTO" &&
        (intake.prepStage === "REVISION" ||
          intake.examTimeline === "UNDER_30_DAYS")));

  // 5. Determine Learn vs Practice Ratio & Blocker-Specific Task Shaping
  const learnRatio =
    intake.prepStage === "BEGINNER"
      ? 0.48
      : intake.prepStage === "BUILDING"
      ? 0.38
      : intake.prepStage === "REVISION"
      ? 0.2
      : intake.primaryBlocker === "CONCEPTS"
      ? 0.4
      : 0.28;

  const qDensityPerMin =
    intake.primaryBlocker === "SPEED" || intake.prepStage === "REVISION"
      ? 0.65
      : intake.prepStage === "BEGINNER"
      ? 0.35
      : 0.48;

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

  for (let day = 0; day < 7; day++) {
    const isMockDay =
      (!skipMocks && day === 6) || (twoMocksPerWeek && day === 3);

    if (isMockDay) {
      const mockMins = Math.min(60, Math.round(intake.dailyMinutes * 0.6));
      const revMins = Math.max(20, intake.dailyMinutes - mockMins);
      const topRev = orderedQueue[0];

      plannedTasks.push({
        dayOffset: day,
        subjectName: "Full Exam Simulation",
        chapterId: null,
        chapterName: `${examName} Official Shift`,
        taskType: "MOCK",
        title:
          day === 3
            ? `Mid-Week Official ${examName} Shift Mock`
            : `Weekend Full ${examName} Shift Simulation`,
        reason:
          intake.examTimeline === "UNDER_30_DAYS"
            ? "Crash-mode exam temperament & section pacing check"
            : "Weekly cutoff & negative-marking benchmark",
        priorityScore: 0.96,
        allocatedMinutes: mockMins,
        questionCount: 50,
        actionUrl: `/library?exam=${encodeURIComponent(examName)}&tab=full`,
      });

      plannedTasks.push({
        dayOffset: day,
        subjectName: topRev.subjectName,
        chapterId: topRev.chapterId,
        chapterName: topRev.chapterName,
        taskType: "REVISION",
        title: "Post-Mock Mistake Audit & AI Tutor Cleanup",
        reason: "Re-attempt wrong & overtime questions while fresh",
        priorityScore: 0.92,
        allocatedMinutes: revMins,
        questionCount: 15,
        actionUrl: "/revision?tab=mistakes",
      });
      continue;
    }

    // Beginner Day-7 Consolidation (when skipping full mocks in Week 1)
    if (skipMocks && day === 6) {
      const ch = orderedQueue[0];
      const chAlt = orderedQueue[1 % orderedQueue.length];
      const rev1 = Math.round(intake.dailyMinutes * 0.5);
      const rev2 = intake.dailyMinutes - rev1;

      if (bookmarkCount > 0) {
        plannedTasks.push({
          dayOffset: day,
          subjectName: ch.subjectName,
          chapterId: ch.chapterId,
          chapterName: ch.chapterName,
          taskType: "REVISION",
          title: "Week-1 Formula & Revision Vault Flashcards",
          reason: "Beginner-friendly consolidation before full mocks",
          priorityScore: 0.9,
          allocatedMinutes: rev1,
          questionCount: 15,
          actionUrl: "/revision?tab=saved",
        });
      } else {
        plannedTasks.push({
          dayOffset: day,
          subjectName: chAlt.subjectName,
          chapterId: chAlt.chapterId,
          chapterName: chAlt.chapterName,
          taskType: "PRACTICE",
          title: `Week-1 Consolidation Sprint (15 PYQs): ${chAlt.chapterName}`,
          reason: "Build Week-1 PYQ confidence & bookmark key formulas",
          priorityScore: chAlt.priorityScore,
          allocatedMinutes: rev1,
          questionCount: 15,
          actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
            chAlt.chapterId
          )}&exam=${encodeURIComponent(examName)}&count=15`,
        });
      }

      plannedTasks.push({
        dayOffset: day,
        subjectName: ch.subjectName,
        chapterId: ch.chapterId,
        chapterName: ch.chapterName,
        taskType: "PRACTICE",
        title: `Untimed Confidence Check (15 PYQs): ${ch.chapterName}`,
        reason: ch.reasonTag,
        priorityScore: ch.priorityScore,
        allocatedMinutes: rev2,
        questionCount: 15,
        actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
          ch.chapterId
        )}&exam=${encodeURIComponent(examName)}&count=15`,
      });
      continue;
    }

    // Compact 2-block schedule for 60–75 min/day budgets
    if (intake.dailyMinutes <= 75) {
      const ch = pullChapter();
      const learnMins = Math.max(20, Math.round(intake.dailyMinutes * learnRatio));
      const pracMins = intake.dailyMinutes - learnMins;
      const qCount = Math.max(12, Math.round(pracMins * qDensityPerMin));

      plannedTasks.push({
        dayOffset: day,
        subjectName: ch.subjectName,
        chapterId: ch.chapterId,
        chapterName: ch.chapterName,
        taskType: "LEARN",
        title:
          intake.prepStage === "BEGINNER"
            ? `Learn Basics & Formulas with AI Tutor: ${ch.chapterName}`
            : `30-Sec Topper Shortcuts in AI Tutor: ${ch.chapterName}`,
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
        title:
          intake.primaryBlocker === "SPEED"
            ? `Rapid Speed Sprint (${qCount} PYQs): ${ch.chapterName}`
            : `Solve ${qCount} Official PYQs: ${ch.chapterName}`,
        reason: ch.reasonTag,
        priorityScore: ch.priorityScore,
        allocatedMinutes: pracMins,
        questionCount: qCount,
        actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
          ch.chapterId
        )}&exam=${encodeURIComponent(examName)}&count=${qCount}`,
      });
    } else {
      // 3-block personalized day (90m – 360m/day)
      const ch1 = pullChapter();
      const ch2 = pullChapter();

      const learnMins = Math.max(25, Math.round(intake.dailyMinutes * learnRatio));
      const prac1Mins = Math.round((intake.dailyMinutes - learnMins) * 0.55);
      const block3Mins = intake.dailyMinutes - learnMins - prac1Mins;

      const qCount1 = Math.max(15, Math.round(prac1Mins * qDensityPerMin));
      const qCount2 = Math.max(12, Math.round(block3Mins * qDensityPerMin));

      plannedTasks.push({
        dayOffset: day,
        subjectName: ch1.subjectName,
        chapterId: ch1.chapterId,
        chapterName: ch1.chapterName,
        taskType: "LEARN",
        title:
          intake.prepStage === "BEGINNER"
            ? `Zero-to-Basics Concept Lesson: ${ch1.chapterName}`
            : `Formula & 30s Shortcut Sheet: ${ch1.chapterName}`,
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
        title:
          intake.primaryBlocker === "SPEED"
            ? `Timed Speed Drill (${qCount1} PYQs <40s/Q): ${ch1.chapterName}`
            : `Practice ${qCount1} Official PYQs: ${ch1.chapterName}`,
        reason: ch1.reasonTag,
        priorityScore: ch1.priorityScore,
        allocatedMinutes: prac1Mins,
        questionCount: qCount1,
        actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
          ch1.chapterId
        )}&exam=${encodeURIComponent(examName)}&count=${qCount1}`,
      });

      // Block 3 adapts directly to `primaryBlocker` on alternating days (with empty-state protection)!
      if (day % 2 === 1 && intake.primaryBlocker === "ACCURACY_TRAPS" && mistakeCount > 0) {
        plannedTasks.push({
          dayOffset: day,
          subjectName: ch2.subjectName,
          chapterId: ch2.chapterId,
          chapterName: ch2.chapterName,
          taskType: "REVISION",
          title: `Negative-Mark Trap & Mistake Log Cleanup`,
          reason: `Eliminate silly traps & 50/50 guessing errors`,
          priorityScore: ch2.priorityScore,
          allocatedMinutes: block3Mins,
          questionCount: 15,
          actionUrl: "/revision?tab=mistakes",
        });
      } else if (day % 2 === 1 && intake.primaryBlocker === "RETENTION" && bookmarkCount > 0) {
        plannedTasks.push({
          dayOffset: day,
          subjectName: ch2.subjectName,
          chapterId: ch2.chapterId,
          chapterName: ch2.chapterName,
          taskType: "REVISION",
          title: `Spaced Revision & Vault Flashcard Drill`,
          reason: `Lock formulas & traps into long-term memory`,
          priorityScore: ch2.priorityScore,
          allocatedMinutes: block3Mins,
          questionCount: 15,
          actionUrl: "/revision?tab=saved",
        });
      } else {
        plannedTasks.push({
          dayOffset: day,
          subjectName: ch2.subjectName,
          chapterId: ch2.chapterId,
          chapterName: ch2.chapterName,
          taskType: "PRACTICE",
          title: `${
            intake.primaryBlocker === "SPEED" ? "Rapid Sprint" : "PYQ Drill"
          } (${qCount2} Qs): ${ch2.chapterName}`,
          reason: ch2.reasonTag,
          priorityScore: ch2.priorityScore,
          allocatedMinutes: block3Mins,
          questionCount: qCount2,
          actionUrl: `/exam?type=chapter&chapterId=${encodeURIComponent(
            ch2.chapterId
          )}&exam=${encodeURIComponent(examName)}&count=${qCount2}`,
        });
      }
    }
  }

  // 6. Generate Personalized Coach Summary (1 single Lite call ≈ ₹0.01!)
  const topFocusNames = orderedQueue
    .slice(0, 3)
    .map((c) => `${c.chapterName} (${c.subjectName})`)
    .join(", ");

  const stageLabel =
    intake.prepStage === "BEGINNER"
      ? "Beginner Foundation"
      : intake.prepStage === "BUILDING"
      ? "Syllabus Building (20-50%)"
      : intake.prepStage === "REVISION"
      ? "Final Revision & Mock Mode"
      : "Mid-Prep Speed & Accuracy";

  const blockerLabel =
    intake.primaryBlocker === "SPEED"
      ? "improving solving speed (<40s/Q)"
      : intake.primaryBlocker === "ACCURACY_TRAPS"
      ? "eliminating negative-mark traps"
      : intake.primaryBlocker === "RETENTION"
      ? "spaced formula retention"
      : "building rock-solid concepts & formulas";

  let aiSummary = `Tailored ${stageLabel} plan (${intake.dailyMinutes} mins/day) focused on ${blockerLabel}, prioritizing ${topFocusNames}${
    skipMocks
      ? " with Week-1 concept consolidation instead of early full mocks."
      : twoMocksPerWeek
      ? " with 2 full shift simulations (Day 4 & Day 7)."
      : " with a Day-7 full shift benchmark."
  }`;

  const quota = await checkAiQuota(actor);
  if (quota.allowed) {
    try {
      const langRule = buildLanguageRule(intake.language);

      const gen = await callModelText({
        tier: "fast",
        temperature: 0.25,
        maxOutputTokens: 260,
        prompt: `You are PrepPlatform Personal Mentor for ${examName}. ${langRule}
Write a 2-3 sentence personalized mentor note explaining why this 7-day plan fits this student's exact diagnostic profile:
- Prep Stage: ${stageLabel}
- Exam Window: ${intake.examTimeline.replace(/_/g, " ")}
- Priority Weak Subjects: ${intake.weakSubjects.join(", ") || "Balanced across all subjects"}
- Main Score Blocker: ${blockerLabel}
- Daily Time Budget: ${intake.dailyMinutes} mins/day (${
          skipMocks ? "No full mocks in Week 1" : twoMocksPerWeek ? "2 full mocks/week" : "1 weekend full mock"
        })
- Top Scheduled Chapters: ${topFocusNames}
Keep it warm, specific, and plain text (no markdown headings).`,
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
      console.warn("[StudyPlannerEngine] Fallback to deterministic coach summary:", err);
    }
  }

  // Encode compact profile tags inside aiSummary metadata cleanly (0 schema changes!)
  const intakeMetaComment = `\n<!--INTAKE:${JSON.stringify(intake)}-->`;
  const storedSummary = `${aiSummary}${intakeMetaComment}`;

  const createdPlan = await prisma.$transaction(async (tx) => {
    await tx.studyPlan.updateMany({
      where: {
        userId: dbUserId,
        targetExam: examName,
        status: "ACTIVE",
      },
      data: { status: "ARCHIVED" },
    });

    return tx.studyPlan.create({
      data: {
        userId: dbUserId,
        targetExam: examName,
        dailyMinutes: intake.dailyMinutes,
        language: intake.language,
        status: "ACTIVE",
        aiSummary: storedSummary,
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

  return createdPlan;
}

export type MentorPlanActionType =
  | "NONE"
  | "REBALANCE_BACKLOG"
  | "CRUNCH_TODAY"
  | "INJECT_REMEDIAL"
  | "CONVERT_HARD_TO_LEARN";

export function computePlanTodayOffset(createdAt?: Date | string | null): number {
  if (!createdAt) return 0;
  const created = new Date(createdAt);
  const now = new Date();
  const cMid = new Date(
    created.getFullYear(),
    created.getMonth(),
    created.getDate()
  ).getTime();
  const nMid = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const diffDays = Math.floor((nMid - cMid) / (1000 * 60 * 60 * 24));
  return Math.min(Math.max(diffDays, 0), 6);
}

/**
 * Atomic PostgreSQL Schedule Mutator for Real Personal Mentor Coaching.
 * Mutates existing `StudyPlanTask` rows without adding any extra database tables (`0 bytes` schema bloat).
 */
export async function mutateActiveStudyPlan(params: {
  userId: string;
  planId?: string;
  targetExam?: string;
  action: Exclude<MentorPlanActionType, "NONE">;
  todayOffsetOverride?: number;
  remedialChapterName?: string | null;
  remedialSubjectName?: string | null;
  remedialChapterId?: string | null;
}): Promise<{
  updatedPlan: any;
  actionApplied: Exclude<MentorPlanActionType, "NONE">;
  actionSummary: string;
  mutatedCount: number;
}> {
  const { userId, planId, targetExam, action } = params;

  const plan = await prisma.studyPlan.findFirst({
    where: planId
      ? { id: planId, userId }
      : {
          userId,
          ...(targetExam ? { targetExam } : {}),
          status: "ACTIVE",
        },
    orderBy: { createdAt: "desc" },
    include: {
      tasks: {
        orderBy: [{ dayOffset: "asc" }, { priorityScore: "desc" }],
      },
    },
  });

  if (!plan) {
    throw new Error("No active 7-day study plan found to adjust.");
  }

  const todayOffset =
    typeof params.todayOffsetOverride === "number" &&
    params.todayOffsetOverride >= 0 &&
    params.todayOffsetOverride <= 6
      ? Math.floor(params.todayOffsetOverride)
      : computePlanTodayOffset(plan.createdAt);

  let mutatedCount = 0;
  let actionSummary = "";

  await prisma.$transaction(async (tx) => {
    if (action === "REBALANCE_BACKLOG") {
      const overdue = plan.tasks.filter(
        (t) => !t.completed && t.dayOffset < todayOffset
      );

      // Compute current minute load per upcoming day (todayOffset..6)
      const dayLoads = new Map<number, number>();
      for (let d = todayOffset; d <= 6; d++) {
        const mins = plan.tasks
          .filter((t) => !t.completed && t.dayOffset === d)
          .reduce((acc, t) => acc + t.allocatedMinutes, 0);
        dayLoads.set(d, mins);
      }

      if (overdue.length > 0) {
        const sortedOverdue = [...overdue].sort(
          (a, b) => b.priorityScore - a.priorityScore
        );
        for (const task of sortedOverdue) {
          let bestDay = todayOffset;
          let minLoad = Infinity;
          for (let d = todayOffset; d <= 6; d++) {
            const load = dayLoads.get(d) ?? 0;
            if (load < minLoad) {
              minLoad = load;
              bestDay = d;
            }
          }
          await tx.studyPlanTask.update({
            where: { id: task.id },
            data: {
              dayOffset: bestDay,
              reason: `🔄 Rebalanced by Mentor • Catch-up from Day ${task.dayOffset + 1}`,
            },
          });
          dayLoads.set(bestDay, (dayLoads.get(bestDay) ?? 0) + task.allocatedMinutes);
          mutatedCount += 1;
        }
        actionSummary = `Redistributed ${mutatedCount} missed block${
          mutatedCount > 1 ? "s" : ""
        } evenly across remaining days.`;
      } else {
        // If tested on Day 1 (0 overdue tasks), lighten Today by shifting secondary unfinished blocks across upcoming days
        const todayPending = plan.tasks
          .filter((t) => !t.completed && t.dayOffset === todayOffset)
          .sort((a, b) => b.priorityScore - a.priorityScore);
        const toShift = todayPending.slice(1);
        for (let i = 0; i < toShift.length; i++) {
          const targetDay = Math.min(6, todayOffset + 1 + (i % 2));
          await tx.studyPlanTask.update({
            where: { id: toShift[i].id },
            data: {
              dayOffset: targetDay,
              reason: "🔄 Rebalanced by Mentor • Lighter pace today",
            },
          });
          mutatedCount += 1;
        }
        actionSummary =
          mutatedCount > 0
            ? `Spread ${mutatedCount} block${
                mutatedCount > 1 ? "s" : ""
              } forward to keep today light and achievable.`
            : "Your schedule is already balanced with zero overdue backlog.";
      }
    } else if (action === "CRUNCH_TODAY") {
      const todayPending = plan.tasks
        .filter((t) => !t.completed && t.dayOffset === todayOffset)
        .sort((a, b) => b.priorityScore - a.priorityScore);

      if (todayPending.length > 0) {
        const topTask = todayPending[0];
        const nextDay = Math.min(6, todayOffset + 1);
        await tx.studyPlanTask.update({
          where: { id: topTask.id },
          data: {
            allocatedMinutes: Math.min(topTask.allocatedMinutes, 25),
            questionCount: Math.min(topTask.questionCount || 10, 10),
            priorityScore: 0.99,
            reason: "⚡ 25m Busy-Day Quick Win • Protect your daily streak",
          },
        });
        mutatedCount += 1;

        for (const extra of todayPending.slice(1)) {
          if (nextDay !== todayOffset) {
            await tx.studyPlanTask.update({
              where: { id: extra.id },
              data: {
                dayOffset: nextDay,
                reason: `↪ Shifted from busy Today by Mentor`,
              },
            });
            mutatedCount += 1;
          }
        }
        actionSummary = `Compressed Today to 1 high-ROI 25-min block (${topTask.chapterName}) and moved remaining blocks forward.`;
      } else {
        actionSummary = "All of today's blocks are already completed!";
      }
    } else if (action === "INJECT_REMEDIAL") {
      const chapName =
        (params.remedialChapterName || "").trim() ||
        plan.tasks.find((t) => !t.completed)?.chapterName ||
        "Priority Weak Topic";
      const subjName =
        (params.remedialSubjectName || "").trim() ||
        plan.tasks.find(
          (t) => t.chapterName.toLowerCase() === chapName.toLowerCase()
        )?.subjectName ||
        "Core Subject";

      const existingTodayLearn = plan.tasks.find(
        (t) =>
          !t.completed &&
          t.dayOffset === todayOffset &&
          t.taskType === "LEARN" &&
          t.chapterName.toLowerCase() === chapName.toLowerCase()
      );

      if (existingTodayLearn) {
        await tx.studyPlanTask.update({
          where: { id: existingTodayLearn.id },
          data: {
            priorityScore: 0.99,
            allocatedMinutes: 20,
            reason: "🎯 Prioritized #1 by Mentor from your latest test debrief",
          },
        });
        mutatedCount = 1;
      } else {
        await tx.studyPlanTask.create({
          data: {
            planId: plan.id,
            dayOffset: todayOffset,
            subjectName: subjName,
            chapterId: params.remedialChapterId || null,
            chapterName: chapName,
            taskType: "LEARN",
            title: `Post-Test Fix: ${chapName} (Concept & 30s Shortcuts)`,
            reason: "🎯 Added by Mentor from your latest test mistakes & pacing",
            priorityScore: 0.99,
            allocatedMinutes: 20,
            questionCount: 5,
            actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(chapName)}`,
          },
        });
        mutatedCount = 1;
      }
      actionSummary = `Added a 20-min targeted concept & shortcut session on ${chapName} at the top of Today's plan.`;
    } else if (action === "CONVERT_HARD_TO_LEARN") {
      const candidate =
        plan.tasks
          .filter(
            (t) =>
              !t.completed &&
              t.dayOffset <= todayOffset &&
              (t.taskType === "PRACTICE" || t.taskType === "MOCK")
          )
          .sort((a, b) => b.priorityScore - a.priorityScore)[0] ||
        plan.tasks.find((t) => !t.completed && t.taskType === "PRACTICE");

      if (candidate) {
        await tx.studyPlanTask.update({
          where: { id: candidate.id },
          data: {
            dayOffset: todayOffset,
            taskType: "LEARN",
            allocatedMinutes: 20,
            questionCount: 5,
            priorityScore: 0.98,
            title: `Zero-to-Basics Guided Lesson: ${candidate.chapterName}`,
            reason: "💡 Switched from hard drill to guided AI Tutor lesson by Mentor",
            actionUrl: `/tutor?mode=TEACH&topic=${encodeURIComponent(
              candidate.chapterName
            )}`,
          },
        });
        mutatedCount += 1;
      }

      // Also push any remaining overdue tasks to upcoming days so backlog disappears
      const otherOverdue = plan.tasks.filter(
        (t) =>
          !t.completed &&
          t.dayOffset < todayOffset &&
          (!candidate || t.id !== candidate.id)
      );
      for (let i = 0; i < otherOverdue.length; i++) {
        await tx.studyPlanTask.update({
          where: { id: otherOverdue[i].id },
          data: {
            dayOffset: Math.min(6, todayOffset + 1 + (i % 3)),
            reason: "🔄 Rebalanced forward while fixing tough chapter basics",
          },
        });
        mutatedCount += 1;
      }

      actionSummary = candidate
        ? `Switched ${candidate.chapterName} into a 20-min guided concept session first and cleared overdue pressure.`
        : "Adjusted today's plan to focus on foundational concepts first.";
    }
  });

  const updatedPlan = await prisma.studyPlan.findUnique({
    where: { id: plan.id },
    include: {
      tasks: {
        orderBy: [{ dayOffset: "asc" }, { priorityScore: "desc" }],
      },
    },
  });

  return {
    updatedPlan,
    actionApplied: action,
    actionSummary,
    mutatedCount,
  };
}
