// ============================================================================
// FILE: src/lib/sentinel/web-push-formatter.ts
// PURPOSE: Browser-safe formatting functions and VAPID configuration helpers
//          for PWA Web Push lockscreen notifications (Subphase 5.1).
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import { WebPushPayload } from "./web-push-types";
import { getCanonicalOrigin } from "./schema-markup";

// ============================================================================
// 1. VAPID CONFIGURATION
// ============================================================================

export function getVapidConfig() {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    "BJAC7HNrdqBsfrrNeUlDVemc14dyL3CVN90Qb84f460FpgwzZ3a4zW8OHz4xC8OK3Hz6rPoCdp-yBB3D3AbuTn4";
  const privateKey =
    process.env.VAPID_PRIVATE_KEY ||
    "9vnaoONMM5Kf2XHxxh2mXs4-Hs2ZhmcEIcd8aKgrz9I";
  const subject = process.env.VAPID_SUBJECT || "mailto:support@prepplatform.in";

  const isConfigured = Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
  );

  return { publicKey, privateKey, subject, isConfigured };
}

// ============================================================================
// 2. PAYLOAD FORMATTER
// ============================================================================

/**
 * Formats an official ExamUpdate into an urgent, high-converting mobile Web Push payload.
 */
export function formatWebPushPayload(
  update: ExamUpdate,
  origin: string = getCanonicalOrigin()
): WebPushPayload {
  const isResult = update.updateType === "RESULT";
  const isAdmitCard = update.updateType === "ADMIT_CARD";

  // Construct mobile lockscreen header title
  let title = `🚨 Official Notice: ${update.examName}`;
  if (isAdmitCard) {
    title = `🎫 Admit Card OUT: ${update.examName}`;
  } else if (isResult) {
    title = `🏆 Result Declared: ${update.examName}`;
  } else if (update.updateType === "EXAM_DATE") {
    title = `📅 Exam Schedule: ${update.examName}`;
  } else if (update.updateType === "APPLICATION_FORM") {
    title = `📝 Application Active: ${update.examName}`;
  }

  // Lockscreen summary (clean 120-140 chars)
  const rawBody = update.summaryEn.trim();
  const body =
    rawBody.length > 140 ? `${rawBody.substring(0, 137)}...` : rawBody;

  // Determine deep link URL
  const targetUrl = isResult
    ? `${origin}/updates/${update.id}/check`
    : `${origin}/updates/${update.id}`;

  const payload: WebPushPayload = {
    title,
    body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
    tag: `notice-${update.id}`,
    data: {
      noticeId: update.id,
      url: targetUrl,
      examName: update.examName,
      updateType: update.updateType,
      isResult,
      isAdmitCard,
    },
  };

  if (isResult) {
    payload.actions = [
      { action: "check_roll", title: "🔍 Check Roll No" },
      { action: "open_notice", title: "View Notice" },
    ];
  } else if (isAdmitCard) {
    payload.actions = [
      { action: "download_pdf", title: "📥 Download Admit Card" },
      { action: "open_notice", title: "View Notice" },
    ];
  } else {
    payload.actions = [
      { action: "open_notice", title: "⚡ View Circular" },
    ];
  }

  return payload;
}

/**
 * Standard RFC base64 string to Uint8Array converter required for W3C PushManager.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData =
    typeof window !== "undefined"
      ? window.atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
