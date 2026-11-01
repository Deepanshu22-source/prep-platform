// ============================================================================
// FILE: src/lib/sentinel/stager.ts
// PURPOSE: Stages classified notices into the PostgreSQL database (ExamUpdate).
//          Handles deduplication, taxonomy linkage, audit logging, and
//          auto-publishing for high-confidence critical notices.
// ============================================================================

import { prisma } from "@/lib/prisma";
import { DetectedNotice } from "./sentinel-engine";
import { ClassifiedNotice } from "./classifier";
import { matchExamTaxonomy } from "./matcher";
import { ExamUpdate } from "@prisma/client";

// ============================================================================
// TYPES
// ============================================================================

export interface StagingResult {
  /** The created or updated database record */
  record: ExamUpdate;

  /** Whether this was newly created (true) or was already existing (false) */
  isNew: boolean;

  /** Whether the record was automatically published */
  isAutoPublished: boolean;
}

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Stages a classified notice into the database.
 *
 * Steps:
 *   1. Matches the notice to canonical ExamPhase in PrepPlatform taxonomy.
 *   2. Deduplicates against existing notices by officialUrl.
 *   3. Evaluates auto-publish criteria.
 *   4. Upserts into Prisma with audit trail.
 */
export async function stageNotice(
  notice: DetectedNotice,
  classified: ClassifiedNotice,
  options: { allowAutoPublish?: boolean } = {}
): Promise<StagingResult> {
  // Step 1: Match taxonomy
  const taxonomyMatch = await matchExamTaxonomy(
    classified.examName || notice.rawTitle,
    classified.category
  );

  // Step 2: Strict Deduplication (check both officialUrl and Title + ExamName)
  const existing = await prisma.examUpdate.findFirst({
    where: {
      OR: [
        { officialUrl: notice.url },
        {
          title: classified.title,
          examName: taxonomyMatch.canonicalName,
        },
      ],
    },
  });

  if (existing) {
    return {
      record: existing,
      isNew: false,
      isAutoPublished: existing.status === "PUBLISHED" || existing.status === "AUTO_PUBLISHED"
    };
  }

  // Step 3: Evaluate auto-publish eligibility
  // Auto-publish ONLY if enabled AND confidence >= 0.98 AND importance is CRITICAL
  const shouldAutoPublish =
    options.allowAutoPublish === true &&
    classified.confidenceScore >= 0.98 &&
    classified.importance === "CRITICAL";

  const initialStatus = shouldAutoPublish
    ? "AUTO_PUBLISHED"
    : "PENDING_APPROVAL";

  const now = new Date();

  // Step 4: Create new record
  const created = await prisma.examUpdate.create({
    data: {
      examName: taxonomyMatch.canonicalName,
      category: taxonomyMatch.category,
      updateType: classified.updateType,
      importance: classified.importance,
      title: classified.title,
      summaryEn: classified.summaryEn,
      summaryHi: classified.summaryHi,
      sourcePortal: notice.sourceDomain,
      officialUrl: notice.url,
      rawTitle: notice.rawTitle,
      status: initialStatus,
      publishedAt: shouldAutoPublish ? now : null,
      detectedAt: new Date(notice.detectedAt),
      approvedBy: shouldAutoPublish ? "auto:sentinel-high-confidence" : null,
      examPhaseId: taxonomyMatch.examPhaseId
    }
  });

  console.log(`[Stager] Staged notice: "${created.title}" [${created.status}] (${created.id})`);

  return {
    record: created,
    isNew: true,
    isAutoPublished: shouldAutoPublish
  };
}
