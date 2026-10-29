// ============================================================================
// FILE: src/lib/sentinel/web-push-types.ts
// PURPOSE: Type definitions for PWA Web Push Notifications (Subphase 5.1).
//          Covers W3C PushSubscription schema, VAPID configurations, notification
//          payloads, dispatch results, and audit trails.
// ============================================================================

export interface WebPushAction {
  action: string;
  title: string;
  icon?: string;
}

export interface WebPushData {
  noticeId: string;
  url: string;
  examName: string;
  updateType: string;
  isResult?: boolean;
  isAdmitCard?: boolean;
}

export interface WebPushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  image?: string;
  tag?: string;
  data: WebPushData;
  actions?: WebPushAction[];
}

export interface WebPushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  targetExam?: string;
  userId?: string;
  userAgent?: string;
}

export interface WebPushDispatchResult {
  success: boolean;
  totalSubscribers: number;
  sentCount: number;
  failedCount: number;
  expiredCount: number;
  latencyMs: number;
  isSimulated?: boolean;
  error?: string;
  reason?: string;
}

export interface WebPushMetadata {
  sentCount: number;
  failedCount: number;
  expiredCount: number;
  totalSubscribers: number;
  dispatchedAt: string;
  trigger?: "AUTOMATIC_PUBLISH" | "MANUAL_ADMIN";
  isSimulated?: boolean;
}

export interface WebPushDispatchOptions {
  force?: boolean;
  targetExam?: string;
  dryRun?: boolean;
}
