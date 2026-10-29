// ============================================================================
// FILE: scripts/sentinel_daemon.ts
// PURPOSE: Standalone continuous polling worker for the Sentinel Engine.
//          Can be run via `npx tsx scripts/sentinel_daemon.ts` or managed by PM2/Docker.
//          Polls government portals every 90 seconds, classifies with Gemini,
//          stages to PostgreSQL, and dispatches Telegram approval cards.
// ============================================================================

import { runSentinelPipeline } from "../src/lib/sentinel/pipeline";
import { sendTelegramApprovalCard } from "../src/lib/sentinel/telegram";
import { prisma } from "../src/lib/prisma";

const POLL_INTERVAL_MS = (parseInt(process.env.SENTINEL_POLL_INTERVAL_SECONDS || "90", 10)) * 1000;

let isRunning = true;

// Graceful shutdown handling
process.on("SIGINT", async () => {
  console.log("\n[Daemon] Received SIGINT. Gracefully shutting down...");
  isRunning = false;
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n[Daemon] Received SIGTERM. Gracefully shutting down...");
  isRunning = false;
  await prisma.$disconnect();
  process.exit(0);
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startDaemon() {
  console.log("================================================================================");
  console.log("🛡️  PREPPLATFORM SENTINEL DAEMON STARTED");
  console.log(`⏱️  Polling Interval: ${POLL_INTERVAL_MS / 1000} seconds`);
  console.log(`📡  Monitored Bodies: UPSC, SSC, NTA, IBPS, RBI, SBI, CBSE, IAF, CISCE`);
  console.log("================================================================================\n");

  let cycle = 1;

  while (isRunning) {
    const cycleStart = Date.now();
    console.log(`\n[Daemon] ── Cycle #${cycle} started at ${new Date().toLocaleTimeString("en-IN")} ──`);

    try {
      // Run the pipeline across all portals
      const report = await runSentinelPipeline({
        maxItemsToClassify: 5,
        allowAutoPublish: true
      });

      console.log(`[Daemon] Cycle #${cycle} completed in ${Date.now() - cycleStart}ms`);
      console.log(`[Daemon] Detected: ${report.totalDetected} | Classified: ${report.totalClassified} | Staged: ${report.totalStaged}`);

      // Dispatch Telegram notifications for newly staged items
      for (const item of report.items) {
        if (item.staged.isNew && item.staged.record.status === "PENDING_APPROVAL") {
          try {
            await sendTelegramApprovalCard(item.staged.record);
          } catch (tgErr) {
            console.error(`[Daemon] Failed to send Telegram card:`, tgErr);
          }
        }
      }

      if (report.errors.length > 0) {
        console.warn(`[Daemon] Warnings in cycle #${cycle}:`, report.errors);
      }
    } catch (cycleErr) {
      console.error(`[Daemon] Error in cycle #${cycle}:`, cycleErr);
    }

    cycle++;
    console.log(`[Daemon] Sleeping for ${POLL_INTERVAL_MS / 1000}s until next cycle...\n`);
    await sleep(POLL_INTERVAL_MS);
  }
}

startDaemon().catch((err) => {
  console.error("[Daemon] Fatal error in daemon:", err);
  process.exit(1);
});
