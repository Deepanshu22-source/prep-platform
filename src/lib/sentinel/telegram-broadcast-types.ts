// ============================================================================
// FILE: src/lib/sentinel/telegram-broadcast-types.ts
// PURPOSE: Strict TypeScript types for Public Telegram Channel broadcasts.
// ============================================================================

export interface TelegramBroadcastResult {
  /** Whether the broadcast succeeded or was handled appropriately */
  success: boolean;

  /** Telegram message ID assigned to the published broadcast card */
  messageId?: number;

  /** Target channel username or chat ID (e.g. "@PrepPlatformAlerts") */
  channel?: string;

  /** Raw HTML string delivered to the Telegram API */
  formattedText?: string;

  /** Reason for skip or failure (e.g. "NOT_CONFIGURED", "ALREADY_BROADCASTED") */
  reason?: string;

  /** ISO timestamp when broadcast occurred */
  broadcastedAt?: string;
}

export interface BroadcastFormattingOptions {
  /** Target public channel username or identifier */
  channelUsername?: string;

  /** Base URL for deep links (e.g. "https://prepplatform.in") */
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

export interface BroadcastMetadata {
  /** Telegram message ID on the public channel */
  telegramMessageId?: number;

  /** Target channel username where posted */
  channel?: string;

  /** Timestamp when message was pushed */
  broadcastedAt: string;

  /** Method of broadcast ("AUTOMATIC_PUBLISH" | "MANUAL_ADMIN") */
  trigger?: "AUTOMATIC_PUBLISH" | "MANUAL_ADMIN";

  /** Whether the broadcast was simulated in non-production/test environments */
  isSimulated?: boolean;
}
