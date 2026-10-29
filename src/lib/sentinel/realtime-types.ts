// ============================================================================
// FILE: src/lib/sentinel/realtime-types.ts
// PURPOSE: Strict TypeScript types for Supabase Realtime WebSocket Channels
//          and instant student alert toasts (Subphase 4.1).
// ============================================================================

import { UpdateType, UpdateImportance } from "@prisma/client";

/** Channel name used across server broadcasters and browser subscribers */
export const REALTIME_EXAM_ALERTS_CHANNEL = "live-exam-alerts";

/** Event name emitted when an official exam notice is published live */
export const REALTIME_EXAM_EVENT = "EXAM_NOTICE_PUBLISHED";

/**
 * Lightweight, high-velocity alert payload dispatched over WebSockets
 * to all active student browser tabs.
 */
export interface RealtimeExamAlertPayload {
  /** Unique UUID of the published notice */
  id: string;

  /** Full official exam name (e.g. "UPSC Combined Defence Services 2026") */
  examName: string;

  /** Published headline title */
  title: string;

  /** Category (e.g. "Defence Exams", "Staff Selection Commission") */
  category: string;

  /** Categorized update type (RESULT, ADMIT_CARD, EXAM_DATE, etc.) */
  updateType: UpdateType;

  /** Priority importance level */
  importance: UpdateImportance;

  /** Primary English executive summary */
  summaryEn: string;

  /** Optional Devanagari Hindi summary */
  summaryHi?: string;

  /** Official source government URL */
  officialUrl?: string;

  /** Source portal domain name (e.g. "upsc.gov.in") */
  sourcePortal?: string;

  /** ISO 8601 publication timestamp */
  publishedAt: string;

  /** Direct Supabase Storage CDN mirror URL if available */
  cdnMirrorUrl?: string;

  /** Deep link to the instant roll number verification micro-app */
  checkRollNumberUrl?: string;

  /** Canonical timeline URL to view the notice in context */
  timelineUrl: string;

  /** Flag indicating if structured cutoff marks table is available */
  hasCutoffs: boolean;

  /** Flag indicating if curriculum syllabus diff highlights are available */
  hasSyllabusDiff: boolean;

  /** Flag indicating if candidate roll numbers are indexed */
  hasRollNumbers: boolean;
}

export interface RealtimeBroadcastResult {
  /** Whether the broadcast succeeded or was handled gracefully */
  success: boolean;

  /** Realtime channel targeted */
  channel: string;

  /** Event name emitted */
  event: string;

  /** Payload delivered to subscribers */
  payload?: RealtimeExamAlertPayload;

  /** Execution status */
  status: "SENT" | "SIMULATED" | "FAILED";

  /** ISO timestamp when broadcast occurred */
  broadcastedAt: string;

  /** Error or skip explanation */
  reason?: string;
}

export interface RealtimeBroadcastMetadata {
  /** Timestamp when WebSocket alert was published */
  broadcastedAt: string;

  /** Target channel name */
  channel: string;

  /** Event identifier */
  event: string;

  /** Whether the broadcast was simulated in offline / test environments */
  isSimulated?: boolean;
}
