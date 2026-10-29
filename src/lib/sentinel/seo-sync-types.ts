// ============================================================================
// FILE: src/lib/sentinel/seo-sync-types.ts
// PURPOSE: Strict TypeScript types for Subphase 4.2: Programmatic SEO Landing
//          Page Auto-Sync Engine and Lifecycle State Transitions.
// ============================================================================

export interface SeoSyncResult {
  /** Whether the landing page was found and updated successfully */
  success: boolean;

  /** Target SEO Landing Page slug (e.g. "ssc-cgl-2026") */
  targetSlug?: string;

  /** Target SEO Landing Page UUID */
  landingPageId?: string;

  /** Status prior to auto-sync */
  previousStatus?: string;

  /** New status after auto-sync */
  newStatus?: string;

  /** Matched exam title or short title */
  matchedExam?: string;

  /** Formatted transition string (e.g. "APPLICATION_ACTIVE -> ADMIT_CARD_OUT") */
  statusTransition?: string;

  /** Next.js ISR edge paths revalidated */
  revalidatedPaths?: string[];

  /** List of field names that were updated */
  fieldsUpdated?: string[];

  /** Timestamp when synchronization occurred */
  syncedAt: string;

  /** Skip or error explanation if sync was not executed */
  reason?: string;

  /** Error message if an exception occurred */
  error?: string;
}

export interface SeoSyncMetadata {
  /** Target SEO landing page slug updated */
  targetSlug: string;

  /** Target SEO landing page UUID */
  landingPageId: string;

  /** Previous status before update */
  previousStatus?: string;

  /** New status set */
  newStatus: string;

  /** Matched exam title or short title */
  matchedExam?: string;

  /** Formatted transition string */
  statusTransition?: string;

  /** Next.js ISR edge paths revalidated */
  revalidatedPaths?: string[];

  /** Fields modified */
  fieldsUpdated: string[];

  /** ISO timestamp when sync completed */
  syncedAt: string;

  /** Execution status */
  success: boolean;

  /** Whether the sync was simulated in test environments */
  isSimulated?: boolean;
}
