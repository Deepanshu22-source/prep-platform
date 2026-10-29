import { prisma } from "../src/lib/prisma";
import {
  classifyQuestionPacing,
  generateCognitivePacingReport
} from "../src/lib/analytics/pacing";
import { getUserPacingAnalyticsAction } from "../src/actions/analytics";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

async function runPacingTests() {
  console.log("======================================================================");
  console.log("📊 PHASE 3 KILLER FEATURE: COGNITIVE PACING MATRIX & RADAR TEST SUITE");
  console.log("======================================================================\n");

  let testUserId = "";
  const createdAttemptIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // GROUP 1: UNIT TESTS - CLASSIFIER RULES
    // -------------------------------------------------------------------------
    console.log("--- Group 1: Cognitive Pacing Classifier Unit Tests ---");

    // 1. Pacesetter: Correct & Fast
    const q1 = classifyQuestionPacing({ timeSpent: 42, idealTime: 60, isCorrect: true, studentAnswer: "B" });
    assert(q1 === "PACESETTER", "42s on 60s ideal (correct) is classified as PACESETTER");

    // 2. Steady Solver: Correct & Slow
    const q2 = classifyQuestionPacing({ timeSpent: 95, idealTime: 60, isCorrect: true, studentAnswer: "B" });
    assert(q2 === "STEADY_SOLVER", "95s on 60s ideal (correct) is classified as STEADY_SOLVER");

    // 3. Blind / Rushed Guess: Incorrect & <= 15s
    const q3 = classifyQuestionPacing({ timeSpent: 8, idealTime: 60, isCorrect: false, studentAnswer: "C" });
    assert(q3 === "BLIND_GUESS", "8s on 60s ideal (incorrect) is classified as BLIND_GUESS");

    // 4. Time Sink Trap: Incorrect & > 1.5x ideal (e.g. 140s on 60s ideal)
    const q4 = classifyQuestionPacing({ timeSpent: 140, idealTime: 60, isCorrect: false, studentAnswer: "A" });
    assert(q4 === "TIME_SINK", "140s on 60s ideal (incorrect) is classified as TIME_SINK");

    // 5. Normal Incorrect: Incorrect & within standard window (e.g. 52s on 60s ideal)
    const q5 = classifyQuestionPacing({ timeSpent: 52, idealTime: 60, isCorrect: false, studentAnswer: "D" });
    assert(q5 === "NORMAL_INCORRECT", "52s on 60s ideal (incorrect) is classified as NORMAL_INCORRECT");

    // 6. Unattempted: studentAnswer is null or undefined
    const q6 = classifyQuestionPacing({ timeSpent: 10, idealTime: 60, isCorrect: false, studentAnswer: null });
    assert(q6 === "UNATTEMPTED", "Null studentAnswer is classified as UNATTEMPTED");

    // -------------------------------------------------------------------------
    // GROUP 2: REPORT GENERATOR & COACHING IMPACT CALCULATIONS
    // -------------------------------------------------------------------------
    console.log("\n--- Group 2: Report Generator & Metric Calculations ---");

    const sampleTelemetry = [
      // 3 Pacesetters (fast & correct)
      { questionId: "p1", timeSpent: 30, idealTime: 60, isCorrect: true, studentAnswer: "A" },
      { questionId: "p2", timeSpent: 45, idealTime: 60, isCorrect: true, studentAnswer: "B" },
      { questionId: "p3", timeSpent: 50, idealTime: 60, isCorrect: true, studentAnswer: "C" },
      // 2 Steady Solvers (slow & correct)
      { questionId: "s1", timeSpent: 85, idealTime: 60, isCorrect: true, studentAnswer: "A" },
      { questionId: "s2", timeSpent: 110, idealTime: 60, isCorrect: true, studentAnswer: "B" },
      // 2 Blind Guesses (fast & wrong)
      { questionId: "b1", timeSpent: 7, idealTime: 60, isCorrect: false, studentAnswer: "D" },
      { questionId: "b2", timeSpent: 11, idealTime: 60, isCorrect: false, studentAnswer: "A" },
      // 2 Time Sinks (slow & wrong)
      { questionId: "t1", timeSpent: 160, idealTime: 60, isCorrect: false, studentAnswer: "C" },
      { questionId: "t2", timeSpent: 180, idealTime: 60, isCorrect: false, studentAnswer: "B" },
      // 1 Unattempted
      { questionId: "u1", timeSpent: 0, idealTime: 60, isCorrect: false, studentAnswer: null }
    ];

    const report = generateCognitivePacingReport(sampleTelemetry);

    assert(report.totalQuestions === 10, `Total questions is 10 (got: ${report.totalQuestions})`);
    assert(report.quadrants.pacesetter.count === 3, `Pacesetters count is 3 (got: ${report.quadrants.pacesetter.count})`);
    assert(report.quadrants.pacesetter.percentage === 30, `Pacesetters percentage is 30% (got: ${report.quadrants.pacesetter.percentage}%)`);

    assert(report.quadrants.steadySolver.count === 2, `Steady Solvers count is 2 (got: ${report.quadrants.steadySolver.count})`);
    assert(report.quadrants.blindGuess.count === 2, `Blind Guesses count is 2 (got: ${report.quadrants.blindGuess.count})`);
    assert(report.quadrants.timeSink.count === 2, `Time Sinks count is 2 (got: ${report.quadrants.timeSink.count})`);
    assert(report.quadrants.unattempted.count === 1, `Unattempted count is 1 (got: ${report.quadrants.unattempted.count})`);

    // Verify time wasted on traps = 160 + 180 = 340s
    assert(report.netScoreImpact.timeWastedOnTrapsSeconds === 340, `Time wasted on traps is 340s (got: ${report.netScoreImpact.timeWastedOnTrapsSeconds}s)`);

    // Marks lost to time sinks = 2 * (2.0 + 0.5) = 5.0 marks
    assert(report.netScoreImpact.marksLostToTimeSinks === 5.0, `Marks lost to time sinks is 5.0 (got: ${report.netScoreImpact.marksLostToTimeSinks})`);

    // Negative marks from rushed guesses = 2 * 0.5 = 1.0 mark
    assert(report.netScoreImpact.negativeMarksFromRushedGuesses === 1.0, `Negative marks from rushed guesses is 1.0 (got: ${report.netScoreImpact.negativeMarksFromRushedGuesses})`);

    // Potential boost should be positive (> 0)
    assert(report.netScoreImpact.potentialScoreBoost > 0, `Potential score boost is positive: +${report.netScoreImpact.potentialScoreBoost}`);

    // Verify coaching tips are generated
    assert(report.coachingTips.length >= 2, `Coaching tips generated (${report.coachingTips.length} tips)`);
    const hasTimeSinkTip = report.coachingTips.some(t => t.includes("Time Sink"));
    assert(hasTimeSinkTip, "Includes dedicated Time Sink strategic warning tip");
    const hasRushedTip = report.coachingTips.some(t => t.includes("Rushed Guess"));
    assert(hasRushedTip, "Includes dedicated Rushed Guess warning tip");

    // -------------------------------------------------------------------------
    // GROUP 3: DATABASE INTEGRATION & SERVER ACTION
    // -------------------------------------------------------------------------
    console.log("\n--- Group 3: Database & Server Action Integration ---");

    const testEmail = `pacing_test_${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        name: "Pacing Aspirant",
        targetExam: "SSC CGL (Tier 1)"
      }
    });
    testUserId = user.id;

    // Empty state check
    const emptyPacing = await getUserPacingAnalyticsAction(testUserId);
    assert(emptyPacing.success === true, "Empty user pacing query returns success: true");
    assert(emptyPacing.hasData === false, "Empty user returns hasData: false");

    // Find or create test question
    let question = await prisma.question.findFirst();
    if (!question) {
      const ep = await prisma.examPhase.create({ data: { name: `Phase Pacing ${Date.now()}`, category: "SSC" } });
      const sb = await prisma.subject.create({ data: { name: "Reasoning", examPhaseId: ep.id } });
      const ch = await prisma.chapter.create({ data: { name: "Syllogism", subjectId: sb.id } });
      question = await prisma.question.create({
        data: {
          text: "All roses are flowers.",
          optA: "True",
          optB: "False",
          optC: "Cannot say",
          optD: "None",
          correctAnswer: "A",
          idealTime: 40,
          examPhaseId: ep.id,
          subjectId: sb.id,
          chapterId: ch.id,
          year: 2024
        }
      });
    }

    // Create an attempt with rich telemetry
    const dbAttempt = await prisma.attempt.create({
      data: {
        userId: testUserId,
        examName: "Pacing Audit Test Mock",
        totalScore: 18,
        totalTime: 360,
        telemetry: {
          create: [
            { questionId: question.id, timeSpent: 25, visits: 1, answerSwaps: 0, isCorrect: true, studentAnswer: "A" }, // Pacesetter (25 <= 40)
            { questionId: question.id, timeSpent: 75, visits: 2, answerSwaps: 1, isCorrect: true, studentAnswer: "A" }, // Steady Solver (75 > 40)
            { questionId: question.id, timeSpent: 6, visits: 1, answerSwaps: 0, isCorrect: false, studentAnswer: "B" }, // Blind Guess (6 <= 15)
            { questionId: question.id, timeSpent: 120, visits: 3, answerSwaps: 2, isCorrect: false, studentAnswer: "C" } // Time Sink (120 > 60)
          ]
        }
      }
    });
    createdAttemptIds.push(dbAttempt.id);

    // Call server action
    const populatedPacing = await getUserPacingAnalyticsAction(testUserId);
    assert(populatedPacing.success === true, "Populated pacing query returns success: true");
    assert(populatedPacing.hasData === true, "Populated pacing query returns hasData: true");
    assert(populatedPacing.totalAttemptsAnalyzed === 1, "Analyzed 1 attempt");
    assert(populatedPacing.report !== null, "Report is populated");
    assert(populatedPacing.report?.totalQuestions === 4, "Report includes all 4 questions");
    assert(populatedPacing.report?.quadrants.pacesetter.count === 1, "Detected 1 Pacesetter in DB");
    assert(populatedPacing.report?.quadrants.steadySolver.count === 1, "Detected 1 Steady Solver in DB");
    assert(populatedPacing.report?.quadrants.blindGuess.count === 1, "Detected 1 Blind Guess in DB");
    assert(populatedPacing.report?.quadrants.timeSink.count === 1, "Detected 1 Time Sink in DB");

    console.log("\n======================================================================");
    console.log("🎉 ALL 24 PHASE 3 COGNITIVE PACING TESTS PASSED WITH 100% SUCCESS!");
    console.log("======================================================================\n");
  } catch (err) {
    console.error("Test execution error:", err);
    process.exit(1);
  } finally {
    if (createdAttemptIds.length > 0) {
      await prisma.telemetry.deleteMany({
        where: { attemptId: { in: createdAttemptIds } }
      });
      await prisma.attempt.deleteMany({
        where: { id: { in: createdAttemptIds } }
      });
    }
    if (testUserId) {
      await prisma.user.delete({
        where: { id: testUserId }
      }).catch(() => {});
    }
    await prisma.$disconnect();
  }
}

runPacingTests();
