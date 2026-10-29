// ============================================================================
// FILE: src/lib/sentinel/pdf-vision-ocr.ts
// PURPOSE: Multimodal Vision OCR fallback powered by Gemini 3.5 Flash.
//          Transcribes physical scanned printouts, signed notices, and official
//          circulars where native PDF text extractors encounter 0 characters.
// ============================================================================

import { GoogleGenAI } from "@google/genai";
import { cleanPdfText } from "./pdf-inspector";

// ============================================================================
// TYPES
// ============================================================================

export interface VisionOcrResult {
  /** Transcribed text from the visual PDF pages */
  text: string;

  /** Total characters transcribed */
  characterCount: number;

  /** Estimated confidence score (0.0 to 1.0) */
  confidence: number;

  /** Duration of the OCR inference in milliseconds */
  durationMs: number;

  /** Whether the OCR succeeded */
  success: boolean;

  /** Error message if failed */
  error?: string;
}

// ============================================================================
// SYSTEM PROMPT
// ============================================================================

const VISION_OCR_SYSTEM_PROMPT = `
You are the Chief Document Extraction & OCR Engine for PrepPlatform, India's leading competitive exam portal.
You are inspecting an official government circular or exam notice (UPSC, SSC, NTA, IBPS, CBSE, or State Public Service Commissions).
This document is a scanned physical printout, circular notification, or signed declaration.

YOUR TASK:
Transcribe the visible content of this document completely and accurately.

STRICT INSTRUCTIONS:
1. Transcribe all official details verbatim:
   - Official File / Circular Numbers (e.g., "F.No. 3/1/2026-P&P-I", "Notice No. 12/2026")
   - Conducting body and department name
   - Exam name and session (e.g., "Combined Graduate Level Examination, 2026")
   - Important dates (Notification date, Exam dates, Admit Card download dates, Result declaration dates)
2. TABULAR PRESERVATION:
   - If the document contains category cut-off marks (UR, OBC, SC, ST, EWS, ESM, PwD), transcribe them as clean Markdown tables.
   - If the document lists exam shifts, shift timings, or reporting times, preserve them in tabular format.
3. BILINGUAL CONTENT:
   - Transcribe both English and Devanagari Hindi text accurately as printed.
4. FORMATTING:
   - Output clean Markdown text with headings, bullet points, and tables.
   - Do NOT include conversational filler like "Here is the transcription:" or "Based on the image...". Start directly with the transcribed notice content.
`;

// ============================================================================
// CLIENT SINGLETON
// ============================================================================

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("[PdfVisionOcr] GEMINI_API_KEY environment variable is not configured.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

// ============================================================================
// CORE OCR FUNCTION
// ============================================================================

/**
 * Executes Gemini 3.5 Flash Vision OCR on a sliced PDF buffer.
 *
 * @param pdfBuffer Sliced PDF buffer (typically 1-2 pages)
 * @param promptContext Optional contextual guidance (e.g. "Notice from SSC regarding CGL Tier 1")
 */
export async function performVisionOcr(
  pdfBuffer: Buffer,
  promptContext?: string
): Promise<VisionOcrResult> {
  const startTime = Date.now();

  try {
    const ai = getAiClient();
    const base64Data = pdfBuffer.toString("base64");

    const promptText = promptContext
      ? `${VISION_OCR_SYSTEM_PROMPT}\n\nAdditional Context:\n${promptContext}`
      : VISION_OCR_SYSTEM_PROMPT;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: "application/pdf",
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
      ],
      config: {
        maxOutputTokens: 3000,
        temperature: 0.1, // Low temperature for high OCR fidelity
      },
    });

    const rawOutput = response.text || "";
    const cleaned = cleanPdfText(rawOutput);
    const durationMs = Date.now() - startTime;

    if (!cleaned) {
      return {
        text: "",
        characterCount: 0,
        confidence: 0,
        durationMs,
        success: false,
        error: "Gemini Vision OCR returned an empty transcription.",
      };
    }

    return {
      text: cleaned,
      characterCount: cleaned.length,
      confidence: 0.96,
      durationMs,
      success: true,
    };
  } catch (error: unknown) {
    const durationMs = Date.now() - startTime;
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[PdfVisionOcr] Error during Vision OCR inference: ${msg}`);

    return {
      text: "",
      characterCount: 0,
      confidence: 0,
      durationMs,
      success: false,
      error: msg,
    };
  }
}
