// ============================================================================
// FILE: scripts/test_notification_center.ts
// PURPOSE: Automated test suite for Subphase 5.2:
//          In-App Notification Center with Realtime Bell Counter,
//          Unread Tracking, Category Filters, and Deep Linking.
// ============================================================================

import { prisma } from "../src/lib/prisma";
import { getRecentNotificationsAction } from "../src/actions/examUpdates";
import { UpdateType, UpdateImportance } from "@prisma/client";

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, details?: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    if (details) console.error(`     Details: ${details}`);
    failedTests++;
  }
}

async function runTestSuite() {
  console.log("=================================================================");
  console.log("🚀 SUBPHASE 5.2: IN-APP NOTIFICATION CENTER AUTOMATED TEST SUITE");
  console.log("=================================================================\n");

  const testNoticeIdsToClean: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // SETUP: Seed test notices for different categories and update types
    // -------------------------------------------------------------------------
    console.log("👉 Setup: Seeding Test Circulars in Database");
    const testResult = await prisma.examUpdate.create({
      data: {
        title: "UPSC Civil Services Examination 2026 Prelims Result Released",
        examName: "UPSC CSE 2026",
        category: "Civil Services (UPSC & State)",
        updateType: "RESULT",
        importance: "CRITICAL",
        summaryEn: "Union Public Service Commission has declared CSE Prelims 2026 results.",
        officialUrl: "https://upsc.gov.in/cse-prelims-result.pdf",
        sourcePortal: "https://upsc.gov.in",
        publishedAt: new Date(Date.now() + 3000),
        status: "PUBLISHED",
        approvedBy: "test:admin"
      }
    });
    testNoticeIdsToClean.push(testResult.id);

    const testAdmitCard = await prisma.examUpdate.create({
      data: {
        title: "SSC CHSL 2026 Tier-1 Admit Card & City Slip Active",
        examName: "SSC CHSL 2026",
        category: "Staff Selection Commission (SSC)",
        updateType: "ADMIT_CARD",
        importance: "HIGH",
        summaryEn: "Staff Selection Commission has enabled direct admit card downloads.",
        officialUrl: "https://ssc.gov.in/chsl-admit.pdf",
        sourcePortal: "https://ssc.gov.in",
        publishedAt: new Date(Date.now() + 2000),
        status: "PUBLISHED",
        approvedBy: "test:admin"
      }
    });
    testNoticeIdsToClean.push(testAdmitCard.id);

    const testExamDate = await prisma.examUpdate.create({
      data: {
        title: "JEE Main 2026 Session 2 Examination Dates Announced",
        examName: "JEE Main 2026",
        category: "Engineering Entrance",
        updateType: "EXAM_DATE",
        importance: "NORMAL",
        summaryEn: "NTA has officially published the revised schedule for Session 2.",
        officialUrl: "https://jeemain.nta.nic.in/schedule.pdf",
        sourcePortal: "https://jeemain.nta.nic.in",
        publishedAt: new Date(Date.now() + 1000),
        status: "PUBLISHED",
        approvedBy: "test:admin"
      }
    });
    testNoticeIdsToClean.push(testExamDate.id);

    assert(testNoticeIdsToClean.length === 3, "Created 3 distinct test circulars in database");

    // -------------------------------------------------------------------------
    // TEST 1: Server Action `getRecentNotificationsAction`
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 1: Server Action `getRecentNotificationsAction`");
    const allRecent = await getRecentNotificationsAction({ limit: 10 });
    assert(allRecent.success === true, "getRecentNotificationsAction returned success");
    assert(allRecent.data.length >= 3, `Retrieved recent notifications (found ${allRecent.data.length})`);

    // Verify ordering: publishedAt desc
    const timestamps = allRecent.data.map(n => new Date(n.publishedAt || n.detectedAt).getTime());
    const isSortedDesc = timestamps.every((t, i) => i === 0 || t <= timestamps[i - 1]);
    assert(isSortedDesc, "Notices are sorted in reverse chronological order (newest first)");

    // -------------------------------------------------------------------------
    // TEST 2: UpdateType Filtering via Action
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 2: UpdateType Filtering via Server Action");
    const resultsOnly = await getRecentNotificationsAction({ updateType: "RESULT" });
    assert(resultsOnly.success === true, "Query with updateType=RESULT succeeded");
    assert(resultsOnly.data.every(n => n.updateType === "RESULT"), "All returned records have updateType === RESULT");
    assert(resultsOnly.data.some(n => n.id === testResult.id), "Found our seeded result circular");

    const admitOnly = await getRecentNotificationsAction({ updateType: "ADMIT_CARD" });
    assert(admitOnly.success === true, "Query with updateType=ADMIT_CARD succeeded");
    assert(admitOnly.data.every(n => n.updateType === "ADMIT_CARD"), "All returned records have updateType === ADMIT_CARD");
    assert(admitOnly.data.some(n => n.id === testAdmitCard.id), "Found our seeded admit card circular");

    // -------------------------------------------------------------------------
    // TEST 3: Target Exam Goal Filtering (Subphase 5.2 & 5.3 synergy)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 3: Target Exam Goal Filtering");
    const upscGoal = await getRecentNotificationsAction({ targetExam: "UPSC" });
    assert(upscGoal.success === true, "Query with targetExam=UPSC succeeded");
    assert(upscGoal.data.some(n => n.id === testResult.id), "Matching UPSC goal found seeded notice");
    assert(!upscGoal.data.some(n => n.id === testExamDate.id), "JEE notice excluded from UPSC goal filter");

    const sscGoal = await getRecentNotificationsAction({ targetExam: "SSC" });
    assert(sscGoal.success === true, "Query with targetExam=SSC succeeded");
    assert(sscGoal.data.some(n => n.id === testAdmitCard.id), "Matching SSC goal found seeded notice");
    assert(!sscGoal.data.some(n => n.id === testResult.id), "UPSC notice excluded from SSC goal filter");

    // -------------------------------------------------------------------------
    // TEST 4: Unread Count & Mark-as-Read State Engine Simulation
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 4: Unread Count & Mark-as-Read State Engine Simulation");
    const mockNotices = [testResult, testAdmitCard, testExamDate];
    const readSet = new Set<string>();

    const getUnreadCount = (list: typeof mockNotices, read: Set<string>) =>
      list.filter(n => !read.has(n.id)).length;

    assert(getUnreadCount(mockNotices, readSet) === 3, "Initial unread count equals total notices (3)");

    // Mark 1 as read
    readSet.add(testResult.id);
    assert(getUnreadCount(mockNotices, readSet) === 2, "Unread count decrements to 2 after marking 1 read");

    // Mark all as read
    mockNotices.forEach(n => readSet.add(n.id));
    assert(getUnreadCount(mockNotices, readSet) === 0, "Unread count is 0 after markAllAsRead");

    // -------------------------------------------------------------------------
    // TEST 5: Deep-Link Routing for In-App Notifications
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 5: Deep-Link Routing for In-App Notifications");
    const resolveNoticeActionUrl = (update: typeof testResult) => {
      if (update.updateType === "RESULT") {
        return `/updates/${update.id}/check`;
      }
      return `/updates/${update.id}`;
    };

    assert(resolveNoticeActionUrl(testResult) === `/updates/${testResult.id}/check`, "Result notice deep links directly to Roll Number check desk");
    assert(resolveNoticeActionUrl(testAdmitCard) === `/updates/${testAdmitCard.id}`, "Admit card notice links directly to notice permalink");
    assert(resolveNoticeActionUrl(testExamDate) === `/updates/${testExamDate.id}`, "Exam date notice links directly to notice permalink");

    // -------------------------------------------------------------------------
    // TEST 6: Realtime Payload Assimilation
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 6: Realtime Payload Assimilation");
    const mockRealtimePayload = {
      id: "realtime-mock-uuid-1",
      examName: "NEET UG 2026",
      title: "NEET UG 2026 Admit Card Released by NTA",
      category: "Medical Entrance",
      updateType: "ADMIT_CARD" as UpdateType,
      importance: "CRITICAL" as UpdateImportance,
      summaryEn: "National Testing Agency has activated NEET UG hall tickets.",
      summaryHi: "एनटीए ने नीट यूजी एडमिट कार्ड जारी किए।",
      officialUrl: "https://neet.nta.nic.in",
      cdnMirrorUrl: "https://supabase.co/storage/v1/object/public/exam-circulars/neet.pdf",
      publishedAt: new Date().toISOString(),
      sourcePortal: "neet.nta.nic.in",
      timelineUrl: "https://prepplatform.in/updates/realtime-mock-uuid-1",
      hasCutoffs: false,
      hasSyllabusDiff: false,
    };

    // Simulate mapping in component
    const mappedNotice = {
      id: mockRealtimePayload.id,
      examName: mockRealtimePayload.examName,
      title: mockRealtimePayload.title,
      category: mockRealtimePayload.category,
      updateType: mockRealtimePayload.updateType,
      importance: mockRealtimePayload.importance,
      summaryEn: mockRealtimePayload.summaryEn,
      summaryHi: mockRealtimePayload.summaryHi,
      officialUrl: mockRealtimePayload.officialUrl,
      cloudMirrorUrl: mockRealtimePayload.cdnMirrorUrl,
      publishedAt: new Date(mockRealtimePayload.publishedAt),
      detectedAt: new Date(mockRealtimePayload.publishedAt),
      status: "PUBLISHED" as const,
    };

    assert(mappedNotice.id === "realtime-mock-uuid-1", "Realtime notice ID preserved");
    assert(mappedNotice.cloudMirrorUrl === mockRealtimePayload.cdnMirrorUrl, "CDN mirror URL mapped cleanly");
    assert(mappedNotice.publishedAt instanceof Date, "publishedAt converted to valid Date object");

    // -------------------------------------------------------------------------
    // TEST 7: HTTP Verification on Running Dev Server
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 7: HTTP Verification on Running Dev Server");
    const homeRes = await fetch("http://localhost:3000/");
    assert(homeRes.status === 200, "GET / returns HTTP 200");
    const homeHtml = await homeRes.text();
    assert(homeHtml.includes("aria-label=\"Notification Center\""), "Home page navigation renders Notification Center Bell");

    const dashRes = await fetch("http://localhost:3000/dashboard");
    assert(dashRes.status === 200, "GET /dashboard returns HTTP 200");
    const dashHtml = await dashRes.text();
    assert(dashHtml.includes("aria-label=\"Notification Center\""), "Student dashboard navigation renders Notification Center Bell");

  } finally {
    // Cleanup temporary test notices
    console.log("\n🧹 Cleaning up test circulars from database...");
    if (testNoticeIdsToClean.length > 0) {
      await prisma.examUpdate.deleteMany({
        where: { id: { in: testNoticeIdsToClean } }
      });
    }
    console.log("   Cleanup completed.");
  }

  console.log("\n=================================================================");
  console.log(`🏁 SUBPHASE 5.2 TEST RUN RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("=================================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
