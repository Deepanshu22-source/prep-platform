import { prisma } from "../src/lib/prisma";
import {
  getUserDailyActivityAction,
  claimDailyGoalRewardAction
} from "../src/actions/userActivity";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

async function runActivityHeatmapTests() {
  console.log("======================================================================");
  console.log("🔥 PHASE 2 KILLER FEATURE: 365-DAY HEATMAP & HABIT ENGINE TEST SUITE");
  console.log("======================================================================\n");

  let testUserId = "";
  const createdAttemptIds: string[] = [];

  try {
    // 1. SETUP: Create or find test user
    console.log("Step 1: Setting up isolated test user...");
    const testEmail = `habit_test_${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        name: "Test Habit Aspirant",
        targetExam: "SSC CGL (Tier 1)",
        walletCoins: 100
      }
    });
    testUserId = user.id;
    assert(Boolean(testUserId), `Created test user with ID: ${testUserId}`);

    // Fetch an existing question or create a mock question to link telemetry to
    let question = await prisma.question.findFirst();
    if (!question) {
      const examPhase = await prisma.examPhase.findFirst() || await prisma.examPhase.create({
        data: { name: `Phase Habit Test ${Date.now()}`, category: "SSC" }
      });
      const subject = await prisma.subject.findFirst() || await prisma.subject.create({
        data: { name: "Quantitative Aptitude", examPhaseId: examPhase.id }
      });
      const chapter = await prisma.chapter.findFirst() || await prisma.chapter.create({
        data: { name: "Arithmetic", subjectId: subject.id }
      });

      question = await prisma.question.create({
        data: {
          text: "What is 15 + 27?",
          optA: "40",
          optB: "42",
          optC: "44",
          optD: "46",
          correctAnswer: "B",
          idealTime: 30,
          examPhaseId: examPhase.id,
          subjectId: subject.id,
          chapterId: chapter.id,
          year: 2024
        }
      });
    }

    // 2. TEST EMPTY STATE
    console.log("\nStep 2: Testing empty state for new user with zero attempts...");
    const emptyRes = await getUserDailyActivityAction(testUserId, { dailyGoal: 30 });
    assert(emptyRes.success === true, "Empty response returns success: true");
    assert(emptyRes.stats.todayCount === 0, "todayCount is 0 for new user");
    assert(emptyRes.stats.currentStreak === 0, "currentStreak is 0 for new user");
    assert(emptyRes.stats.longestStreak === 0, "longestStreak is 0 for new user");
    assert(emptyRes.stats.totalQuestionsYear === 0, "totalQuestionsYear is 0");
    assert(emptyRes.stats.activeDaysCount === 0, "activeDaysCount is 0");
    assert(emptyRes.stats.goalAchievedToday === false, "goalAchievedToday is false");
    assert(emptyRes.activityList.length >= 364, `Activity list covers 365 rolling days (${emptyRes.activityList.length} days)`);

    // 3. CREATE SIMULATED TIMELINE OF ATTEMPTS
    console.log("\nStep 3: Creating simulated multi-day activity timeline...");

    // Helper to format date YYYY-MM-DD
    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    const now = new Date();
    const todayStr = formatDate(now);

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = formatDate(yesterday);

    const twoDaysAgo = new Date(now);
    twoDaysAgo.setDate(now.getDate() - 2);
    const twoDaysAgoStr = formatDate(twoDaysAgo);

    // Day -4, -5, -6 (Past streak of 3 days separated by Day -3 gap)
    const fourDaysAgo = new Date(now);
    fourDaysAgo.setDate(now.getDate() - 4);

    const fiveDaysAgo = new Date(now);
    fiveDaysAgo.setDate(now.getDate() - 5);

    const sixDaysAgo = new Date(now);
    sixDaysAgo.setDate(now.getDate() - 6);

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);

    // Create Today Attempt: 20 questions, 16 correct
    const todayAttempt = await prisma.attempt.create({
      data: {
        userId: testUserId,
        examName: "Daily Mock: Today",
        totalScore: 32,
        totalTime: 600,
        createdAt: now,
        telemetry: {
          create: Array.from({ length: 20 }).map((_, i) => ({
            questionId: question.id,
            timeSpent: 30,
            visits: 1,
            answerSwaps: 0,
            isCorrect: i < 16,
            studentAnswer: i < 16 ? "B" : "A"
          }))
        }
      }
    });
    createdAttemptIds.push(todayAttempt.id);

    // Create Yesterday Attempt: 12 questions, 10 correct
    const yestAttempt = await prisma.attempt.create({
      data: {
        userId: testUserId,
        examName: "Daily Mock: Yesterday",
        totalScore: 20,
        totalTime: 400,
        createdAt: yesterday,
        telemetry: {
          create: Array.from({ length: 12 }).map((_, i) => ({
            questionId: question.id,
            timeSpent: 25,
            visits: 1,
            answerSwaps: 0,
            isCorrect: i < 10,
            studentAnswer: i < 10 ? "B" : "C"
          }))
        }
      }
    });
    createdAttemptIds.push(yestAttempt.id);

    // Create Two Days Ago Attempt: 8 questions, 6 correct
    const twoDaysAgoAttempt = await prisma.attempt.create({
      data: {
        userId: testUserId,
        examName: "Daily Mock: 2 Days Ago",
        totalScore: 12,
        totalTime: 300,
        createdAt: twoDaysAgo,
        telemetry: {
          create: Array.from({ length: 8 }).map((_, i) => ({
            questionId: question.id,
            timeSpent: 30,
            visits: 1,
            answerSwaps: 0,
            isCorrect: i < 6,
            studentAnswer: i < 6 ? "B" : "A"
          }))
        }
      }
    });
    createdAttemptIds.push(twoDaysAgoAttempt.id);

    // Create past 4-day streak on days -4, -5, -6, -7:
    for (const d of [fourDaysAgo, fiveDaysAgo, sixDaysAgo, sevenDaysAgo]) {
      const att = await prisma.attempt.create({
        data: {
          userId: testUserId,
          examName: `Mock on ${formatDate(d)}`,
          totalScore: 10,
          totalTime: 200,
          createdAt: d,
          telemetry: {
            create: Array.from({ length: 5 }).map((_, i) => ({
              questionId: question.id,
              timeSpent: 20,
              visits: 1,
              answerSwaps: 0,
              isCorrect: i < 4,
              studentAnswer: "B"
            }))
          }
        }
      });
      createdAttemptIds.push(att.id);
    }

    console.log(`Created 7 simulated attempts across multiple calendar dates.`);

    // 4. TEST AGGREGATION & METRICS
    console.log("\nStep 4: Testing activity aggregation & stats calculations...");
    const activeRes = await getUserDailyActivityAction(testUserId, { dailyGoal: 20 });
    assert(activeRes.success === true, "Activity query returns success: true");

    // Check today's stats
    assert(activeRes.stats.todayCount === 20, `Today count is 20 (got: ${activeRes.stats.todayCount})`);
    assert(activeRes.stats.todayCorrect === 16, `Today correct is 16 (got: ${activeRes.stats.todayCorrect})`);
    assert(activeRes.stats.goalAchievedToday === true, "goalAchievedToday is true (20/20 reached)");

    // Check yesterday's entry in activityMap
    const yestData = activeRes.activityMap[yesterdayStr];
    assert(Boolean(yestData), `Yesterday (${yesterdayStr}) exists in activityMap`);
    assert(yestData?.count === 12, `Yesterday count is 12 (got: ${yestData?.count})`);
    assert(yestData?.correct === 10, `Yesterday correct is 10 (got: ${yestData?.correct})`);
    assert(yestData?.accuracy === 83, `Yesterday accuracy is 83% (got: ${yestData?.accuracy}%)`);
    assert(yestData?.level === 2, `Yesterday level is 2 (10-19 questions) (got: ${yestData?.level})`);

    // Check two days ago level
    const twoDaysData = activeRes.activityMap[twoDaysAgoStr];
    assert(twoDaysData?.count === 8, `Two days ago count is 8 (got: ${twoDaysData?.count})`);
    assert(twoDaysData?.level === 1, `Two days ago level is 1 (1-9 questions) (got: ${twoDaysData?.level})`);

    // Check level 3 mapping on today (20 Qs)
    const todayData = activeRes.activityMap[todayStr];
    assert(todayData?.level === 3, `Today level is 3 (20-39 questions) (got: ${todayData?.level})`);

    // 5. TEST STREAK CALCULATIONS
    console.log("\nStep 5: Testing Streak Detection...");
    // Current streak is consecutive days backwards from today:
    // Today (20), Yesterday (12), 2 Days Ago (8) -> 3 consecutive days!
    // Day 3 ago has 0, so current streak stops at 3.
    assert(activeRes.stats.currentStreak === 3, `Current streak is exactly 3 days (got: ${activeRes.stats.currentStreak})`);

    // Past streak was 4 days (Days -4, -5, -6, -7). Longest streak should be 4!
    assert(activeRes.stats.longestStreak === 4, `Longest streak is 4 days (got: ${activeRes.stats.longestStreak})`);

    // Active days count should be 7 days (today, yest, -2, -4, -5, -6, -7)
    assert(activeRes.stats.activeDaysCount === 7, `Active days count is 7 (got: ${activeRes.stats.activeDaysCount})`);

    // Total questions in year: 20 + 12 + 8 + 4*5 = 60
    assert(activeRes.stats.totalQuestionsYear === 60, `Total questions year is 60 (got: ${activeRes.stats.totalQuestionsYear})`);

    // Total correct in year: 16 + 10 + 6 + 4*4 = 48 -> 48/60 = 80% accuracy
    assert(activeRes.stats.totalCorrectYear === 48, `Total correct year is 48 (got: ${activeRes.stats.totalCorrectYear})`);
    assert(activeRes.stats.accuracyYear === 80, `Year accuracy is 80% (got: ${activeRes.stats.accuracyYear}%)`);

    // 6. TEST DAILY GOAL OVERRIDES & REWARD CLAIM
    console.log("\nStep 6: Testing Custom Daily Goal & Coin Reward...");
    const highGoalRes = await getUserDailyActivityAction(testUserId, { dailyGoal: 50 });
    assert(highGoalRes.stats.goalAchievedToday === false, "With goal=50, goalAchievedToday is false (20 < 50)");

    // Test claiming coin reward
    const rewardRes = await claimDailyGoalRewardAction(testUserId);
    assert(rewardRes.success === true, "Reward claim returns success: true");
    assert(rewardRes.bonus === 50, "Reward bonus is 50 coins");
    assert(rewardRes.coins === 150, `User coins updated from 100 to 150 (got: ${rewardRes.coins})`);

    console.log("\n======================================================================");
    console.log("🎉 ALL 24 PHASE 2 HABIT & HEATMAP TESTS PASSED WITH 100% SUCCESS!");
    console.log("======================================================================\n");
  } catch (err) {
    console.error("Test execution error:", err);
    process.exit(1);
  } finally {
    // CLEANUP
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

runActivityHeatmapTests();
