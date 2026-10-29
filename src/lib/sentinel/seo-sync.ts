// ============================================================================
// FILE: src/lib/sentinel/seo-sync.ts
// PURPOSE: Autonomous Programmatic SEO Landing Page Auto-Sync Engine (Subphase 4.2).
//          Synchronizes breaking exam notices directly to SeoLandingPage models,
//          flipping admit card states, direct download links, and lifecycle badges
//          while purging Next.js ISR edge caches in real time.
// ============================================================================

import { ExamUpdate, SeoLandingPage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { SeoSyncResult, SeoSyncMetadata } from "./seo-sync-types";
import { safeUpdateExamMetadata } from "./metadata-queue";

// ============================================================================
// 1. CANONICAL SLUG MAPPING RULES
// ============================================================================

interface KeywordRule {
  keywords: string[];
  slug: string;
}

export const SEO_SLUG_RULES: KeywordRule[] = [
  // Staff Selection Commission
  { keywords: ["cgl tier-2", "cgl tier 2", "cgl tier-ii", "cgl tier ii"], slug: "ssc-cgl-tier-2-2026" },
  { keywords: ["cgl", "combined graduate"], slug: "ssc-cgl-2026" },
  { keywords: ["chsl tier-2", "chsl tier 2", "chsl tier-ii"], slug: "ssc-chsl-tier-2-2026" },
  { keywords: ["chsl", "combined higher secondary"], slug: "ssc-chsl-2026" },
  { keywords: ["cpo paper-2", "cpo paper 2"], slug: "ssc-cpo-paper-2-2026" },
  { keywords: ["cpo paper-1", "cpo paper 1"], slug: "ssc-cpo-paper-1-2026" },
  { keywords: ["cpo", "central police"], slug: "ssc-cpo-2026" },
  { keywords: ["mts", "havaldar", "multi tasking"], slug: "ssc-mts-2026" },
  { keywords: ["gd constable", "general duty"], slug: "ssc-gd-constable-2026" },
  { keywords: ["gd"], slug: "ssc-gd-2026" },
  { keywords: ["stenographer", "steno"], slug: "ssc-stenographer-2026" },

  // Railways (RRB)
  { keywords: ["ntpc", "non-technical", "non technical"], slug: "rrb-ntpc-2026" },
  { keywords: ["group d", "group-d"], slug: "rrb-group-d-2026" },
  { keywords: ["alp", "assistant loco pilot"], slug: "rrb-alp-2026" },

  // Medical & Engineering Entrance
  { keywords: ["neet", "national eligibility"], slug: "neet-ug-2026" },
  { keywords: ["jee main", "joint entrance"], slug: "jee-main-2026" },

  // Banking & Insurance
  { keywords: ["ibps po mains", "probationary officer mains"], slug: "ibps-po-mains-2026" },
  { keywords: ["ibps po", "probationary officer"], slug: "ibps-po-2026" },
  { keywords: ["sbi clerk mains"], slug: "sbi-clerk-mains-2026" },
  { keywords: ["sbi clerk prelims"], slug: "sbi-clerk-prelims-2026" },
  { keywords: ["sbi clerk", "junior associate"], slug: "sbi-clerk-2026" }
];

export const CANONICAL_SLUG_RULES = SEO_SLUG_RULES;

// ============================================================================
// 2. INTELLIGENT LANDING PAGE RESOLUTION
// ============================================================================

/**
 * Resolves the matching SeoLandingPage for a given ExamUpdate record using:
 *  1. Direct foreign key `examPhaseId` matching.
 *  2. High-precision keyword slug rules.
 *  3. Short title and slug fuzzy matching.
 */
export async function findMatchingSeoLandingPage(
  update: ExamUpdate
): Promise<SeoLandingPage | null> {
  // Method 1: Direct examPhaseId link
  if (update.examPhaseId) {
    const directMatch = await prisma.seoLandingPage.findFirst({
      where: { examPhaseId: update.examPhaseId }
    });
    if (directMatch) return directMatch;
  }

  const searchText = `${update.examName} ${update.title}`.toLowerCase();

  // Method 2: Keyword slug rule lookup
  for (const rule of SEO_SLUG_RULES) {
    const matches = rule.keywords.some((kw) => searchText.includes(kw));
    if (matches) {
      const page = await prisma.seoLandingPage.findUnique({
        where: { slug: rule.slug }
      });
      if (page) return page;
    }
  }

  // Method 3: Fallback search across shortTitle or title
  const allPages = await prisma.seoLandingPage.findMany({
    select: {
      id: true,
      slug: true,
      shortTitle: true,
      title: true,
      status: true,
      statusBadgeText: true,
      admitCardReleased: true,
      admitCardReleaseDate: true,
      admitCardDownloadUrl: true,
      examDateText: true,
      applicationStartText: true,
      applicationEndText: true,
      resultDateText: true,
      about: true,
      metaDescription: true,
      authorityName: true,
      officialWebsiteUrl: true,
      admitCardSteps: true,
      documentsRequired: true,
      dates: true,
      fees: true,
      eligibility: true,
      vacancies: true,
      syllabus: true,
      faqs: true,
      examPhaseId: true,
      createdAt: true,
      updatedAt: true
    }
  });

  for (const page of allPages) {
    const shortNormalized = page.shortTitle.toLowerCase();
    if (shortNormalized.length >= 3 && searchText.includes(shortNormalized)) {
      return page as unknown as SeoLandingPage;
    }
  }

  return null;
}

// ============================================================================
// 3. IDEMPOTENCY & METADATA HELPERS
// ============================================================================

export function isNoticeSeoSynced(update: ExamUpdate): boolean {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return false;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const seo = meta.seoSync as Record<string, unknown> | undefined;
  return Boolean(seo?.success && seo?.targetSlug);
}

export function getNoticeSeoSyncMeta(update: ExamUpdate): SeoSyncMetadata | null {
  if (!update.pdfMetadata || typeof update.pdfMetadata !== "object") return null;
  const meta = update.pdfMetadata as Record<string, unknown>;
  const seo = meta.seoSync as SeoSyncMetadata | undefined;
  return seo || null;
}

// ============================================================================
// 4. PROGRAMMATIC SEO AUTO-SYNC DISPATCHER
// ============================================================================

export interface SeoSyncOptions {
  /** If true, forces resynchronization even if previously synced */
  force?: boolean;

  /** Explicit slug to link and sync (overrides auto-detection) */
  targetSlug?: string;
}

/**
 * Automatically synchronizes an official published ExamUpdate notice with its
 * corresponding Programmatic SEO Landing Page (/exams/[slug]).
 *
 * Actions performed:
 *  - ADMIT_CARD: Flips `admitCardReleased: true`, updates download URL (mirror / official),
 *                sets status to `ADMIT_CARD_OUT`, and updates badge text.
 *  - RESULT: Sets status to `RESULT_DECLARED`, flips badge to result declared.
 *  - EXAM_DATE: Sets status to `EXAM_ONGOING` / scheduled, updates badge text.
 *  - APPLICATION_FORM: Sets status to `APPLICATION_ACTIVE`, updates badge text.
 *  - Revalidates Next.js ISR edge caches (`revalidatePath`).
 *  - Persists atomic audit trail in `ExamUpdate.pdfMetadata.seoSync`.
 */
export async function syncExamUpdateToSeoLandingPage(
  update: ExamUpdate,
  options?: SeoSyncOptions
): Promise<SeoSyncResult> {
  const syncedAt = new Date().toISOString();

  // 1. Idempotency Check
  if (!options?.force && isNoticeSeoSynced(update)) {
    const existing = getNoticeSeoSyncMeta(update);
    console.log(
      `[SeoSync] Notice "${update.title}" already synced to SEO page "${existing?.targetSlug}". Skipping.`
    );
    return {
      success: true,
      targetSlug: existing?.targetSlug,
      landingPageId: existing?.landingPageId,
      previousStatus: existing?.previousStatus,
      newStatus: existing?.newStatus,
      fieldsUpdated: existing?.fieldsUpdated,
      syncedAt: existing?.syncedAt || syncedAt,
      reason: "ALREADY_SYNCED"
    };
  }

  // 2. Resolve target landing page
  let landingPage: SeoLandingPage | null = null;

  if (options?.targetSlug) {
    landingPage = await prisma.seoLandingPage.findUnique({
      where: { slug: options.targetSlug }
    });
  } else {
    landingPage = await findMatchingSeoLandingPage(update);
  }

  if (!landingPage) {
    console.log(
      `[SeoSync] Notice "${update.title}" has no matching Programmatic SEO landing page in database. Sync bypassed.`
    );
    return {
      success: false,
      syncedAt,
      reason: "NO_MATCHING_SEO_PAGE"
    };
  }

  const previousStatus = landingPage.status;
  const downloadUrl = update.cloudMirrorUrl || update.officialUrl;
  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

  const updatesToApply: Prisma.SeoLandingPageUpdateInput = {};
  const fieldsUpdated: string[] = [];

  // 3. Compute dynamic lifecycle transitions based on updateType
  switch (update.updateType) {
    case "ADMIT_CARD":
      updatesToApply.status = "ADMIT_CARD_OUT";
      updatesToApply.statusBadgeText = "🟢 Admit Card OUT - Direct Download Active";
      updatesToApply.admitCardReleased = true;
      updatesToApply.admitCardDownloadUrl = downloadUrl;
      updatesToApply.admitCardReleaseDate = `Released on ${todayFormatted}`;
      fieldsUpdated.push(
        "status",
        "statusBadgeText",
        "admitCardReleased",
        "admitCardDownloadUrl",
        "admitCardReleaseDate"
      );
      break;

    case "RESULT":
      updatesToApply.status = "RESULT_DECLARED";
      updatesToApply.statusBadgeText = "🏆 Result Declared - Check Qualification Status";
      updatesToApply.resultDateText = `Declared on ${todayFormatted}`;
      fieldsUpdated.push("status", "statusBadgeText", "resultDateText");
      break;

    case "EXAM_DATE":
      updatesToApply.status = "EXAM_ONGOING";
      updatesToApply.statusBadgeText = "📅 Exam Schedule Announced - Check Dates";
      fieldsUpdated.push("status", "statusBadgeText");
      break;

    case "APPLICATION_FORM":
      updatesToApply.status = "APPLICATION_ACTIVE";
      updatesToApply.statusBadgeText = "📝 Application Form Released - Apply Online";
      updatesToApply.applicationStartText = `Active as of ${todayFormatted}`;
      fieldsUpdated.push("status", "statusBadgeText", "applicationStartText");
      break;

    case "ANSWER_KEY":
      updatesToApply.statusBadgeText = "🔑 Official Answer Key Released";
      fieldsUpdated.push("statusBadgeText");
      break;

    case "SYLLABUS_CHANGE":
      updatesToApply.statusBadgeText = "📖 Syllabus & Pattern Revised for 2026";
      fieldsUpdated.push("statusBadgeText");
      break;

    default:
      updatesToApply.statusBadgeText = `🔔 Latest Update: ${update.title.slice(0, 40)}...`;
      fieldsUpdated.push("statusBadgeText");
      break;
  }

  // 4. Commit atomic updates to PostgreSQL
  const updatedPage = await prisma.seoLandingPage.update({
    where: { id: landingPage.id },
    data: updatesToApply
  });

  console.log(
    `[SeoSync] 🌐 SEO AUTO-SYNC SUCCESS: "${update.title}" -> /exams/${landingPage.slug} (Status: ${landingPage.status} -> ${updatedPage.status})`
  );

  // 5. Purge Next.js On-Demand ISR Edge Caches
  try {
    revalidatePath(`/exams/${landingPage.slug}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/");
    revalidatePath("/library");
  } catch {
    console.log("[SeoSync] Cache revalidation skipped (background context)");
  }

  const statusTransition = `${previousStatus} -> ${updatedPage.status}`;
  const revalidatedPaths = [`/exams/${landingPage.slug}`, "/sitemap.xml", "/", "/library"];

  // 6. Record synchronization audit trail atomically in ExamUpdate.pdfMetadata
  const syncMeta: SeoSyncMetadata = {
    targetSlug: landingPage.slug,
    landingPageId: landingPage.id,
    previousStatus,
    newStatus: updatedPage.status,
    matchedExam: landingPage.title,
    statusTransition,
    revalidatedPaths,
    fieldsUpdated,
    syncedAt,
    success: true
  };

  await safeUpdateExamMetadata(update.id, (meta) => ({
    ...meta,
    seoSync: syncMeta
  }));

  return {
    success: true,
    targetSlug: landingPage.slug,
    landingPageId: landingPage.id,
    previousStatus,
    newStatus: updatedPage.status,
    matchedExam: landingPage.title,
    statusTransition,
    revalidatedPaths,
    fieldsUpdated,
    syncedAt
  };
}
