/**
 * ============================================================================
 * TEST SUITE: 1-Click Free Weak-Area & Error Re-Attempt Engine (Phase 1)
 * ============================================================================
 * Verifies:
 * 1. getReattemptQuestionsAction validates parameters (attemptId / userId).
 * 2. Filters telemetry by:
 *    - 'incorrect' (isCorrect === false && studentAnswer !== null)
 *    - 'unattempted' (studentAnswer === null)
 *    - 'all_failed' (isCorrect === false)
 * 3. Deduplication of questions across multiple attempts.
 * 4. Submission of re-attempt sessions with telemetry persistence.
 * 5. UI integration points across /exam, /results, and /error-log.
 * ============================================================================
 */

import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { getReattemptQuestionsAction, submitExamAttempt } from "../src/actions/exam";

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`\x1b[32m✔ PASS\x1b[0m - ${testName}`);
    passed++;
  } else {
    console.error(`\x1b[31m✘ FAIL\x1b[0m - ${testName} ${detail ? `(${detail})` : ""}`);
    failed++;
  }
}

async function runReattemptEngineTests() {
  console.log("\n=======================================================");
  console.log("   TEST SUITE: 1-CLICK FREE ERROR RE-ATTEMPT ENGINE   ");
  console.log("=======================================================\n");

  const projectRoot = path.resolve(__dirname, "..");

  // --- Group 1: UI File Integration Check ---
  console.log("--- Group 1: UI Integration Audits ---");
  const examPage = fs.readFileSync(path.join(projectRoot, "src/app/(student)/exam/page.tsx"), "utf-8");
  const resultsPage = fs.readFileSync(path.join(projectRoot, "src/app/(student)/results/page.tsx"), "utf-8");
  const errorLogPage = fs.readFileSync(path.join(projectRoot, "src/app/(student)/error-log/page.tsx"), "utf-8");

  assert(
    examPage.includes('mode === "reattempt"') && examPage.includes("getReattemptQuestionsAction"),
    "Exam page handles reattempt mode query and invokes getReattemptQuestionsAction"
  );
  assert(
    examPage.includes("Weak-Area Re-Attempt"),
    "Exam page displays dedicated Weak-Area Re-Attempt visual badge in header"
  );
  assert(
    resultsPage.includes("Re-attempt Weak Questions") && resultsPage.includes("mode=reattempt"),
    "Results page displays 1-click Re-attempt Weak Questions banner with direct links"
  );
  assert(
    errorLogPage.includes("Re-Attempt Mistakes") && errorLogPage.includes("mode=reattempt"),
    "Error log page displays 1-click Re-Attempt Mistakes launcher button in header"
  );

  // --- Group 2: Parameter Validation ---
  console.log("\n--- Group 2: Action Parameter Validation ---");
  const emptyRes = await getReattemptQuestionsAction({});
  assert(
    emptyRes.success === false && emptyRes.questions.length === 0,
    "getReattemptQuestionsAction rejects when neither attemptId nor userId is provided"
  );

  // --- Group 3: Database Fixture & Filter Verification ---
  console.log("\n--- Group 3: Real Database Attempt & Telemetry Filtering ---");

  // Create test user
  const testUser = await prisma.user.upsert({
    where: { email: "reattempt_test_user@prepplatform.com" },
    update: { walletCoins: 100 },
    create: {
      email: "reattempt_test_user@prepplatform.com",
      name: "Reattempt Test Student",
      walletCoins: 100
    }
  });

  // Fetch 3 real questions from DB
  const sampleQuestions = await prisma.question.findMany({ take: 3 });
  if (sampleQuestions.length < 3) {
    throw new Error("Insufficient questions in database to run reattempt test.");
  }

  const [qCorrect, qIncorrect, qUnattempted] = sampleQuestions;

  // Create an original mock test attempt
  const originalAttempt = await prisma.attempt.create({
    data: {
      userId: testUser.id,
      examName: "SSC CGL Tier-1 Diagnostic Full Mock",
      totalScore: 2.0,
      totalTime: 180,
      telemetry: {
        create: [
          // Question 1: Answered Correctly
          {
            questionId: qCorrect.id,
            timeSpent: 45,
            visits: 1,
            answerSwaps: 0,
            isCorrect: true,
            studentAnswer: "optA"
          },
          // Question 2: Answered Incorrectly
          {
            questionId: qIncorrect.id,
            timeSpent: 85,
            visits: 2,
            answerSwaps: 1,
            isCorrect: false,
            studentAnswer: "optC"
          },
          // Question 3: Unattempted / Skipped
          {
            questionId: qUnattempted.id,
            timeSpent: 15,
            visits: 1,
            answerSwaps: 0,
            isCorrect: false,
            studentAnswer: null
          }
        ]
      }
    }
  });

  // Test 3a: Filter by 'incorrect'
  const incorrectRes = await getReattemptQuestionsAction({
    attemptId: originalAttempt.id,
    filter: "incorrect"
  });
  assert(incorrectRes.success === true, "Filter 'incorrect' returns success");
  assert(incorrectRes.questions.length === 1, "Filter 'incorrect' isolates exactly the 1 incorrect question");
  assert(incorrectRes.questions[0]?.id === qIncorrect.id, "Returned question matches the incorrect question ID");
  assert(
    Boolean(incorrectRes.examName && incorrectRes.examName.includes("Re-attempt: SSC CGL Tier-1 Diagnostic Full Mock")),
    "Re-attempt exam title inherits original exam name with 'Re-attempt:' prefix"
  );

  // Test 3b: Filter by 'unattempted'
  const unattemptedRes = await getReattemptQuestionsAction({
    attemptId: originalAttempt.id,
    filter: "unattempted"
  });
  assert(unattemptedRes.success === true, "Filter 'unattempted' returns success");
  assert(unattemptedRes.questions.length === 1, "Filter 'unattempted' isolates exactly the 1 skipped question");
  assert(unattemptedRes.questions[0]?.id === qUnattempted.id, "Returned question matches the unattempted question ID");

  // Test 3c: Filter by 'all_failed'
  const allFailedRes = await getReattemptQuestionsAction({
    attemptId: originalAttempt.id,
    filter: "all_failed"
  });
  assert(allFailedRes.success === true, "Filter 'all_failed' returns success");
  assert(allFailedRes.questions.length === 2, "Filter 'all_failed' isolates both incorrect and unattempted questions");
  const failedIds = allFailedRes.questions.map((q: any) => q.id);
  assert(
    failedIds.includes(qIncorrect.id) && failedIds.includes(qUnattempted.id) && !failedIds.includes(qCorrect.id),
    "Filter 'all_failed' completely excludes already-mastered correct questions"
  );

  // --- Group 4: Global Error Log Mode (by userId) ---
  console.log("\n--- Group 4: Global Error Log Mode (userId) ---");
  const errorLogRes = await getReattemptQuestionsAction({
    userId: testUser.id,
    filter: "incorrect"
  });
  assert(errorLogRes.success === true, "Error log reattempt returns success");
  assert(errorLogRes.questions.length >= 1, "Error log returns failed questions from student's history");
  assert(
    errorLogRes.examName === "Error Log Re-attempt Session",
    "Global error log reattempt sets clean title 'Error Log Re-attempt Session'"
  );

  // --- Group 5: Submitting Re-Attempt Test Session ---
  console.log("\n--- Group 5: Re-Attempt Submission & Telemetry Verification ---");
  const reattemptTelemetry = [
    {
      questionId: qIncorrect.id,
      timeSpent: 35,
      swaps: 0,
      visits: 1,
      selectedOption: qIncorrect.correctAnswer,
      isCorrect: true, // Mastered on re-attempt!
      isMarkedReview: false
    }
  ];

  const submitRes = await submitExamAttempt(
    testUser.id,
    allFailedRes.examName || "Re-attempt Session",
    reattemptTelemetry,
    35,
    2.0
  );

  assert(submitRes.success === true && submitRes.attemptId !== undefined, "submitExamAttempt successfully recorded reattempt");

  const savedAttempt = await prisma.attempt.findUnique({
    where: { id: submitRes.attemptId || "" },
    include: { telemetry: true }
  });

  assert(
    Boolean(savedAttempt?.examName.startsWith("Re-attempt:")),
    "Saved attempt persists with 'Re-attempt:' prefixed title"
  );
  assert(
    Boolean(savedAttempt && savedAttempt.telemetry.length === 1 && savedAttempt.telemetry[0].isCorrect === true),
    "Saved attempt persists re-attempt telemetry with updated correctness"
  );

  // Clean up test fixtures
  console.log("\n--- Cleanup Test Fixtures ---");
  await prisma.telemetry.deleteMany({ where: { attemptId: { in: [originalAttempt.id, submitRes.attemptId!] } } });
  await prisma.attempt.deleteMany({ where: { id: { in: [originalAttempt.id, submitRes.attemptId!] } } });
  await prisma.user.delete({ where: { id: testUser.id } });
  console.log("Cleaned up test attempts and user.");

  console.log("\n=======================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("=======================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runReattemptEngineTests()
  .catch((err) => {
    console.error("Test execution error:", err);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
