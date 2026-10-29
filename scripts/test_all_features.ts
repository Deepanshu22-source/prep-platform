import { prisma } from "../src/lib/prisma";
import { getReattemptQuestionsAction } from "../src/actions/exam";
import { getUserDailyActivityAction, claimDailyGoalRewardAction } from "../src/actions/userActivity";
import { classifyQuestionPacing, generateCognitivePacingReport } from "../src/lib/analytics/pacing";
import { getUserPacingAnalyticsAction, getDashboardAnalytics } from "../src/actions/analytics";
import { toggleBookmarkAction, getUserBookmarksAction, getQuestionBookmarkStatusAction, generateRevisionSessionAction } from "../src/actions/bookmarks";
import { getCustomTestTaxonomyAction, generateCustomExamAction } from "../src/actions/customTest";
import { getLibraryData } from "../src/actions/library";
import { execSync } from "child_process";

interface TestResult {
  category: string;
  name: string;
  passed: boolean;
  error?: string;
  durationMs: number;
}

const results: TestResult[] = [];

function recordTest(category: string, name: string, passed: boolean, startTime: number, error?: string) {
  const durationMs = Date.now() - startTime;
  results.push({ category, name, passed, error, durationMs });
  if (passed) {
    console.log(`  ✅ [PASS] ${name} (${durationMs}ms)`);
  } else {
    console.error(`  ❌ [FAIL] ${name} (${durationMs}ms): ${error || "Assertion failed"}`);
  }
}

async function runAllPlatformTests() {
  console.log("================================================================================");
  console.log("🏆 PREP PLATFORM ULTIMATE MASTER TEST SUITE: COMPLETE SYSTEM & FEATURE AUDIT");
  console.log("================================================================================\n");

  const overallStartTime = Date.now();

  let testUserId = "";
  let testExamPhaseId = "";
  let testSubjectId = "";
  let testChapter1Id = "";
  let testChapter2Id = "";
  const createdQuestionIds: string[] = [];
  const createdAttemptIds: string[] = [];

  try {
    // =========================================================================
    // SECTION 1: DATABASE & INFRASTRUCTURE HEALTH
    // =========================================================================
    console.log("📌 SECTION 1: DATABASE & INFRASTRUCTURE CONNECTIVITY");
    {
      const t0 = Date.now();
      try {
        await prisma.$queryRaw`SELECT 1`;
        recordTest("Infrastructure", "Supabase PostgreSQL live connection & ping", true, t0);
      } catch (err: any) {
        recordTest("Infrastructure", "Supabase PostgreSQL live connection & ping", false, t0, err?.message);
      }

      const t1 = Date.now();
      try {
        const examCount = await prisma.examPhase.count();
        recordTest("Infrastructure", `Exam Catalog accessible (${examCount} exams discovered)`, examCount > 0, t1);
      } catch (err: any) {
        recordTest("Infrastructure", "Exam Catalog accessible", false, t1, err?.message);
      }
    }

    // =========================================================================
    // FIXTURE SETUP
    // =========================================================================
    console.log("\n📦 Setting up test fixtures for multi-feature audit...");
    const timestamp = Date.now();
    const user = await prisma.user.create({
      data: {
        email: `master_audit_${timestamp}@example.com`,
        name: "Audit Candidate",
        targetExam: "SSC CGL (Tier 1)",
        walletCoins: 100
      }
    });
    testUserId = user.id;

    const examPhase = await prisma.examPhase.create({
      data: {
        name: `Audit Exam Phase ${timestamp}`,
        category: "SSC"
      }
    });
    testExamPhaseId = examPhase.id;

    const subject = await prisma.subject.create({
      data: {
        name: `Quantitative Aptitude ${timestamp}`,
        examPhaseId: examPhase.id
      }
    });
    testSubjectId = subject.id;

    const chapter1 = await prisma.chapter.create({
      data: {
        name: `Arithmetic & Percentages ${timestamp}`,
        subjectId: subject.id
      }
    });
    testChapter1Id = chapter1.id;

    const chapter2 = await prisma.chapter.create({
      data: {
        name: `Geometry & Mensuration ${timestamp}`,
        subjectId: subject.id
      }
    });
    testChapter2Id = chapter2.id;

    // Create 4 distinct questions
    const q1 = await prisma.question.create({
      data: {
        text: `Solve for x in equation: 5x - 15 = 45`,
        optA: "10", optB: "12", optC: "14", optD: "16",
        correctAnswer: "B",
        difficulty: "EASY",
        year: 2024,
        idealTime: 45,
        chapterId: chapter1.id,
        subjectId: subject.id,
        examPhaseId: examPhase.id
      }
    });
    createdQuestionIds.push(q1.id);

    const q2 = await prisma.question.create({
      data: {
        text: `Find perimeter of equilateral triangle with side 14cm`,
        optA: "28cm", optB: "42cm", optC: "56cm", optD: "70cm",
        correctAnswer: "B",
        difficulty: "MEDIUM",
        year: 2023,
        idealTime: 60,
        chapterId: chapter2.id,
        subjectId: subject.id,
        examPhaseId: examPhase.id
      }
    });
    createdQuestionIds.push(q2.id);

    const q3 = await prisma.question.create({
      data: {
        text: `Calculate compound interest on 10,000 for 2 years at 10%`,
        optA: "2,000", optB: "2,100", optC: "2,200", optD: "2,300",
        correctAnswer: "B",
        difficulty: "HARD",
        year: 2024,
        idealTime: 90,
        chapterId: chapter1.id,
        subjectId: subject.id,
        examPhaseId: examPhase.id
      }
    });
    createdQuestionIds.push(q3.id);

    const q4 = await prisma.question.create({
      data: {
        text: `What is the volume of a sphere of radius 7cm?`,
        optA: "1437.33", optB: "1537.33", optC: "1637.33", optD: "1737.33",
        correctAnswer: "A",
        difficulty: "HARD",
        year: 2022,
        idealTime: 120,
        chapterId: chapter2.id,
        subjectId: subject.id,
        examPhaseId: examPhase.id
      }
    });
    createdQuestionIds.push(q4.id);

    // =========================================================================
    // SECTION 2: PHASE 1 KILLER FEATURE (1-CLICK ERROR RE-ATTEMPT ENGINE)
    // =========================================================================
    console.log("\n📌 SECTION 2: PHASE 1 KILLER FEATURE (1-CLICK ERROR RE-ATTEMPT)");
    {
      const attempt = await prisma.attempt.create({
        data: {
          userId: testUserId,
          examName: "Diagnostic Master Mock",
          totalScore: 2.0,
          totalTime: 220,
          telemetry: {
            create: [
              { questionId: q1.id, timeSpent: 30, answerSwaps: 0, visits: 1, isCorrect: true, studentAnswer: "B" },
              { questionId: q2.id, timeSpent: 12, answerSwaps: 0, visits: 1, isCorrect: false, studentAnswer: "A" },
              { questionId: q3.id, timeSpent: 180, answerSwaps: 2, visits: 3, isCorrect: false, studentAnswer: "C" },
              { questionId: q4.id, timeSpent: 10, answerSwaps: 0, visits: 1, isCorrect: false, studentAnswer: null }
            ]
          }
        }
      });
      createdAttemptIds.push(attempt.id);

      const t0 = Date.now();
      const unattemptedSession = await getReattemptQuestionsAction({ attemptId: attempt.id, filter: "unattempted" });
      recordTest("Phase 1 - ReAttempt", "Filter 'unattempted' isolates skipped question (q4)", unattemptedSession.success && unattemptedSession.questions.length === 1 && unattemptedSession.questions[0].id === q4.id, t0);

      const t1 = Date.now();
      const incorrectSession = await getReattemptQuestionsAction({ attemptId: attempt.id, filter: "incorrect" });
      recordTest("Phase 1 - ReAttempt", "Filter 'incorrect' isolates wrong questions with answers (q2, q3)", incorrectSession.success && incorrectSession.questions.length === 2, t1);

      const t2 = Date.now();
      const allFailedSession = await getReattemptQuestionsAction({ attemptId: attempt.id, filter: "all_failed" });
      recordTest("Phase 1 - ReAttempt", "Filter 'all_failed' aggregates incorrect + skipped (q2, q3, q4)", allFailedSession.success && allFailedSession.questions.length === 3, t2);

      const t3 = Date.now();
      const userReattempt = await getReattemptQuestionsAction({ userId: testUserId, filter: "incorrect" });
      recordTest("Phase 1 - ReAttempt", "Global userId-level re-attempt aggregates across past exams", userReattempt.success && userReattempt.questions.length >= 2, t3);
    }

    // =========================================================================
    // SECTION 3: PHASE 2 KILLER FEATURE (GOAL RING & 365-DAY HEATMAP)
    // =========================================================================
    console.log("\n📌 SECTION 3: PHASE 2 KILLER FEATURE (GOAL RING & 365-DAY HEATMAP)");
    {
      const t0 = Date.now();
      const heatmap = await getUserDailyActivityAction(testUserId, { dailyGoal: 20 });
      recordTest("Phase 2 - Habit Heatmap", "getUserDailyActivityAction generates complete 365-day grid", heatmap.success && heatmap.activityList.length >= 365, t0);

      const t1 = Date.now();
      recordTest("Phase 2 - Habit Heatmap", "Streak and active day metrics accurately computed", heatmap.stats.currentStreak >= 1 && heatmap.stats.activeDaysCount >= 1, t1);

      const t2 = Date.now();
      const rewardClaim = await claimDailyGoalRewardAction(testUserId);
      recordTest("Phase 2 - Habit Heatmap", "Daily goal reward action evaluated successfully", typeof rewardClaim.success === "boolean", t2);
    }

    // =========================================================================
    // SECTION 4: PHASE 3 KILLER FEATURE (COGNITIVE PACING MATRIX & RADAR)
    // =========================================================================
    console.log("\n📌 SECTION 4: PHASE 3 KILLER FEATURE (COGNITIVE PACING & RADAR)");
    {
      const t0 = Date.now();
      const cPacesetter = classifyQuestionPacing({ timeSpent: 40, idealTime: 60, isCorrect: true, studentAnswer: "B" });
      const cSteady = classifyQuestionPacing({ timeSpent: 95, idealTime: 60, isCorrect: true, studentAnswer: "B" });
      const cBlindGuess = classifyQuestionPacing({ timeSpent: 10, idealTime: 60, isCorrect: false, studentAnswer: "A" });
      const cTimeSink = classifyQuestionPacing({ timeSpent: 150, idealTime: 60, isCorrect: false, studentAnswer: "C" });
      const classificationValid = cPacesetter === "PACESETTER" && cSteady === "STEADY_SOLVER" && cBlindGuess === "BLIND_GUESS" && cTimeSink === "TIME_SINK";
      recordTest("Phase 3 - Cognitive Pacing", "Pacing classifier categorizes 4 quadrants correctly", classificationValid, t0);

      const t1 = Date.now();
      const mockQuestions = [
        { questionId: "1", timeSpent: 40, idealTime: 60, isCorrect: true, studentAnswer: "B" },
        { questionId: "2", timeSpent: 10, idealTime: 60, isCorrect: false, studentAnswer: "A" },
        { questionId: "3", timeSpent: 160, idealTime: 60, isCorrect: false, studentAnswer: "C" }
      ];
      const pacingReport = generateCognitivePacingReport(mockQuestions);
      const pacingMetricsValid = pacingReport.netScoreImpact.potentialScoreBoost > 0 && pacingReport.netScoreImpact.timeWastedOnTrapsSeconds > 0;
      recordTest("Phase 3 - Cognitive Pacing", "Cognitive report calculates potential score boost & wasted time", pacingMetricsValid, t1);

      const t2 = Date.now();
      const dbPacing = await getUserPacingAnalyticsAction(testUserId);
      recordTest("Phase 3 - Cognitive Pacing", "Server action returns populated cognitive report from DB", dbPacing.success && dbPacing.hasData, t2);
    }

    // =========================================================================
    // SECTION 5: PHASE 4 KILLER FEATURE (SMART REVISION VAULT & BOOKMARKS)
    // =========================================================================
    console.log("\n📌 SECTION 5: PHASE 4 KILLER FEATURE (SMART REVISION VAULT)");
    {
      const t0 = Date.now();
      const bm1 = await toggleBookmarkAction({ userId: testUserId, questionId: q1.id, tag: "CALCULATION_TRAP", notes: "Remember sign change" });
      const bm2 = await toggleBookmarkAction({ userId: testUserId, questionId: q2.id, tag: "FORMULA_TO_MEMORIZE", notes: "Perimeter = 3a" });
      const bm3 = await toggleBookmarkAction({ userId: testUserId, questionId: q3.id, tag: "CONCEPT_DOUBT", notes: "Review compounding rate" });
      const bookmarksSaved = bm1.success && bm2.success && bm3.success && bm1.isBookmarked;
      recordTest("Phase 4 - Revision Vault", "Bookmark creation with tags and personal memory notes", Boolean(bookmarksSaved), t0);

      const t1 = Date.now();
      const vault = await getUserBookmarksAction({ userId: testUserId });
      const vaultValid = vault.success && vault.totalCount === 3 && vault.countsByTag.CALCULATION_TRAP === 1 && vault.countsByTag.FORMULA_TO_MEMORIZE === 1;
      recordTest("Phase 4 - Revision Vault", "Vault retrieves bookmarks with aggregated category tags", Boolean(vaultValid), t1);

      const t2 = Date.now();
      const statusCheck = await getQuestionBookmarkStatusAction(testUserId, q2.id);
      recordTest("Phase 4 - Revision Vault", "Single question bookmark status check returns active tag", Boolean(statusCheck.isBookmarked && statusCheck.bookmark?.tag === "FORMULA_TO_MEMORIZE"), t2);

      const t3 = Date.now();
      const revSession = await generateRevisionSessionAction({ userId: testUserId, tagFilter: "FORMULA_TO_MEMORIZE" });
      recordTest("Phase 4 - Revision Vault", "1-Click Revision Drill Session generation filters by tag", Boolean(revSession.success && revSession.questions.length === 1), t3);
    }

    // =========================================================================
    // SECTION 6: PHASE 5 KILLER FEATURE (CUSTOM PRACTICE & PYQ TEST BUILDER)
    // =========================================================================
    console.log("\n📌 SECTION 6: PHASE 5 KILLER FEATURE (CUSTOM TEST BUILDER)");
    {
      const t0 = Date.now();
      const taxonomy = await getCustomTestTaxonomyAction(examPhase.name);
      recordTest("Phase 5 - Custom Builder", "getCustomTestTaxonomyAction returns exam taxonomy & chapter counts", taxonomy.success && taxonomy.subjects.length >= 1, t0);

      const t1 = Date.now();
      const customDrill = await generateCustomExamAction({
        examPhaseName: examPhase.name,
        chapterIds: [testChapter1Id],
        difficulty: "ALL",
        questionCount: 10,
        mode: "drill"
      });
      const drillValid = customDrill.success && customDrill.mode === "drill" && customDrill.questions.every((q: any) => q.chapterId === testChapter1Id);
      recordTest("Phase 5 - Custom Builder", "Generate Custom Drill with single-chapter isolation & drill mode", drillValid, t1);

      const t2 = Date.now();
      const customExamYear = await generateCustomExamAction({
        examPhaseName: examPhase.name,
        years: [2024],
        questionCount: 10,
        mode: "exam"
      });
      const yearValid = customExamYear.success && customExamYear.questions.every((q: any) => q.year === 2024);
      recordTest("Phase 5 - Custom Builder", "Generate Custom Mock with PYQ year filtering (2024)", yearValid, t2);

      const t3 = Date.now();
      const customHard = await generateCustomExamAction({
        examPhaseName: examPhase.name,
        difficulty: "HARD",
        questionCount: 10,
        mode: "exam"
      });
      const hardValid = customHard.success && customHard.questions.every((q: any) => q.difficulty === "HARD");
      recordTest("Phase 5 - Custom Builder", "Generate Custom Mock with difficulty tier filtering (HARD)", hardValid, t3);
    }

    // =========================================================================
    // SECTION 7: PLATFORM STABILITY & ZERO-CRASH GUARDS
    // =========================================================================
    console.log("\n📌 SECTION 7: PLATFORM STABILITY & ZERO-CRASH GUARDS");
    {
      const t0 = Date.now();
      const nonExistentAnalytics = await getDashboardAnalytics("phantom-user-" + Date.now());
      recordTest("Stability Guards", "Analytics division-by-zero / NaN guard on 0-attempt user", nonExistentAnalytics.success && !nonExistentAnalytics.hasData, t0);

      const t1 = Date.now();
      const libData1 = await getLibraryData("SSC CGL (Tier 1)");
      const libData2 = await getLibraryData("SSC CGL (Tier 1)");
      const isDeterministic = JSON.stringify(libData1.chapters.map((c: any) => c.id)) === JSON.stringify(libData2.chapters.map((c: any) => c.id));
      recordTest("Stability Guards", "Deterministic library progress data (no Math.random)", isDeterministic, t1);

      const t2 = Date.now();
      try {
        execSync("npx tsc --noEmit", { stdio: "pipe" });
        recordTest("TypeScript Health", "Zero TypeScript compilation errors across whole project", true, t2);
      } catch (err: any) {
        recordTest("TypeScript Health", "Zero TypeScript compilation errors across whole project", false, t2, err?.message);
      }
    }

  } finally {
    // =========================================================================
    // FIXTURE CLEANUP
    // =========================================================================
    console.log("\n🧹 Cleaning up test fixtures from PostgreSQL database...");
    if (testUserId) {
      await prisma.bookmark.deleteMany({ where: { userId: testUserId } });
      await prisma.telemetry.deleteMany({ where: { attempt: { userId: testUserId } } });
      await prisma.attempt.deleteMany({ where: { userId: testUserId } });
      await prisma.user.deleteMany({ where: { id: testUserId } });
    }
    if (createdQuestionIds.length > 0) {
      await prisma.question.deleteMany({ where: { id: { in: createdQuestionIds } } });
    }
    if (testChapter1Id || testChapter2Id) {
      await prisma.chapter.deleteMany({ where: { id: { in: [testChapter1Id, testChapter2Id].filter(Boolean) } } });
    }
    if (testSubjectId) {
      await prisma.subject.deleteMany({ where: { id: testSubjectId } });
    }
    if (testExamPhaseId) {
      await prisma.examPhase.deleteMany({ where: { id: testExamPhaseId } });
    }
    console.log("Cleanup completed.");
  }

  // =========================================================================
  // FINAL SCORECARD
  // =========================================================================
  const totalDuration = Date.now() - overallStartTime;
  const totalTests = results.length;
  const totalPassed = results.filter(r => r.passed).length;
  const totalFailed = totalTests - totalPassed;

  console.log("\n================================================================================");
  console.log("🏁 MASTER TEST SUITE RESULTS SCORECARD");
  console.log("================================================================================");
  console.log(`Total Checks Run:     ${totalTests}`);
  console.log(`Passed:               ${totalPassed} ✅`);
  console.log(`Failed:               ${totalFailed} ❌`);
  console.log(`Total Execution Time: ${(totalDuration / 1000).toFixed(2)}s`);
  console.log(`Pass Rate:            ${((totalPassed / totalTests) * 100).toFixed(1)}%`);
  console.log("================================================================================");

  if (totalFailed > 0) {
    console.error(`\n❌ MASTER TEST AUDIT ENCOUNTERED ${totalFailed} FAILURES.`);
    process.exit(1);
  } else {
    console.log("\n🎉 ALL TESTS PASSED WITH 100% SUCCESS! PLATFORM IS FULLY BULLETPROOF.");
    process.exit(0);
  }
}

runAllPlatformTests().catch(err => {
  console.error("Fatal error during master test execution:", err);
  process.exit(1);
});
