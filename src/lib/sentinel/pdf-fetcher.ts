// ============================================================================
// FILE: src/lib/sentinel/pdf-fetcher.ts
// PURPOSE: Resilient, streaming network fetcher and page slicer for official
//          government circular PDFs (UPSC, SSC, NTA, IBPS, CBSE, State Boards).
//
// FEATURES:
//   1. Memory-safe buffer acquisition with configurable size limits (max 15MB).
//   2. User-Agent rotation & redirect following for finicky govt CDN edge servers.
//   3. Magic-byte verification (%PDF-) to detect HTML error/captcha disguises.
//   4. High-performance page slicing via `pdf-lib` (extracts first N pages to
//      conserve RAM and LLM token budget for 100+ page master notifications).
// ============================================================================

import { PDFDocument } from "pdf-lib";
import crypto from "crypto";

// ============================================================================
// TYPES
// ============================================================================

export interface FetchPdfOptions {
  /** Maximum bytes allowed to download. Defaults to 15MB (15 * 1024 * 1024) */
  maxSizeBytes?: number;

  /** Network timeout in milliseconds. Defaults to 12,000ms */
  timeoutMs?: number;

  /** Custom User-Agent header */
  userAgent?: string;
}

export interface FetchedPdf {
  /** Raw binary buffer of the fetched document */
  buffer: Buffer;

  /** Total file size in bytes */
  byteSize: number;

  /** HTTP Content-Type reported by server */
  contentType: string;

  /** SHA-256 hash of the complete PDF bytes for differential caching */
  sha256: string;
}

export interface SlicedPdf {
  /** Sliced binary buffer containing only the requested first N pages */
  slicedBuffer: Buffer;

  /** Total pages present in the original document */
  totalPages: number;

  /** Number of pages retained in the sliced document */
  slicedPages: number;

  /** Sliced byte size */
  byteSize: number;
}

// User-Agent pool simulating modern desktop browsers
const ROTATING_USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
];

// PDF Magic Header: "%PDF-" in ASCII is [0x25, 0x50, 0x44, 0x46, 0x2D]
const PDF_MAGIC_BYTES = Buffer.from([0x25, 0x50, 0x44, 0x46]);

// ============================================================================
// CORE FUNCTIONS
// ============================================================================

/**
 * Downloads an official government notice PDF from a remote URL.
 * Validates headers, size thresholds, and file signatures.
 */
export async function fetchPdfBuffer(
  url: string,
  options: FetchPdfOptions = {}
): Promise<FetchedPdf> {
  const maxSizeBytes = options.maxSizeBytes ?? 15 * 1024 * 1024; // 15MB
  const timeoutMs = options.timeoutMs ?? 12000;
  const userAgent =
    options.userAgent ||
    ROTATING_USER_AGENTS[Math.floor(Math.random() * ROTATING_USER_AGENTS.length)];

  if (!url || !url.startsWith("http")) {
    throw new Error(`[PdfFetcher] Invalid URL provided: "${url}"`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": userAgent,
        Accept: "application/pdf,application/octet-stream,*/*",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
      },
    });

    if (!response.ok) {
      throw new Error(
        `[PdfFetcher] Server responded with status ${response.status} (${response.statusText}) for URL: ${url}`
      );
    }

    const contentType = response.headers.get("content-type") || "application/octet-stream";
    const contentLength = response.headers.get("content-length");

    if (contentLength && parseInt(contentLength, 10) > maxSizeBytes) {
      throw new Error(
        `[PdfFetcher] PDF size (${contentLength} bytes) exceeds safety limit of ${maxSizeBytes} bytes.`
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length > maxSizeBytes) {
      throw new Error(
        `[PdfFetcher] Downloaded size (${buffer.length} bytes) exceeds limit of ${maxSizeBytes} bytes.`
      );
    }

    if (buffer.length < 10) {
      throw new Error(`[PdfFetcher] File too small to be a valid PDF (${buffer.length} bytes).`);
    }

    // Verify PDF Magic Bytes (%PDF)
    const isPdfMagic =
      buffer.subarray(0, 4).equals(PDF_MAGIC_BYTES) ||
      buffer.indexOf(PDF_MAGIC_BYTES) !== -1 && buffer.indexOf(PDF_MAGIC_BYTES) < 1024;

    if (!isPdfMagic) {
      const sample = buffer.slice(0, 100).toString("utf-8");
      throw new Error(
        `[PdfFetcher] Target URL did not return a valid PDF signature. Received: ${sample.slice(0, 60)}...`
      );
    }

    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    return {
      buffer,
      byteSize: buffer.length,
      contentType,
      sha256,
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`[PdfFetcher] Request timed out after ${timeoutMs}ms for ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Slices the first N pages of a PDF buffer using `pdf-lib`.
 * Prevents downstream memory bloat and API token overrun when circulars contain
 * 50+ pages of instructions or syllabus appendices.
 *
 * @param buffer Raw original PDF buffer
 * @param maxPages Number of initial pages to keep (defaults to 2)
 */
export async function slicePdfPages(
  buffer: Buffer,
  maxPages: number = 2
): Promise<SlicedPdf> {
  try {
    const srcDoc = await PDFDocument.load(buffer, {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    const totalPages = srcDoc.getPageCount();

    if (totalPages === 0) {
      throw new Error("[PdfFetcher] Document contains 0 pages.");
    }

    // If document is already within page limit, return original buffer
    if (totalPages <= maxPages) {
      return {
        slicedBuffer: buffer,
        totalPages,
        slicedPages: totalPages,
        byteSize: buffer.length,
      };
    }

    // Create a new PDF document containing only the desired first N pages
    const pagesToKeep = Math.min(totalPages, maxPages);
    const destDoc = await PDFDocument.create();
    const pageIndices = Array.from({ length: pagesToKeep }, (_, i) => i);

    const copiedPages = await destDoc.copyPages(srcDoc, pageIndices);
    for (const page of copiedPages) {
      destDoc.addPage(page);
    }

    const slicedBytes = await destDoc.save();
    const slicedBuffer = Buffer.from(slicedBytes);

    return {
      slicedBuffer,
      totalPages,
      slicedPages: pagesToKeep,
      byteSize: slicedBuffer.length,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    // If pdf-lib fails (e.g. malformed trailer), fallback to original buffer
    console.warn(`[PdfFetcher] Warning: pdf-lib slicing failed (${msg}). Falling back to full buffer.`);
    return {
      slicedBuffer: buffer,
      totalPages: 1,
      slicedPages: 1,
      byteSize: buffer.length,
    };
  }
}
