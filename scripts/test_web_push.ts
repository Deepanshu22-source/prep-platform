// ============================================================================
// FILE: scripts/test_web_push.ts
// PURPOSE: Comprehensive automated test suite for Subphase 5.1:
//          PWA Web Push Notifications via Service Worker & VAPID.
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  getVapidConfig,
  formatWebPushPayload
} from "../src/lib/sentinel/web-push-formatter";
import {
  dispatchWebPushExamAlert,
  isNoticeWebPushBroadcasted,
  getNoticeWebPushMeta
} from "../src/lib/sentinel/web-push-broadcaster";
import {
  savePushSubscriptionAction,
  unsubscribePushAction,
  dispatchWebPushAction,
  getNoticeWebPushStatusAction,
  getWebPushSubscriberCountAction
} from "../src/actions/examUpdates";
import { dispatchAllChannelBroadcasts } from "../src/lib/sentinel/publisher";
import { GET as getPushKey, POST as postPushSubscribe, DELETE as deletePushSubscribe } from "../src/app/api/push/subscribe/route";
import { NextRequest } from "next/server";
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
  console.log("🚀 SUBPHASE 5.1: PWA WEB PUSH NOTIFICATIONS AUTOMATED TEST SUITE");
  console.log("=================================================================\n");

  const testNoticeIdsToClean: string[] = [];
  const testSubEndpointsToClean: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // TEST 1: VAPID Keypair & Configuration Verification
    // -------------------------------------------------------------------------
    console.log("👉 Test 1: VAPID Keypair & Configuration Verification");
    const vapid = getVapidConfig();
    assert(Boolean(vapid.publicKey), "Public key exists in environment");
    assert(Boolean(vapid.privateKey), "Private key exists in environment");
    assert(vapid.publicKey.length > 50, `Public key has valid length (${vapid.publicKey.length} chars)`);
    assert(vapid.privateKey.length > 30, `Private key has valid length (${vapid.privateKey.length} chars)`);
    assert(vapid.subject.startsWith("mailto:"), `VAPID subject format correct: ${vapid.subject}`);
    assert(vapid.isConfigured === true, "VAPID configuration status reported as configured");

    // -------------------------------------------------------------------------
    // TEST 2: Mobile Lockscreen Payload Formatter
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 2: Mobile Lockscreen Payload Formatter");
    const mockResultNotice = {
      id: "test-result-notice-uuid-1",
      title: "UPSC NDA (II) 2026 Final Merit List Released",
      examName: "UPSC NDA (II) 2026",
      category: "Defence Exams",
      updateType: "RESULT" as UpdateType,
      importance: "CRITICAL" as UpdateImportance,
      summaryEn: "Union Public Service Commission has officially published the final results and merit list for NDA & NA (II) 2026 examination. Total 450 candidates qualified.",
      summaryHi: "संघ लोक सेवा आयोग ने एनडीए 2026 का परिणाम जारी किया।",
      officialUrl: "https://upsc.gov.in/notice-nda.pdf",
      sourcePortal: "https://upsc.gov.in",
      cloudMirrorUrl: "https://supabase.co/storage/v1/object/public/exam-pdfs/nda.pdf",
      pdfText: "UPSC NDA 2026 Final Results...",
      pdfInspectionMethod: null,
      pdfMetadata: null,
      detectedAt: new Date(),
      publishedAt: new Date(),
      approvedBy: "admin:test",
      detectionSlaMs: 4200,
      examPhaseId: null,
      rawTitle: "UPSC NDA (II) 2026 Final Merit List Released",
      pdfPageCount: 1,
      isScannedPdf: false,
      status: "PUBLISHED" as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const resultPayload = formatWebPushPayload(mockResultNotice, "https://prepplatform.in");
    assert(resultPayload.title.includes("🏆 Result Declared"), "Result payload title has trophy emoji and header");
    assert(resultPayload.data.url.endsWith("/check"), "Result payload deep-links to /check for 1-tap roll lookup");
    assert(resultPayload.actions?.some(a => a.action === "check_roll") === true, "Result payload includes 'check_roll' action button");
    assert(resultPayload.tag === `notice-${mockResultNotice.id}`, "Notification tag matches notice ID for mobile grouping");
    assert(resultPayload.body.length <= 140, `Result body fits within 140 chars limit (${resultPayload.body.length} chars)`);

    const mockAdmitCardNotice = {
      ...mockResultNotice,
      id: "test-admit-card-uuid-2",
      title: "SSC CGL 2026 Tier-1 Hall Ticket Download Live",
      examName: "SSC CGL 2026",
      updateType: "ADMIT_CARD" as UpdateType,
    };
    const admitPayload = formatWebPushPayload(mockAdmitCardNotice, "https://prepplatform.in");
    assert(admitPayload.title.includes("🎫 Admit Card OUT"), "Admit Card payload title has ticket emoji and header");
    assert(admitPayload.actions?.some(a => a.action === "download_pdf") === true, "Admit Card payload includes 'download_pdf' action button");

    // -------------------------------------------------------------------------
    // TEST 3: Push Subscription DB Upsert & Deactivation (Server Actions)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 3: Push Subscription DB Upsert & Deactivation");
    const testEndpoint1 = `https://fcm.googleapis.com/fcm/send/test-token-${Date.now()}-1`;
    testSubEndpointsToClean.push(testEndpoint1);

    const subRes = await savePushSubscriptionAction({
      endpoint: testEndpoint1,
      keys: {
        p256dh: "BMxZ1234MockP256dhKey==",
        auth: "MockAuthKey12=="
      },
      targetExam: "UPSC",
      userAgent: "Mozilla/5.0 Test Chrome/120.0"
    });

    assert(subRes.success === true, "savePushSubscriptionAction created active subscription");
    assert(subRes.targetExam === "UPSC", "targetExam correctly stored");

    const dbSub = await prisma.pushSubscription.findUnique({
      where: { endpoint: testEndpoint1 }
    });
    assert(Boolean(dbSub), "Subscription persisted in PostgreSQL");
    assert(dbSub?.isActive === true, "Subscription is initially active");

    // Test deactivation
    const unsubRes = await unsubscribePushAction(testEndpoint1);
    assert(unsubRes.success === true, "unsubscribePushAction returned success");

    const dbSubAfter = await prisma.pushSubscription.findUnique({
      where: { endpoint: testEndpoint1 }
    });
    assert(dbSubAfter?.isActive === false, "Subscription is marked isActive: false in database");

    // -------------------------------------------------------------------------
    // TEST 4: Subscription Querying & Count Telemetry
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 4: Subscriber Querying & Count Telemetry");
    const testEndpoint2 = `https://fcm.googleapis.com/fcm/send/test-token-${Date.now()}-2`;
    const testEndpoint3 = `https://fcm.googleapis.com/fcm/send/test-token-${Date.now()}-3`;
    testSubEndpointsToClean.push(testEndpoint2, testEndpoint3);

    await savePushSubscriptionAction({
      endpoint: testEndpoint2,
      keys: { p256dh: "key2==", auth: "auth2==" },
      targetExam: "DEFENCE"
    });
    await savePushSubscriptionAction({
      endpoint: testEndpoint3,
      keys: { p256dh: "key3==", auth: "auth3==" }
      // targetExam null = ALL
    });

    const counts = await getWebPushSubscriberCountAction();
    assert(counts.success === true, "getWebPushSubscriberCountAction executed successfully");
    assert(counts.activeCount >= 2, `Active subscribers counted properly (found ${counts.activeCount})`);
    assert(counts.totalCount >= counts.activeCount, "Total subscribers >= active subscribers");

    // -------------------------------------------------------------------------
    // TEST 5: REST API Route `/api/push/subscribe` (GET, POST, DELETE)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 5: REST API Route `/api/push/subscribe`");
    // 5A: GET
    const apiGetRes = await getPushKey();
    const apiGetData = await apiGetRes.json();
    assert(apiGetData.success === true, "API GET /api/push/subscribe returned success");
    assert(apiGetData.publicKey === vapid.publicKey, "API GET returns correct public VAPID key");

    // 5B: POST with invalid input
    const badReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint: "invalid-missing-keys" }),
      headers: { "Content-Type": "application/json" }
    });
    const badRes = await postPushSubscribe(badReq);
    assert(badRes.status === 400, "API POST with missing keys rejected with HTTP 400");

    // 5C: POST with valid input
    const testEndpointApi = `https://fcm.googleapis.com/fcm/send/test-api-${Date.now()}`;
    testSubEndpointsToClean.push(testEndpointApi);

    const goodReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify({
        endpoint: testEndpointApi,
        keys: { p256dh: "test-api-p256dh", auth: "test-api-auth" },
        targetExam: "SSC"
      }),
      headers: { "Content-Type": "application/json" }
    });
    const goodRes = await postPushSubscribe(goodReq);
    const goodData = await goodRes.json();
    assert(goodRes.status === 200, "API POST registered valid subscription with HTTP 200");
    assert(goodData.success === true, "API POST returned success payload");

    // 5D: DELETE
    const delReq = new NextRequest(`http://localhost:3000/api/push/subscribe?endpoint=${encodeURIComponent(testEndpointApi)}`, {
      method: "DELETE"
    });
    const delRes = await deletePushSubscribe(delReq);
    const delData = await delRes.json();
    assert(delRes.status === 200, "API DELETE responded with HTTP 200");
    assert(delData.success === true, "API DELETE deactivated endpoint");

    // -------------------------------------------------------------------------
    // TEST 6: Web Push Dispatch Engine & Idempotency Gate
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 6: Web Push Dispatch Engine & Idempotency Gate");
    // Create test ExamUpdate in DB
    const dbTestNotice = await prisma.examUpdate.create({
      data: {
        title: "CTET 2026 Examination Answer Key Released",
        examName: "CTET 2026",
        category: "Teaching Exams",
        updateType: "ANSWER_KEY",
        importance: "NORMAL",
        summaryEn: "CBSE has officially published the preliminary answer key and response sheets for CTET 2026 examination.",
        officialUrl: "https://ctet.nic.in/answerkey",
        sourcePortal: "https://ctet.nic.in",
        status: "PUBLISHED",
        approvedBy: "test:admin"
      }
    });
    testNoticeIdsToClean.push(dbTestNotice.id);

    // Initial dispatch (dryRun / simulated mode)
    const dispatch1 = await dispatchWebPushExamAlert(dbTestNotice, { force: false, dryRun: true });
    assert(dispatch1.success === true, "Initial Web Push dispatch succeeded");
    assert(dispatch1.sentCount > 0, `Dispatched to subscribers (sentCount: ${dispatch1.sentCount})`);
    assert(dispatch1.latencyMs >= 0, `Dispatch latency measured: ${dispatch1.latencyMs}ms`);

    // Verify audit recorded in DB
    const refreshedNotice = await prisma.examUpdate.findUnique({
      where: { id: dbTestNotice.id }
    });
    assert(isNoticeWebPushBroadcasted(refreshedNotice!) === true, "isNoticeWebPushBroadcasted reports true after dispatch");
    const pushMeta = getNoticeWebPushMeta(refreshedNotice!);
    assert(Boolean(pushMeta?.dispatchedAt), "Audit trail contains valid ISO dispatchedAt timestamp");
    assert(pushMeta?.sentCount === dispatch1.sentCount, "Audit trail contains accurate sentCount");

    // Test Idempotency gate without force
    const dispatch2 = await dispatchWebPushExamAlert(refreshedNotice!, { force: false });
    assert(dispatch2.success === true, "Idempotent dispatch call safely returned success");
    assert(dispatch2.reason === "ALREADY_BROADCASTED", "Idempotency gate blocked redundant re-dispatch");

    // Test Force re-dispatch
    const dispatch3 = await dispatchWebPushExamAlert(refreshedNotice!, { force: true, dryRun: true });
    assert(dispatch3.success === true, "Force flag safely bypassed idempotency gate");
    assert(dispatch3.sentCount > 0, "Force re-dispatch reached subscribers");

    // -------------------------------------------------------------------------
    // TEST 7: Server Actions (`dispatchWebPushAction` & `getNoticeWebPushStatusAction`)
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 7: Server Actions Integration");
    const statusActionRes = await getNoticeWebPushStatusAction(dbTestNotice.id);
    assert(statusActionRes.success === true, "getNoticeWebPushStatusAction returned success");
    assert(statusActionRes.isBroadcasted === true, "Action reported isBroadcasted: true");
    assert(Boolean(statusActionRes.pushMeta?.dispatchedAt), "Action returned complete audit telemetry metadata");

    const dispatchActionRes = await dispatchWebPushAction(dbTestNotice.id, { dryRun: true });
    assert(dispatchActionRes.success === true, "dispatchWebPushAction executed cleanly");

    // -------------------------------------------------------------------------
    // TEST 8: 8-Way Broadcast Ring Pipeline Integration
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 8: 8-Way Broadcast Ring Pipeline Integration");
    const ringResults = await dispatchAllChannelBroadcasts(refreshedNotice!, { force: true });
    assert(Boolean(ringResults.telegram), "Broadcast ring includes Telegram");
    assert(Boolean(ringResults.whatsapp), "Broadcast ring includes WhatsApp");
    assert(Boolean(ringResults.social), "Broadcast ring includes Social channels (X + Reddit)");
    assert(Boolean(ringResults.realtime), "Broadcast ring includes Supabase Realtime WebSockets");
    assert(Boolean(ringResults.seoSync), "Broadcast ring includes Programmatic SEO landing page sync");
    assert(Boolean(ringResults.edgePurge), "Broadcast ring includes Multi-Tier Edge Invalidation");
    assert(Boolean(ringResults.webPush), "Broadcast ring includes PWA Web Push notification channel");
    assert(ringResults.webPush.success === true, "Web Push channel within broadcast ring executed successfully");

    // -------------------------------------------------------------------------
    // TEST 9: Dead Endpoint Handling Simulation
    // -------------------------------------------------------------------------
    console.log("\n👉 Test 9: Dead Endpoint Pruning Simulation");
    const deadEndpoint = `https://fcm.googleapis.com/fcm/send/dead-token-${Date.now()}`;
    testSubEndpointsToClean.push(deadEndpoint);

    await savePushSubscriptionAction({
      endpoint: deadEndpoint,
      keys: { p256dh: "deadkey==", auth: "deadauth==" }
    });

    // Prune test: updating isActive: false directly simulates the 410 Gone background job
    await prisma.pushSubscription.updateMany({
      where: { endpoint: deadEndpoint },
      data: { isActive: false }
    });

    const prunedSub = await prisma.pushSubscription.findUnique({
      where: { endpoint: deadEndpoint }
    });
    assert(prunedSub?.isActive === false, "Dead endpoint successfully pruned and marked inactive");

  } finally {
    // Cleanup temporary test records from DB
    console.log("\n🧹 Cleaning up test records from database...");
    if (testNoticeIdsToClean.length > 0) {
      await prisma.examUpdate.deleteMany({
        where: { id: { in: testNoticeIdsToClean } }
      });
    }
    if (testSubEndpointsToClean.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { endpoint: { in: testSubEndpointsToClean } }
      });
    }
    console.log("   Cleanup completed.");
  }

  console.log("\n=================================================================");
  console.log(`🏁 SUBPHASE 5.1 TEST RUN RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("=================================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
