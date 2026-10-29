// ============================================================================
// FILE: src/lib/sentinel/roll-number-types.ts
// PURPOSE: Strict TypeScript types for government exam roll number indexing
//          and student qualification search micro-app.
// ============================================================================

export interface CandidateRecord {
  /** Normalized roll number (e.g. "0812345", "2201048592") */
  rollNumber: string;

  /** Candidate name if printed alongside roll number in the circular */
  name?: string;

  /** Category (UR, OBC, SC, ST, EWS) if printed */
  category?: string;

  /** Post, Cadre, or List (e.g. "List-1: AAO", "IMA", "OTA") */
  postOrList?: string;

  /** Merit rank if printed */
  rank?: number;
}

export interface RollNumberIndex {
  /** Whether the document contains search-ready roll numbers */
  hasRollNumbers: boolean;

  /** Target examination name */
  examName: string;

  /** Total number of unique roll numbers indexed */
  totalRollNumbers: number;

  /** Set or Array of indexed candidate roll numbers */
  rollNumbers: string[];

  /** Rich candidate details if names/posts were parsed */
  candidates?: CandidateRecord[];

  /** Distinct list groups found (e.g. ["List-1", "List-2"]) */
  listGroups?: string[];

  /** Whether candidate names were parsed */
  hasNameMapping?: boolean;

  /** Timestamp when index was built */
  indexedAt: string;
}

export interface RollNumberCheckResult {
  /** The roll number queried by the student */
  searchedRollNumber: string;

  /** Whether the student's roll number is in the qualified list */
  isQualified: boolean;

  /** Target exam name */
  examName: string;

  /** Candidate name if available in the official result */
  candidateName?: string;

  /** Category if available */
  category?: string;

  /** Post, Service, or List name */
  postOrList?: string;

  /** Total qualified candidates in this result circular */
  totalQualifiedCandidates: number;

  /** High-impact celebratory status message */
  celebrationMessage: string;

  /** Actionable next-steps guidance for Tier-2 / SSB / Document Verification */
  adviceMessage: string;

  /** Timestamp when search was executed */
  checkedAt: string;
}
