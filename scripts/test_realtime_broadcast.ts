// ============================================================================
// SCRIPT: scripts/test_realtime_broadcast.ts
// PURPOSE: Automated test suite for Subphase 4.1: Supabase Realtime WebSocket
//          Channels & Instant Student Alert Notification Engine.
// ============================================================================

import {
  REALTIME_EXAM_ALERTS_CHANNEL,
  REALTIME_EXAM_EVENT,
  RealtimeExamAlertPayload
} from "../src/lib/sentinel/realtime-types";
import {
  formatRealtimeAlertPayload,
  isNoticeRealtimeBroadcasted,
  getNoticeRealtimeMeta,
  dispatchRealtimeExamAlert
} from "../src/lib/sentinel/realtime-broadcaster";
import {
  broadcastRealtimeAction,
  getRealtimeAlertStatusAction
} from "../src/actions/examUpdates";
import { dispatchAllChannelBroadcasts } from "../src/lib/sentinel/publisher";
import { prisma } from "../src/lib/prisma";
import { ExamUpdate } from "@prisma/client";

async function runTests() {
  console.log("================================================================================");
  console.log("     SUBPHASE 4.1: SUPABASE REALTIME WEBSOCKET CHANNELS SUITE VERIFICATION     ");
  console.log("================================================================================\n");

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      if (details) console.error(`     ↳ Details: ${details}`);
      throw new Error(`Test failed: ${testName}`);
    }
  }

  // --------------------------------------------------------------------------
  // TEST 1: REALTIME ALERT PAYLOAD FORMATTER
  // --------------------------------------------------------------------------
  console.log("TEST 1: Realtime Alert Payload Formatter & Micro-App Deep Link Mapping");

  const mockResultNotice: ExamUpdate = {
    id: "test-rt-uuid-1",
    examName: "UPSC Combined Defence Services 2026",
    title: "UPSC CDS (I) 2026 Written Result Declared with Roll Numbers",
    category: "Defence Exams",
    updateType: "RESULT",
    importance: "CRITICAL",
    summaryEn: "The Union Public Service Commission has officially declared the written examination results for CDS 2026.",
    summaryHi: "संघ लोक सेवा आयोग ने सीडीएस 2026 लिखित परीक्षा परिणाम घोषित कर दिया है।",
    sourcePortal: "upsc.gov.in",
    officialUrl: "https://upsc.gov.in/cds-res-2026.pdf",
    rawTitle: "Declaration of Result of Combined Defence Services Examination",
    status: "PUBLISHED",
    publishedAt: new Date("2026-10-14T05:00:00Z"),
    detectedAt: new Date("2026-10-14T04:59:00Z"),
    createdAt: new Date("2026-10-14T04:59:00Z"),
    updatedAt: new Date("2026-10-14T05:00:00Z"),
    approvedBy: "admin:realtime-test",
    detectionSlaMs: 1200,
    pdfText: "1  0812345  ANIL KUMAR SHARMA  UR",
    pdfPageCount: 12,
    isScannedPdf: false,
    pdfInspectionMethod: "NATIVE_TEXT",
    cloudMirrorUrl: "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cds_mirror.pdf",
    pdfMetadata: {
      cdnMirror: {
        publicUrl: "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cds_mirror.pdf"
      },
      cutoffs: {
        examName: "CDS 2026",
        rows: [{ category: "UR", cutoffMarks: "142" }]
      },
      syllabusDiff: {
        addedTopics: ["Modern Cyber Warfare Tactics"],
        droppedTopics: []
      },
      rollNumbers: {
        hasRollNumbers: true,
        totalRollNumbers: 1200
      }
    },
    examPhaseId: null
  };

  const payload: RealtimeExamAlertPayload = formatRealtimeAlertPayload(mockResultNotice);

  assert(payload.id === "test-rt-uuid-1", "Extracted unique notice ID");
  assert(payload.examName === "UPSC Combined Defence Services 2026", "Extracted exam name");
  assert(payload.updateType === "RESULT", "Extracted updateType RESULT");
  assert(payload.importance === "CRITICAL", "Extracted importance CRITICAL");
  assert(payload.checkRollNumberUrl === "https://prepplatform.in/updates/test-rt-uuid-1/check", "Generated instant roll check deep link");
  assert(payload.cdnMirrorUrl === "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cds_mirror.pdf", "Extracted high-speed CDN mirror URL");
  assert(payload.timelineUrl === "https://prepplatform.in/updates#notice-test-rt-uuid-1", "Generated timeline deep link");
  assert(payload.hasCutoffs === true, "Identified structured cutoff marks presence");
  assert(payload.hasSyllabusDiff === true, "Identified syllabus diff presence");
  assert(payload.hasRollNumbers === true, "Identified indexed roll numbers presence");

  // Non-Result Notice check (e.g. Admit Card should not generate checkRollNumberUrl)
  const mockAdmitNotice: ExamUpdate = {
    ...mockResultNotice,
    id: "test-rt-uuid-2",
    updateType: "ADMIT_CARD",
    title: "SSC CGL 2026 Tier-1 Admit Card Released",
    pdfMetadata: {}
  };
  const admitPayload = formatRealtimeAlertPayload(mockAdmitNotice);
  assert(admitPayload.checkRollNumberUrl === undefined, "Admit card notice does not generate roll check URL");
  assert(admitPayload.hasCutoffs === false, "Handles empty metadata gracefully");

  // --------------------------------------------------------------------------
  // TEST 2: IDEMPOTENCY & METADATA DETECTION
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: Realtime Idempotency Detection & Metadata State");

  const unbroadcastedNotice: ExamUpdate = {
    ...mockResultNotice,
    id: "test-rt-uuid-3",
    pdfMetadata: {}
  };
  assert(isNoticeRealtimeBroadcasted(unbroadcastedNotice) === false, "Identified unbroadcasted notice as false");
  assert(getNoticeRealtimeMeta(unbroadcastedNotice) === null, "Returns null metadata for unbroadcasted notice");

  const broadcastedNotice: ExamUpdate = {
    ...mockResultNotice,
    id: "test-rt-uuid-4",
    pdfMetadata: {
      realtimeBroadcast: {
        broadcastedAt: "2026-10-14T05:00:10Z",
        channel: REALTIME_EXAM_ALERTS_CHANNEL,
        event: REALTIME_EXAM_EVENT,
        isSimulated: false
      }
    }
  };
  assert(isNoticeRealtimeBroadcasted(broadcastedNotice) === true, "Identified broadcasted notice as true");
  const meta = getNoticeRealtimeMeta(broadcastedNotice);
  assert(meta?.channel === REALTIME_EXAM_ALERTS_CHANNEL, "Extracted channel from metadata");
  assert(meta?.event === REALTIME_EXAM_EVENT, "Extracted event from metadata");

  // Dispatch check with force=false: Must skip and return ALREADY_BROADCASTED
  const skippedDispatch = await dispatchRealtimeExamAlert(broadcastedNotice, { force: false });
  assert(skippedDispatch.reason === "ALREADY_BROADCASTED", "Idempotency gate skipped previously broadcasted notice");

  // --------------------------------------------------------------------------
  // TEST 3: LIVE WEBSOCKET BROADCAST DISPATCH & ATOMIC AUDIT LOGGING
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: Live WebSocket Channel Dispatch & Atomic Database Persistence");

  // Stage a test record in PostgreSQL
  const stagedNotice = await prisma.examUpdate.create({
    data: {
      examName: "Staff Selection Commission Combined Graduate Level 2026",
      title: "SSC CGL 2026 Tier-1 Hall Ticket Released Live",
      category: "Staff Selection Commission",
      updateType: "ADMIT_CARD",
      importance: "HIGH",
      summaryEn: "Download SSC CGL 2026 Tier-1 Hall Tickets immediately from the official regional staff selection commission portals.",
      officialUrl: `https://ssc.gov.in/cgl-admit-${Date.now()}.pdf`,
      rawTitle: "Admit Card for Combined Graduate Level Tier 1",
      status: "PUBLISHED",
      publishedAt: new Date(),
      detectedAt: new Date(),
      sourcePortal: "ssc.gov.in",
      pdfMetadata: {
        cdnMirror: {
          publicUrl: "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cgl_ticket.pdf"
        }
      }
    }
  });

  try {
    const liveDispatchResult = await dispatchRealtimeExamAlert(stagedNotice, { force: true });
    assert(liveDispatchResult.success === true, "dispatchRealtimeExamAlert executed successfully");
    assert(
      liveDispatchResult.status === "SENT" || liveDispatchResult.status === "SIMULATED",
      `Dispatched with status ${liveDispatchResult.status}`
    );
    assert(liveDispatchResult.channel === REALTIME_EXAM_ALERTS_CHANNEL, `Targeted channel ${REALTIME_EXAM_ALERTS_CHANNEL}`);
    assert(liveDispatchResult.event === REALTIME_EXAM_EVENT, `Emitted event ${REALTIME_EXAM_EVENT}`);

    // Verify record in PostgreSQL has realtimeBroadcast audit trail
    const reloaded = await prisma.examUpdate.findUnique({
      where: { id: stagedNotice.id }
    });

    const isBroadcastInDb = isNoticeRealtimeBroadcasted(reloaded!);
    assert(isBroadcastInDb === true, "Realtime broadcast audit trail saved in database pdfMetadata");

    const dbMeta = getNoticeRealtimeMeta(reloaded!);
    assert(dbMeta?.channel === REALTIME_EXAM_ALERTS_CHANNEL, "Saved correct channel name in DB");

    // ------------------------------------------------------------------------
    // TEST 4: SERVER ACTIONS INTEGRATION
    // ------------------------------------------------------------------------
    console.log("\nTEST 4: Server Action Health Check (broadcastRealtimeAction)");

    const actionRes = await broadcastRealtimeAction(stagedNotice.id, true);
    assert(actionRes.success === true, "broadcastRealtimeAction returned success: true");
    assert(actionRes.channel === REALTIME_EXAM_ALERTS_CHANNEL, "Server action returned matching channel");

    const statusActionRes = await getRealtimeAlertStatusAction(stagedNotice.id);
    assert(statusActionRes.success === true, "getRealtimeAlertStatusAction succeeded");
    assert(statusActionRes.isBroadcasted === true, "getRealtimeAlertStatusAction confirmed broadcast status");

    // ------------------------------------------------------------------------
    // TEST 5: UNIFIED MULTI-CHANNEL BROADCAST RING (ALL 5 CHANNELS)
    // ------------------------------------------------------------------------
    console.log("\nTEST 5: Unified Autonomous Multi-Channel Broadcast Ring Pipeline");

    const ringResult = await dispatchAllChannelBroadcasts(stagedNotice, { force: true });

    assert(ringResult.telegram !== undefined, "Dispatched to Telegram");
    assert(ringResult.whatsapp !== undefined, "Dispatched to WhatsApp");
    assert(ringResult.social.twitter !== undefined, "Dispatched to X (Twitter)");
    assert(ringResult.social.reddit !== undefined, "Dispatched to Reddit");
    assert(ringResult.realtime !== undefined, "Dispatched to Supabase Realtime WebSockets");
    assert(ringResult.realtime.success === true, "Realtime channel succeeded in broadcast ring");

  } finally {
    // Clean up staged test record
    await prisma.examUpdate.delete({
      where: { id: stagedNotice.id }
    }).catch(() => {});
  }

  console.log("\n================================================================================");
  console.log(`🏁 TEST RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log("================================================================================");
  console.log("🎉 ALL SUBPHASE 4.1 SUPABASE REALTIME WEBSOCKET TESTS PASSED PERFECTLY!\n");
}

runTests()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("Subphase 4.1 test suite failed:", err);
    process.exit(1);
  });
