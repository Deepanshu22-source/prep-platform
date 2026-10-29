// ============================================================================
// FILE: src/lib/sentinel/pdf-deep-inspector.ts
// PURPOSE: Unified Master Deep Inspection Engine for official exam notices.
//          Bridges network fetching, page slicing, native parsing, and
//          multimodal Vision OCR fallback into a single robust API.
// ============================================================================

import { fetchPdfBuffer, slicePdfPages } from "./pdf-fetcher";
import { parsePdfNative, NativePdfParseResult } from "./pdf-inspector";
import { performVisionOcr } from "./pdf-vision-ocr";
import { extractCutoffTable, hasCutoffData } from "./cutoff-extractor";
import { ExtractedCutoffTable } from "./cutoff-types";
import { generateSyllabusDiff, hasSyllabusChangeIntent } from "./syllabus-diff-engine";
import { SyllabusDiffReport } from "./syllabus-diff-types";
import { mirrorExamPdf } from "./pdf-mirror";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";

// ============================================================================
// TYPES
// ============================================================================

export type PdfExtractionMethod = "NATIVE_TEXT" | "GEMINI_VISION_OCR" | "NONE";

export interface DeepInspectionOptions {
  /** Maximum pages from the start of the document to inspect (default: 2) */
  maxPages?: number;

  /** Force Vision OCR even if native text is present */
  forceVisionOcr?: boolean;

  /** Contextual hint about exam or portal to guide OCR prompt */
  contextHint?: string;

  /** Maximum byte download limit in bytes (default: 15MB) */
  maxSizeBytes?: number;

  /** Automatically mirror the raw PDF to Supabase Storage CDN (default: true) */
  autoMirror?: boolean;
}

export interface DeepInspectionResult {
  /** Source URL or identifier */
  url?: string;

  /** SHA-256 fingerprint of the complete PDF */
  sha256: string;

  /** Total file size in bytes */
  byteSize: number;

  /** Total pages in the original document */
  totalPages: number;

  /** Number of pages inspected */
  inspectedPages: number;

  /** Whether the document was identified as a physical scan */
  isScanned: boolean;

  /** The extraction technique used */
  extractionMethod: PdfExtractionMethod;

  /** The final extracted and cleaned text */
  text: string;

  /** Character count of the final extracted text */
  characterCount: number;

  /** Execution time in milliseconds */
  durationMs: number;

  /** Status message or diagnostic details */
  message: string;
}

// ============================================================================
// MASTER INSPECTION FUNCTION
// ============================================================================

/**
 * Performs deep inspection of a government circular PDF by URL or raw Buffer.
 * Automatically switches between local native extraction and Gemini Vision OCR.
 */
export async function inspectNoticePdf(
  source: string | Buffer,
  options: DeepInspectionOptions = {}
): Promise<DeepInspectionResult> {
  const startTime = Date.now();
  const maxPages = options.maxPages ?? 2;

  let originalBuffer: Buffer;
  let sourceUrl: string | undefined;
  let sha256: string;
  let totalByteSize: number;

  // Step 1: Acquire raw binary buffer
  if (typeof source === "string") {
    sourceUrl = source;
    console.log(`[DeepInspector] Fetching PDF from: ${sourceUrl}`);
    const fetched = await fetchPdfBuffer(sourceUrl, {
      maxSizeBytes: options.maxSizeBytes,
    });
    originalBuffer = fetched.buffer;
    sha256 = fetched.sha256;
    totalByteSize = fetched.byteSize;
  } else {
    originalBuffer = source;
    totalByteSize = originalBuffer.length;
    sha256 = crypto.createHash("sha256").update(originalBuffer).digest("hex");
  }

  // Step 2: Slice the first N pages to keep processing memory-safe & lean
  const { slicedBuffer, totalPages, slicedPages } = await slicePdfPages(
    originalBuffer,
    maxPages
  );

  console.log(
    `[DeepInspector] Document loaded: ${totalPages} total pages (sliced to ${slicedPages} pages, ${slicedBuffer.length} bytes)`
  );

  // Step 3: Run native text extraction first (unless forced OCR)
  let nativeResult: NativePdfParseResult = {
    text: "",
    pageCount: totalPages,
    characterCount: 0,
    wordCount: 0,
    isScanned: true,
    scannedReason: "Forced OCR",
  };

  if (!options.forceVisionOcr) {
    nativeResult = await parsePdfNative(slicedBuffer);
  }

  // Step 4: Evaluate whether OCR is required
  const needsVisionOcr = options.forceVisionOcr || nativeResult.isScanned;

  if (!needsVisionOcr && nativeResult.characterCount >= 120) {
    const durationMs = Date.now() - startTime;
    console.log(
      `[DeepInspector] ✓ Native extraction succeeded (${nativeResult.characterCount} chars in ${durationMs}ms)`
    );

    return {
      url: sourceUrl,
      sha256,
      byteSize: totalByteSize,
      totalPages,
      inspectedPages: slicedPages,
      isScanned: false,
      extractionMethod: "NATIVE_TEXT",
      text: nativeResult.text,
      characterCount: nativeResult.characterCount,
      durationMs,
      message: `Extracted ${nativeResult.characterCount} characters natively across ${slicedPages} page(s).`,
    };
  }

  // Step 5: Execute Gemini Vision OCR fallback
  console.log(
    `[DeepInspector] 📷 Scanned notice detected (${nativeResult.scannedReason || "scanned"}). Engaging Gemini 3.5 Flash Vision OCR...`
  );

  const ocrResult = await performVisionOcr(slicedBuffer, options.contextHint);
  const durationMs = Date.now() - startTime;

  if (ocrResult.success && ocrResult.characterCount > 0) {
    console.log(
      `[DeepInspector] ✓ Gemini Vision OCR completed (${ocrResult.characterCount} chars in ${durationMs}ms)`
    );

    return {
      url: sourceUrl,
      sha256,
      byteSize: totalByteSize,
      totalPages,
      inspectedPages: slicedPages,
      isScanned: true,
      extractionMethod: "GEMINI_VISION_OCR",
      text: ocrResult.text,
      characterCount: ocrResult.characterCount,
      durationMs,
      message: `OCR transcribed ${ocrResult.characterCount} characters using Gemini 3.5 Flash.`,
    };
  }

  // If OCR failed but native had at least some text, fallback to whatever native found
  if (nativeResult.characterCount > 0) {
    return {
      url: sourceUrl,
      sha256,
      byteSize: totalByteSize,
      totalPages,
      inspectedPages: slicedPages,
      isScanned: true,
      extractionMethod: "NATIVE_TEXT",
      text: nativeResult.text,
      characterCount: nativeResult.characterCount,
      durationMs,
      message: `Vision OCR failed (${ocrResult.error || "unknown"}), retained partial native text.`,
    };
  }

  return {
    url: sourceUrl,
    sha256,
    byteSize: totalByteSize,
    totalPages,
    inspectedPages: slicedPages,
    isScanned: true,
    extractionMethod: "NONE",
    text: "",
    characterCount: 0,
    durationMs,
    message: `Inspection failed: ${ocrResult.error || "No readable content found."}`,
  };
}

// ============================================================================
// DATABASE ATTACHMENT FUNCTION
// ============================================================================

/**
 * Inspects the PDF for a specific ExamUpdate record in the database
 * and updates its fields with the extracted text and metadata.
 */
export async function inspectAndSaveExamUpdate(
  updateId: string,
  options: DeepInspectionOptions = {}
): Promise<{ success: boolean; updateId: string; result?: DeepInspectionResult; error?: string }> {
  try {
    const updateRecord = await prisma.examUpdate.findUnique({
      where: { id: updateId },
    });

    if (!updateRecord) {
      return { success: false, updateId, error: `ExamUpdate with ID "${updateId}" not found.` };
    }

    const targetUrl = updateRecord.officialUrl;

    if (!targetUrl || (!targetUrl.toLowerCase().endsWith(".pdf") && !targetUrl.includes("pdf") && !targetUrl.includes("attachment"))) {
      return {
        success: false,
        updateId,
        error: `Notice officialUrl "${targetUrl}" does not appear to be a PDF circular.`,
      };
    }

    const contextHint = `Exam: ${updateRecord.examName} (${updateRecord.category}). Title: ${updateRecord.title}`;

    const inspection = await inspectNoticePdf(targetUrl, {
      ...options,
      contextHint,
    });

    // Step 5: Check for category cutoffs if result notice or keywords detected
    let cutoffs: ExtractedCutoffTable | undefined;
    if (inspection.text && (hasCutoffData(inspection.text) || updateRecord.updateType === "RESULT")) {
      console.log(`[DeepInspector] Potential cutoff marks detected in text. Extracting structured merit table...`);
      const cutoffRes = await extractCutoffTable(inspection.text, updateRecord.examName);
      if (cutoffRes.hasCutoffData) {
        cutoffs = cutoffRes;
        console.log(`[DeepInspector] ✓ Extracted ${cutoffs.categories.length} category cutoff rows for "${updateRecord.examName}"`);
      }
    }

    // Step 6: Check for syllabus or pattern changes
    let syllabusDiff: SyllabusDiffReport | undefined;
    if (inspection.text && (hasSyllabusChangeIntent(inspection.text) || updateRecord.updateType === "SYLLABUS_CHANGE")) {
      console.log(`[DeepInspector] Potential syllabus/pattern changes detected. Generating diff against database chapters...`);
      const diffRes = await generateSyllabusDiff(inspection.text, updateRecord.examPhaseId || updateRecord.examName);
      if (diffRes.hasSyllabusChanges) {
        syllabusDiff = diffRes;
        console.log(`[DeepInspector] ✓ Generated syllabus diff for "${updateRecord.examName}" (${syllabusDiff.addedTopics.length} added, ${syllabusDiff.removedTopics.length} removed)`);
      }
    }

    // Update database record with inspection results
    const pdfMetadata: Record<string, unknown> = {
      sha256: inspection.sha256,
      byteSize: inspection.byteSize,
      inspectedPages: inspection.inspectedPages,
      durationMs: inspection.durationMs,
      inspectedAt: new Date().toISOString(),
    };

    if (cutoffs) {
      pdfMetadata.cutoffs = cutoffs;
    }

    if (syllabusDiff) {
      pdfMetadata.syllabusDiff = syllabusDiff;
    }

    await prisma.examUpdate.update({
      where: { id: updateId },
      data: {
        pdfText: inspection.text || null,
        pdfPageCount: inspection.totalPages,
        isScannedPdf: inspection.isScanned,
        pdfInspectionMethod: inspection.extractionMethod,
        pdfMetadata: pdfMetadata as unknown as import("@prisma/client").Prisma.InputJsonValue,
      },
    });

    // Step 7: Auto-mirror PDF to Supabase Storage if not yet mirrored
    if (!updateRecord.cloudMirrorUrl && options.autoMirror !== false) {
      try {
        console.log(`[DeepInspector] Auto-mirroring PDF to Supabase Storage CDN...`);
        const mirrorRes = await mirrorExamPdf(updateId);
        if (mirrorRes.success && mirrorRes.cloudMirrorUrl) {
          console.log(`[DeepInspector] ✓ Auto-mirrored official PDF to: ${mirrorRes.cloudMirrorUrl}`);
        }
      } catch (mirrorErr) {
        console.warn(`[DeepInspector] Auto-mirror non-blocking warning:`, mirrorErr);
      }
    }

    return {
      success: true,
      updateId,
      result: inspection,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      updateId,
      error: msg,
    };
  }
}

/**
 * Extracts category cutoffs from an existing ExamUpdate's pdfText or triggers fresh inspection.
 */
export async function extractAndSaveCutoffs(
  updateId: string
): Promise<{ success: boolean; updateId: string; cutoffs?: ExtractedCutoffTable; error?: string }> {
  try {
    const record = await prisma.examUpdate.findUnique({
      where: { id: updateId },
    });

    if (!record) {
      return { success: false, updateId, error: `ExamUpdate "${updateId}" not found.` };
    }

    let textToAnalyze = record.pdfText;

    // If PDF text hasn't been extracted yet, trigger deep inspection first
    if (!textToAnalyze) {
      const inspectRes = await inspectAndSaveExamUpdate(updateId);
      if (!inspectRes.success || !inspectRes.result?.text) {
        return {
          success: false,
          updateId,
          error: inspectRes.error || "Failed to extract text from PDF.",
        };
      }
      textToAnalyze = inspectRes.result.text;
    }

    const cutoffs = await extractCutoffTable(textToAnalyze, record.examName);

    if (!cutoffs.hasCutoffData) {
      return {
        success: false,
        updateId,
        error: "No category cutoff marks or merit table found in this document.",
      };
    }

    const currentMeta = (record.pdfMetadata && typeof record.pdfMetadata === "object" ? record.pdfMetadata : {}) as Record<string, unknown>;
    const updatedMeta = { ...currentMeta, cutoffs };

    await prisma.examUpdate.update({
      where: { id: updateId },
      data: {
        pdfMetadata: updatedMeta as unknown as import("@prisma/client").Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      updateId,
      cutoffs,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, updateId, error: msg };
  }
}

/**
 * Generates and saves a syllabus difference report for a specific ExamUpdate.
 */
export async function extractAndSaveSyllabusDiff(
  updateId: string
): Promise<{ success: boolean; updateId: string; diff?: SyllabusDiffReport; error?: string }> {
  try {
    const record = await prisma.examUpdate.findUnique({
      where: { id: updateId },
    });

    if (!record) {
      return { success: false, updateId, error: `ExamUpdate "${updateId}" not found.` };
    }

    let textToAnalyze = record.pdfText;

    if (!textToAnalyze) {
      const inspectRes = await inspectAndSaveExamUpdate(updateId);
      if (!inspectRes.success || !inspectRes.result?.text) {
        return {
          success: false,
          updateId,
          error: inspectRes.error || "Failed to extract text from notice PDF.",
        };
      }
      textToAnalyze = inspectRes.result.text;
    }

    const diff = await generateSyllabusDiff(textToAnalyze, record.examPhaseId || record.examName);

    if (!diff.hasSyllabusChanges) {
      return {
        success: false,
        updateId,
        error: "No syllabus or exam pattern modifications found in this document.",
      };
    }

    const currentMeta = (record.pdfMetadata && typeof record.pdfMetadata === "object" ? record.pdfMetadata : {}) as Record<string, unknown>;
    const updatedMeta = { ...currentMeta, syllabusDiff: diff };

    await prisma.examUpdate.update({
      where: { id: updateId },
      data: {
        pdfMetadata: updatedMeta as unknown as import("@prisma/client").Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      updateId,
      diff,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, updateId, error: msg };
  }
}


