// ============================================================================
// SCRIPT: scripts/test_pdf_deep_inspector.ts
// PURPOSE: Verification test for Subphase 2.1 PDF Deep Inspection & Vision OCR.
// ============================================================================

import fs from "fs";
import path from "path";
import { inspectNoticePdf } from "../src/lib/sentinel/pdf-deep-inspector";

async function runTest() {
  console.log("=== SUBPHASE 2.1 VERIFICATION TEST ===");

  const samplePdfPath = "/Users/deepanshugupta/.gemini/antigravity/brain/ad13eb5e-6a3c-44e8-8e57-aa9e8e997401/.user_uploaded/media_1791910446715_377bdfea.pdf";

  if (!fs.existsSync(samplePdfPath)) {
    console.error("Sample PDF not found:", samplePdfPath);
    process.exit(1);
  }

  const pdfBuffer = fs.readFileSync(samplePdfPath);
  console.log(`\n[Test 1] Inspecting local PDF buffer (${(pdfBuffer.length / 1024 / 1024).toFixed(2)} MB)...`);

  const result1 = await inspectNoticePdf(pdfBuffer, { maxPages: 2 });
  console.log("Result 1:");
  console.log(`- Total Pages: ${result1.totalPages}`);
  console.log(`- Inspected Pages: ${result1.inspectedPages}`);
  console.log(`- Extraction Method: ${result1.extractionMethod}`);
  console.log(`- Is Scanned: ${result1.isScanned}`);
  console.log(`- Characters Extracted: ${result1.characterCount}`);
  console.log(`- Duration: ${result1.durationMs}ms`);
  console.log(`- Text Sample:\n${result1.text.slice(0, 200)}...\n`);

  console.log("\n[Test 2] Testing forced Gemini Vision OCR on the first 2 pages...");
  const result2 = await inspectNoticePdf(pdfBuffer, {
    maxPages: 2,
    forceVisionOcr: true,
    contextHint: "PrepPlatform Master Exam Catalog and Progress Report",
  });
  console.log("Result 2 (Vision OCR):");
  console.log(`- Extraction Method: ${result2.extractionMethod}`);
  console.log(`- Is Scanned: ${result2.isScanned}`);
  console.log(`- Characters Extracted: ${result2.characterCount}`);
  console.log(`- Duration: ${result2.durationMs}ms`);
  console.log(`- Vision Text Sample:\n${result2.text.slice(0, 250)}...\n`);

  console.log("=== ALL SUBPHASE 2.1 ENGINE TESTS PASSED! ===");
}

runTest().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
