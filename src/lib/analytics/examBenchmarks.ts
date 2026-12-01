export interface ExamBenchmarkConfig {
  posMarks: number;
  negMarks: number;
  maxMarks: number;
  cutoffMarks: number;
  idealStandardSec: number;
  durationMinutes: number;
}

const BENCHMARK_RULES: Array<{
  match: (lower: string) => boolean;
  config: ExamBenchmarkConfig | ((lower: string) => ExamBenchmarkConfig);
}> = [
  {
    match: (l) =>
      ["cbse", "icse", "isc", "board", "class 10", "class 12"].some((t) =>
        l.includes(t)
      ),
    config: {
      posMarks: 1,
      negMarks: 0,
      maxMarks: 80,
      cutoffMarks: 70,
      idealStandardSec: 90,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("neet"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 720,
      cutoffMarks: 615,
      idealStandardSec: 55,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("jee advanced"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 360,
      cutoffMarks: 145,
      idealStandardSec: 120,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("jee"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 300,
      cutoffMarks: 165,
      idealStandardSec: 105,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("bitsat"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 390,
      cutoffMarks: 265,
      idealStandardSec: 65,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("gate"),
    config: {
      posMarks: 2,
      negMarks: 0.66,
      maxMarks: 100,
      cutoffMarks: 52,
      idealStandardSec: 135,
      durationMinutes: 180,
    },
  },
  {
    match: (l) => l.includes("nda"),
    config: {
      posMarks: 2.5,
      negMarks: 0.83,
      maxMarks: 300,
      cutoffMarks: 140,
      idealStandardSec: 75,
      durationMinutes: 150,
    },
  },
  {
    match: (l) => l.includes("cpo"),
    config: {
      posMarks: 1,
      negMarks: 0.25,
      maxMarks: 200,
      cutoffMarks: 135,
      idealStandardSec: 36,
      durationMinutes: 120,
    },
  },
  {
    match: (l) => l.includes("stenographer"),
    config: {
      posMarks: 1,
      negMarks: 0.25,
      maxMarks: 200,
      cutoffMarks: 145,
      idealStandardSec: 36,
      durationMinutes: 120,
    },
  },
  {
    match: (l) => l.includes("tier 2") || l.includes("tier-2"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 390,
      cutoffMarks: 295,
      idealStandardSec: 55,
      durationMinutes: 150,
    },
  },
  {
    match: (l) => l.includes("mts"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 270,
      cutoffMarks: 210,
      idealStandardSec: 45,
      durationMinutes: 90,
    },
  },
  {
    match: (l) => l.includes("gd constable") || l.includes("ssc gd"),
    config: {
      posMarks: 2,
      negMarks: 0.25,
      maxMarks: 160,
      cutoffMarks: 124,
      idealStandardSec: 40,
      durationMinutes: 60,
    },
  },
  {
    match: (l) => l.includes("rrb po") || l.includes("rrb clerk"),
    config: (l) => ({
      posMarks: 1,
      negMarks: 0.25,
      maxMarks: l.includes("mains") ? 200 : 80,
      cutoffMarks: l.includes("mains") ? 115 : 58,
      idealStandardSec: 34,
      durationMinutes: l.includes("mains") ? 120 : 45,
    }),
  },
  {
    match: (l) =>
      ["ibps", "sbi", "rbi", "clerk"].some((t) => l.includes(t)) ||
      /\bpo\b/.test(l),
    config: (l) => ({
      posMarks: 1,
      negMarks: 0.25,
      maxMarks: l.includes("mains") ? 200 : 100,
      cutoffMarks: l.includes("mains") ? 105 : 68,
      idealStandardSec: 36,
      durationMinutes: l.includes("mains") ? 180 : 60,
    }),
  },
  {
    match: (l) =>
      ["rrb", "ntpc", "alp", "group d", "railway"].some((t) => l.includes(t)),
    config: (l) => ({
      posMarks: 1,
      negMarks: 1 / 3,
      maxMarks: 100,
      cutoffMarks: 76,
      idealStandardSec: 45,
      durationMinutes: l.includes("alp") && l.includes("cbt 1") ? 60 : 90,
    }),
  },
  {
    match: (l) =>
      ["upsc", "uppsc", "bpsc", "mpsc", "rpsc"].some((t) => l.includes(t)),
    config: {
      posMarks: 2,
      negMarks: 0.66,
      maxMarks: 200,
      cutoffMarks: 98,
      idealStandardSec: 65,
      durationMinutes: 120,
    },
  },
];

const DEFAULT_BENCHMARK: ExamBenchmarkConfig = {
  posMarks: 2,
  negMarks: 0.5,
  maxMarks: 200,
  cutoffMarks: 142,
  idealStandardSec: 36,
  durationMinutes: 60,
};

/**
 * Returns official marking scheme, duration, and cutoff benchmark for a target exam.
 */
export function getExamBenchmark(examName: string): ExamBenchmarkConfig {
  const lower = (examName || "").toLowerCase();
  for (const rule of BENCHMARK_RULES) {
    if (rule.match(lower)) {
      return typeof rule.config === "function" ? rule.config(lower) : rule.config;
    }
  }
  return DEFAULT_BENCHMARK;
}

/**
 * Returns the official exam duration in minutes (with sensible scaling for short custom mocks).
 */
export function getOfficialExamDurationMinutes(
  examName: string,
  questionCount?: number
): number {
  const config = getExamBenchmark(examName);
  if (questionCount && questionCount > 0 && questionCount <= 35) {
    return Math.max(15, Math.round((questionCount * config.idealStandardSec) / 60));
  }
  return config.durationMinutes;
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
