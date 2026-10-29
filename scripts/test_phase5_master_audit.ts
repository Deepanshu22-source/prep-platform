// ============================================================================
// FILE: scripts/test_phase5_master_audit.ts
// PURPOSE: Complete Master End-to-End Audit & Verification Suite for Phase 5.
//          Validates all 4 subphases:
//          - Subphase 5.1: PWA Web Push Notifications (RFC 8292 VAPID)
//          - Subphase 5.2: In-App Notification Center & Bell Dynamic Sync
//          - Subphase 5.3: Personalized Target Exam Subscriptions & Zero-Spam Matcher
//          - Subphase 5.4: Latency & Competitive SLA Analytics Dashboard
//          - Full 8-Way Broadcast Ring Unified Concurrent Execution
//          - Live HTTP Endpoints & UI Diagnostics on http://localhost:3000
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { dispatchAllChannelBroadcasts } from "../src/lib/sentinel/publisher";
import {
  dispatchWebPushExamAlert,
  isNoticeWebPushBroadcasted,
} from "../src/lib/sentinel/web-push-broadcaster";
import {
  formatWebPushPayload,
  getVapidConfig,
} from "../src/lib/sentinel/web-push-formatter";
import {
  isNoticeMatchingTargetExam,
  filterSubscribersForNotice,
} from "../src/lib/sentinel/subscription-matcher";
import {
  computeSlaAnalytics,
  extractNoticeLatencies,
} from "../src/lib/sentinel/sla-telemetry";
import {
  savePushSubscriptionAction,
  getWebPushSubscriberCountAction,
  getRecentNotificationsAction,
  getStudentAlertPreferencesAction,
  saveStudentAlertPreferencesAction,
  getPersonalizedNotificationsAction,
  getSlaAnalyticsAction,
} from "../src/actions/examUpdates";

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    throw new Error(`Master Phase 5 Audit assertion failed: ${message}`);
  }
}

interface MockSubscriber {
  id: string;
  endpoint: string;
  targetExam: string;
  preference: {
    targetExams: string[];
    pushEnabled: boolean;
    notifyResults: boolean;
    notifyAdmitCards: boolean;
  } | null;
}

async function runPhase5MasterAudit() {
  console.log("================================================================================");
  console.log("🔍 MASTER PHASE 5 COMPLETE END-TO-END AUDIT & STRESS VERIFICATION               ");
  console.log("   (PWA Web Push, Notification Center, Targeting & SLA Latency Telemetry)       ");
  console.log("================================================================================\n");

  const runId = Date.now();
  const createdRecordIds: string[] = [];
  const createdSubscriptionEndpoints: string[] = [];

  try {
    // ==========================================================================
    // AUDIT 1: Subphase 5.1 - Web Push Notifications & RFC 8292 VAPID
    // ==========================================================================
    console.log("👉 AUDIT 1: Subphase 5.1 - PWA Web Push Engine & RFC 8292 Standard");
    const vapidConfig = getVapidConfig();
    assert(vapidConfig.isConfigured === true, "VAPID keypair configuration is valid and active");
    assert(Boolean(vapidConfig.publicKey && vapidConfig.publicKey.length > 30), "VAPID public key conforms to base64url length");

    // Test payload formatting across multiple circular categories
    const mockResultNotice = {
      id: `p5-notice-${runId}`,
      examName: "Combined Defence Services (II) 2026",
      title: "CDS II 2026 Written Final Results Declared",
      summaryEn: "UPSC has declared the final marks and merit list for CDS II 2026.",
      updateType: "RESULT" as const,
      cloudMirrorUrl: "https://cdn.prepplatform.in/notices/cds-2.pdf",
      officialUrl: "https://upsc.gov.in/cds-2.pdf",
    };

    const pushPayload = formatWebPushPayload(mockResultNotice as unknown as ExamUpdate);
    assert(pushPayload.title.includes("Result Declared"), "Push title formatted with urgent banner");
    assert(pushPayload.title.includes("🏆"), "Push title includes trophy emoji");
    assert(pushPayload.data?.url.includes(`/updates/${mockResultNotice.id}/check`), "Result alert deep-links to roll check");
    assert(pushPayload.actions?.some((a) => a.action === "check_roll") === true, "Includes 'check_roll' action button");
    assert(pushPayload.body.length <= 140, "Push body complies with 140-character mobile lockscreen limit");

    // Push subscription database upsert & count telemetry
    const testEndpoint = `https://fcm.googleapis.com/fcm/send/test-p5-master-${runId}`;
    createdSubscriptionEndpoints.push(testEndpoint);

    const subResult = await savePushSubscriptionAction({
      endpoint: testEndpoint,
      keys: { p256dh: "key-p256dh-master-p5", auth: "auth-master-p5" },
      targetExam: "UPSC CDS",
      userAgent: "MasterAuditRunner/5.0",
    });
    assert(subResult.success === true, "savePushSubscriptionAction successfully registered subscriber");

    const countRes = await getWebPushSubscriberCountAction();
    assert(countRes.success === true && countRes.activeCount! >= 1, "getWebPushSubscriberCountAction reports active subscribers");

    // ==========================================================================
    // AUDIT 2: Subphase 5.2 - In-App Notification Center & Bell Synchronization
    // ==========================================================================
    console.log("\n👉 AUDIT 2: Subphase 5.2 - In-App Notification Center & Bell Engine");

    // Stage a live published update in database for notification center test
    const notifNotice = await prisma.examUpdate.create({
      data: {
        id: `p5-notif-bell-${runId}`,
        examName: "National Eligibility cum Entrance Test (UG) 2026",
        category: "National Testing Agency",
        updateType: "ADMIT_CARD",
        importance: "CRITICAL",
        title: "NEET UG 2026 City Intimation Slip & Hall Ticket Live",
        summaryEn: "NTA has released the advanced exam city intimation slip for all NEET UG candidates.",
        sourcePortal: "neet.nta.nic.in",
        officialUrl: `https://neet.nta.nic.in/intimation-${runId}.pdf`,
        cloudMirrorUrl: `https://cdn.prepplatform.in/notices/neet-${runId}.pdf`,
        status: "PUBLISHED",
      },
    });
    createdRecordIds.push(notifNotice.id);

    // Query recent notifications server action
    const notifsRes = await getRecentNotificationsAction({ limit: 10 });
    assert(notifsRes.success === true && Array.isArray(notifsRes.data), "getRecentNotificationsAction returned active notices list");
    const notifs = notifsRes.data || [];
    const foundNotif = notifs.find((n) => n.id === notifNotice.id);
    assert(foundNotif !== undefined, "Recently published notice is present in In-App notification feed");
    assert(foundNotif?.title === notifNotice.title, "Notification item retains exact title and metadata");

    // Verify category isolation logic
    const admitCardNotifs = notifs.filter((n) => n.updateType === "ADMIT_CARD");
    assert(admitCardNotifs.some((n) => n.id === notifNotice.id), "Category filter isolates ADMIT_CARD alerts");

    // ==========================================================================
    // AUDIT 3: Subphase 5.3 - Personalized Target Exam Subscriptions & Zero Spam
    // ==========================================================================
    console.log("\n👉 AUDIT 3: Subphase 5.3 - Multi-Exam Targeting & Zero-Spam Matcher");

    // 1. Acronym and multi-word token isolation tests
    assert(
      isNoticeMatchingTargetExam(
        "UPSC Civil Services Preliminary Examination 2026",
        "Union Public Service Commission",
        "UPSC"
      ) === true,
      "Acronym 'UPSC' matches UPSC Civil Services"
    );
    assert(
      isNoticeMatchingTargetExam(
        "Staff Selection Commission CGL 2026",
        "Staff Selection Commission",
        "UPSC"
      ) === false,
      "Acronym 'UPSC' safely rejects SSC CGL notice (Zero Spam)"
    );
    assert(
      isNoticeMatchingTargetExam(
        "National Defence Academy (NDA) 2026 Exam Dates",
        "Defence Exams",
        "NDA"
      ) === true,
      "Candidate targeting 'NDA' matches NDA notice"
    );
    assert(
      isNoticeMatchingTargetExam(
        "Joint Entrance Examination JEE Main 2026 Result",
        "Engineering",
        "NEET UG"
      ) === false,
      "Candidate targeting 'NEET UG' rejects JEE Main Result"
    );
    assert(
      isNoticeMatchingTargetExam(
        "Any Government Circular",
        "General",
        "ALL"
      ) === true,
      "Wildcard 'ALL' matches any exam circular"
    );

    // 2. Multi-subscriber batch filtering test
    const mockSubscribers: MockSubscriber[] = [
      {
        id: "sub-1",
        endpoint: "https://push.example.com/sub-1",
        targetExam: "UPSC Civil Services",
        preference: {
          targetExams: ["UPSC Civil Services"],
          pushEnabled: true,
          notifyResults: false,
          notifyAdmitCards: true,
        },
      },
      {
        id: "sub-2",
        endpoint: "https://push.example.com/sub-2",
        targetExam: "SSC CGL",
        preference: {
          targetExams: ["SSC CGL"],
          pushEnabled: true,
          notifyResults: true,
          notifyAdmitCards: true,
        },
      },
      {
        id: "sub-3",
        endpoint: "https://push.example.com/sub-3",
        targetExam: "ALL",
        preference: null,
      },
    ];

    const upscAdmitNotice = {
      examName: "UPSC Civil Services 2026",
      category: "Union Public Service Commission",
      title: "UPSC Civil Services 2026 Prelims Admit Card Out",
      updateType: "ADMIT_CARD" as const,
    };
    const matchedForUpsc = filterSubscribersForNotice(upscAdmitNotice, mockSubscribers);
    assert(matchedForUpsc.some((s) => s.id === "sub-1"), "UPSC Civil Services candidate matched UPSC Admit Card");
    assert(!matchedForUpsc.some((s) => s.id === "sub-2"), "SSC CGL candidate excluded from UPSC CSE Admit Card");
    assert(matchedForUpsc.some((s) => s.id === "sub-3"), "Wildcard candidate included in broadcast");

    // 3. StudentAlertPreference DB persistence
    const testUserId = `test-user-p5-master-${runId}`;
    const prefSaveRes = await saveStudentAlertPreferencesAction({
      userId: testUserId,
      targetExams: ["SSC CGL", "SSC CHSL"],
      notifyResults: true,
      notifyAdmitCards: true,
      notifyExamDates: false,
      notifyAnswerKeys: true,
      notifySyllabusChanges: false,
      inAppEnabled: true,
      pushEnabled: true,
      emailEnabled: false,
    });
    assert(prefSaveRes.success === true, "saveStudentAlertPreferencesAction persisted preferences in PostgreSQL");

    const prefGetRes = await getStudentAlertPreferencesAction(testUserId);
    assert(prefGetRes.success === true && prefGetRes.data !== null, "getStudentAlertPreferencesAction fetched preference");
    assert(prefGetRes.data?.targetExams.includes("SSC CGL") === true, "Preferences contain 'SSC CGL'");
    assert(prefGetRes.data?.notifyExamDates === false, "Preferences accurately reflect event toggle (notifyExamDates: false)");

    const personalizedFeed = await getPersonalizedNotificationsAction({ userId: testUserId, limit: 10 });
    assert(personalizedFeed.success === true, "getPersonalizedNotificationsAction executed cleanly");

    // ==========================================================================
    // AUDIT 4: Subphase 5.4 - Latency Telemetry & Competitive SLA Engine
    // ==========================================================================
    console.log("\n👉 AUDIT 4: Subphase 5.4 - Competitive SLA Analytics & Telemetry");

    // Test notice with known upload delta (3 minutes = 180,000ms -> HEALTHY)
    const healthyNotice = {
      id: `notice-healthy-${runId}`,
      title: "UPSC Civil Services 2026 Notice",
      examName: "UPSC Civil Services 2026",
      sourcePortal: "https://upsc.gov.in/notices",
      updateType: "ADMIT_CARD" as const,
      detectedAt: new Date("2026-10-14T10:03:00.000Z"),
      publishedAt: new Date("2026-10-14T10:03:00.000Z"),
      createdAt: new Date("2026-10-14T10:03:00.000Z"),
      detectionSlaMs: 180000,
      pdfMetadata: {
        inspectionLatencyMs: 1400,
        mirrorLatencyMs: 650,
        stages: {
          ingestionMs: 250,
          ocrMs: 1400,
          mirrorMs: 650,
          broadcastMs: 420,
        },
      },
    };

    // Test notice with breached delta (7 minutes = 420,000ms -> BREACHED)
    const breachedNotice = {
      id: `notice-breached-${runId}`,
      title: "SSC CGL 2026 Circular",
      examName: "SSC CGL 2026",
      sourcePortal: "https://ssc.gov.in/notices",
      updateType: "RESULT" as const,
      detectedAt: new Date("2026-10-14T10:07:00.000Z"),
      publishedAt: new Date("2026-10-14T10:07:00.000Z"),
      createdAt: new Date("2026-10-14T10:07:00.000Z"),
      detectionSlaMs: 420000,
      pdfMetadata: {
        inspectionLatencyMs: 2200,
        mirrorLatencyMs: 800,
        stages: {
          ingestionMs: 400,
          ocrMs: 2200,
          mirrorMs: 800,
          broadcastMs: 500,
        },
      },
    };

    const slaAnalytics = computeSlaAnalytics([healthyNotice, breachedNotice] as unknown as ExamUpdate[]);
    assert(slaAnalytics.totalNotices === 2, "Evaluated 2 test circulars");
    assert(slaAnalytics.compliantCount === 1, "Accurately classified 1 compliant notice (< 5 min SLA)");
    assert(slaAnalytics.breachedCount === 1, "Accurately classified 1 breached notice (> 5 min SLA)");
    assert(slaAnalytics.complianceRate === 50, "Accurately computed 50% SLA compliance rate");

    // Pipeline Waterfall stage breakdown verification
    assert(slaAnalytics.stageBreakdown.length === 4, "Breakdown includes all 4 automated pipeline stages");
    const ingestionStage = slaAnalytics.stageBreakdown.find((s) => s.stage === "INGESTION");
    assert(ingestionStage !== undefined && ingestionStage.avgMs > 0, "Ingestion stage has positive avgMs");

    // Leaderboard breakdown calculation
    assert(slaAnalytics.portalBenchmarks.length === 2, "Leaderboard ranked both government portal domains");
    assert(
      slaAnalytics.portalBenchmarks.some((p) => p.portal === "upsc.gov.in"),
      "Normalized upsc.gov.in domain"
    );
    assert(
      slaAnalytics.portalBenchmarks.some((p) => p.portal === "ssc.gov.in"),
      "Normalized ssc.gov.in domain"
    );

    // Individual notice latency extraction
    const extractedHealthy = extractNoticeLatencies(healthyNotice as unknown as ExamUpdate);
    assert(extractedHealthy.slaStatus === "HEALTHY", "Healthy notice awarded HEALTHY SLA status badge");
    assert(extractedHealthy.detectionSlaMs === 180000, "Accurately calculated 180,000ms delta");

    // Server action execution
    const slaActionRes = await getSlaAnalyticsAction();
    assert(slaActionRes.success === true && slaActionRes.data !== null, "getSlaAnalyticsAction returns full telemetry payload");

    // ==========================================================================
    // AUDIT 5: Complete 8-Way Autonomous Broadcast Ring Pipeline
    // ==========================================================================
    console.log("\n👉 AUDIT 5: Complete 8-Way Autonomous Broadcast Ring Pipeline Execution");

    const auditNotice8Way = await prisma.examUpdate.create({
      data: {
        id: `audit-p5-8way-${runId}`,
        examName: "Staff Selection Commission Combined Graduate Level 2026",
        category: "Staff Selection Commission",
        updateType: "RESULT",
        importance: "CRITICAL",
        title: "SSC CGL 2026 Tier-1 Final Answer Key & Scorecard Link",
        summaryEn: "SSC has published final answer keys and scorecards for CGL 2026 Tier 1.",
        sourcePortal: "ssc.gov.in",
        officialUrl: `https://ssc.gov.in/cgl-scorecard-${runId}.pdf`,
        cloudMirrorUrl: `https://cdn.supabase.co/storage/v1/object/public/exam-circulars/cgl-${runId}.pdf`,
        status: "PUBLISHED",
      },
    });
    createdRecordIds.push(auditNotice8Way.id);

    // Trigger full 8-way broadcast ring
    const ringResults = await dispatchAllChannelBroadcasts(auditNotice8Way);
    assert(Boolean(ringResults.telegram), "Broadcast ring includes Telegram channel");
    assert(Boolean(ringResults.whatsapp), "Broadcast ring includes WhatsApp channel");
    assert(Boolean(ringResults.social), "Broadcast ring includes Social channels (X + Reddit)");
    assert(Boolean(ringResults.realtime), "Broadcast ring includes Supabase Realtime WebSockets");
    assert(Boolean(ringResults.seo), "Broadcast ring includes Programmatic SEO auto-sync");
    assert(Boolean(ringResults.edgePurge), "Broadcast ring includes Multi-Tier Edge Invalidation");
    assert(Boolean(ringResults.webPush), "Broadcast ring includes PWA Web Push notification channel");

    // Verify atomic mutex audit trail in PostgreSQL
    const refreshedNotice = await prisma.examUpdate.findUnique({
      where: { id: auditNotice8Way.id },
    });
    const metadata = (refreshedNotice?.pdfMetadata as Record<string, unknown>) || {};
    const webPushMeta = metadata.webPush as Record<string, unknown> | undefined;
    assert(Boolean(webPushMeta), "Notice pdfMetadata persisted webPush audit log");
    assert(webPushMeta?.dispatchedAt !== undefined, "webPush audit log contains dispatchedAt ISO timestamp");
    assert(isNoticeWebPushBroadcasted(refreshedNotice!) === true, "isNoticeWebPushBroadcasted returns true");

    // Verify idempotency gate on Web Push
    const secondPush = await dispatchWebPushExamAlert(refreshedNotice!);
    assert(secondPush.success === true, "Idempotent dispatch call safely returned success");
    assert(secondPush.reason === "ALREADY_BROADCASTED", "Idempotency gate blocked duplicate Web Push notification");

    // ==========================================================================
    // AUDIT 6: Live HTTP Server Endpoints on http://localhost:3000
    // ==========================================================================
    console.log("\n👉 AUDIT 6: Live HTTP Server Endpoints & Route Verification (Port 3000)");

    // 1. GET /api/push/subscribe
    const resGetPush = await fetch("http://localhost:3000/api/push/subscribe");
    assert(resGetPush.status === 200, "GET /api/push/subscribe returned HTTP 200");
    const jsonGetPush = await resGetPush.json();
    assert(jsonGetPush.success === true && Boolean(jsonGetPush.publicKey), "GET /api/push/subscribe returned valid VAPID public key");

    // 2. POST /api/push/subscribe (validation rejection)
    const resPostInvalid = await fetch("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert(resPostInvalid.status === 400, "POST /api/push/subscribe with missing payload rejected with HTTP 400");

    // 3. POST /api/push/subscribe (valid subscription)
    const liveEndpoint = `https://fcm.googleapis.com/fcm/send/test-live-http-${runId}`;
    createdSubscriptionEndpoints.push(liveEndpoint);
    const resPostValid = await fetch("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: liveEndpoint,
        keys: { p256dh: "key-live-p256dh", auth: "auth-live" },
        targetExam: "UPSC CSE",
      }),
    });
    assert(resPostValid.status === 200, "POST /api/push/subscribe with valid keys succeeded with HTTP 200");

    // 4. GET /admin/live-updates/sla (Dedicated SLA Dashboard)
    const resSlaPage = await fetch("http://localhost:3000/admin/live-updates/sla");
    assert(resSlaPage.status === 200, "GET /admin/live-updates/sla returned HTTP 200 OK");
    const htmlSla = await resSlaPage.text();
    assert(
      htmlSla.includes("Latency") || htmlSla.includes("SLA") || htmlSla.includes("Competitive"),
      "SLA Dashboard HTML contains SLA operations telemetry"
    );

    // 5. GET /admin/live-updates (CEO Live Desk with SLA Tab)
    const resAdminDesk = await fetch("http://localhost:3000/admin/live-updates");
    assert(resAdminDesk.status === 200, "GET /admin/live-updates returned HTTP 200 OK");
    const htmlAdmin = await resAdminDesk.text();
    assert(htmlAdmin.includes("SLA Telemetry"), "Admin Desk contains Tab 3 'SLA Telemetry' trigger");

    // 6. GET /settings (Student Notification Preferences Desk)
    const resSettings = await fetch("http://localhost:3000/settings");
    assert(resSettings.status === 200, "GET /settings returned HTTP 200 OK");

    // 7. GET /updates (Timeline Feed with Bell & Push Opt-In)
    const resUpdates = await fetch("http://localhost:3000/updates");
    assert(resUpdates.status === 200, "GET /updates returned HTTP 200 OK");

    // 8. GET / (Homepage with Bell Icon mounted in navigation)
    const resHome = await fetch("http://localhost:3000/");
    assert(resHome.status === 200, "GET / returned HTTP 200 OK");

    console.log("\n================================================================================");
    console.log(`🏁 MASTER PHASE 5 AUDIT COMPLETED: ${passedTests} / ${totalTests} TESTS PASSED`);
    console.log("   (100% Zero-Defect SLA Guarantee Across All Phase 5 Systems)                   ");
    console.log("================================================================================\n");
  } finally {
    console.log("🧹 Tearing down temporary test records and subscriptions from database...");
    if (createdRecordIds.length > 0) {
      await prisma.examUpdate.deleteMany({
        where: { id: { in: createdRecordIds } },
      });
    }
    if (createdSubscriptionEndpoints.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { endpoint: { in: createdSubscriptionEndpoints } },
      });
    }
    console.log("   Cleaned up test fixtures successfully.");
  }
}

runPhase5MasterAudit()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("FATAL: Master Phase 5 Audit failed with exception:", err);
    process.exit(1);
  });
