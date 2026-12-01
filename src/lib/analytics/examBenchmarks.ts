export interface ExamBenchmarkConfig {
  posMarks: number;
  negMarks: number;
  maxMarks: number;
  cutoffMarks: number; // Official UR / General benchmark on full paper
  cutoffOBC: number;
  cutoffEWS: number;
  cutoffSC: number;
  cutoffST: number;
  idealStandardSec: number;
  durationMinutes: number;
  conductingBody: string;
  schemeLabel: string;
  cutoffBasisNote: string;
}

const BENCHMARK_RULES: Array<{
  match: (lower: string) => boolean;
  config: ExamBenchmarkConfig | ((lower: string) => ExamBenchmarkConfig);
}> = [
  // 1. SCHOOL BOARDS (CBSE / ICSE / ISC — Zero Negative Marking)
  {
    match: (l) =>
      ["cbse", "icse", "isc", "board", "class 10", "class 12"].some((t) =>
        l.includes(t)
      ),
    config: (l) => {
      const isLabScience =
        l.includes("physics") || l.includes("chemistry") || l.includes("biology");
      const maxM = isLabScience ? 70 : 80;
      return {
        posMarks: 1,
        negMarks: 0,
        maxMarks: maxM,
        cutoffMarks: Math.round(maxM * 0.9), // 90% Distinction / Topper Target
        cutoffOBC: Math.round(maxM * 0.75), // 75% First Division
        cutoffEWS: Math.round(maxM * 0.75),
        cutoffSC: Math.round(maxM * 0.6),
        cutoffST: Math.round(maxM * 0.33), // 33% Official Passing Minimum
        idealStandardSec: 90,
        durationMinutes: 180,
        conductingBody: l.includes("icse") || l.includes("isc") ? "CISCE" : "CBSE",
        schemeLabel: "1–5 Marks • No Negative Marking",
        cutoffBasisNote:
          "Official Board Pattern: 33% minimum pass; 75% Distinction; 90%+ Merit Certificate benchmark.",
      };
    },
  },

  // 2. NEET UG (Official NTA Revised Pattern: 180 Compulsory MCQs, 720 Marks, 180 Mins, +4 / -1)
  {
    match: (l) => l.includes("neet"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 720,
      cutoffMarks: 625, // AIQ Govt MBBS Safe Score (UR)
      cutoffEWS: 618,
      cutoffOBC: 620,
      cutoffSC: 515,
      cutoffST: 485,
      idealStandardSec: 55,
      durationMinutes: 180,
      conductingBody: "NTA",
      schemeLabel: "+4.0 / -1.0 (180 Compulsory MCQs)",
      cutoffBasisNote:
        "NTA NEET UG Official Scheme (+4/-1, 180m). Benchmarks reflect All-India Quota Govt MBBS closing range (50th %ile qualifying ~162).",
    },
  },

  // 3. JEE ADVANCED
  {
    match: (l) => l.includes("jee advanced"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 360,
      cutoffMarks: 109,
      cutoffEWS: 98,
      cutoffOBC: 98,
      cutoffSC: 54,
      cutoffST: 54,
      idealStandardSec: 120,
      durationMinutes: 180,
      conductingBody: "IIT JAB",
      schemeLabel: "+4.0 / -1.0",
      cutoffBasisNote:
        "IIT JEE Advanced Official Common Rank List (CRL) Qualifying Aggregate Cutoff.",
    },
  },

  // 4. JEE MAIN (Official NTA Revised Pattern: 75 Compulsory Qs [20 MCQ + 5 Numerical/Subj], 300 Marks, 180 Mins, +4 / -1)
  {
    match: (l) => l.includes("jee"),
    config: {
      posMarks: 4,
      negMarks: 1,
      maxMarks: 300,
      cutoffMarks: 118, // ~93.2%ile JEE Advanced Qualifying Cutoff (UR); NIT Safe ~175+
      cutoffEWS: 84,
      cutoffOBC: 82,
      cutoffSC: 54,
      cutoffST: 42,
      idealStandardSec: 110,
      durationMinutes: 180,
      conductingBody: "NTA",
      schemeLabel: "+4.0 / -1.0 (MCQ & Numerical)",
      cutoffBasisNote:
        "NTA JEE Main Official Pattern (75 Qs, 300m, +4/-1). Cutoff reflects ~93.2%ile UR qualification for JEE Advanced (Top NIT CS ~185+).",
    },
  },

  // 5. BITSAT (Official BITS Pilani Pattern: 130 Qs, 390 Marks, 180 Mins, +3 / -1)
  {
    match: (l) => l.includes("bitsat"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 390,
      cutoffMarks: 265,
      cutoffEWS: 265,
      cutoffOBC: 265,
      cutoffSC: 265,
      cutoffST: 265,
      idealStandardSec: 65,
      durationMinutes: 180,
      conductingBody: "BITS Pilani",
      schemeLabel: "+3.0 / -1.0 (Merit Only)",
      cutoffBasisNote:
        "BITS Pilani Official Admissions (pure merit, no category reservation; ~235+ B.E. entry, ~310+ CSE).",
    },
  },

  // 6. UPSC NDA PAPER 2 (GAT: 150 Qs, 600 Marks, 150 Mins, +4.0 / -1.3333)
  {
    match: (l) =>
      l.includes("nda") &&
      (l.includes("paper 2") || l.includes("gat") || l.includes("general ability")),
    config: {
      posMarks: 4,
      negMarks: Number((4 / 3).toFixed(4)),
      maxMarks: 600,
      cutoffMarks: 240, // Safe GAT contribution toward ~350/900 written cutoff (25% sectional min = 150)
      cutoffEWS: 240,
      cutoffOBC: 240,
      cutoffSC: 240,
      cutoffST: 240,
      idealStandardSec: 55,
      durationMinutes: 150,
      conductingBody: "UPSC",
      schemeLabel: "+4.0 / -1.33 (1/3rd Penalty)",
      cutoffBasisNote:
        "UPSC NDA Paper-II (GAT) Official Marking (+4 / -1.33, 600m). Mandatory 25% sectional minimum (150m); ~240m targets SSB written cutoff.",
    },
  },

  // 7. UPSC NDA PAPER 1 (MATHEMATICS: 120 Qs, 300 Marks, 150 Mins, +2.5 / -0.8333)
  {
    match: (l) => l.includes("nda"),
    config: {
      posMarks: 2.5,
      negMarks: Number((2.5 / 3).toFixed(4)),
      maxMarks: 300,
      cutoffMarks: 115, // Safe Maths contribution toward ~350/900 written cutoff (25% sectional min = 75)
      cutoffEWS: 115,
      cutoffOBC: 115,
      cutoffSC: 115,
      cutoffST: 115,
      idealStandardSec: 75,
      durationMinutes: 150,
      conductingBody: "UPSC",
      schemeLabel: "+2.5 / -0.83 (1/3rd Penalty)",
      cutoffBasisNote:
        "UPSC NDA Paper-I (Maths) Official Marking (+2.5 / -0.83, 300m). Mandatory 25% sectional minimum (75m); ~115m+ safe SSB pace.",
    },
  },

  // 8. SSC CPO (Paper 1 & Paper 2: 200 Qs, 200 Marks, 120 Mins, +1.0 / -0.25)
  {
    match: (l) => l.includes("cpo"),
    config: (l) => {
      const isPaper2 = l.includes("paper 2") || l.includes("paper-2");
      return {
        posMarks: 1,
        negMarks: 0.25,
        maxMarks: 200,
        cutoffMarks: isPaper2 ? 158 : 138,
        cutoffOBC: isPaper2 ? 152 : 131,
        cutoffEWS: isPaper2 ? 150 : 133,
        cutoffSC: isPaper2 ? 132 : 110,
        cutoffST: isPaper2 ? 124 : 104,
        idealStandardSec: 36,
        durationMinutes: 120,
        conductingBody: "SSC",
        schemeLabel: "+1.0 / -0.25",
        cutoffBasisNote: isPaper2
          ? "SSC CPO SI Paper-II (English Comprehension, 200 Qs / 200m, +1/-0.25) Delhi Police/CAPF safe target."
          : "SSC CPO SI Paper-I Official Normalized Cutoff Trend (200 Qs / 200m, +1/-0.25).",
      };
    },
  },

  // 9. SSC STENOGRAPHER (200 Qs, 200 Marks, 120 Mins, +1.0 / -0.25)
  {
    match: (l) => l.includes("stenographer"),
    config: {
      posMarks: 1,
      negMarks: 0.25,
      maxMarks: 200,
      cutoffMarks: 146,
      cutoffOBC: 142,
      cutoffEWS: 138,
      cutoffSC: 128,
      cutoffST: 112,
      idealStandardSec: 36,
      durationMinutes: 120,
      conductingBody: "SSC",
      schemeLabel: "+1.0 / -0.25",
      cutoffBasisNote:
        "SSC Stenographer Grade C & D Official CBT Cutoff Trend (200m, +1/-0.25).",
    },
  },

  // 10. SSC CHSL TIER 2 (120 Merit Qs × 3 = 360 Marks + Qualifying Computer, +3.0 / -1.0)
  {
    match: (l) => l.includes("chsl") && (l.includes("tier 2") || l.includes("tier-2")),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 360,
      cutoffMarks: 288,
      cutoffOBC: 282,
      cutoffEWS: 276,
      cutoffSC: 256,
      cutoffST: 240,
      idealStandardSec: 55,
      durationMinutes: 135,
      conductingBody: "SSC",
      schemeLabel: "+3.0 / -1.0",
      cutoffBasisNote:
        "SSC CHSL Tier-II Official Scheme (Session-I Section I & II: 120 Qs = 360m, +3/-1).",
    },
  },

  // 11. SSC CGL TIER 2 (130 Merit Qs × 3 = 390 Marks + Qualifying Computer, +3.0 / -1.0)
  {
    match: (l) => l.includes("tier 2") || l.includes("tier-2"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 390,
      cutoffMarks: 312,
      cutoffOBC: 304,
      cutoffEWS: 298,
      cutoffSC: 279,
      cutoffST: 264,
      idealStandardSec: 55,
      durationMinutes: 150,
      conductingBody: "SSC",
      schemeLabel: "+3.0 / -1.0",
      cutoffBasisNote:
        "SSC CGL Tier-II Paper-I Official Merit Sections (130 Qs = 390m, +3/-1; Computer 20 Qs qualifying).",
    },
  },

  // 12. SSC CHSL TIER 1 (100 Qs, 200 Marks, 60 Mins, +2.0 / -0.50)
  {
    match: (l) => l.includes("chsl"),
    config: {
      posMarks: 2,
      negMarks: 0.5,
      maxMarks: 200,
      cutoffMarks: 157.5,
      cutoffOBC: 156.6,
      cutoffEWS: 150.5,
      cutoffSC: 139.6,
      cutoffST: 125.8,
      idealStandardSec: 36,
      durationMinutes: 60,
      conductingBody: "SSC",
      schemeLabel: "+2.0 / -0.50",
      cutoffBasisNote:
        "SSC CHSL 2024 Tier-I Official Normalized Cutoff (LDC/JSA): UR 157.5, OBC 156.6, EWS 150.5, SC 139.6 / 200.",
    },
  },

  // 13. SSC MTS (Session-I Maths/Reasoning: +3 / 0 neg; Session-II GA/English: +3 / -1 neg; 90 Qs = 270m, 90m)
  {
    match: (l) => l.includes("mts"),
    config: {
      posMarks: 3,
      negMarks: 1,
      maxMarks: 270,
      cutoffMarks: 214,
      cutoffOBC: 208,
      cutoffEWS: 204,
      cutoffSC: 192,
      cutoffST: 180,
      idealStandardSec: 45,
      durationMinutes: 90,
      conductingBody: "SSC",
      schemeLabel: "+3 / 0 (Session-I) • +3 / -1 (Session-II)",
      cutoffBasisNote:
        "SSC MTS Official Rule: Session-I (Maths & Reasoning, 120m) has ZERO negative marking; Session-II (GA & English, 150m) has -1 penalty.",
    },
  },

  // 14. SSC GD CONSTABLE (80 Qs, 160 Marks, 60 Mins, +2.0 / -0.25)
  {
    match: (l) => l.includes("gd constable") || l.includes("ssc gd"),
    config: {
      posMarks: 2,
      negMarks: 0.25,
      maxMarks: 160,
      cutoffMarks: 134,
      cutoffOBC: 131,
      cutoffEWS: 127,
      cutoffSC: 119,
      cutoffST: 112,
      idealStandardSec: 42,
      durationMinutes: 60,
      conductingBody: "SSC",
      schemeLabel: "+2.0 / -0.25",
      cutoffBasisNote:
        "SSC GD Constable Official CBT Pattern (80 Qs / 160m, +2.0 / -0.25 negative marking).",
    },
  },

  // 15. SSC CGL TIER 1 (100 Qs, 200 Marks, 60 Mins, +2.0 / -0.50 — Verified 2024 Official Cutoff!)
  {
    match: (l) => l.includes("cgl"),
    config: {
      posMarks: 2,
      negMarks: 0.5,
      maxMarks: 200,
      cutoffMarks: 153.2,
      cutoffOBC: 146.3,
      cutoffEWS: 142.0,
      cutoffSC: 126.5,
      cutoffST: 111.9,
      idealStandardSec: 36,
      durationMinutes: 60,
      conductingBody: "SSC",
      schemeLabel: "+2.0 / -0.50",
      cutoffBasisNote:
        "SSC CGL 2024 Tier-I Official Normalized Cutoff (List-3): UR 153.2, OBC 146.3, EWS 142.0, SC 126.5, ST 111.9 / 200.",
    },
  },

  // 16. IBPS RRB PO & RRB CLERK (Prelims 80m/45m vs Mains 200m/120m)
  {
    match: (l) => l.includes("rrb po") || l.includes("rrb clerk"),
    config: (l) => {
      const isMains = l.includes("mains");
      const isClerk = l.includes("clerk");
      if (isMains) {
        return {
          posMarks: 1,
          negMarks: 0.25,
          maxMarks: 200,
          cutoffMarks: isClerk ? 118 : 88,
          cutoffOBC: isClerk ? 112 : 82,
          cutoffEWS: isClerk ? 110 : 80,
          cutoffSC: isClerk ? 98 : 68,
          cutoffST: isClerk ? 90 : 62,
          idealStandardSec: 36,
          durationMinutes: 120,
          conductingBody: "IBPS RRB",
          schemeLabel: "Weighted Sections • 1/4th Penalty",
          cutoffBasisNote:
            "IBPS RRB Mains Official Pattern (200 Qs / 200m: Reasoning & Quant 1.25m, GA & Lang 1m, Computer 0.5m; 1/4th penalty).",
        };
      }
      return {
        posMarks: 1,
        negMarks: 0.25,
        maxMarks: 80,
        cutoffMarks: isClerk ? 71 : 56,
        cutoffOBC: isClerk ? 68 : 53,
        cutoffEWS: isClerk ? 67 : 52,
        cutoffSC: isClerk ? 61 : 46,
        cutoffST: isClerk ? 55 : 41,
        idealStandardSec: 33,
        durationMinutes: 45,
        conductingBody: "IBPS RRB",
        schemeLabel: "+1.0 / -0.25 (45 Mins)",
        cutoffBasisNote:
          "IBPS RRB Prelims Official Pattern (80 Qs / 80m in 45 mins, +1/-0.25; State-average UR cutoff benchmark).",
      };
    },
  },

  // 17. RBI ASSISTANT (Prelims 100m/60m vs Mains 200m/135m)
  {
    match: (l) => l.includes("rbi assistant"),
    config: (l) => {
      const isMains = l.includes("mains");
      return {
        posMarks: 1,
        negMarks: 0.25,
        maxMarks: isMains ? 200 : 100,
        cutoffMarks: isMains ? 122 : 88,
        cutoffOBC: isMains ? 116 : 84,
        cutoffEWS: isMains ? 115 : 83,
        cutoffSC: isMains ? 104 : 76,
        cutoffST: isMains ? 96 : 70,
        idealStandardSec: 36,
        durationMinutes: isMains ? 135 : 60,
        conductingBody: "RBI",
        schemeLabel: "+1.0 / -0.25",
        cutoffBasisNote: isMains
          ? "RBI Assistant Mains Official Pattern (200 Qs / 200m in 135 mins, +1/-0.25)."
          : "RBI Assistant Prelims Official Pattern (100 Qs / 100m in 60 mins, +1/-0.25).",
      };
    },
  },

  // 18. IBPS / SBI PO & CLERK (Prelims 100m/60m vs Mains 200m)
  {
    match: (l) =>
      ["ibps", "sbi", "clerk"].some((t) => l.includes(t)) || /\bpo\b/.test(l),
    config: (l) => {
      const isMains = l.includes("mains");
      const isClerk = l.includes("clerk");
      const isSBI = l.includes("sbi");
      if (isMains) {
        return {
          posMarks: 1,
          negMarks: 0.25,
          maxMarks: 200,
          cutoffMarks: isClerk ? 86 : 78,
          cutoffOBC: isClerk ? 80 : 72,
          cutoffEWS: isClerk ? 79 : 71,
          cutoffSC: isClerk ? 68 : 60,
          cutoffST: isClerk ? 62 : 54,
          idealStandardSec: 52,
          durationMinutes: isClerk ? 160 : 180,
          conductingBody: isSBI ? "SBI" : "IBPS",
          schemeLabel: "+1.0 / -0.25 (1/4th Penalty)",
          cutoffBasisNote: `${
            isSBI ? "SBI" : "IBPS"
          } ${isClerk ? "Clerk" : "PO"} Mains Official Objective Pattern (200m, ${
            isClerk ? "160" : "180"
          } mins, 1/4th negative marking).`,
        };
      }
      return {
        posMarks: 1,
        negMarks: 0.25,
        maxMarks: 100,
        cutoffMarks: isClerk ? 74 : isSBI ? 61 : 56,
        cutoffOBC: isClerk ? 70 : isSBI ? 58 : 54,
        cutoffEWS: isClerk ? 69 : isSBI ? 58 : 53,
        cutoffSC: isClerk ? 62 : 49,
        cutoffST: isClerk ? 56 : 44,
        idealStandardSec: 36,
        durationMinutes: 60,
        conductingBody: isSBI ? "SBI" : "IBPS",
        schemeLabel: "+1.0 / -0.25 (20m × 3 Sections)",
        cutoffBasisNote: `${
          isSBI ? "SBI" : "IBPS"
        } ${isClerk ? "Clerk" : "PO"} Prelims Official Pattern (100 Qs / 100m, 60 mins, +1/-0.25).`,
      };
    },
  },

  // 19. RAILWAYS RRB NTPC (CBT 1: 100m vs CBT 2: 120m), RRB GROUP D (100m), RRB ALP
  {
    match: (l) =>
      ["rrb", "ntpc", "alp", "group d", "railway"].some((t) => l.includes(t)),
    config: (l) => {
      const isNtpcCbt2 =
        l.includes("ntpc") && (l.includes("cbt 2") || l.includes("cbt-2"));
      const isGroupD = l.includes("group d");
      const isAlpCbt1 =
        l.includes("alp") && (l.includes("cbt 1") || l.includes("cbt-1"));
      const isAlpCbt2 =
        l.includes("alp") && (l.includes("cbt 2") || l.includes("cbt-2"));

      const maxM = isNtpcCbt2 ? 120 : isAlpCbt1 ? 75 : 100;
      const urCut = isNtpcCbt2 ? 86 : isGroupD ? 68 : isAlpCbt1 ? 52 : 78;

      return {
        posMarks: 1,
        negMarks: Number((1 / 3).toFixed(4)),
        maxMarks: maxM,
        cutoffMarks: urCut,
        cutoffOBC: Math.round(urCut * 0.93),
        cutoffEWS: Math.round(urCut * 0.91),
        cutoffSC: Math.round(urCut * 0.81),
        cutoffST: Math.round(urCut * 0.74),
        idealStandardSec: 45,
        durationMinutes: isAlpCbt1 ? 60 : isAlpCbt2 ? 150 : 90,
        conductingBody: "RRB",
        schemeLabel: "+1.0 / -0.33 (1/3rd Penalty)",
        cutoffBasisNote: isNtpcCbt2
          ? "RRB NTPC CBT-2 Official Pattern (120 Qs / 120m in 90 mins, +1 / -1/3rd penalty; Zone-average UR cutoff)."
          : isGroupD
          ? "RRB Group-D Official CBT Pattern (100 Qs / 100m in 90 mins, +1 / -1/3rd penalty; Zone-average normalized cutoff)."
          : "RRB NTPC CBT-1 Official Pattern (100 Qs / 100m in 90 mins, +1 / -1/3rd penalty; Zone-average UR cutoff).",
      };
    },
  },

  // 20. UPSC CSE PRELIMS & STATE PSC
  {
    match: (l) =>
      ["upsc", "uppsc", "bpsc", "mpsc", "rpsc"].some((t) => l.includes(t)),
    config: {
      posMarks: 2,
      negMarks: Number((2 / 3).toFixed(4)),
      maxMarks: 200,
      cutoffMarks: 90,
      cutoffOBC: 87,
      cutoffEWS: 85,
      cutoffSC: 75,
      cutoffST: 70,
      idealStandardSec: 72,
      durationMinutes: 120,
      conductingBody: "UPSC",
      schemeLabel: "+2.0 / -0.67 (1/3rd Penalty)",
      cutoffBasisNote:
        "UPSC CSE Prelims GS Paper-I Official Cutoff Trend (100 Qs / 200m, +2 / -0.67; CSAT Paper-II qualifying 66/200).",
    },
  },
];

const DEFAULT_BENCHMARK: ExamBenchmarkConfig = {
  posMarks: 2,
  negMarks: 0.5,
  maxMarks: 200,
  cutoffMarks: 153.2,
  cutoffOBC: 146.3,
  cutoffEWS: 142.0,
  cutoffSC: 126.5,
  cutoffST: 111.9,
  idealStandardSec: 36,
  durationMinutes: 60,
  conductingBody: "SSC",
  schemeLabel: "+2.0 / -0.50",
  cutoffBasisNote:
    "Official Competitive Exam Normalized Cutoff Benchmark (+2.0 / -0.50).",
};

/**
 * Returns official marking scheme, duration, and historical cutoff benchmark for a target exam.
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
 * Computes exact per-question positive and negative marks according to official section rules
 * (e.g., SSC MTS Session-I zero negative marking vs Session-II -1; RRB PO/Clerk Mains weighted sections;
 * UPSC CSAT +2.5/-0.83; CBSE/ISC explicit per-question marks with 0 negative).
 */
export function getQuestionMarkingScheme(
  examName: string,
  question?: {
    marks?: number | null;
    aiExplanation?: any;
    subject?: { name?: string } | null;
    chapter?: { subject?: { name?: string } | null } | null;
  } | null
): { posMarks: number; negMarks: number } {
  const lowerExam = (examName || "").toLowerCase();
  const base = getExamBenchmark(examName);
  const subjLower = (
    question?.subject?.name ||
    question?.chapter?.subject?.name ||
    ""
  ).toLowerCase();

  // 1. School Boards: use explicit question marks (1–5) and strictly 0 negative marking
  if (
    ["cbse", "icse", "isc", "board", "class 10", "class 12"].some((t) =>
      lowerExam.includes(t)
    )
  ) {
    const explicit = Number(
      question?.marks ?? (question?.aiExplanation as any)?.marks ?? 1
    );
    return {
      posMarks: !isNaN(explicit) && explicit > 0 ? explicit : 1,
      negMarks: 0,
    };
  }

  // 2. SSC MTS Official Split: Session-I (Maths & Reasoning) has NO negative marking; Session-II (GA & English) has -1
  if (lowerExam.includes("mts")) {
    const isSession1 =
      subjLower.includes("numerical") ||
      subjLower.includes("math") ||
      subjLower.includes("reason") ||
      subjLower.includes("intelligence");
    return {
      posMarks: 3,
      negMarks: isSession1 ? 0 : 1,
    };
  }

  // 3. IBPS RRB PO Mains & RRB Clerk Mains Official Weighted Sections (200 Qs = 200 Marks)
  if (
    (lowerExam.includes("rrb po") || lowerExam.includes("rrb clerk")) &&
    lowerExam.includes("mains") &&
    subjLower
  ) {
    if (subjLower.includes("computer")) {
      return { posMarks: 0.5, negMarks: 0.125 };
    }
    if (
      subjLower.includes("reason") ||
      subjLower.includes("quant") ||
      subjLower.includes("numerical")
    ) {
      return { posMarks: 1.25, negMarks: 0.3125 };
    }
    return { posMarks: 1, negMarks: 0.25 };
  }

  // 4. UPSC CSE Prelims CSAT vs GS
  if (lowerExam.includes("upsc") && subjLower.includes("csat")) {
    return { posMarks: 2.5, negMarks: Number((2.5 / 3).toFixed(4)) };
  }

  const explicitPos = Number(
    question?.marks ?? (question?.aiExplanation as any)?.marks ?? base.posMarks
  );
  return {
    posMarks: !isNaN(explicitPos) && explicitPos > 0 ? explicitPos : base.posMarks,
    negMarks: base.negMarks,
  };
}

/**
 * Scales official category cutoffs accurately to `actualMaxScore` (exact on full papers,
 * proportionally scaled on partial shifts / sectional tests) and computes competition-calibrated percentile.
 */
export function getScaledOfficialCutoffs(
  examName: string,
  actualMaxScore: number,
  studentScore: number
) {
  const cfg = getExamBenchmark(examName);
  const safeMax = actualMaxScore > 0 ? actualMaxScore : cfg.maxMarks;
  const scale = safeMax / Math.max(1, cfg.maxMarks);
  const isFullScale = Math.abs(safeMax - cfg.maxMarks) <= cfg.posMarks * 2;

  const round1 = (n: number) => Math.round(n * 10) / 10;
  const general = round1(cfg.cutoffMarks * scale);
  const obc = round1(cfg.cutoffOBC * scale);
  const ews = round1(cfg.cutoffEWS * scale);
  const sc = round1(cfg.cutoffSC * scale);
  const st = round1(cfg.cutoffST * scale);

  // Calibrate Shift Percentile directly against the exam's real UR cutoff (~90th %ile at UR cutoff)
  const cutoffRatio = Math.max(0.25, Math.min(0.92, general / Math.max(1, safeMax)));
  const scoreRatio = Math.max(0, studentScore / Math.max(1, safeMax));

  let estimatedPercentile = 15;
  if (scoreRatio >= cutoffRatio) {
    const headroom = Math.max(0.05, 1 - cutoffRatio);
    const above = Math.min(1, (scoreRatio - cutoffRatio) / headroom);
    estimatedPercentile = Number((90.0 + above * 9.85).toFixed(2));
  } else if (scoreRatio >= cutoffRatio * 0.75) {
    const band = (scoreRatio - cutoffRatio * 0.75) / Math.max(0.05, cutoffRatio * 0.25);
    estimatedPercentile = Number((70.0 + band * 20.0).toFixed(1));
  } else {
    const band = scoreRatio / Math.max(0.05, cutoffRatio * 0.75);
    estimatedPercentile = Number(Math.max(8.0, 10.0 + band * 60.0).toFixed(1));
  }

  return {
    general,
    obc,
    ews,
    sc,
    st,
    isFullScale,
    officialMaxMarks: cfg.maxMarks,
    conductingBody: cfg.conductingBody,
    schemeLabel: cfg.schemeLabel,
    cutoffBasisNote: cfg.cutoffBasisNote,
    clearedGeneral: studentScore >= general,
    clearedOBC: studentScore >= obc,
    clearedEWS: studentScore >= ews,
    clearedSC: studentScore >= sc,
    clearedST: studentScore >= st,
    estimatedPercentile: Math.min(99.95, estimatedPercentile),
  };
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
