export type PacingQuadrant =
  | "PACESETTER" // Fast & Correct (<= idealTime)
  | "STEADY_SOLVER" // Slow & Correct (> idealTime)
  | "BLIND_GUESS" // Fast & Wrong (<= 10s / <= 20% idealTime panic)
  | "TIME_SINK" // Slow & Wrong (> 1.5x idealTime)
  | "NORMAL_INCORRECT" // Wrong within standard window
  | "UNATTEMPTED"; // Skipped / untouched

export interface PacingQuestionTelemetry {
  questionId: string;
  questionText?: string;
  chapterName?: string;
  subjectName?: string;
  timeSpent: number;
  idealTime: number;
  isCorrect: boolean;
  studentAnswer?: string | null;
  correctAnswer?: string;
  answerSwaps?: number;
  visits?: number;
  isMarkedReview?: boolean;
  quadrant: PacingQuadrant;
  timeDelta: number; // timeSpent - idealTime (positive = overtime, negative = fast)
  speedRatio: number; // timeSpent / idealTime
}

export interface QuadrantSummary {
  count: number;
  percentage: number;
  totalTimeSpent: number;
  questions: PacingQuestionTelemetry[];
}

export interface CognitiveBehaviorStats {
  totalSwappedQuestions: number;
  swappedCorrect: number;
  swappedWrong: number;
  revisitedQuestions: number;
  revisitedCorrect: number;
  revisitedWrong: number;
  reviewMarkedCount: number;
  reviewMarkedCorrect: number;
}

export interface CognitivePacingReport {
  totalQuestions: number;
  totalTimeSpent: number;
  idealTimeSum: number;
  netScoreImpact: {
    marksLostToTimeSinks: number;
    timeWastedOnTrapsSeconds: number;
    negativeMarksFromRushedGuesses: number;
    potentialScoreBoost: number; // Marks student could unlock with optimal skipping
  };
  behaviorStats?: CognitiveBehaviorStats;
  quadrants: {
    pacesetter: QuadrantSummary;
    steadySolver: QuadrantSummary;
    blindGuess: QuadrantSummary;
    timeSink: QuadrantSummary;
    normalIncorrect: QuadrantSummary;
    unattempted: QuadrantSummary;
  };
  coachingTips: string[];
  pacingScore: number; // 0-100 Cognitive Pacing Efficiency Index
}

/**
 * Classify a single question's telemetry into its cognitive pacing quadrant.
 */
export function classifyQuestionPacing(telemetry: {
  timeSpent: number;
  idealTime?: number;
  isCorrect: boolean;
  studentAnswer?: string | null;
}): PacingQuadrant {
  const timeSpent = telemetry.timeSpent || 0;
  const idealTime = telemetry.idealTime && telemetry.idealTime > 0 ? telemetry.idealTime : 60;
  const isAttempted =
    telemetry.isCorrect ||
    (telemetry.studentAnswer !== null && telemetry.studentAnswer !== undefined && telemetry.studentAnswer !== "");

  // 1. Unattempted
  if (!isAttempted) {
    return "UNATTEMPTED";
  }

  // 2. Correct Answers
  if (telemetry.isCorrect) {
    if (timeSpent <= idealTime) {
      return "PACESETTER";
    }
    return "STEADY_SOLVER";
  }

  // 3. Incorrect Answers
  // True panic/rushed floor: <= 20% of idealTime, capped at 10s (floor 3s) so fast GK/English mistakes aren't over-flagged
  const rushedFloor = Math.max(3, Math.min(10, Math.round(idealTime * 0.2)));
  if (timeSpent <= rushedFloor) {
    return "BLIND_GUESS";
  }

  // Time Sink threshold: > 1.5x idealTime
  if (timeSpent > idealTime * 1.5) {
    return "TIME_SINK";
  }

  return "NORMAL_INCORRECT";
}

/**
 * Analyze an array of exam telemetry logs and generate a complete Cognitive Pacing Report.
 */
export function generateCognitivePacingReport(
  telemetryLogs: Array<{
    questionId: string;
    timeSpent: number;
    idealTime?: number;
    isCorrect: boolean;
    studentAnswer?: string | null;
    correctAnswer?: string;
    answerSwaps?: number;
    visits?: number;
    isMarkedReview?: boolean;
    question?: {
      text?: string;
      idealTime?: number;
      chapter?: { name?: string };
      subject?: { name?: string };
    };
  }>,
  options?: {
    negativeMarkWeight?: number;
    positiveMarkWeight?: number;
    maxQuestionsPerQuadrant?: number;
  }
): CognitivePacingReport {
  const negWeight = options?.negativeMarkWeight ?? 0.5;
  const posWeight = options?.positiveMarkWeight ?? 2.0;
  const maxPerQuadrant = options?.maxQuestionsPerQuadrant;

  const totalQuestions = telemetryLogs.length;
  let totalTimeSpent = 0;
  let idealTimeSum = 0;

  let totalSwappedQuestions = 0;
  let swappedCorrect = 0;
  let swappedWrong = 0;
  let revisitedQuestions = 0;
  let revisitedCorrect = 0;
  let revisitedWrong = 0;
  let reviewMarkedCount = 0;
  let reviewMarkedCorrect = 0;

  const classifiedQuestions: PacingQuestionTelemetry[] = telemetryLogs.map((log) => {
    const idealTime = log.question?.idealTime || log.idealTime || 60;
    const timeSpent = log.timeSpent || 0;
    const quadrant = classifyQuestionPacing({
      timeSpent,
      idealTime,
      isCorrect: log.isCorrect,
      studentAnswer: log.studentAnswer,
    });

    totalTimeSpent += timeSpent;
    idealTimeSum += idealTime;

    const swaps = log.answerSwaps || 0;
    const visits = log.visits || 1;
    const markedReview = Boolean(log.isMarkedReview);
    const attempted = quadrant !== "UNATTEMPTED";

    if (attempted && swaps > 0) {
      totalSwappedQuestions++;
      if (log.isCorrect) swappedCorrect++;
      else swappedWrong++;
    }

    if (attempted && visits > 1) {
      revisitedQuestions++;
      if (log.isCorrect) revisitedCorrect++;
      else revisitedWrong++;
    }

    if (markedReview) {
      reviewMarkedCount++;
      if (log.isCorrect) reviewMarkedCorrect++;
    }

    return {
      questionId: log.questionId,
      questionText: log.question?.text,
      chapterName: log.question?.chapter?.name,
      subjectName: log.question?.subject?.name,
      timeSpent,
      idealTime,
      isCorrect: log.isCorrect,
      studentAnswer: log.studentAnswer,
      correctAnswer: log.correctAnswer,
      answerSwaps: swaps,
      visits,
      isMarkedReview: markedReview,
      quadrant,
      timeDelta: timeSpent - idealTime,
      speedRatio: idealTime > 0 ? Number((timeSpent / idealTime).toFixed(2)) : 1.0,
    };
  });

  // Group by quadrant
  const filterByQuadrant = (q: PacingQuadrant): QuadrantSummary => {
    const matched = classifiedQuestions.filter((item) => item.quadrant === q);
    const time = matched.reduce((acc, curr) => acc + curr.timeSpent, 0);
    const pct = totalQuestions > 0 ? Math.round((matched.length / totalQuestions) * 100) : 0;
    return {
      count: matched.length,
      percentage: pct,
      totalTimeSpent: time,
      questions: maxPerQuadrant ? matched.slice(0, maxPerQuadrant) : matched,
    };
  };

  const pacesetter = filterByQuadrant("PACESETTER");
  const steadySolver = filterByQuadrant("STEADY_SOLVER");
  const blindGuess = filterByQuadrant("BLIND_GUESS");
  const timeSink = filterByQuadrant("TIME_SINK");
  const normalIncorrect = filterByQuadrant("NORMAL_INCORRECT");
  const unattempted = filterByQuadrant("UNATTEMPTED");

  // Cognitive Impact Calculations using actual exam marking scheme
  const timeWastedOnTrapsSeconds = timeSink.totalTimeSpent;
  const marksLostToTimeSinks = Number((timeSink.count * negWeight).toFixed(1));
  const negativeMarksFromRushedGuesses = Number((blindGuess.count * negWeight).toFixed(1));

  // Potential Score Boost: negative penalties avoided by skipping traps/guesses + extra solvable Qs from saved trap minutes
  const recoverableMinutes = Math.floor(timeWastedOnTrapsSeconds / Math.max(30, idealTimeSum / Math.max(1, totalQuestions)));
  const bonusFromReclaimedTime = Math.min(unattempted.count, recoverableMinutes) * (posWeight * 0.6);
  const potentialScoreBoost = Number(
    (marksLostToTimeSinks + negativeMarksFromRushedGuesses + bonusFromReclaimedTime).toFixed(1)
  );

  // Cognitive Efficiency Index (0 - 100)
  let pacingScore = 50;
  if (totalQuestions > 0) {
    const positiveScore = ((pacesetter.count * 1.0 + steadySolver.count * 0.7) / totalQuestions) * 70;
    const penaltyScore = ((timeSink.count * 1.5 + blindGuess.count * 1.1) / totalQuestions) * 50;
    pacingScore = Math.max(10, Math.min(99, Math.round(positiveScore - penaltyScore + 30)));
  }

  // Generate Personalized Coaching Tips
  const coachingTips: string[] = [];

  if (timeSink.count > 0) {
    const mins = Math.max(1, Math.round(timeWastedOnTrapsSeconds / 60));
    coachingTips.push(
      `Time Sink Trap: You spent ${mins}m on ${timeSink.count} question${timeSink.count > 1 ? "s" : ""} over 1.5× ideal time that still went wrong (-${marksLostToTimeSinks} marks). Set a hard cut-off to skip earlier.`
    );
  }

  if (blindGuess.count > 0) {
    coachingTips.push(
      `Rushed Guess Penalty: ${blindGuess.count} question${blindGuess.count > 1 ? "s were" : " was"} answered incorrectly within 10s (-${negativeMarksFromRushedGuesses} marks). Skipping uncertain guesses saves direct negative marks.`
    );
  }

  if (totalSwappedQuestions >= 3 && swappedWrong > swappedCorrect) {
    coachingTips.push(
      `Option-Swap Regret: You changed answers on ${totalSwappedQuestions} questions and got ${swappedWrong} wrong. Your first instinct is often sharper—double-check before swapping.`
    );
  }

  if (steadySolver.count > pacesetter.count && steadySolver.count > 0) {
    coachingTips.push(
      `Speed Conversion Opportunity: ${steadySolver.count} correct answers took longer than ideal. Turning even half of these into Pacesetters frees up time buffers.`
    );
  }

  if (pacesetter.percentage >= 40) {
    coachingTips.push(
      `Strong Pacesetting: ${pacesetter.count} questions (${pacesetter.percentage}%) were solved accurately within target speed, building extra cushion for tricky problems.`
    );
  }

  if (coachingTips.length === 0) {
    coachingTips.push(
      "Balanced Pacing: Your time distribution aligns well with question difficulty benchmarks. Continue solving full mocks to stabilize accuracy."
    );
  }

  return {
    totalQuestions,
    totalTimeSpent,
    idealTimeSum,
    netScoreImpact: {
      marksLostToTimeSinks,
      timeWastedOnTrapsSeconds,
      negativeMarksFromRushedGuesses,
      potentialScoreBoost,
    },
    behaviorStats: {
      totalSwappedQuestions,
      swappedCorrect,
      swappedWrong,
      revisitedQuestions,
      revisitedCorrect,
      revisitedWrong,
      reviewMarkedCount,
      reviewMarkedCorrect,
    },
    quadrants: {
      pacesetter,
      steadySolver,
      blindGuess,
      timeSink,
      normalIncorrect,
      unattempted,
    },
    coachingTips,
    pacingScore,
  };
}
