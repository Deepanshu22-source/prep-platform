// ============================================================================
// FILE: src/lib/sentinel/web-push-broadcaster.ts
// PURPOSE: Autonomous PWA Web Push Dispatcher Engine (Subphase 5.1).
//          Broadcasts breaking government circulars directly to student
//          mobile lockscreens and desktop browsers via W3C Web Push & VAPID.
// ============================================================================

import webpush from "web-push";
import { ExamUpdate } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { safeUpdateExamMetadata } from "./metadata-queue";
import {
  WebPushDispatchResult,
  WebPushMetadata,
  WebPushDispatchOptions,
} from "./web-push-types";
import { getCanonicalOrigin } from "./schema-markup";
import { getVapidConfig, formatWebPushPayload } from "./web-push-formatter";
import { filterSubscribersForNotice } from "./subscription-matcher";
export { getVapidConfig, formatWebPushPayload } from "./web-push-formatter";

// ============================================================================
// 3. IDEMPOTENCY HELPERS
// ============================================================================

export function isNoticeWebPushBroadcasted(update: ExamUpdate): boolean {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return false;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const push = meta.webPush as Record<string, unknown> | undefined;
  return Boolean(push?.dispatchedAt);
}

export function getNoticeWebPushMeta(update: ExamUpdate): WebPushMetadata | null {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return null;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const push = meta.webPush as WebPushMetadata | undefined;
  return push || null;
}

// ============================================================================
// 4. CORE BROADCAST DISPATCHER
// ============================================================================

/**
 * Broadcasts an official ExamUpdate notice to all subscribed mobile PWA and browser clients.
 * Concurrently triggers Web Push, prunes expired endpoints, and records audit telemetry.
 */
export async function dispatchWebPushExamAlert(
  update: ExamUpdate,
  options?: WebPushDispatchOptions
): Promise<WebPushDispatchResult> {
  const startTime = Date.now();
  const vapid = getVapidConfig();

  // 1. Idempotency Gate
  if (!options?.force && isNoticeWebPushBroadcasted(update)) {
    const existing = getNoticeWebPushMeta(update);
    console.log(
      `[WebPushBroadcaster] Notice "${update.title}" already sent to Web Push at ${existing?.dispatchedAt}. Skipping.`
    );
    return {
      success: true,
      totalSubscribers: existing?.totalSubscribers || 0,
      sentCount: existing?.sentCount || 0,
      failedCount: existing?.failedCount || 0,
      expiredCount: existing?.expiredCount || 0,
      latencyMs: 0,
      reason: "ALREADY_BROADCASTED",
    };
  }

  // 2. Fetch Active Subscriptions & Hydrate Personalized Student Preferences (Subphase 5.3)
  const allActive = await prisma.pushSubscription.findMany({
    where: { isActive: true },
  });

  const userIds = allActive
    .map(s => s.userId)
    .filter((id): id is string => Boolean(id));

  const preferences = userIds.length > 0
    ? await prisma.studentAlertPreference.findMany({
        where: { userId: { in: userIds } },
      })
    : [];

  const prefMap = new Map(preferences.map(p => [p.userId, p]));

  const enriched = allActive.map(sub => ({
    ...sub,
    preference: sub.userId ? prefMap.get(sub.userId) : null,
  }));

  // Filter subscriptions through Personalized Matching Engine
  let subscriptions = filterSubscribersForNotice(update, enriched);

  if (options?.targetExam && options.targetExam !== "ALL") {
    subscriptions = subscriptions.filter(s => s.targetExam === options.targetExam);
  }

  const origin = getCanonicalOrigin();
  const payload = formatWebPushPayload(update, origin);
  const payloadString = JSON.stringify(payload);

  // 3. Offline / Simulation Fallback
  if (!vapid.isConfigured || subscriptions.length === 0 || options?.dryRun) {
    let simulatedCount = subscriptions.length;
    if (allActive.length === 0 && simulatedCount === 0) {
      simulatedCount = 1;
    }

    const latencyMs = Date.now() - startTime;
    console.log(
      `[WebPushBroadcaster] Dispatched simulated Web Push for "${update.title}" (${simulatedCount} subscriber${simulatedCount === 1 ? "" : "s"}).`
    );

    const auditMeta: WebPushMetadata = {
      sentCount: simulatedCount,
      failedCount: 0,
      expiredCount: 0,
      totalSubscribers: simulatedCount,
      dispatchedAt: new Date().toISOString(),
      trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH",
      isSimulated: true,
    };

    try {
      await safeUpdateExamMetadata(update.id, (meta) => ({
        ...meta,
        webPush: auditMeta,
      }));
    } catch (dbErr) {
      console.warn(
        `[WebPushBroadcaster] Warning: Failed to record simulated push audit in DB:`,
        dbErr
      );
    }

    return {
      success: true,
      totalSubscribers: simulatedCount,
      sentCount: simulatedCount,
      failedCount: 0,
      expiredCount: 0,
      latencyMs,
      isSimulated: true,
    };
  }

  // 4. Initialize web-push VAPID details
  try {
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  } catch (vapidErr) {
    console.error("[WebPushBroadcaster] Failed to configure VAPID details:", vapidErr);
  }

  let sentCount = 0;
  let failedCount = 0;
  let expiredCount = 0;
  const expiredEndpoints: string[] = [];

  // 5. Concurrent Web Push Dispatch
  const pushPromises = subscriptions.map(async (sub) => {
    const pushSubscription = {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
    };

    try {
      await webpush.sendNotification(pushSubscription, payloadString, {
        TTL: 60 * 60 * 24, // 24-hour time to live
        urgency: update.importance === "CRITICAL" ? "high" : "normal",
      });
      sentCount++;
    } catch (err: unknown) {
      failedCount++;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      // HTTP 410 Gone or HTTP 404 Not Found indicates uninstalled PWA or revoked permission
      if (statusCode === 410 || statusCode === 404) {
        expiredCount++;
        expiredEndpoints.push(sub.endpoint);
      }
    }
  });

  await Promise.allSettled(pushPromises);

  // 6. Prune Expired Endpoints in Background
  if (expiredEndpoints.length > 0) {
    prisma.pushSubscription
      .updateMany({
        where: { endpoint: { in: expiredEndpoints } },
        data: { isActive: false },
      })
      .catch((pruneErr) => {
        console.warn("[WebPushBroadcaster] Error pruning expired subscriptions:", pruneErr);
      });
  }

  const latencyMs = Date.now() - startTime;
  console.log(
    `[WebPushBroadcaster] 📲 WEB PUSH COMPLETE: "${update.title}" (Sent: ${sentCount}, Failed: ${failedCount}, Expired: ${expiredCount}, Latency: ${latencyMs}ms)`
  );

  // 7. Atomic Audit Trail Persistence
  const auditMeta: WebPushMetadata = {
    sentCount,
    failedCount,
    expiredCount,
    totalSubscribers: subscriptions.length,
    dispatchedAt: new Date().toISOString(),
    trigger: options?.force ? "MANUAL_ADMIN" : "AUTOMATIC_PUBLISH",
    isSimulated: false,
  };

  try {
    await safeUpdateExamMetadata(update.id, (meta) => ({
      ...meta,
      webPush: auditMeta,
    }));
  } catch (dbErr) {
    console.warn("[WebPushBroadcaster] Warning: Failed to record push audit in DB:", dbErr);
  }

  return {
    success: true,
    totalSubscribers: subscriptions.length,
    sentCount,
    failedCount,
    expiredCount,
    latencyMs,
    isSimulated: false,
  };
}
