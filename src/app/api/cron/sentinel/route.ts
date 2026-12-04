// ============================================================================
// FILE: src/app/api/cron/sentinel/route.ts
// PURPOSE: Automated background cron trigger for the Sentinel Detection Engine.
//          Can be invoked by Vercel Cron, GitHub Actions, or external schedulers.
//          - Checks government portals for new circulars
//          - Classifies new notices via Gemini 3.5 Flash
//          - Stages them in PostgreSQL (ExamUpdate)
//          - Dispatches 1-tap approval cards to Telegram
// ============================================================================

import { NextResponse } from "next/server";
import { runSentinelPipeline } from "@/lib/sentinel/pipeline";
import { sendTelegramApprovalCard } from "@/lib/sentinel/telegram";

export const maxDuration = 60; // 60 seconds maximum execution duration for cron
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const authHeader = req.headers.get("authorization");
    const secretQuery = url.searchParams.get("key");
    const cronSecret = process.env.CRON_SECRET;

    // Security Gate: Verify CRON_SECRET
    const isProduction = process.env.NODE_ENV === "production";
    const isBearerValid = cronSecret && authHeader === `Bearer ${cronSecret}`;
    const isQueryValid = cronSecret && secretQuery === cronSecret;

    if (cronSecret) {
      if (!isBearerValid && !isQueryValid) {
        return NextResponse.json(
          { error: "Unauthorized. Invalid CRON_SECRET token provided." },
          { status: 401 }
        );
      }
    } else if (isProduction) {
      console.error("[Cron Sentinel] Security Violation: CRON_SECRET is not configured in production environment.");
      return NextResponse.json(
        { error: "Server Configuration Error: CRON_SECRET is required in production." },
        { status: 500 }
      );
    }

    console.log(`[Cron Sentinel] Sweep triggered at ${new Date().toISOString()}`);

    // Optional query param: specific portal target (e.g. ?portal=upsc)
    const targetPortalId = url.searchParams.get("portal") || undefined;

    // Run the detection + classification + staging pipeline for official government portals
    const report = await runSentinelPipeline({
      targetPortalId,
      maxItemsToClassify: 8,
      allowAutoPublish: true
    });

    // Step 2: For any newly staged notice awaiting approval, dispatch Telegram Card
    const telegramDispatches: { id: string; sent: boolean; messageId?: number }[] = [];

    for (const item of report.items) {
      if (item.staged.isNew && item.staged.record.status === "PENDING_APPROVAL") {
        try {
          const tgResult = await sendTelegramApprovalCard(item.staged.record);
          telegramDispatches.push({
            id: item.staged.record.id,
            sent: tgResult.sent,
            messageId: tgResult.messageId
          });
        } catch (tgErr) {
          console.error(`[Cron Sentinel] Error sending Telegram card for ${item.staged.record.id}:`, tgErr);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      timestamp: report.timestamp,
      summary: {
        portalsChecked: report.portalsChecked,
        totalDetected: report.totalDetected,
        totalClassified: report.totalClassified,
        totalStaged: report.totalStaged,
        totalAutoPublished: report.totalAutoPublished,
        telegramDispatchesCount: telegramDispatches.length
      },
      telegramDispatches,
      errors: report.errors
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Cron Sentinel] Fatal execution error:", err);
    return NextResponse.json(
      { ok: false, error: msg },
      { status: 500 }
    );
  }
}
