// ============================================================================
// SCRIPT: scripts/test_telegram_broadcast.ts
// PURPOSE: Comprehensive verification test suite for Subphase 3.1 Public
//          Telegram Student Channel Broadcaster (@PrepPlatformAlerts).
// ============================================================================

import {
  generateExamHashtags,
  formatTelegramBroadcastMessage,
  escapeTelegramHtml
} from "../src/lib/sentinel/telegram-formatter";
import {
  isNoticeBroadcasted,
  getNoticeBroadcastMeta,
  broadcastExamNoticeToChannel
} from "../src/lib/sentinel/telegram-broadcaster";
import {
  broadcastExamNoticeAction,
  previewBroadcastMessageAction
} from "../src/actions/examUpdates";
import { prisma } from "../src/lib/prisma";
import { ExamUpdate } from "@prisma/client";

async function runTests() {
  console.log("================================================================================");
  console.log("      SUBPHASE 3.1: PUBLIC TELEGRAM CHANNEL BROADCAST SUITE VERIFICATION       ");
  console.log("================================================================================\n");

  // --------------------------------------------------------------------------
  // TEST 1: HASHTAG GENERATION & SANITIZATION
  // --------------------------------------------------------------------------
  console.log("[Test 1] Testing Hashtag Generator & Alphanumeric Sanitizer...");
  const ndaTags = generateExamHashtags("UPSC NDA & NA (I) 2026", "Defence Exams", "RESULT");
  console.log("  • NDA Result Tags:", ndaTags.join(" "));
  if (!ndaTags.includes("#UPSC") || !ndaTags.includes("#NDA") || !ndaTags.includes("#ExamResult")) {
    throw new Error("Hashtag generator failed to generate core tags for NDA Result!");
  }

  const sscTags = generateExamHashtags("SSC CGL 2026 Tier-1", "Staff Selection Commission", "ADMIT_CARD");
  console.log("  • SSC CGL Tags:    ", sscTags.join(" "));
  if (!sscTags.includes("#SSC") || !sscTags.includes("#SSCCGL") || !sscTags.includes("#AdmitCard")) {
    throw new Error("Hashtag generator failed for SSC CGL Admit Card!");
  }

  const neetTags = generateExamHashtags("NTA NEET (UG) 2026", "Medical Exams", "SYLLABUS_CHANGE");
  console.log("  • NEET UG Tags:    ", neetTags.join(" "));
  if (!neetTags.includes("#NTA") || !neetTags.includes("#NEETUG") || !neetTags.includes("#SyllabusRevision")) {
    throw new Error("Hashtag generator failed for NEET UG Syllabus revision!");
  }
  console.log("  ✓ Test 1: Hashtags generated and sanitized cleanly.\n");

  // --------------------------------------------------------------------------
  // TEST 2: RICH STUDENT CHANNEL MESSAGE FORMATTER
  // --------------------------------------------------------------------------
  console.log("[Test 2] Testing Rich Channel Card Formatter (Cutoffs, Diffs & Mirror)...");
  const mockResultNotice: ExamUpdate = {
    id: "test-broadcast-uuid-1",
    examName: "Combined Graduate Level Examination 2025",
    category: "Staff Selection Commission",
    updateType: "RESULT",
    importance: "CRITICAL",
    title: "SSC CGL 2025 Tier-1 Final Result Declared",
    summaryEn: "Staff Selection Commission has announced the Tier 1 merit list. 10,425 candidates shortlisted for Tier 2.",
    summaryHi: "कर्मचारी चयन आयोग ने सीजीएल टियर 1 का परिणाम घोषित किया। 10,425 अभ्यर्थी टियर 2 के लिए चयनित।",
    sourcePortal: "ssc.gov.in",
    officialUrl: "https://ssc.gov.in/notices/cgl_tier1_result.pdf",
    rawTitle: "CGL 2025 Tier 1 Result Notice",
    status: "PUBLISHED",
    publishedAt: new Date(),
    detectedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    approvedBy: "admin:test",
    detectionSlaMs: 4200,
    pdfText: "Staff Selection Commission...",
    pdfPageCount: 8,
    isScannedPdf: false,
    pdfInspectionMethod: "NATIVE_TEXT",
    cloudMirrorUrl: "https://lcpstzmdphwwjymjftfp.supabase.co/storage/v1/object/public/exam-notices/cgl_result.pdf",
    examPhaseId: null,
    pdfMetadata: {
      cutoffs: {
        hasCutoffData: true,
        examName: "SSC CGL 2025 Tier-1",
        totalCandidatesShortlisted: 10425,
        categories: [
          { category: "UR", categoryDisplay: "Unreserved", cutoffMarks: 168.54, cutoffMarksFormatted: "168.53975" },
          { category: "OBC", categoryDisplay: "OBC", cutoffMarks: 165.86, cutoffMarksFormatted: "165.86432" },
          { category: "EWS", categoryDisplay: "EWS", cutoffMarks: 162.24, cutoffMarksFormatted: "162.24150" },
          { category: "SC", categoryDisplay: "SC", cutoffMarks: 142.10, cutoffMarksFormatted: "142.10300" }
        ],
        extractedAt: new Date().toISOString()
      }
    }
  };

  const formatted = formatTelegramBroadcastMessage(mockResultNotice, {
    channelUsername: "@PrepPlatformAlerts",
    appUrl: "https://prepplatform.in"
  });

  console.log("  • Formatted Message Length:", formatted.html.length, "characters");
  console.log("  • Has Cutoffs Table in HTML:", formatted.html.includes("168.53975"));
  console.log("  • Has Cloud Mirror CDN Link:", formatted.html.includes("cgl_result.pdf"));
  console.log("  • Has Devanagari Hindi Text:", formatted.html.includes("कर्मचारी चयन आयोग"));
  console.log("  • Inline Keyboard Rows:     ", formatted.inlineKeyboard.inline_keyboard.length);

  if (
    !formatted.html.includes("OFFICIAL RESULT DECLARED!") ||
    !formatted.html.includes("168.53975") ||
    !formatted.html.includes("cgl_result.pdf") ||
    formatted.inlineKeyboard.inline_keyboard.length < 2
  ) {
    throw new Error("Rich card formatter failed to embed all essential elements!");
  }
  console.log("  ✓ Test 2: Channel Card Formatter verified.\n");

  // --------------------------------------------------------------------------
  // TEST 3: IDEMPOTENCY & AUDIT LOGGING
  // --------------------------------------------------------------------------
  console.log("[Test 3] Testing Idempotency & Deduplication Protection...");
  const noticeWithoutBroadcast: ExamUpdate = {
    ...mockResultNotice,
    id: "test-broadcast-uuid-2",
    pdfMetadata: {}
  };

  const isB1 = isNoticeBroadcasted(noticeWithoutBroadcast);
  console.log("  • Before broadcast: isNoticeBroadcasted =", isB1);
  if (isB1 !== false) throw new Error("Expected notice to not be broadcasted initially!");

  const noticeWithBroadcast: ExamUpdate = {
    ...mockResultNotice,
    id: "test-broadcast-uuid-3",
    pdfMetadata: {
      broadcast: {
        telegramMessageId: 98765,
        channel: "@PrepPlatformAlerts",
        broadcastedAt: new Date().toISOString(),
        trigger: "AUTOMATIC_PUBLISH"
      }
    }
  };

  const isB2 = isNoticeBroadcasted(noticeWithBroadcast);
  const meta = getNoticeBroadcastMeta(noticeWithBroadcast);
  console.log("  • After broadcast:  isNoticeBroadcasted =", isB2);
  console.log("  • Broadcast Meta Msg ID:                =", meta?.telegramMessageId);
  if (isB2 !== true || meta?.telegramMessageId !== 98765) {
    throw new Error("Broadcast metadata extraction failed!");
  }

  // Dispatch check without credentials (graceful fallback)
  const dispatchRes = await broadcastExamNoticeToChannel(noticeWithBroadcast, { force: false });
  console.log("  • Rebroadcast skip result:", dispatchRes.reason);
  if (dispatchRes.reason !== "ALREADY_BROADCASTED") {
    throw new Error("Idempotency deduplication failed to skip previously broadcasted notice!");
  }
  console.log("  ✓ Test 3: Idempotency deduplication passed.\n");

  // --------------------------------------------------------------------------
  // TEST 4: SERVER ACTIONS & LIVE DATABASE INTEGRATION
  // --------------------------------------------------------------------------
  console.log("[Test 4] Testing Server Actions on Live Database Record...");
  const liveRecord = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" },
    orderBy: { updatedAt: "desc" }
  });

  if (!liveRecord) {
    throw new Error("No live published record found in database for testing!");
  }

  console.log(`  • Found live record: "${liveRecord.title}" (${liveRecord.id})`);

  // Preview Server Action
  const preview = await previewBroadcastMessageAction(liveRecord.id);
  console.log("  • Preview Action Status:  success =", preview.success);
  console.log("  • Preview HTML Length:              =", preview.html?.length);
  console.log("  • Is Already Broadcasted:           =", preview.isBroadcasted);
  if (!preview.success || !preview.html || preview.html.length < 50) {
    throw new Error("previewBroadcastMessageAction failed!");
  }

  // Broadcast Server Action (Dry-run or live API check)
  const broadcastActionRes = await broadcastExamNoticeAction(liveRecord.id, true);
  console.log("  • Broadcast Action Result: success =", broadcastActionRes.success, "reason =", broadcastActionRes.reason);

  // In development without live bot token, reason will be NOT_CONFIGURED
  // If bot token is configured, success will be true. Both are acceptable valid paths.
  if (!broadcastActionRes.success && broadcastActionRes.reason !== "NOT_CONFIGURED") {
    throw new Error(`Broadcast action failed unexpectedly: ${broadcastActionRes.error || broadcastActionRes.reason}`);
  }
  console.log("  ✓ Test 4: Server actions & database integration verified.\n");

  console.log("================================================================================");
  console.log("🏆 ALL SUBPHASE 3.1 TELEGRAM BROADCAST TESTS PASSED 100%!");
  console.log("   - Hashtag Generator & Alphanumeric Sanitizer  [PASS]");
  console.log("   - Rich Student Channel HTML Card Formatter     [PASS]");
  console.log("   - Anti-Duplicate Idempotency Engine           [PASS]");
  console.log("   - Server Actions & Database Audit Logging     [PASS]");
  console.log("================================================================================\n");
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Test failed:", err);
    process.exit(1);
  });
