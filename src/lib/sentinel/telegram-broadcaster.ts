// ============================================================================
// FILE: src/lib/sentinel/telegram-broadcaster.ts
// PURPOSE: Autonomous Telegram Channel Broadcaster for student exam alerts
//          (@PrepPlatformAlerts). Pushes high-converting, formatted cards
//          with high-speed PDF mirrors, cutoffs, syllabus diffs, and deep links.
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import {
  TelegramBroadcastResult,
  BroadcastMetadata,
  BroadcastFormattingOptions
} from "./telegram-broadcast-types";
import { formatTelegramBroadcastMessage } from "./telegram-formatter";
import { safeUpdateExamMetadata } from "./metadata-queue";

const TELEGRAM_API_BASE = "https://api.telegram.org";

// ============================================================================
// CONFIGURATION
// ============================================================================

export function getTelegramBroadcastConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const channel =
    process.env.TELEGRAM_PUBLIC_CHANNEL_ID ||
    process.env.TELEGRAM_CHANNEL_USERNAME ||
    "@PrepPlatformAlerts";

  return {
    token,
    channel,
    isConfigured: Boolean(token && channel)
  };
}

/**
 * Checks whether an ExamUpdate has already been dispatched to the public channel.
 */
export function isNoticeBroadcasted(update: ExamUpdate): boolean {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return false;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const broadcast = meta.broadcast as Record<string, unknown> | undefined;
  return Boolean(broadcast?.telegramMessageId || broadcast?.broadcastedAt);
}

/**
 * Retrieves the broadcast audit metadata from an ExamUpdate.
 */
export function getNoticeBroadcastMeta(update: ExamUpdate): BroadcastMetadata | null {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return null;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const broadcast = meta.broadcast as BroadcastMetadata | undefined;
  return broadcast || null;
}

// ============================================================================
// BROADCAST DISPATCHER
// ============================================================================

export interface BroadcastOptions extends BroadcastFormattingOptions {
  /** If true, bypasses duplicate check and forces a rebroadcast */
  force?: boolean;
}

/**
 * Dispatches an official ExamUpdate notice to the configured Telegram Student Channel.
 * Idempotent by default: skips if already pushed unless options.force is true.
 */
export async function broadcastExamNoticeToChannel(
  update: ExamUpdate,
  options?: BroadcastOptions
): Promise<TelegramBroadcastResult> {
  const { token, channel: defaultChannel, isConfigured } = getTelegramBroadcastConfig();
  const targetChannel = options?.channelUsername || defaultChannel;

  // 1. Idempotency Check: Avoid spamming channel with duplicate notices
  if (!options?.force && isNoticeBroadcasted(update)) {
    const existingMeta = getNoticeBroadcastMeta(update);
    console.log(
      `[TelegramBroadcaster] Notice "${update.title}" already broadcasted to ${existingMeta?.channel || targetChannel}. Skipping.`
    );
    return {
      success: true,
      messageId: existingMeta?.telegramMessageId,
      channel: existingMeta?.channel || targetChannel,
      broadcastedAt: existingMeta?.broadcastedAt,
      reason: "ALREADY_BROADCASTED"
    };
  }

  // 2. Format the message and inline action buttons
  const formatted = formatTelegramBroadcastMessage(update, {
    channelUsername: targetChannel,
    ...options
  });

  // 3. Graceful check if bot token is not configured in environment
  if (!isConfigured) {
    const broadcastedAt = new Date().toISOString();
    const mockMessageId = -Math.floor(Date.now() % 1000000);
    console.log(
      `[TelegramBroadcaster] TELEGRAM_BOT_TOKEN not configured in .env. Simulated broadcast for "${update.title}" (target: ${targetChannel}).`
    );

    const broadcastMeta: BroadcastMetadata = {
      telegramMessageId: mockMessageId,
      channel: targetChannel,
      broadcastedAt,
      trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH",
      isSimulated: true
    };

    try {
      await safeUpdateExamMetadata(update.id, (meta) => ({
        ...meta,
        broadcast: broadcastMeta
      }));
    } catch (dbErr) {
      console.warn(`[TelegramBroadcaster] Warning: Failed to record simulated broadcast metadata in DB:`, dbErr);
    }

    return {
      success: true,
      messageId: mockMessageId,
      channel: targetChannel,
      formattedText: formatted.html,
      broadcastedAt,
      reason: "SIMULATED_NOT_CONFIGURED"
    };
  }

  // 4. Dispatch to Telegram Channel API
  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: targetChannel,
        text: formatted.html,
        parse_mode: "HTML",
        disable_web_page_preview: false,
        reply_markup: formatted.inlineKeyboard
      })
    });

    const data = await response.json();

    if (!data.ok) {
      console.warn(
        `[TelegramBroadcaster] Failed to broadcast to ${targetChannel}:`,
        data.description
      );
      return {
        success: false,
        channel: targetChannel,
        formattedText: formatted.html,
        reason: data.description || "TELEGRAM_API_ERROR"
      };
    }

    const messageId = data.result?.message_id;
    const broadcastedAt = new Date().toISOString();

    console.log(
      `[TelegramBroadcaster] 📢 BROADCAST SENT: "${update.title}" -> ${targetChannel} (Msg ID: ${messageId})`
    );

    // 5. Update ExamUpdate.pdfMetadata with broadcast audit records
    try {
      const broadcastMeta: BroadcastMetadata = {
        telegramMessageId: messageId,
        channel: targetChannel,
        broadcastedAt,
        trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH"
      };

      await safeUpdateExamMetadata(update.id, (meta) => ({
        ...meta,
        broadcast: broadcastMeta
      }));
    } catch (dbErr) {
      console.warn(`[TelegramBroadcaster] Warning: Failed to record broadcast metadata in DB:`, dbErr);
    }

    return {
      success: true,
      messageId,
      channel: targetChannel,
      formattedText: formatted.html,
      broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[TelegramBroadcaster] Network error broadcasting notice:`, err);
    return {
      success: false,
      channel: targetChannel,
      formattedText: formatted.html,
      reason: msg
    };
  }
}
