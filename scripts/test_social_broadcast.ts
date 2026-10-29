// ============================================================================
// FILE: scripts/test_social_broadcast.ts
// PURPOSE: Automated test verification for Subphase 3.4
//          - Twitter 280-character cap enforcement & URL length calculation
//          - Reddit Markdown tables & exam-to-subreddit mapping
//          - 1-Tap web intent URL generation for both platforms
//          - Database persistence, idempotency, and server actions
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  calculateTwitterLength,
  formatTwitterMicroPost,
  formatRedditPost,
  mapExamToSubreddit
} from "../src/lib/sentinel/social-formatter";
import {
  broadcastExamNoticeToTwitter,
  broadcastExamNoticeToReddit,
  broadcastSocialChannels,
  getNoticeSocialMeta,
  isNoticeSocialBroadcasted
} from "../src/lib/sentinel/social-broadcaster";
import {
  previewSocialPostAction,
  broadcastTwitterAction,
  broadcastRedditAction
} from "../src/actions/examUpdates";
import { ExamUpdate, UpdateType } from "@prisma/client";

async function runSocialBroadcastTests() {
  console.log("================================================================================");
  console.log("🧪 SUBPHASE 3.4 TEST SUITE: X (TWITTER) & REDDIT MICRO-ANNOUNCEMENT ENGINE");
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

  // Sample Mock Notice
  const mockNotice: ExamUpdate = {
    id: "test-soc-notice-123",
    examName: "UPSC Combined Defence Services Examination (II), 2024",
    title: "Final Merit List & Marks Declared for CDS II 2024 IMA/OTA Course",
    category: "Defence Exams",
    updateType: "RESULT" as UpdateType,
    importance: "CRITICAL",
    summaryEn: "The Union Public Service Commission has officially declared the final merit list for CDS II 2024 comprising 363 qualified candidates for admission to Indian Military Academy, Indian Naval Academy, and Officers Training Academy.",
    summaryHi: "संघ लोक सेवा आयोग ने सीडीएस II 2024 के लिए अंतिम मेरिट सूची जारी कर दी है।",
    sourcePortal: "upsc.gov.in",
    officialUrl: "https://upsc.gov.in/sites/default/files/CDS_II_2024_Final_Result.pdf",
    rawTitle: "Final Result: Combined Defence Services Exam (II), 2024",
    status: "PUBLISHED",
    publishedAt: new Date(),
    detectedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    approvedBy: "admin:test",
    detectionSlaMs: 4200,
    pdfText: "UPSC CDS II 2024 Final Result...",
    pdfPageCount: 14,
    isScannedPdf: false,
    pdfInspectionMethod: "NATIVE_TEXT",
    pdfMetadata: {
      cutoffs: {
        hasCutoffData: true,
        categories: [
          { category: "UR", cutoffMarks: "145.50" },
          { category: "OBC", cutoffMarks: "138.00" },
          { category: "EWS", cutoffMarks: "132.50" },
          { category: "SC", cutoffMarks: "115.00" }
        ],
        totalCandidatesShortlisted: 363
      },
      syllabusDiff: {
        hasSyllabusChanges: true,
        addedTopics: [{ topic: "Military Strategy & Geopolitics" }],
        removedTopics: [{ topic: "Obsolete Naval Signals" }],
        patternChanges: [{ parameter: "Interview Marks", revisedPattern: "Shifted to 300 marks" }]
      }
    },
    cloudMirrorUrl: "https://mock.supabase.co/storage/v1/object/public/exam-circulars/cds-2024.pdf",
    examPhaseId: null
  };

  // --------------------------------------------------------------------------
  // TEST 1: Twitter Length Calculation & 280-Character Strict Cap
  // --------------------------------------------------------------------------
  console.log("TEST 1: Twitter Character Calculation & Strict 280-Character Budget");

  const sampleUrlText = "Check this notice: https://prepplatform.in/updates/very-long-url-path-that-exceeds-many-characters";
  const effectiveLen = calculateTwitterLength(sampleUrlText);
  // "Check this notice: " is 19 chars + 23 for t.co URL = 42 chars
  assert(effectiveLen === 42, "Twitter URL calculation correctly wraps URLs to 23 characters", `Got: ${effectiveLen}`);

  const twitterPayload = formatTwitterMicroPost(mockNotice, { appUrl: "https://prepplatform.in" });

  assert(
    twitterPayload.characterCount <= 280,
    `Tweet text strictly capped <= 280 characters (${twitterPayload.characterCount}/280)`
  );
  assert(
    twitterPayload.text.includes("OFFICIAL RESULT DECLARED"),
    "Tweet includes urgency result banner"
  );
  assert(
    twitterPayload.text.includes("UPSC"),
    "Tweet includes exam name"
  );
  assert(
    twitterPayload.text.includes("https://prepplatform.in/updates/test-soc-notice-123/check"),
    "Result notice tweet points directly to roll check micro-app"
  );
  assert(
    twitterPayload.hashtags.includes("#UPSC") && twitterPayload.hashtags.includes("#PrepPlatform"),
    "Tweet includes relevant exam hashtags"
  );
  assert(
    twitterPayload.intentUrl.startsWith("https://twitter.com/intent/tweet?text="),
    "Generated valid 1-tap Twitter Web Intent URL"
  );

  // --------------------------------------------------------------------------
  // TEST 2: Reddit Subreddit Mapping & Rich Markdown Formatting
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: Reddit Community Mapping & Rich Markdown Formatting");

  const upscSub = mapExamToSubreddit("UPSC Civil Services 2026", "Civil Services");
  assert(upscSub === "r/UPSC", "Maps Civil Services to r/UPSC");

  const sscSub = mapExamToSubreddit("SSC CGL Tier 1", "Staff Selection Commission");
  assert(sscSub === "r/ssc", "Maps SSC CGL to r/ssc");

  const jeeSub = mapExamToSubreddit("JEE Main Session 1", "Engineering Entrance");
  assert(jeeSub === "r/JEENEETards", "Maps JEE/NEET to r/JEENEETards");

  const defenceSub = mapExamToSubreddit("CDS II 2024", "Defence Exams");
  assert(defenceSub === "r/IndianDefense", "Maps CDS/NDA to r/IndianDefense");

  const redditPayload = formatRedditPost(mockNotice, { appUrl: "https://prepplatform.in" });

  assert(
    redditPayload.title.startsWith("[Result]"),
    "Reddit post title has official [Result] flair tag"
  );
  assert(
    redditPayload.markdownBody.includes("| Category | Cut-Off Marks |"),
    "Reddit post contains structured Markdown Cut-Off Table"
  );
  assert(
    redditPayload.markdownBody.includes("363"),
    "Reddit post includes total shortlisted candidates"
  );
  assert(
    redditPayload.markdownBody.includes("Military Strategy & Geopolitics"),
    "Reddit post highlights syllabus changes"
  );
  assert(
    redditPayload.markdownBody.includes("High-Speed CDN Mirror"),
    "Reddit post contains Anti-404 Supabase CDN mirror link"
  );
  assert(
    redditPayload.intentUrl.startsWith("https://www.reddit.com/r/IndianDefense/submit?"),
    "Generated valid 1-tap Reddit Submit Web Intent URL"
  );

  // --------------------------------------------------------------------------
  // TEST 3: Database Persistence & Broadcaster Idempotency
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: Database Persistence & Broadcaster Simulation");

  let dbNotice = await prisma.examUpdate.findFirst({
    where: { status: "PUBLISHED" }
  });

  if (!dbNotice) {
    dbNotice = await prisma.examUpdate.create({
      data: {
        examName: "UPSC CDS (II) 2024",
        title: "UPSC CDS (II) 2024 Final Result & Merit List",
        sourcePortal: "upsc.gov.in",
        officialUrl: `https://upsc.gov.in/test-soc-${Date.now()}.pdf`,
        category: "Defence Exams",
        updateType: "RESULT",
        importance: "CRITICAL",
        summaryEn: "Final merit list published for qualified candidates.",
        status: "PUBLISHED",
        pdfMetadata: {}
      }
    });
  }

  // Test Twitter Broadcast
  const twResult = await broadcastExamNoticeToTwitter(dbNotice, { force: true });
  assert(
    twResult.status === "SIMULATED" || twResult.status === "SENT",
    `Twitter broadcast executed with status: ${twResult.status}`
  );
  assert(!!twResult.postId, `Generated Twitter post ID (${twResult.postId})`);

  // Test Reddit Broadcast
  const rdResult = await broadcastExamNoticeToReddit(dbNotice, { force: true });
  assert(
    rdResult.status === "SIMULATED" || rdResult.status === "SENT",
    `Reddit broadcast executed with status: ${rdResult.status}`
  );
  assert(!!rdResult.postId, `Generated Reddit post ID (${rdResult.postId})`);

  // Verify metadata persistence in DB
  const reloaded = await prisma.examUpdate.findUnique({ where: { id: dbNotice.id } });
  const socialMeta = getNoticeSocialMeta(reloaded!);
  assert(!!socialMeta?.twitter?.tweetId, "Persisted Twitter broadcast metadata in pdfMetadata");
  assert(!!socialMeta?.reddit?.redditPostId, "Persisted Reddit broadcast metadata in pdfMetadata");

  const isBroadcasted = isNoticeSocialBroadcasted(reloaded!);
  assert(isBroadcasted.twitter === true, "isNoticeSocialBroadcasted correctly identifies Twitter broadcast");
  assert(isBroadcasted.reddit === true, "isNoticeSocialBroadcasted correctly identifies Reddit broadcast");

  // Test Idempotency (calling without force should skip)
  const twSkipped = await broadcastExamNoticeToTwitter(reloaded!);
  assert(twSkipped.status === "SKIPPED", "Subsequent broadcast without force is skipped (idempotency)");

  // --------------------------------------------------------------------------
  // TEST 4: Server Actions & Dual-Channel Dispatch
  // --------------------------------------------------------------------------
  console.log("\nTEST 4: Server Actions & Dual-Channel Dispatch");

  const previewRes = await previewSocialPostAction(dbNotice.id);
  assert(previewRes.success === true, "previewSocialPostAction returned success: true");
  assert(!!previewRes.twitter?.text, "previewSocialPostAction returned Twitter payload");
  assert(!!previewRes.reddit?.markdownBody, "previewSocialPostAction returned Reddit payload");

  const actionTwRes = await broadcastTwitterAction(dbNotice.id, true);
  assert(actionTwRes.success === true, "broadcastTwitterAction executed successfully");

  const actionRdRes = await broadcastRedditAction(dbNotice.id, true);
  assert(actionRdRes.success === true, "broadcastRedditAction executed successfully");

  const dualRes = await broadcastSocialChannels(dbNotice, { force: true });
  assert(!!dualRes.twitter && !!dualRes.reddit, "broadcastSocialChannels dispatched both platforms concurrently");

  console.log("\n================================================================================");
  console.log(`🏁 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("================================================================================");

  if (passedTests === totalTests) {
    console.log("🎉 ALL SUBPHASE 3.4 TESTS PASSED PERFECTLY!\n");
  } else {
    throw new Error(`Test suite failed: ${totalTests - passedTests} failures.`);
  }
}

runSocialBroadcastTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
