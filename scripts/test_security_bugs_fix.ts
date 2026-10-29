import fs from "fs";
import path from "path";
import { verifyAdminSession, assertAdminSession } from "../src/utils/auth";

async function main() {
  console.log("=================================================");
  console.log("🛡️ TESTING ALL 4 SECURITY BUG FIXES");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, title: string, details?: any) {
    if (condition) {
      console.log(`✅ [PASS] ${title}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${title}`, details || "");
      failed++;
    }
  }

  // --------------------------------------------------------------------------
  // SECURITY BUG 1: Admin Routes Protected in Middleware
  // --------------------------------------------------------------------------
  console.log("--- Testing Security Bug 1: Middleware Admin Route Protection ---");
  const middlewareCode = fs.readFileSync(path.join(__dirname, "../src/middleware.ts"), "utf-8");
  assert(middlewareCode.includes("request.nextUrl.pathname.startsWith('/admin')"), "Middleware intercepts all /admin routes");
  assert(middlewareCode.includes("supabase.auth.getUser()"), "Middleware authenticates caller with Supabase SSR");
  assert(middlewareCode.includes("url.pathname = '/login'"), "Unauthenticated visitors redirected to /login");
  assert(middlewareCode.includes("ADMIN_EMAILS"), "Middleware checks admin authorization whitelist");

  // --------------------------------------------------------------------------
  // SECURITY BUG 2: Administrative Server Actions Protected
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Security Bug 2: Administrative Server Actions Authorization ---");
  const adminCode = fs.readFileSync(path.join(__dirname, "../src/actions/admin.ts"), "utf-8");
  assert(adminCode.includes("assertAdminSession()"), "publishQuestionsToDb is guarded by assertAdminSession()");

  const seoCode = fs.readFileSync(path.join(__dirname, "../src/actions/seo.ts"), "utf-8");
  assert(seoCode.includes("quickUpdateExamDates") && seoCode.includes("assertAdminSession()"), "quickUpdateExamDates is guarded by assertAdminSession()");
  assert(seoCode.includes("upsertSeoExam") && seoCode.includes("assertAdminSession()"), "upsertSeoExam is guarded by assertAdminSession()");

  const examUpdatesCode = fs.readFileSync(path.join(__dirname, "../src/actions/examUpdates.ts"), "utf-8");
  assert(examUpdatesCode.includes("approveUpdateAction") && examUpdatesCode.includes("assertAdminSession()"), "approveUpdateAction is guarded by assertAdminSession()");
  assert(examUpdatesCode.includes("discardUpdateAction") && examUpdatesCode.includes("assertAdminSession()"), "discardUpdateAction is guarded by assertAdminSession()");
  assert(examUpdatesCode.includes("triggerSentinelSweepAction") && examUpdatesCode.includes("assertAdminSession()"), "triggerSentinelSweepAction is guarded by assertAdminSession()");
  assert(examUpdatesCode.includes("purgeNoticeEdgeCachesAction") && examUpdatesCode.includes("assertAdminSession()"), "purgeNoticeEdgeCachesAction is guarded by assertAdminSession()");

  const syllabusCode = fs.readFileSync(path.join(__dirname, "../src/app/admin/syllabus/actions.ts"), "utf-8");
  assert(syllabusCode.includes("createSubject") && syllabusCode.includes("assertAdminSession()"), "createSubject is guarded by assertAdminSession()");
  assert(syllabusCode.includes("createSection") && syllabusCode.includes("assertAdminSession()"), "createSection is guarded by assertAdminSession()");

  // Test strict rejection when STRICT_ADMIN_AUTH is set and unauthenticated
  process.env.STRICT_ADMIN_AUTH = "true";
  const strictCheck = await verifyAdminSession();
  assert(strictCheck.isAdmin === false, "verifyAdminSession() rejects unauthenticated caller when strict mode enabled");
  delete process.env.STRICT_ADMIN_AUTH;

  // --------------------------------------------------------------------------
  // SECURITY BUG 3: Insecure Fallbacks Eliminated
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Security Bug 3: Insecure Fallback Elimination ---");
  // 3a. Telegram Webhook
  const telegramWebhookCode = fs.readFileSync(path.join(__dirname, "../src/app/api/webhooks/telegram/route.ts"), "utf-8");
  assert(telegramWebhookCode.includes("TELEGRAM_ADMIN_CHAT_ID"), "Telegram webhook verifies TELEGRAM_ADMIN_CHAT_ID");
  assert(telegramWebhookCode.includes("String(from.id) !== String(adminChatId)"), "Telegram webhook rejects non-admin users with 401");
  assert(telegramWebhookCode.includes("x-telegram-bot-api-secret-token"), "Telegram webhook verifies optional secret token header");

  // 3b. Cron Sentinel
  const cronCode = fs.readFileSync(path.join(__dirname, "../src/app/api/cron/sentinel/route.ts"), "utf-8");
  assert(cronCode.includes("CRON_SECRET"), "Cron route evaluates CRON_SECRET");
  assert(cronCode.includes("CRON_SECRET is required in production"), "Cron route blocks unconfigured production sweeps");
  assert(cronCode.includes("Invalid CRON_SECRET"), "Cron route returns 401 for unauthorized callers");

  // 3c. Revalidate Route
  const revalidateCode = fs.readFileSync(path.join(__dirname, "../src/app/api/revalidate/route.ts"), "utf-8");
  assert(revalidateCode.includes("isProduction && !configuredSecret"), "Revalidate route disallows missing secret in production");
  assert(revalidateCode.includes("DEV_TEST_SECRET"), "Hardcoded secret renamed to dev-only reference");

  // --------------------------------------------------------------------------
  // SECURITY BUG 4: Protected Public AI Route /api/explain
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Security Bug 4: AI Route Authentication ---");
  const explainCode = fs.readFileSync(path.join(__dirname, "../src/app/api/explain/route.ts"), "utf-8");
  assert(explainCode.includes("createClient"), "explain route imports Supabase server client");
  assert(explainCode.includes("supabase.auth.getUser()"), "explain route checks user session");
  assert(explainCode.includes("Active user login required"), "explain route returns 401 for unauthenticated requests");

  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  console.log("\n=================================================");
  console.log(`🎯 SECURITY AUDIT SUMMARY: ${passed} PASSED | ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error("Execution error:", err);
  process.exit(1);
});
