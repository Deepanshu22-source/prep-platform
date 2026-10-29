// ============================================================================
// FILE: src/lib/sentinel/pipeline.ts
// PURPOSE: Master orchestrator for the Sentinel live update engine.
//          Connects:
//            Phase 1.1: Detection (DOM / API Polling & Hashing)
//            Phase 1.2: AI Classification (Gemini 3.5 Flash) & Taxonomy Matching
//            Phase 1.2: Database Staging (PostgreSQL via Prisma)
// ============================================================================

import { PORTAL_REGISTRY, getPortalById } from "./portal-registry";
import { pollPortal, DetectedNotice } from "./sentinel-engine";
import { classifyNotice, ClassifiedNotice } from "./classifier";
import { stageNotice, StagingResult } from "./stager";
import { prisma } from "@/lib/prisma";

// ============================================================================
// TYPES
// ============================================================================

export interface PipelineOptions {
  /** Optional: Run only on a specific portal ID (e.g. "upsc", "ssc") */
  targetPortalId?: string;

  /** Whether to allow auto-publishing for critical notices (default: false) */
  allowAutoPublish?: boolean;

  /** Max notices to classify per run to control API consumption (default: 10) */
  maxItemsToClassify?: number;
}

export interface PipelineItemResult {
  detected: DetectedNotice;
  classified: ClassifiedNotice;
  staged: StagingResult;
}

export interface PipelineReport {
  timestamp: string;
  portalsChecked: number;
  totalDetected: number;
  totalClassified: number;
  totalStaged: number;
  totalAutoPublished: number;
  items: PipelineItemResult[];
  errors: string[];
}

// ============================================================================
// MASTER PIPELINE RUNNER
// ============================================================================

/**
 * Runs the complete Sentinel detection + classification + staging pipeline.
 */
export async function runSentinelPipeline(
  options: PipelineOptions = {}
): Promise<PipelineReport> {
  const startTime = new Date().toISOString();
  console.log(`\n[Pipeline] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`[Pipeline] 🚀 SENTINEL PIPELINE STARTED: ${startTime}`);
  console.log(`[Pipeline] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

  const report: PipelineReport = {
    timestamp: startTime,
    portalsChecked: 0,
    totalDetected: 0,
    totalClassified: 0,
    totalStaged: 0,
    totalAutoPublished: 0,
    items: [],
    errors: []
  };

  // Determine portals to poll
  const portalsToPoll = options.targetPortalId
    ? [getPortalById(options.targetPortalId)].filter(Boolean)
    : PORTAL_REGISTRY;

  if (portalsToPoll.length === 0) {
    report.errors.push(`Portal ID "${options.targetPortalId}" not found in registry.`);
    return report;
  }

  const allDetectedNotices: DetectedNotice[] = [];

  // Step 1: Detection Phase across portals
  for (const portal of portalsToPoll) {
    if (!portal) continue;
    report.portalsChecked++;

    try {
      const pollResult = await pollPortal(portal);
      if (pollResult.isReachable && pollResult.newNotices.length > 0) {
        allDetectedNotices.push(...pollResult.newNotices);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      report.errors.push(`Error polling ${portal.id}: ${msg}`);
    }
  }

  report.totalDetected = allDetectedNotices.length;
  console.log(`[Pipeline] Detected ${allDetectedNotices.length} candidate notices across ${report.portalsChecked} portal(s).`);

  if (allDetectedNotices.length === 0) {
    console.log(`[Pipeline] ✓ No new notices found. Everything is up to date.`);
    return report;
  }

  // Step 2: Classification & Staging Phase
  const maxClassify = options.maxItemsToClassify || 10;
  const itemsToProcess = allDetectedNotices.slice(0, maxClassify);

  for (const notice of itemsToProcess) {
    try {
      // Step 2a: Deduplication Gate - Check if notice URL is already known in DB before invoking AI
      const existing = await prisma.examUpdate.findUnique({
        where: { officialUrl: notice.url }
      });

      if (existing) {
        console.log(`[Pipeline]   ↳ Notice already staged in DB (Skipping redundant AI classification): "${notice.rawTitle}"`);
        report.items.push({
          detected: notice,
          classified: {
            isStudentRelevant: true,
            examName: existing.examName,
            category: existing.category,
            updateType: existing.updateType,
            importance: existing.importance,
            title: existing.title,
            summaryEn: existing.summaryEn,
            summaryHi: existing.summaryHi || null,
            confidenceScore: 1.0
          },
          staged: {
            record: existing,
            isNew: false,
            isAutoPublished: false
          }
        });
        continue;
      }

      console.log(`\n[Pipeline] → Classifying: "${notice.rawTitle}"`);
      const classified = await classifyNotice(notice);

      if (!classified.isStudentRelevant) {
        console.log(`[Pipeline]   ✕ Filtered out: Deemed not relevant to students.`);
        continue;
      }

      report.totalClassified++;

      // Stage into PostgreSQL
      const staged = await stageNotice(notice, classified, {
        allowAutoPublish: options.allowAutoPublish
      });

      if (staged.isNew) {
        report.totalStaged++;
        if (staged.isAutoPublished) {
          report.totalAutoPublished++;
        }
      }

      report.items.push({
        detected: notice,
        classified,
        staged
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      report.errors.push(`Failed to process notice "${notice.rawTitle}": ${msg}`);
    }
  }

  console.log(`\n[Pipeline] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`[Pipeline] 🏁 PIPELINE COMPLETED`);
  console.log(`[Pipeline] Staged: ${report.totalStaged} | Auto-Published: ${report.totalAutoPublished} | Errors: ${report.errors.length}`);
  console.log(`[Pipeline] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  return report;
}
