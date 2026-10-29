// ============================================================================
// FILE: src/lib/sentinel/syllabus-diff-types.ts
// PURPOSE: Strict TypeScript types for syllabus revisions, added/removed
//          topics, and exam pattern shifts (SSC, UPSC, NTA, IBPS, CBSE).
// ============================================================================

export type DiffAction = "ADDED" | "REMOVED" | "MODIFIED" | "WEIGHTAGE_CHANGED";

export interface PatternChangeItem {
  /** The examination parameter modified (e.g. "Duration", "Negative Marking", "Sectional Timing") */
  parameter: string;

  /** What the rule was previously */
  previousPattern: string;

  /** What the rule has changed to under the new notification */
  revisedPattern: string;

  /** Severity of change for student strategy */
  impact: "HIGH" | "MEDIUM" | "LOW";
}

export interface SyllabusTopicDiff {
  /** The academic subject (e.g. "Quantitative Aptitude", "General Science") */
  subject: string;

  /** Exact chapter or topic name (e.g. "Radioactivity", "Coordinate Geometry") */
  topic: string;

  /** What kind of difference occurred */
  action: DiffAction;

  /** Specific details or context published by the conducting board */
  description: string;

  /** Matched database Chapter ID in PrepPlatform if available */
  matchedDatabaseChapterId?: string;
}

export interface SyllabusDiffReport {
  /** True if meaningful pattern or topic changes were identified */
  hasSyllabusChanges: boolean;

  /** Canonical name of the examination */
  examName: string;

  /** Database ID of the matched ExamPhase if resolved */
  examPhaseId?: string;

  /** Exam session (e.g. "2026", "2025-2026") */
  sessionOrYear?: string;

  /** Concise 2-3 sentence executive summary of the changes */
  overviewSummary: string;

  /** High-level structural changes in exam pattern (time, marks, sections) */
  patternChanges: PatternChangeItem[];

  /** Topics added to the syllabus */
  addedTopics: SyllabusTopicDiff[];

  /** Topics deleted / removed from the syllabus */
  removedTopics: SyllabusTopicDiff[];

  /** Topics where scope or weightage was modified */
  modifiedTopics: SyllabusTopicDiff[];

  /** Actionable guidance points for student preparation */
  studentActionChecklist: string[];

  /** Timestamp when this difference analysis was generated */
  generatedAt: string;
}
