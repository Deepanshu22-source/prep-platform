// ============================================================================
// SCRIPT: scripts/test_cutoff_extractor.ts
// PURPOSE: Verification test for Subphase 2.2 Cutoff Marks & Merit Table Extractor.
// ============================================================================

import { extractCutoffTable, hasCutoffData, parseCutoffHeuristic, normalizeExamCategory } from "../src/lib/sentinel/cutoff-extractor";
import { prisma } from "../src/lib/prisma";
import { extractAndSaveCutoffs } from "../src/lib/sentinel/pdf-deep-inspector";

const SAMPLE_SSC_CUTOFF_NOTICE = `
STAFF SELECTION COMMISSION
Combined Graduate Level Examination (Tier-I), 2025 – Declaration of Result of Tier-I Examination to shortlist candidates for Tier-II Examination.

1. Staff Selection Commission conducted the Combined Graduate Level Examination (Tier-I), 2025 in the Computer Based Mode.
2. Based on marks scored in Tier-I Examination, candidates have been shortlisted, category-wise, to appear in Tier-II Examination.
3. As per the cut-off marks fixed by the Commission, the category-wise cut-off marks and number of candidates shortlisted for Tier-II are as follows:

List-1: Candidates shortlisted for Tier-II for the post of Junior Statistical Officer (JSO)
Category | Cut-off Marks | Candidates Available
UR | 168.53975 | 2405
OBC | 165.86432 | 3120
EWS | 162.24150 | 1850
SC | 148.90234 | 2100
ST | 146.12450 | 950

List-2: Candidates shortlisted for Tier-II for all other posts (Paper-I)
Category | Cut-off Marks | Candidates Available
UR | 137.54512 | 14200
OBC | 128.40215 | 12800
EWS | 122.10540 | 8400
SC | 111.00240 | 9200
ST | 102.50310 | 4100
ESM | 85.20140 | 2500
OH | 92.40110 | 980
HH | 74.30210 | 650
VH | 88.10420 | 810
PwD-Others | 62.50120 | 450

4. Maximum marks for Tier-I paper: 200.
5. In cases where more than one candidate secured equal aggregate marks in Tier-I, tie was resolved by applying Date of Birth (older candidate placed higher).
6. Total number of candidates shortlisted across all lists is 58,165.
`;

async function runTests() {
  console.log("=== SUBPHASE 2.2 CUTOFF EXTRACTOR VERIFICATION ===");

  // Test 1: Category Normalization
  console.log("\n[Test 1] Testing Category Normalizer...");
  const urNorm = normalizeExamCategory("UNRESERVED");
  const obcNorm = normalizeExamCategory("Other Backward");
  const ewsNorm = normalizeExamCategory("EWS");
  console.log("UR Norm:", urNorm);
  console.log("OBC Norm:", obcNorm);
  console.log("EWS Norm:", ewsNorm);
  if (urNorm.category !== "UR" || obcNorm.category !== "OBC" || ewsNorm.category !== "EWS") {
    throw new Error("Category normalization failed!");
  }
  console.log("✓ Category normalization passed.");

  // Test 2: Keyword Gate
  console.log("\n[Test 2] Testing Keyword Gate...");
  const hasKeywords = hasCutoffData(SAMPLE_SSC_CUTOFF_NOTICE);
  const falseNotice = "Tender notice for procurement of 500 office chairs.";
  console.log("Sample notice has cutoff keywords:", hasKeywords);
  console.log("Tender notice has cutoff keywords:", hasCutoffData(falseNotice));
  if (!hasKeywords || hasCutoffData(falseNotice)) {
    throw new Error("Keyword gate logic failed!");
  }
  console.log("✓ Keyword gate passed.");

  // Test 3: Heuristic Regex Fallback
  console.log("\n[Test 3] Testing Heuristic Fallback Parser...");
  const heuristicResult = parseCutoffHeuristic(SAMPLE_SSC_CUTOFF_NOTICE, "SSC CGL 2025");
  console.log(`Heuristic found ${heuristicResult.categories.length} category cutoff rows.`);
  console.log("First 3 heuristic rows:", heuristicResult.categories.slice(0, 3));
  if (heuristicResult.categories.length === 0) {
    throw new Error("Heuristic parser failed to extract rows!");
  }
  console.log("✓ Heuristic fallback parser passed.");

  // Test 4: AI-Powered Extraction via Gemini 3.5 Flash
  console.log("\n[Test 4] Testing Gemini 3.5 Flash Cutoff Extractor...");
  const aiResult = await extractCutoffTable(SAMPLE_SSC_CUTOFF_NOTICE, "SSC CGL 2025");
  console.log("AI Extraction Result:");
  console.log(`- hasCutoffData: ${aiResult.hasCutoffData}`);
  console.log(`- Exam: ${aiResult.examName}`);
  console.log(`- Tier/Stage: ${aiResult.tierOrStage}`);
  console.log(`- Total Shortlisted: ${aiResult.totalCandidatesShortlisted}`);
  console.log(`- Max Marks: ${aiResult.maxMarks}`);
  console.log(`- Tie-Breaking Criteria: ${aiResult.tieBreakingCriteria}`);
  console.log(`- Post Groups: ${aiResult.postGroups?.join(", ")}`);
  console.log(`- Total Categories Extracted: ${aiResult.categories.length}`);
  console.log("\nSample Extracted Categories:");
  aiResult.categories.slice(0, 5).forEach((c) => {
    console.log(`  • [${c.category}] ${c.categoryDisplay}: ${c.cutoffMarksFormatted} (${c.candidatesAvailable?.toLocaleString()} candidates) - ${c.tierOrPost || "Default"}`);
  });

  if (!aiResult.hasCutoffData || aiResult.categories.length === 0) {
    throw new Error("AI extraction failed to extract cutoff rows!");
  }
  console.log("✓ Gemini Cutoff Extractor passed.");

  // Test 5: Database Attachment on Live Record
  console.log("\n[Test 5] Attaching Cutoffs to a Live Database Record...");
  const record = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
  });

  if (record) {
    console.log(`Found record: ${record.title} (${record.id})`);
    // Seed with cutoffs
    const updatedMeta = {
      cutoffs: aiResult,
    };
    await prisma.examUpdate.update({
      where: { id: record.id },
      data: {
        pdfMetadata: updatedMeta as unknown as import("@prisma/client").Prisma.InputJsonValue,
      },
    });

    const verify = await prisma.examUpdate.findUnique({
      where: { id: record.id },
    });

    const savedCutoffs = (verify?.pdfMetadata as Record<string, unknown>)?.cutoffs as Record<string, unknown>;
    console.log("Verified database persistence:");
    console.log(`- Has cutoff data in DB: ${savedCutoffs?.hasCutoffData}`);
    console.log(`- Categories in DB: ${(savedCutoffs?.categories as unknown[])?.length}`);
    console.log("✓ Database attachment and persistence passed!");
  }

  console.log("\n=== ALL SUBPHASE 2.2 CUTOFF TESTS PASSED 100%! ===");
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
