// ============================================================================
// FILE: src/lib/sentinel/edge-invalidation-types.ts
// PURPOSE: Strict TypeScript types for Subphase 4.3: Edge Invalidation
//          (Cloudflare CDN, Vercel Edge, Next.js ISR Tag & Path Purging).
// ============================================================================

export type EdgePurgeStatus = "PURGED" | "SIMULATED" | "SKIPPED" | "FAILED";

export interface CloudflarePurgeResult {
  status: EdgePurgeStatus;
  zoneId?: string;
  filesPurged?: string[];
  tagsPurged?: string[];
  responseTimeMs: number;
  reason?: string;
  error?: string;
}

export interface VercelPurgeResult {
  status: EdgePurgeStatus;
  deploymentUrl?: string;
  pathsPurged?: string[];
  responseTimeMs: number;
  reason?: string;
  error?: string;
}

export interface NextJsPurgeResult {
  status: "PURGED" | "SIMULATED";
  pathsPurged: string[];
  tagsPurged: string[];
  responseTimeMs: number;
  reason?: string;
}

export interface EdgePurgeResult {
  success: boolean;
  purgedAt: string;
  totalLatencyMs: number;
  cloudflare: CloudflarePurgeResult;
  vercel: VercelPurgeResult;
  nextjs: NextJsPurgeResult;
  purgedUrls: string[];
  purgedPaths: string[];
  purgedTags: string[];
  reason?: string;
  error?: string;
}

export interface EdgePurgeMetadata {
  purgedAt: string;
  totalLatencyMs: number;
  cloudflareStatus: EdgePurgeStatus;
  vercelStatus: EdgePurgeStatus;
  nextjsStatus: "PURGED" | "SIMULATED";
  purgedPaths: string[];
  purgedTags: string[];
  purgedUrls: string[];
  success: boolean;
  isSimulated?: boolean;
}

export interface EdgePurgeOptions {
  /** Force re-purge even if already marked as purged */
  force?: boolean;

  /** Canonical SEO slug to purge specifically (e.g. "ssc-cgl-2026") */
  targetSlug?: string;

  /** Additional specific paths to invalidate */
  customPaths?: string[];

  /** Additional custom Next.js cache tags to invalidate */
  customTags?: string[];
}
