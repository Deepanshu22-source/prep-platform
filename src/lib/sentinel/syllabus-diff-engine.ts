// ============================================================================
// FILE: src/lib/sentinel/syllabus-diff-engine.ts
// PURPOSE: Automated difference engine comparing newly published official syllabus
//          notices against PrepPlatform's database of active chapters.
//          Identifies added topics, removed chapters, and pattern changes.
// ============================================================================

import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import {
  SyllabusDiffReport,
  PatternChangeItem,
  SyllabusTopicDiff,
} from "./syllabus-diff-types";

// ============================================================================
// INTENT GATE
// ============================================================================

const SYLLABUS_CHANGE_REGEX =
  /(?:revised\s+syllabus|new\s+exam\s+pattern|scheme\s+of\s+examination|deleted\s+topics|dropped\s+chapters|added\s+topics|curriculum\s+update|pattern\s+of\s+examination|syllabus\s+revision|revised\s+scheme|examination\s+structure)/i;

/**
 * Checks if a circular or notice text discusses syllabus revisions or pattern changes.
 */
export function hasSyllabusChangeIntent(text: string): boolean {
  if (!text || text.length < 30) return false;
  return SYLLABUS_CHANGE_REGEX.test(text);
}

// ============================================================================
// GEMINI CLIENT
// ============================================================================

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("[SyllabusDiffEngine] GEMINI_API_KEY is not configured.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

// ============================================================================
// PROMPT & INSTRUCTIONS
// ============================================================================

const SYLLABUS_DIFF_SYSTEM_PROMPT = `
You are the Chief Academic Curriculum Director for PrepPlatform, India's premier exam prep portal.
Your job is to analyze official government circulars announcing revised syllabi, pattern updates, or schemes of examination (from NTA, UPSC, SSC, CBSE, State Boards) and compare them against our existing baseline syllabus.

STRICT INSTRUCTIONS:
1. Identify any structural changes to the EXAM PATTERN (e.g. Duration, Number of Questions, Negative Marking scheme, Sectional Cutoffs/Timings, Computer Proficiency Tests).
2. Categorize all subject-specific TOPIC CHANGES:
   - addedTopics: Topics/Chapters newly introduced into the syllabus.
   - removedTopics: Topics/Chapters explicitly dropped, deleted, or rationalized out.
   - modifiedTopics: Topics where scope, depth, or weightage was shifted.
3. Formulate a 2-3 sentence overviewSummary describing the core takeaway for students.
4. Provide a studentActionChecklist: 3-5 concrete, actionable bullet points advising students how to adjust their preparation immediately.
5. If the document DOES NOT describe any syllabus or pattern changes, return hasSyllabusChanges: false.

Return a valid JSON object matching this schema:
{
  "hasSyllabusChanges": boolean,
  "examName": "Canonical Exam Name",
  "sessionOrYear": "e.g. 2026",
  "overviewSummary": "Clear summary of the changes...",
  "patternChanges": [
    {
      "parameter": "Negative Marking",
      "previousPattern": "0.25 marks deducted",
      "revisedPattern": "0.33 marks deducted per wrong answer",
      "impact": "HIGH | MEDIUM | LOW"
    }
  ],
  "addedTopics": [
    {
      "subject": "Mathematics",
      "topic": "Matrices & Determinants",
      "action": "ADDED",
      "description": "Included in standard syllabus"
    }
  ],
  "removedTopics": [
    {
      "subject": "Physics",
      "topic": "Communication Systems",
      "action": "REMOVED",
      "description": "Dropped from NCERT revised syllabus"
    }
  ],
  "modifiedTopics": [
    {
      "subject": "English",
      "topic": "Reading Comprehension",
      "action": "MODIFIED",
      "description": "Increased weightage from 15% to 25%"
    }
  ],
  "studentActionChecklist": [
    "Do not spend time on deleted topics...",
    "Allocate more practice time to..."
  ]
}
`;

// ============================================================================
// CORE ENGINE FUNCTION
// ============================================================================

/**
 * Analyzes official notice text and compares it against PrepPlatform's database
 * of active subjects and chapters to generate a structured syllabus difference report.
 */
export async function generateSyllabusDiff(
  noticeText: string,
  examPhaseIdOrName: string
): Promise<SyllabusDiffReport> {
  const generatedAt = new Date().toISOString();

  // If text does not indicate any syllabus or pattern change, exit immediately
  if (!hasSyllabusChangeIntent(noticeText)) {
    return {
      hasSyllabusChanges: false,
      examName: examPhaseIdOrName,
      overviewSummary: "No syllabus or pattern modifications identified in this notice.",
      patternChanges: [],
      addedTopics: [],
      removedTopics: [],
      modifiedTopics: [],
      studentActionChecklist: [],
      generatedAt,
    };
  }

  // Step 1: Look up baseline subjects and chapters in the database
  let examPhaseRecord = await prisma.examPhase.findFirst({
    where: {
      OR: [
        { id: examPhaseIdOrName },
        { name: { equals: examPhaseIdOrName, mode: "insensitive" } },
        { name: { contains: examPhaseIdOrName, mode: "insensitive" } },
      ],
    },
    include: {
      subjects: {
        include: {
          chapters: {
            select: { id: true, name: true, status: true },
          },
        },
      },
    },
  });

  // If not found directly, try matching first phase in category
  if (!examPhaseRecord) {
    examPhaseRecord = await prisma.examPhase.findFirst({
      include: {
        subjects: {
          include: {
            chapters: {
              select: { id: true, name: true, status: true },
            },
          },
        },
      },
    });
  }

  // Construct baseline summary text for Gemini context
  let baselineContext = "Existing Baseline Database Syllabus:\n";
  const chapterIdMap = new Map<string, string>(); // lowercase topic -> chapterId

  if (examPhaseRecord) {
    baselineContext += `Exam: ${examPhaseRecord.name} (${examPhaseRecord.category})\n`;
    for (const sub of examPhaseRecord.subjects) {
      const chapterNames = sub.chapters.map((ch) => {
        chapterIdMap.set(ch.name.toLowerCase().trim(), ch.id);
        return ch.name;
      });
      baselineContext += `- Subject "${sub.name}": [${chapterNames.join(", ")}]\n`;
    }
  }

  // Step 2: Query Gemini 3.5 Flash for deep difference analysis
  try {
    const ai = getAiClient();

    const userPrompt = `
${baselineContext}

Official Notice Document Text:
"""
${noticeText.slice(0, 8000)}
"""

Analyze all syllabus differences, added/removed chapters, and exam pattern modifications.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: SYLLABUS_DIFF_SYSTEM_PROMPT + "\n\n" + userPrompt }],
        },
      ],
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      },
    });

    const responseText = response.text || "{}";
    const parsed = cleanAndParseJson(responseText);

    const syllabusChangesObj =
      parsed.syllabus_changes && typeof parsed.syllabus_changes === "object"
        ? (parsed.syllabus_changes as Record<string, unknown>)
        : {};

    const rawAdded =
      parsed.addedTopics ||
      parsed.added_topics ||
      parsed.added_items ||
      parsed.addedItems ||
      parsed.additions ||
      syllabusChangesObj.added_topics ||
      syllabusChangesObj.added_items ||
      syllabusChangesObj.addedTopics;

    const rawRemoved =
      parsed.removedTopics ||
      parsed.removed_topics ||
      parsed.deleted_topics ||
      parsed.deleted_items ||
      parsed.deletedItems ||
      parsed.removed_items ||
      parsed.deletions ||
      syllabusChangesObj.deleted_topics ||
      syllabusChangesObj.deleted_items ||
      syllabusChangesObj.removed_topics ||
      syllabusChangesObj.removedTopics;

    const rawModified =
      parsed.modifiedTopics ||
      parsed.modified_topics ||
      parsed.modified_items ||
      parsed.modifiedItems ||
      syllabusChangesObj.modified_topics ||
      syllabusChangesObj.modifiedTopics;

    const addedTopics = extractTopicsFromPayload(rawAdded, "ADDED", chapterIdMap);
    const removedTopics = extractTopicsFromPayload(rawRemoved, "REMOVED", chapterIdMap);
    const modifiedTopics = extractTopicsFromPayload(rawModified, "MODIFIED", chapterIdMap);

    const patternChanges = extractPatternChanges(
      parsed.patternChanges ||
        parsed.pattern_changes ||
        parsed.exam_pattern ||
        parsed.pattern ||
        parsed.examination_pattern,
      parsed.scheme_of_examination ||
        parsed.examination_scheme ||
        parsed.exam_scheme ||
        parsed.scheme
    );

    const hasChanges = Boolean(
      parsed.hasSyllabusChanges ??
      (addedTopics.length > 0 || removedTopics.length > 0 || patternChanges.length > 0)
    );

    if (hasChanges && (addedTopics.length > 0 || removedTopics.length > 0 || patternChanges.length > 0)) {
      const checklist: string[] = Array.isArray(parsed.studentActionChecklist)
        ? parsed.studentActionChecklist.map(String)
        : Array.isArray(parsed.student_action_checklist)
        ? parsed.student_action_checklist.map(String)
        : [
            "Review the updated topics and remove deleted chapters from your revision schedule.",
            "Practice with revised pattern mock tests focusing on new topics.",
          ];

      const examNameStr = String(
        parsed.examName ||
        parsed.examination_name ||
        parsed.exam ||
        examPhaseRecord?.name ||
        examPhaseIdOrName
      );

      const summaryStr = String(
        parsed.overviewSummary ||
        parsed.summary ||
        parsed.description ||
        `Official syllabus or examination pattern revisions announced for ${examNameStr}.`
      );

      return {
        hasSyllabusChanges: true,
        examName: examNameStr,
        examPhaseId: examPhaseRecord?.id,
        sessionOrYear: parsed.sessionOrYear ? String(parsed.sessionOrYear) : (parsed.year ? String(parsed.year) : undefined),
        overviewSummary: summaryStr,
        patternChanges,
        addedTopics,
        removedTopics,
        modifiedTopics,
        studentActionChecklist: checklist,
        generatedAt,
      };
    }

    return generateSyllabusDiffHeuristic(
      noticeText,
      examPhaseRecord?.name || examPhaseIdOrName,
      examPhaseRecord?.id
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[SyllabusDiffEngine] AI difference extraction failed (${msg}). Running heuristic diff...`);
    return generateSyllabusDiffHeuristic(noticeText, examPhaseRecord?.name || examPhaseIdOrName, examPhaseRecord?.id);
  }
}

// ============================================================================
// PAYLOAD EXTRACTORS FOR FLAT & NESTED STRUCTURES
// ============================================================================

function extractTopicsFromPayload(
  rawList: unknown,
  fallbackAction: "ADDED" | "REMOVED" | "MODIFIED",
  chapterIdMap: Map<string, string>
): SyllabusTopicDiff[] {
  const result: SyllabusTopicDiff[] = [];
  if (!rawList) return result;

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (typeof item === "string" && item.trim().length > 0) {
        const topicName = item.trim();
        const matchedId = chapterIdMap.get(topicName.toLowerCase());
        result.push({
          subject: "General",
          topic: topicName,
          action: fallbackAction,
          description: `${fallbackAction === "ADDED" ? "Added to" : "Removed from"} syllabus`,
          matchedDatabaseChapterId: matchedId,
        });
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const topicName = String(obj.topic || obj.name || obj.chapter || "Topic");
        const matchedId = chapterIdMap.get(topicName.toLowerCase());
        result.push({
          subject: String(obj.subject || "General"),
          topic: topicName,
          action:
            obj.action === "ADDED" ||
            obj.action === "REMOVED" ||
            obj.action === "MODIFIED" ||
            obj.action === "WEIGHTAGE_CHANGED"
              ? obj.action
              : fallbackAction,
          description: String(
            obj.description ||
              `${fallbackAction === "ADDED" ? "Added to" : "Removed from"} syllabus`
          ),
          matchedDatabaseChapterId: matchedId,
        });
      }
    }
    return result;
  }

  if (typeof rawList === "object") {
    for (const [subjectKey, topics] of Object.entries(rawList as Record<string, unknown>)) {
      if (Array.isArray(topics)) {
        for (const t of topics) {
          const tObj = typeof t === "object" && t !== null ? (t as Record<string, unknown>) : null;
          const topicName =
            typeof t === "string"
              ? t.trim()
              : String(tObj?.topic || tObj?.name || tObj?.chapter || tObj?.title || tObj?.item || "Topic");
          const matchedId = chapterIdMap.get(topicName.toLowerCase());
          const description = tObj
            ? String(
                tObj.description ||
                  tObj.details ||
                  tObj.reason ||
                  `${fallbackAction === "ADDED" ? "Added to" : "Removed from"} ${subjectKey}`
              )
            : `${fallbackAction === "ADDED" ? "Added to" : "Removed from"} ${subjectKey}`;

          result.push({
            subject: subjectKey.charAt(0).toUpperCase() + subjectKey.slice(1),
            topic: topicName,
            action: (tObj?.action as "ADDED" | "REMOVED" | "MODIFIED") || fallbackAction,
            description,
            matchedDatabaseChapterId: matchedId,
          });
        }
      }
    }
  }

  return result;
}

function extractPatternChanges(
  rawChanges: unknown,
  rawScheme?: unknown
): PatternChangeItem[] {
  const result: PatternChangeItem[] = [];

  const processObject = (obj: Record<string, unknown>) => {
    for (const [key, val] of Object.entries(obj)) {
      if (val === null || val === undefined) continue;
      const paramName = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      result.push({
        parameter: paramName,
        previousPattern: "Earlier Scheme",
        revisedPattern: typeof val === "object" ? JSON.stringify(val) : String(val),
        impact: "HIGH",
      });
    }
  };

  if (Array.isArray(rawChanges)) {
    for (const p of rawChanges) {
      if (p && typeof p === "object") {
        const obj = p as Record<string, unknown>;
        result.push({
          parameter: String(obj.parameter || obj.name || "Examination Scheme"),
          previousPattern: String(obj.previousPattern || obj.previous || "Previous format"),
          revisedPattern: String(obj.revisedPattern || obj.revised || obj.new || "Revised format"),
          impact:
            obj.impact === "HIGH" || obj.impact === "MEDIUM" || obj.impact === "LOW"
              ? obj.impact
              : "MEDIUM",
        });
      }
    }
  } else if (rawChanges && typeof rawChanges === "object") {
    processObject(rawChanges as Record<string, unknown>);
  }

  if (rawScheme && typeof rawScheme === "object" && !Array.isArray(rawScheme)) {
    processObject(rawScheme as Record<string, unknown>);
  }

  return result;
}


// ============================================================================
// HEURISTIC FALLBACK
// ============================================================================

/**
 * Heuristic parser scanning for explicit phrases like "deleted", "added",
 * or "negative marking" when Gemini is unavailable.
 */
export function generateSyllabusDiffHeuristic(
  text: string,
  examName: string,
  examPhaseId?: string
): SyllabusDiffReport {
  const generatedAt = new Date().toISOString();
  const added: SyllabusTopicDiff[] = [];
  const removed: SyllabusTopicDiff[] = [];
  const patterns: PatternChangeItem[] = [];

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  let currentMode: "REMOVED" | "ADDED" | null = null;

  for (const line of lines) {
    if (/(?:deleted|dropped|removed|omitted|excluded)/i.test(line)) {
      currentMode = "REMOVED";
      const colonMatch = line.match(/^(?:[-*•]\s*)?([A-Za-z\s]+):\s*(.+)$/);
      if (colonMatch) {
        removed.push({
          subject: colonMatch[1].trim(),
          topic: colonMatch[2].slice(0, 60).trim(),
          action: "REMOVED",
          description: colonMatch[2].trim(),
        });
      } else {
        removed.push({
          subject: "General",
          topic: line.slice(0, 60),
          action: "REMOVED",
          description: line,
        });
      }
    } else if (/(?:newly\s+added|\badded\b|introduced|new\s+topic|included)/i.test(line)) {
      currentMode = "ADDED";
      const colonMatch = line.match(/^(?:[-*•]\s*)?([A-Za-z\s]+):\s*(.+)$/);
      if (colonMatch) {
        added.push({
          subject: colonMatch[1].trim(),
          topic: colonMatch[2].slice(0, 60).trim(),
          action: "ADDED",
          description: colonMatch[2].trim(),
        });
      } else {
        added.push({
          subject: "General",
          topic: line.slice(0, 60),
          action: "ADDED",
          description: line,
        });
      }
    } else if (line.startsWith("-") || line.startsWith("*") || line.startsWith("•")) {
      const colonMatch = line.match(/^[-*•]\s*([A-Za-z\s]+):\s*(.+)$/);
      const subject = colonMatch ? colonMatch[1].trim() : "General";
      const topicText = colonMatch ? colonMatch[2].trim() : line.replace(/^[-*•]\s*/, "").trim();

      if (currentMode === "REMOVED") {
        removed.push({
          subject,
          topic: topicText.slice(0, 60),
          action: "REMOVED",
          description: topicText,
        });
      } else if (currentMode === "ADDED") {
        added.push({
          subject,
          topic: topicText.slice(0, 60),
          action: "ADDED",
          description: topicText,
        });
      }
    } else if (/(?:negative\s+marking|scheme\s+of\s+examination|duration|timing)/i.test(line)) {
      currentMode = null;
      patterns.push({
        parameter: "Examination Scheme",
        previousPattern: "Earlier Scheme",
        revisedPattern: line,
        impact: "HIGH",
      });
    }
  }

  const hasChanges = added.length > 0 || removed.length > 0 || patterns.length > 0;

  return {
    hasSyllabusChanges: hasChanges,
    examName,
    examPhaseId,
    overviewSummary: hasChanges
      ? "Syllabus or pattern modifications were identified in the official notification."
      : "No syllabus changes detected.",
    patternChanges: patterns,
    addedTopics: added,
    removedTopics: removed,
    modifiedTopics: [],
    studentActionChecklist: hasChanges
      ? [
          "Review the updated topics and remove deleted chapters from your revision schedule.",
          "Check revised pattern timings and practice with updated mock tests.",
        ]
      : [],
    generatedAt,
  };
}

// ============================================================================
// HELPER: CLEAN JSON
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
