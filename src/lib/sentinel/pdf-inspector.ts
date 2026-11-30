// ============================================================================
// FILE: src/lib/sentinel/pdf-inspector.ts
// PURPOSE: Fast, local PDF text extraction and scanned document detection
//          using `pdf-parse`.
//
// HEURISTICS:
//   Determines whether a government PDF has a searchable native text layer or
//   is a scanned physical printout/photocopy. If scanned (< 120 characters or
//   < 20 meaningful words), signals the pipeline to route the document to
//   Gemini Vision OCR.
// ============================================================================

// Note: `pdf-parse` is dynamically imported from `pdf-parse/lib/pdf-parse.js` inside
// `parsePdfNative` so its top-level `index.js` debug code never runs in Next.js
// serverless bundles (which throws ENOENT for `./test/data/05-versions-space.pdf`).

// ============================================================================
// TYPES
// ============================================================================

export interface NativePdfParseResult {
  /** Cleaned, normalized extracted text */
  text: string;

  /** Total pages detected by pdf-parse */
  pageCount: number;

  /** Number of raw characters extracted */
  characterCount: number;

  /** Number of distinct words extracted */
  wordCount: number;

  /** True if text extraction indicates an image/scanned notice */
  isScanned: boolean;

  /** Reason for scanned classification */
  scannedReason?: string;

  /** PDF document metadata (title, author, creationDate if present) */
  metadata?: Record<string, string>;
}

// Minimum character threshold across inspected pages to qualify as readable text
const MIN_READABLE_CHAR_THRESHOLD = 120;

// Minimum word count threshold
const MIN_READABLE_WORD_THRESHOLD = 20;

// ============================================================================
// CORE FUNCTIONS
// ============================================================================

/**
 * Parses a PDF buffer locally using `pdf-parse` and checks for searchable text.
 */
export async function parsePdfNative(buffer: Buffer): Promise<NativePdfParseResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse/lib/pdf-parse.js");
    const data = await pdfParse(buffer, {
      max: 5, // Inspect at most 5 pages for text density analysis
    });

    const rawText = data.text || "";
    const cleanedText = cleanPdfText(rawText);

    const characterCount = cleanedText.length;
    const words = cleanedText.split(/\s+/).filter((w) => w.length > 1);
    const wordCount = words.length;

    // Evaluate scanned criteria
    let isScanned = false;
    let scannedReason: string | undefined;

    if (characterCount < MIN_READABLE_CHAR_THRESHOLD) {
      isScanned = true;
      scannedReason = `Low character count (${characterCount} < ${MIN_READABLE_CHAR_THRESHOLD})`;
    } else if (wordCount < MIN_READABLE_WORD_THRESHOLD) {
      isScanned = true;
      scannedReason = `Low word count (${wordCount} < ${MIN_READABLE_WORD_THRESHOLD})`;
    } else {
      // Check alphanumeric character ratio to detect garbled fonts or symbol streams
      const alphanumericChars = (cleanedText.match(/[a-zA-Z0-9\u0900-\u097F]/g) || []).length;
      const alphaRatio = characterCount > 0 ? alphanumericChars / characterCount : 0;

      if (alphaRatio < 0.35) {
        isScanned = true;
        scannedReason = `Low alphanumeric ratio (${(alphaRatio * 100).toFixed(1)}% < 35%)`;
      }
    }

    const metadata: Record<string, string> = {};
    if (data.info) {
      for (const [k, v] of Object.entries(data.info)) {
        if (typeof v === "string" && v.trim().length > 0) {
          metadata[k] = v.trim();
        }
      }
    }

    return {
      text: cleanedText,
      pageCount: data.numpages || 1,
      characterCount,
      wordCount,
      isScanned,
      scannedReason,
      metadata,
    };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[PdfInspector] Native parse failed (${msg}). Marking as scanned for Vision OCR fallback.`);

    return {
      text: "",
      pageCount: 1,
      characterCount: 0,
      wordCount: 0,
      isScanned: true,
      scannedReason: `Parser exception: ${msg}`,
    };
  }
}

/**
 * Normalizes extracted PDF text by collapsing excess whitespace and carriage returns
 * while preserving paragraph breaks and tabular row structures.
 */
export function cleanPdfText(raw: string): string {
  if (!raw) return "";

  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Replace non-printable ASCII characters (except newline and tab)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    // Collapse lines with only spaces
    .replace(/^[ \t]+$/gm, "")
    // Collapse 3 or more consecutive newlines into 2
    .replace(/\n{3,}/g, "\n\n")
    // Collapse horizontal multi-spaces into single spaces
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
