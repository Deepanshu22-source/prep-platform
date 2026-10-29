export type PacingQuadrant =
  | "PACESETTER" // Fast & Correct (<= idealTime)
  | "STEADY_SOLVER" // Slow & Correct (> idealTime)
  | "BLIND_GUESS" // Fast & Wrong (<= 15s or <= 25% idealTime)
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
  quadrants: {
    pacesetter: QuadrantSummary; // 🚀 Fast & Correct
    steadySolver: QuadrantSummary; // 🧘 Slow & Correct
    blindGuess: QuadrantSummary; // ⚡ Fast & Wrong
    timeSink: QuadrantSummary; // 🛑 Slow & Wrong
    normalIncorrect: QuadrantSummary;
    unattempted: QuadrantSummary;
  };
  coachingTips: string[];
  pacingScore: number; // 0-100 Cognitive Pacing Efficiency Index
}

/**
 * Classify a single question's telemetry into its cognitive pacing quadrant
 */
export function classifyQuestionPacing(telemetry: {
  timeSpent: number;
  idealTime?: number;
  isCorrect: boolean;
  studentAnswer?: string | null;
}): PacingQuadrant {
  const timeSpent = telemetry.timeSpent || 0;
  const idealTime = telemetry.idealTime && telemetry.idealTime > 0 ? telemetry.idealTime : 60;
  const isAttempted = telemetry.studentAnswer !== null && telemetry.studentAnswer !== undefined && telemetry.studentAnswer !== "";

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
  // Blind / Rushed Guess threshold: either <= 15s or <= 25% of idealTime (whichever is reasonable, floor of 3s)
  const rushedFloor = Math.max(3, Math.min(15, idealTime * 0.25));
  if (timeSpent <= rushedFloor || timeSpent <= 15) {
    return "BLIND_GUESS";
  }

  // Time Sink threshold: > 1.5x idealTime
  if (timeSpent > idealTime * 1.5) {
    return "TIME_SINK";
  }

  return "NORMAL_INCORRECT";
}

/**
 * Analyze an entire array of exam telemetry logs and generate a complete Cognitive Pacing Report
 */
export function generateCognitivePacingReport(
  telemetryLogs: Array<{
    questionId: string;
    timeSpent: number;
    idealTime?: number;
    isCorrect: boolean;
    studentAnswer?: string | null;
    correctAnswer?: string;
    question?: {
      text?: string;
      idealTime?: number;
      chapter?: { name?: string };
      subject?: { name?: string };
    };
  }>,
  options?: {
    negativeMarkWeight?: number; // default -0.5
    positiveMarkWeight?: number; // default +2.0
  }
): CognitivePacingReport {
  const negWeight = options?.negativeMarkWeight ?? 0.5;
  const posWeight = options?.positiveMarkWeight ?? 2.0;

  const totalQuestions = telemetryLogs.length;
  let totalTimeSpent = 0;
  let idealTimeSum = 0;

  const classifiedQuestions: PacingQuestionTelemetry[] = telemetryLogs.map(log => {
    const idealTime = log.question?.idealTime || log.idealTime || 60;
    const timeSpent = log.timeSpent || 0;
    const quadrant = classifyQuestionPacing({
      timeSpent,
      idealTime,
      isCorrect: log.isCorrect,
      studentAnswer: log.studentAnswer
    });

    totalTimeSpent += timeSpent;
    idealTimeSum += idealTime;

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
      quadrant,
      timeDelta: timeSpent - idealTime,
      speedRatio: idealTime > 0 ? Number((timeSpent / idealTime).toFixed(2)) : 1.0
    };
  });

  // Group by quadrant
  const filterByQuadrant = (q: PacingQuadrant): QuadrantSummary => {
    const matched = classifiedQuestions.filter(item => item.quadrant === q);
    const time = matched.reduce((acc, curr) => acc + curr.timeSpent, 0);
    const pct = totalQuestions > 0 ? Math.round((matched.length / totalQuestions) * 100) : 0;
    return {
      count: matched.length,
      percentage: pct,
      totalTimeSpent: time,
      questions: matched
    };
  };

  const pacesetter = filterByQuadrant("PACESETTER");
  const steadySolver = filterByQuadrant("STEADY_SOLVER");
  const blindGuess = filterByQuadrant("BLIND_GUESS");
  const timeSink = filterByQuadrant("TIME_SINK");
  const normalIncorrect = filterByQuadrant("NORMAL_INCORRECT");
  const unattempted = filterByQuadrant("UNATTEMPTED");

  // Cognitive Impact Calculations
  const timeWastedOnTrapsSeconds = timeSink.totalTimeSpent;
  const marksLostToTimeSinks = Number((timeSink.count * (posWeight + negWeight)).toFixed(1));
  const negativeMarksFromRushedGuesses = Number((blindGuess.count * negWeight).toFixed(1));

  // Potential Score Boost: If traps were skipped at idealTime, saving time to answer ~50% of unattempted questions
  const potentialScoreBoost = Number(
    (
      timeSink.count * negWeight +
      Math.min(unattempted.count, Math.floor(timeWastedOnTrapsSeconds / 60)) * (posWeight * 0.6)
    ).toFixed(1)
  );

  // Cognitive Efficiency Index (0 - 100):
  // Rewards pacesetters and steady solvers, penalizes time sinks and blind guesses
  let pacingScore = 50;
  if (totalQuestions > 0) {
    const positiveScore = ((pacesetter.count * 1.0 + steadySolver.count * 0.7) / totalQuestions) * 70;
    const penaltyScore = ((timeSink.count * 1.5 + blindGuess.count * 1.0) / totalQuestions) * 50;
    pacingScore = Math.max(10, Math.min(99, Math.round(positiveScore - penaltyScore + 30)));
  }

  // Generate Personalized Coaching Tips
  const coachingTips: string[] = [];

  if (timeSink.count > 0) {
    const mins = Math.round(timeWastedOnTrapsSeconds / 60);
    coachingTips.push(
      `🛑 Time Sink Warning: You spent ${mins}m on ${timeSink.count} question${timeSink.count > 1 ? "s" : ""} you ultimately got wrong. Enforcing a strict 75-second cut-off would protect your score from negative penalties.`
    );
  }

  if (blindGuess.count > 0) {
    coachingTips.push(
      `⚡ Rushed Guess Danger: ${blindGuess.count} question${blindGuess.count > 1 ? "s were" : " was"} answered in under 15 seconds incorrectly. Avoid guessing under clock panic; skip cleanly instead to save marks.`
    );
  }

  if (steadySolver.count > pacesetter.count && steadySolver.count > 0) {
    coachingTips.push(
      `🧘 Conceptual Strength, Speed Gap: You answered ${steadySolver.count} questions correctly but exceeded the ideal time limit. Review formula shortcuts and elimination tricks to turn these into Pacesetters.`
    );
  }

  if (pacesetter.percentage >= 40) {
    coachingTips.push(
      `🚀 Excellent Pacesetting: ${pacesetter.count} questions (${pacesetter.percentage}%) were solved with both speed and 100% accuracy, building valuable time buffers for difficult sections.`
    );
  }

  if (coachingTips.length === 0) {
    coachingTips.push(
      "🎯 Balanced Pacing: Your time allocation aligns well with question difficulty benchmarks. Continue taking full mocks to lock in consistency."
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
      potentialScoreBoost
    },
    quadrants: {
      pacesetter,
      steadySolver,
      blindGuess,
      timeSink,
      normalIncorrect,
      unattempted
    },
    coachingTips,
    pacingScore
  };
}
