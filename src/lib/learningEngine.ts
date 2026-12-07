"use client";

export type MistakeDiagnosisTag =
  | "Silly Mistake"
  | "Concept Gap"
  | "Time Pressure"
  | "Guessed";

export interface AutoDiagnosisResult {
  tag: MistakeDiagnosisTag;
  reason: string;
  isAutoEstimated: boolean;
}

export interface TopicMasteryRecord {
  examName: string;
  chapterName: string;
  attempts: number;
  correctCount: number;
  weightedCorrect: number;
  masteryPct: number;
  previousMasteryPct: number;
  lastUpdatedAt: number;
  recordedQuestionIds: string[];
}

export interface MasteryActionAdvice {
  tierLabel: string;
  actionText: string;
  colorClass: string;
}

const MASTERY_STORAGE_KEY = "pp_topic_mastery_v1";
const MAX_TRACKED_TOPICS = 120;

function computeSmoothedMasteryPct(
  weightedCorrect: number,
  attempts: number
): number {
  // Laplace-smoothed Bayesian estimate (prior: 1.4 / 4 = 35% baseline)
  // Prevents a single lucky or unlucky answer from jumping to 0% or 100%.
  const raw = ((weightedCorrect + 1.4) / (attempts + 4)) * 100;
  return Math.min(98, Math.max(12, Math.round(raw)));
}

function buildTopicKey(examName: string, chapterName: string): string {
  return `${(examName || "General").trim().toLowerCase()}::${(
    chapterName || "General"
  )
    .trim()
    .toLowerCase()}`;
}

function readMasteryStore(): Record<string, TopicMasteryRecord> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMasteryStore(store: Record<string, TopicMasteryRecord>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(store);
    if (entries.length > MAX_TRACKED_TOPICS) {
      entries.sort((a, b) => a[1].lastUpdatedAt - b[1].lastUpdatedAt);
      const trimmed = Object.fromEntries(
        entries.slice(entries.length - MAX_TRACKED_TOPICS)
      );
      window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    window.localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getTopicMasteryRecord(
  examName: string,
  chapterName: string
): TopicMasteryRecord {
  const store = readMasteryStore();
  const key = buildTopicKey(examName, chapterName);
  if (store[key]) return store[key];
  return {
    examName: examName || "Exam",
    chapterName: chapterName || "Topic",
    attempts: 0,
    correctCount: 0,
    weightedCorrect: 0,
    masteryPct: 35,
    previousMasteryPct: 35,
    lastUpdatedAt: 0,
    recordedQuestionIds: [],
  };
}

/**
 * Records an observed student PYQ attempt and updates the accumulated topic mastery estimate.
 * Idempotent per `questionId` within the stored window so re-clicking options does not inflate mastery.
 */
export function recordObservedTopicAttempt(params: {
  examName: string;
  chapterName: string;
  questionId: string;
  isCorrect: boolean;
  timeSpentSec: number;
  idealTimeSec?: number;
}): TopicMasteryRecord {
  const {
    examName,
    chapterName,
    questionId,
    isCorrect,
    timeSpentSec,
    idealTimeSec = 60,
  } = params;

  const store = readMasteryStore();
  const key = buildTopicKey(examName, chapterName);
  const existing = getTopicMasteryRecord(examName, chapterName);

  if (!questionId || existing.recordedQuestionIds.includes(questionId)) {
    return existing;
  }

  const paceWeight = isCorrect
    ? timeSpentSec <= Math.max(20, idealTimeSec * 1.25)
      ? 1.0
      : 0.8
    : 0.0;

  const nextAttempts = existing.attempts + 1;
  const nextCorrect = existing.correctCount + (isCorrect ? 1 : 0);
  const nextWeighted = Number((existing.weightedCorrect + paceWeight).toFixed(2));
  const nextMasteryPct = computeSmoothedMasteryPct(nextWeighted, nextAttempts);

  const updated: TopicMasteryRecord = {
    examName: examName || "Exam",
    chapterName: chapterName || "Topic",
    attempts: nextAttempts,
    correctCount: nextCorrect,
    weightedCorrect: nextWeighted,
    masteryPct: nextMasteryPct,
    previousMasteryPct: existing.masteryPct,
    lastUpdatedAt: Date.now(),
    recordedQuestionIds: [...existing.recordedQuestionIds.slice(-199), questionId],
  };

  store[key] = updated;
  writeMasteryStore(store);
  return updated;
}

export function getMasteryActionAdvice(masteryPct: number): MasteryActionAdvice {
  if (masteryPct < 40) {
    return {
      tierLabel: "Remedial Teaching",
      actionText: "Review solution & run 3-Q targeted recovery drill",
      colorClass:
        "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
    };
  }
  if (masteryPct < 65) {
    return {
      tierLabel: "Targeted Practice",
      actionText: "Solve 3 same-concept PYQs without hints",
      colorClass:
        "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30",
    };
  }
  if (masteryPct < 82) {
    return {
      tierLabel: "Speed Refinement",
      actionText: "Push solving speed under target exam pace",
      colorClass:
        "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
    };
  }
  return {
    tierLabel: "Exam-Ready",
    actionText: "Strong mastery — ready for timed CBT mocks",
    colorClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  };
}

/**
 * Deterministic Mistake Diagnosis from observed response time, target ideal time, and rolling topic mastery.
 * Treated explicitly as an estimate that the student can confirm or override in 1 tap.
 */
export function autoDiagnoseMistake(params: {
  timeSpentSec: number;
  idealTimeSec?: number;
  topicMasteryPct: number;
  topicAttempts: number;
}): AutoDiagnosisResult {
  const ideal = Math.max(25, params.idealTimeSec || 60);
  const spent = Math.max(1, params.timeSpentSec || 1);

  if (spent <= Math.max(9, Math.round(ideal * 0.2))) {
    return {
      tag: "Guessed",
      reason: `Answered in ${spent}s (vs ${ideal}s target) — likely a rushed guess`,
      isAutoEstimated: true,
    };
  }

  if (spent >= Math.round(ideal * 1.25)) {
    return {
      tag: "Time Pressure",
      reason: `Spent ${spent}s (vs ${ideal}s target) — multi-step bottleneck; check shortcut`,
      isAutoEstimated: true,
    };
  }

  if (params.topicAttempts >= 3 && params.topicMasteryPct >= 62) {
    return {
      tag: "Silly Mistake",
      reason: `Normal pace (${spent}s) in a strong topic (${params.topicMasteryPct}%) — check calculation/sign trap`,
      isAutoEstimated: true,
    };
  }

  return {
    tag: "Concept Gap",
    reason: `Core concept gap (${spent}s) — study the step-by-step method & take a 3-Q recovery drill`,
    isAutoEstimated: true,
  };
}

/**
 * Selects up to 3 unattempted questions from the same chapter/concept in the active deck,
 * ordered Easy -> Medium -> Hard so the student can rebuild & prove mastery without leaving the workspace.
 */
export function selectTargetedRecoveryQuestions(params: {
  questions: any[];
  currentIndex: number;
  telemetry: Record<string, any>;
  activeQuestion: any;
  count?: number;
}): { indices: number[]; chapterLabel: string; reasonLabel: string } {
  const {
    questions,
    currentIndex,
    telemetry,
    activeQuestion,
    count = 3,
  } = params;
  const targetChapter =
    activeQuestion?.chapter?.name || activeQuestion?.chapter || "this topic";

  const diffRank = (d?: string | null): number => {
    const upper = String(d || "MEDIUM").toUpperCase();
    if (upper === "EASY") return 0;
    if (upper === "MEDIUM") return 1;
    return 2;
  };

  const sameChapterCandidates: Array<{ idx: number; rank: number; dist: number }> =
    [];
  const fallbackCandidates: Array<{ idx: number; rank: number; dist: number }> =
    [];

  for (let idx = 0; idx < questions.length; idx++) {
    if (idx === currentIndex) continue;
    const q = questions[idx];
    if (!q?.id) continue;
    const st = telemetry[q.id];
    const alreadyAnswered =
      st && st.selectedOption !== null && st.selectedOption !== "";
    if (alreadyAnswered) continue;

    const qChapter = q?.chapter?.name || q?.chapter || "";
    const entry = {
      idx,
      rank: diffRank(q.difficulty),
      dist: idx > currentIndex ? idx - currentIndex : questions.length + idx,
    };

    if (
      qChapter &&
      String(qChapter).toLowerCase() === String(targetChapter).toLowerCase()
    ) {
      sameChapterCandidates.push(entry);
    } else {
      fallbackCandidates.push(entry);
    }
  }

  sameChapterCandidates.sort((a, b) => a.rank - b.rank || a.dist - b.dist);
  fallbackCandidates.sort((a, b) => a.rank - b.rank || a.dist - b.dist);

  const chosen = [...sameChapterCandidates, ...fallbackCandidates]
    .slice(0, count)
    .map((c) => c.idx);

  return {
    indices: chosen,
    chapterLabel: String(targetChapter),
    reasonLabel:
      sameChapterCandidates.length >= chosen.length
        ? `${chosen.length} unattempted ${targetChapter} PYQs ordered Easy → Medium to verify recovery`
        : `${chosen.length} targeted practice PYQs ordered by difficulty to verify recovery`,
  };
}

export interface ExamTopicMasterySummary {
  trackedCount: number;
  avgMasteryPct: number | null;
  weakestTopics: Array<{
    chapterName: string;
    masteryPct: number;
    attempts: number;
    deltaPct: number;
  }>;
  strongestTopics: Array<{
    chapterName: string;
    masteryPct: number;
    attempts: number;
  }>;
}

/**
 * Summarizes the student's Laplace-smoothed Bayesian Topic Mastery across an exam
 * from `pp_topic_mastery_v1` so the Personal Study Mentor can reference real topic mastery.
 */
export function getExamTopicMasterySummary(
  examName: string
): ExamTopicMasterySummary {
  const store = readMasteryStore();
  const examClean = (examName || "").split("(")[0].trim().toLowerCase();

  const matching = Object.values(store).filter((r) => {
    if (!r || r.attempts <= 0) return false;
    if (!examClean) return true;
    const rExam = (r.examName || "").toLowerCase();
    return rExam.includes(examClean) || examClean.includes(rExam.split("(")[0].trim());
  });

  if (matching.length === 0) {
    return {
      trackedCount: 0,
      avgMasteryPct: null,
      weakestTopics: [],
      strongestTopics: [],
    };
  }

  const avgMasteryPct = Math.round(
    matching.reduce((acc, r) => acc + r.masteryPct, 0) / matching.length
  );

  const sortedAsc = [...matching].sort(
    (a, b) => a.masteryPct - b.masteryPct || b.attempts - a.attempts
  );
  const sortedDesc = [...matching].sort(
    (a, b) => b.masteryPct - a.masteryPct || b.attempts - a.attempts
  );

  return {
    trackedCount: matching.length,
    avgMasteryPct,
    weakestTopics: sortedAsc.slice(0, 3).map((r) => ({
      chapterName: r.chapterName,
      masteryPct: r.masteryPct,
      attempts: r.attempts,
      deltaPct: r.masteryPct - (r.previousMasteryPct ?? r.masteryPct),
    })),
    strongestTopics: sortedDesc
      .filter((r) => r.masteryPct >= 65)
      .slice(0, 2)
      .map((r) => ({
        chapterName: r.chapterName,
        masteryPct: r.masteryPct,
        attempts: r.attempts,
      })),
  };
}
