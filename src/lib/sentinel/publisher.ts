// ============================================================================
// FILE: src/lib/sentinel/publisher.ts
// PURPOSE: Core publishing and state transition engine for ExamUpdate records.
//          Handles:
//            - Approving and publishing notices live to the portal
//            - Discarding notices
//            - Next.js on-demand cache invalidation (revalidatePath / revalidateTag)
//            - Querying pending and live notices with strict types
// ============================================================================

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { ExamUpdate, UpdateType, Prisma } from "@prisma/client";
import { broadcastExamNoticeToChannel } from "./telegram-broadcaster";
import { broadcastExamNoticeToWhatsApp } from "./whatsapp-broadcaster";
import { broadcastSocialChannels } from "./social-broadcaster";
import { dispatchRealtimeExamAlert } from "./realtime-broadcaster";
import { syncExamUpdateToSeoLandingPage } from "./seo-sync";
import { purgeEdgeCachesForNotice } from "./edge-invalidation";
import { dispatchWebPushExamAlert } from "./web-push-broadcaster";

// ============================================================================
// TYPES
// ============================================================================

export interface PublishResult {
  success: boolean;
  record?: ExamUpdate;
  error?: string;
  latencyMs?: number;
}

export interface DiscardResult {
  success: boolean;
  record?: ExamUpdate;
  error?: string;
}

export interface QueryUpdatesOptions {
  category?: string;
  updateType?: UpdateType;
  examName?: string;
  limit?: number;
  offset?: number;
}

// ============================================================================
// PUBLIC ACTIONS
// ============================================================================

/**
 * Approves a staged notice and publishes it live to PrepPlatform.
 *
 * Actions:
 *   1. Updates record status to `PUBLISHED` and sets `publishedAt = now()`.
 *   2. Calculates detection-to-publish SLA latency in milliseconds.
 *   3. Invalidates Next.js ISR cache tags and paths so students see it instantly.
 *
 * @param id - The UUID of the ExamUpdate record to publish
 * @param approvedBy - Identifier of the approver (e.g. "telegram:123456", "admin:web")
 */
// UpdateStatus Constants for bundler and RSC compatibility
const STATUS_PUBLISHED = "PUBLISHED" as const;
const STATUS_AUTO_PUBLISHED = "AUTO_PUBLISHED" as const;
const STATUS_PENDING_APPROVAL = "PENDING_APPROVAL" as const;
const STATUS_DISCARDED = "DISCARDED" as const;

/**
 * Approves a staged notice and publishes it live to PrepPlatform.
 *
 * Actions:
 *   1. Updates record status to `PUBLISHED` and sets `publishedAt = now()`.
 *   2. Calculates detection-to-publish SLA latency in milliseconds.
 *   3. Invalidates Next.js ISR cache tags and paths so students see it instantly.
 *
 * @param id - The UUID of the ExamUpdate record to publish
 * @param approvedBy - Identifier of the approver (e.g. "telegram:123456", "admin:web")
 */
export async function publishNotice(
  id: string,
  approvedBy = "admin:manual"
): Promise<PublishResult> {
  try {
    const existing = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!existing) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    if (existing.status === STATUS_PUBLISHED || existing.status === STATUS_AUTO_PUBLISHED) {
      return { success: true, record: existing };
    }

    const now = new Date();
    const detectedAtTime = new Date(existing.detectedAt).getTime();
    const latencyMs = Math.max(0, now.getTime() - detectedAtTime);

    const updated = await prisma.examUpdate.update({
      where: { id },
      data: {
        status: STATUS_PUBLISHED,
        publishedAt: now,
        approvedBy,
        detectionSlaMs: latencyMs
      }
    });

    // Invalidate Next.js cache so the breaking news ticker & updates feed refresh instantly
    try {
      revalidatePath("/");
      revalidatePath("/updates");
      if (existing.examPhaseId) {
        revalidatePath(`/exams/${existing.examPhaseId}`);
      }
    } catch {
      // revalidatePath might be called outside a request context (e.g. background worker), safe to ignore
      console.log("[Publisher] Cache revalidation skipped (background context)");
    }

    console.log(`[Publisher] ✅ PUBLISHED LIVE: "${updated.title}" (Latency: ${latencyMs}ms, Approver: ${approvedBy})`);

    // Phase 3: Autonomous multi-channel broadcast ring (Telegram, WhatsApp, X/Twitter, Reddit)
    dispatchAllChannelBroadcasts(updated).catch((broadcastRingErr) => {
      console.warn(`[Publisher] Multi-channel broadcast ring failed (non-blocking):`, broadcastRingErr);
    });

    return {
      success: true,
      record: updated,
      latencyMs
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Publisher] Error publishing notice "${id}":`, err);
    return { success: false, error: msg };
  }
}

/**
 * Discards a staged notice (marks it as DISCARDED so it never appears on the portal).
 *
 * @param id - The UUID of the ExamUpdate record to discard
 * @param discardedBy - Identifier of the user or system who discarded it
 */
export async function discardNotice(
  id: string,
  discardedBy = "admin:manual"
): Promise<DiscardResult> {
  try {
    const existing = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!existing) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const updated = await prisma.examUpdate.update({
      where: { id },
      data: {
        status: STATUS_DISCARDED,
        approvedBy: `discarded:${discardedBy}`
      }
    });

    console.log(`[Publisher] ❌ DISCARDED: "${updated.title}" by ${discardedBy}`);

    return { success: true, record: updated };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Publisher] Error discarding notice "${id}":`, err);
    return { success: false, error: msg };
  }
}

// ============================================================================
// QUERIES
// ============================================================================

/**
 * Retrieves all notices awaiting human approval, ordered by detection time.
 */
export async function getPendingNotices(limit = 20): Promise<ExamUpdate[]> {
  return prisma.examUpdate.findMany({
    where: { status: STATUS_PENDING_APPROVAL },
    orderBy: { detectedAt: "desc" },
    take: limit
  });
}

/**
 * Retrieves live published notices for student-facing UI (ticker, /updates page).
 */
export async function getLiveNotices(
  options: QueryUpdatesOptions = {}
): Promise<ExamUpdate[]> {
  const { category, updateType, examName, limit = 20, offset = 0 } = options;

  const where: Prisma.ExamUpdateWhereInput = {
    status: { in: [STATUS_PUBLISHED, STATUS_AUTO_PUBLISHED] }
  };

  if (category) where.category = category;
  if (updateType) where.updateType = updateType;
  if (examName) where.examName = { contains: examName, mode: "insensitive" };

  return prisma.examUpdate.findMany({
    where,
    orderBy: [
      { importance: "asc" }, // CRITICAL first (enum sorted or handled via query)
      { publishedAt: "desc" }
    ],
    take: limit,
    skip: offset
  });
}

/**
 * Dispatches an official ExamUpdate notice simultaneously to all 8 broadcast channels:
 * Telegram, WhatsApp, Twitter (X), Reddit, Supabase Realtime, SEO Auto-Sync,
 * Multi-Tier Edge Invalidation, and PWA Web Push.
 */
export async function dispatchAllChannelBroadcasts(
  update: ExamUpdate,
  options?: { force?: boolean }
) {
  const [telegram, whatsapp, social, realtime, seo, edgePurge, webPush] = await Promise.all([
    broadcastExamNoticeToChannel(update, options),
    broadcastExamNoticeToWhatsApp(update, options),
    broadcastSocialChannels(update, options),
    dispatchRealtimeExamAlert(update, options),
    syncExamUpdateToSeoLandingPage(update, options),
    purgeEdgeCachesForNotice(update, options),
    dispatchWebPushExamAlert(update, options)
  ]);

  return {
    telegram,
    whatsapp,
    social,
    realtime,
    seo,
    seoSync: seo,
    edgePurge,
    webPush
  };
}
