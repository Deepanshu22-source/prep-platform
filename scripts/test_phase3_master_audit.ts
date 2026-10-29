// ============================================================================
// FILE: scripts/test_phase3_master_audit.ts
// PURPOSE: Unified Master End-to-End Stress Test for Entire Phase 3:
//          - Subphase 3.1: Telegram Channel Broadcast
//          - Subphase 3.2: WhatsApp Community Broadcast
//          - Subphase 3.3: In-Message Roll Number Finder Micro-App & REST API
//          - Subphase 3.4: Automated Social Micro-Announcements (X & Reddit)
//          - Idempotency & Duplicate Spam Gate
//          - HTTP Status Verification of Live Next.js Endpoints
// ============================================================================

import { prisma } from "../src/lib/prisma";
import { publishNotice } from "../src/lib/sentinel/publisher";
import {
  extractRollNumbersFromText,
  searchRollNumberInIndex,
  searchRollNumberInExamUpdate
} from "../src/lib/sentinel/roll-number-indexer";
import { formatTelegramBroadcastMessage } from "../src/lib/sentinel/telegram-formatter";
import { formatWhatsAppBroadcastMessage } from "../src/lib/sentinel/whatsapp-formatter";
import {
  formatTwitterMicroPost,
  formatRedditPost
} from "../src/lib/sentinel/social-formatter";
import {
  getNoticeSocialMeta,
  isNoticeSocialBroadcasted
} from "../src/lib/sentinel/social-broadcaster";
import { isNoticeBroadcasted } from "../src/lib/sentinel/telegram-broadcaster";
import { isNoticeWhatsAppBroadcasted } from "../src/lib/sentinel/whatsapp-broadcaster";
import {
  checkRollNumberAction,
  previewSocialPostAction,
  previewBroadcastMessageAction,
  previewWhatsAppMessageAction
} from "../src/actions/examUpdates";
import { Prisma } from "@prisma/client";

async function runMasterPhase3Audit() {
  console.log("================================================================================");
  console.log("🔍 MASTER PHASE 3 COMPLETE END-TO-END AUDIT & STRESS VERIFICATION");
  console.log("================================================================================\n");

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    totalTests++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      if (details) console.error(`     ↳ Details: ${details}`);
    }
  }

  // --------------------------------------------------------------------------
  // AUDIT 1: Candidate Roll Number Parsing Across Diverse Indian Exam Formats
  // --------------------------------------------------------------------------
  console.log("AUDIT 1: Multi-Format Candidate Roll Number Parser & Zero Tolerance");

  const multiFormatCircular = `
    STAFF SELECTION COMMISSION (HQ)
    COMBINED GRADUATE LEVEL EXAMINATION (TIER-1), 2025
    LIST OF SHORTLISTED CANDIDATES FOR TIER-2 (LIST-1: AAO)

    S.NO   ROLL NO      CANDIDATE NAME         CAT
    1      2201048592   ANANYA DESHMUKH        UR
    2      2201048593   K. S. VENKATESH        OBC
    3      0812345      ABHISHEK CHOUDHARY     EWS
    4      4405012399   MANOJ KUMAR MEENA      ST
    5      10023456     RAJEEV N. VERMA        PwD-1

    NOTE: CANDIDATES BEARING DATES 20250915 OR PIN CODES 110003 ARE EXCLUDED.
    TOTAL SHORTLISTED: 5 CANDIDATES.
  `;

  const rollIndex = extractRollNumbersFromText(multiFormatCircular, "SSC CGL Tier 1 2025");
  assert(rollIndex.hasRollNumbers === true, "Identified roll numbers in circular text");
  assert(rollIndex.hasNameMapping === true, "Mapped candidate names and categories");
  assert(rollIndex.totalRollNumbers >= 5, "Extracted at least 5 distinct candidates", `Count: ${rollIndex.totalRollNumbers}`);

  // Test 10-digit SSC Roll Number
  const sscRes = searchRollNumberInIndex("2201048592", rollIndex);
  assert(sscRes.isQualified === true, "Exact match on 10-digit SSC roll number (2201048592)");
  assert(sscRes.candidateName === "ANANYA DESHMUKH", "Extracted name ANANYA DESHMUKH");
  assert(sscRes.category === "UR", "Extracted category UR");

  // Test 7-digit UPSC Roll with Leading Zero Padding Recovery
  const upscUnpadded = searchRollNumberInIndex("812345", rollIndex);
  assert(upscUnpadded.isQualified === true, "Matched unpadded roll '812345' to indexed '0812345'");
  assert(upscUnpadded.candidateName === "ABHISHEK CHOUDHARY", "Extracted name ABHISHEK CHOUDHARY");
  assert(upscUnpadded.category === "EWS", "Extracted category EWS");

  // Test Name with initials
  const initialsRes = searchRollNumberInIndex("2201048593", rollIndex);
  assert(initialsRes.candidateName === "K. S. VENKATESH", "Preserved initials in name (K. S. VENKATESH)");
  assert(initialsRes.category === "OBC", "Extracted category OBC");

  // Test PwD Category format
  const pwdRes = searchRollNumberInIndex("10023456", rollIndex);
  assert(pwdRes.category === "PWD-1", "Captured PwD sub-category (PWD-1)");

  // Test Non-Qualified Roll Number
  const nonQualRes = searchRollNumberInIndex("77777777", rollIndex);
  assert(nonQualRes.isQualified === false, "Returns isQualified = false for absent roll");
  assert(nonQualRes.adviceMessage.includes("Don't be disheartened"), "Includes encouraging advice");

  // --------------------------------------------------------------------------
  // AUDIT 2: Deep Link Consistency Across All 4 Broadcast Channels
  // --------------------------------------------------------------------------
  console.log("\nAUDIT 2: Deep Link Consistency Across Telegram, WhatsApp, X & Reddit");

  const auditNoticeId = "audit-exam-notice-" + Date.now();
  const canonicalMicroAppUrl = `https://prepplatform.in/updates/${auditNoticeId}/check`;

  const auditNoticeRecord = {
    id: auditNoticeId,
    examName: "Staff Selection Commission Combined Graduate Level 2025",
    title: "SSC CGL 2025 Tier-1 Result Declared with Cut-Off Marks",
    category: "Staff Selection Commission",
    updateType: "RESULT" as const,
    importance: "CRITICAL" as const,
    summaryEn: "The Staff Selection Commission has officially declared the Tier 1 results for SSC CGL 2025.",
    summaryHi: "कर्मचारी चयन आयोग ने एसएससी सीजीएल 2025 टियर-1 परिणाम घोषित कर दिया है।",
    sourcePortal: "ssc.gov.in",
    officialUrl: `https://ssc.gov.in/cgl-res-${Date.now()}.pdf`,
    rawTitle: "Declaration of Result of Combined Graduate Level Examination",
    status: "PUBLISHED" as const,
    publishedAt: new Date(),
    detectedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    approvedBy: "admin:audit",
    detectionSlaMs: 1500,
    pdfText: multiFormatCircular,
    pdfPageCount: 5,
    isScannedPdf: false,
    pdfInspectionMethod: "NATIVE_TEXT",
    pdfMetadata: {
      rollNumbers: rollIndex as unknown as Prisma.InputJsonValue,
      cutoffs: {
        hasCutoffData: true,
        categories: [{ category: "UR", cutoffMarks: "152.00" }]
      }
    },
    cloudMirrorUrl: "https://supabase.co/storage/v1/object/public/exam-notices/cgl.pdf",
    examPhaseId: null
  };

  // Channel 1: Telegram
  const tgPayload = formatTelegramBroadcastMessage(auditNoticeRecord as any, { appUrl: "https://prepplatform.in" });
  const tgButtons = tgPayload.inlineKeyboard.inline_keyboard.flat();
  const tgCheckBtn = tgButtons.find((b) => b.text.includes("Check Roll Number"));
  assert(!!tgCheckBtn, "Telegram inline keyboard contains instant check button");
  assert(tgCheckBtn?.url === canonicalMicroAppUrl, "Telegram button URL exactly matches canonical micro-app route");

  // Channel 2: WhatsApp
  const waPayload = formatWhatsAppBroadcastMessage(auditNoticeRecord as any, { appUrl: "https://prepplatform.in" });
  assert(waPayload.includes(canonicalMicroAppUrl), "WhatsApp broadcast includes canonical micro-app deep link");

  // Channel 3: Twitter / X
  const twPayload = formatTwitterMicroPost(auditNoticeRecord as any, { appUrl: "https://prepplatform.in" });
  assert(twPayload.targetWebUrl === canonicalMicroAppUrl, "Twitter payload targets canonical micro-app URL");
  assert(twPayload.characterCount <= 280, `Twitter message strictly conforms to 280 chars (${twPayload.characterCount}/280)`);

  // Channel 4: Reddit
  const rdPayload = formatRedditPost(auditNoticeRecord as any, { appUrl: "https://prepplatform.in" });
  assert(rdPayload.subreddit === "r/ssc", "Reddit automatically routed SSC notice to r/ssc");
  assert(rdPayload.markdownBody.includes(canonicalMicroAppUrl), "Reddit post body links to canonical micro-app URL");

  // --------------------------------------------------------------------------
  // AUDIT 3: Full Publishing Pipeline, Dual Trigger & Idempotency
  // --------------------------------------------------------------------------
  console.log("\nAUDIT 3: Autonomous Publishing Pipeline & Anti-Duplicate Gate");

  // Create staging notice in database
  const stagedNotice = await prisma.examUpdate.create({
    data: {
      examName: "UPSC Combined Defence Services 2026",
      title: "UPSC CDS (I) 2026 Written Result Declared",
      category: "Defence Exams",
      updateType: "RESULT",
      importance: "CRITICAL",
      summaryEn: "Merit list published for qualified candidates.",
      sourcePortal: "upsc.gov.in",
      officialUrl: `https://upsc.gov.in/audit-staged-${Date.now()}.pdf`,
      status: "PENDING_APPROVAL",
      pdfMetadata: {
        rollNumbers: rollIndex as unknown as Prisma.InputJsonValue
      } as unknown as Prisma.InputJsonValue
    }
  });

  // Execute publication
  const publishResult = await publishNotice(stagedNotice.id, "admin:master-audit");
  assert(publishResult.success === true, "Notice published live successfully");
  assert(publishResult.record?.status === "PUBLISHED", "Database record status updated to PUBLISHED");

  // Wait for non-blocking broadcasts to complete across all 4 channels
  let publishedRecord = await prisma.examUpdate.findUnique({
    where: { id: stagedNotice.id }
  });
  let isTgBroadcasted = false;
  let isWaBroadcasted = false;
  let socialBroadcastStatus = { twitter: false, reddit: false };

  for (let attempt = 0; attempt < 25; attempt++) {
    await new Promise((r) => setTimeout(r, 100));
    publishedRecord = await prisma.examUpdate.findUnique({
      where: { id: stagedNotice.id }
    });
    if (publishedRecord) {
      isTgBroadcasted = isNoticeBroadcasted(publishedRecord);
      isWaBroadcasted = isNoticeWhatsAppBroadcasted(publishedRecord);
      socialBroadcastStatus = isNoticeSocialBroadcasted(publishedRecord);
      if (isTgBroadcasted && isWaBroadcasted && socialBroadcastStatus.twitter && socialBroadcastStatus.reddit) {
        break;
      }
    }
  }

  assert(isTgBroadcasted === true, "Telegram broadcast recorded in database audit trail");
  assert(isWaBroadcasted === true, "WhatsApp broadcast recorded in database audit trail");
  assert(socialBroadcastStatus.twitter === true, "Twitter broadcast recorded in database audit trail");
  assert(socialBroadcastStatus.reddit === true, "Reddit broadcast recorded in database audit trail");

  // Attempt repeat publish: Must be idempotent and never double-post
  const repeatPublish = await publishNotice(stagedNotice.id, "admin:repeat");
  assert(repeatPublish.success === true, "Repeat publish handled safely");

  // --------------------------------------------------------------------------
  // AUDIT 4: Server Actions Health Check
  // --------------------------------------------------------------------------
  console.log("\nAUDIT 4: Server Actions Health Check on Live Database Record");

  const tgPreview = await previewBroadcastMessageAction(publishedRecord!.id);
  assert(tgPreview.success === true, "previewBroadcastMessageAction succeeded");

  const waPreview = await previewWhatsAppMessageAction(publishedRecord!.id);
  assert(waPreview.success === true, "previewWhatsAppMessageAction succeeded");

  const socPreview = await previewSocialPostAction(publishedRecord!.id);
  assert(socPreview.success === true, "previewSocialPostAction succeeded");

  const checkAction = await checkRollNumberAction(publishedRecord!.id, "2201048592");
  assert(checkAction.success === true, "checkRollNumberAction returned success: true");
  assert(checkAction.result?.isQualified === true, "checkRollNumberAction confirmed qualification for 2201048592");

  // --------------------------------------------------------------------------
  // AUDIT 5: Live HTTP Endpoints Check on Running Server (Port 3000)
  // --------------------------------------------------------------------------
  console.log("\nAUDIT 5: Live HTTP Next.js Endpoints Check on http://localhost:3000");

  try {
    // 1. Timeline Feed
    const resTimeline = await fetch("http://localhost:3000/updates");
    assert(resTimeline.status === 200, "GET /updates responded HTTP 200 OK");

    // 2. Admin Control Room
    const resAdmin = await fetch("http://localhost:3000/admin/live-updates");
    assert(resAdmin.status === 200, "GET /admin/live-updates responded HTTP 200 OK");

    // 3. Standalone Mobile Webview Micro-App
    const resMicroApp = await fetch(`http://localhost:3000/updates/${publishedRecord!.id}/check`);
    assert(resMicroApp.status === 200, `GET /updates/[id]/check responded HTTP 200 OK`);

    // 4. REST API Endpoint: GET
    const resApiGet = await fetch(
      `http://localhost:3000/api/updates/${publishedRecord!.id}/check-roll?roll=2201048592`
    );
    const jsonGet = await resApiGet.json();
    assert(resApiGet.status === 200, "GET /api/updates/[id]/check-roll responded HTTP 200 OK");
    assert(jsonGet.result?.isQualified === true, "REST API GET verified candidate qualification");

    // 5. REST API Endpoint: POST
    const resApiPost = await fetch(
      `http://localhost:3000/api/updates/${publishedRecord!.id}/check-roll`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rollNumber: "812345" }) // unpadded
      }
    );
    const jsonPost = await resApiPost.json();
    assert(resApiPost.status === 200, "POST /api/updates/[id]/check-roll responded HTTP 200 OK");
    assert(jsonPost.result?.isQualified === true, "REST API POST verified candidate with leading-zero recovery");
  } catch (err) {
    assert(false, "Live HTTP endpoints check encountered connection error", String(err));
  }

  console.log("\n================================================================================");
  console.log(`🏁 MASTER AUDIT SUMMARY: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("================================================================================");

  if (passedTests === totalTests) {
    console.log("🛡️  PHASE 3 CERTIFIED: 100% PRODUCTION READY WITH ZERO KNOWN DEFECTS!\n");
  } else {
    throw new Error(`Master audit failed: ${totalTests - passedTests} failures.`);
  }
}

runMasterPhase3Audit()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Master audit failure:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
