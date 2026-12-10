import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";

export type AiEndpointType =
  | "TUTOR"
  | "EXPLAIN_PYQ"
  | "PYQ_TRANSLATE"
  | "ANALYST"
  | "STUDY_PLAN"
  | "SARVAM_STT"
  | "SARVAM_TTS";

export interface AiActor {
  userId: string;
  isGuest: boolean;
  email: string;
  name: string;
}

export interface AiQuotaStatus {
  allowed: boolean;
  usedToday: number;
  dailyLimit: number;
  remaining: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const GUEST_DAILY_LIMIT = 30;
const AUTH_DAILY_LIMIT = 80;
const TRANSLATE_DAILY_LIMIT_GUEST = 300;
const TRANSLATE_DAILY_LIMIT_AUTH = 800;
const SPEECH_DAILY_LIMIT_GUEST = 45;
const SPEECH_DAILY_LIMIT_AUTH = 90;

// Warm-instance RAM caches to eliminate redundant Supabase Auth & Prisma round-trips (0 bytes DB overhead)
const verifiedActorUserMap = new Map<string, string>();
const rollingQuotaCache = new Map<
  string,
  { usedToday: number; expiresAt: number }
>();
const QUOTA_CACHE_TTL_MS = 20_000;

function hasSupabaseSessionCookie(req?: Request): boolean {
  if (!req) return true; // Conservative fallback when `req` is omitted (e.g. Server Actions)
  const cookieHeader = req.headers.get("cookie") || "";
  if (!cookieHeader) return false;
  return /\bsb-[a-z0-9_-]+-auth-token/i.test(cookieHeader);
}

function deriveDeterministicUuidFromSeed(seed: string): string {
  const hash = crypto.createHash("sha256").update(seed).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * Resolves the authoritative student identity:
 * 1. Verified Supabase session user first.
 * 2. Isolated per-device guest UUID (`x-guest-uid` header or `guestId` param).
 * 3. Deterministic IP-based fallback UUID for headless API tests.
 */
export async function resolveAiActor(
  req?: Request,
  explicitGuestId?: string | null
): Promise<AiActor> {
  // Fast-path: skip 350ms external Supabase Auth round-trip when request carries zero `sb-*-auth-token` cookies
  if (hasSupabaseSessionCookie(req)) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user?.id) {
        return {
          userId: user.id,
          isGuest: false,
          email: user.email || `user-${user.id}@prepplatform.local`,
          name:
            (user.user_metadata?.full_name as string) ||
            (user.user_metadata?.name as string) ||
            user.email?.split("@")[0] ||
            "Student",
        };
      }
    } catch {
      // Proceed to guest resolution
    }
  }

  const headerGuestId = req?.headers.get("x-guest-uid")?.trim() || "";
  const candidate = (explicitGuestId || headerGuestId || "").trim();

  if (UUID_REGEX.test(candidate)) {
    return {
      userId: candidate.toLowerCase(),
      isGuest: true,
      email: `guest-${candidate.toLowerCase()}@guest.prepplatform.local`,
      name: "Guest Aspirant",
    };
  }

  const ip =
    req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req?.headers.get("x-real-ip")?.trim() ||
    "anonymous-device";
  const fallbackUuid = deriveDeterministicUuidFromSeed(`pp-guest:${ip}`);

  return {
    userId: fallbackUuid,
    isGuest: true,
    email: `guest-${fallbackUuid}@guest.prepplatform.local`,
    name: "Guest Aspirant",
  };
}

/**
 * Ensures a matching `User` row exists in PostgreSQL before inserting
 * `AiConversation` or `StudyPlan` foreign-key records.
 */
export async function ensureActorUserRow(
  actor: AiActor,
  targetExam?: string
): Promise<string> {
  const cachedDbId = verifiedActorUserMap.get(actor.userId);
  if (cachedDbId) return cachedDbId;

  const remember = (resolvedId: string) => {
    if (verifiedActorUserMap.size >= 600) {
      const oldest = verifiedActorUserMap.keys().next().value;
      if (oldest) verifiedActorUserMap.delete(oldest);
    }
    verifiedActorUserMap.set(actor.userId, resolvedId);
    return resolvedId;
  };

  const existingById = await prisma.user.findUnique({
    where: { id: actor.userId },
    select: { id: true },
  });
  if (existingById) return remember(existingById.id);

  const existingByEmail = await prisma.user.findUnique({
    where: { email: actor.email },
    select: { id: true },
  });
  if (existingByEmail) return remember(existingByEmail.id);

  const created = await prisma.user.create({
    data: {
      id: actor.userId,
      email: actor.email,
      name: actor.name,
      targetExam: targetExam || "SSC CGL (Tier 1)",
    },
    select: { id: true },
  });

  return remember(created.id);
}

/**
 * Checks daily rolling 24-hour AI usage quota in `AiUsageLog` (with 20s warm RAM cache).
 */
export async function checkAiQuota(actor: AiActor): Promise<AiQuotaStatus> {
  const dailyLimit = actor.isGuest ? GUEST_DAILY_LIMIT : AUTH_DAILY_LIMIT;
  const qKey = `core:${actor.userId}`;
  const hit = rollingQuotaCache.get(qKey);
  if (hit && hit.expiresAt > Date.now()) {
    const remaining = Math.max(0, dailyLimit - hit.usedToday);
    return {
      allowed: hit.usedToday < dailyLimit,
      usedToday: hit.usedToday,
      dailyLimit,
      remaining,
    };
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usedToday = await prisma.aiUsageLog.count({
    where: {
      userId: actor.userId,
      status: "SUCCESS",
      endpoint: { notIn: ["SARVAM_TTS", "SARVAM_STT", "PYQ_TRANSLATE"] },
      createdAt: { gte: since },
    },
  });

  rollingQuotaCache.set(qKey, {
    usedToday,
    expiresAt: Date.now() + QUOTA_CACHE_TTL_MS,
  });

  const remaining = Math.max(0, dailyLimit - usedToday);
  return {
    allowed: usedToday < dailyLimit,
    usedToday,
    dailyLimit,
    remaining,
  };
}

/**
 * Separate lightweight rolling 24-hour quota for on-demand PYQ question translation
 * so reading 50-100 bilingual questions never consumes the student's 30/day AI Tutor cap.
 */
export async function checkVernacularQuestionQuota(
  actor: AiActor
): Promise<AiQuotaStatus> {
  const dailyLimit = actor.isGuest
    ? TRANSLATE_DAILY_LIMIT_GUEST
    : TRANSLATE_DAILY_LIMIT_AUTH;
  const qKey = `trans:${actor.userId}`;
  const hit = rollingQuotaCache.get(qKey);
  if (hit && hit.expiresAt > Date.now()) {
    const remaining = Math.max(0, dailyLimit - hit.usedToday);
    return {
      allowed: hit.usedToday < dailyLimit,
      usedToday: hit.usedToday,
      dailyLimit,
      remaining,
    };
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usedToday = await prisma.aiUsageLog.count({
    where: {
      userId: actor.userId,
      status: "SUCCESS",
      endpoint: "PYQ_TRANSLATE",
      createdAt: { gte: since },
    },
  });

  rollingQuotaCache.set(qKey, {
    usedToday,
    expiresAt: Date.now() + QUOTA_CACHE_TTL_MS,
  });

  const remaining = Math.max(0, dailyLimit - usedToday);
  return {
    allowed: usedToday < dailyLimit,
    usedToday,
    dailyLimit,
    remaining,
  };
}

/**
 * Checks daily rolling 24-hour speech API quota (STT/TTS) to prevent audio-bot billing drain.
 */
export async function checkSpeechQuota(
  actor: AiActor,
  endpoint: "SARVAM_STT" | "SARVAM_TTS"
): Promise<AiQuotaStatus> {
  const dailyLimit = actor.isGuest
    ? SPEECH_DAILY_LIMIT_GUEST
    : SPEECH_DAILY_LIMIT_AUTH;
  const qKey = `speech:${endpoint}:${actor.userId}`;
  const hit = rollingQuotaCache.get(qKey);
  if (hit && hit.expiresAt > Date.now()) {
    const remaining = Math.max(0, dailyLimit - hit.usedToday);
    return {
      allowed: hit.usedToday < dailyLimit,
      usedToday: hit.usedToday,
      dailyLimit,
      remaining,
    };
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usedToday = await prisma.aiUsageLog.count({
    where: {
      userId: actor.userId,
      status: "SUCCESS",
      endpoint,
      createdAt: { gte: since },
    },
  });

  rollingQuotaCache.set(qKey, {
    usedToday,
    expiresAt: Date.now() + QUOTA_CACHE_TTL_MS,
  });

  const remaining = Math.max(0, dailyLimit - usedToday);
  return {
    allowed: usedToday < dailyLimit,
    usedToday,
    dailyLimit,
    remaining,
  };
}

export async function recordAiUsage(params: {
  userId: string;
  endpoint: AiEndpointType;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  status?: "SUCCESS" | "ERROR" | "RATE_LIMITED";
}): Promise<void> {
  if ((params.status || "SUCCESS") === "SUCCESS") {
    const qKey =
      params.endpoint === "PYQ_TRANSLATE"
        ? `trans:${params.userId}`
        : params.endpoint === "SARVAM_TTS" || params.endpoint === "SARVAM_STT"
        ? `speech:${params.endpoint}:${params.userId}`
        : `core:${params.userId}`;
    const hit = rollingQuotaCache.get(qKey);
    if (hit && hit.expiresAt > Date.now()) {
      hit.usedToday += 1;
    }
  }

  try {
    await prisma.aiUsageLog.create({
      data: {
        userId: params.userId,
        endpoint: params.endpoint,
        model: params.model,
        inputTokens: params.inputTokens || 0,
        outputTokens: params.outputTokens || 0,
        latencyMs: params.latencyMs || 0,
        status: params.status || "SUCCESS",
      },
    });
  } catch (err) {
    console.warn("[AiUsageLog] Failed to record usage:", err);
  }
}
