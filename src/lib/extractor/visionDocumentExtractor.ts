import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";
import os from "os";
import { PDFDocument } from "pdf-lib";
import { ExtractedQuestionItem } from "./tcsIonParser";

/**
 * Free-Tier Rate Limiter Token Bucket
 * Google AI Studio free tier limits: 15 Requests Per Minute (RPM) = 1 req every 4000ms.
 */
export class FreeTierRateLimiter {
  private lastRequestTime = 0;
  private minIntervalMs: number;

  constructor(minIntervalMs = 4050) {
    this.minIntervalMs = minIntervalMs;
  }

  async waitForSlot(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    if (elapsed < this.minIntervalMs) {
      const waitTime = this.minIntervalMs - elapsed;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    this.lastRequestTime = Date.now();
  }
}

const rateLimiter = new FreeTierRateLimiter();

export interface GeminiVisionExtractionOptions {
  pdfBuffer: Buffer;
  jobId: string;
  category?: string;
  examName?: string;
  syllabusTree?: Array<{ subject: string; sections: string[]; chapters?: string[] }>;
  onProgress?: (message: string, progressPercent: number) => Promise<void>;
}

/**
 * High-Precision Gemini Multimodal Vision Extractor
 * Slices PDF into overlapping windows, runs on Gemini Flash free-tier with 15 RPM rate limiting,
 * strictly preserves real official options, and handles NUMERICAL / INTEGER-type questions.
 */
export async function extractWithGeminiVision(
  options: GeminiVisionExtractionOptions
): Promise<ExtractedQuestionItem[]> {
  const {
    pdfBuffer,
    jobId,
    examName = "Competitive Exam",
    syllabusTree = [],
    onProgress
  } = options;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not configured");
  }

  const ai = new GoogleGenAI({ apiKey });

  let syllabusInstruction = "";
  if (syllabusTree.length > 0) {
    syllabusInstruction = `
CRITICAL INSTRUCTION FOR CATEGORIZATION:
You MUST map every question to one exact Subject and Section (and exact Chapter from 'chapters' when present) from the following official syllabus tree:
${JSON.stringify(syllabusTree, null, 2)}
Do NOT invent or paraphrase Subject, Section, or provided Chapter names. Only assign dynamic chapter names if a Subject has no 'chapters' listed.
`;
  }

  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const pageCount = pdfDoc.getPageCount();

  let allQuestions: any[] = [];
  const batchSize = 2; // Process 2-page slices with 1-page overlap

  for (let i = 0; i < pageCount; i += batchSize) {
    const endPage = Math.min(i + batchSize, pageCount);
    const progressPercent = Math.round((i / pageCount) * 100);

    if (onProgress) {
      await onProgress(`Processing pages ${i + 1} to ${endPage} of ${pageCount} with Gemini Vision...`, progressPercent);
    }

    try {
      // Create 2-page slice PDF
      const windowDoc = await PDFDocument.create();
      const pagesToCopy: number[] = [];
      for (let p = i; p < endPage; p++) {
        pagesToCopy.push(p);
      }
      // Overlap with next page if available
      if (endPage < pageCount && !pagesToCopy.includes(endPage)) {
        pagesToCopy.push(endPage);
      }

      const copiedPages = await windowDoc.copyPages(pdfDoc, pagesToCopy);
      copiedPages.forEach(p => windowDoc.addPage(p));

      const windowBytes = await windowDoc.save();
      const tempFilePath = path.join(os.tmpdir(), `${jobId}_slice_${i}.pdf`);
      fs.writeFileSync(tempFilePath, windowBytes);

      // Upload file to Gemini File API
      await rateLimiter.waitForSlot();
      const uploadedFile = await ai.files.upload({
        file: tempFilePath,
        config: { mimeType: "application/pdf" }
      });

      // Cleanup local temp slice
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }

      const prompt = `
Extract ALL questions from this official exam paper segment with 100% precision.

CRITICAL ACCURACY & REAL OPTION MANDATE:
1. OFFICIAL OPTIONS ONLY: Extract the REAL official options verbatim as printed on the page. NEVER fabricate, hallucinate, or create fake options. If an option is missing or damaged on the page, leave it empty.
2. NUMERICAL / INTEGER-TYPE QUESTIONS:
   - In exams like JEE Main, GATE, and Banking, some questions are NUMERICAL/INTEGER-TYPE without options.
   - For these questions, set "type": "NUMERICAL", leave optA, optB, optC, optD as null, and store the official numerical answer or range in "correctAnswer".
3. STANDARD MCQS:
   - Set "type": "MCQ".
   - Extract optA, optB, optC, optD.
   - Store official answer letter ("A", "B", "C", or "D") in "correctAnswer".
4. STRICT LATEX MATH:
   - ALL mathematical formulas, variables, and fractions MUST be in standard KaTeX LaTeX wrapped in single dollar signs ($x^2 + \\frac{a}{b}$).
5. READING COMPREHENSION PASSAGES:
   - If multiple questions depend on a common reading passage or Data Interpretation table, extract the full text in "passage" (and "passage_hi" if bilingual).
6. BILINGUAL DE-COUPLING:
   - If Hindi is printed beside or below English, place the Hindi text in "_hi" fields ("text_hi", "optA_hi", etc.).
   - Do NOT translate English to Hindi if Hindi is not visually on the page. Leave "_hi" fields blank.

${syllabusInstruction}
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          prompt,
          { fileData: { fileUri: uploadedFile.uri, mimeType: uploadedFile.mimeType } }
        ],
        config: {
          temperature: 0.0,
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                type: { type: "STRING", enum: ["MCQ", "NUMERICAL", "SUBJECTIVE"] },
                passage: { type: "STRING" },
                passage_hi: { type: "STRING" },
                text: { type: "STRING" },
                text_hi: { type: "STRING" },
                optA: { type: "STRING" },
                optA_hi: { type: "STRING" },
                optB: { type: "STRING" },
                optB_hi: { type: "STRING" },
                optC: { type: "STRING" },
                optC_hi: { type: "STRING" },
                optD: { type: "STRING" },
                optD_hi: { type: "STRING" },
                correctAnswer: { type: "STRING" },
                subject: { type: "STRING" },
                section: { type: "STRING" },
                chapter: { type: "STRING" },
                idealTime: { type: "INTEGER" }
              },
              required: ["type", "text", "correctAnswer", "subject", "chapter"]
            }
          }
        }
      });

      let responseText = response.text || "[]";
      if (!responseText.trim().endsWith("]")) {
        const lastBrace = responseText.lastIndexOf("}");
        if (lastBrace !== -1) {
          responseText = responseText.substring(0, lastBrace + 1) + "]";
        } else {
          responseText = "[]";
        }
      }

      const parsedSliceQuestions = JSON.parse(responseText);
      if (Array.isArray(parsedSliceQuestions)) {
        allQuestions = allQuestions.concat(parsedSliceQuestions);
      }

    } catch (sliceError: any) {
      console.error(`Gemini Vision slice ${i} error:`, sliceError);
    }
  }

  // Deduplicate overlapping questions
  const uniqueQuestionsMap = new Map<string, ExtractedQuestionItem>();

  const normalizeText = (text: string) => {
    if (!text) return "";
    return text.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  };

  allQuestions.forEach(q => {
    if (q.text) {
      const key = normalizeText(q.text).substring(0, 45) + (q.type === "MCQ" ? normalizeText(q.optA || "").substring(0, 20) : "");
      if (!uniqueQuestionsMap.has(key)) {
        // Auto-flagging heuristics
        let isFlagged = false;
        const flagReasons: string[] = [];

        if (q.type === "MCQ" && (!q.optA || !q.optB)) {
          isFlagged = true;
          flagReasons.push("Missing real options in source paper");
        }

        const textBlock = (q.text || "") + (q.passage || "");
        const dollarCount = (textBlock.match(/\$/g) || []).length;
        if (dollarCount % 2 !== 0) {
          isFlagged = true;
          flagReasons.push("Broken Math: Uneven '$' symbols");
        }

        uniqueQuestionsMap.set(key, {
          type: q.type || "MCQ",
          passage: q.passage || null,
          passage_hi: q.passage_hi || null,
          text: q.text,
          text_hi: q.text_hi || null,
          optA: q.type === "MCQ" ? (q.optA || null) : null,
          optA_hi: q.type === "MCQ" ? (q.optA_hi || null) : null,
          optB: q.type === "MCQ" ? (q.optB || null) : null,
          optB_hi: q.type === "MCQ" ? (q.optB_hi || null) : null,
          optC: q.type === "MCQ" ? (q.optC || null) : null,
          optC_hi: q.type === "MCQ" ? (q.optC_hi || null) : null,
          optD: q.type === "MCQ" ? (q.optD || null) : null,
          optD_hi: q.type === "MCQ" ? (q.optD_hi || null) : null,
          correctAnswer: q.correctAnswer || "A",
          subject: q.subject || "General",
          section: q.section || "General",
          chapter: q.chapter || "Mixed Practice",
          idealTime: q.idealTime || (q.type === "NUMERICAL" ? 90 : 60),
          isFlagged,
          flagReason: flagReasons.join(" | ") || undefined,
          sourceType: "GEMINI_VISION"
        });
      }
    }
  });

  return Array.from(uniqueQuestionsMap.values());
}
