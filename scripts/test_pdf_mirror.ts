// ============================================================================
// SCRIPT: scripts/test_pdf_mirror.ts
// PURPOSE: Full verification suite for Subphase 2.4 Permanent PDF Mirroring
//          to Supabase Storage (Anti-404 Asset Mirroring).
// ============================================================================

import {
  ensureExamNoticesBucket,
  uploadPdfBufferToStorage,
  mirrorExamPdf,
  generateStoragePath,
  slugifyExamName,
  EXAM_NOTICES_BUCKET,
} from "../src/lib/sentinel/pdf-mirror";
import { prisma } from "../src/lib/prisma";

async function runTests() {
  console.log("=== SUBPHASE 2.4 PERMANENT PDF MIRRORING (ANTI-404) VERIFICATION ===");

  // Test 1: Slug Generation & Storage Path Formatting
  console.log("\n[Test 1] Testing Slug & Path Generation...");
  const slug = slugifyExamName("UPSC NDA & NA (II) 2026 Written Result");
  const path = generateStoragePath("UPSC NDA & NA (II) 2026 Written Result", "31328aff-9555-4818-8607-c443413ca0c0", 2026);
  console.log("Generated slug:", slug);
  console.log("Generated path:", path);
  if (!slug.includes("upsc-nda-na-ii-2026") || !path.startsWith("notices/2026/")) {
    throw new Error("Slug or storage path formatting error!");
  }
  console.log("✓ Slug and path generation passed.");

  // Test 2: Bucket & Access Policy Provisioning
  console.log("\n[Test 2] Ensuring Supabase Storage Bucket & Public Access Policies...");
  const bucketReady = await ensureExamNoticesBucket();
  console.log(`Bucket "${EXAM_NOTICES_BUCKET}" ready:`, bucketReady);
  if (!bucketReady) {
    throw new Error("Bucket provisioning failed!");
  }
  console.log("✓ Bucket and RLS policy verification passed.");

  // Test 3: Raw PDF Buffer Upload & CDN Access Verification
  console.log("\n[Test 3] Testing Raw PDF Buffer Upload & Public CDN URL Retrieval...");
  const samplePdfBytes = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\nxref\n0 4\ntrailer\n<< /Root 1 0 R >>\n%%EOF"
  );
  const testStoragePath = `notices/test/verification_sample_${Date.now()}.pdf`;
  const uploadResult = await uploadPdfBufferToStorage(samplePdfBytes, testStoragePath);
  console.log("Uploaded successfully:");
  console.log("- Public CDN URL:", uploadResult.publicUrl);
  console.log("- Size in bytes:", uploadResult.sizeBytes);

  if (!uploadResult.publicUrl || !uploadResult.publicUrl.includes(EXAM_NOTICES_BUCKET)) {
    throw new Error("Upload result did not produce a valid CDN URL!");
  }

  // Fetch the uploaded PDF via public CDN URL to verify it's live
  const cdnFetch = await fetch(uploadResult.publicUrl);
  console.log(`CDN HTTP GET status: ${cdnFetch.status} (${cdnFetch.statusText})`);
  console.log(`CDN Content-Type: ${cdnFetch.headers.get("content-type")}`);
  if (cdnFetch.status !== 200) {
    throw new Error(`CDN URL returned status ${cdnFetch.status}`);
  }
  console.log("✓ Direct CDN buffer upload and 200 OK fetch passed.");

  // Test 4: Live ExamUpdate Record Mirroring
  console.log("\n[Test 4] Testing Live Database Record PDF Mirroring...");
  const record = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
    orderBy: { detectedAt: "desc" },
  });

  if (!record) {
    throw new Error("No published ExamUpdate record found in database for testing!");
  }

  console.log(`Targeting record: "${record.title}" (${record.id})`);
  console.log(`Official Government URL: ${record.officialUrl}`);

  // Mirror using samplePdfBytes to simulate government PDF download
  const mirrorRes = await mirrorExamPdf(record.id, samplePdfBytes, { forceRemirror: true });
  console.log("Mirroring result:");
  console.log("- Success:", mirrorRes.success);
  console.log("- Cloud Mirror URL:", mirrorRes.cloudMirrorUrl);
  console.log("- Storage Path:", mirrorRes.storagePath);
  console.log("- Size:", mirrorRes.sizeBytes, "bytes");

  if (!mirrorRes.success || !mirrorRes.cloudMirrorUrl) {
    throw new Error(`Failed to mirror exam PDF: ${mirrorRes.error}`);
  }

  // Verify database record has updated cloudMirrorUrl and metadata
  const verifyDb = await prisma.examUpdate.findUnique({
    where: { id: record.id },
  });

  console.log("Database verification:");
  console.log("- Database cloudMirrorUrl:", verifyDb?.cloudMirrorUrl);
  const meta = (verifyDb?.pdfMetadata && typeof verifyDb.pdfMetadata === "object"
    ? verifyDb.pdfMetadata
    : {}) as Record<string, unknown>;
  console.log("- Database mirror metadata:", JSON.stringify(meta.mirror, null, 2));

  if (verifyDb?.cloudMirrorUrl !== mirrorRes.cloudMirrorUrl) {
    throw new Error("Database cloudMirrorUrl does not match mirror result!");
  }
  console.log("✓ Live database record mirroring and persistence passed.");

  // Test 5: Idempotency & Cache Hit Verification
  console.log("\n[Test 5] Testing Mirror Idempotency (Skipping redundant uploads)...");
  const repeatMirror = await mirrorExamPdf(record.id);
  console.log("Repeat mirror result:");
  console.log("- isAlreadyMirrored:", repeatMirror.isAlreadyMirrored);
  console.log("- cloudMirrorUrl:", repeatMirror.cloudMirrorUrl);
  if (!repeatMirror.isAlreadyMirrored) {
    throw new Error("Repeat mirror should have identified that the PDF is already mirrored!");
  }
  console.log("✓ Mirror idempotency verified.");

  console.log("\n=== ALL SUBPHASE 2.4 PDF MIRRORING TESTS PASSED 100%! ===");
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
