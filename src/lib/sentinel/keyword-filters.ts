// ============================================================================
// FILE: src/lib/sentinel/keyword-filters.ts
// PURPOSE: Defines the positive and negative intent filters used to separate
//          real exam notifications from irrelevant government noise (tenders,
//          staff transfers, internal office memos, etc.)
//
// HOW IT WORKS:
//   1. Every scraped notice title is tested against POSITIVE_KEYWORDS first.
//      If none match, the notice is silently discarded.
//   2. If a positive match is found, the title is then tested against
//      NEGATIVE_KEYWORDS. If any match, it's discarded as noise.
//   3. Only notices passing both gates proceed to AI classification.
//
// MAINTENANCE: Add new keywords as government portals evolve their language.
//              Each keyword is case-insensitive and tested via RegExp.
// ============================================================================

/**
 * Positive intent keywords — the notice MUST contain at least one of these
 * to be considered relevant to exam aspirants.
 *
 * Grouped by update type for readability, but tested as a single combined regex.
 */
const POSITIVE_KEYWORD_GROUPS = {
  admitCard: [
    "admit card",
    "e-admit card",
    "hall ticket",
    "call letter",
    "download admit",
  ],

  examDate: [
    "exam date",
    "examination date",
    "exam schedule",
    "date of examination",
    "rescheduled",
    "postponed",
    "revised schedule",
    "time table",
    "date sheet",
  ],

  answerKey: [
    "answer key",
    "objection tracker",
    "objection window",
    "response sheet",
    "question paper",
    "challenge period",
  ],

  result: [
    "result",
    "score card",
    "scorecard",
    "marks statement",
    "cut-off",
    "cutoff",
    "cut off",
    "merit list",
    "final result",
    "select list",
    "shortlisted",
  ],

  application: [
    "notification",
    "advertisement",
    "application form",
    "online application",
    "registration",
    "apply online",
    "last date",
    "closing date",
    "extended date",
    "vacancy",
    "recruitment",
  ],

  syllabus: [
    "syllabus",
    "exam pattern",
    "scheme of examination",
    "corrigendum",
    "addendum",
    "amendment",
    "revised syllabus",
  ],
};

/**
 * Negative intent keywords — if a notice matches any of these, it is
 * government administrative noise and should be discarded immediately.
 */
const NEGATIVE_KEYWORD_LIST = [
  "tender",
  "procurement",
  "transfer",
  "promotion",
  "vigilance",
  "annual report",
  "pension",
  "gpf",
  "consultant",
  "housekeeping",
  "empanelment",
  "depreciation",
  "audit",
  "budget",
  "office memorandum",
  "holiday list",
  "staff quarter",
  "canteen",
  "parliament question",
  "right to information",
  "rti",
  "appointment of",
  "guest lecture",
  "conference",
  "workshop",
  "seminar",
  "ldce",
  "limited departmental",
  "internal promotion",
  "departmental competitive",
  "deputation",
  "assistant director",
  "ieds",
  "principal in education department",
  "section officers",
  "stenographers grade",
];

// ============================================================================
// COMPILED REGEX PATTERNS (built once, reused on every check)
// ============================================================================

/**
 * Flattens all positive keyword groups into a single array,
 * escapes special regex characters, and compiles a single RegExp.
 */
function buildRegex(keywords: string[]): RegExp {
  const escaped = keywords.map((kw) =>
    kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  return new RegExp(`(${escaped.join("|")})`, "i");
}

/** All positive keywords as a single flat array */
const ALL_POSITIVE_KEYWORDS = Object.values(POSITIVE_KEYWORD_GROUPS).flat();

/** Compiled positive intent regex — at least one must match */
const POSITIVE_REGEX = buildRegex(ALL_POSITIVE_KEYWORDS);

/** Compiled negative intent regex — none must match */
const NEGATIVE_REGEX = buildRegex(NEGATIVE_KEYWORD_LIST);

// ============================================================================
// PUBLIC API
// ============================================================================

export interface FilterResult {
  /** Whether the title passed both positive and negative filters */
  isRelevant: boolean;

  /** The positive keyword that matched (if any) */
  matchedKeyword: string | null;

  /** The negative keyword that caused rejection (if any) */
  rejectedBy: string | null;

  /** The broad update category inferred from the matched keyword */
  inferredType:
    | "ADMIT_CARD"
    | "EXAM_DATE"
    | "ANSWER_KEY"
    | "RESULT"
    | "APPLICATION_FORM"
    | "SYLLABUS_CHANGE"
    | null;
}

/**
 * Runs a notice title through the positive and negative keyword filters.
 *
 * @param rawTitle - The raw title string scraped from the government portal
 * @returns A FilterResult indicating relevance and inferred update type
 *
 * @example
 * ```ts
 * const result = filterNoticeTitle("e-Admit Card for NDA Exam (I) 2026");
 * // { isRelevant: true, matchedKeyword: "e-admit card", inferredType: "ADMIT_CARD", ... }
 *
 * const noise = filterNoticeTitle("Tender for Office Furniture Procurement");
 * // { isRelevant: false, matchedKeyword: null, rejectedBy: "tender", ... }
 * ```
 */
export function filterNoticeTitle(rawTitle: string): FilterResult {
  const title = rawTitle.trim();

  // Gate 1: Must match at least one positive keyword
  const positiveMatch = title.match(POSITIVE_REGEX);
  if (!positiveMatch) {
    return {
      isRelevant: false,
      matchedKeyword: null,
      rejectedBy: null,
      inferredType: null,
    };
  }

  // Gate 2: Must NOT match any negative keyword
  const negativeMatch = title.match(NEGATIVE_REGEX);
  if (negativeMatch) {
    return {
      isRelevant: false,
      matchedKeyword: positiveMatch[1].toLowerCase(),
      rejectedBy: negativeMatch[1].toLowerCase(),
      inferredType: null,
    };
  }

  // Both gates passed — infer the update type from which keyword group matched
  const matched = positiveMatch[1].toLowerCase();
  const inferredType = inferUpdateType(matched);

  return {
    isRelevant: true,
    matchedKeyword: matched,
    rejectedBy: null,
    inferredType,
  };
}

/**
 * Given a matched positive keyword, determines which broad update category
 * it belongs to (e.g., "admit card" → "ADMIT_CARD").
 */
function inferUpdateType(
  keyword: string
): FilterResult["inferredType"] {
  for (const [groupName, keywords] of Object.entries(POSITIVE_KEYWORD_GROUPS)) {
    if (keywords.some((kw) => kw.toLowerCase() === keyword)) {
      const typeMap: Record<string, FilterResult["inferredType"]> = {
        admitCard: "ADMIT_CARD",
        examDate: "EXAM_DATE",
        answerKey: "ANSWER_KEY",
        result: "RESULT",
        application: "APPLICATION_FORM",
        syllabus: "SYLLABUS_CHANGE",
      };
      return typeMap[groupName] ?? null;
    }
  }
  return null;
}

// ============================================================================
// DIAGNOSTIC: Export raw lists for admin dashboard display if needed
// ============================================================================
export const POSITIVE_KEYWORDS_LIST = ALL_POSITIVE_KEYWORDS;
export const NEGATIVE_KEYWORDS_LIST = NEGATIVE_KEYWORD_LIST;
