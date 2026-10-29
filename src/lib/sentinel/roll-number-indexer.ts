// ============================================================================
// FILE: src/lib/sentinel/roll-number-indexer.ts
// PURPOSE: High-speed Roll Number extraction, normalization, and sub-millisecond
//          qualification search engine for Indian competitive exam result PDFs.
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import {
  RollNumberIndex,
  RollNumberCheckResult,
  CandidateRecord
} from "./roll-number-types";

// ============================================================================
// ROLL NUMBER PARSER & INDEXER
// ============================================================================

/**
 * Extracts, parses, and normalizes candidate roll numbers and tabular rows
 * from government result notices (UPSC, SSC, CDS, NDA, Banking, State PSC).
 */
export function extractRollNumbersFromText(
  text: string,
  examName = "Competitive Examination"
): RollNumberIndex {
  const indexedAt = new Date().toISOString();
  if (!text || text.trim().length === 0) {
    return {
      hasRollNumbers: false,
      examName,
      totalRollNumbers: 0,
      rollNumbers: [],
      indexedAt
    };
  }

  const rollNumberSet = new Set<string>();
  const candidates: CandidateRecord[] = [];
  const lines = text.split("\n");

  // Pattern 1: Tabular rows with Roll Number + Name + Optional Category
  // e.g. "0812345  RAHUL SHARMA  UR" or "1   0812345   ANIL KUMAR SHARMA   EWS"
  const candidateRowRegex =
    /^\s*(?:\d+[\.\)]?\s+)?(\d{6,10})\s+([A-Za-z\.\s]+?)(?:\s+(UR|GEN|GENERAL|OBC|SC|ST|EWS|ESM|PwBD(?:[- ]?\d+)?|PwD(?:[- ]?\d+)?|PH(?:[- ]?\d+)?|VH|OH|HH))?\s*$/i;

  // Pattern 2: Generic roll number tokens (6 to 10 consecutive digits)
  // Standard Indian government roll numbers: UPSC (7 digits), SSC (10 digits), Banking (8-10 digits)
  const rollTokenRegex = /\b(\d{6,10})\b/g;

  // Pattern 3: Roll numbers with common prefixes (e.g. "ROLL: 0812345", "Roll No. 1204958")
  const prefixedRegex = /(?:roll\s*(?:no\.?|number)?\s*[:\-]?\s*)(\d{6,10})/gi;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check if line matches candidate row (Roll + Name + Optional Category)
    const rowMatch = trimmed.match(candidateRowRegex);
    if (rowMatch) {
      const roll = rowMatch[1].trim();
      const rawName = rowMatch[2].trim();
      const category = rowMatch[3]?.toUpperCase();

      // Filter out false positives (e.g. if name is just notice headers like "PAGE NUMBER")
      if (!/^(page|notice|total|shortlisted|roll|date|marks|list|sno|serial)/i.test(rawName) && rawName.length >= 2) {
        rollNumberSet.add(roll);
        candidates.push({
          rollNumber: roll,
          name: rawName,
          category
        });
        continue;
      }
    }

    // Check prefixed instances
    let pMatch;
    while ((pMatch = prefixedRegex.exec(trimmed)) !== null) {
      rollNumberSet.add(pMatch[1].trim());
    }

    // Extract all valid 6-10 digit numbers
    let tokenMatch;
    while ((tokenMatch = rollTokenRegex.exec(trimmed)) !== null) {
      const candidateNumber = tokenMatch[1].trim();

      // Discard common Indian pin codes or calendar dates (e.g. 110001, 20240901)
      if (
        candidateNumber.startsWith("1100") ||
        candidateNumber.startsWith("2024") ||
        candidateNumber.startsWith("2025") ||
        candidateNumber.startsWith("2026")
      ) {
        continue;
      }

      rollNumberSet.add(candidateNumber);
    }
  }

  const rollNumbers = Array.from(rollNumberSet).sort();

  return {
    hasRollNumbers: rollNumbers.length > 0,
    hasNameMapping: candidates.length > 0,
    examName,
    totalRollNumbers: rollNumbers.length,
    rollNumbers,
    candidates: candidates.length > 0 ? candidates : undefined,
    indexedAt
  };
}

// ============================================================================
// ZERO-TOLERANCE QUALIFICATION SEARCH
// ============================================================================

/**
 * Searches for a student's roll number in the indexed result with leading-zero
 * tolerance and rich celebration feedback.
 */
export function searchRollNumberInIndex(
  query: string,
  index: RollNumberIndex
): RollNumberCheckResult {
  const checkedAt = new Date().toISOString();
  const rawQuery = (query || "").trim();

  // Strip common user inputs like "Roll No:" or spaces
  const cleanQuery = rawQuery.replace(/[^0-9]/g, "");

  if (!cleanQuery) {
    return {
      searchedRollNumber: rawQuery,
      isQualified: false,
      examName: index.examName,
      totalQualifiedCandidates: index.totalRollNumbers,
      celebrationMessage: "Please enter a valid numeric roll number.",
      adviceMessage: "Refer to your official admit card for your 6 to 10 digit roll number.",
      checkedAt
    };
  }

  // Fast set lookup for sub-millisecond response
  const rollSet = new Set(index.rollNumbers);
  let matchedRoll: string | null = null;

  // 1. Exact match
  if (rollSet.has(cleanQuery)) {
    matchedRoll = cleanQuery;
  }

  // 2. Zero-padded match (student typed "812345", notice has "0812345" or "00812345")
  if (!matchedRoll) {
    const padded7 = cleanQuery.padStart(7, "0");
    const padded8 = cleanQuery.padStart(8, "0");
    const padded10 = cleanQuery.padStart(10, "0");

    if (rollSet.has(padded7)) matchedRoll = padded7;
    else if (rollSet.has(padded8)) matchedRoll = padded8;
    else if (rollSet.has(padded10)) matchedRoll = padded10;
  }

  // 3. Stripped leading zeros (student typed "0812345", notice has "812345")
  if (!matchedRoll) {
    const unpadded = cleanQuery.replace(/^0+/, "");
    if (unpadded && rollSet.has(unpadded)) {
      matchedRoll = unpadded;
    }
  }

  // Find rich candidate record if available
  const candidate = matchedRoll && index.candidates
    ? index.candidates.find((c) => c.rollNumber === matchedRoll)
    : undefined;

  if (matchedRoll) {
    const nameGreeting = candidate?.name ? ` ${candidate.name}` : "";
    return {
      searchedRollNumber: rawQuery,
      isQualified: true,
      examName: index.examName,
      candidateName: candidate?.name,
      category: candidate?.category,
      postOrList: candidate?.postOrList,
      totalQualifiedCandidates: index.totalRollNumbers,
      celebrationMessage: `🎉 Congratulations${nameGreeting}! Roll Number ${matchedRoll} is SHORTLISTED for the next stage of ${index.examName}!`,
      adviceMessage:
        "You have officially qualified. Keep your admit card and ID proof ready. Begin your revision for Tier-2 / SSB Interview / Document Verification immediately.",
      checkedAt
    };
  }

  return {
    searchedRollNumber: rawQuery,
    isQualified: false,
    examName: index.examName,
    totalQualifiedCandidates: index.totalRollNumbers,
    celebrationMessage: `Roll Number ${rawQuery} was not found in the official shortlisted list.`,
    adviceMessage:
      "Don't be disheartened — keep practicing and prepare for upcoming opportunities. Verify that you entered the correct roll number (not registration number). If your score was near the cutoff, check the category cutoffs and official tie-breaking rules.",
    checkedAt
  };
}

// ============================================================================
// CONVENIENCE FUNCTION ON EXAMUPDATE MODEL
// ============================================================================

/**
 * Searches a student's roll number directly against an ExamUpdate record.
 * Uses pre-indexed `pdfMetadata.rollNumbers` if available, or indexes on-the-fly.
 */
export function searchRollNumberInExamUpdate(
  first: ExamUpdate | string,
  second: string | ExamUpdate
): RollNumberCheckResult {
  const update = (typeof first === "object" ? first : second) as ExamUpdate;
  const rollQuery = (typeof first === "string" ? first : second) as string;

  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;

  let index = meta.rollNumbers as RollNumberIndex | undefined;

  // If not pre-indexed in metadata, index on the fly from pdfText
  if (!index || !index.rollNumbers || index.rollNumbers.length === 0) {
    index = extractRollNumbersFromText(update.pdfText || update.summaryEn || "", update.examName);
  }

  return searchRollNumberInIndex(rollQuery, index);
}
