// ============================================================================
// FILE: src/lib/sentinel/sla-types.ts
// PURPOSE: Type definitions for Latency & SLA Analytics Telemetry (Subphase 5.4).
//          Measures delta between government server uploads and student notifications,
//          enforcing the < 5 minute competitive SLA.
// ============================================================================

export type SlaStatus = "FAST" | "HEALTHY" | "BREACHED";

export interface NoticeSlaRecord {
  id: string;
  title: string;
  examName: string;
  sourcePortal: string;
  updateType: string;
  publishedAt: string | null;
  detectedAt: string;
  createdAt: string;
  // Latencies in milliseconds
  detectionSlaMs: number;
  pdfInspectionMs: number;
  mirrorMs: number;
  broadcastRingMs: number;
  totalPipelineMs: number;
  isSlaCompliant: boolean; // totalPipelineMs <= 300,000 ms (5 mins)
  slaStatus: SlaStatus;
}

export interface PortalSlaBenchmark {
  portal: string;
  totalNotices: number;
  avgDetectionSlaMs: number;
  minDetectionSlaMs: number;
  maxDetectionSlaMs: number;
  compliantCount: number;
  complianceRate: number; // 0.0 - 100.0%
  healthStatus: "EXCELLENT" | "GOOD" | "AT_RISK";
}

export interface StageLatencyBreakdown {
  stage: "INGESTION" | "PDF_INSPECTION" | "ASSET_MIRROR" | "BROADCAST_RING";
  label: string;
  avgMs: number;
  percentage: number;
}

export interface SlaAnalyticsSummary {
  totalNotices: number;
  compliantCount: number;
  breachedCount: number;
  complianceRate: number; // Percentage: 0.0 to 100.0
  avgEndToEndSlaMs: number;
  minEndToEndSlaMs: number;
  maxEndToEndSlaMs: number;
  targetSlaMs: number; // Benchmark threshold: 300,000 ms (5 minutes)
  stageBreakdown: StageLatencyBreakdown[];
  portalBenchmarks: PortalSlaBenchmark[];
  recentNotices: NoticeSlaRecord[];
}
