export interface ExamBenchmarkConfig {
  posMarks: number;
  negMarks: number;
  maxMarks: number;
  cutoffMarks: number;
  idealStandardSec: number;
}

const BENCHMARK_RULES: Array<{ match: string[]; config: ExamBenchmarkConfig }> = [
  {
    match: ["cbse", "icse", "isc", "board", "class 10", "class 12"],
    config: { posMarks: 1, negMarks: 0, maxMarks: 80, cutoffMarks: 70, idealStandardSec: 90 },
  },
  {
    match: ["neet"],
    config: { posMarks: 4, negMarks: 1, maxMarks: 720, cutoffMarks: 615, idealStandardSec: 55 },
  },
  {
    match: ["jee advanced"],
    config: { posMarks: 4, negMarks: 1, maxMarks: 360, cutoffMarks: 145, idealStandardSec: 120 },
  },
  {
    match: ["jee"],
    config: { posMarks: 4, negMarks: 1, maxMarks: 300, cutoffMarks: 165, idealStandardSec: 105 },
  },
  {
    match: ["bitsat"],
    config: { posMarks: 3, negMarks: 1, maxMarks: 390, cutoffMarks: 265, idealStandardSec: 65 },
  },
  {
    match: ["gate"],
    config: { posMarks: 2, negMarks: 0.66, maxMarks: 100, cutoffMarks: 52, idealStandardSec: 135 },
  },
  {
    match: ["tier 2", "tier-2"],
    config: { posMarks: 3, negMarks: 1, maxMarks: 390, cutoffMarks: 295, idealStandardSec: 55 },
  },
  {
    match: ["mts"],
    config: { posMarks: 3, negMarks: 1, maxMarks: 270, cutoffMarks: 210, idealStandardSec: 45 },
  },
  {
    match: ["gd constable", "ssc gd"],
    config: { posMarks: 2, negMarks: 0.25, maxMarks: 160, cutoffMarks: 124, idealStandardSec: 40 },
  },
  {
    match: ["ibps", "sbi", "rbi", "clerk", "po"],
    config: { posMarks: 1, negMarks: 0.25, maxMarks: 100, cutoffMarks: 68, idealStandardSec: 36 },
  },
  {
    match: ["rrb", "ntpc", "alp", "group d", "railway"],
    config: { posMarks: 1, negMarks: 1 / 3, maxMarks: 100, cutoffMarks: 76, idealStandardSec: 45 },
  },
  {
    match: ["upsc", "uppsc", "bpsc", "mpsc", "rpsc"],
    config: { posMarks: 2, negMarks: 0.66, maxMarks: 200, cutoffMarks: 98, idealStandardSec: 65 },
  },
];

const DEFAULT_BENCHMARK: ExamBenchmarkConfig = {
  posMarks: 2,
  negMarks: 0.5,
  maxMarks: 200,
  cutoffMarks: 142,
  idealStandardSec: 36,
};

/**
 * Returns official marking scheme and cutoff benchmark for a target exam.
 */
export function getExamBenchmark(examName: string): ExamBenchmarkConfig {
  const lower = (examName || "").toLowerCase();
  for (const rule of BENCHMARK_RULES) {
    if (rule.match.some((token) => lower.includes(token))) {
      return rule.config;
    }
  }
  return DEFAULT_BENCHMARK;
}

/**
 * Distinguishes timed full/sectional mock papers from focused chapter drills.
 */
export function classifyAttemptMode(examName: string): "MOCK" | "DRILL" {
  const lower = (examName || "").toLowerCase();
  if (
    lower.includes("drill") ||
    lower.includes("chapter") ||
    lower.includes("sprint") ||
    lower.includes("practice") ||
    lower.includes("re-attempt") ||
    lower.includes("revision")
  ) {
    return "DRILL";
  }
  return "MOCK";
}
