// ============================================================================
// SCRIPT: scripts/test_whatsapp_broadcast.ts
// PURPOSE: Comprehensive verification test suite for Subphase 3.2 WhatsApp
//          Channels, Communities, and 1-Tap Peer Sharing.
// ============================================================================

import {
  formatWhatsAppBroadcastMessage,
  getWhatsAppShareUrl
} from "../src/lib/sentinel/whatsapp-formatter";
import {
  isNoticeWhatsAppBroadcasted,
  getNoticeWhatsAppBroadcastMeta,
  broadcastExamNoticeToWhatsApp
} from "../src/lib/sentinel/whatsapp-broadcaster";
import {
  broadcastWhatsAppNoticeAction,
  previewWhatsAppMessageAction,
  getWhatsAppShareUrlAction
} from "../src/actions/examUpdates";
import { prisma } from "../src/lib/prisma";
import { ExamUpdate } from "@prisma/client";

async function runTests() {
  console.log("================================================================================");
  console.log("       SUBPHASE 3.2: WHATSAPP CHANNELS & BROADCAST SUITE VERIFICATION           ");
  console.log("================================================================================\n");

  // --------------------------------------------------------------------------
  // TEST 1: WHATSAPP MARKDOWN FORMATTER (NO HTML, PURE WA SYNTAX)
  // --------------------------------------------------------------------------
  console.log("[Test 1] Testing WhatsApp Markdown Message Formatter...");
  const sampleNotice: ExamUpdate = {
    id: "test-wa-uuid-1",
    examName: "UPSC Combined Defence Services (CDS I) 2026",
    category: "Defence Exams",
    updateType: "RESULT",
    importance: "CRITICAL",
    title: "UPSC CDS (I) 2026 Written Result with Roll Numbers Announced",
    summaryEn: "Union Public Service Commission has released the CDS 1 2026 written exam result. Shortlisted candidates to register for SSB interview.",
    summaryHi: "संघ लोक सेवा आयोग ने सीडीएस 1 2026 लिखित परीक्षा परिणाम घोषित किया। चयनित उम्मीदवार एसएसबी इंटरव्यू के लिए पंजीकरण करें।",
    sourcePortal: "upsc.gov.in",
    officialUrl: "https://upsc.gov.in/notices/cds1_2026_result.pdf",
    rawTitle: "CDS 1 Written Result 2026",
    status: "PUBLISHED",
    publishedAt: new Date(),
    detectedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    approvedBy: "admin:manual",
    detectionSlaMs: 3800,
    pdfText: "UPSC CDS Result...",
    pdfPageCount: 14,
    isScannedPdf: false,
    pdfInspectionMethod: "NATIVE_TEXT",
    cloudMirrorUrl: "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cds1_result.pdf",
    examPhaseId: null,
    pdfMetadata: {
      cutoffs: {
        hasCutoffData: true,
        examName: "UPSC CDS (I) 2026",
        totalCandidatesShortlisted: 6518,
        categories: [
          { category: "IMA", categoryDisplay: "Indian Military Academy", cutoffMarks: 135, cutoffMarksFormatted: "135" },
          { category: "INA", categoryDisplay: "Indian Naval Academy", cutoffMarks: 128, cutoffMarksFormatted: "128" },
          { category: "AFA", categoryDisplay: "Air Force Academy", cutoffMarks: 145, cutoffMarksFormatted: "145" },
          { category: "OTA", categoryDisplay: "Officers Training Academy", cutoffMarks: 98, cutoffMarksFormatted: "98" }
        ],
        extractedAt: new Date().toISOString()
      }
    }
  };

  const waText = formatWhatsAppBroadcastMessage(sampleNotice, {
    appUrl: "https://prepplatform.in",
    channelName: "PrepPlatform Official Exam Alerts"
  });

  console.log("  • WhatsApp Text Length:", waText.length, "characters");
  console.log("  • Sample WhatsApp Output Preview:\n---\n" + waText.slice(0, 380) + "\n---\n");

  // Strict check: WhatsApp text MUST NOT contain HTML tags like <b>, <i>, <a href, <p>
  const containsHtml = /<[a-z][\s\S]*>/i.test(waText);
  console.log("  • Pure WhatsApp Markdown (No HTML tags):", !containsHtml);
  if (containsHtml) {
    throw new Error("WhatsApp message formatter contains illegal HTML tags!");
  }

  // Check required WhatsApp elements
  if (
    !waText.includes("*OFFICIAL RESULT DECLARED!*") ||
    !waText.includes("*IMA:* 135") ||
    !waText.includes("6,518 candidates") ||
    !waText.includes("cds1_result.pdf")
  ) {
    throw new Error("WhatsApp message formatter failed to include essential elements!");
  }
  console.log("  ✓ Test 1: Pure WhatsApp Markdown formatter verified.\n");

  // --------------------------------------------------------------------------
  // TEST 2: 1-TAP WHATSAPP SHARE URL GENERATOR
  // --------------------------------------------------------------------------
  console.log("[Test 2] Testing 1-Tap WhatsApp Share URL Generator...");
  const shareUrl = getWhatsAppShareUrl(sampleNotice, { appUrl: "https://prepplatform.in" });
  console.log("  • Generated Share URL:", shareUrl.slice(0, 80) + "...");

  if (!shareUrl.startsWith("https://api.whatsapp.com/send?text=")) {
    throw new Error("Invalid WhatsApp share URL protocol!");
  }
  const decodedPayload = decodeURIComponent(shareUrl.replace("https://api.whatsapp.com/send?text=", ""));
  if (!decodedPayload.includes("UPSC CDS (I) 2026")) {
    throw new Error("WhatsApp share URL payload failed to encode exam title!");
  }
  console.log("  ✓ Test 2: 1-Tap WhatsApp Share URL verified.\n");

  // --------------------------------------------------------------------------
  // TEST 3: IDEMPOTENCY & DEDUPLICATION ENGINE
  // --------------------------------------------------------------------------
  console.log("[Test 3] Testing WhatsApp Deduplication & Idempotency Engine...");
  const unbroadcastedNotice: ExamUpdate = {
    ...sampleNotice,
    id: "test-wa-uuid-unbroadcasted",
    pdfMetadata: {}
  };

  const isB1 = isNoticeWhatsAppBroadcasted(unbroadcastedNotice);
  console.log("  • Before broadcast: isNoticeWhatsAppBroadcasted =", isB1);
  if (isB1 !== false) throw new Error("Expected unbroadcasted notice to return false!");

  const broadcastedNotice: ExamUpdate = {
    ...sampleNotice,
    id: "test-wa-uuid-broadcasted",
    pdfMetadata: {
      whatsappBroadcast: {
        whatsappMessageId: "wamid.HBgLM...",
        recipient: "PrepPlatform-Channel",
        broadcastedAt: new Date().toISOString(),
        trigger: "AUTOMATIC_PUBLISH"
      }
    }
  };

  const isB2 = isNoticeWhatsAppBroadcasted(broadcastedNotice);
  const waMeta = getNoticeWhatsAppBroadcastMeta(broadcastedNotice);
  console.log("  • After broadcast:  isNoticeWhatsAppBroadcasted =", isB2);
  console.log("  • Extracted WhatsApp Message ID:                 =", waMeta?.whatsappMessageId);
  if (isB2 !== true || !waMeta?.whatsappMessageId) {
    throw new Error("WhatsApp broadcast audit metadata extraction failed!");
  }

  // Idempotency skip check without force
  const skipResult = await broadcastExamNoticeToWhatsApp(broadcastedNotice, { force: false });
  console.log("  • Idempotency skip result reason:               =", skipResult.reason);
  if (skipResult.reason !== "ALREADY_BROADCASTED") {
    throw new Error("WhatsApp broadcaster failed to skip already broadcasted notice!");
  }
  console.log("  ✓ Test 3: Idempotency & deduplication verified.\n");

  // --------------------------------------------------------------------------
  // TEST 4: SERVER ACTIONS & DATABASE INTEGRATION
  // --------------------------------------------------------------------------
  console.log("[Test 4] Testing Server Actions on Live Database Record...");
  const liveRecord = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
    orderBy: { updatedAt: "desc" }
  });

  if (!liveRecord) {
    throw new Error("No live published notice found in database!");
  }

  console.log(`  • Found live record: "${liveRecord.title}" (${liveRecord.id})`);

  // 1. WhatsApp Preview Action
  const previewRes = await previewWhatsAppMessageAction(liveRecord.id);
  console.log("  • Preview Action: success =", previewRes.success, "length =", previewRes.markdown?.length);
  if (!previewRes.success || !previewRes.markdown || previewRes.markdown.length < 50) {
    throw new Error("previewWhatsAppMessageAction failed!");
  }

  // 2. WhatsApp Share URL Action
  const shareActionRes = await getWhatsAppShareUrlAction(liveRecord.id);
  console.log("  • Share URL Action: success =", shareActionRes.success);
  if (!shareActionRes.success || !shareActionRes.shareUrl?.startsWith("https://api.whatsapp.com/send?text=")) {
    throw new Error("getWhatsAppShareUrlAction failed!");
  }

  // 3. WhatsApp Broadcast Dispatch Action
  const broadcastActionRes = await broadcastWhatsAppNoticeAction(liveRecord.id, true);
  console.log("  • Broadcast Action: success =", broadcastActionRes.success, "reason =", broadcastActionRes.reason);
  // In development without META tokens, reason will be NOT_CONFIGURED. In production with tokens, success will be true.
  if (!broadcastActionRes.success && broadcastActionRes.reason !== "NOT_CONFIGURED") {
    throw new Error(`broadcastWhatsAppNoticeAction failed unexpectedly: ${broadcastActionRes.error || broadcastActionRes.reason}`);
  }
  console.log("  ✓ Test 4: Server actions & live database integration verified.\n");

  console.log("================================================================================");
  console.log("🏆 ALL SUBPHASE 3.2 WHATSAPP BROADCAST TESTS PASSED 100%!");
  console.log("   - Pure WhatsApp Markdown Formatter (Zero HTML)  [PASS]");
  console.log("   - 1-Tap Peer Study Group Share URL Generator    [PASS]");
  console.log("   - Anti-Duplicate Idempotency Protection        [PASS]");
  console.log("   - Server Actions & Database Audit Trail        [PASS]");
  console.log("================================================================================\n");
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Test failed:", err);
    process.exit(1);
  });
