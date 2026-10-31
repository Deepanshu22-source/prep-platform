"use server";

// ============================================================================
// FILE: src/actions/examUpdates.ts
// PURPOSE: Server Actions for managing Live Exam Updates in the Admin Portal
//          and querying published updates on the client.
// ============================================================================

import {
  publishNotice,
  discardNotice,
  getPendingNotices,
  getLiveNotices,
  QueryUpdatesOptions
} from "@/lib/sentinel/publisher";
import { runSentinelPipeline } from "@/lib/sentinel/pipeline";
import {
  inspectAndSaveExamUpdate,
  extractAndSaveCutoffs,
  extractAndSaveSyllabusDiff
} from "@/lib/sentinel/pdf-deep-inspector";
import {
  mirrorExamPdf,
  batchMirrorExamPdfs
} from "@/lib/sentinel/pdf-mirror";
import {
  broadcastExamNoticeToChannel,
  isNoticeBroadcasted,
  getNoticeBroadcastMeta
} from "@/lib/sentinel/telegram-broadcaster";
import { formatTelegramBroadcastMessage } from "@/lib/sentinel/telegram-formatter";
import {
  broadcastExamNoticeToWhatsApp,
  isNoticeWhatsAppBroadcasted,
  getNoticeWhatsAppBroadcastMeta
} from "@/lib/sentinel/whatsapp-broadcaster";
import {
  formatWhatsAppBroadcastMessage,
  getWhatsAppShareUrl
} from "@/lib/sentinel/whatsapp-formatter";
import {
  broadcastExamNoticeToTwitter,
  broadcastExamNoticeToReddit,
  broadcastSocialChannels,
  getNoticeSocialMeta,
  isNoticeSocialBroadcasted
} from "@/lib/sentinel/social-broadcaster";
import {
  formatTwitterMicroPost,
  formatRedditPost
} from "@/lib/sentinel/social-formatter";
import {
  extractRollNumbersFromText,
  searchRollNumberInExamUpdate
} from "@/lib/sentinel/roll-number-indexer";
import {
  dispatchRealtimeExamAlert,
  isNoticeRealtimeBroadcasted,
  getNoticeRealtimeMeta
} from "@/lib/sentinel/realtime-broadcaster";
import {
  syncExamUpdateToSeoLandingPage,
  isNoticeSeoSynced,
  getNoticeSeoSyncMeta,
  findMatchingSeoLandingPage
} from "@/lib/sentinel/seo-sync";
import { SeoSyncResult } from "@/lib/sentinel/seo-sync-types";
import {
  purgeEdgeCachesForNotice,
  isNoticeEdgePurged,
  getNoticeEdgePurgeMeta
} from "@/lib/sentinel/edge-invalidation";
import { EdgePurgeResult, EdgePurgeMetadata } from "@/lib/sentinel/edge-invalidation-types";
import {
  dispatchWebPushExamAlert,
  isNoticeWebPushBroadcasted,
  getNoticeWebPushMeta
} from "@/lib/sentinel/web-push-broadcaster";
import {
  WebPushDispatchResult,
  WebPushMetadata,
  WebPushDispatchOptions,
  WebPushSubscriptionData
} from "@/lib/sentinel/web-push-types";
import { prisma } from "@/lib/prisma";
import { UpdateType, UpdateImportance, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  isNoticeMatchingPreference,
  SubscriberPreferenceRule,
} from "@/lib/sentinel/subscription-matcher";
import { computeSlaAnalytics } from "@/lib/sentinel/sla-telemetry";
import { SlaAnalyticsSummary } from "@/lib/sentinel/sla-types";
import { assertAdminSession } from "@/utils/auth";

/**
 * Fetches all notices waiting for approval.
 */
export async function getPendingUpdatesAction() {
  try {
    const pending = await getPendingNotices(50);
    return { success: true, data: pending };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg, data: [] };
  }
}

/**
 * Fetches published live notices for student ticker and updates feeds.
 */
export async function getLiveUpdatesAction(options: QueryUpdatesOptions = {}) {
  try {
    const live = await getLiveNotices(options);
    return { success: true, data: live };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg, data: [] };
  }
}

/**
 * Fetches stream-scoped updates strictly matching the student's target exam.
 * E.g., if targetExam is SSC CGL -> only SSC notices.
 * If RRB NTPC -> only Railway notices.
 */
export async function getExamScopedUpdatesAction(targetExam?: string, limit: number = 5) {
  try {
    const raw = (targetExam || "").toLowerCase();
    let streamLabel = "Target Exam";
    const orConditions: Prisma.ExamUpdateWhereInput[] = [];

    if (raw.includes("ssc") || raw.includes("cgl") || raw.includes("chsl") || raw.includes("mts") || raw.includes("gd")) {
      streamLabel = "Staff Selection Commission (SSC)";
      orConditions.push(
        { category: { contains: "SSC", mode: "insensitive" } },
        { category: { contains: "Staff Selection", mode: "insensitive" } },
        { examName: { contains: "SSC", mode: "insensitive" } }
      );
    } else if (raw.includes("rrb") || raw.includes("railway") || raw.includes("ntpc") || raw.includes("alp") || raw.includes("group d")) {
      streamLabel = "Railways (RRB)";
      orConditions.push(
        { category: { contains: "Railway", mode: "insensitive" } },
        { category: { contains: "RRB", mode: "insensitive" } },
        { examName: { contains: "RRB", mode: "insensitive" } },
        { examName: { contains: "NTPC", mode: "insensitive" } }
      );
    } else if (raw.includes("neet") || raw.includes("medical") || raw.includes("nursing") || raw.includes("aiims")) {
      streamLabel = "Medical Entrance (NEET)";
      orConditions.push(
        { category: { contains: "Medical", mode: "insensitive" } },
        { examName: { contains: "NEET", mode: "insensitive" } },
        { examName: { contains: "AIIMS", mode: "insensitive" } }
      );
    } else if (raw.includes("jee") || raw.includes("engineering") || raw.includes("bitsat") || raw.includes("iit")) {
      streamLabel = "Engineering Entrance (JEE)";
      orConditions.push(
        { category: { contains: "Engineering", mode: "insensitive" } },
        { examName: { contains: "JEE", mode: "insensitive" } }
      );
    } else if (raw.includes("bank") || raw.includes("ibps") || raw.includes("sbi") || raw.includes("clerk") || raw.includes("po")) {
      streamLabel = "Banking & Insurance";
      orConditions.push(
        { category: { contains: "Bank", mode: "insensitive" } },
        { examName: { contains: "IBPS", mode: "insensitive" } },
        { examName: { contains: "SBI", mode: "insensitive" } }
      );
    } else if (raw.includes("cbse") || raw.includes("board") || raw.includes("10th") || raw.includes("12th")) {
      streamLabel = "School Boards (CBSE)";
      orConditions.push(
        { category: { contains: "Board", mode: "insensitive" } },
        { examName: { contains: "CBSE", mode: "insensitive" } }
      );
    } else if (raw.includes("nda") || raw.includes("cds") || raw.includes("defence")) {
      streamLabel = "Defence Services (UPSC)";
      orConditions.push(
        { category: { contains: "Defence", mode: "insensitive" } },
        { examName: { contains: "NDA", mode: "insensitive" } },
        { examName: { contains: "CDS", mode: "insensitive" } }
      );
    } else if (raw.includes("upsc") || raw.includes("civil") || raw.includes("cse")) {
      streamLabel = "Civil Services (UPSC)";
      orConditions.push(
        { category: { contains: "Civil", mode: "insensitive" } },
        { examName: { contains: "UPSC", mode: "insensitive" } }
      );
    }

    const where: Prisma.ExamUpdateWhereInput = {
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
      ...(orConditions.length > 0 ? { OR: orConditions } : {})
    };

    const updates = await prisma.examUpdate.findMany({
      where,
      orderBy: [
        { publishedAt: "desc" },
        { detectedAt: "desc" }
      ],
      take: limit
    });

    return {
      success: true,
      data: updates,
      streamLabel
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg, data: [], streamLabel: "Target Exam" };
  }
}

/**
 * Approves a staged notice from the Admin web console.
 */
export async function approveUpdateAction(id: string) {
  try {
    await assertAdminSession();
    const result = await publishNotice(id, "admin:web-console");
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Discards a staged notice from the Admin web console.
 */
export async function discardUpdateAction(id: string) {
  try {
    await assertAdminSession();
    const result = await discardNotice(id, "admin:web-console");
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Manually creates and publishes an exam notice from the Admin portal.
 */
export async function createManualUpdateAction(data: {
  examName: string;
  category: string;
  updateType: UpdateType;
  importance: UpdateImportance;
  title: string;
  summaryEn: string;
  summaryHi?: string;
  officialUrl: string;
}) {
  try {
    await assertAdminSession();
    const created = await prisma.examUpdate.create({
      data: {
        examName: data.examName,
        category: data.category,
        updateType: data.updateType,
        importance: data.importance,
        title: data.title,
        summaryEn: data.summaryEn,
        summaryHi: data.summaryHi || null,
        sourcePortal: "admin.manual",
        officialUrl: data.officialUrl,
        rawTitle: data.title,
        status: "PUBLISHED",
        publishedAt: new Date(),
        approvedBy: "admin:manual-entry"
      }
    });

    return { success: true, data: created };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Triggers an on-demand detection sweep across government portals from the Admin UI.
 */
export async function triggerSentinelSweepAction(targetPortalId?: string) {
  try {
    await assertAdminSession();
    const report = await runSentinelPipeline({
      targetPortalId,
      maxItemsToClassify: 5,
      allowAutoPublish: false
    });
    return { success: true, report };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Triggers deep PDF inspection and Gemini Vision OCR fallback on an official notice circular.
 */
export async function inspectUpdatePdfAction(id: string, forceVisionOcr: boolean = false) {
  try {
    await assertAdminSession();
    const result = await inspectAndSaveExamUpdate(id, { forceVisionOcr });
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, updateId: id, error: msg };
  }
}

/**
 * Extracts category cutoffs from an official exam notice and saves to database.
 */
export async function extractUpdateCutoffsAction(id: string) {
  try {
    await assertAdminSession();
    const result = await extractAndSaveCutoffs(id);
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, updateId: id, error: msg };
  }
}

/**
 * Analyzes syllabus and pattern changes in an official circular notice against database chapters.
 */
export async function generateSyllabusDiffAction(id: string) {
  try {
    await assertAdminSession();
    const result = await extractAndSaveSyllabusDiff(id);
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, updateId: id, error: msg };
  }
}

/**
 * Permanently mirrors an official PDF circular to Supabase Storage CDN (Subphase 2.4 Anti-404).
 */
export async function mirrorExamPdfAction(id: string, forceRemirror: boolean = false) {
  try {
    const result = await mirrorExamPdf(id, undefined, { forceRemirror });
    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, updateId: id, error: msg };
  }
}

/**
 * Scans recent exam updates without a cloud mirror and mirrors their PDFs in batch.
 */
export async function batchMirrorExamPdfsAction(limit: number = 10) {
  try {
    const report = await batchMirrorExamPdfs(limit);
    return { success: true, report };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches an official ExamUpdate notice to the Telegram student broadcast channel (@PrepPlatformAlerts).
 */
export async function broadcastExamNoticeAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const result = await broadcastExamNoticeToChannel(update, { force });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored in non-request contexts
    }

    return {
      success: result.success,
      messageId: result.messageId,
      channel: result.channel,
      reason: result.reason,
      broadcastedAt: result.broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Generates an exact preview of the formatted Telegram Channel post for an ExamUpdate.
 */
export async function previewBroadcastMessageAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const formatted = formatTelegramBroadcastMessage(update);
    const isBroadcasted = isNoticeBroadcasted(update);
    const broadcastMeta = getNoticeBroadcastMeta(update);

    return {
      success: true,
      html: formatted.html,
      inlineKeyboard: formatted.inlineKeyboard,
      isBroadcasted,
      broadcastMeta
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches an official ExamUpdate notice to the WhatsApp student channel / community.
 */
export async function broadcastWhatsAppNoticeAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const result = await broadcastExamNoticeToWhatsApp(update, { force });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored in non-request contexts
    }

    return {
      success: result.success,
      messageId: result.messageId,
      recipient: result.recipient,
      reason: result.reason,
      broadcastedAt: result.broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Generates an exact preview of the WhatsApp Markdown post for an ExamUpdate.
 */
export async function previewWhatsAppMessageAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const markdown = formatWhatsAppBroadcastMessage(update);
    const isBroadcasted = isNoticeWhatsAppBroadcasted(update);
    const broadcastMeta = getNoticeWhatsAppBroadcastMeta(update);

    return {
      success: true,
      markdown,
      isBroadcasted,
      broadcastMeta
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Returns a 1-tap WhatsApp sharing link (`https://api.whatsapp.com/send?text=...`) for students.
 */
export async function getWhatsAppShareUrlAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return { success: false, error: `Notice with ID "${id}" not found.` };
    }

    const shareUrl = getWhatsAppShareUrl(update);
    return { success: true, shareUrl };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Instant qualification check for students entering their roll number.
 */
export async function checkRollNumberAction(updateId: string, rollNumber: string) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id: updateId }
    });

    if (!update) {
      return { success: false, error: `Result notice not found.` };
    }

    const result = searchRollNumberInExamUpdate(update, rollNumber);
    return { success: true, result };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Indexes all roll numbers from an official result notice PDF and persists to database.
 */
export async function indexRollNumbersAction(updateId: string) {
  try {
    const update = await prisma.examUpdate.findUnique({
      where: { id: updateId }
    });

    if (!update) {
      return { success: false, error: `Notice not found.` };
    }

    const text = update.pdfText || update.summaryEn || "";
    const index = extractRollNumbersFromText(text, update.examName);

    const existingMeta =
      update.pdfMetadata && typeof update.pdfMetadata === "object"
        ? (update.pdfMetadata as Record<string, unknown>)
        : {};

    const updated = await prisma.examUpdate.update({
      where: { id: updateId },
      data: {
        pdfMetadata: {
          ...existingMeta,
          rollNumbers: index
        } as unknown as Prisma.InputJsonValue
      }
    });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return {
      success: true,
      totalRollNumbers: index.totalRollNumbers,
      record: updated
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches an official ExamUpdate notice to X (Twitter).
 */
export async function broadcastTwitterAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const result = await broadcastExamNoticeToTwitter(update, { force });
    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return {
      success: result.status === "SENT" || result.status === "SIMULATED",
      status: result.status,
      postId: result.postId,
      postUrl: result.postUrl,
      intentUrl: result.intentUrl,
      reason: result.reason,
      broadcastedAt: result.broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches an official ExamUpdate notice to targeted student Subreddits.
 */
export async function broadcastRedditAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const result = await broadcastExamNoticeToReddit(update, { force });
    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return {
      success: result.status === "SENT" || result.status === "SIMULATED",
      status: result.status,
      postId: result.postId,
      postUrl: result.postUrl,
      targetSubreddit: result.targetSubreddit,
      intentUrl: result.intentUrl,
      reason: result.reason,
      broadcastedAt: result.broadcastedAt
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches simultaneously to both Twitter and Reddit.
 */
export async function broadcastSocialAllAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const result = await broadcastSocialChannels(update, { force });
    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return {
      success: true,
      twitter: result.twitter,
      reddit: result.reddit
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Returns exact formatted previews and 1-tap intent URLs for Twitter & Reddit.
 */
export async function previewSocialPostAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const twitterPayload = formatTwitterMicroPost(update);
    const redditPayload = formatRedditPost(update);
    const socialMeta = getNoticeSocialMeta(update);
    const broadcastStatus = isNoticeSocialBroadcasted(update);

    return {
      success: true,
      twitter: twitterPayload,
      reddit: redditPayload,
      socialMeta,
      broadcastStatus
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Dispatches an official ExamUpdate notice over Supabase Realtime WebSockets to active students.
 */
export async function broadcastRealtimeAction(id: string, force: boolean = false) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const result = await dispatchRealtimeExamAlert(update, { force });
    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return {
      success: result.success,
      status: result.status,
      channel: result.channel,
      event: result.event,
      broadcastedAt: result.broadcastedAt,
      reason: result.reason
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Retrieves the current Realtime WebSocket broadcast audit status for a notice.
 */
export async function getRealtimeAlertStatusAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) return { success: false, error: `Notice with ID "${id}" not found.` };

    const isBroadcasted = isNoticeRealtimeBroadcasted(update);
    const broadcastMeta = getNoticeRealtimeMeta(update);

    return {
      success: true,
      isBroadcasted,
      broadcastMeta
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Automatically or manually synchronizes an ExamUpdate notice to its matching Programmatic SEO Landing Page.
 */
export async function syncNoticeToSeoPageAction(id: string, customSlug?: string): Promise<SeoSyncResult> {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        error: `Notice with ID "${id}" not found.`,
        syncedAt: new Date().toISOString()
      };
    }

    const result = await syncExamUpdateToSeoLandingPage(update, {
      force: true,
      targetSlug: customSlug
    });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/admin/seo");
      if (result.targetSlug) {
        revalidatePath(`/exams/${result.targetSlug}`);
      }
    } catch {
      // Ignored outside request context
    }

    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      syncedAt: new Date().toISOString()
    };
  }
}

/**
 * Retrieves the Programmatic SEO landing page sync status for an ExamUpdate notice.
 */
export async function getNoticeSeoSyncStatusAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        error: `Notice with ID "${id}" not found.`,
        isSynced: false,
        syncMeta: null,
        matchedSlug: null,
        matchedTitle: null
      };
    }

    const isSynced = isNoticeSeoSynced(update);
    const syncMeta = getNoticeSeoSyncMeta(update);
    const matchedLandingPage = await findMatchingSeoLandingPage(update);

    return {
      success: true,
      isSynced,
      syncMeta,
      matchedSlug: matchedLandingPage?.slug ?? null,
      matchedTitle: matchedLandingPage?.title ?? null
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      isSynced: false,
      syncMeta: null,
      matchedSlug: null,
      matchedTitle: null
    };
  }
}

/**
 * Triggers multi-tier edge invalidation (Cloudflare CDN, Vercel Edge, Next.js ISR)
 * for an ExamUpdate notice and its associated landing page.
 */
export async function purgeNoticeEdgeCachesAction(
  id: string,
  customSlug?: string
): Promise<EdgePurgeResult> {
  try {
    await assertAdminSession();
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        purgedAt: new Date().toISOString(),
        totalLatencyMs: 0,
        cloudflare: { status: "FAILED", responseTimeMs: 0, error: `Notice with ID "${id}" not found.` },
        vercel: { status: "FAILED", responseTimeMs: 0, error: `Notice with ID "${id}" not found.` },
        nextjs: { status: "SIMULATED", pathsPurged: [], tagsPurged: [], responseTimeMs: 0 },
        purgedUrls: [],
        purgedPaths: [],
        purgedTags: [],
        error: `Notice with ID "${id}" not found.`
      };
    }

    const result = await purgeEdgeCachesForNotice(update, {
      force: true,
      targetSlug: customSlug
    });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      purgedAt: new Date().toISOString(),
      totalLatencyMs: 0,
      cloudflare: { status: "FAILED", responseTimeMs: 0, error: msg },
      vercel: { status: "FAILED", responseTimeMs: 0, error: msg },
      nextjs: { status: "SIMULATED", pathsPurged: [], tagsPurged: [], responseTimeMs: 0 },
      purgedUrls: [],
      purgedPaths: [],
      purgedTags: [],
      error: msg
    };
  }
}

/**
 * Retrieves the Edge Invalidation audit status for an ExamUpdate notice.
 */
export async function getNoticeEdgePurgeStatusAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        error: `Notice with ID "${id}" not found.`,
        isPurged: false,
        purgeMeta: null as EdgePurgeMetadata | null
      };
    }

    const isPurged = isNoticeEdgePurged(update);
    const purgeMeta = getNoticeEdgePurgeMeta(update);

    return {
      success: true,
      isPurged,
      purgeMeta
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      isPurged: false,
      purgeMeta: null as EdgePurgeMetadata | null
    };
  }
}

/**
 * Saves or updates a client W3C PushSubscription in PostgreSQL (Subphase 5.1).
 */
export async function savePushSubscriptionAction(data: WebPushSubscriptionData) {
  try {
    if (!data.endpoint || !data.keys?.p256dh || !data.keys?.auth) {
      return { success: false, error: "Invalid subscription payload." };
    }

    const sub = await prisma.pushSubscription.upsert({
      where: { endpoint: data.endpoint },
      create: {
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        targetExam: data.targetExam || null,
        userId: data.userId || null,
        userAgent: data.userAgent || null,
        isActive: true,
      },
      update: {
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        targetExam: data.targetExam || null,
        userId: data.userId || null,
        userAgent: data.userAgent || null,
        isActive: true,
      },
    });

    return { success: true, id: sub.id, targetExam: sub.targetExam };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Deactivates an active push subscription when student toggles notifications off.
 */
export async function unsubscribePushAction(endpoint: string) {
  try {
    if (!endpoint) {
      return { success: false, error: "Missing endpoint." };
    }

    await prisma.pushSubscription.updateMany({
      where: { endpoint },
      data: { isActive: false },
    });

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Triggers a Web Push broadcast dispatch for an ExamUpdate notice.
 */
export async function dispatchWebPushAction(
  id: string,
  options?: WebPushDispatchOptions
): Promise<WebPushDispatchResult> {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        totalSubscribers: 0,
        sentCount: 0,
        failedCount: 0,
        expiredCount: 0,
        latencyMs: 0,
        error: `Notice with ID "${id}" not found.`,
      };
    }

    const result = await dispatchWebPushExamAlert(update, {
      force: true,
      ...options,
    });

    try {
      revalidatePath("/admin/live-updates");
      revalidatePath("/updates");
    } catch {
      // Ignored outside request context
    }

    return result;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      totalSubscribers: 0,
      sentCount: 0,
      failedCount: 0,
      expiredCount: 0,
      latencyMs: 0,
      error: msg,
    };
  }
}

/**
 * Retrieves the Web Push broadcast audit status for an ExamUpdate notice.
 */
export async function getNoticeWebPushStatusAction(id: string) {
  try {
    const update = await prisma.examUpdate.findUnique({ where: { id } });
    if (!update) {
      return {
        success: false,
        error: `Notice with ID "${id}" not found.`,
        isBroadcasted: false,
        pushMeta: null as WebPushMetadata | null,
      };
    }

    const isBroadcasted = isNoticeWebPushBroadcasted(update);
    const pushMeta = getNoticeWebPushMeta(update);

    return {
      success: true,
      isBroadcasted,
      pushMeta,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      isBroadcasted: false,
      pushMeta: null as WebPushMetadata | null,
    };
  }
}

/**
 * Retrieves subscriber statistics for the Admin desk.
 */
export async function getWebPushSubscriberCountAction() {
  try {
    const [activeCount, totalCount] = await Promise.all([
      prisma.pushSubscription.count({ where: { isActive: true } }),
      prisma.pushSubscription.count(),
    ]);

    return {
      success: true,
      activeCount,
      totalCount,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      activeCount: 0,
      totalCount: 0,
    };
  }
}

/**
 * Retrieves the latest breaking circulars for the In-App Notification Center (Subphase 5.2).
 */
export async function getRecentNotificationsAction(options?: {
  limit?: number;
  category?: string;
  targetExam?: string;
  updateType?: UpdateType;
}) {
  try {
    const limit = options?.limit || 20;
    const where: Prisma.ExamUpdateWhereInput = {
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    };

    if (options?.category && options.category !== "ALL") {
      where.category = options.category;
    }

    if (options?.updateType) {
      where.updateType = options.updateType;
    }

    if (options?.targetExam && options.targetExam !== "ALL") {
      where.examName = { contains: options.targetExam, mode: "insensitive" };
    }

    const notices = await prisma.examUpdate.findMany({
      where,
      orderBy: [
        { publishedAt: { sort: "desc", nulls: "last" } },
        { detectedAt: "desc" },
      ],
      take: Math.max(limit * 2, 40),
    });

    // Sort deterministically by effective publication/detection date (newest first)
    notices.sort((a, b) => {
      const timeA = new Date(a.publishedAt || a.detectedAt).getTime();
      const timeB = new Date(b.publishedAt || b.detectedAt).getTime();
      return timeB - timeA;
    });

    return {
      success: true,
      data: notices.slice(0, limit),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      data: [],
    };
  }
}

export interface SaveStudentAlertPreferenceInput {
  userId: string;
  targetExams: string[];
  notifyResults?: boolean;
  notifyAdmitCards?: boolean;
  notifyExamDates?: boolean;
  notifyAnswerKeys?: boolean;
  notifySyllabusChanges?: boolean;
  notifyCorrigendums?: boolean;
  inAppEnabled?: boolean;
  pushEnabled?: boolean;
  emailEnabled?: boolean;
  emailAddress?: string | null;
}

/**
 * Retrieves the personalized alert preferences for an authenticated student (Subphase 5.3).
 */
export async function getStudentAlertPreferencesAction(userId?: string) {
  try {
    if (!userId) {
      return {
        success: true,
        data: {
          id: "",
          userId: "",
          targetExams: [],
          notifyResults: true,
          notifyAdmitCards: true,
          notifyExamDates: true,
          notifyAnswerKeys: true,
          notifySyllabusChanges: true,
          notifyCorrigendums: true,
          inAppEnabled: true,
          pushEnabled: true,
          emailEnabled: false,
          emailAddress: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };
    }

    const pref = await prisma.studentAlertPreference.findUnique({
      where: { userId },
    });

    if (!pref) {
      return {
        success: true,
        data: {
          id: "",
          userId,
          targetExams: [],
          notifyResults: true,
          notifyAdmitCards: true,
          notifyExamDates: true,
          notifyAnswerKeys: true,
          notifySyllabusChanges: true,
          notifyCorrigendums: true,
          inAppEnabled: true,
          pushEnabled: true,
          emailEnabled: false,
          emailAddress: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };
    }

    return { success: true, data: pref };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg, data: null };
  }
}

/**
 * Persists updated student alert preferences and syncs linked push subscriptions (Subphase 5.3).
 */
export async function saveStudentAlertPreferencesAction(data: SaveStudentAlertPreferenceInput) {
  try {
    if (!data.userId) {
      return { success: false, error: "userId is required to save preferences." };
    }

    const saved = await prisma.studentAlertPreference.upsert({
      where: { userId: data.userId },
      create: {
        userId: data.userId,
        targetExams: data.targetExams,
        notifyResults: data.notifyResults ?? true,
        notifyAdmitCards: data.notifyAdmitCards ?? true,
        notifyExamDates: data.notifyExamDates ?? true,
        notifyAnswerKeys: data.notifyAnswerKeys ?? true,
        notifySyllabusChanges: data.notifySyllabusChanges ?? true,
        notifyCorrigendums: data.notifyCorrigendums ?? true,
        inAppEnabled: data.inAppEnabled ?? true,
        pushEnabled: data.pushEnabled ?? true,
        emailEnabled: data.emailEnabled ?? false,
        emailAddress: data.emailAddress || null,
      },
      update: {
        targetExams: data.targetExams,
        ...(data.notifyResults !== undefined && { notifyResults: data.notifyResults }),
        ...(data.notifyAdmitCards !== undefined && { notifyAdmitCards: data.notifyAdmitCards }),
        ...(data.notifyExamDates !== undefined && { notifyExamDates: data.notifyExamDates }),
        ...(data.notifyAnswerKeys !== undefined && { notifyAnswerKeys: data.notifyAnswerKeys }),
        ...(data.notifySyllabusChanges !== undefined && { notifySyllabusChanges: data.notifySyllabusChanges }),
        ...(data.notifyCorrigendums !== undefined && { notifyCorrigendums: data.notifyCorrigendums }),
        ...(data.inAppEnabled !== undefined && { inAppEnabled: data.inAppEnabled }),
        ...(data.pushEnabled !== undefined && { pushEnabled: data.pushEnabled }),
        ...(data.emailEnabled !== undefined && { emailEnabled: data.emailEnabled }),
        ...(data.emailAddress !== undefined && { emailAddress: data.emailAddress }),
      },
    });

    // Also update targetExam on any push subscriptions linked to this userId
    if (data.targetExams.length > 0) {
      const primaryTarget = data.targetExams[0];
      await prisma.pushSubscription.updateMany({
        where: { userId: data.userId },
        data: { targetExam: primaryTarget },
      });
    }

    try {
      revalidatePath("/settings");
      revalidatePath("/dashboard");
    } catch {
      // Ignored outside request context
    }

    return { success: true, data: saved };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Queries notices strictly personalized to a student's configured target exams and notification preferences.
 */
export async function getPersonalizedNotificationsAction(options?: {
  userId?: string;
  targetExams?: string[];
  limit?: number;
  updateType?: UpdateType;
}) {
  try {
    const limit = options?.limit || 20;
    let targetExams = options?.targetExams || [];
    let prefRule: SubscriberPreferenceRule = {
      targetExams,
      notifyResults: true,
      notifyAdmitCards: true,
      notifyExamDates: true,
      notifyAnswerKeys: true,
      notifySyllabusChanges: true,
      notifyCorrigendums: true,
    };

    if (options?.userId) {
      const pref = await prisma.studentAlertPreference.findUnique({
        where: { userId: options.userId },
      });
      if (pref) {
        prefRule = pref;
        if (targetExams.length === 0) {
          targetExams = pref.targetExams;
        }
      }
    }

    const notices = await prisma.examUpdate.findMany({
      where: {
        status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
        ...(options?.updateType && { updateType: options.updateType }),
      },
      orderBy: [
        { publishedAt: { sort: "desc", nulls: "last" } },
        { detectedAt: "desc" },
      ],
      take: 60,
    });

    const personalized = notices.filter(n =>
      isNoticeMatchingPreference(n, prefRule)
    );

    personalized.sort((a, b) => {
      const timeA = new Date(a.publishedAt || a.detectedAt).getTime();
      const timeB = new Date(b.publishedAt || b.detectedAt).getTime();
      return timeB - timeA;
    });

    return {
      success: true,
      data: personalized.slice(0, limit),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg, data: [] };
  }
}

/**
 * Queries and aggregates latency and SLA metrics for the Executive Admin Dashboard (Subphase 5.4).
 */
export async function getSlaAnalyticsAction(options?: {
  days?: number;
  portal?: string;
  limit?: number;
}): Promise<{ success: boolean; data: SlaAnalyticsSummary; error?: string }> {
  try {
    const where: Prisma.ExamUpdateWhereInput = {
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    };

    if (options?.portal && options.portal !== "ALL") {
      where.sourcePortal = { contains: options.portal, mode: "insensitive" };
    }

    if (options?.days && options.days > 0) {
      const cutoff = new Date(Date.now() - options.days * 86_400_000);
      where.detectedAt = { gte: cutoff };
    }

    const notices = await prisma.examUpdate.findMany({
      where,
      orderBy: { detectedAt: "desc" },
      take: options?.limit || 100,
    });

    const summary = computeSlaAnalytics(notices);

    return {
      success: true,
      data: summary,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: msg,
      data: computeSlaAnalytics([]),
    };
  }
}




