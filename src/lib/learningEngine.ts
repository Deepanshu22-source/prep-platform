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

// ── 1 → 3 → 7 DAY LEITNER SPACED-REPETITION ENGINE (`0` DB bytes) ──────────

export type LeitnerBox = 1 | 2 | 3 | 4; // 1 = 1d, 2 = 3d, 3 = 7d, 4 = Mastered

export interface SpacedReviewEntry {
  questionId: string;
  examName: string;
  chapterName: string;
  box: LeitnerBox;
  nextDueAt: number;
  lastReviewedAt: number;
  streakCorrect: number;
}

const SPACED_REVIEW_STORAGE_KEY = "pp_spaced_review_v1";
const MAX_SPACED_REVIEW_ENTRIES = 250;
const SYNCED_ATTEMPTS_STORAGE_KEY = "pp_synced_result_attempts_v1";
const DAY_MS = 86_400_000;

const BOX_INTERVAL_DAYS: Record<LeitnerBox, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 30,
};

function readSpacedReviewStore(): Record<string, SpacedReviewEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SPACED_REVIEW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSpacedReviewStore(store: Record<string, SpacedReviewEntry>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(store);
    if (entries.length > MAX_SPACED_REVIEW_ENTRIES) {
      // Evict oldest Mastered (box 4) entries first, then oldest reviewed entries
      entries.sort((a, b) => {
        const aMastered = a[1].box >= 4 ? 0 : 1;
        const bMastered = b[1].box >= 4 ? 0 : 1;
        if (aMastered !== bMastered) return aMastered - bMastered;
        return (a[1].lastReviewedAt || 0) - (b[1].lastReviewedAt || 0);
      });
      const trimmed = Object.fromEntries(
        entries.slice(entries.length - MAX_SPACED_REVIEW_ENTRIES)
      );
      window.localStorage.setItem(
        SPACED_REVIEW_STORAGE_KEY,
        JSON.stringify(trimmed)
      );
      return;
    }
    window.localStorage.setItem(SPACED_REVIEW_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getSpacedReviewMap(): Record<string, SpacedReviewEntry> {
  return readSpacedReviewStore();
}

export function getSpacedReviewBadgeMeta(
  entry: SpacedReviewEntry | null | undefined,
  nowMs = Date.now()
): {
  box: LeitnerBox;
  isDue: boolean;
  isMastered: boolean;
  label: string;
  shortLabel: string;
} {
  if (!entry) {
    return {
      box: 1,
      isDue: true,
      isMastered: false,
      label: "Box 1 • Due Today",
      shortLabel: "Box 1 • 1d",
    };
  }
  if (entry.box >= 4) {
    return {
      box: 4,
      isDue: false,
      isMastered: true,
      label: "Mastered ✓",
      shortLabel: "Mastered ✓",
    };
  }
  const isDue = entry.nextDueAt <= nowMs;
  const intervalLabel =
    entry.box === 1 ? "1d" : entry.box === 2 ? "3d" : "7d";
  const daysLeft = Math.max(1, Math.ceil((entry.nextDueAt - nowMs) / DAY_MS));
  return {
    box: entry.box,
    isDue,
    isMastered: false,
    label: isDue ? `Box ${entry.box} • Due Today` : `Box ${entry.box} • in ${daysLeft}d`,
    shortLabel: `Box ${entry.box} • ${intervalLabel}`,
  };
}

/**
 * Records a question review or test outcome in the 1 → 3 → 7 day Leitner spaced-repetition ledger.
 * Only tracks missed questions or questions already present in the review queue (unless `forceTrackIfNew` is true).
 */
export function recordSpacedReviewOutcome(params: {
  questionId: string;
  examName: string;
  chapterName: string;
  isCorrect: boolean;
  timeSpentSec?: number;
  idealTimeSec?: number;
  initialImmediateDue?: boolean;
  forceTrackIfNew?: boolean;
}): SpacedReviewEntry | null {
  const {
    questionId,
    examName,
    chapterName,
    isCorrect,
    timeSpentSec = 45,
    idealTimeSec = 60,
    initialImmediateDue = false,
    forceTrackIfNew = false,
  } = params;

  if (!questionId) return null;
  const store = readSpacedReviewStore();
  const prev = store[questionId];

  // Do not bloat the 250-item mistake queue with brand-new first-try correct answers
  if (isCorrect && !prev && !forceTrackIfNew) {
    return null;
  }

  const now = Date.now();
  let nextBox: LeitnerBox = 1;
  let nextDueAt = now + DAY_MS;
  let streakCorrect = 0;

  if (!isCorrect) {
    nextBox = 1;
    nextDueAt = initialImmediateDue ? now : now + DAY_MS;
    streakCorrect = 0;
  } else {
    const baseBox: LeitnerBox = prev ? prev.box : 1;
    const isOverPace =
      timeSpentSec > 0 && idealTimeSec > 0 && timeSpentSec > idealTimeSec * 1.5;

    if (isOverPace && baseBox < 4) {
      // Correct but over 1.5x target pace: hold current box and re-test in 2 days to lock speed
      nextBox = baseBox;
      nextDueAt = now + 2 * DAY_MS;
      streakCorrect = (prev?.streakCorrect || 0) + 1;
    } else {
      nextBox = Math.min(4, baseBox + 1) as LeitnerBox;
      nextDueAt = now + BOX_INTERVAL_DAYS[nextBox] * DAY_MS;
      streakCorrect = (prev?.streakCorrect || 0) + 1;
    }
  }

  const updated: SpacedReviewEntry = {
    questionId,
    examName: examName || prev?.examName || "Exam",
    chapterName: chapterName || prev?.chapterName || "General",
    box: nextBox,
    nextDueAt,
    lastReviewedAt: now,
    streakCorrect,
  };

  store[questionId] = updated;
  writeSpacedReviewStore(store);
  return updated;
}

export function getDueSpacedReviewCount(examName?: string): number {
  const store = readSpacedReviewStore();
  const now = Date.now();
  const examClean = (examName || "").split("(")[0].trim().toLowerCase();

  return Object.values(store).filter((entry) => {
    if (!entry || entry.box >= 4 || entry.nextDueAt > now) return false;
    if (!examClean) return true;
    const eExam = (entry.examName || "").toLowerCase();
    return (
      !eExam ||
      eExam === "exam" ||
      eExam.includes(examClean) ||
      examClean.includes(eExam.split("(")[0].trim())
    );
  }).length;
}

export function hasAttemptBeenSyncedToLearningEngine(attemptId: string): boolean {
  if (!attemptId || typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(SYNCED_ATTEMPTS_STORAGE_KEY);
    if (!raw) return false;
    const ids = JSON.parse(raw);
    return Array.isArray(ids) && ids.includes(attemptId);
  } catch {
    return false;
  }
}

export function markAttemptSyncedToLearningEngine(attemptId: string): void {
  if (!attemptId || typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SYNCED_ATTEMPTS_STORAGE_KEY);
    const prev = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(prev) ? prev : [];
    if (list.includes(attemptId)) return;
    const next = [...list.slice(-79), attemptId];
    window.localStorage.setItem(
      SYNCED_ATTEMPTS_STORAGE_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}
