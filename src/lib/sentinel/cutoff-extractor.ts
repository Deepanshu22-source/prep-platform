// ============================================================================
// FILE: src/lib/sentinel/cutoff-extractor.ts
// PURPOSE: AI-powered extraction and normalization of category cutoff marks,
//          qualifying scores, and candidate shortlists from official notices.
// ============================================================================

import { GoogleGenAI } from "@google/genai";
import {
  ExtractedCutoffTable,
  CategoryCutoffItem,
  StandardExamCategory,
} from "./cutoff-types";

// ============================================================================
// KEYWORD GATE
// ============================================================================

const CUTOFF_INTENT_REGEX =
  /(?:cut[\s-]?off|qualifying\s+marks|merit\s+list|shortlisted\s+candidates|minimum\s+qualifying|category-wise\s+marks|marks\s+obtained\s+by\s+the\s+last\s+selected)/i;

/**
 * Rapid check to determine if a notice text contains cut-off marks or merit lists.
 */
export function hasCutoffData(text: string): boolean {
  if (!text || text.length < 30) return false;
  return CUTOFF_INTENT_REGEX.test(text);
}

// ============================================================================
// CATEGORY NORMALIZER
// ============================================================================

export function normalizeExamCategory(raw: string): {
  category: StandardExamCategory | string;
  categoryDisplay: string;
} {
  const clean = raw.trim().toUpperCase();

  if (/^(UR|GEN|GENERAL|UNRESERVED)(\b|\s|$)/i.test(clean) || /\b(UR|UNRESERVED)\b/i.test(clean)) {
    return { category: "UR", categoryDisplay: "Unreserved (UR)" };
  }
  if (/^(OBC|OTHER\s+BACKWARD)/i.test(clean) || /\bOBC\b/i.test(clean)) {
    return { category: "OBC", categoryDisplay: "Other Backward Classes (OBC)" };
  }
  if (/^(EWS|ECONOMICALLY\s+WEAKER)/i.test(clean) || /\bEWS\b/i.test(clean)) {
    return { category: "EWS", categoryDisplay: "Economically Weaker Section (EWS)" };
  }
  if (/^(SC|SCHEDULED\s+CASTE)/i.test(clean) || /\bSC\b/i.test(clean)) {
    return { category: "SC", categoryDisplay: "Scheduled Caste (SC)" };
  }
  if (/^(ST|SCHEDULED\s+TRIBE)/i.test(clean) || /\bST\b/i.test(clean)) {
    return { category: "ST", categoryDisplay: "Scheduled Tribe (ST)" };
  }
  if (/^(ESM|EX[\s-]?SERVICEM[AE]N)/i.test(clean) || /\bESM\b/i.test(clean)) {
    return { category: "ESM", categoryDisplay: "Ex-Servicemen (ESM)" };
  }
  if (/^(OH|ORTHO)/i.test(clean) || /\bOH\b/i.test(clean)) {
    return { category: "OH", categoryDisplay: "Orthopaedically Handicapped (OH)" };
  }
  if (/^(HH|HEARING)/i.test(clean) || /\bHH\b/i.test(clean)) {
    return { category: "HH", categoryDisplay: "Hearing Handicapped (HH)" };
  }
  if (/^(VH|VISUAL)/i.test(clean) || /\bVH\b/i.test(clean)) {
    return { category: "VH", categoryDisplay: "Visually Handicapped (VH)" };
  }
  if (/^(PWD|PWBD|BENCHMARK\s+DISABILITY)/i.test(clean) || /\b(PWD|PWBD)\b/i.test(clean)) {
    return { category: "PwD", categoryDisplay: "Persons with Benchmark Disabilities (PwD)" };
  }

  return { category: clean, categoryDisplay: raw.trim() };
}

// ============================================================================
// GEMINI CLIENT INSTANCE
// ============================================================================

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("[CutoffExtractor] GEMINI_API_KEY is not configured.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

// ============================================================================
// AI PROMPT & SCHEMA
// ============================================================================

const CUTOFF_SYSTEM_PROMPT = `
You are the Chief Examination Statistician for PrepPlatform, India's leading competitive exam portal.
Your job is to parse official examination result write-ups, cutoff notices, and merit tables (from SSC, UPSC, NTA, IBPS, State PSCs) and extract structured category-wise cutoff marks and candidate shortlists.

STRICT INSTRUCTIONS:
1. Extract ALL category cutoff rows present in the text (UR, OBC, EWS, SC, ST, ESM, PwD, etc.).
2. Extract exact numeric cutoff marks (e.g. 137.54512, 320, 85.5). Preserve decimal accuracy in cutoffMarksFormatted.
3. Extract candidate counts for each category (e.g. 14200 candidates available/shortlisted).
4. If multiple lists or posts exist (e.g. "List-1: AAO", "List-2: JSO", "List-3: All Other Posts", "Havaldar CBIC vs CBN"), capture the post name in tierOrPost.
5. Identify maximum marks (maxMarks), tie-breaking criteria (e.g. "Marks in Section-I followed by Date of Birth"), and total candidates shortlisted across all categories.
6. If the document DOES NOT contain cutoff marks (e.g. it is just an admit card notice or exam schedule), return hasCutoffData: false with empty categories array.

Return a valid JSON object matching this exact schema:
{
  "hasCutoffData": boolean,
  "examName": "Canonical Exam Name",
  "session": "e.g. 2025-2026",
  "tierOrStage": "e.g. Tier-1, Prelims, Final",
  "totalCandidatesShortlisted": 8071,
  "maxMarks": 200,
  "tieBreakingCriteria": "Explanation of tie-breaker",
  "postGroups": ["List-1: Post A", "List-2: Post B"],
  "notes": ["Footnote 1", "Footnote 2"],
  "categories": [
    {
      "category": "UR | OBC | EWS | SC | ST | ESM | OH | HH | VH | PwD | OTHER",
      "categoryDisplay": "Unreserved (UR)",
      "cutoffMarks": 137.54,
      "cutoffMarksFormatted": "137.54012",
      "maxMarks": 200,
      "candidatesAvailable": 14200,
      "tierOrPost": "All Posts",
      "dobOfLastCandidate": "15-Aug-1998"
    }
  ]
}
`;

// ============================================================================
// CORE EXTRACTION FUNCTIONS
// ============================================================================

/**
 * Extracts structured category cutoff tables from notice text using Gemini 3.5 Flash
 * with heuristic fallback.
 */
export async function extractCutoffTable(
  noticeText: string,
  examNameHint?: string
): Promise<ExtractedCutoffTable> {
  const extractedAt = new Date().toISOString();

  // If text doesn't contain cutoff intent keywords, exit immediately with zero cost
  if (!hasCutoffData(noticeText)) {
    return {
      hasCutoffData: false,
      examName: examNameHint || "Unknown Exam",
      categories: [],
      extractedAt,
    };
  }

  try {
    const ai = getAiClient();

    const userPrompt = `
Exam Name Context: ${examNameHint || "Indian Competitive Examination"}

Official Notice Document Text:
"""
${noticeText.slice(0, 7000)}
"""

Extract structured category cutoff marks and return pure JSON.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: CUTOFF_SYSTEM_PROMPT + "\n\n" + userPrompt }],
        },
      ],
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      },
    });

    const responseText = response.text || "{}";
    const parsed = cleanAndParseJson(responseText);

    // Collect raw category items from either flat `categories` array or nested `cutoff_tables`
    const rawCategoryList: Array<Record<string, unknown>> = [];

    if (Array.isArray(parsed.categories)) {
      rawCategoryList.push(...(parsed.categories as Array<Record<string, unknown>>));
    }

    const tables = parsed.cutoff_tables || parsed.tables || parsed.lists;
    if (Array.isArray(tables)) {
      for (const table of tables) {
        if (table && typeof table === "object") {
          const tableObj = table as Record<string, unknown>;
          const postName = String(tableObj.list_name || tableObj.title || tableObj.description || tableObj.name || "");
          const rows = tableObj.rows || tableObj.categories || tableObj.data;
          if (Array.isArray(rows)) {
            for (const row of rows) {
              if (row && typeof row === "object") {
                rawCategoryList.push({
                  ...(row as Record<string, unknown>),
                  tierOrPost: (row as Record<string, unknown>).tierOrPost || postName || undefined,
                });
              }
            }
          }
        }
      }
    }

    if (rawCategoryList.length > 0) {
      const normalizedCategories: CategoryCutoffItem[] = rawCategoryList.map(
        (c: Record<string, unknown>) => {
          const rawCat = String(c.category || c.category_name || "OTHER");
          const norm = normalizeExamCategory(rawCat);
          const rawMarks = c.cutoffMarks ?? c.cutoff_marks ?? c.marks ?? 0;
          const numMarks = typeof rawMarks === "number" ? rawMarks : parseFloat(String(rawMarks)) || 0;
          const formatted = c.cutoffMarksFormatted ? String(c.cutoffMarksFormatted) : String(numMarks);
          const rawCand = c.candidatesAvailable ?? c.candidates_available ?? c.candidates ?? c.shortlisted;
          const candidates = typeof rawCand === "number" ? rawCand : parseInt(String(rawCand || "").replace(/,/g, ""), 10) || undefined;

          return {
            category: norm.category,
            categoryDisplay: norm.categoryDisplay,
            cutoffMarks: numMarks,
            cutoffMarksFormatted: formatted,
            maxMarks: typeof c.maxMarks === "number" ? c.maxMarks : (typeof parsed.maximum_marks === "number" ? parsed.maximum_marks : (typeof parsed.maxMarks === "number" ? parsed.maxMarks : undefined)),
            candidatesAvailable: candidates,
            tierOrPost: c.tierOrPost ? String(c.tierOrPost) : undefined,
            dobOfLastCandidate: c.dobOfLastCandidate ? String(c.dobOfLastCandidate) : undefined,
            remarks: c.remarks ? String(c.remarks) : undefined,
          };
        }
      );

      const totalShortlisted =
        typeof parsed.totalCandidatesShortlisted === "number"
          ? parsed.totalCandidatesShortlisted
          : (typeof parsed.total_candidates_shortlisted === "number"
            ? parsed.total_candidates_shortlisted
            : undefined);

      const maxMarks =
        typeof parsed.maxMarks === "number"
          ? parsed.maxMarks
          : (typeof parsed.maximum_marks === "number"
            ? parsed.maximum_marks
            : undefined);

      const postGroups = Array.isArray(parsed.postGroups) ? parsed.postGroups.map(String) : [];
      const notes = Array.isArray(parsed.notes) ? parsed.notes.map(String) : [];

      return {
        hasCutoffData: true,
        examName: String(parsed.examName || parsed.examination_name || examNameHint || "Competitive Examination"),
        session: parsed.session ? String(parsed.session) : undefined,
        tierOrStage: String(parsed.tierOrStage || parsed.tier || ""),
        totalCandidatesShortlisted: totalShortlisted,
        maxMarks,
        tieBreakingCriteria: parsed.tieBreakingCriteria ? String(parsed.tieBreakingCriteria) : undefined,
        categories: normalizedCategories,
        postGroups: postGroups.length > 0 ? postGroups : undefined,
        notes: notes.length > 0 ? notes : undefined,
        extractedAt,
      };
    }

    // If Gemini returned 0 rows but text has cutoffs, run heuristic fallback parser
    return parseCutoffHeuristic(noticeText, examNameHint);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[CutoffExtractor] AI extraction failed (${msg}). Running heuristic tabular parser...`);
    return parseCutoffHeuristic(noticeText, examNameHint);
  }
}

// ============================================================================
// HEURISTIC REGEX FALLBACK PARSER
// ============================================================================

/**
 * Heuristic parser to extract cutoff rows from Markdown or text tables
 * when Gemini API is unavailable.
 */
export function parseCutoffHeuristic(
  text: string,
  examNameHint?: string
): ExtractedCutoffTable {
  const extractedAt = new Date().toISOString();
  const categories: CategoryCutoffItem[] = [];

  // Match markdown table rows: | Category | Cutoff | Candidates |
  const tableRowRegex = /\|?\s*([A-Za-z0-9\s/()-]+?)\s*\|\s*([0-9]+(?:\.[0-9]+)?)\s*\|\s*([0-9,]+)?/g;
  let match: RegExpExecArray | null;

  while ((match = tableRowRegex.exec(text)) !== null) {
    const rawCat = match[1].trim();
    const rawMarks = match[2].trim();
    const rawCandidates = match[3] ? match[3].replace(/,/g, "").trim() : "";

    // Clean multi-line category cell and ignore table headers
    const lines = rawCat.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
    const cleanCat = lines[lines.length - 1] || rawCat;

    if (/(category|marks|cutoff|sl\.?|no\.|candidates|available)/i.test(cleanCat)) continue;

    const norm = normalizeExamCategory(cleanCat);
    const marks = parseFloat(rawMarks);
    if (isNaN(marks)) continue;

    categories.push({
      category: norm.category,
      categoryDisplay: norm.categoryDisplay,
      cutoffMarks: marks,
      cutoffMarksFormatted: rawMarks,
      candidatesAvailable: rawCandidates ? parseInt(rawCandidates, 10) : undefined,
    });
  }

  // Also check candidate count lines (e.g. "A total number of 8071 candidates were shortlisted")
  let totalCandidates: number | undefined;
  const totalMatch = text.match(/total\s+(?:number\s+of\s+)?([0-9,]+)\s+candidates/i);
  if (totalMatch) {
    totalCandidates = parseInt(totalMatch[1].replace(/,/g, ""), 10);
  }

  return {
    hasCutoffData: categories.length > 0,
    examName: examNameHint || "Competitive Examination",
    totalCandidatesShortlisted: totalCandidates,
    categories,
    extractedAt,
  };
}

// ============================================================================
// HELPER: CLEAN AND PARSE JSON
// ============================================================================

function cleanAndParseJson(raw: string): Record<string, unknown> {
  const stripped = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf("{");
    const lastBrace = stripped.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      const slice = stripped.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(slice);
      } catch {
        try {
          const sanitized = slice.replace(/,\s*([}\]])/g, "$1");
          return JSON.parse(sanitized);
        } catch {
          return {};
        }
      }
    }
    return {};
  }
}
