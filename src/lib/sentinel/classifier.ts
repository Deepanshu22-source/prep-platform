// ============================================================================
// FILE: src/lib/sentinel/classifier.ts
// PURPOSE: AI-powered classification and drafting engine.
//          Transforms raw circular titles and URLs into structured, student-
//          friendly notices with bilingual (EN/HI) summaries and importance tags.
//
// ENGINE: Google Gemini 3.5 Flash via @google/genai SDK
// ============================================================================

import { GoogleGenAI } from "@google/genai";
import { DetectedNotice } from "./sentinel-engine";
import { UpdateType, UpdateImportance } from "@prisma/client";

// ============================================================================
// TYPES
// ============================================================================

export interface ClassifiedNotice {
  /** The identified exam name (e.g. "UPSC NDA (II) 2026", "SSC CHSL 2025") */
  examName: string;

  /** Identified category (e.g. "Defence Exams", "Staff Selection Commission (SSC)") */
  category: string;

  /** Official Prisma enum */
  updateType: UpdateType;

  /** Importance tier for badge rendering and notifications */
  importance: UpdateImportance;

  /** Crisp, student-friendly headline (< 80 characters, active voice) */
  title: string;

  /** 1-2 sentence English summary detailing key dates and candidate actions */
  summaryEn: string;

  /** 1-2 sentence Hindi translation of the summary */
  summaryHi: string | null;

  /** AI confidence score (0.0 to 1.0) */
  confidenceScore: number;

  /** False if AI determines this is an internal administrative notice */
  isStudentRelevant: boolean;
}

// ============================================================================
// GEMINI CLIENT INSTANCE
// ============================================================================

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not set.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

// ============================================================================
// CLASSIFICATION PROMPT & SCHEMA
// ============================================================================

const CLASSIFICATION_SYSTEM_PROMPT = `
You are the Chief Examination Editor for PrepPlatform, India's leading competitive exam preparation portal.
Your job is to analyze official government exam circulars, press releases, and notifications (from UPSC, SSC, NTA, IBPS, CBSE, State Boards) and transform them into crystal-clear, accurate, student-friendly updates.

RULES FOR CLASSIFICATION:
1. updateType MUST be one of:
   - "ADMIT_CARD": Hall ticket, e-admit card, or call letter released for download.
   - "EXAM_DATE": Exam schedule announced, postponed, rescheduled, or timetable out.
   - "ANSWER_KEY": Tentative or final answer keys, response sheets, or objection window.
   - "RESULT": Final result, written result, cutoff, merit list, or shortlist.
   - "APPLICATION_FORM": New notification released, apply online active, or date extended.
   - "SYLLABUS_CHANGE": Revised syllabus or exam pattern updates.
   - "CORRIGENDUM": Official corrections, vacancy adjustments, or center changes.
   - "OTHER": Other relevant candidate information.

2. importance MUST be one of:
   - "CRITICAL": Urgent action required immediately (e.g. Admit Card OUT, Final Result declared, Application closing today).
   - "HIGH": Important announcement (e.g. Exam dates announced, Answer key with limited objection window).
   - "NORMAL": General informative circulars, revised vacancy lists, calendar announcements.

3. title:
   - Maximum 80 characters.
   - Active voice, punchy, professional, and clear.
   - Example: "UPSC NDA (II) 2026 Written Result Declared"
   - Example: "SSC CHSL 2025 Final Result Released: Check Roll Numbers"

4. summaryEn:
   - Exactly 1 to 2 sentences.
   - State clearly: What was released, who it affects, and what the candidate should do next (e.g. check roll number or download PDF).

5. summaryHi:
   - Fluent, natural Hindi translation of the summary in Devanagari script.

6. isStudentRelevant:
   - Set to false ONLY if the circular is purely internal (e.g. employee promotion, office tender, transfer, committee meeting).
`;

function cleanAndParseJson(rawText: string): Record<string, unknown> {
  let cleaned = rawText.trim();

  // Strip markdown code fences if present
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?\s*```$/, "").trim();
  }

  // Attempt direct JSON parse
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch (initialErr) {
    // If cut off, attempt to balance closing brackets
    const lastBrace = cleaned.lastIndexOf("}");
    if (lastBrace !== -1) {
      try {
        return JSON.parse(cleaned.slice(0, lastBrace + 1));
      } catch {
        // Fall through to throw
      }
    }
    throw initialErr;
  }
}

// ============================================================================
// PUBLIC API
// ============================================================================

export async function classifyNotice(
  notice: DetectedNotice
): Promise<ClassifiedNotice> {
  try {
    const ai = getAiClient();

    const userPrompt = `
Analyze this official notice:
Source Portal: ${notice.sourceDomain} (${notice.portalId})
Suggested Categories: ${notice.categories.join(", ")}
Preliminary Inferred Type: ${notice.filterResult.inferredType || "UNKNOWN"}
Raw Headline: "${notice.rawTitle}"
Official URL: ${notice.url}

Return a valid JSON object matching this exact structure:
{
  "examName": "Exact canonical exam name",
  "category": "Exact category",
  "updateType": "ADMIT_CARD | EXAM_DATE | ANSWER_KEY | RESULT | APPLICATION_FORM | SYLLABUS_CHANGE | CORRIGENDUM | OTHER",
  "importance": "CRITICAL | HIGH | NORMAL",
  "title": "Clean headline under 80 characters",
  "summaryEn": "1-2 sentence English summary",
  "summaryHi": "1-2 sentence Hindi summary in Devanagari",
  "confidenceScore": 0.95,
  "isStudentRelevant": true
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [
        { role: "user", parts: [{ text: CLASSIFICATION_SYSTEM_PROMPT + "\n\n" + userPrompt }] }
      ],
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 1024,
      }
    });

    const responseText = response.text || "{}";
    const parsed = cleanAndParseJson(responseText);

    const examName =
      typeof parsed.examName === "string" && parsed.examName
        ? parsed.examName
        : notice.rawTitle.slice(0, 50);

    const category =
      typeof parsed.category === "string" && parsed.category
        ? parsed.category
        : notice.categories[0] || "General";

    const title =
      typeof parsed.title === "string" && parsed.title
        ? parsed.title.slice(0, 90).trim()
        : notice.rawTitle.slice(0, 80);

    const summaryEn =
      typeof parsed.summaryEn === "string" && parsed.summaryEn
        ? parsed.summaryEn
        : `${title}. Please refer to the official circular for details.`;

    const summaryHi =
      typeof parsed.summaryHi === "string" && parsed.summaryHi
        ? parsed.summaryHi
        : null;

    const confidenceScore =
      typeof parsed.confidenceScore === "number"
        ? parsed.confidenceScore
        : 0.85;

    const isStudentRelevant = parsed.isStudentRelevant !== false;

    return {
      examName,
      category,
      updateType: validateUpdateType(parsed.updateType, notice.filterResult.inferredType),
      importance: validateImportance(parsed.importance, parsed.updateType),
      title,
      summaryEn,
      summaryHi,
      confidenceScore,
      isStudentRelevant,
    };
  } catch (err) {
    console.warn(`[Classifier] AI generation failed for "${notice.rawTitle}", using heuristic fallback:`, err);
    return fallbackClassification(notice);
  }
}

// ============================================================================
// HEURISTIC FALLBACK (Zero-Failure Guarantee)
// ============================================================================

function fallbackClassification(notice: DetectedNotice): ClassifiedNotice {
  const inferred = notice.filterResult.inferredType || "OTHER";
  const mappedType = validateUpdateType(inferred, null);
  const isCritical = ["ADMIT_CARD", "RESULT"].includes(mappedType);

  return {
    examName: notice.rawTitle.slice(0, 50).trim(),
    category: notice.categories[0] || "General",
    updateType: mappedType,
    importance: isCritical ? UpdateImportance.CRITICAL : UpdateImportance.HIGH,
    title: notice.rawTitle.slice(0, 80).trim(),
    summaryEn: `Official notice released regarding ${notice.rawTitle}. Candidates are advised to check the official portal for instructions.`,
    summaryHi: null,
    confidenceScore: 0.70,
    isStudentRelevant: true,
  };
}

function validateUpdateType(val: unknown, fallback: unknown): UpdateType {
  const allowed = Object.values(UpdateType);
  if (typeof val === "string" && allowed.includes(val as UpdateType)) return val as UpdateType;
  if (typeof fallback === "string" && allowed.includes(fallback as UpdateType)) return fallback as UpdateType;
  return UpdateType.OTHER;
}

function validateImportance(val: unknown, updateType: unknown): UpdateImportance {
  const allowed = Object.values(UpdateImportance);
  if (typeof val === "string" && allowed.includes(val as UpdateImportance)) return val as UpdateImportance;
  if (updateType === "ADMIT_CARD" || updateType === "RESULT") return UpdateImportance.CRITICAL;
  if (updateType === "EXAM_DATE" || updateType === "ANSWER_KEY") return UpdateImportance.HIGH;
  return UpdateImportance.NORMAL;
}
