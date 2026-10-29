// ============================================================================
// FILE: src/lib/sentinel/whatsapp-types.ts
// PURPOSE: Strict TypeScript types for WhatsApp Business Cloud API broadcasts,
//          WhatsApp Channel feeds, and 1-tap study group sharing.
// ============================================================================

export interface WhatsAppBroadcastResult {
  /** Whether the broadcast succeeded or was handled appropriately */
  success: boolean;

  /** WhatsApp message ID assigned by Meta Graph API */
  messageId?: string;

  /** Target channel or recipient phone number */
  recipient?: string;

  /** Raw WhatsApp Markdown text delivered */
  formattedText?: string;

  /** Reason for skip or failure (e.g. "NOT_CONFIGURED", "ALREADY_BROADCASTED") */
  reason?: string;

  /** ISO timestamp when broadcast occurred */
  broadcastedAt?: string;
}

export interface WhatsAppFormattingOptions {
  /** Target channel name or community name (e.g. "PrepPlatform Exam Alerts") */
  channelName?: string;

  /** Base URL for web app deep links (e.g. "https://prepplatform.in") */
  appUrl?: string;

  /** Whether to append Devanagari Hindi translation */
  includeHindi?: boolean;

  /** Whether to append structured cutoff marks table */
  includeCutoffs?: boolean;

  /** Whether to append curriculum difference highlights */
  includeSyllabus?: boolean;

  /** Whether to append high-speed Supabase CDN mirror link */
  includeCloudMirror?: boolean;
}

export interface WhatsAppBroadcastMetadata {
  /** Meta WhatsApp Message ID */
  whatsappMessageId?: string;

  /** Target recipient or channel ID */
  recipient?: string;

  /** Timestamp when message was pushed */
  broadcastedAt: string;

  /** Method of broadcast ("AUTOMATIC_PUBLISH" | "MANUAL_ADMIN") */
  trigger?: "AUTOMATIC_PUBLISH" | "MANUAL_ADMIN";

  /** Whether the broadcast was simulated in non-production/test environments */
  isSimulated?: boolean;
}
