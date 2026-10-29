// ============================================================================
// FILE: src/app/api/webhooks/telegram/route.ts
// PURPOSE: Secure webhook receiver for Telegram Bot button taps.
//          When the administrator taps [✅ Approve & Publish] or [❌ Discard],
//          this route verifies the request, publishes the notice to PostgreSQL,
//          purges the Next.js cache, and updates the Telegram card in-place.
// ============================================================================

import { NextResponse } from "next/server";
import { publishNotice, discardNotice } from "@/lib/sentinel/publisher";
import { answerCallbackQuery, updateTelegramCardStatus } from "@/lib/sentinel/telegram";

export async function POST(req: Request) {
  try {
    const payload = await req.json();

    // Check if this is a callback_query (inline button tap)
    const callbackQuery = payload.callback_query;
    if (!callbackQuery) {
      // Ignore regular chat messages or commands
      return NextResponse.json({ ok: true, ignored: true });
    }

    const { id: callbackId, from, data, message } = callbackQuery;
    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    const isProduction = process.env.NODE_ENV === "production";

    // Security Check: Verify Telegram Admin ID
    if (!adminChatId) {
      if (isProduction) {
        console.error("[Telegram Webhook] Security Alert: TELEGRAM_ADMIN_CHAT_ID is not configured in production.");
        await answerCallbackQuery(callbackId, "⛔ Server configuration error: Admin ID not configured.", true);
        return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
      }
    } else if (String(from.id) !== String(adminChatId)) {
      console.warn(`[Telegram Webhook] Unauthorized tap attempt from user ${from.id} (${from.username})`);
      await answerCallbackQuery(callbackId, "⛔ Unauthorized. Only the platform admin can approve notices.", true);
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    // Optional: Secret Token check from Telegram Webhook Header
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (webhookSecret && incomingSecret !== webhookSecret) {
      console.warn("[Telegram Webhook] Invalid x-telegram-bot-api-secret-token received.");
      return NextResponse.json({ ok: false, error: "Invalid webhook secret token" }, { status: 401 });
    }

    if (!data || typeof data !== "string") {
      await answerCallbackQuery(callbackId, "Invalid action.", false);
      return NextResponse.json({ ok: true });
    }

    const [action, noticeId] = data.split(":");

    // Handle "Approve & Publish"
    if (action === "approve" && noticeId) {
      const result = await publishNotice(noticeId, `telegram:${from.username || from.id}`);

      if (result.success) {
        await answerCallbackQuery(
          callbackId,
          "🎉 Notice Published Live to PrepPlatform!",
          false
        );

        if (message && message.chat && message.message_id) {
          const latencyText = result.latencyMs ? `(Latency: ${(result.latencyMs / 1000).toFixed(1)}s)` : "";
          await updateTelegramCardStatus(
            message.chat.id,
            message.message_id,
            message.text || "",
            `\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n✅ <b>APPROVED & PUBLISHED LIVE</b> ${latencyText}\n<i>By @${from.username || from.id} at ${new Date().toLocaleTimeString("en-IN")}</i>`
          );
        }
      } else {
        await answerCallbackQuery(
          callbackId,
          `⚠️ Error: ${result.error || "Failed to publish"}`,
          true
        );
      }

      return NextResponse.json({ ok: true, action: "approved", noticeId });
    }

    // Handle "Discard"
    if (action === "discard" && noticeId) {
      await discardNotice(noticeId, `telegram:${from.username || from.id}`);

      await answerCallbackQuery(callbackId, "Notice discarded.", false);

      if (message && message.chat && message.message_id) {
        await updateTelegramCardStatus(
          message.chat.id,
          message.message_id,
          message.text || "",
          `\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n❌ <b>DISCARDED</b>\n<i>By @${from.username || from.id} at ${new Date().toLocaleTimeString("en-IN")}</i>`
        );
      }

      return NextResponse.json({ ok: true, action: "discarded", noticeId });
    }

    await answerCallbackQuery(callbackId, "Unknown action.", false);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error("[Telegram Webhook] Error processing event:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
