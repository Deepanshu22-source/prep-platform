import { GoogleGenAI } from "@google/genai";

export interface LiveExamNewsItem {
  title: string;
  sourceName: string;
  sourceUrl: string;
  articleUrl: string;
  publishedAt: string;
  ageLabel: string;
  isOfficialGovDomain: boolean;
}

interface CachedPulseEntry {
  fetchedAt: number;
  items: LiveExamNewsItem[];
}

const PULSE_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour RAM cache = ₹0 repeat cost
const MAX_CACHE_ENTRIES = 100;
const pulseCache = new Map<string, CachedPulseEntry>();

const CLICKBAIT_SPAM_REGEX =
  /\b(expected\s+soon\s*\?|rumou?r|viral\s+claim|fake\s+notice|coaching\s+discount|coupon\s+code|buy\s+test\s+series|watch\s+live\s+class|practice\s+paper\s+set|solution\s+to\s+question|^ndli:)\b/i;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function formatAgeLabel(pubMs: number, nowMs: number): string {
  if (!Number.isFinite(pubMs) || pubMs <= 0) return "Recent";
  const diffHours = Math.max(0, Math.floor((nowMs - pubMs) / 3_600_000));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 30) return `${diffDays}d ago`;
  return new Date(pubMs).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function parseRssXmlItems(xml: string, nowMs: number): LiveExamNewsItem[] {
  const items: LiveExamNewsItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle =
      block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "";
    const rawLink = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "";
    const rawPubDate =
      block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "";
    const sourceMatch = block.match(
      /<source(?:\s+url="([^"]*)")?>([\s\S]*?)<\/source>/i
    );

    let title = decodeXmlEntities(rawTitle);
    const sourceName = decodeXmlEntities(sourceMatch?.[2] || "News Desk");
    const sourceUrl = decodeXmlEntities(sourceMatch?.[1] || "");
    const articleUrl = decodeXmlEntities(rawLink);

    // Strip trailing " - Source Name" from Google News RSS title
    if (sourceName && title.endsWith(` - ${sourceName}`)) {
      title = title.slice(0, -` - ${sourceName}`.length).trim();
    }

    if (
      !title ||
      !articleUrl ||
      CLICKBAIT_SPAM_REGEX.test(title) ||
      /\bndl\.gov\.in\b/i.test(sourceUrl)
    ) {
      continue;
    }

    const pubMs = Date.parse(rawPubDate);
    // Drop stale articles older than 150 days so old cycle news is never confused with latest
    if (Number.isFinite(pubMs) && nowMs - pubMs > 150 * 86_400_000) {
      continue;
    }

    const isOfficialGovDomain =
      /\.(gov\.in|nic\.in|ac\.in)\b/i.test(sourceUrl) ||
      /\b(ibps\.in|sbi\.co\.in|cisce\.org)\b/i.test(sourceUrl);

    items.push({
      title,
      sourceName,
      sourceUrl: sourceUrl || articleUrl,
      articleUrl,
      publishedAt: Number.isFinite(pubMs)
        ? new Date(pubMs).toISOString()
        : new Date(nowMs).toISOString(),
      ageLabel: formatAgeLabel(pubMs, nowMs),
      isOfficialGovDomain,
    });
  }

  return items;
}

/**
 * Extracts a clean Indian exam name from ANY student query — including State PSCs,
 * Police, Defence, Teaching, Engineering, Medical, Banking, Railways, and SSC.
 */
export function extractAnyIndianExamTopic(
  userMessage: string,
  fallbackExam: string
): string {
  const m = (userMessage || "").trim();

  const broadExamPatterns: Array<[RegExp, string]> = [
    [/\b(railway\s*ntpc|rrb\s*ntpc|\bntpc\b)\b|रेलवे\s*एनटीपीसी|एनटीपीसी/i, "RRB NTPC"],
    [/\b(railway\s*group\s*d|rrb\s*group\s*d|group\s*d|rrc\s*level\s*1)\b|ग्रुप\s*डी/i, "RRB Group D"],
    [/\b(rrb\s*alp|assistant\s*loco\s*pilot|rrb\s*technician)\b|लोको\s*पायलट/i, "RRB ALP Technician"],
    [/\b(rrb\s*je|railway\s*junior\s*engineer)\b/i, "RRB JE"],
    [/\b(ssc\s*cgl|\bcgl\b)\b|एसएससी\s*सीजीएल|सीजीएल/i, "SSC CGL"],
    [/\b(ssc\s*chsl|\bchsl\b)\b|सीएचएसएल/i, "SSC CHSL"],
    [/\b(ssc\s*gd|gd\s*constable)\b|एसएससी\s*जीडी/i, "SSC GD Constable"],
    [/\b(ssc\s*mts|\bmts\b|havaldar)\b|एसएससी\s*एमटीएस/i, "SSC MTS"],
    [/\b(ssc\s*cpo|\bcpo\b|delhi\s*police\s*si)\b/i, "SSC CPO"],
    [/\b(ssc\s*je)\b/i, "SSC JE"],
    [/\b(ssc\s*steno|stenographer)\b/i, "SSC Stenographer"],
    [/\b(upsc\s*cse|civil\s*services|\bias\b|\bips\b)\b|यूपीएससी/i, "UPSC Civil Services"],
    [/\b(upsc\s*nda|\bnda\b)\b|एनडीए/i, "UPSC NDA"],
    [/\b(upsc\s*cds|\bcds\b)\b|सीडीएस/i, "UPSC CDS"],
    [/\b(upsc\s*capf|\bcapf\s*ac\b)\b/i, "UPSC CAPF"],
    [/\b(afcat|agniveer\s*vayu|air\s*force)\b/i, "AFCAT Indian Air Force"],
    [/\b(agniveer|indian\s*army\s*cee|indian\s*navy\s*ssr)\b|अग्निवीर/i, "Agniveer Recruitment"],
    [/\b(ibps\s*po)\b|आईबीपीएस\s*पीओ/i, "IBPS PO"],
    [/\b(ibps\s*clerk)\b/i, "IBPS Clerk"],
    [/\b(ibps\s*rrb)\b/i, "IBPS RRB"],
    [/\b(sbi\s*po)\b|एसबीआई\s*पीओ/i, "SBI PO"],
    [/\b(sbi\s*clerk|sbi\s*junior\s*associate)\b/i, "SBI Clerk"],
    [/\b(rbi\s*grade\s*b|rbi\s*assistant)\b/i, "RBI Grade B Assistant"],
    [/\b(lic\s*aao|lic\s*ado|niacl)\b/i, "LIC AAO"],
    [/\b(jee\s*advanced)\b/i, "JEE Advanced"],
    [/\b(jee\s*main|jee\s*mains|\bjee\b)\b|जेईई/i, "JEE Main"],
    [/\b(neet\s*pg)\b/i, "NEET PG"],
    [/\b(neet\s*ug|\bneet\b)\b|नीट/i, "NEET UG"],
    [/\b(cuet\s*pg)\b/i, "CUET PG"],
    [/\b(cuet\s*ug|\bcuet\b)\b|सीयूईटी/i, "CUET UG"],
    [/\b(ugc\s*net|csir\s*net)\b|यूजीसी\s*नेट/i, "UGC NET"],
    [/\b(ctet|central\s*teacher\s*eligibility)\b|सीटीईटी/i, "CTET"],
    [/\b(gate\s*20\d{2}|\bgate\s*exam\b|\bgate\b)\b/i, "GATE Exam"],
    [/\b(cat\s*20\d{2}|\biim\s*cat\b)\b/i, "CAT IIM"],
    [/\b(clat|aiLet)\b/i, "CLAT"],
    [/\b(bpsc|bihar\s*psc|bihar\s*tre|bssc|bihar\s*police)\b|बीपीएससी|बिहार\s*पुलिस/i, "BPSC Bihar Exam"],
    [/\b(up\s*police|uppbpb)\b|यूपी\s*पुलिस/i, "UP Police Recruitment"],
    [/\b(uppsc|uppcs|upsssc\s*pet|ro\s*aro)\b|यूपीपीएससी/i, "UPPSC UPSSSC"],
    [/\b(mppsc|mpesb|vyapam)\b/i, "MPPSC MPESB"],
    [/\b(rpsc|rssb|reet|rajasthan\s*cet)\b/i, "RPSC Rajasthan Exam"],
    [/\b(wbpsc|wbcs|mpsc|tnpsc|kpsc|appsc|tspsc|gpsc|opsc|jpsc|hpsc|hssc|ukpsc)\b/i, m.match(/\b(wbpsc|wbcs|mpsc|tnpsc|kpsc|appsc|tspsc|gpsc|opsc|jpsc|hpsc|hssc|ukpsc)\b/i)?.[0]?.toUpperCase() || "State PSC"],
    [/\b(cbse\s*class\s*10|cbse\s*class\s*12|cbse\s*board)\b|सीबीएसई/i, "CBSE Board Exam"],
  ];

  const matchedTopics: string[] = [];
  for (const [rx, canonical] of broadExamPatterns) {
    if (rx.test(m) && !matchedTopics.includes(canonical)) {
      matchedTopics.push(canonical);
    }
  }

  if (matchedTopics.length > 0) {
    return matchedTopics.slice(0, 2).join(" & ");
  }

  return fallbackExam
    ? fallbackExam.replace(/\(.*?\)/g, "").trim()
    : "";
}

/**
 * Fetches real, recent Indian exam news & official portal updates via Google News RSS
 * using standard HTTP fetch (₹0 API search fee, Free-Tier safe, 1-hour RAM cache).
 */
export async function fetchLiveExamPulseRss(
  examTopic: string
): Promise<LiveExamNewsItem[]> {
  const cleanTopic = (examTopic || "SSC CGL").trim();
  const cacheKey = cleanTopic.toLowerCase();
  const nowMs = Date.now();

  const hit = pulseCache.get(cacheKey);
  if (hit && nowMs - hit.fetchedAt < PULSE_CACHE_TTL_MS) {
    return hit.items;
  }

  const subTopics = cleanTopic
    .split(/\s*&\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const topicExpr =
    subTopics.length > 1
      ? `(${subTopics.map((s) => `"${s}"`).join(" OR ")})`
      : `"${cleanTopic}"`;

  const qGov = `${topicExpr} (notification OR vacancy OR "admit card" OR "exam date" OR result) (site:gov.in OR site:nic.in OR site:nta.ac.in OR site:ibps.in OR site:sbi.co.in) -site:ndl.gov.in`;
  const qNews = `${topicExpr} (notification OR "admit card" OR "exam date" OR result OR "application form" OR vacancies OR seats) -site:ndl.gov.in when:90d`;

  const urls = [
    `https://news.google.com/rss/search?q=${encodeURIComponent(
      qGov
    )}&hl=en-IN&gl=IN&ceid=IN:en`,
    `https://news.google.com/rss/search?q=${encodeURIComponent(
      qNews
    )}&hl=en-IN&gl=IN&ceid=IN:en`,
  ];

  try {
    const responses = await Promise.allSettled(
      urls.map((u) =>
        fetch(u, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; PrepPlatformExamPulse/1.1)",
            Accept: "application/rss+xml, application/xml, text/xml",
          },
          signal: AbortSignal.timeout(3600),
        }).then((r) => (r.ok ? r.text() : ""))
      )
    );

    const combined: LiveExamNewsItem[] = [];
    for (const res of responses) {
      if (res.status === "fulfilled" && res.value) {
        combined.push(...parseRssXmlItems(res.value, nowMs));
      }
    }

    // Deduplicate by normalized title prefix & sort: Official .gov.in first, then newest pubDate
    const seen = new Set<string>();
    const deduped: LiveExamNewsItem[] = [];
    combined.sort((a, b) => {
      if (a.isOfficialGovDomain !== b.isOfficialGovDomain) {
        return a.isOfficialGovDomain ? -1 : 1;
      }
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    });

    for (const item of combined) {
      const normKey = item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .slice(0, 48);
      if (seen.has(normKey)) continue;
      seen.add(normKey);
      deduped.push(item);
      if (deduped.length >= 5) break;
    }

    if (pulseCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = pulseCache.keys().next().value;
      if (oldestKey) pulseCache.delete(oldestKey);
    }
    pulseCache.set(cacheKey, { fetchedAt: nowMs, items: deduped });
    return deduped;
  } catch {
    return [];
  }
}

export interface LiveVerifiedExamFactsResult {
  factsSummary: string;
  sources: LiveExamNewsItem[];
  cached: boolean;
}

const LIVE_FACTS_TTL_MS = 30 * 60 * 1000; // 30 minutes RAM cache (0 DB bytes, 0ms repeat hits)
const liveFactsCache = new Map<
  string,
  { fetchedAt: number; factsSummary: string; sources: LiveExamNewsItem[] }
>();

/**
 * Uses Gemini + Live Google Search Grounding (`tools: [{ googleSearch: {} }]`) to pull exact,
 * up-to-date current-cycle exam facts:
 * - Total Seats / Vacancies (notified & revised)
 * - Form / Application Start & Last Date
 * - Exam Dates (Tier-1 / Prelims / CBT-1 & Tier-2 / Mains)
 * - Admit Card / City Intimation / Answer Key / Result Release Dates & Current Status
 */
export async function fetchLiveVerifiedExamFacts(
  examTopic: string
): Promise<LiveVerifiedExamFactsResult> {
  const cleanTopic = (examTopic || "SSC CGL").trim();
  const cacheKey = cleanTopic.toLowerCase();
  const nowMs = Date.now();

  const cached = liveFactsCache.get(cacheKey);
  if (cached && nowMs - cached.fetchedAt < LIVE_FACTS_TTL_MS) {
    return {
      factsSummary: cached.factsSummary,
      sources: cached.sources,
      cached: true,
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { factsSummary: "", sources: [], cached: false };
  }

  const todayStr = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const ai = new GoogleGenAI({ apiKey });
  const modelsToTry = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

  for (const model of modelsToTry) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: `Today is ${todayStr} (India IST). Search official Indian government / commission sources and provide the EXACT latest current examination cycle facts for "${cleanTopic}":
1. Current Cycle Year / Notification Name & Official Portal URL
2. Total Seats / Vacancies Available (exact notified count and any revised vacancy count; mention post/category highlights if available, or state clearly if vacancies are not yet notified)
3. Online Form / Application Dates (Notification release date, Form Start Date, Form Last Date & Fee Deadline)
4. Official Exam Dates (Prelims / Tier-1 / CBT-1 dates and Mains / Tier-2 / PET dates)
5. Admit Card & City Intimation Slip Dates / Latest Status (plus Answer Key or Result status as of ${todayStr})
6. Any Latest Syllabus / Exam Pattern Update for the current cycle.
Keep facts compact, exact, and strictly date-stamped with years (never guess unannounced dates; mark unannounced stages as "Yet to be notified on official portal").`,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.1,
          maxOutputTokens: 520,
        },
      });

      const text = String(res.text || "").trim();
      if (!text) continue;

      const rawChunks: any[] =
        (res as any).candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources: LiveExamNewsItem[] = [];
      const seenDomains = new Set<string>();

      for (const ch of rawChunks) {
        const uri = String(ch?.web?.uri || "").trim();
        const rawTitle = String(ch?.web?.title || "").trim();
        if (!uri || !rawTitle || /ndl\.gov\.in/i.test(rawTitle)) continue;
        const domainKey = rawTitle.toLowerCase();
        if (seenDomains.has(domainKey)) continue;
        seenDomains.add(domainKey);

        const isGov = /\.(gov\.in|nic\.in|ac\.in)\b/i.test(rawTitle);
        sources.push({
          title: `${cleanTopic} — Verified Live Update (${rawTitle})`,
          sourceName: rawTitle,
          sourceUrl: rawTitle.startsWith("http") ? rawTitle : `https://${rawTitle}`,
          articleUrl: uri,
          publishedAt: new Date(nowMs).toISOString(),
          ageLabel: "Live Verified",
          isOfficialGovDomain: isGov,
        });
        if (sources.length >= 4) break;
      }

      if (liveFactsCache.size >= 80) {
        const oldest = liveFactsCache.keys().next().value;
        if (oldest) liveFactsCache.delete(oldest);
      }
      liveFactsCache.set(cacheKey, {
        fetchedAt: nowMs,
        factsSummary: text,
        sources,
      });

      return {
        factsSummary: text,
        sources,
        cached: false,
      };
    } catch (err) {
      console.warn(`[LiveExamPulse] Google Search grounding fallback (${model}):`, err);
    }
  }

  return { factsSummary: "", sources: [], cached: false };
}
