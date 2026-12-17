import { prisma } from "@/lib/prisma";
import { normalizeOfficialKey } from "@/lib/examUtils";
import { parseExplanation } from "@/lib/hintEngine";
import {
  INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
  isPseudoQuestion,
  sanitizeQuestionRecord,
} from "@/lib/questionSanitizer";
import { resolveExamPhaseRecord } from "./examResolver";
import { callModelJson } from "./modelGateway";

export interface PyqSource {
  id: string;
  exam: string;
  year: number;
  shift: string | null;
  subject: string;
  chapterId: string;
  chapter: string;
  type: string;
  difficulty: string;
  text: string;
  options: { label: string; text: string }[];
  correctAnswer: string;
  verifiedSolution: string | null;
}

export interface PyqSearchResult {
  sources: PyqSource[];
  contextSufficient: boolean;
  resolvedExamName: string;
  matchedChapters: string[];
}

export type AdaptiveDifficultyTarget = "EASY" | "MEDIUM" | "HARD" | "PROGRESSIVE";

export interface SearchRelevantPyqsParams {
  query?: string;
  targetExam?: string;
  questionId?: string;
  chapterId?: string;
  chapterName?: string;
  limit?: number;
  skipSemanticExpansion?: boolean;
  preResolvedPhase?: { id: string; name: string } | null;
  preferredDifficulty?: AdaptiveDifficultyTarget;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "which", "when",
  "where", "how", "why", "explain", "teach", "me", "about", "please", "question",
  "questions", "pyq", "pyqs", "solve", "shortcut", "trick", "formula", "concept",
  "topic", "chapter", "give", "practice", "help", "understand", "example",
  "kya", "hai", "kaise", "samjhao", "batao", "aur", "mein", "ke", "ka", "ki",
  "wala", "wale", "sawal", "mujhe", "hum", "karo", "kare", "hota", "ba", "raua",
]);

/**
 * Deterministic Indic & Hinglish -> Canonical English Syllabus Topic Map.
 * Covers all 15 Bharat languages & regional varieties (Hindi, Hinglish, Bhojpuri, Awadhi,
 * Urdu, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Odia, Punjabi) at 0ms latency.
 */
const INDIC_TOPIC_SYNONYMS: Array<{ patterns: string[]; englishTokens: string[] }> = [
  {
    patterns: ["चक्रवृद्धि", "साधारण ब्याज", "ब्याज", "byaj", "vyaj", "व्याज", "चक्रवाढ", "সুদ", "வட்டி", "వడ్డీ", "વ્યાજ", "ಬಡ್ಡಿ", "പലിശ", "ସୁଧ", "ਵਿਆਜ", "سود", "مرکب سود", "سادہ سود"],
    englishTokens: ["interest", "compound", "simple"],
  },
  {
    patterns: ["लाभ", "हानि", "बट्टा", "छूट", "labh", "hani", "नफा", "तोटा", "सवलत", "লাভ", "ক্ষতি", "இலாப", "நஷ்டம்", "లాభం", "నష్టం", "નફો", "ખોટ", "ಲಾಭ", "ನಷ್ಟ", "ലാഭം", "നഷ്ടം", "ଲାଭ", "କ୍ଷତି", "ਲਾਭ", "ਹਾਣੀ", "منافع", "نقصان", "رعایت"],
    englishTokens: ["profit", "loss", "discount"],
  },
  {
    patterns: ["प्रतिशत", "pratishat", "शेकडेवारी", "टक्केवारी", "শতকরা", "শতাংশ", "சதவீதம்", "శాతం", "ટકાવારી", "ટકા", "ಶೇಕಡಾ", "ശതമാനം", "ପ୍ରତିଶତ", "ਪ੍ਰਤੀਸ਼ਤ", "فیصد"],
    englishTokens: ["percentage"],
  },
  {
    patterns: ["चाल", "रेलगाड़ी", "नाव", "धारा", "वेग", "সময় ও দূরত্ব", "গতিবেগ", "ট্রেন", "வேகம்", "వేగం", "ઝડપ", "ವೇಗ", "വേഗത", "ବେଗ", "ਚਾਲ", "رفتار", "ٹرین", "کشتی"],
    englishTokens: ["time", "speed", "train", "boat"],
  },
  {
    patterns: ["दूरी", "अंतर", "দূরত্ব", "தூரம்", "దూరం", "અંતર", "ದೂರ", "ദൂരം", "ଦୂରତା", "ਦੂਰੀ", "فاصلہ"],
    englishTokens: ["distance"],
  },
  {
    patterns: ["समय और कार्य", "कार्य", "पाइप", "टंकी", "kaam", "काळ काम", "সময় ও কার্য", "வேலை", "పని", "కాలం", "કામ", "ಕೆಲಸ", "ജോലി", "କାର୍ଯ୍ୟ", "ਕੰਮ", "کام اور وقت", "نل اور حوض"],
    englishTokens: ["time", "work", "pipe", "cistern"],
  },
  {
    patterns: ["अनुपात", "समानुपात", "anupat", "गुणोत्तर", "प्रमाण", "অনুপাত", "விகிதம்", "నిష్పత్తి", "ગુણોત્તર", "ಅನುಪಾತ", "അനുപാതം", "ଅନୁପାତ", "ਅਨੁਪਾਤ", "تناسب", "نسبت"],
    englishTokens: ["ratio", "proportion"],
  },
  {
    patterns: ["मिश्रण", "मिसळ", "মিশ্রণ", "கலவை", "మిశ్రమం", "મિશ્રણ", "ಮಿಶ್ರಣ", "മിശ്രിതം", "ମିଶ୍ରଣ", "ਮਿਸ਼ਰਣ", "آمیزہ"],
    englishTokens: ["mixture", "alligation"],
  },
  {
    patterns: ["औसत", "ausat", "सरासरी", "গড়", "சராசரி", "సగటు", "સરેરાશ", "ಸರಾಸರಿ", "ശരാശരി", "ହାରାହାରି", "ਔਸਤ", "اوسط"],
    englishTokens: ["average"],
  },
  {
    patterns: ["त्रिकोणमिति", "ऊंचाई और दूरी", "त्रिकोणमिती", "ত্রিকোণমিতি", "முக்கோணவியல்", "త్రికోణమితి", "ત્રિકોણમિતિ", "ತ್ರಿಕೋನಮಿತಿ", "ത്രികോണമിതി", "ତ୍ରିକୋଣମିତି", "ਤ੍ਰਿਕੋਣਮਿਤੀ", "مثلثیات"],
    englishTokens: ["trigonometry", "trigonometric", "height"],
  },
  {
    patterns: ["ज्यामिति", "त्रिभुज", "वृत्त", "भूमिती", "वर्तुळ", "জ্যামিতি", "বৃত্ত", "வடிவியல்", "రేఖాగణితం", "ભૂમિતિ", "ರೇಖಾಗಣಿತ", "ജ്യാമിതി", "ଜ୍ୟାମିତି", "ਜਿਆਮਿਤੀ", "ہندسہ", "مثلث", "دائرہ"],
    englishTokens: ["geometry", "triangle", "circle"],
  },
  {
    patterns: ["क्षेत्रमिति", "क्षेत्रफल", "आयतन", "महत्तम", "परिमिती", "घनफळ", "পরিমিতি", "ক্ষেত্রফল", "அளவியல்", "رقبہ", "حجم", "مساحت"],
    englishTokens: ["mensuration", "area", "volume"],
  },
  {
    patterns: ["बीजगणित", "समीकरण", "বীজগণিত", "இயற்கணிதம்", "الجبرا", "مساوات"],
    englishTokens: ["algebra", "equation"],
  },
  {
    patterns: ["संख्या पद्धति", "विभाज्यता", "लघुत्तम", "महत्तम", "संख्याज्ञान", "সংখ্যা তত্ত্ব", "எண்", "عدد", "تقسیم پذیری"],
    englishTokens: ["number", "system", "divisibility", "lcm", "hcf"],
  },
  {
    patterns: ["प्रायिकता", "संभाव्यता", "সম্ভাবনা", "நிகழ்தகவு", "احتمال"],
    englishTokens: ["probability"],
  },
  {
    patterns: ["रक्त संबंध", "रिश्ते", "नातेसंबंध", "রক্তের সম্পর্ক", "இரத்த உறவு", "خونی رشتے"],
    englishTokens: ["blood", "relation"],
  },
  {
    patterns: ["श्रृंखला", "कोडिंग", "डिकोडिंग", "सादृश्यता", "मालिका", "ক্রম", "தொடர்", "سلسلہ"],
    englishTokens: ["series", "coding", "analogy"],
  },
];

function expandIndicSynonyms(input: string): string[] {
  const lower = input.toLowerCase();
  const matched = new Set<string>();
  for (const entry of INDIC_TOPIC_SYNONYMS) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      for (const tok of entry.englishTokens) {
        matched.add(tok);
      }
    }
  }
  return Array.from(matched);
}

function extractCleanTokens(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s%+-]/gi, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    .slice(0, 8);
}

function formatVerifiedSolution(aiExplanation: unknown): string | null {
  const parsed = parseExplanation(aiExplanation);
  if (!parsed) return null;
  const parts: string[] = [];
  if (parsed.examTrick) parts.push(`Shortcut: ${parsed.examTrick}`);
  if (parsed.formula) parts.push(`Formula: ${parsed.formula}`);
  if (parsed.stepByStep) parts.push(`Steps: ${parsed.stepByStep}`);
  else if (parsed.concept) parts.push(`Concept: ${parsed.concept}`);
  if (parts.length === 0) return null;
  return parts.join("\n").slice(0, 900);
}

function inferEffectivePyqDifficulty(
  rawText: string,
  dbDifficulty?: string | null
): "EASY" | "MEDIUM" | "HARD" {
  const upper = String(dbDifficulty || "MEDIUM").toUpperCase();
  if (upper === "EASY" || upper === "HARD") {
    return upper;
  }
  // Over 80% of bulk-ingested PYQs carry the schema default "MEDIUM"; infer intrinsic
  // 1-step vs. multi-step complexity so mastery-adaptive selection works across every exam.
  const plain = rawText
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  const hasHardMarkers =
    /\b(statement\s*[i1]\b|assertion\b|successive\s+discounts?|dishonest|compounded\s+(?:half|quarterly|\d+-monthly)|remainder\s+when|three\s+items|respectively.*respectively|which\s+of\s+the\s+above\s+statements?)\b|\\sqrt|\\frac\{[^}]*\\frac/i.test(
      plain
    );
  const numClusters = (plain.match(/\d+(?:[.,]\d+)?%?/g) || []).length;
  const sentences = plain.split(/[.?!]+/).filter((s) => s.trim().length > 0).length;

  if (hasHardMarkers || plain.length >= 235 || (plain.length >= 195 && numClusters >= 5)) {
    return "HARD";
  }
  if (plain.length <= 155 && numClusters <= 4 && sentences <= 3) {
    return "EASY";
  }
  return "MEDIUM";
}

function toPyqSource(rawQ: any): PyqSource | null {
  const sanitized = sanitizeQuestionRecord(rawQ);
  if (!sanitized?.text || isPseudoQuestion(sanitized.text)) {
    return null;
  }

  const options: { label: string; text: string }[] = [];
  const rawOpts: Array<[string, string | null | undefined]> = [
    ["A", sanitized.optA],
    ["B", sanitized.optB],
    ["C", sanitized.optC],
    ["D", sanitized.optD],
    ["E", sanitized.optE],
  ];
  for (const [label, val] of rawOpts) {
    if (val && val.trim()) {
      options.push({ label, text: val.trim() });
    }
  }

  const normalizedKey =
    (sanitized.type || "MCQ") === "MCQ" && options.length >= 2
      ? normalizeOfficialKey(
          sanitized.correctAnswer,
          options.map((o) => o.text)
        )
      : null;

  return {
    id: sanitized.id,
    exam: sanitized.examPhase?.name || "Official Exam",
    year: sanitized.year || 2024,
    shift: sanitized.shift || null,
    subject: sanitized.subject?.name || sanitized.chapter?.subject?.name || "General",
    chapterId: sanitized.chapterId,
    chapter: sanitized.chapter?.name || "General Topic",
    type: sanitized.type || "MCQ",
    difficulty: inferEffectivePyqDifficulty(sanitized.text, sanitized.difficulty),
    text: sanitized.text.slice(0, 900),
    options,
    correctAnswer: normalizedKey?.letter || sanitized.correctAnswer || "",
    verifiedSolution: formatVerifiedSolution(sanitized.aiExplanation),
  };
}

/**
 * Clean RAG Retrieval Interface across 262,559 Official PYQs.
 * Uses 0 MB vector overhead in Supabase Postgres by combining:
 * 1. Exact Question + Sibling Chapter PYQ lookup (when `questionId` is provided)
 * 2. Gemini-Lite Semantic Chapter & English Keyword Expansion (supports Hindi, Hinglish, & informal phrasing)
 * 3. Indexed PostgreSQL lookup (`@@index([chapterId])`, `@@index([examPhaseId])`) + relevance scoring
 */
// Warm-instance RAM caches to skip repeated DB lookups & COUNT(*) chapter scans during multi-turn tutoring
const questionByIdLru = new Map<string, { row: any; expiresAt: number }>();
const chaptersByPhaseLru = new Map<string, { rows: any[]; expiresAt: number }>();
const PYQ_CACHE_TTL_MS = 30 * 60 * 1000;

export async function searchRelevantPyqs(
  params: SearchRelevantPyqsParams
): Promise<PyqSearchResult> {
  const limit = Math.min(Math.max(params.limit || 5, 1), 8);

  // 1. Direct Question ID path (0ms RAM cache hit on follow-up doubts; skips sibling query when limit === 1)
  if (params.questionId) {
    const cachedQ = questionByIdLru.get(params.questionId);
    let exact =
      cachedQ && cachedQ.expiresAt > Date.now() ? cachedQ.row : null;

    if (!exact) {
      exact = await prisma.question.findUnique({
        where: { id: params.questionId },
        include: {
          examPhase: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
        },
      });
      if (exact) {
        if (questionByIdLru.size >= 200) {
          const oldest = questionByIdLru.keys().next().value;
          if (oldest) questionByIdLru.delete(oldest);
        }
        questionByIdLru.set(params.questionId, {
          row: exact,
          expiresAt: Date.now() + PYQ_CACHE_TTL_MS,
        });
      }
    }

    if (exact) {
      const primarySource = toPyqSource(exact);
      if (limit <= 1 && primarySource) {
        return {
          sources: [primarySource],
          contextSufficient: true,
          resolvedExamName: exact.examPhase?.name || params.targetExam || "Official Exam",
          matchedChapters: exact.chapter?.name ? [exact.chapter.name] : [],
        };
      }

      const siblingRows = await prisma.question.findMany({
        where: {
          chapterId: exact.chapterId,
          id: { not: exact.id },
          NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
        },
        include: {
          examPhase: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
        },
        orderBy: { year: "desc" },
        take: limit + 2,
      });

      const siblings = siblingRows
        .map(toPyqSource)
        .filter((s): s is PyqSource => Boolean(s))
        .slice(0, Math.max(0, limit - 1));

      const sources = primarySource ? [primarySource, ...siblings] : siblings;
      return {
        sources,
        contextSufficient: sources.length > 0,
        resolvedExamName: exact.examPhase?.name || params.targetExam || "Official Exam",
        matchedChapters: exact.chapter?.name ? [exact.chapter.name] : [],
      };
    }
  }

  // 2. Resolve target exam phase & its chapter catalog (cached in RAM for 30m to avoid repeated COUNT(*) subqueries)
  const phase = params.preResolvedPhase || (await resolveExamPhaseRecord(params.targetExam));
  if (!phase) {
    return {
      sources: [],
      contextSufficient: false,
      resolvedExamName: params.targetExam || "SSC CGL (Tier 1)",
      matchedChapters: [],
    };
  }

  const cachedCh = chaptersByPhaseLru.get(phase.id);
  let chapters =
    cachedCh && cachedCh.expiresAt > Date.now() ? cachedCh.rows : null;
  if (!chapters) {
    chapters = await prisma.chapter.findMany({
      where: {
        subject: { examPhaseId: phase.id },
        OR: [{ status: null }, { status: { not: "REMOVED" } }],
      },
      select: {
        id: true,
        name: true,
        subject: { select: { id: true, name: true } },
        _count: { select: { questions: true } },
      },
    });
    chaptersByPhaseLru.set(phase.id, {
      rows: chapters,
      expiresAt: Date.now() + PYQ_CACHE_TTL_MS,
    });
  }

  const populatedChapters = chapters.filter((c) => c._count.questions > 0);
  const rawQuery = (params.query || params.chapterName || "").trim();

  // Direct chapterId shortcut
  if (params.chapterId) {
    const targetCh = populatedChapters.find((c) => c.id === params.chapterId);
    const rows = await prisma.question.findMany({
      where: {
        chapterId: params.chapterId,
        NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
      },
      include: {
        examPhase: { select: { id: true, name: true } },
        subject: { select: { name: true } },
        chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
      },
      orderBy: { year: "desc" },
      take: limit + 5,
    });
    const sources = rows
      .map(toPyqSource)
      .filter((s): s is PyqSource => Boolean(s))
      .slice(0, limit);

    return {
      sources,
      contextSufficient: sources.length > 0,
      resolvedExamName: phase.name,
      matchedChapters: targetCh ? [targetCh.name] : [],
    };
  }

  if (!rawQuery) {
    return {
      sources: [],
      contextSufficient: false,
      resolvedExamName: phase.name,
      matchedChapters: [],
    };
  }

  // 3. Deterministic lexical + Indic synonym matching on chapter names first
  const queryLower = rawQuery.toLowerCase();
  const synonymTokens = expandIndicSynonyms(rawQuery);
  const baseTokens = Array.from(
    new Set([...synonymTokens, ...extractCleanTokens(rawQuery)])
  ).slice(0, 10);
  // Detect Devanagari (Hindi/Marathi/Bhojpuri/Awadhi), Perso-Arabic (Urdu), Bengali, or Tamil scripts
  const hasIndicScript = /[\u0600-\u06FF\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF]/.test(rawQuery);

  const scoredChapters = populatedChapters
    .map((c) => {
      const chLower = c.name.toLowerCase();
      let hits = 0;
      if (queryLower.includes(chLower) || chLower.includes(queryLower)) hits += 4;
      for (const tok of baseTokens) {
        if (tok.length >= 4 && chLower.includes(tok)) hits += 2;
      }
      return { chapter: c, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  const maxChapterHits = scoredChapters[0]?.hits || 0;
  const chapterHitScoreById = new Map<string, number>(
    scoredChapters.map((x) => [x.chapter.id, x.hits])
  );

  // Prune weak 1-token cousin chapters (e.g. "Direction and Distance" hits=2) when a multi-token
  // chapter match exists (e.g. "Time, Speed & Distance" hits=6) so Reasoning doesn't hijack Math
  let matchedChapterObjs = scoredChapters
    .filter((x) => (maxChapterHits >= 4 ? x.hits >= Math.ceil(maxChapterHits / 2) : true))
    .map((x) => x.chapter);

  let expandedKeywords = [...baseTokens];
  let requestedYear: number | undefined;
  const yearMatch = rawQuery.match(/\b(201[5-9]|202[0-6])\b/);
  if (yearMatch) requestedYear = Number(yearMatch[1]);

  // 4. Semantic Query Expansion via Gemini-Lite ONLY when lexical + Indic synonym matching found 0 chapters
  // (Prevents redundant 2.5s nested LLM hop when lexical matching already found chapters!)
  if (matchedChapterObjs.length === 0 && params.skipSemanticExpansion) {
    matchedChapterObjs = [...populatedChapters]
      .sort((a, b) => b._count.questions - a._count.questions)
      .slice(0, 3);
  } else if (matchedChapterObjs.length === 0 && !params.skipSemanticExpansion) {
    try {
      const catalogPreview = populatedChapters
        .slice(0, 95)
        .map((c) => `${c.subject.name} > ${c.name}`)
        .join(" | ");

      const expansion = await callModelJson<{
        matchedChapters?: string[];
        englishKeywords?: string[];
        year?: number | null;
      }>({
        tier: "fast",
        temperature: 0.05,
        maxOutputTokens: 350,
        prompt: `Map this Indian exam student's query to the closest 1-3 chapters from the syllabus catalog and extract 3-5 sharp English search keywords.
Target Exam: ${phase.name}
Student Query: "${rawQuery.slice(0, 350)}"
Available Chapters Catalog: ${catalogPreview}

Return strict JSON:
{
  "matchedChapters": ["Exact chapter name 1 from catalog", "Exact chapter name 2"],
  "englishKeywords": ["keyword1", "keyword2", "keyword3"],
  "year": null
}`,
      });

      if (Array.isArray(expansion.data?.matchedChapters) && expansion.data.matchedChapters.length > 0) {
        const wanted = expansion.data.matchedChapters.map((s) =>
          s.split(">").pop()!.trim().toLowerCase()
        );
        const aiMatched = populatedChapters.filter((c) => {
          const cl = c.name.toLowerCase();
          return wanted.some((w) => cl === w || cl.includes(w) || w.includes(cl));
        });
        if (aiMatched.length > 0) {
          matchedChapterObjs = aiMatched.slice(0, 4);
        }
      }

      if (Array.isArray(expansion.data?.englishKeywords)) {
        for (const kw of expansion.data.englishKeywords) {
          const clean = String(kw || "").trim().toLowerCase();
          if (clean.length >= 3 && !expandedKeywords.includes(clean)) {
            expandedKeywords.push(clean);
          }
        }
      }

      if (!requestedYear && expansion.data?.year && expansion.data.year >= 2010) {
        requestedYear = Number(expansion.data.year);
      }
    } catch (err) {
      console.warn("[PyqSearch] Query expansion fallback to lexical tokens:", err);
    }
  }

  matchedChapterObjs = matchedChapterObjs.slice(0, 4);
  expandedKeywords = expandedKeywords.slice(0, 6);

  // 5. Execute scoped indexed PostgreSQL retrieval (never scans full 262k table unscoped)
  let candidateQuestions: any[] = [];

  if (matchedChapterObjs.length > 0) {
    const chapterIds = matchedChapterObjs.map((c) => c.id);
    const keywordOr = expandedKeywords.map((kw) => ({
      text: { contains: kw, mode: "insensitive" as const },
    }));
    const poolTake = params.preferredDifficulty
      ? Math.max(limit * 7, 24)
      : limit * 3;
    const exactDiff =
      params.preferredDifficulty &&
      params.preferredDifficulty !== "PROGRESSIVE"
        ? (params.preferredDifficulty as "EASY" | "MEDIUM" | "HARD")
        : null;

    // Pull explicitly tagged EASY/HARD DB rows first when available
    if (exactDiff === "EASY" || exactDiff === "HARD") {
      const explicitDiffRows = await prisma.question.findMany({
        where: {
          chapterId: { in: chapterIds },
          difficulty: exactDiff,
          ...(requestedYear ? { year: requestedYear } : {}),
          NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
        },
        include: {
          examPhase: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
        },
        orderBy: { year: "desc" },
        take: limit * 2,
      });
      candidateQuestions = [...explicitDiffRows];
    }

    // Chapter-scoped + keyword match for high specificity
    if (keywordOr.length > 0) {
      const existingIds = candidateQuestions.map((q) => q.id);
      const kwMatched = await prisma.question.findMany({
        where: {
          chapterId: { in: chapterIds },
          ...(requestedYear ? { year: requestedYear } : {}),
          ...(existingIds.length > 0 ? { id: { notIn: existingIds } } : {}),
          OR: keywordOr,
          NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
        },
        include: {
          examPhase: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
        },
        orderBy: { year: "desc" },
        take: poolTake,
      });
      candidateQuestions = [...candidateQuestions, ...kwMatched];
    }

    // Backfill with recent verified PYQs from the matched chapters if pool is still small
    if (candidateQuestions.length < poolTake) {
      const currentIds = candidateQuestions.map((q) => q.id);
      const backfill = await prisma.question.findMany({
        where: {
          chapterId: { in: chapterIds },
          ...(currentIds.length > 0 ? { id: { notIn: currentIds } } : {}),
          NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
        },
        include: {
          examPhase: { select: { id: true, name: true } },
          subject: { select: { name: true } },
          chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
        },
        orderBy: { year: "desc" },
        take: poolTake - candidateQuestions.length,
      });
      candidateQuestions = [...candidateQuestions, ...backfill];
    }
  } else if (expandedKeywords.length > 0) {
    // Fallback: Scoped to examPhaseId + keyword match
    candidateQuestions = await prisma.question.findMany({
      where: {
        examPhaseId: phase.id,
        ...(requestedYear ? { year: requestedYear } : {}),
        OR: expandedKeywords.slice(0, 4).map((kw) => ({
          text: { contains: kw, mode: "insensitive" as const },
        })),
        NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
      },
      include: {
        examPhase: { select: { id: true, name: true } },
        subject: { select: { name: true } },
        chapter: { select: { id: true, name: true, subject: { select: { name: true } } } },
      },
      orderBy: { year: "desc" },
      take: limit * 3,
    });
  }

  // 6. Score & rank candidates (prefer keyword overlap + rich verified explanation + recent shift)
  const scored = candidateQuestions
    .map((q) => {
      const src = toPyqSource(q);
      if (!src) return null;
      const lowerText = `${src.chapter} ${src.text}`.toLowerCase();
      let score = (chapterHitScoreById.get(q.chapterId) || 0) * 2;
      for (const kw of expandedKeywords) {
        if (lowerText.includes(kw)) score += 3;
      }
      if (src.verifiedSolution) score += 2;
      if (src.year >= 2022) score += 1;
      if (
        params.preferredDifficulty &&
        params.preferredDifficulty !== "PROGRESSIVE"
      ) {
        if (src.difficulty === params.preferredDifficulty) score += 12;
        else if (src.difficulty === "MEDIUM") score += 3;
      }
      return { src, score };
    })
    .filter((item): item is { src: PyqSource; score: number } => Boolean(item))
    .sort((a, b) => b.score - a.score || b.src.year - a.src.year);

  let finalSources: PyqSource[];
  if (params.preferredDifficulty === "PROGRESSIVE" && scored.length > 1) {
    const ladder: Array<"EASY" | "MEDIUM" | "HARD"> = ["EASY", "MEDIUM", "HARD"];
    const picked: PyqSource[] = [];
    const used = new Set<string>();
    for (const tier of ladder) {
      if (picked.length >= limit) break;
      const found = scored.find(
        (x) => !used.has(x.src.id) && x.src.difficulty === tier
      );
      if (found) {
        picked.push(found.src);
        used.add(found.src.id);
      }
    }
    for (const item of scored) {
      if (picked.length >= limit) break;
      if (!used.has(item.src.id)) {
        picked.push(item.src);
        used.add(item.src.id);
      }
    }
    finalSources = picked;
  } else {
    finalSources = scored.slice(0, limit).map((s) => s.src);
  }

  return {
    sources: finalSources,
    contextSufficient: finalSources.length > 0,
    resolvedExamName: phase.name,
    matchedChapters:
      matchedChapterObjs.length > 0
        ? matchedChapterObjs.map((c) => c.name)
        : Array.from(new Set(finalSources.map((s) => s.chapter))),
  };
}
