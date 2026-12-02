import type {
  MetricPeriodItem,
  SubjectProgressItem,
  YearProgressData,
  MarksComparativeAnalyticsResult,
} from "@/actions/analytics";
import {
  classifyAttemptMode,
  getExamBenchmark,
  type ExamBenchmarkConfig,
} from "@/lib/analytics/examBenchmarks";
import {
  generateCognitivePacingReport,
  type CognitivePacingReport,
} from "@/lib/analytics/pacing";

export type AnalyticsScope = "ALL" | "MOCK" | "DRILL";

export type ChapterRoiStatus =
  | "FIX_FIRST"
  | "SPEED_TRAP"
  | "MASTERED"
  | "BUILDING"
  | "UNTOUCHED";

export interface ScoreTruthSummary {
  attemptsCount: number;
  totalAttempted: number;
  totalCorrect: number;
  totalWrong: number;
  totalSkipped: number;
  accuracy: number;
  avgTimePerQ: number;
  estimatedPercentile: number;
  grossEarnedMarks: number;
  negativeMarksLost: number;
  netScore: number;
  maxAttemptedMarks: number;
  projectedScore: number;
  normalizedYouMarks: number;
  avgBenchmarkMarks: number;
  cutoffMarks: number;
  topperBenchmarkMarks: number;
  maxMarks: number;
  posMarksPerQ: number;
  negMarksPerQ: number;
  unlockableMarks: number;
  wastedTimeSeconds: number;
  overtimeQuestionsCount: number;
  swappedToWrongCount: number;
  cutoffDelta: number;
  cutoffCleared: boolean;
}

export interface AttemptHistoryItem {
  id: string;
  title: string;
  mode: "MOCK" | "DRILL";
  dateLabel: string;
  netScore: number;
  maxPossibleMarks: number;
  percentage: number;
  accuracy: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  avgTimeSec: number;
}

export interface ChapterRoiItem {
  chapterId: string;
  chapterName: string;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  bankQuestions: number;
  examWeightagePct: number;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number;
  avgTimeSpent: number;
  idealTime: number;
  netMarks: number;
  status: ChapterRoiStatus;
  priorityScore: number;
}

export interface DifficultyTierStat {
  level: "EASY" | "MEDIUM" | "HARD";
  label: string;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number;
  avgTime: number;
  netMarks: number;
}

export interface SectionalPerformanceItem {
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  bankQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  netScore: number;
  grossScore: number;
  negativeMarksLost: number;
  maxPossibleMarks: number;
  avgTimeSec: number;
  cutoffScore: number;
  cutoffCleared: boolean;
  status: "STRONG" | "MODERATE" | "WEAK" | "UNATTEMPTED";
  firstChapterId?: string;
}

export interface DeepScopeBundle {
  scoreTruth: ScoreTruthSummary;
  recentAttempts: AttemptHistoryItem[];
  chapterRoi: ChapterRoiItem[];
  difficultyLadder: DifficultyTierStat[];
  pacingReport: CognitivePacingReport | null;
  marksComparative: MarksComparativeAnalyticsResult;
  sectionalMatrix: SectionalPerformanceItem[];
}

export interface DeepAnalyticsResponse {
  success: boolean;
  hasData: boolean;
  targetExam: string;
  countsByScope: { ALL: number; MOCK: number; DRILL: number };
  scopes: Record<AnalyticsScope, DeepScopeBundle>;
}

export interface RawAttemptRecord {
  id: string;
  examName: string;
  totalScore: number;
  totalTime: number;
  createdAt: Date;
  telemetry: Array<{
    questionId: string;
    timeSpent: number;
    visits: number;
    answerSwaps: number;
    isCorrect: boolean;
    isMarkedReview: boolean;
    studentAnswer: string | null;
    question: {
      id: string;
      text: string;
      idealTime: number;
      difficulty: string;
      year: number;
      subjectId: string;
      chapterId: string;
    };
  }>;
}

export interface CachedPhaseMetadata {
  phaseName: string;
  subjects: Array<{
    id: string;
    name: string;
    _count: { questions: number; chapters: number };
  }>;
  chapters: Array<{
    id: string;
    name: string;
    subjectId: string;
    _count: { questions: number };
  }>;
  questionYearCounts: Array<{
    year: number;
    subjectId: string;
    _count: { id: number };
  }>;
  distinctShifts: Array<{
    year: number;
    shift: string | null;
  }>;
}

const DEFAULT_SUBJECT_COLORS = ["#F97316", "#10B981", "#3B82F6", "#8B5CF6", "#EC4899"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DIFFICULTIES = ["ALL", "EASY", "MEDIUM", "HARD"] as const;

export function resolveSubjectColor(subjectName: string, idx: number): string {
  const lower = subjectName.toLowerCase();
  if (lower.includes("physic") || lower.includes("quant")) return "#F97316";
  if (lower.includes("chem") || lower.includes("reason") || lower.includes("intellig")) return "#10B981";
  if (lower.includes("math") || lower.includes("comprehension") || lower.includes("english")) return "#3B82F6";
  if (lower.includes("aware") || lower.includes("general") || lower.includes("gk")) return "#8B5CF6";
  return DEFAULT_SUBJECT_COLORS[idx % DEFAULT_SUBJECT_COLORS.length];
}

function buildPeriodIntervals(now: Date) {
  const weekly: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
  for (let i = 3; i >= 0; i--) {
    const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
    const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    const label =
      i === 0 ? "Current" : `${start.getDate()}-${end.getDate()} ${MONTH_NAMES[end.getMonth()]}`;
    weekly.push({ label, start, end, isCurrent: i === 0 });
  }

  const monthly: { label: string; start: Date; end: Date; isCurrent: boolean }[] = [];
  for (let i = 3; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
    monthly.push({
      label: MONTH_NAMES[d.getMonth()],
      start,
      end,
      isCurrent: i === 0,
    });
  }

  return { weekly, monthly };
}

function aggregateIntervals(
  intervals: { label: string; start: Date; end: Date; isCurrent: boolean }[],
  attempts: RawAttemptRecord[],
  subjectIds: Set<string>,
  yr: string,
  diff: string
): MetricPeriodItem[] {
  return intervals.map((interval) => {
    let count = 0;
    let totalTime = 0;
    let correct = 0;

    for (const a of attempts) {
      const aDate = new Date(a.createdAt);
      if (aDate < interval.start || aDate > interval.end) continue;

      for (const t of a.telemetry) {
        if (!t.question?.subjectId || !subjectIds.has(t.question.subjectId)) continue;
        if (yr !== "All Years" && String(t.question.year) !== yr) continue;
        if (diff !== "ALL" && t.question.difficulty !== diff) continue;
        const attempted = Boolean(t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== ""));
        if (!attempted) continue;

        count++;
        totalTime += t.timeSpent || 0;
        if (t.isCorrect) correct++;
      }
    }

    return {
      label: interval.label,
      attempted: count,
      timePerQ: count > 0 ? Math.round(totalTime / count) : 0,
      accuracy: count > 0 ? Math.round((correct / count) * 100) : 0,
      isCurrent: interval.isCurrent,
    };
  });
}

function buildMarksComparativeForAttempts(
  meta: CachedPhaseMetadata,
  scopedAttempts: RawAttemptRecord[],
  now: Date
): MarksComparativeAnalyticsResult {
  const { phaseName, subjects, questionYearCounts, distinctShifts } = meta;
  const subjectIds = new Set(subjects.map((s) => s.id));

  const distinctYears = Array.from(
    new Set(
      questionYearCounts
        .map((q) => q.year)
        .filter((y): y is number => typeof y === "number" && !isNaN(y) && y > 1990)
    )
  ).sort((a, b) => b - a);
  const availableYears = ["All Years", ...distinctYears.map(String)];

  const bankMap: Record<string, Record<string, number>> = {};
  for (const q of questionYearCounts) {
    const yr = String(q.year || "Unknown");
    if (!bankMap[yr]) bankMap[yr] = {};
    bankMap[yr][q.subjectId] = q._count.id;
  }

  const shiftsPerYear: Record<string, number> = {};
  for (const s of distinctShifts) {
    const yr = String(s.year || "Unknown");
    shiftsPerYear[yr] = (shiftsPerYear[yr] || 0) + 1;
  }
  shiftsPerYear["All Years"] = distinctShifts.length;

  // Unique solved question IDs per subject+year so bank mastery % stays true even across re-attempts
  const uniqueYearSubject = new Map<string, { solvedIds: Set<string>; correctIds: Set<string> }>();
  const uniqueAllSubject = new Map<string, { solvedIds: Set<string>; correctIds: Set<string> }>();

  for (const a of scopedAttempts) {
    for (const t of a.telemetry) {
      const sId = t.question?.subjectId;
      if (!sId || !subjectIds.has(sId)) continue;
      const attempted = Boolean(t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== ""));
      if (!attempted) continue;

      const yr = String(t.question.year || "Unknown");
      const yrKey = `${yr}::${sId}`;
      if (!uniqueYearSubject.has(yrKey)) {
        uniqueYearSubject.set(yrKey, { solvedIds: new Set(), correctIds: new Set() });
      }
      const yrEntry = uniqueYearSubject.get(yrKey)!;
      yrEntry.solvedIds.add(t.questionId);
      if (t.isCorrect) yrEntry.correctIds.add(t.questionId);

      if (!uniqueAllSubject.has(sId)) {
        uniqueAllSubject.set(sId, { solvedIds: new Set(), correctIds: new Set() });
      }
      const allEntry = uniqueAllSubject.get(sId)!;
      allEntry.solvedIds.add(t.questionId);
      if (t.isCorrect) allEntry.correctIds.add(t.questionId);
    }
  }

  const { weekly: weeklyIntervals, monthly: monthlyIntervals } = buildPeriodIntervals(now);
  const progressByYear: Record<string, YearProgressData> = {};

  for (const yr of availableYears) {
    let yrSolved = 0;
    let yrBank = 0;

    const subjectsResult: SubjectProgressItem[] = subjects.map((s, idx) => {
      const total =
        yr === "All Years" ? s._count.questions : bankMap[yr]?.[s.id] || 0;
      const stats =
        yr === "All Years"
          ? uniqueAllSubject.get(s.id)
          : uniqueYearSubject.get(`${yr}::${s.id}`);

      const attempted = stats?.solvedIds.size || 0;
      const correct = stats?.correctIds.size || 0;

      yrSolved += attempted;
      yrBank += total;

      const pct = total > 0 ? Math.min(100, (attempted / total) * 100) : 0;
      const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

      return {
        id: s.id,
        name: s.name,
        attempted,
        total,
        chaptersCount: s._count?.chapters || 0,
        percentage: Number(pct.toFixed(1)),
        accuracy: acc,
        color: resolveSubjectColor(s.name, idx),
      };
    });

    const overallPct = yrBank > 0 ? Number(Math.min(100, (yrSolved / yrBank) * 100).toFixed(1)) : 0;

    const weeklyResult: Record<string, MetricPeriodItem[]> = {};
    const monthlyResult: Record<string, MetricPeriodItem[]> = {};

    for (const diff of DIFFICULTIES) {
      weeklyResult[diff] = aggregateIntervals(weeklyIntervals, scopedAttempts, subjectIds, yr, diff);
      monthlyResult[diff] = aggregateIntervals(monthlyIntervals, scopedAttempts, subjectIds, yr, diff);
    }

    const currentWeekItem = weeklyResult["ALL"][3];
    const prevActiveWeek = [...weeklyResult["ALL"]].reverse().find((w) => w.attempted > 0) || currentWeekItem;
    const currentMonthItem = monthlyResult["ALL"][3];
    const prevActiveMonth = [...monthlyResult["ALL"]].reverse().find((m) => m.attempted > 0) || currentMonthItem;

    progressByYear[yr] = {
      overall: {
        totalAttempted: yrSolved,
        totalBankQuestions: yrBank,
        totalShifts: shiftsPerYear[yr] || 0,
        percentage: overallPct,
      },
      subjects: subjectsResult,
      detailedAnalysis: {
        weekly: weeklyResult,
        monthly: monthlyResult,
        currentWeeklyHighlight: {
          attempted: currentWeekItem.attempted > 0 ? currentWeekItem.attempted : prevActiveWeek.attempted,
          timePerQ: currentWeekItem.attempted > 0 ? currentWeekItem.timePerQ : prevActiveWeek.timePerQ,
          accuracy: currentWeekItem.attempted > 0 ? currentWeekItem.accuracy : prevActiveWeek.accuracy,
        },
        currentMonthlyHighlight: {
          attempted: currentMonthItem.attempted > 0 ? currentMonthItem.attempted : prevActiveMonth.attempted,
          timePerQ: currentMonthItem.attempted > 0 ? currentMonthItem.timePerQ : prevActiveMonth.timePerQ,
          accuracy: currentMonthItem.attempted > 0 ? currentMonthItem.accuracy : prevActiveMonth.accuracy,
        },
      },
    };
  }

  const defaultYearData = progressByYear["All Years"];

  return {
    success: true,
    hasData: scopedAttempts.length > 0 || (defaultYearData?.overall.totalBankQuestions || 0) > 0,
    targetExam: phaseName,
    availableYears,
    progressByYear,
    overall: defaultYearData?.overall || {
      totalAttempted: 0,
      totalBankQuestions: 0,
      totalShifts: 0,
      percentage: 0,
    },
    subjects: defaultYearData?.subjects || [],
    detailedAnalysis: defaultYearData?.detailedAnalysis || {
      weekly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
      monthly: { ALL: [], EASY: [], MEDIUM: [], HARD: [] },
      currentWeeklyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 },
      currentMonthlyHighlight: { attempted: 0, timePerQ: 0, accuracy: 0 },
    },
  };
}

function computeDifficultyLadder(
  logs: RawAttemptRecord["telemetry"],
  benchmark: ExamBenchmarkConfig
): DifficultyTierStat[] {
  const tiers: Array<{ level: "EASY" | "MEDIUM" | "HARD"; label: string }> = [
    { level: "EASY", label: "Easy" },
    { level: "MEDIUM", label: "Moderate" },
    { level: "HARD", label: "Tough" },
  ];

  return tiers.map(({ level, label }) => {
    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    let totalTime = 0;

    for (const t of logs) {
      if ((t.question.difficulty || "MEDIUM") !== level) continue;
      const isAttempted = Boolean(
        t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== "")
      );
      if (!isAttempted) continue;

      attempted++;
      totalTime += t.timeSpent || 0;
      if (t.isCorrect) correct++;
      else wrong++;
    }

    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const avgTime = attempted > 0 ? Math.round(totalTime / attempted) : 0;
    const netMarks = Number(
      (correct * benchmark.posMarks - wrong * benchmark.negMarks).toFixed(1)
    );

    return { level, label, attempted, correct, wrong, accuracy, avgTime, netMarks };
  });
}

function computeChapterRoi(
  meta: CachedPhaseMetadata,
  logs: RawAttemptRecord["telemetry"],
  benchmark: ExamBenchmarkConfig
): ChapterRoiItem[] {
  const subjectNameMap = new Map(meta.subjects.map((s) => [s.id, s.name]));
  const subjectColorMap = new Map(
    meta.subjects.map((s, idx) => [s.id, resolveSubjectColor(s.name, idx)])
  );

  const totalBankQuestions = Math.max(
    1,
    meta.chapters.reduce((sum, ch) => sum + (ch._count?.questions || 0), 0)
  );

  const chapterAgg = new Map<
    string,
    { attempted: number; correct: number; wrong: number; totalTime: number; idealSum: number }
  >();

  for (const t of logs) {
    const cId = t.question.chapterId;
    if (!cId) continue;
    const isAttempted = Boolean(
      t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== "")
    );
    if (!isAttempted) continue;

    if (!chapterAgg.has(cId)) {
      chapterAgg.set(cId, { attempted: 0, correct: 0, wrong: 0, totalTime: 0, idealSum: 0 });
    }
    const stat = chapterAgg.get(cId)!;
    stat.attempted++;
    stat.totalTime += t.timeSpent || 0;
    stat.idealSum += t.question.idealTime || benchmark.idealStandardSec;
    if (t.isCorrect) stat.correct++;
    else stat.wrong++;
  }

  return meta.chapters
    .map((ch) => {
      const bankQuestions = ch._count?.questions || 0;
      const examWeightagePct = Number(((bankQuestions / totalBankQuestions) * 100).toFixed(1));
      const agg = chapterAgg.get(ch.id);

      const attempted = agg?.attempted || 0;
      const correct = agg?.correct || 0;
      const wrong = agg?.wrong || 0;
      const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
      const avgTimeSpent = attempted > 0 ? Math.round((agg?.totalTime || 0) / attempted) : 0;
      const idealTime =
        attempted > 0 ? Math.round((agg?.idealSum || 0) / attempted) : benchmark.idealStandardSec;
      const netMarks = Number(
        (correct * benchmark.posMarks - wrong * benchmark.negMarks).toFixed(1)
      );

      let status: ChapterRoiStatus = "UNTOUCHED";
      if (attempted === 0) {
        status = "UNTOUCHED";
      } else if (accuracy < 60) {
        status = "FIX_FIRST";
      } else if (attempted >= 2 && avgTimeSpent > idealTime * 1.2) {
        status = "SPEED_TRAP";
      } else if (attempted >= 2 && accuracy >= 75) {
        status = "MASTERED";
      } else {
        status = "BUILDING";
      }

      // Priority ranking pushes high-weightage + low-accuracy/high-negative-mark chapters first
      const priorityScore =
        status === "UNTOUCHED"
          ? examWeightagePct * 1.2
          : Number(
              (
                examWeightagePct * 2.5 +
                wrong * benchmark.negMarks * 4 +
                (100 - accuracy) * 0.5
              ).toFixed(1)
            );

      return {
        chapterId: ch.id,
        chapterName: ch.name,
        subjectId: ch.subjectId,
        subjectName: subjectNameMap.get(ch.subjectId) || "General",
        subjectColor: subjectColorMap.get(ch.subjectId) || "#3B82F6",
        bankQuestions,
        examWeightagePct,
        attempted,
        correct,
        wrong,
        accuracy,
        avgTimeSpent,
        idealTime,
        netMarks,
        status,
        priorityScore,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

function computeSectionalMatrix(
  meta: CachedPhaseMetadata,
  scopedLogs: any[],
  benchmark: ExamBenchmarkConfig,
  chapterRoi: ChapterRoiItem[]
): SectionalPerformanceItem[] {
  const { subjects } = meta;
  if (!subjects || subjects.length === 0) return [];

  const subjectLogsMap = new Map<string, any[]>();
  for (const s of subjects) {
    subjectLogsMap.set(s.id, []);
  }

  for (const log of scopedLogs) {
    const sId = log.question?.subjectId;
    if (sId && subjectLogsMap.has(sId)) {
      subjectLogsMap.get(sId)!.push(log);
    }
  }

  const subjectFirstChapterMap = new Map<string, string>();
  for (const ch of chapterRoi) {
    if (!subjectFirstChapterMap.has(ch.subjectId)) {
      subjectFirstChapterMap.set(ch.subjectId, ch.chapterId);
    }
  }

  const numSubjects = Math.max(1, subjects.length);
  const sectionalCutoff = Math.round(benchmark.cutoffMarks / numSubjects);
  const sectionalMaxMarks = Math.round(benchmark.maxMarks / numSubjects);

  return subjects.map((subj, idx) => {
    const logs = subjectLogsMap.get(subj.id) || [];
    const color = resolveSubjectColor(subj.name, idx);

    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    let totalTime = 0;

    for (const l of logs) {
      if (l.isCorrect || (l.studentAnswer !== null && l.studentAnswer !== "")) {
        attempted++;
        if (l.isCorrect) correct++;
        else wrong++;
      }
      totalTime += Math.max(0, l.timeSpent || 0);
    }

    const skipped = Math.max(0, logs.length - attempted);
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const grossScore = Number((correct * benchmark.posMarks).toFixed(1));
    const negativeMarksLost = Number((wrong * benchmark.negMarks).toFixed(1));
    const netScore = Number((grossScore - negativeMarksLost).toFixed(1));
    const avgTimeSec = attempted > 0 ? Math.round(totalTime / attempted) : 0;
    const cutoffCleared = attempted > 0 && netScore >= sectionalCutoff;

    let status: "STRONG" | "MODERATE" | "WEAK" | "UNATTEMPTED" = "UNATTEMPTED";
    if (attempted > 0) {
      if (accuracy >= 75) status = "STRONG";
      else if (accuracy >= 55) status = "MODERATE";
      else status = "WEAK";
    }

    const bankQuestions = subj._count?.questions || 0;

    return {
      subjectId: subj.id,
      subjectName: subj.name,
      subjectColor: color,
      bankQuestions,
      attempted,
      correct,
      wrong,
      skipped,
      accuracy,
      netScore,
      grossScore,
      negativeMarksLost,
      maxPossibleMarks: sectionalMaxMarks,
      avgTimeSec,
      cutoffScore: sectionalCutoff,
      cutoffCleared,
      status,
      firstChapterId: subjectFirstChapterMap.get(subj.id),
    };
  });
}

function buildScopeBundle(
  meta: CachedPhaseMetadata,
  scopedAttempts: RawAttemptRecord[],
  benchmark: ExamBenchmarkConfig,
  now: Date,
  scopeKind: "ALL" | "MOCK" | "DRILL" = "ALL"
): DeepScopeBundle {
  const subjectIds = new Set(meta.subjects.map((s) => s.id));
  const subjectNameMap = new Map(meta.subjects.map((s) => [s.id, s.name]));
  const chapterNameMap = new Map(meta.chapters.map((c) => [c.id, c.name]));

  // Scope telemetry strictly to questions belonging to the selected targetExam
  const scopedLogs = scopedAttempts.flatMap((a) =>
    a.telemetry.filter((t) => t.question?.subjectId && subjectIds.has(t.question.subjectId))
  );

  let totalAttempted = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalSkipped = 0;
  let totalTimeAttempted = 0;

  for (const t of scopedLogs) {
    const isAttempted = Boolean(
      t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== "")
    );
    if (!isAttempted) {
      totalSkipped++;
      continue;
    }
    totalAttempted++;
    totalTimeAttempted += t.timeSpent || 0;
    if (t.isCorrect) totalCorrect++;
    else totalWrong++;
  }

  const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const avgTimePerQ = totalAttempted > 0 ? Math.round(totalTimeAttempted / totalAttempted) : 0;
  const mockDivisor =
    scopeKind === "MOCK" && scopedAttempts.length > 1 ? scopedAttempts.length : 1;
  const grossEarnedMarks = Number(
    ((totalCorrect * benchmark.posMarks) / mockDivisor).toFixed(1)
  );
  const negativeMarksLost = Number(
    ((totalWrong * benchmark.negMarks) / mockDivisor).toFixed(1)
  );
  const netScore = Number((grossEarnedMarks - negativeMarksLost).toFixed(1));
  const maxAttemptedMarks = Number(
    ((totalAttempted * benchmark.posMarks) / mockDivisor).toFixed(1)
  );

  const pacingInputs = scopedLogs.map((t) => ({
    questionId: t.questionId,
    timeSpent: t.timeSpent,
    idealTime: t.question.idealTime || benchmark.idealStandardSec,
    isCorrect: t.isCorrect,
    studentAnswer: t.studentAnswer,
    answerSwaps: t.answerSwaps,
    visits: t.visits,
    isMarkedReview: t.isMarkedReview,
    question: {
      text:
        t.question.text.length > 110
          ? `${t.question.text.slice(0, 107)}...`
          : t.question.text,
      idealTime: t.question.idealTime || benchmark.idealStandardSec,
      subject: { name: subjectNameMap.get(t.question.subjectId) },
      chapter: { name: chapterNameMap.get(t.question.chapterId) },
    },
  }));

  const pacingReport =
    pacingInputs.length > 0
      ? generateCognitivePacingReport(pacingInputs, {
          positiveMarkWeight: benchmark.posMarks,
          negativeMarkWeight: benchmark.negMarks,
          maxQuestionsPerQuadrant: 40,
        })
      : null;

  // Projected & Normalized Exam Scale for Benchmark Comparisons ("Where You Stand")
  const pacingScore = pacingReport?.pacingScore ?? 70;
  let projectedScore = 0;
  if (totalAttempted >= 10) {
    const totalQuestionsInExam = Math.max(1, Math.round(benchmark.maxMarks / benchmark.posMarks));
    const expectedAccuracyRate = accuracy / 100;
    const pacingMultiplier = 0.8 + (pacingScore / 100) * 0.2;
    const estimatedAttemptRatio = Math.min(0.92, Math.max(0.55, totalAttempted / (totalAttempted + totalSkipped * 0.6)));
    const expectedAttemptedInPaper = totalQuestionsInExam * estimatedAttemptRatio;
    const rawProjected =
      expectedAttemptedInPaper *
      (expectedAccuracyRate * benchmark.posMarks - (1 - expectedAccuracyRate) * benchmark.negMarks) *
      pacingMultiplier;
    projectedScore = Math.max(0, Math.min(benchmark.maxMarks, Math.round(rawProjected)));
  }

  const normalizedYouMarks =
    totalAttempted > 0
      ? Number(
          Math.max(
            0,
            Math.min(
              benchmark.maxMarks,
              (Math.max(0, netScore) / Math.max(1, maxAttemptedMarks)) * benchmark.maxMarks
            )
          ).toFixed(1)
        )
      : 0;
  const avgBenchmarkMarks = Math.round(benchmark.cutoffMarks * 0.72);
  const topperBenchmarkMarks = Math.min(benchmark.maxMarks, Math.round(benchmark.maxMarks * 0.88));
  const scaleRatio = normalizedYouMarks / Math.max(1, benchmark.maxMarks);
  const estimatedPercentile =
    totalAttempted > 0
      ? Number(
          Math.min(99.6, Math.max(5.0, 100 / (1 + Math.exp(-8 * (scaleRatio - 0.48))))).toFixed(1)
        )
      : 0;

  const unlockableMarks = pacingReport
    ? Number(
        (
          pacingReport.netScoreImpact.marksLostToTimeSinks +
          pacingReport.netScoreImpact.negativeMarksFromRushedGuesses
        ).toFixed(1)
      )
    : negativeMarksLost;

  // Build clickable Recent Attempts History (up to last 10)
  const recentAttempts: AttemptHistoryItem[] = scopedAttempts.slice(0, 10).map((a) => {
    const logs = a.telemetry.filter(
      (t) => t.question?.subjectId && subjectIds.has(t.question.subjectId)
    );
    let attCount = 0;
    let corrCount = 0;
    let wrongCount = 0;
    let skipCount = 0;
    let timeSum = 0;
    const chapSet = new Set<string>();

    for (const t of logs) {
      if (t.question?.chapterId) chapSet.add(t.question.chapterId);
      const isAtt = Boolean(t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== ""));
      if (!isAtt) {
        skipCount++;
        continue;
      }
      attCount++;
      timeSum += t.timeSpent || 0;
      if (t.isCorrect) corrCount++;
      else wrongCount++;
    }

    const computedNet = Number(
      (corrCount * benchmark.posMarks - wrongCount * benchmark.negMarks).toFixed(1)
    );
    const attNet =
      typeof a.totalScore === "number" &&
      Number.isFinite(a.totalScore) &&
      logs.length === a.telemetry.length
        ? Number(a.totalScore.toFixed(1))
        : computedNet;
    const maxPossible = Number(
      (Math.max(1, attCount + skipCount) * benchmark.posMarks).toFixed(1)
    );
    const attPct = Math.max(0, Math.min(100, Math.round((Math.max(0, attNet) / maxPossible) * 100)));
    const attAcc = attCount > 0 ? Math.round((corrCount / attCount) * 100) : 0;
    const avgSec = attCount > 0 ? Math.round(timeSum / attCount) : 0;

    const singleChapId = chapSet.size === 1 ? Array.from(chapSet)[0] : null;
    const isDrill =
      classifyAttemptMode(a.examName) === "DRILL" ||
      (logs.length < 40 && chapSet.size <= 1);
    const displayTitle =
      isDrill && singleChapId && chapterNameMap.has(singleChapId)
        ? `${chapterNameMap.get(singleChapId)} Sprint`
        : a.examName;

    const dt = new Date(a.createdAt);
    const dateLabel = `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]}`;

    return {
      id: a.id,
      title: displayTitle,
      mode: isDrill ? "DRILL" : "MOCK",
      dateLabel,
      netScore: attNet,
      maxPossibleMarks: maxPossible,
      percentage: attPct,
      accuracy: attAcc,
      attempted: attCount,
      correct: corrCount,
      wrong: wrongCount,
      skipped: skipCount,
      avgTimeSec: avgSec,
    };
  });

  const chapterRoi = computeChapterRoi(meta, scopedLogs, benchmark);
  const sectionalMatrix = computeSectionalMatrix(meta, scopedLogs, benchmark, chapterRoi);

  // Compute Cold Truth Diagnostics: Wasted Time, Overtime Traps, Cutoff Delta
  let wastedTimeSeconds = 0;
  let overtimeQuestionsCount = 0;
  let swappedToWrongCount = 0;

  for (const t of scopedLogs) {
    const isAtt = Boolean(t.isCorrect || (t.studentAnswer !== null && t.studentAnswer !== ""));
    const timeSpent = t.timeSpent || 0;
    const ideal = t.question?.idealTime || benchmark.idealStandardSec || 60;
    if (isAtt && !t.isCorrect) {
      wastedTimeSeconds += timeSpent;
    }
    if (timeSpent > ideal * 1.5) {
      overtimeQuestionsCount++;
    }
    if ((t.answerSwaps || 0) > 0 && !t.isCorrect) {
      swappedToWrongCount++;
    }
  }

  const cutoffDelta = Number((netScore - benchmark.cutoffMarks).toFixed(1));
  const cutoffCleared = netScore >= benchmark.cutoffMarks;

  return {
    scoreTruth: {
      attemptsCount: scopedAttempts.length,
      totalAttempted,
      totalCorrect,
      totalWrong,
      totalSkipped,
      accuracy,
      avgTimePerQ,
      estimatedPercentile,
      grossEarnedMarks,
      negativeMarksLost,
      netScore,
      maxAttemptedMarks,
      projectedScore,
      normalizedYouMarks,
      avgBenchmarkMarks,
      cutoffMarks: benchmark.cutoffMarks,
      topperBenchmarkMarks,
      maxMarks: benchmark.maxMarks,
      posMarksPerQ: benchmark.posMarks,
      negMarksPerQ: benchmark.negMarks,
      unlockableMarks,
      wastedTimeSeconds,
      overtimeQuestionsCount,
      swappedToWrongCount,
      cutoffDelta,
      cutoffCleared,
    },
    recentAttempts,
    chapterRoi,
    difficultyLadder: computeDifficultyLadder(scopedLogs, benchmark),
    pacingReport,
    marksComparative: buildMarksComparativeForAttempts(meta, scopedAttempts, now),
    sectionalMatrix,
  };
}

/**
 * Computes ALL / MOCK / DRILL deep diagnostic bundles from a single attempt array.
 */
export function computeDeepAnalyticsBundles(
  meta: CachedPhaseMetadata,
  attempts: RawAttemptRecord[],
  targetExam: string
): DeepAnalyticsResponse {
  const benchmark = getExamBenchmark(targetExam);
  const now = new Date();

  const subjectIds = new Set(meta.subjects.map((s) => s.id));
  const examRelevantAttempts = attempts.filter((a) =>
    a.telemetry.some((t) => t.question?.subjectId && subjectIds.has(t.question.subjectId))
  );

  const resolveScope = (a: RawAttemptRecord): "MOCK" | "DRILL" => {
    if (classifyAttemptMode(a.examName) === "DRILL") return "DRILL";
    const lower = (a.examName || "").toLowerCase();
    const isExplicitFull = lower.includes("full") || lower.includes("shift") || lower.includes("paper");
    if (!isExplicitFull && a.telemetry.length < 40) {
      const uniqueChapters = new Set(a.telemetry.map((t) => t.question?.chapterId).filter(Boolean));
      if (uniqueChapters.size <= 1) return "DRILL";
    }
    return "MOCK";
  };

  const mockAttempts = examRelevantAttempts.filter((a) => resolveScope(a) === "MOCK");
  const drillAttempts = examRelevantAttempts.filter((a) => resolveScope(a) === "DRILL");

  const allBundle = buildScopeBundle(meta, examRelevantAttempts, benchmark, now, "ALL");
  const mockBundle = buildScopeBundle(meta, mockAttempts, benchmark, now, "MOCK");
  const drillBundle = buildScopeBundle(meta, drillAttempts, benchmark, now, "DRILL");

  return {
    success: true,
    hasData:
      examRelevantAttempts.length > 0 ||
      allBundle.marksComparative.overall.totalBankQuestions > 0,
    targetExam: meta.phaseName || targetExam,
    countsByScope: {
      ALL: examRelevantAttempts.length,
      MOCK: mockAttempts.length,
      DRILL: drillAttempts.length,
    },
    scopes: {
      ALL: allBundle,
      MOCK: mockBundle,
      DRILL: drillBundle,
    },
  };
}
