import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";
import {
  buildLanguageRule,
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { callModelJson, callModelText } from "@/lib/ai/modelGateway";
import { normalizeOfficialKey } from "@/lib/examUtils";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 25;

// Warm-instance RAM cache (25m TTL) for translated voice-suitable Viva pools so Oral Viva starts in <100ms!
const globalForOralViva = globalThis as unknown as {
  oralVivaPoolLru?: Map<
    string,
    { examName: string; pool: OralVivaQuestionItem[]; expiresAt: number }
  >;
};
const oralVivaPoolLru =
  globalForOralViva.oralVivaPoolLru ||
  new Map<
    string,
    { examName: string; pool: OralVivaQuestionItem[]; expiresAt: number }
  >();
globalForOralViva.oralVivaPoolLru = oralVivaPoolLru;
const VIVA_POOL_TTL_MS = 25 * 60 * 1000;

export interface OralVivaQuestionItem {
  id: string;
  exam: string;
  year: number;
  chapter: string;
  subject: string;
  textEn: string;
  optionsEn: Array<{ label: string; text: string }>;
  textVernacular: string;
  optionsVernacular: Array<{ label: string; text: string }>;
  officialLetter: string;
  officialOptionText: string;
  sourceTag: "DUE_MISTAKE" | "WEAK_CHAPTER" | "HIGH_YIELD_PYQ";
  spokenPrompt: string;
}

function isVoiceSuitableQuestion(q: any): boolean {
  if (!q || q.type !== "MCQ") return false;
  if (!q.optA || !q.optB || !q.optC || !q.optD || !q.correctAnswer) return false;
  if (q.passage && String(q.passage).trim().length > 0) return false;
  if (Array.isArray(q.imageUrls) && q.imageUrls.length > 0) return false;
  const stem = String(q.text || "").trim();
  if (stem.length < 18 || stem.length > 290) return false;
  if (/\[IMAGE_|figure\s+below|given\s+diagram|refer\s+to\s+the\s+graph/i.test(stem)) {
    return false;
  }
  const maxOptLen = Math.max(
    String(q.optA).length,
    String(q.optB).length,
    String(q.optC).length,
    String(q.optD).length
  );
  if (maxOptLen > 95) return false;
  return true;
}

function buildSpokenQuestionScript(params: {
  qNumber: number;
  total: number;
  stem: string;
  options: Array<{ label: string; text: string }>;
  language: TutorLanguage;
}): string {
  const { qNumber, total, stem, options, language } = params;
  const optLine = options.map((o) => `Option ${o.label}: ${o.text}`).join(". ");

  if (language === "Hindi") {
    return `सवाल ${qNumber} (कुल ${total} में से): ${stem}। ${options
      .map((o) => `विकल्प ${o.label}: ${o.text}`)
      .join("। ")}। अपना जवाब बोलिए।`;
  }
  if (language === "Bhojpuri") {
    return `सवाल नंबर ${qNumber}: ${stem}। ${options
      .map((o) => `ऑप्शन ${o.label}: ${o.text}`)
      .join("। ")}। आपन जवाब बोलीं।`;
  }
  if (language === "Awadhi") {
    return `सवाल नंबर ${qNumber}: ${stem}। ${options
      .map((o) => `विकल्प ${o.label}: ${o.text}`)
      .join("। ")}। आपन जवाब बतावा।`;
  }
  if (language === "Urdu") {
    return `سوال نمبر ${qNumber}: ${stem}۔ ${options
      .map((o) => `آپشن ${o.label}: ${o.text}`)
      .join("۔ ")}۔ اپنا جواب بولیے۔`;
  }
  if (language === "Hinglish") {
    return `Sawal ${qNumber} of ${total}: ${stem}. ${optLine}. Apna answer boliye.`;
  }
  return `Question ${qNumber} of ${total}: ${stem}. ${optLine}. Speak your answer.`;
}

function buildOpeningGreeting(
  language: TutorLanguage,
  examName: string,
  total: number,
  dueIncluded: number
): string {
  if (language === "Hindi") {
    return dueIncluded > 0
      ? `नमस्ते! ${examName} का ${total} सवालों का ओरल वाइवा शुरू करते हैं, जिसमें आपकी पिछली गलतियाँ भी शामिल हैं।`
      : `नमस्ते! ${examName} का ${total} सवालों का रैपिड-फ़ायर ओरल वाइवा शुरू करते हैं।`;
  }
  if (language === "Bhojpuri") {
    return `प्रणाम! चलीं ${examName} खातिर ${total} सवाल के ओरल टेस्ट शुरू करल जाव।`;
  }
  if (language === "Awadhi") {
    return `राम-राम! चला ${examName} बरे ${total} सवालन कै ओरल टेस्ट शुरू करीं।`;
  }
  if (language === "Urdu") {
    return `آداب! آئیے ${examName} کے ${total} سوالات کا زبانی ٹیسٹ شروع کرتے ہیں۔`;
  }
  if (language === "Hinglish") {
    return `Chaliye ${examName} ka ${total}-question hands-free Oral Viva shuru karte hain!`;
  }
  return `Let's start your ${total}-question hands-free Oral Viva for ${examName}.`;
}

function buildClosingPrefix(
  language: TutorLanguage,
  finalCorrect: number,
  total: number
): string {
  if (language === "Hindi") {
    return `शानदार! आपका ओरल वाइवा पूरा हुआ — आपने ${total} में से ${finalCorrect} सवाल सही किए।`;
  }
  if (language === "Bhojpuri") {
    return `बहुत बढ़िया! राउर ओरल वाइवा पूरा भइल — ${total} में से ${finalCorrect} सवाल एकदम सही रहल।`;
  }
  if (language === "Awadhi") {
    return `बहुत नीक! तुम्हार ओरल टेस्ट पूरा भवा — ${total} मा से ${finalCorrect} सवाल सही रहे।`;
  }
  if (language === "Urdu") {
    return `بہت خوب! آپ کا زبانی ٹیسٹ مکمل ہوا — آپ نے ${total} میں سے ${finalCorrect} سوالات درست کیے۔`;
  }
  if (language === "Hinglish") {
    return `Oral Viva complete! Aapne ${total} mein se ${finalCorrect} sawal sahi kiye.`;
  }
  return `Oral Viva complete! You answered ${finalCorrect} out of ${total} questions accurately.`;
}

function buildNextTransitionWord(language: TutorLanguage): string {
  if (language === "Hindi") return "अगला सवाल सुनिए।";
  if (language === "Bhojpuri") return "अब अगिला सवाल सुनीं।";
  if (language === "Awadhi") return "अब अगला सवाल सुना।";
  if (language === "Urdu") return "اگلا سوال سنیے۔";
  if (language === "Hinglish") return "Agla sawal suniye.";
  return "Here is your next question.";
}

/**
 * Deterministically detects when the student explicitly named Option A, B, C, or D
 * OR Option 1, 2, 3, 4 / First, Second, Third, Fourth / पहला, दूसरा, तीसरा, चौथा
 * (including Devanagari/Perso-Arabic/ordinal spoken forms) without needing LLM guesswork.
 */
function mapOptionTokenToLetter(rawTok: string): "A" | "B" | "C" | "D" | null {
  const tok = rawTok.trim().toUpperCase();
  if (
    tok === "A" ||
    tok === "ए" ||
    tok === "الف" ||
    tok === "1" ||
    tok === "१" ||
    tok === "ONE" ||
    tok === "1ST" ||
    tok === "FIRST" ||
    tok === "एक" ||
    tok === "पहला" ||
    tok === "पहिला" ||
    tok === "پہلا" ||
    tok === "ایک"
  ) {
    return "A";
  }
  if (
    tok === "B" ||
    tok === "बी" ||
    tok === "ب" ||
    tok === "2" ||
    tok === "२" ||
    tok === "TWO" ||
    tok === "2ND" ||
    tok === "SECOND" ||
    tok === "दो" ||
    tok === "दूसरा" ||
    tok === "दुसरका" ||
    tok === "دوسرا" ||
    tok === "دو"
  ) {
    return "B";
  }
  if (
    tok === "C" ||
    tok === "सी" ||
    tok === "ج" ||
    tok === "3" ||
    tok === "३" ||
    tok === "THREE" ||
    tok === "3RD" ||
    tok === "THIRD" ||
    tok === "तीन" ||
    tok === "तीसरा" ||
    tok === "तिसरका" ||
    tok === "تیسرا" ||
    tok === "تین"
  ) {
    return "C";
  }
  if (
    tok === "D" ||
    tok === "डी" ||
    tok === "د" ||
    tok === "4" ||
    tok === "४" ||
    tok === "FOUR" ||
    tok === "4TH" ||
    tok === "FOURTH" ||
    tok === "चार" ||
    tok === "चौथा" ||
    tok === "चउथका" ||
    tok === "چوتھا" ||
    tok === "چار"
  ) {
    return "D";
  }
  return null;
}

function extractExplicitSpokenOptionLetter(
  raw: string,
  optionsEn?: Array<{ label: string; text: string }>
): "A" | "B" | "C" | "D" | null {
  const clean = raw.trim();
  const tapMatch = clean.match(/^OPTION_([ABCD])$/i);
  if (tapMatch) return tapMatch[1].toUpperCase() as "A" | "B" | "C" | "D";

  // Single letter reply: "A", "B.", "(C)", "d"
  const bareMatch = clean.match(/^[\(\[\s]*(A|B|C|D)[\)\]\.\s]*$/i);
  if (bareMatch) return bareMatch[1].toUpperCase() as "A" | "B" | "C" | "D";

  // Explicit prefix: "Option 1", "Option B", "ऑप्शन 1", "विकल्प एक", "number 2", "choice three", "आंसर 1"
  const optPrefix = clean.match(
    /(?:option|opt|choice|number|no\.?|answer(?:\s+is)?|ऑप्शन|आपशन|विकल्प|पर्याय|नंबर|आंसर|उत्तर|آپشن|نمبر)\s*[\(\-:\s]*(A|B|C|D|1|2|3|4|१|२|३|४|one|two|three|four|1st|2nd|3rd|4th|first|second|third|fourth|ए|बी|सी|डी|एक|दो|तीन|चार|पहला|दूसरा|तीसरा|चौथा|الف|ب|ج|د|ایک|دو|تین|چار)(?:\b|[\s।.!?]|$)/i
  );
  if (optPrefix) {
    const mapped = mapOptionTokenToLetter(optPrefix[1]);
    if (mapped) return mapped;
  }

  // Ordinal before or standalone: "first option", "2nd wala", "पहला ऑप्शन", "दूसरा वाला", "तीसरा सही है", "पहला"
  const ordinalMatch = clean.match(
    /^(?:the\s+)?(first|second|third|fourth|1st|2nd|3rd|4th|पहला|पहिला|दूसरा|दुसरका|तीसरा|तिसरका|चौथा|चउथका|پہلا|دوسرا|تیسرا|چوتھا)(?:\s+(?:option|choice|one|answer|ऑप्शन|विकल्प|वाला|सही|है|होगा|बा|हवै|wala|hai|आंसर|آپشن))?[\s।.!?]*$/i
  );
  if (ordinalMatch) {
    const mapped = mapOptionTokenToLetter(ordinalMatch[1]);
    if (mapped) return mapped;
  }

  // Suffix lock: "B lock karo", "1 wala", "2 sahi hai", "ऑप्शन 1 लॉक करो", "ए सही है"
  const lockSuffix = clean.match(
    /^(A|B|C|D|1|2|3|4|१|२|३|४|one|two|three|four|ए|बी|सी|डी|एक|दो|तीन|चार)\s+(?:option|ऑप्शन|विकल्प|lock|सही|है|होगा|बा|हवै|ہے|hai|wala|वाला)(?:\b|[\s।.!?]|$)/i
  );
  if (lockSuffix) {
    const mapped = mapOptionTokenToLetter(lockSuffix[1]);
    if (mapped) return mapped;
  }

  // Bare Devanagari option letters
  if (/^ए[।.\s]*$/.test(clean)) return "A";
  if (/^बी[।.\s]*$/.test(clean)) return "B";
  if (/^सी[।.\s]*$/.test(clean)) return "C";
  if (/^डी[।.\s]*$/.test(clean)) return "D";

  // Bare "1", "2", "3", "4" / "one..four" / "एक..चार" ONLY when none of the 4 option texts are literally "1".."4"
  const bareNumberMatch = clean.match(
    /^[\(\[\s]*(1|2|3|4|१|२|३|४|one|two|three|four|एक|दो|तीन|चार)[\)\]\.\s।]*$/i
  );
  if (bareNumberMatch) {
    const hasSingleDigitOptionValue = (optionsEn || []).some((o) =>
      /^[1234]$/.test(String(o.text || "").trim())
    );
    if (!hasSingleDigitOptionValue) {
      const mapped = mapOptionTokenToLetter(bareNumberMatch[1]);
      if (mapped) return mapped;
    }
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "START_VIVA").toUpperCase();
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const guestId = typeof body.guestId === "string" ? body.guestId : null;
    const baseLang = normalizeTutorLanguage(body.language);

    const actor = await resolveAiActor(req, guestId);
    const [quota, dbUserId] = await Promise.all([
      checkAiQuota(actor),
      ensureActorUserRow(actor, targetExam),
    ]);

    // ── ACTION 1: ASSEMBLE 5-PYQ VOICE-SUITABLE ORAL VIVA DECK ──────────────
    if (action === "START_VIVA") {
      if (!quota.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Daily AI limit reached (${quota.dailyLimit}/day). Sign in or try again tomorrow.`,
            quota,
          },
          { status: 429 }
        );
      }

      const desiredCount = Math.min(
        5,
        Math.max(3, Number(body.questionCount) || 5)
      );
      const dueIds: string[] = Array.isArray(body.dueQuestionIds)
        ? body.dueQuestionIds
            .filter((x: unknown) => typeof x === "string" && x.length > 5)
            .slice(0, 15)
        : [];
      const weakChapters: string[] = Array.isArray(body.weakChapters)
        ? body.weakChapters
            .filter((x: unknown) => typeof x === "string" && x.trim().length > 1)
            .slice(0, 4)
        : [];
      const topicOverride =
        typeof body.topicOverride === "string" ? body.topicOverride.trim() : "";

      // Instant <20ms Warm RAM Pool Hit when no personal due-mistake override is active
      const poolCacheKey = `${targetExam.toLowerCase()}::${baseLang}::${topicOverride.toLowerCase()}::${weakChapters
        .slice(0, 2)
        .join(",")
        .toLowerCase()}`;
      const warmHit =
        dueIds.length === 0 ? oralVivaPoolLru.get(poolCacheKey) : undefined;
      if (
        warmHit &&
        warmHit.expiresAt > Date.now() &&
        warmHit.pool.length >= desiredCount
      ) {
        const shuffled = [...warmHit.pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const picked = shuffled.slice(0, desiredCount).map((q, idx) => ({
          ...q,
          spokenPrompt: buildSpokenQuestionScript({
            qNumber: idx + 1,
            total: desiredCount,
            stem: q.textVernacular,
            options: q.optionsVernacular,
            language: baseLang,
          }),
        }));
        const greeting = buildOpeningGreeting(
          baseLang,
          warmHit.examName,
          picked.length,
          0
        );
        return NextResponse.json({
          success: true,
          examName: warmHit.examName,
          language: baseLang,
          questions: picked,
          openingSpokenText: picked[0]
            ? `${greeting} ${picked[0].spokenPrompt}`
            : greeting,
        });
      }

      const phase = await resolveExamPhaseRecord(targetExam);
      const resolvedExamName = phase?.name || targetExam;

      const selectFields = {
        id: true,
        type: true,
        passage: true,
        text: true,
        text_hi: true,
        imageUrls: true,
        optA: true,
        optB: true,
        optC: true,
        optD: true,
        optA_hi: true,
        optB_hi: true,
        optC_hi: true,
        optD_hi: true,
        correctAnswer: true,
        year: true,
        chapter: { select: { name: true } },
        subject: { select: { name: true } },
        examPhase: { select: { name: true } },
      } as const;

      const chosen: Array<{
        raw: any;
        sourceTag: OralVivaQuestionItem["sourceTag"];
      }> = [];
      const seenIds = new Set<string>();

      // Tier 1: Student's actual Due Spaced-Review / Mistake questions
      if (dueIds.length > 0) {
        const dueRows = await prisma.question.findMany({
          where: { id: { in: dueIds }, type: "MCQ" },
          select: selectFields,
          take: 15,
        });
        for (const r of dueRows) {
          if (chosen.length >= desiredCount) break;
          if (!seenIds.has(r.id) && isVoiceSuitableQuestion(r)) {
            seenIds.add(r.id);
            chosen.push({ raw: r, sourceTag: "DUE_MISTAKE" });
          }
        }
      }

      // Tier 2: Student's Weakest Tracked Chapters (or explicit topicOverride)
      const priorityChapters = topicOverride
        ? [topicOverride, ...weakChapters]
        : weakChapters;

      if (chosen.length < desiredCount && priorityChapters.length > 0) {
        const weakRows = await prisma.question.findMany({
          where: {
            type: "MCQ",
            ...(phase?.id ? { examPhaseId: phase.id } : {}),
            OR: priorityChapters.slice(0, 3).map((ch) => ({
              chapter: { name: { contains: ch, mode: "insensitive" } },
            })),
          },
          select: selectFields,
          orderBy: { year: "desc" },
          take: 28,
        });
        for (const r of weakRows) {
          if (chosen.length >= desiredCount) break;
          if (!seenIds.has(r.id) && isVoiceSuitableQuestion(r)) {
            seenIds.add(r.id);
            chosen.push({ raw: r, sourceTag: "WEAK_CHAPTER" });
          }
        }
      }

      // Tier 3: High-yield concise official PYQs from target exam phase
      if (chosen.length < desiredCount) {
        const examRows = await prisma.question.findMany({
          where: {
            type: "MCQ",
            ...(phase?.id ? { examPhaseId: phase.id } : {}),
            optA: { not: null },
            optB: { not: null },
            optC: { not: null },
            optD: { not: null },
          },
          select: selectFields,
          orderBy: { year: "desc" },
          take: 45,
        });
        // Prefer ultra-crisp questions (<= 190 chars) for snappy spoken viva
        const validExamRows = examRows
          .filter((r) => !seenIds.has(r.id) && isVoiceSuitableQuestion(r))
          .sort((a, b) => a.text.length - b.text.length);

        for (const r of validExamRows) {
          if (chosen.length >= desiredCount) break;
          seenIds.add(r.id);
          chosen.push({ raw: r, sourceTag: "HIGH_YIELD_PYQ" });
        }
      }

      // Fallback across all exams if a specialized phase had fewer than 3 short MCQs
      if (chosen.length < 3) {
        const globalRows = await prisma.question.findMany({
          where: {
            type: "MCQ",
            optA: { not: null },
            optB: { not: null },
            optC: { not: null },
            optD: { not: null },
          },
          select: selectFields,
          orderBy: { year: "desc" },
          take: 30,
        });
        for (const r of globalRows) {
          if (chosen.length >= desiredCount) break;
          if (!seenIds.has(r.id) && isVoiceSuitableQuestion(r)) {
            seenIds.add(r.id);
            chosen.push({ raw: r, sourceTag: "HIGH_YIELD_PYQ" });
          }
        }
      }

      // Build base items with normalized official keys
      const baseDeck = chosen.map(({ raw, sourceTag }) => {
        const optionsEn = [
          { label: "A", text: String(raw.optA).trim() },
          { label: "B", text: String(raw.optB).trim() },
          { label: "C", text: String(raw.optC).trim() },
          { label: "D", text: String(raw.optD).trim() },
        ];
        const keyMeta = normalizeOfficialKey(
          raw.correctAnswer,
          optionsEn.map((o) => o.text)
        );
        const officialLetter = (
          keyMeta.letter ||
          ( ["A", "B", "C", "D"].includes(String(raw.correctAnswer).trim().toUpperCase())
            ? String(raw.correctAnswer).trim().toUpperCase()
            : "A" )
        ) as "A" | "B" | "C" | "D";
        const officialOptionText =
          optionsEn.find((o) => o.label === officialLetter)?.text ||
          String(raw.correctAnswer).trim();

        const hasNativeHindi =
          baseLang === "Hindi" &&
          raw.text_hi &&
          raw.optA_hi &&
          raw.optB_hi &&
          raw.optC_hi &&
          raw.optD_hi;

        return {
          id: raw.id,
          exam: raw.examPhase?.name || resolvedExamName,
          year: raw.year,
          chapter: raw.chapter?.name || "General",
          subject: raw.subject?.name || "General",
          textEn: String(raw.text).trim(),
          optionsEn,
          textVernacular: hasNativeHindi
            ? String(raw.text_hi).trim()
            : String(raw.text).trim(),
          optionsVernacular: hasNativeHindi
            ? [
                { label: "A", text: String(raw.optA_hi).trim() },
                { label: "B", text: String(raw.optB_hi).trim() },
                { label: "C", text: String(raw.optC_hi).trim() },
                { label: "D", text: String(raw.optD_hi).trim() },
              ]
            : optionsEn,
          needsTranslation: baseLang !== "English" && !hasNativeHindi,
          officialLetter,
          officialOptionText,
          sourceTag,
        };
      });

      // Single fast batch translation for non-English languages (preserves numbers & LaTeX)
      const toTranslate = baseDeck.filter((q) => q.needsTranslation);
      if (toTranslate.length > 0) {
        try {
          const batchRes = await callModelJson<{
            items: Array<{
              id: string;
              stem: string;
              optA: string;
              optB: string;
              optC: string;
              optD: string;
            }>;
          }>({
            tier: "fast",
            temperature: 0.15,
            maxOutputTokens: 2000,
            systemInstruction: `Translate these exam MCQ stems and options accurately into natural ${baseLang} for an oral exam.
${buildLanguageRule(baseLang)}
STRICT RULES:
- Keep every number, date, percentage, algebraic variable, and inline math ($...$) 100% unchanged.
- Do NOT solve or alter option meanings. Return strictly valid JSON.`,
            prompt: `Translate these ${toTranslate.length} MCQs into ${baseLang} JSON:
${JSON.stringify(
  toTranslate.map((q) => ({
    id: q.id,
    stem: q.textEn,
    optA: q.optionsEn[0].text,
    optB: q.optionsEn[1].text,
    optC: q.optionsEn[2].text,
    optD: q.optionsEn[3].text,
  }))
)}

Return JSON: { "items": [ { "id": "...", "stem": "...", "optA": "...", "optB": "...", "optC": "...", "optD": "..." } ] }`,
          });

          const transMap = new Map(
            (batchRes.data?.items || []).map((it) => [it.id, it])
          );
          for (const item of baseDeck) {
            const tr = transMap.get(item.id);
            if (tr && tr.stem) {
              item.textVernacular = String(tr.stem).trim();
              item.optionsVernacular = [
                {
                  label: "A",
                  text: String(tr.optA || item.optionsEn[0].text).trim(),
                },
                {
                  label: "B",
                  text: String(tr.optB || item.optionsEn[1].text).trim(),
                },
                {
                  label: "C",
                  text: String(tr.optC || item.optionsEn[2].text).trim(),
                },
                {
                  label: "D",
                  text: String(tr.optD || item.optionsEn[3].text).trim(),
                },
              ];
            }
          }

          if (!body.prewarm) {
            await recordAiUsage({
              userId: dbUserId,
              endpoint: "TUTOR",
              model: batchRes.modelUsed,
              inputTokens: batchRes.inputTokens,
              outputTokens: batchRes.outputTokens,
              latencyMs: batchRes.latencyMs,
              status: "SUCCESS",
            });
          }
        } catch (e) {
          console.warn("[OralExaminer] Translation fallback to English:", e);
        }
      }

      const finalQuestions: OralVivaQuestionItem[] = baseDeck.map((q, idx) => ({
        id: q.id,
        exam: q.exam,
        year: q.year,
        chapter: q.chapter,
        subject: q.subject,
        textEn: q.textEn,
        optionsEn: q.optionsEn,
        textVernacular: q.textVernacular,
        optionsVernacular: q.optionsVernacular,
        officialLetter: q.officialLetter,
        officialOptionText: q.officialOptionText,
        sourceTag: q.sourceTag,
        spokenPrompt: buildSpokenQuestionScript({
          qNumber: idx + 1,
          total: baseDeck.length,
          stem: q.textVernacular,
          options: q.optionsVernacular,
          language: baseLang,
        }),
      }));

      const dueIncluded = finalQuestions.filter(
        (q) => q.sourceTag === "DUE_MISTAKE"
      ).length;

      if (dueIds.length === 0 && finalQuestions.length >= 3) {
        if (oralVivaPoolLru.size > 50) {
          const oldest = oralVivaPoolLru.keys().next().value;
          if (oldest) oralVivaPoolLru.delete(oldest);
        }
        oralVivaPoolLru.set(poolCacheKey, {
          examName: resolvedExamName,
          pool: finalQuestions,
          expiresAt: Date.now() + VIVA_POOL_TTL_MS,
        });
      }

      const greeting = buildOpeningGreeting(
        baseLang,
        resolvedExamName,
        finalQuestions.length,
        dueIncluded
      );
      const openingSpokenText = finalQuestions[0]
        ? `${greeting} ${finalQuestions[0].spokenPrompt}`
        : greeting;

      return NextResponse.json({
        success: true,
        examName: resolvedExamName,
        language: baseLang,
        questions: finalQuestions,
        openingSpokenText,
      });
    }

    // ── ACTION 2: EVALUATE SPOKEN STUDENT ANSWER / HINT / REPEAT / SKIP ─────
    if (action === "EVALUATE_TURN") {
      const rawUtterance = String(body.utterance || "").trim();
      const q = body.question;
      const nextQ = body.nextQuestion || null;
      const scoreBefore = {
        correct: Number(body.currentScore?.correct || 0),
        total: Number(body.currentScore?.total || 5),
      };

      if (!rawUtterance || !q || !q.officialLetter) {
        return NextResponse.json(
          { success: false, error: "Utterance and active question are required." },
          { status: 400 }
        );
      }

      const detected = detectTargetLanguageFromUtterance({
        text: rawUtterance.startsWith("__") || rawUtterance.startsWith("OPTION_")
          ? ""
          : rawUtterance,
        currentLanguage: baseLang,
      });
      const activeLang = detected.language;

      // 1. 0ms Zero-Cost Repeat Command
      if (
        rawUtterance === "__REPEAT__" ||
        /^(?:repeat|say\s+again|pardon|once\s+more|phir\s+se(?:\s+bolo)?|dobara(?:\s+bolo)?|dubara)$/i.test(
          rawUtterance
        ) ||
        /^(?:फिर\s*से(?:\s*बोलो)?|दोबारा(?:\s*बोलिए)?|دوبارہ)$/i.test(rawUtterance)
      ) {
        const repeatScript =
          q.spokenPrompt ||
          buildSpokenQuestionScript({
            qNumber: Number(body.questionIndex || 0) + 1,
            total: scoreBefore.total,
            stem: q.textVernacular || q.textEn,
            options: q.optionsVernacular || q.optionsEn || [],
            language: activeLang,
          });
        return NextResponse.json({
          success: true,
          verdict: "REPEAT",
          advanceToNext: false,
          matchedOption: null,
          language: activeLang,
          spokenFeedbackOnly: repeatScript,
          fullSpokenReply: repeatScript,
        });
      }

      if (!quota.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Daily AI limit reached (${quota.dailyLimit}/day).`,
            quota,
          },
          { status: 429 }
        );
      }

      const officialLetter = String(q.officialLetter).toUpperCase() as
        | "A"
        | "B"
        | "C"
        | "D";
      const officialValVernacular =
        (q.optionsVernacular || []).find(
          (o: any) => String(o.label).toUpperCase() === officialLetter
        )?.text || q.officialOptionText;

      // 2. Hint Request (keeps question active, never spoils Official Key!)
      if (
        rawUtterance === "__HINT__" ||
        /\b(give\s+(?:me\s+)?(?:a\s+)?hint|hint\s+do|clue\s+batao|hint\s+batao|need\s+a\s+hint)\b|^(?:hint|clue|हिंट|संकेत|क्लू|اشارہ)$/i.test(
          rawUtterance
        )
      ) {
        const hintRes = await callModelText({
          tier: "fast",
          temperature: 0.25,
          maxOutputTokens: 140,
          systemInstruction: `You are an Oral Viva Examiner for ${targetExam}.
${buildLanguageRule(activeLang)}
Give a 1-sentence Socratic memory clue for this question WITHOUT revealing Option ${officialLetter} or the exact answer "${q.officialOptionText}". Output pure spoken words (under 28 words, zero markdown/LaTeX symbols).`,
          prompt: `Question: ${q.textEn}\nOptions: ${(q.optionsEn || [])
            .map((o: any) => `${o.label}) ${o.text}`)
            .join(", ")}\nOfficial Key (DO NOT REVEAL): ${officialLetter} (${
            q.officialOptionText
          })`,
        });

        await recordAiUsage({
          userId: dbUserId,
          endpoint: "EXPLAIN_PYQ",
          model: hintRes.modelUsed,
          inputTokens: hintRes.inputTokens,
          outputTokens: hintRes.outputTokens,
          latencyMs: hintRes.latencyMs,
          status: "SUCCESS",
        });

        return NextResponse.json({
          success: true,
          verdict: "HINT",
          advanceToNext: false,
          matchedOption: null,
          language: activeLang,
          spokenFeedbackOnly: hintRes.text,
          fullSpokenReply: hintRes.text,
        });
      }

      // 3. Skip / Pass Command
      const isExplicitSkip =
        rawUtterance === "__SKIP__" ||
        /^(?:pass|skip|next|next\s+question|i\s+don'?t\s+know|pata\s+nahi|nahi\s+pata|nahi\s+aata|छोड़ो|पास|पता\s*नहीं|نہیں\s*معلوم)$/i.test(
          rawUtterance
        );

      // 4. Deterministic Explicit Option Match (supports A/B/C/D AND Option 1/2/3/4 & Hindi ordinals!) OR Semantic Vernacular Evaluation
      const explicitLetter = isExplicitSkip
        ? null
        : extractExplicitSpokenOptionLetter(rawUtterance, q.optionsEn);

      let isCorrect = false;
      let matchedOption: "A" | "B" | "C" | "D" | null = explicitLetter;
      let feedbackSentence = "";

      if (isExplicitSkip) {
        isCorrect = false;
        const skipCoach = await callModelText({
          tier: "fast",
          temperature: 0.2,
          maxOutputTokens: 150,
          systemInstruction: `You are a warm Oral Viva Examiner for ${targetExam}.
${buildLanguageRule(activeLang)}
The student passed on this question. State the Official Correct Answer (Option ${officialLetter}: ${officialValVernacular}) and give 1 crisp 10-second memory trick or shortcut in under 32 words. Pure spoken sentences, zero markdown or LaTeX symbols.`,
          prompt: `Question: ${q.textEn}\nOfficial Key: Option ${officialLetter} (${q.officialOptionText})`,
        });
        feedbackSentence = skipCoach.text;
        await recordAiUsage({
          userId: dbUserId,
          endpoint: "EXPLAIN_PYQ",
          model: skipCoach.modelUsed,
          inputTokens: skipCoach.inputTokens,
          outputTokens: skipCoach.outputTokens,
          latencyMs: skipCoach.latencyMs,
          status: "SUCCESS",
        });
      } else if (explicitLetter) {
        // 100% deterministic grading against PostgreSQL official key!
        isCorrect = explicitLetter === officialLetter;
        const pickedText =
          (q.optionsEn || []).find((o: any) => o.label === explicitLetter)
            ?.text || explicitLetter;

        if (isCorrect) {
          // 0ms deterministic vernacular confirmation on right answers — eliminates extra LLM wait!
          if (activeLang === "Hindi") {
            feedbackSentence = `बिल्कुल सही जवाब! विकल्प ${officialLetter}, ${officialValVernacular} सौ प्रतिशत सही है।`;
          } else if (activeLang === "Bhojpuri") {
            feedbackSentence = `एकदम सही जवाब! ऑप्शन ${officialLetter}, ${officialValVernacular} बिल्कुल ठीक बा।`;
          } else if (activeLang === "Awadhi") {
            feedbackSentence = `एकदम सही जवाब! विकल्प ${officialLetter}, ${officialValVernacular} पक्का सही हवै।`;
          } else if (activeLang === "Urdu") {
            feedbackSentence = `بالکل درست جواب! آپشن ${officialLetter}، ${officialValVernacular} سو فیصد صحیح ہے۔`;
          } else if (activeLang === "Hinglish") {
            feedbackSentence = `Bilkul sahi jawab! Option ${officialLetter}, ${officialValVernacular} 100% correct hai.`;
          } else {
            feedbackSentence = `Spot on! Option ${officialLetter}, ${officialValVernacular}, is 100% correct.`;
          }
        } else {
          const coachRes = await callModelText({
            tier: "fast",
            temperature: 0.2,
            maxOutputTokens: 110,
            systemInstruction: `You are a sharp, encouraging Oral Viva Examiner for ${targetExam}.
${buildLanguageRule(activeLang)}
Gently tell the student Option ${explicitLetter} is wrong — the Official Answer is Option ${officialLetter} (${officialValVernacular}) — and give a 1-line memory hook so they never forget!
Keep under 28 words total. Pure spoken sentences, zero markdown bullets or LaTeX backslashes.`,
            prompt: `Question (${q.chapter}): ${q.textEn}\nStudent picked: Option ${explicitLetter} (${pickedText})\nOfficial Key: Option ${officialLetter} (${q.officialOptionText})`,
          });
          feedbackSentence = coachRes.text;
          await recordAiUsage({
            userId: dbUserId,
            endpoint: "EXPLAIN_PYQ",
            model: coachRes.modelUsed,
            inputTokens: coachRes.inputTokens,
            outputTokens: coachRes.outputTokens,
            latencyMs: coachRes.latencyMs,
            status: "SUCCESS",
          });
        }
      } else {
        // Student spoke a conceptual value / number / phrase in their own words!
        const evalRes = await callModelJson<{
          matchedOptionLetter: "A" | "B" | "C" | "D" | null;
          matchesOfficialAnswerMeaning: boolean;
          spokenFeedback: string;
        }>({
          tier: "fast",
          temperature: 0.1,
          maxOutputTokens: 320,
          systemInstruction: `You are a fair, authoritative Oral Viva Examiner for ${targetExam}.
${buildLanguageRule(activeLang)}
AUTHORITATIVE GROUND TRUTH:
- Official Correct Option: ${officialLetter} ("${q.officialOptionText}" / "${officialValVernacular}")
GRADING RULES:
1. Map the student's spoken utterance (which may have minor STT phonetic spelling or be spoken in ${activeLang}/Hindi/Hinglish/English words, numbers, or ordinals like "second option" = B) to which option A/B/C/D they meant, OR check if their spoken value/concept matches "${q.officialOptionText}".
2. NEVER contradict Official Correct Option ${officialLetter}.
3. In "spokenFeedback" (under 34 words, pure spoken ${activeLang}, zero LaTeX/markdown), confirm if right or state Official Option ${officialLetter} (${officialValVernacular}) with a 10-second memory hook if wrong.`,
          prompt: `Question: ${q.textEn}
Options (English): ${(q.optionsEn || [])
            .map((o: any) => `${o.label}) ${o.text}`)
            .join(" | ")}
Options (${activeLang}): ${(q.optionsVernacular || [])
            .map((o: any) => `${o.label}) ${o.text}`)
            .join(" | ")}
Official Key: ${officialLetter} (${q.officialOptionText})
Student Spoken Transcript: "${rawUtterance}"

Return strictly JSON:
{
  "matchedOptionLetter": "A" | "B" | "C" | "D" | null,
  "matchesOfficialAnswerMeaning": true | false,
  "spokenFeedback": "..."
}`,
        });

        const candLetter = String(
          evalRes.data?.matchedOptionLetter || ""
        ).toUpperCase();
        if (["A", "B", "C", "D"].includes(candLetter)) {
          matchedOption = candLetter as "A" | "B" | "C" | "D";
          isCorrect = matchedOption === officialLetter;
        } else {
          isCorrect = Boolean(evalRes.data?.matchesOfficialAnswerMeaning);
          if (isCorrect) matchedOption = officialLetter;
        }
        feedbackSentence = String(evalRes.data?.spokenFeedback || "").trim();

        await recordAiUsage({
          userId: dbUserId,
          endpoint: "EXPLAIN_PYQ",
          model: evalRes.modelUsed,
          inputTokens: evalRes.inputTokens,
          outputTokens: evalRes.outputTokens,
          latencyMs: evalRes.latencyMs,
          status: "SUCCESS",
        });
      }

      const finalCorrectCount = scoreBefore.correct + (isCorrect ? 1 : 0);
      const transition = nextQ?.spokenPrompt
        ? `${buildNextTransitionWord(activeLang)} ${nextQ.spokenPrompt}`
        : buildClosingPrefix(activeLang, finalCorrectCount, scoreBefore.total);

      const fullSpokenReply = `${feedbackSentence} ${transition}`.trim();

      return NextResponse.json({
        success: true,
        verdict: isExplicitSkip ? "SKIP" : isCorrect ? "CORRECT" : "WRONG",
        isCorrect,
        advanceToNext: true,
        matchedOption,
        officialLetter,
        language: activeLang,
        spokenFeedbackOnly: feedbackSentence,
        fullSpokenReply,
      });
    }

    return NextResponse.json(
      { success: false, error: `Unsupported oral-examiner action: ${action}` },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("[POST /api/ai/oral-examiner] Error:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Oral Examiner took a moment — please try again.",
      },
      { status: 500 }
    );
  }
}
