// ============================================================================
// FILE: src/lib/sentinel/cutoff-types.ts
// PURPOSE: Strict TypeScript types for Indian competitive exam cut-off marks,
//          category merit lists, and candidate shortlists (UPSC, SSC, NTA, IBPS).
// ============================================================================

export type StandardExamCategory =
  | "UR" // Unreserved / General
  | "OBC" // Other Backward Classes
  | "EWS" // Economically Weaker Section
  | "SC" // Scheduled Caste
  | "ST" // Scheduled Tribe
  | "ESM" // Ex-Servicemen
  | "PwD" // Persons with Benchmark Disabilities
  | "OH" // Orthopaedically Handicapped
  | "HH" // Hearing Handicapped
  | "VH" // Visually Handicapped
  | "OTHER";

export interface CategoryCutoffItem {
  /** Canonical category identifier */
  category: StandardExamCategory | string;

  /** Full descriptive name (e.g. "Unreserved (UR)", "Other Backward Class (OBC)") */
  categoryDisplay: string;

  /** Numerical cutoff score (e.g. 137.54, 320) or string formatted representation */
  cutoffMarks: number;

  /** Formatted string with decimal accuracy (e.g. "137.54012") */
  cutoffMarksFormatted: string;

  /** Maximum achievable marks for this stage/tier (e.g. 200, 390, 900) */
  maxMarks?: number;

  /** Number of candidates who qualified under this category */
  candidatesAvailable?: number;

  /** Specific post, tier, or cadre if notice has multiple lists (e.g. "List-1: AAO", "Havaldar (CBIC)") */
  tierOrPost?: string;

  /** Paper-wise breakdown if applicable (e.g. Paper-1 score, Paper-2 score) */
  paperBreakdown?: {
    paper1?: number;
    paper2?: number;
    paper3?: number;
  };

  /** Date of Birth / Tie-breaking rule of the last shortlisted candidate */
  dobOfLastCandidate?: string;

  /** Additional remarks or conditions */
  remarks?: string;
}

export interface ExtractedCutoffTable {
  /** Whether meaningful cutoff marks were found and extracted */
  hasCutoffData: boolean;

  /** Target examination (e.g. "SSC CGL 2025 Tier-1", "UPSC NDA (II) 2026") */
  examName: string;

  /** Exam session or year (e.g. "2025-2026") */
  session?: string;

  /** Tier, phase, or stage (e.g. "Tier-1", "Prelims", "Written Test") */
  tierOrStage?: string;

  /** Total number of candidates across all categories who qualified */
  totalCandidatesShortlisted?: number;

  /** Maximum possible marks in this exam paper (e.g. 200, 900) */
  maxMarks?: number;

  /** Official tie-breaking rules applied (e.g. "Marks in Section-I, followed by Date of Birth") */
  tieBreakingCriteria?: string;

  /** Extracted category cutoff rows */
  categories: CategoryCutoffItem[];

  /** Grouping of posts/tiers if multiple tables exist */
  postGroups?: string[];

  /** Official footnotes, withholdings, or caveats published in the notice */
  notes?: string[];

  /** Timestamp when extraction occurred */
  extractedAt: string;
}
