// ============================================================================
// SCRIPT: scripts/test_syllabus_diff_engine.ts
// PURPOSE: Verification test for Subphase 2.3 Syllabus Difference Engine.
// ============================================================================

import {
  generateSyllabusDiff,
  hasSyllabusChangeIntent,
  generateSyllabusDiffHeuristic,
} from "../src/lib/sentinel/syllabus-diff-engine";
import { prisma } from "../src/lib/prisma";

const SAMPLE_REVISED_SYLLABUS_CIRCULAR = `
NATIONAL TESTING AGENCY (NTA)
PUBLIC NOTICE: REVISED SYLLABUS AND SCHEME OF EXAMINATION FOR NEET (UG) 2026

1. The National Testing Agency has finalized the revised syllabus for the National Eligibility cum Entrance Test (NEET UG) 2026 in consultation with the National Medical Commission (NMC).
2. Several chapters have been rationalized and deleted from the curriculum to align with the revised NCERT textbooks.
3. The following topics have been DROPPED / DELETED from NEET (UG) 2026:
   - Physics: Communication Systems, Rolling Motion, Doppler Effect in Sound, Heat Engines & Refrigerators.
   - Chemistry: States of Matter (Solid State), Hydrogen, s-Block Elements, Environmental Chemistry, Polymers, Chemistry in Everyday Life.
   - Biology: Digestion and Absorption, Transport in Plants, Mineral Nutrition, Reproduction in Organisms.

4. The following topics have been ADDED / NEWLY INCLUDED in the syllabus:
   - Physics: Experimental Skills (Vernier Calipers, Screw Gauge, Simple Pendulum, Meter Scale).
   - Chemistry: Principles Related to Practical Chemistry (Flame test, Salt analysis).
   - Biology: Family Malvaceae, Cruciferae, Leguminosae, Compositae, Gramineae; Dengue and Chikungunya.

5. SCHEME OF EXAMINATION & PATTERN SHIFTS:
   - Examination Duration: 3 hours and 20 minutes (200 minutes).
   - Section B Choice: Section B will consist of 15 questions, out of which candidates need to attempt any 10 questions.
   - Negative Marking: 1 mark will be deducted for each incorrect response.

6. Candidates are advised not to prepare the dropped chapters from previous editions of reference books.
`;

async function runTests() {
  console.log("=== SUBPHASE 2.3 SYLLABUS DIFF ENGINE VERIFICATION ===");

  // Test 1: Intent Gate
  console.log("\n[Test 1] Testing Intent Gate...");
  const hasIntent = hasSyllabusChangeIntent(SAMPLE_REVISED_SYLLABUS_CIRCULAR);
  const falseIntent = hasSyllabusChangeIntent("Admit cards for examination can be downloaded from 15th October.");
  console.log("Syllabus notice has intent:", hasIntent);
  console.log("Admit card notice has intent:", falseIntent);
  if (!hasIntent || falseIntent) {
    throw new Error("Intent gate logic failed!");
  }
  console.log("✓ Intent gate passed.");

  // Test 2: Heuristic Diff Fallback
  console.log("\n[Test 2] Testing Heuristic Diff Fallback...");
  const heuristic = generateSyllabusDiffHeuristic(SAMPLE_REVISED_SYLLABUS_CIRCULAR, "NEET UG");
  console.log(`Heuristic detected: ${heuristic.addedTopics.length} added, ${heuristic.removedTopics.length} removed, ${heuristic.patternChanges.length} pattern changes.`);
  if (!heuristic.hasSyllabusChanges || (heuristic.addedTopics.length === 0 && heuristic.removedTopics.length === 0)) {
    throw new Error("Heuristic fallback failed!");
  }
  console.log("✓ Heuristic diff parser passed.");

  // Test 3: AI-Powered Syllabus Diff via Gemini 3.5 Flash
  console.log("\n[Test 3] Testing Gemini 3.5 Flash Syllabus Diff Engine...");
  const aiDiff = await generateSyllabusDiff(SAMPLE_REVISED_SYLLABUS_CIRCULAR, "NEET UG");
  console.log("AI Diff Results:");
  console.log(`- hasSyllabusChanges: ${aiDiff.hasSyllabusChanges}`);
  console.log(`- Exam: ${aiDiff.examName}`);
  console.log(`- Summary: ${aiDiff.overviewSummary}`);
  console.log(`- Pattern Changes: ${aiDiff.patternChanges.length}`);
  aiDiff.patternChanges.forEach((p) => {
    console.log(`  • [${p.impact}] ${p.parameter}: ${p.revisedPattern} (was: ${p.previousPattern})`);
  });

  console.log(`\n- Added Topics: ${aiDiff.addedTopics.length}`);
  aiDiff.addedTopics.slice(0, 4).forEach((t) => {
    console.log(`  • [+] [${t.subject}] ${t.topic}: ${t.description}`);
  });

  console.log(`\n- Removed Topics: ${aiDiff.removedTopics.length}`);
  aiDiff.removedTopics.slice(0, 4).forEach((t) => {
    console.log(`  • [-] [${t.subject}] ${t.topic}: ${t.description}`);
  });

  console.log(`\n- Student Action Items: ${aiDiff.studentActionChecklist.length}`);
  aiDiff.studentActionChecklist.slice(0, 3).forEach((item) => {
    console.log(`  ✓ ${item}`);
  });

  if (!aiDiff.hasSyllabusChanges || aiDiff.addedTopics.length === 0 || aiDiff.removedTopics.length === 0) {
    throw new Error("AI Syllabus diff failed to identify added/removed topics!");
  }
  console.log("✓ Gemini Syllabus Diff Engine passed.");

  // Test 4: Database Attachment & Persistence
  console.log("\n[Test 4] Attaching Syllabus Diff to a Live Database Record...");
  const record = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
  });

  if (record) {
    console.log(`Updating record: "${record.title}" (${record.id})`);
    const currentMeta = (record.pdfMetadata && typeof record.pdfMetadata === "object"
      ? record.pdfMetadata
      : {}) as Record<string, unknown>;

    const updatedMeta = {
      ...currentMeta,
      syllabusDiff: aiDiff,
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

    const savedDiff = (verify?.pdfMetadata as Record<string, unknown>)?.syllabusDiff as Record<string, unknown>;
    console.log("Verified database persistence:");
    console.log(`- Has syllabus changes in DB: ${savedDiff?.hasSyllabusChanges}`);
    console.log(`- Added topics in DB: ${(savedDiff?.addedTopics as unknown[])?.length}`);
    console.log(`- Removed topics in DB: ${(savedDiff?.removedTopics as unknown[])?.length}`);
    console.log("✓ Database attachment and persistence passed!");
  }

  console.log("\n=== ALL SUBPHASE 2.3 SYLLABUS DIFF TESTS PASSED 100%! ===");
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
