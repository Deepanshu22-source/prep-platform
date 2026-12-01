import { prisma } from "@/lib/prisma";

export interface TopicDeterministicStat {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracyPct: number;
  avgTimeSec: number;
  classification: "STRONG" | "MODERATE" | "WEAK" | "LOW_SAMPLE";
}

export interface StudentTelemetrySummary {
  examName: string;
  attemptsCount: number;
  totalAnswered: number;
  totalCorrect: number;
  totalWrong: number;
  overallAccuracyPct: number;
  avgTimeSec: number;
  rushedMistakes: number;
  overtimeMistakes: number;
  swapMistakes: number;
  strongTopics: TopicDeterministicStat[];
  weakTopics: TopicDeterministicStat[];
  lowSampleTopics: TopicDeterministicStat[];
  priorityFocusChapter: string | null;
}

export const MIN_SAMPLE_FOR_CLASSIFICATION = 3;

export async function getStudentTelemetrySummary(params: {
  userId: string;
  examPhaseId?: string;
  examName?: string;
  takeAttempts?: number;
}): Promise<StudentTelemetrySummary> {
  const {
    userId,
    examPhaseId,
    examName = "Official Exam",
    takeAttempts = 40,
  } = params;

  const attempts = await prisma.attempt.findMany({
    where: {
      userId,
      ...(examPhaseId
        ? {
            telemetry: {
              some: { question: { examPhaseId } },
            },
          }
        : {}),
    },
    select: {
      id: true,
      telemetry: {
        select: {
          timeSpent: true,
          answerSwaps: true,
          isCorrect: true,
          studentAnswer: true,
          question: {
            select: {
              id: true,
              idealTime: true,
              chapterId: true,
              chapter: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: takeAttempts,
  });

  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalTimeAnswered = 0;
  let rushedMistakes = 0;
  let overtimeMistakes = 0;
  let swapMistakes = 0;

  const chapterMap = new Map<
    string,
    {
      chapterId: string;
      chapterName: string;
      subjectName: string;
      attempted: number;
      correct: number;
      wrong: number;
      unattempted: number;
      timeSum: number;
    }
  >();

  for (const att of attempts) {
    for (const t of att.telemetry) {
      const chId = t.question?.chapterId || "unknown";
      const chName = t.question?.chapter?.name || "General Topic";
      const subjName = t.question?.subject?.name || "General";
      const ideal = t.question?.idealTime || 60;
      const isUnattempted =
        t.studentAnswer === null ||
        t.studentAnswer === undefined ||
        String(t.studentAnswer).trim() === "";

      if (!chapterMap.has(chId)) {
        chapterMap.set(chId, {
          chapterId: chId,
          chapterName: chName,
          subjectName: subjName,
          attempted: 0,
          correct: 0,
          wrong: 0,
          unattempted: 0,
          timeSum: 0,
        });
      }
      const entry = chapterMap.get(chId)!;

      if (isUnattempted) {
        entry.unattempted += 1;
        continue;
      }

      totalAnswered += 1;
      totalTimeAnswered += t.timeSpent || 0;
      entry.attempted += 1;
      entry.timeSum += t.timeSpent || 0;

      if (t.isCorrect) {
        totalCorrect += 1;
        entry.correct += 1;
      } else {
        totalWrong += 1;
        entry.wrong += 1;
        if ((t.timeSpent || 0) <= 10) rushedMistakes += 1;
        if ((t.timeSpent || 0) > ideal) overtimeMistakes += 1;
        if ((t.answerSwaps || 0) >= 1) swapMistakes += 1;
      }
    }
  }

  const overallAccuracyPct =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
  const avgTimeSec =
    totalAnswered > 0 ? Math.round(totalTimeAnswered / totalAnswered) : 0;

  const allTopicStats: TopicDeterministicStat[] = Array.from(
    chapterMap.values()
  )
    .filter((c) => c.attempted > 0)
    .map((c) => {
      const accuracyPct = Math.round((c.correct / c.attempted) * 100);
      const avgSec = Math.round(c.timeSum / c.attempted);
      let classification: TopicDeterministicStat["classification"] = "MODERATE";
      if (c.attempted < MIN_SAMPLE_FOR_CLASSIFICATION) {
        classification = "LOW_SAMPLE";
      } else if (accuracyPct < 60) {
        classification = "WEAK";
      } else if (accuracyPct >= 75) {
        classification = "STRONG";
      }
      return {
        chapterId: c.chapterId,
        chapterName: c.chapterName,
        subjectName: c.subjectName,
        attempted: c.attempted,
        correct: c.correct,
        wrong: c.wrong,
        unattempted: c.unattempted,
        accuracyPct,
        avgTimeSec: avgSec,
        classification,
      };
    });

  const weakTopics = allTopicStats
    .filter((t) => t.classification === "WEAK")
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.wrong - a.wrong)
    .slice(0, 4);

  const strongTopics = allTopicStats
    .filter((t) => t.classification === "STRONG")
    .sort((a, b) => b.accuracyPct - a.accuracyPct || b.attempted - a.attempted)
    .slice(0, 4);

  const lowSampleTopics = allTopicStats
    .filter((t) => t.classification === "LOW_SAMPLE")
    .slice(0, 4);

  const priorityFocusChapter =
    weakTopics[0]?.chapterName || lowSampleTopics[0]?.chapterName || null;

  return {
    examName,
    attemptsCount: attempts.length,
    totalAnswered,
    totalCorrect,
    totalWrong,
    overallAccuracyPct,
    avgTimeSec,
    rushedMistakes,
    overtimeMistakes,
    swapMistakes,
    strongTopics,
    weakTopics,
    lowSampleTopics,
    priorityFocusChapter,
  };
}
