// ============================================================================
// FILE: scripts/test_target_exam_subscriptions.ts
// PURPOSE: Automated Test Suite for Subphase 5.3: Personalized Target Exam Subscriptions
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  normalizeExamTokens,
  isNoticeMatchingTargetExam,
  isNoticeMatchingPreference,
  filterSubscribersForNotice,
} from "../src/lib/sentinel/subscription-matcher";
import {
  saveStudentAlertPreferencesAction,
  getStudentAlertPreferencesAction,
  getPersonalizedNotificationsAction,
} from "../src/actions/examUpdates";
import { dispatchWebPushExamAlert } from "../src/lib/sentinel/web-push-broadcaster";

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failedTests++;
  }
}

async function runSubphase53Tests() {
  console.log("=================================================================");
  console.log("🚀 SUBPHASE 5.3: PERSONALIZED TARGET EXAM SUBSCRIPTIONS TEST SUITE");
  console.log("=================================================================\n");

  const testUserId = `test-student-${Date.now()}`;
  const seededNoticeIds: string[] = [];
  const seededSubIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Normalizer & Keyword Tokenizer
    // -------------------------------------------------------------------------
    console.log("👉 Test 1: Normalizer & Keyword Tokenizer");
    const tokens1 = normalizeExamTokens("SSC CGL (Tier 1) Examination");
    assert(tokens1.includes("ssc") && tokens1.includes("cgl"), "Extracted key acronyms 'ssc' and 'cgl'");
    assert(!tokens1.includes("tier") && !tokens1.includes("examination"), "Filtered common filler words 'tier' and 'examination'");

    const tokens2 = normalizeExamTokens("NDA (Paper 1 - Mathematics)");
    assert(tokens2.includes("nda") && tokens2.includes("mathematics"), "Extracted 'nda' and 'mathematics'");
    assert(!tokens2.includes("paper"), "Filtered filler word 'paper'");

    // -------------------------------------------------------------------------
    // TEST 2: Multi-Exam Matching Engine (`isNoticeMatchingTargetExam`)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 2: Multi-Exam Matching Engine (`isNoticeMatchingTargetExam`)");
    // Exact & Substring match
    assert(
      isNoticeMatchingTargetExam("SSC CGL 2026 Tier 1", "Staff Selection Commission", "SSC CGL (Tier 1)"),
      "Notice 'SSC CGL 2026 Tier 1' matches student target 'SSC CGL (Tier 1)'"
    );

    // Acronym isolation: NDA aspirant must NOT match UP TET
    assert(
      !isNoticeMatchingTargetExam("UP TET 2026 Answer Key Released", "Teaching Exams", "NDA"),
      "Notice 'UP TET 2026' does NOT match student target 'NDA'"
    );

    // Acronym isolation: NDA aspirant matches UPSC NDA
    assert(
      isNoticeMatchingTargetExam("UPSC NDA & NA (I) 2026 e-Admit Card", "Defence Exams", "NDA"),
      "Notice 'UPSC NDA & NA (I) 2026' matches student target 'NDA'"
    );

    // NEET aspirant does NOT match JEE Main
    assert(
      !isNoticeMatchingTargetExam("JEE Main 2026 Session 2 Scorecard", "Engineering Entrance", "NEET UG"),
      "Notice 'JEE Main' does NOT match student target 'NEET UG'"
    );

    // "ALL" wildcard matches any notice
    assert(
      isNoticeMatchingTargetExam("CTET 2026 Admit Card", "Teaching Exams", "ALL"),
      "Target 'ALL' matches any exam circular"
    );

    // -------------------------------------------------------------------------
    // TEST 3: Preference Rule Evaluation (`isNoticeMatchingPreference`)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 3: Preference Rule Evaluation (`isNoticeMatchingPreference`)");
    const mockNoticeResult = {
      examName: "SSC CGL 2026",
      category: "Staff Selection Commission (SSC)",
      updateType: "RESULT",
    };

    const mockNoticeAdmitCard = {
      examName: "SSC CGL 2026",
      category: "Staff Selection Commission (SSC)",
      updateType: "ADMIT_CARD",
    };

    // Disabled Results preference
    assert(
      !isNoticeMatchingPreference(mockNoticeResult, {
        targetExams: ["SSC CGL"],
        notifyResults: false,
        notifyAdmitCards: true,
      }),
      "RESULT notice rejected when notifyResults is false"
    );

    // Enabled Admit Card preference
    assert(
      isNoticeMatchingPreference(mockNoticeAdmitCard, {
        targetExams: ["SSC CGL"],
        notifyResults: false,
        notifyAdmitCards: true,
      }),
      "ADMIT_CARD notice accepted when notifyAdmitCards is true"
    );

    // Multi-exam targeting: Student targets SSC CGL and Railway NTPC
    const multiExamPref = {
      targetExams: ["SSC CGL", "Railway RRB NTPC"],
      notifyResults: true,
      notifyAdmitCards: true,
    };

    assert(
      isNoticeMatchingPreference(
        { examName: "Railway RRB NTPC (CBT 1)", category: "Railways (RRB)", updateType: "ADMIT_CARD" },
        multiExamPref
      ),
      "RRB NTPC notice accepted under multi-exam preference [SSC CGL, Railway RRB NTPC]"
    );

    assert(
      !isNoticeMatchingPreference(
        { examName: "NEET UG 2026", category: "Medical Entrance", updateType: "ADMIT_CARD" },
        multiExamPref
      ),
      "NEET UG notice rejected under multi-exam preference [SSC CGL, Railway RRB NTPC]"
    );

    // -------------------------------------------------------------------------
    // TEST 4: Subscriber Batch Filtering (`filterSubscribersForNotice`)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 4: Subscriber Batch Filtering (`filterSubscribersForNotice`)");
    const mockSubscribers = [
      { id: "sub-1", targetExam: "SSC CGL", preference: null },
      { id: "sub-2", targetExam: "UPSC NDA", preference: null },
      { id: "sub-3", targetExam: "ALL", preference: null },
      {
        id: "sub-4",
        targetExam: "SSC CGL",
        preference: {
          targetExams: ["SSC CGL"],
          pushEnabled: false, // push disabled
          notifyResults: true,
        },
      },
      {
        id: "sub-5",
        targetExam: "SSC CGL",
        preference: {
          targetExams: ["SSC CGL"],
          pushEnabled: true,
          notifyResults: false, // student does not want results
        },
      },
    ];

    const sscResultNotice = {
      examName: "SSC CGL 2026 Tier 1",
      category: "Staff Selection Commission (SSC)",
      updateType: "RESULT",
    };

    const targeted = filterSubscribersForNotice(sscResultNotice, mockSubscribers);
    const targetedIds = targeted.map((s) => s.id);

    assert(targetedIds.includes("sub-1"), "Standard SSC subscriber included");
    assert(!targetedIds.includes("sub-2"), "NDA subscriber cleanly excluded from SSC update");
    assert(targetedIds.includes("sub-3"), "'ALL' general subscriber included");
    assert(!targetedIds.includes("sub-4"), "Subscriber with pushEnabled=false excluded");
    assert(!targetedIds.includes("sub-5"), "Subscriber with notifyResults=false excluded for RESULT notice");

    // -------------------------------------------------------------------------
    // TEST 5: Database Operations & Server Actions
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 5: Database Operations & Server Actions");
    // Initial fetch for unsaved student returns defaults
    const initialPref = await getStudentAlertPreferencesAction(testUserId);
    assert(initialPref.success === true, "getStudentAlertPreferencesAction succeeded for unsaved user");
    assert(initialPref.data?.targetExams.length === 0, "Default targetExams is empty array");
    assert(initialPref.data?.notifyResults === true, "Default notifyResults is true");

    // Save preferences
    const saveRes = await saveStudentAlertPreferencesAction({
      userId: testUserId,
      targetExams: ["SSC CGL (Tier 1)", "Railway RRB NTPC (CBT 1)"],
      notifyResults: true,
      notifyAdmitCards: true,
      notifyExamDates: false, // student muted exam dates
      notifyAnswerKeys: true,
      notifySyllabusChanges: false,
      inAppEnabled: true,
      pushEnabled: true,
      emailEnabled: true,
      emailAddress: "student@example.com",
    });

    assert(saveRes.success === true, "saveStudentAlertPreferencesAction returned success");
    assert(saveRes.data?.targetExams.length === 2, "Persisted 2 target exams in database");
    assert(saveRes.data?.notifyExamDates === false, "Persisted notifyExamDates: false");
    assert(saveRes.data?.emailAddress === "student@example.com", "Persisted student email address");

    // Verify retrieval matches persisted state
    const fetchedPref = await getStudentAlertPreferencesAction(testUserId);
    assert(fetchedPref.success === true, "Retrieved updated preferences from DB");
    assert(Boolean(fetchedPref.data?.targetExams?.includes("SSC CGL (Tier 1)")), "Retrieved target exam includes SSC CGL");
    assert(fetchedPref.data?.notifyExamDates === false, "Retrieved notifyExamDates is false");

    // -------------------------------------------------------------------------
    // TEST 6: Personalized Notification Feed Querying
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 6: Personalized Notification Feed Querying");
    // Seed 3 notices in DB
    const sscNotice = await prisma.examUpdate.create({
      data: {
        title: "SSC CGL 2026 Tier 1 Merit List Live",
        examName: "SSC CGL 2026",
        category: "Staff Selection Commission (SSC)",
        updateType: "RESULT",
        importance: "HIGH",
        summaryEn: "Staff Selection Commission has announced the Tier 1 merit list.",
        officialUrl: `https://ssc.gov.in/cgl-merit-${Date.now()}.pdf`,
        sourcePortal: "https://ssc.gov.in",
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
    seededNoticeIds.push(sscNotice.id);

    const ndaNotice = await prisma.examUpdate.create({
      data: {
        title: "UPSC NDA & NA 2026 Exam Schedule Released",
        examName: "UPSC NDA & NA 2026",
        category: "Defence Exams",
        updateType: "EXAM_DATE",
        importance: "NORMAL",
        summaryEn: "Union Public Service Commission has announced the exam schedule.",
        officialUrl: `https://upsc.gov.in/nda-schedule-${Date.now()}.pdf`,
        sourcePortal: "https://upsc.gov.in",
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - 5000),
      },
    });
    seededNoticeIds.push(ndaNotice.id);

    const neetNotice = await prisma.examUpdate.create({
      data: {
        title: "NEET UG 2026 Information Bulletin Released",
        examName: "NEET UG 2026",
        category: "Medical Entrance",
        updateType: "SYLLABUS_CHANGE",
        importance: "NORMAL",
        summaryEn: "National Testing Agency has released the NEET UG 2026 brochure.",
        officialUrl: `https://neet.nta.nic.in/brochure-${Date.now()}.pdf`,
        sourcePortal: "https://neet.nta.nic.in",
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - 10000),
      },
    });
    seededNoticeIds.push(neetNotice.id);

    // Query personalized for testUserId (who has SSC CGL and RRB NTPC, but notifyExamDates=false)
    const personalizedFeed = await getPersonalizedNotificationsAction({ userId: testUserId });
    assert(personalizedFeed.success === true, "getPersonalizedNotificationsAction succeeded");
    assert(
      personalizedFeed.data.some((n) => n.id === sscNotice.id),
      "Personalized feed includes SSC CGL notice"
    );
    assert(
      !personalizedFeed.data.some((n) => n.id === neetNotice.id),
      "Personalized feed excludes non-targeted NEET notice"
    );
    assert(
      !personalizedFeed.data.some((n) => n.id === ndaNotice.id),
      "Personalized feed excludes non-targeted NDA notice"
    );

    // -------------------------------------------------------------------------
    // TEST 7: Web Push Targeted Dispatch Integration
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 7: Web Push Targeted Dispatch Integration");
    // Seed 2 active push subscriptions: one for SSC CGL, one for UPSC NDA
    const sscSub = await prisma.pushSubscription.create({
      data: {
        endpoint: `https://fcm.googleapis.com/fcm/send/test-sub-ssc-${Date.now()}`,
        p256dh: "BMm-test-key-p256dh-ssc-001=",
        auth: "test-auth-ssc-001=",
        targetExam: "SSC CGL",
        isActive: true,
      },
    });
    seededSubIds.push(sscSub.id);

    const ndaSub = await prisma.pushSubscription.create({
      data: {
        endpoint: `https://fcm.googleapis.com/fcm/send/test-sub-nda-${Date.now()}`,
        p256dh: "BMm-test-key-p256dh-nda-002=",
        auth: "test-auth-nda-002=",
        targetExam: "UPSC NDA",
        isActive: true,
      },
    });
    seededSubIds.push(ndaSub.id);

    // Dispatch for SSC Notice (dryRun: true for simulated mock FCM endpoint)
    const sscDispatch = await dispatchWebPushExamAlert(sscNotice, { force: true, dryRun: true });
    assert(sscDispatch.success === true, "Web push dispatch for SSC notice succeeded");
    assert(sscDispatch.sentCount >= 1, `Targeted dispatch delivered to matching SSC subscribers (${sscDispatch.sentCount})`);

    // Dispatch for NDA Notice (dryRun: true for simulated mock FCM endpoint)
    const ndaDispatch = await dispatchWebPushExamAlert(ndaNotice, { force: true, dryRun: true });
    assert(ndaDispatch.success === true, "Web push dispatch for NDA notice succeeded");
    assert(ndaDispatch.sentCount >= 1, `Targeted dispatch delivered to matching NDA subscribers (${ndaDispatch.sentCount})`);

    // -------------------------------------------------------------------------
    // TEST 8: HTTP Dev Server Integration
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 8: HTTP Dev Server Integration");
    const settingsRes = await fetch("http://localhost:3000/settings");
    assert(settingsRes.status === 200, "GET /settings returned HTTP 200 OK");
    const settingsHtml = await settingsRes.text();
    assert(
      settingsHtml.includes("Personalized Target Exam Subscriptions"),
      "Settings page renders Personalized Target Exam Subscriptions header"
    );
    assert(
      settingsHtml.includes("Targeted Exam Goals"),
      "Settings page renders Targeted Exam Goals section"
    );
    assert(
      settingsHtml.includes("Delivery Channels"),
      "Settings page renders Delivery Channels toggles"
    );

    const dashRes = await fetch("http://localhost:3000/dashboard");
    assert(dashRes.status === 200, "GET /dashboard returned HTTP 200 OK");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("❌ Exception during Subphase 5.3 test execution:", msg);
    failedTests++;
  } finally {
    // Cleanup seeded records
    console.log("\n🧹 Cleaning up test database records...");
    if (seededNoticeIds.length > 0) {
      await prisma.examUpdate.deleteMany({
        where: { id: { in: seededNoticeIds } },
      });
    }
    if (seededSubIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: seededSubIds } },
      });
    }
    await prisma.studentAlertPreference.deleteMany({
      where: { userId: testUserId },
    });
    console.log("   Cleanup completed.");
  }

  console.log("\n=================================================================");
  console.log(
    `🏁 SUBPHASE 5.3 TEST RUN RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`
  );
  console.log("=================================================================\n");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runSubphase53Tests();
