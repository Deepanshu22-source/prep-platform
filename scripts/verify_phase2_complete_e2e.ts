// ============================================================================
// SCRIPT: scripts/verify_phase2_complete_e2e.ts
// PURPOSE: Complete Master End-to-End Verification Suite for Phase 2.
//          Validates Subphase 2.1, 2.2, 2.3, and 2.4 in a unified pipeline run.
// ============================================================================

import fs from "fs";
import { inspectNoticePdf, inspectAndSaveExamUpdate } from "../src/lib/sentinel/pdf-deep-inspector";
import { extractCutoffTable, hasCutoffData, normalizeExamCategory } from "../src/lib/sentinel/cutoff-extractor";
import { generateSyllabusDiff, hasSyllabusChangeIntent } from "../src/lib/sentinel/syllabus-diff-engine";
import { mirrorExamPdf, ensureExamNoticesBucket, uploadPdfBufferToStorage, EXAM_NOTICES_BUCKET } from "../src/lib/sentinel/pdf-mirror";
import { prisma } from "../src/lib/prisma";

const SAMPLE_LOCAL_PDF = "/Users/deepanshugupta/.gemini/antigravity/brain/ad13eb5e-6a3c-44e8-8e57-aa9e8e997401/.user_uploaded/media_1791910446715_377bdfea.pdf";

const SAMPLE_CUTOFF_TEXT = `
STAFF SELECTION COMMISSION
Combined Graduate Level Examination (Tier-I), 2025 – Result of Tier-I Examination
The category-wise cut-off marks and number of candidates shortlisted for Tier-II are as follows:

List-1: Post of Junior Statistical Officer (JSO)
Category | Cut-off Marks | Candidates Available
UR | 168.53975 | 2405
OBC | 165.86432 | 3120
EWS | 162.24150 | 1850
SC | 148.90234 | 2100
ST | 146.12450 | 950

Maximum Marks: 200.
`;

const SAMPLE_SYLLABUS_REVISION_TEXT = `
NATIONAL TESTING AGENCY (NTA)
PUBLIC NOTICE: REVISED SYLLABUS AND SCHEME OF EXAMINATION FOR NEET (UG) 2026

1. The National Testing Agency has finalized the revised syllabus for NEET (UG) 2026.
2. The following topics have been DELETED from NEET (UG) 2026:
   - Physics: Communication Systems, Rolling Motion, Doppler Effect in Sound.
   - Chemistry: States of Matter (Solid State), Hydrogen, s-Block Elements.
   - Biology: Digestion and Absorption, Transport in Plants.

3. The following topics have been ADDED to the syllabus:
   - Physics: Experimental Skills (Vernier Calipers, Screw Gauge).
   - Chemistry: Principles Related to Practical Chemistry (Flame test).
   - Biology: Plant Families (Malvaceae, Cruciferae); Dengue and Chikungunya.

4. SCHEME OF EXAMINATION:
   - Duration: 200 minutes.
   - Section B: 15 questions, attempt any 10.
   - Negative Marking: 1 mark deducted per wrong answer.
`;

async function runMasterVerification() {
  console.log("================================================================================");
  console.log("       PREPPLATFORM PHASE 2 MASTER END-TO-END VERIFICATION SUITE               ");
  console.log("================================================================================\n");

  const startTime = Date.now();
  let step = 1;

  // --------------------------------------------------------------------------
  // STAGE 1: SUBPHASE 2.1 (PDF Byte Streamer & Vision OCR Fallback)
  // --------------------------------------------------------------------------
  console.log(`[Stage ${step++}] Testing Subphase 2.1: PDF Byte Slicing & Native Inspection...`);
  if (!fs.existsSync(SAMPLE_LOCAL_PDF)) {
    throw new Error(`Sample PDF not found at ${SAMPLE_LOCAL_PDF}`);
  }
  const rawPdfBuffer = fs.readFileSync(SAMPLE_LOCAL_PDF);
  console.log(`  • Loaded sample PDF: ${(rawPdfBuffer.length / 1024 / 1024).toFixed(2)} MB`);

  const inspectionNative = await inspectNoticePdf(rawPdfBuffer, { maxPages: 2 });
  console.log(`  • Sliced & Inspected: ${inspectionNative.inspectedPages} of ${inspectionNative.totalPages} pages in ${inspectionNative.durationMs}ms`);
  console.log(`  • Method: ${inspectionNative.extractionMethod}, Characters: ${inspectionNative.characterCount}`);
  if (inspectionNative.characterCount < 100) {
    throw new Error("Native inspection extracted insufficient text!");
  }
  console.log("  ✓ Subphase 2.1 Native extraction verified.");

  console.log(`\n[Stage ${step++}] Testing Subphase 2.1: Gemini 3.5 Flash Multimodal Vision OCR...`);
  const inspectionVision = await inspectNoticePdf(rawPdfBuffer, {
    maxPages: 1,
    forceVisionOcr: true,
    contextHint: "Official Government Exam Circular Notice",
  });
  console.log(`  • Vision OCR Method: ${inspectionVision.extractionMethod}`);
  console.log(`  • Characters Transcribed: ${inspectionVision.characterCount} in ${inspectionVision.durationMs}ms`);
  if (!inspectionVision.text || inspectionVision.extractionMethod !== "GEMINI_VISION_OCR") {
    throw new Error("Vision OCR fallback failed to engage!");
  }
  console.log("  ✓ Subphase 2.1 Multimodal Vision OCR verified.");

  // Small breather for API concurrency
  await new Promise((r) => setTimeout(r, 1500));

  // --------------------------------------------------------------------------
  // STAGE 2: SUBPHASE 2.2 (Cutoff Marks & Category Merit Table Extractor)
  // --------------------------------------------------------------------------
  console.log(`\n[Stage ${step++}] Testing Subphase 2.2: Category Normalizer & Cutoff Extractor...`);
  const normUr = normalizeExamCategory("UNRESERVED");
  const normObc = normalizeExamCategory("OBC (Non Creamy Layer)");
  const normEws = normalizeExamCategory("Economically Weaker Section (EWS)");
  console.log(`  • Normalizer checks: UR=${normUr.category}, OBC=${normObc.category}, EWS=${normEws.category}`);
  if (normUr.category !== "UR" || normObc.category !== "OBC" || normEws.category !== "EWS") {
    throw new Error("Category normalizer failed!");
  }

  const hasCutoff = hasCutoffData(SAMPLE_CUTOFF_TEXT);
  console.log(`  • Cutoff Intent Gate: ${hasCutoff}`);
  if (!hasCutoff) throw new Error("Cutoff intent gate failed!");

  const cutoffTable = await extractCutoffTable(SAMPLE_CUTOFF_TEXT, "SSC CGL Tier 1");
  console.log(`  • Extracted ${cutoffTable.categories.length} cutoff categories for "${cutoffTable.examName}"`);
  console.log(`  • Max Score: ${cutoffTable.maxMarks}, Total Shortlisted: ${cutoffTable.totalCandidatesShortlisted}`);
  cutoffTable.categories.slice(0, 3).forEach((c) => {
    console.log(`    - ${c.category}: ${c.cutoffMarks} marks (${c.candidatesAvailable ?? "N/A"} candidates)`);
  });

  if (!cutoffTable.hasCutoffData || cutoffTable.categories.length === 0) {
    throw new Error("Cutoff extraction failed to produce structured rows!");
  }
  console.log("  ✓ Subphase 2.2 Cutoff & Merit Table Extractor verified.");

  // Small breather for API concurrency
  await new Promise((r) => setTimeout(r, 1500));

  // --------------------------------------------------------------------------
  // STAGE 3: SUBPHASE 2.3 (Syllabus Difference Engine)
  // --------------------------------------------------------------------------
  console.log(`\n[Stage ${step++}] Testing Subphase 2.3: Syllabus Difference Engine against Database Chapters...`);
  const hasDiffIntent = hasSyllabusChangeIntent(SAMPLE_SYLLABUS_REVISION_TEXT);
  console.log(`  • Syllabus Intent Gate: ${hasDiffIntent}`);
  if (!hasDiffIntent) throw new Error("Syllabus intent gate failed!");

  const syllabusDiff = await generateSyllabusDiff(SAMPLE_SYLLABUS_REVISION_TEXT, "NEET UG");
  console.log(`  • Diff Summary: ${syllabusDiff.overviewSummary.slice(0, 120)}...`);
  console.log(`  • Added Topics: ${syllabusDiff.addedTopics.length}, Removed Topics: ${syllabusDiff.removedTopics.length}`);
  console.log(`  • Pattern Shifts: ${syllabusDiff.patternChanges.length}, Student Action Items: ${syllabusDiff.studentActionChecklist.length}`);
  if (!syllabusDiff.hasSyllabusChanges || syllabusDiff.addedTopics.length === 0 || syllabusDiff.removedTopics.length === 0) {
    throw new Error("Syllabus Diff engine failed to detect topic additions or deletions!");
  }
  console.log("  ✓ Subphase 2.3 Syllabus Difference Engine verified.");

  // --------------------------------------------------------------------------
  // STAGE 4: SUBPHASE 2.4 (Supabase Storage Permanent PDF Mirroring - Anti-404)
  // --------------------------------------------------------------------------
  console.log(`\n[Stage ${step++}] Testing Subphase 2.4: Supabase Storage Bucket & Public CDN Mirroring...`);
  const bucketOk = await ensureExamNoticesBucket();
  console.log(`  • Bucket "${EXAM_NOTICES_BUCKET}" ready in Supabase: ${bucketOk}`);
  if (!bucketOk) throw new Error("Supabase Storage bucket provisioning failed!");

  const sampleUploadPath = `notices/test/master_e2e_verify_${Date.now()}.pdf`;
  const uploadResult = await uploadPdfBufferToStorage(rawPdfBuffer.slice(0, 4096), sampleUploadPath);
  console.log(`  • CDN Public URL: ${uploadResult.publicUrl}`);

  // Fetch from public CDN to guarantee HTTP 200
  const cdnFetch = await fetch(uploadResult.publicUrl);
  console.log(`  • Public CDN HTTP Response: ${cdnFetch.status} ${cdnFetch.statusText} (Content-Type: ${cdnFetch.headers.get("content-type")})`);
  if (cdnFetch.status !== 200) {
    throw new Error(`Public CDN fetch failed with status ${cdnFetch.status}!`);
  }
  console.log("  ✓ Subphase 2.4 Supabase Storage CDN upload & fetch verified.");

  // --------------------------------------------------------------------------
  // STAGE 5: FULL POSTGRESQL ATTACHMENT & UNIFIED PIPELINE INTEGRATION
  // --------------------------------------------------------------------------
  console.log(`\n[Stage ${step++}] Testing Unified Pipeline on a Live Database Record...`);
  const liveRecord = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
    orderBy: { detectedAt: "desc" },
  });

  if (!liveRecord) {
    throw new Error("No published ExamUpdate found in database!");
  }

  console.log(`  • Attaching full inspection & mirror to record: "${liveRecord.title}" (${liveRecord.id})`);

  // Mirror PDF to record
  const mirrorRes = await mirrorExamPdf(liveRecord.id, rawPdfBuffer.slice(0, 16384), { forceRemirror: true });
  console.log(`  • Mirrored to: ${mirrorRes.cloudMirrorUrl}`);

  // Attach cutoffs & syllabus diff into metadata
  const existingMeta = (liveRecord.pdfMetadata && typeof liveRecord.pdfMetadata === "object"
    ? liveRecord.pdfMetadata
    : {}) as Record<string, unknown>;

  await prisma.examUpdate.update({
    where: { id: liveRecord.id },
    data: {
      pdfText: inspectionNative.text.slice(0, 2500),
      pdfPageCount: inspectionNative.totalPages,
      isScannedPdf: inspectionNative.isScanned,
      pdfInspectionMethod: inspectionNative.extractionMethod,
      cloudMirrorUrl: mirrorRes.cloudMirrorUrl,
      pdfMetadata: {
        ...existingMeta,
        cutoffs: cutoffTable,
        syllabusDiff: syllabusDiff,
        mirror: {
          mirroredAt: new Date().toISOString(),
          storagePath: mirrorRes.storagePath,
          sizeBytes: mirrorRes.sizeBytes,
        },
      } as unknown as import("@prisma/client").Prisma.InputJsonValue,
    },
  });

  // Re-verify from database
  const verifiedRecord = await prisma.examUpdate.findUnique({
    where: { id: liveRecord.id },
  });

  console.log("  • Record Verification in PostgreSQL:");
  console.log(`    - pdfPageCount: ${verifiedRecord?.pdfPageCount}`);
  console.log(`    - pdfInspectionMethod: ${verifiedRecord?.pdfInspectionMethod}`);
  console.log(`    - cloudMirrorUrl: ${verifiedRecord?.cloudMirrorUrl}`);
  const verifiedMeta = verifiedRecord?.pdfMetadata as Record<string, unknown>;
  console.log(`    - pdfMetadata.cutoffs present: ${Boolean(verifiedMeta?.cutoffs)}`);
  console.log(`    - pdfMetadata.syllabusDiff present: ${Boolean(verifiedMeta?.syllabusDiff)}`);
  console.log(`    - pdfMetadata.mirror present: ${Boolean(verifiedMeta?.mirror)}`);

  if (!verifiedRecord?.cloudMirrorUrl || !verifiedMeta?.cutoffs || !verifiedMeta?.syllabusDiff) {
    throw new Error("Database persistence verification failed!");
  }
  console.log("  ✓ Database record persistence & schema validation verified.");

  // --------------------------------------------------------------------------
  // STAGE 6: LIVE WEB UI HTTP HEALTH VERIFICATION
  // --------------------------------------------------------------------------
  console.log(`\n[Stage ${step++}] Verifying Next.js Server Pages (Port 3000)...`);
  const updatesRes = await fetch("http://localhost:3000/updates");
  const adminRes = await fetch("http://localhost:3000/admin/live-updates");
  console.log(`  • GET /updates status: ${updatesRes.status} (${updatesRes.statusText})`);
  console.log(`  • GET /admin/live-updates status: ${adminRes.status} (${adminRes.statusText})`);
  if (updatesRes.status !== 200 || adminRes.status !== 200) {
    throw new Error("One or more Next.js web pages failed to respond with 200 OK!");
  }
  console.log("  ✓ Web portal & Admin Live Desk HTTP health verified.");

  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log("\n================================================================================");
  console.log(`🏆 ALL PHASE 2 END-TO-END PIPELINES PASSED 100% IN ${totalDuration} SECONDS!`);
  console.log("   - Subphase 2.1: PDF Byte Slicing & Vision OCR [PASS]");
  console.log("   - Subphase 2.2: Cutoff & Category Extractor   [PASS]");
  console.log("   - Subphase 2.3: Syllabus Difference Engine     [PASS]");
  console.log("   - Subphase 2.4: Anti-404 Supabase CDN Mirror  [PASS]");
  console.log("   - Database & UI Integration                   [PASS]");
  console.log("================================================================================\n");
}

runMasterVerification().catch((err) => {
  console.error("\n❌ Master verification failed:", err);
  process.exit(1);
});
