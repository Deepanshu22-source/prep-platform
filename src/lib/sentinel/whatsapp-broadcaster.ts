// ============================================================================
// FILE: src/lib/sentinel/whatsapp-broadcaster.ts
// PURPOSE: Autonomous WhatsApp Broadcaster for Meta Business Cloud API & Channels.
//          Dispatches formatted Markdown cards with high-speed PDF mirrors,
//          cutoff tables, syllabus diffs, and instant deep links.
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import {
  WhatsAppBroadcastResult,
  WhatsAppBroadcastMetadata,
  WhatsAppFormattingOptions
} from "./whatsapp-types";
import { formatWhatsAppBroadcastMessage } from "./whatsapp-formatter";
import { safeUpdateExamMetadata } from "./metadata-queue";

const META_GRAPH_BASE = "https://graph.facebook.com/v20.0";

// ============================================================================
// CONFIGURATION
// ============================================================================

export function getWhatsAppConfig() {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const defaultRecipient =
    process.env.WHATSAPP_CHANNEL_ID ||
    process.env.WHATSAPP_BROADCAST_RECIPIENT ||
    "PrepPlatform-Channel";

  return {
    token,
    phoneNumberId,
    defaultRecipient,
    isConfigured: Boolean(token && phoneNumberId)
  };
}

/**
 * Checks whether an ExamUpdate has already been dispatched to WhatsApp.
 */
export function isNoticeWhatsAppBroadcasted(update: ExamUpdate): boolean {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return false;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const broadcast = meta.whatsappBroadcast as Record<string, unknown> | undefined;
  return Boolean(broadcast?.whatsappMessageId || broadcast?.broadcastedAt);
}

/**
 * Retrieves the WhatsApp broadcast audit metadata from an ExamUpdate.
 */
export function getNoticeWhatsAppBroadcastMeta(
  update: ExamUpdate
): WhatsAppBroadcastMetadata | null {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return null;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const broadcast = meta.whatsappBroadcast as WhatsAppBroadcastMetadata | undefined;
  return broadcast || null;
}

// ============================================================================
// BROADCAST DISPATCHER
// ============================================================================

export interface WhatsAppBroadcastOptions extends WhatsAppFormattingOptions {
  /** Target phone number, group ID, or channel ID */
  recipient?: string;

  /** If true, bypasses duplicate check and forces a rebroadcast */
  force?: boolean;
}

/**
 * Dispatches an official ExamUpdate notice to the configured WhatsApp Channel / Community.
 * Idempotent by default: skips if already pushed unless options.force is true.
 */
export async function broadcastExamNoticeToWhatsApp(
  update: ExamUpdate,
  options?: WhatsAppBroadcastOptions
): Promise<WhatsAppBroadcastResult> {
  const { token, phoneNumberId, defaultRecipient, isConfigured } = getWhatsAppConfig();
  const recipient = options?.recipient || defaultRecipient;

  // 1. Idempotency Check: Avoid spamming students with duplicate notices
  if (!options?.force && isNoticeWhatsAppBroadcasted(update)) {
    const existingMeta = getNoticeWhatsAppBroadcastMeta(update);
    console.log(
      `[WhatsAppBroadcaster] Notice "${update.title}" already broadcasted to ${existingMeta?.recipient || recipient}. Skipping.`
    );
    return {
      success: true,
      messageId: existingMeta?.whatsappMessageId,
      recipient: existingMeta?.recipient || recipient,
      broadcastedAt: existingMeta?.broadcastedAt,
      reason: "ALREADY_BROADCASTED"
    };
  }

  // 2. Format the message into clean WhatsApp Markdown
  const formattedText = formatWhatsAppBroadcastMessage(update, options);

  // 3. Graceful check if WhatsApp Cloud API credentials are not set in environment
  if (!isConfigured) {
    const broadcastedAt = new Date().toISOString();
    const mockMessageId = `sim_wa_${Date.now()}`;
    console.log(
      `[WhatsAppBroadcaster] WHATSAPP_API_TOKEN / PHONE_NUMBER_ID not configured in .env. Simulated broadcast for "${update.title}" (target: ${recipient}).`
    );

    const whatsappMeta: WhatsAppBroadcastMetadata = {
      whatsappMessageId: mockMessageId,
      recipient,
      broadcastedAt,
      trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH",
      isSimulated: true
    };

    try {
      await safeUpdateExamMetadata(update.id, (meta) => ({
        ...meta,
        whatsappBroadcast: whatsappMeta
      }));
    } catch (dbErr) {
      console.warn(`[WhatsAppBroadcaster] Warning: Failed to record simulated WhatsApp metadata in DB:`, dbErr);
    }

    return {
      success: true,
      messageId: mockMessageId,
      recipient,
      formattedText,
      broadcastedAt,
      reason: "SIMULATED_NOT_CONFIGURED"
    };
  }

  // 4. Dispatch to Meta WhatsApp Business Cloud API
  try {
    const response = await fetch(`${META_GRAPH_BASE}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          preview_url: true,
          body: formattedText
        }
      })
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg = data.error?.message || "WHATSAPP_API_ERROR";
      console.warn(`[WhatsAppBroadcaster] Failed to broadcast to ${recipient}:`, errorMsg);
      return {
        success: false,
        recipient,
        formattedText,
        reason: errorMsg
      };
    }

    const messageId = data.messages?.[0]?.id || `wa_msg_${Date.now()}`;
    const broadcastedAt = new Date().toISOString();

    console.log(
      `[WhatsAppBroadcaster] 📢 WHATSAPP BROADCAST SENT: "${update.title}" -> ${recipient} (Msg ID: ${messageId})`
    );

    // 5. Update ExamUpdate.pdfMetadata with WhatsApp broadcast audit records
    try {
      const whatsappMeta: WhatsAppBroadcastMetadata = {
        whatsappMessageId: messageId,
        recipient,
        broadcastedAt,
        trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH"
      };

      await safeUpdateExamMetadata(update.id, (meta) => ({
        ...meta,
        whatsappBroadcast: whatsappMeta
      }));
    } catch (dbErr) {
      console.warn(`[WhatsAppBroadcaster] Warning: Failed to record WhatsApp metadata in DB:`, dbErr);
    }

    return {
      success: true,
      messageId,
      recipient,
      formattedText,
      broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[WhatsAppBroadcaster] Network error broadcasting notice:`, err);
    return {
      success: false,
      recipient,
      formattedText,
      reason: msg
    };
  }
}
