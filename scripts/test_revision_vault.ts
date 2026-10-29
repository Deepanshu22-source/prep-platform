import { prisma } from "../src/lib/prisma";
import {
  toggleBookmarkAction,
  getUserBookmarksAction,
  getQuestionBookmarkStatusAction,
  generateRevisionSessionAction
} from "../src/actions/bookmarks";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

async function runRevisionVaultTests() {
  console.log("======================================================================");
  console.log("📌 PHASE 4 KILLER FEATURE: SMART REVISION VAULT & BOOKMARKS TEST SUITE");
  console.log("======================================================================\n");

  let testUserId = "";
  const createdQuestionIds: string[] = [];

  try {
    // 1. SETUP: Create test user and mock questions
    console.log("Step 1: Setting up isolated test user and sample questions...");
    const testEmail = `vault_test_${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        name: "Revision Aspirant",
        targetExam: "SSC CGL (Tier 1)"
      }
    });
    testUserId = user.id;
    assert(Boolean(testUserId), `Created test user with ID: ${testUserId}`);

    const examPhase = await prisma.examPhase.findFirst() || await prisma.examPhase.create({
      data: { name: `Phase Vault ${Date.now()}`, category: "SSC" }
    });
    const subject = await prisma.subject.findFirst() || await prisma.subject.create({
      data: { name: "Quantitative Aptitude", examPhaseId: examPhase.id }
    });
    const chapter = await prisma.chapter.findFirst() || await prisma.chapter.create({
      data: { name: "Algebra & Number Systems", subjectId: subject.id }
    });

    for (let i = 1; i <= 4; i++) {
      const q = await prisma.question.create({
        data: {
          text: `Sample Revision Vault Question #${i}: Solve for x: 3x + ${i * 4} = 28`,
          optA: "4",
          optB: "6",
          optC: "8",
          optD: "10",
          correctAnswer: "A",
          idealTime: 45,
          examPhaseId: examPhase.id,
          subjectId: subject.id,
          chapterId: chapter.id,
          year: 2024
        }
      });
      createdQuestionIds.push(q.id);
    }
    assert(createdQuestionIds.length === 4, `Created 4 test questions for bookmark categorization`);

    // 2. TEST INITIAL EMPTY STATE
    console.log("\nStep 2: Testing initial empty state for user with 0 bookmarks...");
    const initialVault = await getUserBookmarksAction({ userId: testUserId });
    assert(initialVault.success === true, "Query returned success: true");
    assert(initialVault.totalCount === 0, "totalCount is 0 for new user");
    assert(initialVault.bookmarks.length === 0, "bookmarks list is empty");
    assert(initialVault.countsByTag.ALL === 0, "countsByTag.ALL is 0");

    // 3. TEST TOGGLE & TAG CREATION
    console.log("\nStep 3: Testing bookmark creation with diverse category tags & notes...");

    // Bookmark Q1 as CALCULATION_TRAP
    const b1 = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[0],
      tag: "CALCULATION_TRAP",
      notes: "Watch out for BODMAS operator order"
    });
    assert(b1.success === true, "Q1 bookmarked successfully");
    assert(b1.isBookmarked === true, "Q1 is marked as bookmarked");
    assert(b1.bookmark?.tag === "CALCULATION_TRAP", "Q1 tag is CALCULATION_TRAP");
    assert(b1.bookmark?.notes === "Watch out for BODMAS operator order", "Q1 personal note persisted");

    // Bookmark Q2 as FORMULA_TO_MEMORIZE
    const b2 = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[1],
      tag: "FORMULA_TO_MEMORIZE",
      notes: "Quadratic discriminant formula"
    });
    assert(b2.success === true, "Q2 bookmarked as FORMULA_TO_MEMORIZE");
    assert(b2.bookmark?.tag === "FORMULA_TO_MEMORIZE", "Q2 tag is FORMULA_TO_MEMORIZE");

    // Bookmark Q3 as CONCEPT_DOUBT
    const b3 = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[2],
      tag: "CONCEPT_DOUBT"
    });
    assert(b3.success === true, "Q3 bookmarked as CONCEPT_DOUBT");
    assert(b3.bookmark?.tag === "CONCEPT_DOUBT", "Q3 tag is CONCEPT_DOUBT");

    // Bookmark Q4 as REVISE_BEFORE_EXAM
    const b4 = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[3],
      tag: "REVISE_BEFORE_EXAM"
    });
    assert(b4.success === true, "Q4 bookmarked as REVISE_BEFORE_EXAM");
    assert(b4.bookmark?.tag === "REVISE_BEFORE_EXAM", "Q4 tag is REVISE_BEFORE_EXAM");

    // 4. TEST TAG RETAG & UNIQUE CONSTRAINT
    console.log("\nStep 4: Testing retagging an existing bookmark (no duplicate creation)...");
    const retagRes = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[0],
      tag: "FORMULA_TO_MEMORIZE",
      notes: "Updated note: Remember exponent rules"
    });
    assert(retagRes.success === true, "Retagging succeeded");
    assert(retagRes.bookmark?.tag === "FORMULA_TO_MEMORIZE", "Tag changed to FORMULA_TO_MEMORIZE");
    assert(retagRes.bookmark?.notes === "Updated note: Remember exponent rules", "Updated notes persisted");

    // 5. TEST GET USER BOOKMARKS & TAG FILTERING
    console.log("\nStep 5: Testing retrieval and category aggregation...");
    const vault = await getUserBookmarksAction({ userId: testUserId });
    assert(vault.success === true, "Fetched vault successfully");
    assert(vault.totalCount === 4, `Total bookmarks count is 4 (got: ${vault.totalCount})`);
    assert(vault.countsByTag.ALL === 4, "countsByTag.ALL is 4");
    assert(vault.countsByTag.FORMULA_TO_MEMORIZE === 2, `FORMULA_TO_MEMORIZE has 2 questions (got: ${vault.countsByTag.FORMULA_TO_MEMORIZE})`);
    assert(vault.countsByTag.CONCEPT_DOUBT === 1, "CONCEPT_DOUBT has 1 question");
    assert(vault.countsByTag.REVISE_BEFORE_EXAM === 1, "REVISE_BEFORE_EXAM has 1 question");

    // Filter by specific tag
    const formulaVault = await getUserBookmarksAction({
      userId: testUserId,
      tagFilter: "FORMULA_TO_MEMORIZE"
    });
    assert(formulaVault.bookmarks.length === 2, `Tag filter isolated 2 questions (got: ${formulaVault.bookmarks.length})`);

    // 6. TEST QUESTION STATUS CHECK
    console.log("\nStep 6: Testing individual question status check...");
    const statusQ1 = await getQuestionBookmarkStatusAction(testUserId, createdQuestionIds[0]);
    assert(statusQ1.isBookmarked === true, "Q1 status check reports isBookmarked: true");
    assert(statusQ1.bookmark?.tag === "FORMULA_TO_MEMORIZE", "Q1 status reports correct tag");

    const statusUnsaved = await getQuestionBookmarkStatusAction(testUserId, "non-existent-qid");
    assert(statusUnsaved.isBookmarked === false, "Unsaved question reports isBookmarked: false");

    // 7. TEST REVISION SESSION GENERATOR (EXAM ENGINE PAYLOAD)
    console.log("\nStep 7: Testing 1-Click Revision Drill Session Generation...");
    const allSession = await generateRevisionSessionAction({
      userId: testUserId,
      tagFilter: "ALL"
    });
    assert(allSession.success === true, "Generated all revision session payload");
    assert(allSession.totalQuestions === 4, `Session contains all 4 questions (got: ${allSession.totalQuestions})`);
    assert(allSession.examName.includes("Smart Revision Vault"), `Exam title matches: ${allSession.examName}`);

    const formulaSession = await generateRevisionSessionAction({
      userId: testUserId,
      tagFilter: "FORMULA_TO_MEMORIZE"
    });
    assert(formulaSession.totalQuestions === 2, `Formula session contains 2 questions (got: ${formulaSession.totalQuestions})`);
    assert(formulaSession.examName.includes("Key Formulas Revision"), `Formula title matches: ${formulaSession.examName}`);

    // 8. TEST UNBOOKMARKING
    console.log("\nStep 8: Testing unbookmarking removal...");
    const unbookmarkRes = await toggleBookmarkAction({
      userId: testUserId,
      questionId: createdQuestionIds[3],
      forceAction: "unbookmark"
    });
    assert(unbookmarkRes.success === true, "Unbookmark returned success");
    assert(unbookmarkRes.isBookmarked === false, "isBookmarked is false");

    const afterVault = await getUserBookmarksAction({ userId: testUserId });
    assert(afterVault.totalCount === 3, `Count decremented to 3 (got: ${afterVault.totalCount})`);

    console.log("\n======================================================================");
    console.log("🎉 ALL 24 PHASE 4 SMART REVISION VAULT TESTS PASSED WITH 100% SUCCESS!");
    console.log("======================================================================\n");
  } catch (err) {
    console.error("Test execution error:", err);
    process.exit(1);
  } finally {
    // CLEANUP
    if (testUserId) {
      await prisma.bookmark.deleteMany({
        where: { userId: testUserId }
      });
      await prisma.user.delete({
        where: { id: testUserId }
      }).catch(() => {});
    }
    if (createdQuestionIds.length > 0) {
      await prisma.question.deleteMany({
        where: { id: { in: createdQuestionIds } }
      });
    }
    await prisma.$disconnect();
  }
}

runRevisionVaultTests();
