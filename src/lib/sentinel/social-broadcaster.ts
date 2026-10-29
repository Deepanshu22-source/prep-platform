// ============================================================================
// FILE: src/lib/sentinel/social-broadcaster.ts
// PURPOSE: Automated broadcast engine for X (Twitter) API v2 and student
//          Reddit communities with idempotency tracking and simulation fallbacks.
// ============================================================================

import { ExamUpdate } from "@prisma/client";
import {
  SocialBroadcastResult,
  SocialBroadcastMetadata
} from "./social-types";
import {
  formatTwitterMicroPost,
  formatRedditPost
} from "./social-formatter";
import { safeUpdateExamMetadata } from "./metadata-queue";

// ============================================================================
// METADATA HELPERS
// ============================================================================

export function getNoticeSocialMeta(
  update: ExamUpdate
): SocialBroadcastMetadata | undefined {
  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;
  return meta.socialBroadcast as SocialBroadcastMetadata | undefined;
}

export function isNoticeSocialBroadcasted(
  update: ExamUpdate
): { twitter: boolean; reddit: boolean } {
  const socialMeta = getNoticeSocialMeta(update);
  return {
    twitter: Boolean(socialMeta?.twitter?.tweetId),
    reddit: Boolean(socialMeta?.reddit?.redditPostId)
  };
}

// ============================================================================
// 1. TWITTER (X) BROADCASTER
// ============================================================================

/**
 * Dispatches a 280-character micro-announcement to X (Twitter).
 * Uses Twitter API v2 if keys are present; falls back to simulation mode with
 * 1-tap Web Intent link if keys are absent.
 */
export async function broadcastExamNoticeToTwitter(
  update: ExamUpdate,
  options?: { force?: boolean }
): Promise<SocialBroadcastResult> {
  const broadcastedAt = new Date().toISOString();
  const existingMeta = getNoticeSocialMeta(update);

  if (!options?.force && existingMeta?.twitter?.tweetId) {
    return {
      platform: "TWITTER",
      status: "SKIPPED",
      postId: existingMeta.twitter.tweetId,
      postUrl: existingMeta.twitter.tweetUrl,
      broadcastedAt: existingMeta.twitter.broadcastedAt,
      reason: "Notice already broadcasted to Twitter (use force=true to re-broadcast)"
    };
  }

  const payload = formatTwitterMicroPost(update);

  const apiKey = process.env.TWITTER_API_KEY;
  const apiSecret = process.env.TWITTER_API_SECRET;
  const accessToken = process.env.TWITTER_ACCESS_TOKEN;
  const accessSecret = process.env.TWITTER_ACCESS_SECRET;

  const hasTwitterCreds = Boolean(apiKey && apiSecret && accessToken && accessSecret);

  if (!hasTwitterCreds) {
    const mockTweetId = `sim_${Date.now()}`;
    const mockTweetUrl = `https://x.com/PrepPlatform/status/${mockTweetId}`;

    console.log(`[Twitter Broadcaster] Credentials not set in .env. Generated simulated post:`);
    console.log(`  ↳ Character Count: ${payload.characterCount}/280`);
    console.log(`  ↳ Web Intent: ${payload.intentUrl}`);

    // Persist simulated broadcast to avoid repeat spam in local dev
    await persistSocialBroadcastMeta(update.id, {
      twitter: {
        tweetId: mockTweetId,
        tweetUrl: mockTweetUrl,
        broadcastedAt,
        isSimulated: true
      }
    });

    return {
      platform: "TWITTER",
      status: "SIMULATED",
      postId: mockTweetId,
      postUrl: mockTweetUrl,
      intentUrl: payload.intentUrl,
      broadcastedAt,
      reason: "Twitter API credentials not set. Simulated broadcast generated with 1-tap intent link."
    };
  }

  // Live dispatch via Twitter API v2
  try {
    // Twitter API v2 POST /2/tweets endpoint with OAuth Bearer / v1 headers
    const res = await fetch("https://api.twitter.com/2/tweets", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.TWITTER_BEARER_TOKEN || accessToken}`
      },
      body: JSON.stringify({ text: payload.text })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(`Twitter API returned HTTP ${res.status}: ${JSON.stringify(data)}`);
    }

    const tweetId = data?.data?.id || `tw_${Date.now()}`;
    const tweetUrl = `https://x.com/i/status/${tweetId}`;

    console.log(`[Twitter Broadcaster] 🚀 Tweet published successfully: ${tweetUrl}`);

    await persistSocialBroadcastMeta(update.id, {
      twitter: {
        tweetId,
        tweetUrl,
        broadcastedAt,
        isSimulated: false
      }
    });

    return {
      platform: "TWITTER",
      status: "SENT",
      postId: tweetId,
      postUrl: tweetUrl,
      intentUrl: payload.intentUrl,
      broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Twitter Broadcaster] Failed to dispatch tweet:`, err);
    return {
      platform: "TWITTER",
      status: "FAILED",
      intentUrl: payload.intentUrl,
      broadcastedAt,
      error: msg
    };
  }
}

// ============================================================================
// 2. REDDIT STUDENT COMMUNITY BROADCASTER
// ============================================================================

/**
 * Dispatches a rich Markdown post to targeted student subreddits.
 * Uses Reddit OAuth API if keys are present; falls back to simulation mode with
 * 1-tap Reddit Submit link if keys are absent.
 */
export async function broadcastExamNoticeToReddit(
  update: ExamUpdate,
  options?: { force?: boolean }
): Promise<SocialBroadcastResult> {
  const broadcastedAt = new Date().toISOString();
  const existingMeta = getNoticeSocialMeta(update);

  if (!options?.force && existingMeta?.reddit?.redditPostId) {
    return {
      platform: "REDDIT",
      status: "SKIPPED",
      postId: existingMeta.reddit.redditPostId,
      postUrl: existingMeta.reddit.redditUrl,
      targetSubreddit: existingMeta.reddit.subreddit,
      broadcastedAt: existingMeta.reddit.broadcastedAt,
      reason: "Notice already broadcasted to Reddit (use force=true to re-broadcast)"
    };
  }

  const payload = formatRedditPost(update);

  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  const username = process.env.REDDIT_USERNAME;
  const password = process.env.REDDIT_PASSWORD;

  const hasRedditCreds = Boolean(clientId && clientSecret && username && password);

  if (!hasRedditCreds) {
    const mockPostId = `sim_rd_${Date.now()}`;
    const cleanSub = payload.subreddit.replace(/^r\//, "");
    const mockPostUrl = `https://reddit.com/r/${cleanSub}/comments/${mockPostId}`;

    console.log(`[Reddit Broadcaster] Credentials not set in .env. Generated simulated post:`);
    console.log(`  ↳ Target Subreddit: ${payload.subreddit}`);
    console.log(`  ↳ Reddit Submit Link: ${payload.intentUrl}`);

    await persistSocialBroadcastMeta(update.id, {
      reddit: {
        redditPostId: mockPostId,
        redditUrl: mockPostUrl,
        subreddit: payload.subreddit,
        broadcastedAt,
        isSimulated: true
      }
    });

    return {
      platform: "REDDIT",
      status: "SIMULATED",
      postId: mockPostId,
      postUrl: mockPostUrl,
      targetSubreddit: payload.subreddit,
      intentUrl: payload.intentUrl,
      broadcastedAt,
      reason: "Reddit API credentials not set. Simulated broadcast generated with 1-tap submit link."
    };
  }

  // Live dispatch via Reddit OAuth API
  try {
    // 1. Obtain Reddit OAuth access token
    const tokenRes = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "PrepPlatformSentinel/1.0"
      },
      body: `grant_type=password&username=${encodeURIComponent(username || "")}&password=${encodeURIComponent(
        password || ""
      )}`
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(`Reddit Auth failed: ${JSON.stringify(tokenData)}`);
    }

    const cleanSub = payload.subreddit.replace(/^r\//, "");

    // 2. Submit post
    const submitRes = await fetch("https://oauth.reddit.com/api/submit", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "PrepPlatformSentinel/1.0"
      },
      body: `sr=${encodeURIComponent(cleanSub)}&kind=self&title=${encodeURIComponent(
        payload.title
      )}&text=${encodeURIComponent(payload.markdownBody)}`
    });

    const submitData = await submitRes.json();
    if (!submitRes.ok || submitData.json?.errors?.length > 0) {
      throw new Error(`Reddit Submission failed: ${JSON.stringify(submitData)}`);
    }

    const postId = submitData.json?.data?.id || `rd_${Date.now()}`;
    const postUrl = submitData.json?.data?.url || `https://reddit.com/r/${cleanSub}/comments/${postId}`;

    console.log(`[Reddit Broadcaster] 🚀 Reddit post published to ${payload.subreddit}: ${postUrl}`);

    await persistSocialBroadcastMeta(update.id, {
      reddit: {
        redditPostId: postId,
        redditUrl: postUrl,
        subreddit: payload.subreddit,
        broadcastedAt,
        isSimulated: false
      }
    });

    return {
      platform: "REDDIT",
      status: "SENT",
      postId,
      postUrl,
      targetSubreddit: payload.subreddit,
      intentUrl: payload.intentUrl,
      broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Reddit Broadcaster] Failed to dispatch post:`, err);
    return {
      platform: "REDDIT",
      status: "FAILED",
      targetSubreddit: payload.subreddit,
      intentUrl: payload.intentUrl,
      broadcastedAt,
      error: msg
    };
  }
}

// ============================================================================
// 3. PARALLEL DUAL-CHANNEL BROADCASTER
// ============================================================================

/**
 * Dispatches an official notice simultaneously to Twitter and Reddit.
 */
export async function broadcastSocialChannels(
  update: ExamUpdate,
  options?: { force?: boolean }
): Promise<{
  twitter: SocialBroadcastResult;
  reddit: SocialBroadcastResult;
}> {
  const [twitterResult, redditResult] = await Promise.all([
    broadcastExamNoticeToTwitter(update, options),
    broadcastExamNoticeToReddit(update, options)
  ]);

  return {
    twitter: twitterResult,
    reddit: redditResult
  };
}

// ============================================================================
// INTERNAL DB PERSISTENCE
// ============================================================================

async function persistSocialBroadcastMeta(
  id: string,
  partialMeta: Partial<SocialBroadcastMetadata>
): Promise<void> {
  await safeUpdateExamMetadata(id, (baseMeta) => {
    const currentSocial = (baseMeta.socialBroadcast && typeof baseMeta.socialBroadcast === "object"
      ? baseMeta.socialBroadcast
      : {}) as Record<string, unknown>;

    const mergedSocial: SocialBroadcastMetadata = {
      ...currentSocial,
      ...(partialMeta.twitter ? { twitter: partialMeta.twitter } : {}),
      ...(partialMeta.reddit ? { reddit: partialMeta.reddit } : {})
    };

    return {
      ...baseMeta,
      socialBroadcast: mergedSocial
    };
  });
}
