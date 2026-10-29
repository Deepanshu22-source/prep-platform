// ============================================================================
// FILE: src/lib/sentinel/pdf-mirror.ts
// PURPOSE: Permanent PDF Asset Mirroring to Supabase Storage (Subphase 2.4).
//          Shields students from broken links, 404s, and 503 gateway timeouts
//          when official government portals (UPSC, SSC, NTA) crash under load.
// ============================================================================

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { fetchPdfBuffer } from "./pdf-fetcher";

export const EXAM_NOTICES_BUCKET = "exam-notices";

export interface MirrorPdfResult {
  success: boolean;
  updateId: string;
  cloudMirrorUrl?: string;
  storagePath?: string;
  sizeBytes?: number;
  isAlreadyMirrored?: boolean;
  error?: string;
}

export interface BatchMirrorReport {
  totalEvaluated: number;
  mirroredCount: number;
  skippedCount: number;
  failedCount: number;
  results: MirrorPdfResult[];
}

/**
 * Initializes a Supabase client configured for storage operations.
 */
function getStorageClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.warn("[PDFMirror] Supabase credentials missing in environment variables.");
    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

/**
 * Sanitizes an exam name into a URL-friendly filename slug.
 */
export function slugifyExamName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 50) || "exam-notice";
}

/**
 * Generates a clean, organized storage path in the format:
 * `notices/YYYY/exam-slug_shortId.pdf`
 */
export function generateStoragePath(examName: string, updateId: string, year?: number): string {
  const fileYear = year || new Date().getFullYear();
  const slug = slugifyExamName(examName);
  const shortId = updateId.replace(/-/g, "").slice(0, 8);
  return `notices/${fileYear}/${slug}_${shortId}.pdf`;
}

/**
 * Ensures that the `exam-notices` public storage bucket and necessary
 * access policies exist in Supabase via direct PostgreSQL execution.
 */
export async function ensureExamNoticesBucket(): Promise<boolean> {
  try {
    // 1. Insert bucket record if it does not already exist
    await prisma.$executeRawUnsafe(`
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('${EXAM_NOTICES_BUCKET}', '${EXAM_NOTICES_BUCKET}', true, 20971520, ARRAY['application/pdf'])
      ON CONFLICT (id) DO UPDATE SET public = true;
    `);

    // 2. Ensure RLS policies exist on storage.objects for public CDN reads and uploads
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies 
          WHERE schemaname = 'storage' AND tablename = 'objects' 
            AND policyname = 'Allow public uploads to exam-notices'
        ) THEN
          CREATE POLICY "Allow public uploads to exam-notices" 
            ON storage.objects FOR INSERT TO public 
            WITH CHECK (bucket_id = '${EXAM_NOTICES_BUCKET}');
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_policies 
          WHERE schemaname = 'storage' AND tablename = 'objects' 
            AND policyname = 'Allow public reads from exam-notices'
        ) THEN
          CREATE POLICY "Allow public reads from exam-notices" 
            ON storage.objects FOR SELECT TO public 
            USING (bucket_id = '${EXAM_NOTICES_BUCKET}');
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_policies 
          WHERE schemaname = 'storage' AND tablename = 'objects' 
            AND policyname = 'Allow public updates to exam-notices'
        ) THEN
          CREATE POLICY "Allow public updates to exam-notices" 
            ON storage.objects FOR UPDATE TO public 
            USING (bucket_id = '${EXAM_NOTICES_BUCKET}');
        END IF;
      END $$;
    `);

    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[PDFMirror] ensureExamNoticesBucket note: ${msg}`);
    return false;
  }
}

/**
 * Uploads a raw PDF binary buffer to the Supabase Storage bucket and returns
 * the public CDN URL.
 */
export async function uploadPdfBufferToStorage(
  pdfBuffer: Buffer,
  storagePath: string
): Promise<{ publicUrl: string; sizeBytes: number }> {
  const supabase = getStorageClient();
  if (!supabase) {
    throw new Error("Supabase Storage client could not be initialized.");
  }

  // Ensure storage bucket is ready
  await ensureExamNoticesBucket();

  const { error: uploadError } = await supabase.storage
    .from(EXAM_NOTICES_BUCKET)
    .upload(storagePath, pdfBuffer, {
      contentType: "application/pdf",
      upsert: true,
      cacheControl: "31536000", // 1 year cache for static official notices
    });

  if (uploadError) {
    throw new Error(`Failed to upload PDF to Supabase Storage: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(EXAM_NOTICES_BUCKET)
    .getPublicUrl(storagePath);

  if (!urlData?.publicUrl) {
    throw new Error("Could not retrieve public CDN URL for mirrored PDF.");
  }

  return {
    publicUrl: urlData.publicUrl,
    sizeBytes: pdfBuffer.length,
  };
}

/**
 * Mirrors the official PDF of a specific ExamUpdate record to Supabase Storage
 * and updates the record with the high-speed CDN URL.
 */
export async function mirrorExamPdf(
  updateId: string,
  customPdfBuffer?: Buffer,
  options: { forceRemirror?: boolean } = {}
): Promise<MirrorPdfResult> {
  try {
    const record = await prisma.examUpdate.findUnique({
      where: { id: updateId },
    });

    if (!record) {
      return {
        success: false,
        updateId,
        error: `ExamUpdate with ID "${updateId}" not found.`,
      };
    }

    // If already mirrored and not forced, return existing mirror
    if (record.cloudMirrorUrl && !options.forceRemirror && !customPdfBuffer) {
      return {
        success: true,
        updateId,
        cloudMirrorUrl: record.cloudMirrorUrl,
        isAlreadyMirrored: true,
      };
    }

    let bufferToUpload: Buffer;

    if (customPdfBuffer) {
      bufferToUpload = customPdfBuffer;
    } else {
      const targetUrl = record.officialUrl;
      if (!targetUrl) {
        return {
          success: false,
          updateId,
          error: "Record does not contain an officialUrl.",
        };
      }

      console.log(`[PDFMirror] Downloading notice PDF from: ${targetUrl}`);
      const fetched = await fetchPdfBuffer(targetUrl, { maxSizeBytes: 20 * 1024 * 1024 });
      bufferToUpload = fetched.buffer;
    }

    const storagePath = generateStoragePath(record.examName, record.id);
    console.log(`[PDFMirror] Uploading ${bufferToUpload.length} bytes to ${EXAM_NOTICES_BUCKET}/${storagePath}...`);

    const { publicUrl, sizeBytes } = await uploadPdfBufferToStorage(bufferToUpload, storagePath);

    // Update database record
    const existingMeta = (record.pdfMetadata && typeof record.pdfMetadata === "object"
      ? record.pdfMetadata
      : {}) as Record<string, unknown>;

    const updatedMeta = {
      ...existingMeta,
      mirror: {
        mirroredAt: new Date().toISOString(),
        storagePath,
        sizeBytes,
        sourceUrl: record.officialUrl,
      },
    };

    await prisma.examUpdate.update({
      where: { id: updateId },
      data: {
        cloudMirrorUrl: publicUrl,
        pdfMetadata: updatedMeta as unknown as import("@prisma/client").Prisma.InputJsonValue,
      },
    });

    console.log(`[PDFMirror] ✓ Successfully mirrored to CDN: ${publicUrl}`);

    return {
      success: true,
      updateId,
      cloudMirrorUrl: publicUrl,
      storagePath,
      sizeBytes,
      isAlreadyMirrored: false,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[PDFMirror] Error mirroring notice "${updateId}":`, msg);
    return {
      success: false,
      updateId,
      error: msg,
    };
  }
}

/**
 * Scans recent exam updates without a cloud mirror and mirrors their PDFs in batches.
 */
export async function batchMirrorExamPdfs(limit: number = 10): Promise<BatchMirrorReport> {
  const unmirroredNotices = await prisma.examUpdate.findMany({
    where: {
      cloudMirrorUrl: null,
      officialUrl: {
        contains: ".pdf",
        mode: "insensitive",
      },
    },
    take: limit,
    orderBy: { detectedAt: "desc" },
  });

  const report: BatchMirrorReport = {
    totalEvaluated: unmirroredNotices.length,
    mirroredCount: 0,
    skippedCount: 0,
    failedCount: 0,
    results: [],
  };

  for (const notice of unmirroredNotices) {
    const res = await mirrorExamPdf(notice.id);
    report.results.push(res);
    if (res.success) {
      if (res.isAlreadyMirrored) {
        report.skippedCount++;
      } else {
        report.mirroredCount++;
      }
    } else {
      report.failedCount++;
    }
  }

  return report;
}
