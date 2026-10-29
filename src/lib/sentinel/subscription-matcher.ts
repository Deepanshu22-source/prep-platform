// ============================================================================
// FILE: src/lib/sentinel/subscription-matcher.ts
// PURPOSE: Core Personalization & Multi-Exam Subscription Matching Engine
//          Evaluates exam circulars against student targets and channel preferences.
// ============================================================================

export interface SubscriberPreferenceRule {
  targetExams?: string[];
  notifyResults?: boolean;
  notifyAdmitCards?: boolean;
  notifyExamDates?: boolean;
  notifyAnswerKeys?: boolean;
  notifySyllabusChanges?: boolean;
  notifyCorrigendums?: boolean;
  pushEnabled?: boolean;
  inAppEnabled?: boolean;
  emailEnabled?: boolean;
}

export interface MatchableNotice {
  examName: string;
  category: string;
  updateType: string;
}

const COMMON_FILLER_WORDS = new Set([
  "exam",
  "examination",
  "tier",
  "paper",
  "stage",
  "cbt",
  "prelims",
  "mains",
  "session",
  "board",
  "class",
  "year",
  "online",
  "national",
  "portal",
  "official"
]);

/**
 * Normalizes an exam string into meaningful keywords.
 */
export function normalizeExamTokens(str: string): string[] {
  if (!str) return [];
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(token => token.length > 1 && !COMMON_FILLER_WORDS.has(token));
}

/**
 * Checks if a government notice matches a student's specified target exam.
 * Supports exact match, substring match, category match, and token-intersection match.
 */
export function isNoticeMatchingTargetExam(
  noticeExamName: string,
  noticeCategory: string,
  studentTargetExam: string
): boolean {
  if (!studentTargetExam) return true;
  const targetClean = studentTargetExam.trim().toUpperCase();
  if (targetClean === "ALL" || targetClean === "" || targetClean === "*") {
    return true;
  }

  const noticeExamUpper = (noticeExamName || "").toUpperCase();
  const noticeCategoryUpper = (noticeCategory || "").toUpperCase();

  // 1. Exact or Substring match
  if (
    noticeExamUpper.includes(targetClean) ||
    targetClean.includes(noticeExamUpper) ||
    noticeCategoryUpper.includes(targetClean) ||
    targetClean.includes(noticeCategoryUpper)
  ) {
    return true;
  }

  // 2. Token Intersection Match
  const targetTokens = normalizeExamTokens(studentTargetExam);
  const noticeTokens = new Set([
    ...normalizeExamTokens(noticeExamName),
    ...normalizeExamTokens(noticeCategory)
  ]);

  if (targetTokens.length === 0) return true;

  // Key acronym matching: e.g. "NDA", "NEET", "JEE", "CTET", "UPSC", "SSC", "RRB"
  const ACRONYMS = ["ssc", "upsc", "nda", "cds", "neet", "jee", "rrb", "ctet", "gate", "cat", "afcat", "ibps", "sbi"];
  const targetAcronyms = targetTokens.filter(t => ACRONYMS.includes(t));

  if (targetAcronyms.length > 0) {
    // If target specifies an acronym, notice MUST contain at least one of those acronyms
    const hasAcronym = targetAcronyms.some(a => noticeTokens.has(a));
    if (!hasAcronym) return false;

    // Check secondary tokens (e.g. "cgl", "chsl", "ntpc", "po", "clerk")
    const secondaryTokens = targetTokens.filter(t => !ACRONYMS.includes(t));
    if (secondaryTokens.length > 0) {
      return secondaryTokens.some(t => noticeTokens.has(t));
    }
    return true;
  }

  // General token overlap (require at least 50% of target tokens to match)
  const matchingTokens = targetTokens.filter(t => noticeTokens.has(t));
  return matchingTokens.length >= Math.ceil(targetTokens.length * 0.5);
}

/**
 * Checks whether an ExamUpdate matches a student's full alert preference profile.
 */
export function isNoticeMatchingPreference(
  notice: MatchableNotice,
  preference: SubscriberPreferenceRule
): boolean {
  // 1. UpdateType Gating
  const uType = (notice.updateType || "").toUpperCase();
  if (uType === "RESULT" && preference.notifyResults === false) return false;
  if (uType === "ADMIT_CARD" && preference.notifyAdmitCards === false) return false;
  if (uType === "EXAM_DATE" && preference.notifyExamDates === false) return false;
  if (uType === "ANSWER_KEY" && preference.notifyAnswerKeys === false) return false;
  if (uType === "SYLLABUS_CHANGE" && preference.notifySyllabusChanges === false) return false;
  if (uType === "CORRIGENDUM" && preference.notifyCorrigendums === false) return false;

  // 2. Multi-Exam Targeting
  const targetExams = preference.targetExams || [];
  if (targetExams.length === 0 || targetExams.includes("ALL")) {
    return true;
  }

  // Match if ANY of the student's subscribed exams match this notice
  return targetExams.some(exam =>
    isNoticeMatchingTargetExam(notice.examName, notice.category, exam)
  );
}

/**
 * Filters a list of subscriber records for an incoming ExamUpdate.
 */
export function filterSubscribersForNotice<
  T extends {
    targetExam?: string | null;
    preference?: SubscriberPreferenceRule | null;
  }
>(notice: MatchableNotice, subscribers: T[]): T[] {
  return subscribers.filter(sub => {
    // If subscriber has explicit profile preferences
    if (sub.preference) {
      if (sub.preference.pushEnabled === false) {
        return false;
      }
      return isNoticeMatchingPreference(notice, sub.preference);
    }

    // Fall back to subscriber's targetExam column
    const examTarget = sub.targetExam || "ALL";
    return isNoticeMatchingTargetExam(notice.examName, notice.category, examTarget);
  });
}
