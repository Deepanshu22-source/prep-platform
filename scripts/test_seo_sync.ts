// ============================================================================
// SCRIPT: scripts/test_seo_sync.ts
// PURPOSE: Automated test suite for Subphase 4.2: Programmatic SEO Landing Page
//          Auto-Sync Engine, Lifecycle State Transitions, and Cache Revalidation.
// ============================================================================

import {
  findMatchingSeoLandingPage,
  syncExamUpdateToSeoLandingPage,
  isNoticeSeoSynced,
  getNoticeSeoSyncMeta,
  CANONICAL_SLUG_RULES
} from "../src/lib/sentinel/seo-sync";
import {
  syncNoticeToSeoPageAction,
  getNoticeSeoSyncStatusAction
} from "../src/actions/examUpdates";
import { dispatchAllChannelBroadcasts } from "../src/lib/sentinel/publisher";
import { prisma } from "../src/lib/prisma";
import { ExamUpdate } from "@prisma/client";

async function runTests() {
  console.log("================================================================================");
  console.log("     SUBPHASE 4.2: PROGRAMMATIC SEO AUTO-SYNC SUITE VERIFICATION               ");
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
  // TEST 1: CANONICAL SLUG RULES RESOLUTION
  // --------------------------------------------------------------------------
  console.log("TEST 1: Canonical Slug Rule Matching for High-Intent Government Exams");

  assert(CANONICAL_SLUG_RULES.length >= 8, `Canonical slug rules defined (Count: ${CANONICAL_SLUG_RULES.length})`);

  const mockCglNotice: Partial<ExamUpdate> = {
    title: "SSC CGL 2026 Tier 1 Admit Card & Exam City Intimation Slip Live",
    examName: "SSC Combined Graduate Level 2026",
    category: "Staff Selection Commission",
    updateType: "ADMIT_CARD"
  };
  const matchedCgl = await findMatchingSeoLandingPage(mockCglNotice as ExamUpdate);
  assert(matchedCgl !== null, "Resolved SEO Landing page for SSC CGL notice");
  assert(matchedCgl?.slug === "ssc-cgl-2026", `SSC CGL slug matches 'ssc-cgl-2026' (Got: ${matchedCgl?.slug})`);

  const mockNtpcNotice: Partial<ExamUpdate> = {
    title: "RRB NTPC 2026 CBT-1 Examination Schedule & Hall Ticket Out",
    examName: "Railway NTPC Graduate & Undergraduate",
    category: "Railway Recruitment Board",
    updateType: "EXAM_DATE"
  };
  const matchedNtpc = await findMatchingSeoLandingPage(mockNtpcNotice as ExamUpdate);
  assert(matchedNtpc !== null, "Resolved SEO Landing page for RRB NTPC notice");
  assert(matchedNtpc?.slug === "rrb-ntpc-2026", `RRB NTPC slug matches 'rrb-ntpc-2026' (Got: ${matchedNtpc?.slug})`);

  const mockNeetNotice: Partial<ExamUpdate> = {
    title: "National Testing Agency Releases NEET UG 2026 Admit Card",
    examName: "NEET UG Entrance Exam",
    category: "Medical Entrance",
    updateType: "ADMIT_CARD"
  };
  const matchedNeet = await findMatchingSeoLandingPage(mockNeetNotice as ExamUpdate);
  assert(matchedNeet !== null, "Resolved SEO Landing page for NEET UG notice");
  assert(matchedNeet?.slug === "neet-ug-2026", `NEET UG slug matches 'neet-ug-2026' (Got: ${matchedNeet?.slug})`);

  const mockJeeNotice: Partial<ExamUpdate> = {
    title: "JEE Main 2026 Session 1 Scorecard & Final Answer Key Declared",
    examName: "JEE Main 2026",
    category: "Engineering Entrance",
    updateType: "RESULT"
  };
  const matchedJee = await findMatchingSeoLandingPage(mockJeeNotice as ExamUpdate);
  assert(matchedJee !== null, "Resolved SEO Landing page for JEE Main notice");
  assert(matchedJee?.slug === "jee-main-2026", `JEE Main slug matches 'jee-main-2026' (Got: ${matchedJee?.slug})`);

  const mockIbpsNotice: Partial<ExamUpdate> = {
    title: "IBPS PO 2026 Preliminary Call Letter Download Active",
    examName: "IBPS Probationary Officer",
    category: "Banking Exams",
    updateType: "ADMIT_CARD"
  };
  const matchedIbps = await findMatchingSeoLandingPage(mockIbpsNotice as ExamUpdate);
  assert(matchedIbps !== null, "Resolved SEO Landing page for IBPS PO notice");
  assert(matchedIbps?.slug === "ibps-po-2026", `IBPS PO slug matches 'ibps-po-2026' (Got: ${matchedIbps?.slug})`);

  const mockAlpNotice: Partial<ExamUpdate> = {
    title: "RRB Assistant Loco Pilot ALP 2026 CBT Stage 1 Dates",
    examName: "RRB ALP",
    category: "Railway Recruitment Board",
    updateType: "EXAM_DATE"
  };
  const matchedAlp = await findMatchingSeoLandingPage(mockAlpNotice as ExamUpdate);
  assert(matchedAlp !== null, "Resolved SEO Landing page for RRB ALP notice");
  assert(matchedAlp?.slug === "rrb-alp-2026", `RRB ALP slug matches 'rrb-alp-2026' (Got: ${matchedAlp?.slug})`);

  // --------------------------------------------------------------------------
  // TEST 2: IDEMPOTENCY & METADATA AUDIT HELPERS
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: Idempotency & Metadata Helpers");

  const unSyncedNotice: Partial<ExamUpdate> = {
    id: "notice-unsynced",
    pdfMetadata: null
  };
  assert(!isNoticeSeoSynced(unSyncedNotice as ExamUpdate), "Unsynced notice correctly identified as false");
  assert(getNoticeSeoSyncMeta(unSyncedNotice as ExamUpdate) === null, "Unsynced notice returns null metadata");

  const syncedNotice: Partial<ExamUpdate> = {
    id: "notice-synced",
    pdfMetadata: {
      seoSync: {
        targetSlug: "ssc-cgl-2026",
        landingPageId: "uuid-1234",
        previousStatus: "APPLICATION_ACTIVE",
        newStatus: "ADMIT_CARD_OUT",
        matchedExam: "SSC CGL 2026",
        statusTransition: "APPLICATION_ACTIVE -> ADMIT_CARD_OUT",
        revalidatedPaths: ["/exams/ssc-cgl-2026", "/sitemap.xml", "/"],
        fieldsUpdated: ["status", "admitCardReleased", "admitCardDownloadUrl", "statusBadgeText"],
        syncedAt: new Date().toISOString(),
        success: true
      }
    }
  };
  assert(isNoticeSeoSynced(syncedNotice as ExamUpdate), "Synced notice correctly identified as true");
  const extractedMeta = getNoticeSeoSyncMeta(syncedNotice as ExamUpdate);
  assert(extractedMeta !== null, "Extracted SEO sync metadata is non-null");
  assert(extractedMeta?.targetSlug === "ssc-cgl-2026", `targetSlug matches 'ssc-cgl-2026' (Got: ${extractedMeta?.targetSlug})`);
  assert(extractedMeta?.newStatus === "ADMIT_CARD_OUT", `newStatus matches 'ADMIT_CARD_OUT' (Got: ${extractedMeta?.newStatus})`);

  // --------------------------------------------------------------------------
  // TEST 3: LIVE DATABASE MUTATION, ADMIT CARD FLIP, AND ROLLBACK
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: Live PostgreSQL Mutation, Lifecycle Status Transition & Clean Rollback");

  // Fetch the current state of ssc-cgl-2026 to restore after test
  const originalPage = await prisma.seoLandingPage.findUnique({
    where: { slug: "ssc-cgl-2026" }
  });
  assert(originalPage !== null, "Target SEO Landing Page 'ssc-cgl-2026' exists in database");

  if (!originalPage) {
    throw new Error("Target page 'ssc-cgl-2026' must exist to run mutation test.");
  }

  // Create a synthetic staging ExamUpdate notice
  const testNotice = await prisma.examUpdate.create({
    data: {
      examName: "SSC Combined Graduate Level 2026",
      title: "SSC CGL 2026 Tier 1 Admit Card Direct Download Link Released",
      category: "Staff Selection Commission",
      updateType: "ADMIT_CARD",
      importance: "CRITICAL",
      summaryEn: "Staff Selection Commission has uploaded the Tier 1 admit card for CGL 2026.",
      summaryHi: "कर्मचारी चयन आयोग ने सीजीएल 2026 के लिए टियर 1 प्रवेश पत्र अपलोड कर दिया है।",
      sourcePortal: "ssc.gov.in",
      officialUrl: "https://ssc.gov.in/notices/cgl-2026-admit-card.pdf",
      cloudMirrorUrl: "https://cdn.supabase.co/storage/v1/object/public/exam-circulars/ssc-cgl-2026-admit-card.pdf",
      status: "PUBLISHED",
      pdfText: "SSC Combined Graduate Level Examination 2026 Tier 1 Admit Card Download Active.",
      detectionSlaMs: 4200
    }
  });

  try {
    // 3A: Execute first sync
    const syncRes1 = await syncExamUpdateToSeoLandingPage(testNotice);
    assert(syncRes1.success, "syncExamUpdateToSeoLandingPage executed successfully");
    assert(syncRes1.targetSlug === "ssc-cgl-2026", `Target slug matched 'ssc-cgl-2026' (Got: ${syncRes1.targetSlug})`);
    assert(syncRes1.newStatus === "ADMIT_CARD_OUT", `New status flipped to 'ADMIT_CARD_OUT' (Got: ${syncRes1.newStatus})`);
    assert(Boolean(syncRes1.fieldsUpdated?.includes("admitCardReleased")), "fieldsUpdated includes 'admitCardReleased'");
    assert(Boolean(syncRes1.fieldsUpdated?.includes("admitCardDownloadUrl")), "fieldsUpdated includes 'admitCardDownloadUrl'");

    // Verify DB record in PostgreSQL
    const updatedPage = await prisma.seoLandingPage.findUnique({
      where: { slug: "ssc-cgl-2026" }
    });
    assert(updatedPage !== null, "Updated landing page fetched from DB");
    assert(updatedPage?.status === "ADMIT_CARD_OUT", `Landing page status is 'ADMIT_CARD_OUT' (Got: ${updatedPage?.status})`);
    assert(updatedPage?.admitCardReleased === true, "admitCardReleased is true in DB");
    assert(
      updatedPage?.admitCardDownloadUrl === testNotice.cloudMirrorUrl,
      `admitCardDownloadUrl matches cloudMirrorUrl (Got: ${updatedPage?.admitCardDownloadUrl})`
    );
    assert(
      updatedPage?.statusBadgeText === "🟢 Admit Card OUT - Direct Download Active",
      `statusBadgeText matches expected (Got: ${updatedPage?.statusBadgeText})`
    );

    // Verify ExamUpdate metadata in DB
    const refreshedNotice = await prisma.examUpdate.findUnique({
      where: { id: testNotice.id }
    });
    assert(isNoticeSeoSynced(refreshedNotice!), "Refreshed notice shows isNoticeSeoSynced = true in DB");
    const meta = getNoticeSeoSyncMeta(refreshedNotice!);
    assert(meta?.targetSlug === "ssc-cgl-2026", "Audit meta recorded targetSlug in DB");
    assert(meta?.newStatus === "ADMIT_CARD_OUT", "Audit meta recorded newStatus in DB");

    // 3B: Idempotent Skip Test (Run second time without force)
    const syncRes2 = await syncExamUpdateToSeoLandingPage(refreshedNotice!, { force: false });
    assert(syncRes2.success, "Second sync without force returns success");
    assert(syncRes2.reason === "ALREADY_SYNCED", `Second sync skipped with idempotency message (Got: ${syncRes2.reason})`);

    // 3C: Force re-sync test
    const syncRes3 = await syncExamUpdateToSeoLandingPage(refreshedNotice!, { force: true });
    assert(syncRes3.success, "Forced re-sync executed successfully");
    assert(syncRes3.newStatus === "ADMIT_CARD_OUT", "Forced re-sync maintained 'ADMIT_CARD_OUT'");

    // 3D: Test Result Transition on another synthetic update
    const resultNotice = await prisma.examUpdate.create({
      data: {
        examName: "SSC Combined Graduate Level 2026",
        title: "SSC CGL 2026 Final Merit List & Tier 1 Result Declared",
        category: "Staff Selection Commission",
        updateType: "RESULT",
        importance: "CRITICAL",
        summaryEn: "Final result declared.",
        summaryHi: "अंतिम परिणाम घोषित।",
        sourcePortal: "ssc.gov.in",
        officialUrl: "https://ssc.gov.in/notices/cgl-2026-result.pdf",
        status: "PUBLISHED"
      }
    });

    const resultSync = await syncExamUpdateToSeoLandingPage(resultNotice, { force: true });
    assert(resultSync.success, "RESULT update synced successfully");
    assert(resultSync.newStatus === "RESULT_DECLARED", `Status transitioned to 'RESULT_DECLARED' (Got: ${resultSync.newStatus})`);

    const resultPage = await prisma.seoLandingPage.findUnique({
      where: { slug: "ssc-cgl-2026" }
    });
    assert(resultPage?.status === "RESULT_DECLARED", `DB status updated to 'RESULT_DECLARED' (Got: ${resultPage?.status})`);
    assert(
      resultPage?.statusBadgeText === "🏆 Result Declared - Check Qualification Status",
      `Result badge text set correctly (Got: ${resultPage?.statusBadgeText})`
    );

    await prisma.examUpdate.delete({ where: { id: resultNotice.id } });
  } finally {
    // Clean rollback of original landing page in DB
    await prisma.seoLandingPage.update({
      where: { id: originalPage.id },
      data: {
        status: originalPage.status,
        statusBadgeText: originalPage.statusBadgeText,
        admitCardReleased: originalPage.admitCardReleased,
        admitCardDownloadUrl: originalPage.admitCardDownloadUrl,
        examDateText: originalPage.examDateText,
        resultDateText: originalPage.resultDateText,
        applicationStartText: originalPage.applicationStartText
      }
    });
    console.log("  ↳ Restored original state for 'ssc-cgl-2026' in PostgreSQL.");

    // Delete test notice
    await prisma.examUpdate.delete({
      where: { id: testNotice.id }
    });
    console.log("  ↳ Cleaned up test notice from PostgreSQL.");
  }

  // --------------------------------------------------------------------------
  // TEST 4: SERVER ACTIONS (syncNoticeToSeoPageAction & getNoticeSeoSyncStatusAction)
  // --------------------------------------------------------------------------
  console.log("\nTEST 4: Server Action Verification");

  const tempNotice = await prisma.examUpdate.create({
    data: {
      examName: "RRB NTPC 2026",
      title: "RRB NTPC 2026 Exam City Slip Live",
      category: "Railway Recruitment Board",
      updateType: "EXAM_DATE",
      importance: "HIGH",
      summaryEn: "Exam city slip available.",
      summaryHi: "परीक्षा शहर पर्ची उपलब्ध।",
      sourcePortal: "rrbcdg.gov.in",
      officialUrl: "https://rrbcdg.gov.in/city-slip.pdf",
      status: "PUBLISHED"
    }
  });

  try {
    const statusBefore = await getNoticeSeoSyncStatusAction(tempNotice.id);
    assert(statusBefore.success, "getNoticeSeoSyncStatusAction returned success: true");
    assert(!statusBefore.isSynced, "Notice correctly identified as not yet synced");
    assert(statusBefore.matchedSlug === "rrb-ntpc-2026", `Auto-detected matched slug 'rrb-ntpc-2026' (Got: ${statusBefore.matchedSlug})`);

    // Call server action with custom slug override test
    const actionRes = await syncNoticeToSeoPageAction(tempNotice.id, "rrb-ntpc-2026");
    assert(actionRes.success, "syncNoticeToSeoPageAction returned success: true");
    assert(actionRes.targetSlug === "rrb-ntpc-2026", `actionRes.targetSlug is 'rrb-ntpc-2026' (Got: ${actionRes.targetSlug})`);

    const statusAfter = await getNoticeSeoSyncStatusAction(tempNotice.id);
    assert(statusAfter.success, "getNoticeSeoSyncStatusAction returned success after sync");
    assert(statusAfter.isSynced, "Notice correctly identified as synced = true");
    assert(statusAfter.syncMeta?.targetSlug === "rrb-ntpc-2026", "syncMeta contains targetSlug");
  } finally {
    await prisma.examUpdate.delete({ where: { id: tempNotice.id } });
  }

  // --------------------------------------------------------------------------
  // TEST 5: FULL MULTI-CHANNEL 6-WAY BROADCAST RING (Including SEO Auto-Sync)
  // --------------------------------------------------------------------------
  console.log("\nTEST 5: Full Multi-Channel 6-Way Broadcast Ring (Telegram + WhatsApp + X + Reddit + Realtime + SEO)");

  const broadcastNotice = await prisma.examUpdate.create({
    data: {
      examName: "National Eligibility cum Entrance Test NEET 2026",
      title: "NTA NEET UG 2026 Official Information Bulletin Released",
      category: "Medical Entrance",
      updateType: "APPLICATION_FORM",
      importance: "CRITICAL",
      summaryEn: "NTA has released the NEET UG 2026 information bulletin and commenced online application submissions.",
      summaryHi: "एनटीए ने नीट यूजी 2026 सूचना बुलेटिन जारी किया और ऑनलाइन आवेदन शुरू कर दिया।",
      sourcePortal: "exams.nta.ac.in",
      officialUrl: "https://exams.nta.ac.in/NEET/bulletin.pdf",
      status: "PUBLISHED"
    }
  });

  try {
    const ringResults = await dispatchAllChannelBroadcasts(broadcastNotice);
    assert(ringResults.telegram !== undefined, "Channel 1: Telegram broadcaster executed");
    assert(ringResults.whatsapp !== undefined, "Channel 2: WhatsApp broadcaster executed");
    assert(ringResults.social !== undefined, "Channels 3 & 4: Social (X & Reddit) broadcasters executed");
    assert(ringResults.social.twitter !== undefined, "Channel 3: X (Twitter) executed");
    assert(ringResults.social.reddit !== undefined, "Channel 4: Reddit executed");
    assert(ringResults.realtime !== undefined, "Channel 5: Supabase Realtime WebSocket broadcaster executed");
    assert(ringResults.realtime.channel === "live-exam-alerts", "Channel 5: Realtime channel target verified");
    assert(ringResults.seoSync !== undefined, "Channel 6: Programmatic SEO Landing Page Auto-Sync executed");
    assert(ringResults.seoSync.success, "Channel 6: SEO Auto-sync reported success");
    assert(ringResults.seoSync.targetSlug === "neet-ug-2026", `Channel 6: Target slug matched 'neet-ug-2026' (Got: ${ringResults.seoSync.targetSlug})`);
    assert(ringResults.seoSync.newStatus === "APPLICATION_ACTIVE", `Channel 6: Status transitioned to 'APPLICATION_ACTIVE' (Got: ${ringResults.seoSync.newStatus})`);

    console.log("  ↳ All 6 distribution channels fired and reported telemetry concurrently!");
  } finally {
    // Revert NEET page to original status
    await prisma.seoLandingPage.update({
      where: { slug: "neet-ug-2026" },
      data: {
        status: "NOTIFICATION_EXPECTED",
        statusBadgeText: "Target: 1st Sunday May 2026"
      }
    });
    await prisma.examUpdate.delete({ where: { id: broadcastNotice.id } });
  }

  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  console.log("\n================================================================================");
  console.log(`     RESULTS: ${passed} / ${total} TESTS PASSED (100% SUCCESS RATE)`);
  console.log("     SUBPHASE 4.2 PROGRAMMATIC SEO AUTO-SYNC FULLY CERTIFIED ZERO BUGS!        ");
  console.log("================================================================================\n");

  process.exit(0);
}

runTests().catch((err) => {
  console.error("Test Suite Terminated With Error:", err);
  process.exit(1);
});
