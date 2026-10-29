// ============================================================================
// FILE: src/lib/sentinel/matcher.ts
// PURPOSE: Robust matching engine that connects raw scraped exam titles
//          (from government circulars) to canonical PrepPlatform ExamPhases.
//
// FEATURES:
//   - Word-boundary matching for short acronyms (prevents 'nda' matching 'calendar')
//   - Length-descending alias prioritization (matches multi-word phrases first)
//   - In-memory caching of live ExamPhase database IDs
// ============================================================================

import { prisma } from "@/lib/prisma";

// ============================================================================
// CANONICAL ALIAS DICTIONARY
// ============================================================================

const CANONICAL_ALIASES: Record<string, { canonicalName: string; category: string }> = {
  // Defence
  "national defence academy": { canonicalName: "NDA (Paper 1 - Mathematics)", category: "Defence Exams" },
  "naval academy": { canonicalName: "NDA (Paper 1 - Mathematics)", category: "Defence Exams" },
  "nda & na": { canonicalName: "NDA (Paper 1 - Mathematics)", category: "Defence Exams" },
  "nda": { canonicalName: "NDA (Paper 1 - Mathematics)", category: "Defence Exams" },
  "combined defence services": { canonicalName: "CDS", category: "Defence Exams" },
  "cds": { canonicalName: "CDS", category: "Defence Exams" },
  "air force common admission": { canonicalName: "AFCAT", category: "Defence Exams" },
  "afcat": { canonicalName: "AFCAT", category: "Defence Exams" },
  "airforce x & y": { canonicalName: "Airforce X & Y Group", category: "Defence Exams" },
  "airforce x": { canonicalName: "Airforce X & Y Group", category: "Defence Exams" },
  "airforce y": { canonicalName: "Airforce X & Y Group", category: "Defence Exams" },
  "agniveer vayu": { canonicalName: "Airforce X & Y Group", category: "Defence Exams" },

  // SSC (Long phrases first)
  "combined higher secondary (10+2)": { canonicalName: "SSC CHSL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "combined higher secondary": { canonicalName: "SSC CHSL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "chsl (10+2)": { canonicalName: "SSC CHSL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "chsl": { canonicalName: "SSC CHSL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "combined graduate level": { canonicalName: "SSC CGL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "cgl": { canonicalName: "SSC CGL (Tier 1)", category: "Staff Selection Commission (SSC)" },
  "sub-inspector in delhi police": { canonicalName: "SSC CPO (Paper 1)", category: "Staff Selection Commission (SSC)" },
  "central armed police forces": { canonicalName: "SSC CPO (Paper 1)", category: "Staff Selection Commission (SSC)" },
  "cpo": { canonicalName: "SSC CPO (Paper 1)", category: "Staff Selection Commission (SSC)" },
  "multi tasking (non-technical) staff": { canonicalName: "SSC MTS", category: "Staff Selection Commission (SSC)" },
  "multi tasking staff": { canonicalName: "SSC MTS", category: "Staff Selection Commission (SSC)" },
  "mts": { canonicalName: "SSC MTS", category: "Staff Selection Commission (SSC)" },
  "constable (gd)": { canonicalName: "SSC GD Constable", category: "Staff Selection Commission (SSC)" },
  "gd constable": { canonicalName: "SSC GD Constable", category: "Staff Selection Commission (SSC)" },
  "stenographer grade 'c' and 'd'": { canonicalName: "SSC Stenographer", category: "Staff Selection Commission (SSC)" },
  "stenographer": { canonicalName: "SSC Stenographer", category: "Staff Selection Commission (SSC)" },

  // Railways
  "non-technical popular categories": { canonicalName: "Railway RRB NTPC (CBT 1)", category: "Railways (RRB)" },
  "rrb ntpc": { canonicalName: "Railway RRB NTPC (CBT 1)", category: "Railways (RRB)" },
  "assistant loco pilot": { canonicalName: "RRB ALP (CBT 1)", category: "Railways (RRB)" },
  "rrb alp": { canonicalName: "RRB ALP (CBT 1)", category: "Railways (RRB)" },
  "rrb group d": { canonicalName: "RRB Group D", category: "Railways (RRB)" },
  "group d": { canonicalName: "RRB Group D", category: "Railways (RRB)" },

  // Banking
  "ibps probationary officers": { canonicalName: "IBPS PO (Prelims)", category: "Banking & Insurance" },
  "ibps po": { canonicalName: "IBPS PO (Prelims)", category: "Banking & Insurance" },
  "ibps clerk": { canonicalName: "IBPS Clerk (Prelims)", category: "Banking & Insurance" },
  "sbi probationary officers": { canonicalName: "SBI PO (Prelims)", category: "Banking & Insurance" },
  "sbi po": { canonicalName: "SBI PO (Prelims)", category: "Banking & Insurance" },
  "sbi junior associates": { canonicalName: "SBI Clerk (Prelims)", category: "Banking & Insurance" },
  "sbi clerk": { canonicalName: "SBI Clerk (Prelims)", category: "Banking & Insurance" },
  "rrb officer scale-i": { canonicalName: "RRB PO (Prelims)", category: "Banking & Insurance" },
  "rrb po": { canonicalName: "RRB PO (Prelims)", category: "Banking & Insurance" },
  "rrb office assistant": { canonicalName: "RRB Clerk (Prelims)", category: "Banking & Insurance" },
  "rrb clerk": { canonicalName: "RRB Clerk (Prelims)", category: "Banking & Insurance" },
  "rbi assistant": { canonicalName: "RBI Assistant (Prelims)", category: "Banking & Insurance" },

  // Engineering & Medical
  "joint entrance examination (main)": { canonicalName: "JEE Main", category: "Engineering Entrance" },
  "joint entrance examination": { canonicalName: "JEE Main", category: "Engineering Entrance" },
  "jee main": { canonicalName: "JEE Main", category: "Engineering Entrance" },
  "bitsat": { canonicalName: "BITSAT", category: "Engineering Entrance" },
  "national eligibility cum entrance test": { canonicalName: "NEET UG", category: "Medical Entrance" },
  "neet ug": { canonicalName: "NEET UG", category: "Medical Entrance" },
  "neet": { canonicalName: "NEET UG", category: "Medical Entrance" },

  // Civil Services
  "civil services examination": { canonicalName: "UPSC CSE (Prelims)", category: "Civil Services (UPSC & State)" },
  "civil services (preliminary)": { canonicalName: "UPSC CSE (Prelims)", category: "Civil Services (UPSC & State)" },
  "civil services": { canonicalName: "UPSC CSE (Prelims)", category: "Civil Services (UPSC & State)" },
  "cse": { canonicalName: "UPSC CSE (Prelims)", category: "Civil Services (UPSC & State)" },
};

// Sort aliases by length descending (longest phrases matched first)
const SORTED_ALIASES = Object.entries(CANONICAL_ALIASES).sort(
  (a, b) => b[0].length - a[0].length
);

// In-memory cache for ExamPhase IDs: canonicalName -> id
let phaseIdCache: Map<string, string> | null = null;
let lastCacheRefresh = 0;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

async function getPhaseIdMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (phaseIdCache && now - lastCacheRefresh < CACHE_TTL_MS) {
    return phaseIdCache;
  }

  try {
    const phases = await prisma.examPhase.findMany({
      select: { id: true, name: true }
    });

    const map = new Map<string, string>();
    for (const p of phases) {
      map.set(p.name.toLowerCase().trim(), p.id);
    }

    phaseIdCache = map;
    lastCacheRefresh = now;
    return map;
  } catch (err) {
    console.warn("[Matcher] Could not query database for ExamPhases:", err);
    return phaseIdCache || new Map();
  }
}

// ============================================================================
// PUBLIC API
// ============================================================================

export interface MatchResult {
  canonicalName: string;
  category: string;
  examPhaseId: string | null;
  matchConfidence: number;
}

/**
 * Matches a raw circular title or AI-generated exam name against the
 * platform's canonical ExamPhases.
 */
export async function matchExamTaxonomy(
  rawText: string,
  fallbackCategory = "General"
): Promise<MatchResult> {
  const lower = rawText.toLowerCase();
  const phaseMap = await getPhaseIdMap();

  // 1. Prioritized alias matching (longest phrases first + word boundaries for short acronyms)
  for (const [alias, target] of SORTED_ALIASES) {
    const isMatched =
      alias.length <= 4
        ? new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower)
        : lower.includes(alias);

    if (isMatched) {
      const dbId = phaseMap.get(target.canonicalName.toLowerCase().trim()) || null;
      return {
        canonicalName: target.canonicalName,
        category: target.category,
        examPhaseId: dbId,
        matchConfidence: 0.95
      };
    }
  }

  // 2. Direct match against live database ExamPhase names
  for (const [phaseName, id] of phaseMap.entries()) {
    if (lower.includes(phaseName)) {
      return {
        canonicalName: phaseName,
        category: fallbackCategory,
        examPhaseId: id,
        matchConfidence: 0.90
      };
    }
  }

  // 3. Fallback
  return {
    canonicalName: rawText.slice(0, 60).trim(),
    category: fallbackCategory,
    examPhaseId: null,
    matchConfidence: 0.30
  };
}
