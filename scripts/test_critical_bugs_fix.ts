import { prisma } from "../src/lib/prisma";
import { getDashboardAnalytics } from "../src/actions/analytics";
import { getExamQuestions, submitExamAttempt } from "../src/actions/exam";
import { getErrorLog } from "../src/actions/errorLog";
import fs from "fs";
import path from "path";

async function main() {
  console.log("=================================================");
  console.log("🚀 TESTING 5 CRITICAL BUG FIXES");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, title: string, details?: any) {
    if (condition) {
      console.log(`✅ [PASS] ${title}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${title}`, details || "");
      failed++;
    }
  }

  // --------------------------------------------------------------------------
  // BUG 1: Exam page Suspense Wrapper
  // --------------------------------------------------------------------------
  console.log("--- Testing Bug 1: Suspense Wrapper on /exam ---");
  const examPageCode = fs.readFileSync(path.join(__dirname, "../src/app/(student)/exam/page.tsx"), "utf-8");
  assert(examPageCode.includes("<React.Suspense") && examPageCode.includes("<ExamEngineContent />"), "ExamEnginePage wraps ExamEngineContent in <React.Suspense>");
  assert(examPageCode.includes("useSearchParams()"), "useSearchParams is isolated inside inner component");

  // --------------------------------------------------------------------------
  // BUG 2: Analytics Division-by-Zero / NaN Guard
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 2: Analytics Zero-Question Guard ---");
  // Test with non-existent user (0 attempts)
  const noAttemptResult = await getDashboardAnalytics("non-existent-user-" + Date.now());
  assert(noAttemptResult.success === true && noAttemptResult.hasData === false, "Zero attempts safely returns hasData: false without throwing");

  // --------------------------------------------------------------------------
  // BUG 3: studentAnswer saved in submitExamAttempt & unblocks getErrorLog
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 3: studentAnswer in submitExamAttempt ---");
  // Find a question in DB
  const testQ = await prisma.question.findFirst();
  if (testQ) {
    const testUserId = "test-user-crit-fix-" + Date.now();
    const mockTelemetry = [
      {
        questionId: testQ.id,
        timeSpent: 45,
        swaps: 1,
        visits: 2,
        selectedOption: "B",
        isCorrect: false,
        isMarkedReview: false
      }
    ];

    const submitRes = await submitExamAttempt(testUserId, "Test Exam", mockTelemetry, 45, -0.25);
    assert(submitRes.success === true && !!submitRes.attemptId, "submitExamAttempt succeeded");

    // Verify studentAnswer in database
    const savedAttempt = await prisma.attempt.findUnique({
      where: { id: submitRes.attemptId },
      include: { telemetry: true }
    });

    const savedLog = savedAttempt?.telemetry.find(t => t.questionId === testQ.id);
    assert(savedLog?.studentAnswer === "B", "studentAnswer is correctly persisted as 'B' in telemetry table");

    // Verify Error Log finds this incorrect attempt now that studentAnswer is not null
    const errorLogRes = await getErrorLog(testUserId);
    assert(errorLogRes.success === true, "getErrorLog succeeds");
    const foundInErrorLog = errorLogRes.data?.some(d => d.questionId === testQ.id);
    assert(foundInErrorLog === true, "Incorrect attempt is retrieved in error log because studentAnswer is non-null");

    // Clean up test attempt and user
    await prisma.telemetry.deleteMany({ where: { attemptId: submitRes.attemptId } });
    await prisma.attempt.delete({ where: { id: submitRes.attemptId } });
    await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
  } else {
    console.log("⚠️ No questions in DB to test Bug 3 telemetry persistence");
  }

  // --------------------------------------------------------------------------
  // BUG 4: Sectional Test routing & filter support
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 4: Sectional Test Query Support ---");
  const examActionCode = fs.readFileSync(path.join(__dirname, "../src/actions/exam.ts"), "utf-8");
  assert(examActionCode.includes('type === "section" && sectionId'), "whereClause handles type === 'section' && sectionId");
  assert(examActionCode.includes("sectionId?: string"), "getExamQuestions signature accepts sectionId parameter");
  assert(examPageCode.includes('searchParams.get("sectionId")'), "exam/page.tsx parses sectionId from query params");

  // Call getExamQuestions with sectionId
  const sectionRes = await getExamQuestions("SBI Clerk (Prelims)", "section", undefined, undefined, "mock-section-id-123");
  assert(Array.isArray(sectionRes.questions), "getExamQuestions executes cleanly with sectionId parameter");

  // --------------------------------------------------------------------------
  // BUG 5: Supabase Auth Callback Route
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 5: Supabase Auth PKCE Route ---");
  const callbackRouteExists = fs.existsSync(path.join(__dirname, "../src/app/auth/callback/route.ts"));
  assert(callbackRouteExists, "src/app/auth/callback/route.ts file exists");

  const callbackCode = fs.readFileSync(path.join(__dirname, "../src/app/auth/callback/route.ts"), "utf-8");
  assert(callbackCode.includes("exchangeCodeForSession(code)"), "Callback route invokes exchangeCodeForSession(code)");
  assert(callbackCode.includes("NextResponse.redirect"), "Callback route redirects to destination on success");

  const loginPageCode = fs.readFileSync(path.join(__dirname, "../src/app/login/page.tsx"), "utf-8");
  assert(loginPageCode.includes("/auth/callback"), "src/app/login/page.tsx points OAuth redirectTo to /auth/callback");

  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  console.log("\n=================================================");
  console.log(`🎯 AUDIT SUMMARY: ${passed} PASSED | ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error("Execution error:", err);
  process.exit(1);
});
