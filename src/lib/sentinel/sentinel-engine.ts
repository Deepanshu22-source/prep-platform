// ============================================================================
// FILE: src/lib/sentinel/sentinel-engine.ts
// PURPOSE: The core detection engine that polls government exam portals,
//          isolates their notification containers, computes differential
//          hashes, and extracts new notice links.
//
// SUPPORTS:
//   1. HTML Scraping (UPSC, NTA, IBPS, CBSE, RBI, SBI, CISCE)
//   2. Direct REST API Ingestion (SSC)
//
// ZERO THIRD-PARTY DEPENDENCIES:
//   Uses native Node.js crypto, standard fetch, and clean regex/tag parsers.
// ============================================================================

import { createHash } from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { PortalTarget, PORTAL_REGISTRY } from "./portal-registry";
import { filterNoticeTitle, type FilterResult } from "./keyword-filters";

const execFileAsync = promisify(execFile);

// ============================================================================
// TYPES
// ============================================================================

/** A single notice item extracted from a government portal */
export interface DetectedNotice {
  /** The raw title text as it appeared on the portal */
  rawTitle: string;

  /** The absolute URL to the notice or PDF */
  url: string;

  /** The date string extracted from the portal (if available) */
  dateText: string | null;

  /** Which portal this was detected from */
  portalId: string;

  /** The portal's base domain (for source attribution) */
  sourceDomain: string;

  /** The categories this portal covers */
  categories: string[];

  /** Result of keyword filtering */
  filterResult: FilterResult;

  /** ISO timestamp of when this notice was detected */
  detectedAt: string;
}

/** Result of polling a single portal */
export interface PortalPollResult {
  /** Portal ID */
  portalId: string;

  /** Whether the portal's content changed since last check */
  hasChanged: boolean;

  /** New notices that passed keyword filtering (empty if no change) */
  newNotices: DetectedNotice[];

  /** Total notices found in the container (before filtering) */
  totalItemsScraped: number;

  /** Number of items that passed the keyword filter */
  relevantItemsCount: number;

  /** Number of items discarded by the keyword filter */
  noiseItemsCount: number;

  /** Whether the portal was reachable */
  isReachable: boolean;

  /** Error message if the portal was unreachable */
  error: string | null;

  /** Time taken for this poll cycle (in milliseconds) */
  latencyMs: number;
}

// ============================================================================
// INTERNAL STATE: In-memory hash store for differential detection
// ============================================================================

/**
 * Maps each portal ID to the SHA-256 hash of its last-seen container content.
 */
const hashStore: Map<string, string> = new Map();

/**
 * Tracks URLs that have already been detected to prevent duplicate alerts
 * within the same process lifecycle.
 */
const seenUrls: Set<string> = new Set();

// ============================================================================
// NETWORK CLIENT: Headers & Fetch with Resilience
// ============================================================================

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
];

function randomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchViaCurl(
  portal: PortalTarget
): Promise<{ data: string; ok: true } | { data: null; ok: false; error: string }> {
  try {
    const timeoutSec = Math.max(5, Math.ceil(portal.timeoutMs / 1000));
    const args = [
      "-s",
      "-L",
      "-k", // Ignore self-signed or intermediate NIC CA certificate anomalies common in government portals
      "--max-time",
      String(timeoutSec),
      "-H",
      `User-Agent: ${randomUserAgent()}`,
      "-H",
      portal.protocol === "REST_API"
        ? "Accept: application/json, text/plain, */*"
        : "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      portal.pollUrl
    ];
    const { stdout } = await execFileAsync("curl", args, {
      maxBuffer: 15 * 1024 * 1024
    });
    if (stdout && stdout.length > 0) {
      return { data: stdout, ok: true };
    }
    return { data: null, ok: false, error: "Curl returned empty payload" };
  } catch (curlErr: unknown) {
    const msg = curlErr instanceof Error ? curlErr.message : String(curlErr);
    return { data: null, ok: false, error: `Curl fallback failed: ${msg}` };
  }
}

/**
 * Fetches the portal content (HTML or JSON API) with retry logic and curl fallback.
 */
async function fetchPortalContent(
  portal: PortalTarget
): Promise<{ data: string; ok: true } | { data: null; ok: false; error: string }> {
  const headers = {
    "User-Agent": randomUserAgent(),
    Accept:
      portal.protocol === "REST_API"
        ? "application/json, text/plain, */*"
        : "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8",
    Connection: "keep-alive",
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), portal.timeoutMs);

      const response = await fetch(portal.pollUrl, {
        headers,
        signal: controller.signal,
        redirect: portal.followRedirects ? "follow" : "manual",
      });

      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.text();
        return { data, ok: true };
      }

      if (response.status >= 500 && attempt === 1) {
        console.warn(`[Sentinel] ${portal.id}: Got ${response.status}, retrying in 2s...`);
        await delay(2000);
        continue;
      }

      // If HTTP 403 or server error, attempt curl fallback before giving up
      if (attempt === 2) {
        const curlFallback = await fetchViaCurl(portal);
        if (curlFallback.ok) {
          return curlFallback;
        }
      }

      return {
        data: null,
        ok: false,
        error: `HTTP ${response.status} ${response.statusText}`,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (attempt === 1) {
        console.warn(`[Sentinel] ${portal.id}: ${message}, retrying in 2s...`);
        await delay(2000);
        continue;
      }

      // Attempt curl fallback for TLS/SSL handshake or intermediate CA anomalies
      const curlFallback = await fetchViaCurl(portal);
      if (curlFallback.ok) {
        return curlFallback;
      }

      return { data: null, ok: false, error: message };
    }
  }

  return { data: null, ok: false, error: "Max retries exceeded" };
}


// ============================================================================
// CONTAINER ISOLATION (For HTML Portals)
// ============================================================================

/**
 * Isolates the notification section of an HTML document, cleanly cutting
 * off before footers and navigation links.
 */
function isolateContainer(fullHtml: string, containerSelectors: string): string {
  const selectors = containerSelectors.split(",").map((s) => s.trim().replace(/^\./, "").replace(/^#/, ""));

  for (const selector of selectors) {
    if (!selector) continue;
    const idx = fullHtml.indexOf(selector);
    if (idx !== -1) {
      const tagStart = fullHtml.lastIndexOf("<", idx);
      if (tagStart !== -1) {
        // Cut before common footer tags to avoid indexing privacy policies/contact links
        const endFooter = fullHtml.indexOf("<footer", tagStart);
        const endIdx = endFooter !== -1 ? endFooter : tagStart + 35000;
        return fullHtml.slice(tagStart, endIdx);
      }
    }
  }

  // Fallback: extract <body> content
  const bodyMatch = fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch ? bodyMatch[1] : fullHtml;
}

// ============================================================================
// DIFFERENTIAL HASHING (SHA-256)
// ============================================================================

function normalizeForHashing(content: string): string {
  return content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM|am|pm)?/g, "")
    .replace(/visitor\s*count[:\s]*\d+/gi, "")
    .replace(/last\s*updated[:\s]*.{0,30}/gi, "")
    .trim()
    .toLowerCase();
}

function computeHash(normalizedText: string): string {
  return createHash("sha256").update(normalizedText, "utf-8").digest("hex");
}

function hasContentChanged(portalId: string, content: string): boolean {
  const normalized = normalizeForHashing(content);
  const currentHash = computeHash(normalized);
  const previousHash = hashStore.get(portalId);

  hashStore.set(portalId, currentHash);

  if (!previousHash) {
    return true; // First poll
  }

  return currentHash !== previousHash;
}

// ============================================================================
// LINK EXTRACTION (HTML & REST API)
// ============================================================================

interface RawLink {
  title: string;
  href: string;
  dateText?: string | null;
}

/** Extracts links from an HTML container */
function extractLinksFromHtml(containerHtml: string, portal: PortalTarget): RawLink[] {
  const links: RawLink[] = [];
  const anchorRegex = /<a\s[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match;
  while ((match = anchorRegex.exec(containerHtml)) !== null) {
    const rawHref = match[1].trim();
    const rawTitle = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, " "));

    // Skip short or system links
    const lowerTitle = rawTitle.toLowerCase();
    if (
      !rawTitle ||
      rawTitle.length < 8 ||
      !rawHref ||
      rawHref === "#" ||
      ["website policies", "contact us", "privacy policy", "disclaimer", "feedback"].includes(lowerTitle)
    ) {
      continue;
    }

    const absoluteUrl = normalizeUrl(rawHref, portal.domain);
    if (!absoluteUrl) continue;

    links.push({ title: rawTitle, href: absoluteUrl });
  }

  return links;
}

/** Extracts links and notices from a JSON REST API response (e.g. SSC) */
function extractLinksFromApi(jsonString: string, portal: PortalTarget): RawLink[] {
  const links: RawLink[] = [];
  try {
    const parsed = JSON.parse(jsonString);
    const items = Array.isArray(parsed.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];

    for (const item of items) {
      const headline = item.headline || item.title || item.name;
      if (!headline) continue;

      let href = "";
      // Check attachment array (standard SSC format)
      if (item.attachments && Array.isArray(item.attachments) && item.attachments.length > 0) {
        const att = item.attachments[0];
        const normalizedPath = (att.path || "").replace(/\\/g, "/");
        href = `https://${portal.domain}/api/attachment/${normalizedPath}`;
      } else if (item.redirectUrl) {
        href = item.redirectUrl;
      } else if (item.url) {
        href = item.url;
      }

      if (!href) {
        href = `https://${portal.domain}/notice-board#${item.id || ""}`;
      }

      links.push({
        title: headline.trim(),
        href,
        dateText: item.createdAt || item.startDate || null,
      });
    }
  } catch (err) {
    console.warn(`[Sentinel] ${portal.id}: Failed to parse JSON API response`, err);
  }

  return links;
}

function normalizeUrl(rawHref: string, portalDomain: string): string | null {
  if (rawHref.startsWith("http://") || rawHref.startsWith("https://")) {
    return rawHref.replace(/^http:\/\//i, "https://");
  }
  if (rawHref.startsWith("//")) {
    return `https:${rawHref}`;
  }
  if (rawHref.includes(":") && !rawHref.startsWith("/")) {
    return null; // mailto, javascript, tel
  }
  const separator = rawHref.startsWith("/") ? "" : "/";
  return `https://${portalDomain}${separator}${rawHref}`;
}

// ============================================================================
// MAIN POLL ORCHESTRATOR
// ============================================================================

/**
 * Polls a single government portal through the complete Phase 1 pipeline.
 */
export async function pollPortal(portal: PortalTarget): Promise<PortalPollResult> {
  const startTime = Date.now();

  // 1. Fetch content
  const fetchResult = await fetchPortalContent(portal);
  if (!fetchResult.ok) {
    return {
      portalId: portal.id,
      hasChanged: false,
      newNotices: [],
      totalItemsScraped: 0,
      relevantItemsCount: 0,
      noiseItemsCount: 0,
      isReachable: false,
      error: fetchResult.error,
      latencyMs: Date.now() - startTime,
    };
  }

  // 2. Isolate container & Check hash differential
  const contentToInspect =
    portal.protocol === "REST_API"
      ? fetchResult.data
      : isolateContainer(fetchResult.data, portal.containerSelector);

  const changed = hasContentChanged(portal.id, contentToInspect);
  if (!changed) {
    return {
      portalId: portal.id,
      hasChanged: false,
      newNotices: [],
      totalItemsScraped: 0,
      relevantItemsCount: 0,
      noiseItemsCount: 0,
      isReachable: true,
      error: null,
      latencyMs: Date.now() - startTime,
    };
  }

  // 3. Extract raw links
  const rawLinks =
    portal.protocol === "REST_API"
      ? extractLinksFromApi(fetchResult.data, portal)
      : extractLinksFromHtml(contentToInspect, portal);

  // 4. Keyword filter & deduplication
  const newNotices: DetectedNotice[] = [];
  let noiseCount = 0;

  for (const link of rawLinks) {
    if (seenUrls.has(link.href)) {
      continue;
    }

    const filterResult = filterNoticeTitle(link.title);

    if (filterResult.isRelevant) {
      seenUrls.add(link.href);
      newNotices.push({
        rawTitle: link.title,
        url: link.href,
        dateText: link.dateText || null,
        portalId: portal.id,
        sourceDomain: portal.domain,
        categories: portal.categories,
        filterResult,
        detectedAt: new Date().toISOString(),
      });
    } else {
      noiseCount++;
    }
  }

  return {
    portalId: portal.id,
    hasChanged: true,
    newNotices,
    totalItemsScraped: rawLinks.length,
    relevantItemsCount: newNotices.length,
    noiseItemsCount: noiseCount,
    isReachable: true,
    error: null,
    latencyMs: Date.now() - startTime,
  };
}

// ============================================================================
// FULL SWEEP ORCHESTRATOR
// ============================================================================

/**
 * Runs a complete detection sweep across all portals in the registry.
 */
export async function runFullSweep(): Promise<PortalPollResult[]> {
  console.log(`\n[Sentinel] ━━━ Starting sweep across ${PORTAL_REGISTRY.length} portals ━━━`);
  const results: PortalPollResult[] = [];

  for (const portal of PORTAL_REGISTRY) {
    console.log(`[Sentinel] Polling: ${portal.name} (${portal.domain})...`);
    const result = await pollPortal(portal);

    if (!result.isReachable) {
      console.warn(`[Sentinel]   ⚠ UNREACHABLE: ${result.error}`);
    } else if (!result.hasChanged) {
      console.log(`[Sentinel]   ○ No change (hash matched)`);
    } else if (result.newNotices.length > 0) {
      console.log(`[Sentinel]   ★ ${result.newNotices.length} NEW NOTICE(S) DETECTED!`);
      for (const notice of result.newNotices) {
        console.log(`[Sentinel]     → [${notice.filterResult.inferredType}] ${notice.rawTitle}`);
        console.log(`[Sentinel]       ${notice.url}`);
      }
    } else {
      console.log(`[Sentinel]   ○ Content changed, filtered ${result.noiseItemsCount} noise items`);
    }

    console.log(`[Sentinel]   ⏱ ${result.latencyMs}ms`);
    results.push(result);
  }

  const totalNew = results.reduce((sum, r) => sum + r.newNotices.length, 0);
  console.log(`[Sentinel] ━━━ Sweep complete: ${totalNew} new relevant notice(s) detected ━━━\n`);

  return results;
}

export function resetHashStore(): void {
  hashStore.clear();
  seenUrls.clear();
  console.log("[Sentinel] Hash store and seen URLs cleared.");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
