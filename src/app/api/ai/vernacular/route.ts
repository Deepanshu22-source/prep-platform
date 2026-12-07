import crypto from "crypto";
import { NextResponse } from "next/server";
import { callModelJson } from "@/lib/ai/modelGateway";
import { normalizeNakedLatexOutsideMath } from "@/lib/questionSanitizer";
import {
  buildLanguageRule,
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  checkAiQuota,
  checkVernacularQuestionQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 30;

type VernacularKind = "PYQ_QUESTION" | "SOLUTION" | "CITIZEN_NOTICE";

interface CachedVernacularEntry {
  data: any;
  language: TutorLanguage;
  createdAt: number;
}

const MAX_LRU_ITEMS = 120;
const LRU_TTL_MS = 60 * 60 * 1000; // 1 hour RAM cache -> 0 bytes DB growth, 0ms repeat hits
const vernacularLru = new Map<string, CachedVernacularEntry>();

/**
 * Checks if an MCQ option is purely numeric / currency / unit / LaTeX formula with no English prose words
 * (e.g. "2", "90%", "₹18.85", "45 cm, $1180.8\\text{ cm}^2$") so we preserve it 100% verbatim.
 */
function isPureNumericOrFormulaOption(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return true;
  // Strip valid $...$ math blocks and standard units, then check if any 2+ letter English words remain
  const withoutMath = t
    .replace(/\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\\n])+\$/g, "")
    .replace(/\\(?:text|mathrm|frac|dfrac|sqrt|times|div|pm|circ|degree)\b/g, "")
    .replace(/\b(?:cm|mm|km|kg|mg|ml|sec|min|hr|hrs|sq|m)\b/gi, "");
  return !/[A-Za-z]{2,}/.test(withoutMath);
}

function getLru(key: string): CachedVernacularEntry | null {
  const item = vernacularLru.get(key);
  if (!item) return null;
  if (Date.now() - item.createdAt > LRU_TTL_MS) {
    vernacularLru.delete(key);
    return null;
  }
  vernacularLru.delete(key);
  vernacularLru.set(key, item);
  return item;
}

function setLru(key: string, entry: CachedVernacularEntry): void {
  if (vernacularLru.size >= MAX_LRU_ITEMS) {
    const oldest = vernacularLru.keys().next().value;
    if (oldest) vernacularLru.delete(oldest);
  }
  vernacularLru.set(key, entry);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const kind = String(body.kind || "").toUpperCase() as VernacularKind;
    const language = normalizeTutorLanguage(body.language);
    const guestId = typeof body.guestId === "string" ? body.guestId : null;

    if (!["PYQ_QUESTION", "SOLUTION", "CITIZEN_NOTICE"].includes(kind)) {
      return NextResponse.json(
        { success: false, error: "Invalid vernacular transformation kind." },
        { status: 400 }
      );
    }

    const langConfig = getLanguageConfig(language);
    const langRule = buildLanguageRule(language);

    const payloadSignature = JSON.stringify({
      kind,
      language,
      questionText: body.questionText || "",
      options: body.options || [],
      examTrick: body.examTrick || "",
      stepByStep: body.stepByStep || "",
      concept: body.concept || "",
      formula: body.formula || "",
      commonTrap: body.commonTrap || "",
      noticeId: body.noticeId || "",
      title: body.title || "",
      summaryEn: body.summaryEn || "",
    });

    const cacheKey = crypto
      .createHash("sha256")
      .update(payloadSignature)
      .digest("hex");

    const cached = getLru(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        language,
        nativeName: langConfig.nativeName,
        data: cached.data,
        cached: true,
      });
    }

    const actor = await resolveAiActor(req, guestId);
    const [quota, dbUserId] = await Promise.all([
      kind === "PYQ_QUESTION"
        ? checkVernacularQuestionQuota(actor)
        : checkAiQuota(actor),
      ensureActorUserRow(actor),
    ]);

    if (!quota.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Daily AI quota reached (${quota.dailyLimit}/day). Try again tomorrow or sign in for higher limits.`,
          quota,
        },
        { status: 429 }
      );
    }

    if (kind === "PYQ_QUESTION") {
      const questionText = String(body.questionText || "").trim();
      const rawOptions = Array.isArray(body.options) ? body.options : [];
      if (!questionText) {
        return NextResponse.json(
          { success: false, error: "questionText is required." },
          { status: 400 }
        );
      }

      const prompt = `${langRule}

Translate this official Indian competitive exam PYQ question and its options into ${language} (${langConfig.nativeName}).
STRICT RULES:
1. Keep every number, decimal, currency symbol (₹), percentage (%), and any $...$ math expression 100% accurate and unchanged in value.
2. Keep $...$ dollar delimiters around any LaTeX math expressions, and NEVER write raw LaTeX commands like \\text{} outside $...$.
3. Keep option labels (A, B, C, D) unchanged. If an option is purely a number, currency amount, or formula, copy it unchanged.
4. For Bhojpuri, use natural, respectful Purvanchal Bhojpuri phrasing ('ई सवाल में पूछल गइल बा...', 'कवन विकल्प सही बा') — do NOT output standard Khari Boli Hindi.
5. For Awadhi, use authentic, respectful Central UP Awadhi phrasing in Devanagari ('ई सवाल मा पूछिन हवै...', 'कउन विकल्प सही अहै') — distinct from both Khari Boli Hindi and Bhojpuri.
6. For Urdu, write clear, natural Indian exam-standard Urdu in Perso-Arabic script while strictly keeping Western numerals (0-9), option labels (A, B, C, D), and $...$ LaTeX math expressions untouched.

INPUT QUESTION:
${questionText}

INPUT OPTIONS:
${JSON.stringify(rawOptions)}

Return strict JSON:
{
  "questionText": "translated question text",
  "options": [
    { "label": "A", "text": "translated option A" }
  ]
}`;

      const result = await callModelJson<{
        questionText: string;
        options: Array<{ label: string; text: string }>;
      }>({
        prompt,
        tier: "fast",
        temperature: 0.1,
        maxOutputTokens: 1200,
      });

      const cleanedQuestionText = normalizeNakedLatexOutsideMath(
        String(result.data?.questionText || questionText)
      );

      const cleanedOptions = rawOptions.map((origOpt: any, idx: number) => {
        const origLabel = String(origOpt?.label || ["A", "B", "C", "D", "E"][idx] || "");
        const origText = String(origOpt?.text || "");
        // Never allow LLM to touch pure numeric / currency / unit / formula options
        if (isPureNumericOrFormulaOption(origText)) {
          return { label: origLabel, text: origText };
        }
        const modelOpt =
          Array.isArray(result.data?.options)
            ? result.data.options.find(
                (o) =>
                  String(o?.label || "").replace(/[^A-Ea-e]/g, "").toUpperCase() ===
                  origLabel.toUpperCase()
              ) || result.data.options[idx]
            : null;
        return {
          label: origLabel,
          text: normalizeNakedLatexOutsideMath(
            String(modelOpt?.text || origText)
          ),
        };
      });

      const restoredData = {
        questionText: cleanedQuestionText,
        options: cleanedOptions,
      };

      await recordAiUsage({
        userId: dbUserId,
        endpoint: "PYQ_TRANSLATE",
        model: result.modelUsed,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        latencyMs: result.latencyMs,
        status: "SUCCESS",
      });

      setLru(cacheKey, {
        data: restoredData,
        language,
        createdAt: Date.now(),
      });

      return NextResponse.json({
        success: true,
        language,
        nativeName: langConfig.nativeName,
        data: restoredData,
        cached: false,
      });
    }

    if (kind === "SOLUTION") {
      const examTrick = String(body.examTrick || "").trim();
      const stepByStep = String(body.stepByStep || "").trim();
      const concept = String(body.concept || "").trim();
      const formula = String(body.formula || "").trim();
      const commonTrap = String(body.commonTrap || "").trim();

      if (!examTrick && !stepByStep && !concept) {
        return NextResponse.json(
          { success: false, error: "Solution content is required." },
          { status: 400 }
        );
      }

      const prompt = `${langRule}

Adapt and translate this competitive exam PYQ solution into ${language} (${langConfig.nativeName}) like a top Indian coaching teacher explaining to a student in their mother tongue.
STRICT RULES:
1. Preserve ALL numbers, equations, and $...$ / $$...$$ LaTeX math delimiters 100% accurately. Never write raw LaTeX commands outside $...$.
2. Preserve numbered markdown step structure (e.g. "**Step 1: ...**\\n...") inside "stepByStep" and "examTrick" if present, translating the step titles and explanations into ${language}.
3. If an input field is empty, return an empty string "" for that field.
4. Also provide "spokenSummary": a warm, crystal-clear 2-to-3 sentence plain spoken voice explanation in ${language} (write numbers/words naturally for audio playback).

INPUT SOLUTION JSON:
${JSON.stringify({ examTrick, stepByStep, concept, formula, commonTrap })}

Return strict JSON:
{
  "examTrick": "...",
  "stepByStep": "...",
  "concept": "...",
  "formula": "...",
  "commonTrap": "...",
  "spokenSummary": "..."
}`;

      const result = await callModelJson<{
        examTrick: string;
        stepByStep: string;
        concept: string;
        formula: string;
        commonTrap: string;
        spokenSummary: string;
      }>({
        prompt,
        tier: "fast",
        temperature: 0.2,
        maxOutputTokens: 2048,
      });

      const restoredSol = {
        examTrick: normalizeNakedLatexOutsideMath(result.data?.examTrick || ""),
        stepByStep: normalizeNakedLatexOutsideMath(result.data?.stepByStep || ""),
        concept: normalizeNakedLatexOutsideMath(result.data?.concept || ""),
        formula: normalizeNakedLatexOutsideMath(result.data?.formula || ""),
        commonTrap: normalizeNakedLatexOutsideMath(result.data?.commonTrap || ""),
        spokenSummary: String(result.data?.spokenSummary || ""),
      };

      await recordAiUsage({
        userId: dbUserId,
        endpoint: "PYQ_TRANSLATE",
        model: result.modelUsed,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        latencyMs: result.latencyMs,
        status: "SUCCESS",
      });

      setLru(cacheKey, {
        data: restoredSol,
        language,
        createdAt: Date.now(),
      });

      return NextResponse.json({
        success: true,
        language,
        nativeName: langConfig.nativeName,
        data: restoredSol,
        cached: false,
      });
    }

    // kind === "CITIZEN_NOTICE"
    const title = String(body.title || "").trim();
    const examName = String(body.examName || "").trim();
    const updateType = String(body.updateType || "").trim();
    const sourcePortal = String(body.sourcePortal || "").trim();
    const summaryEn = String(body.summaryEn || "").trim();
    const summaryHi = String(body.summaryHi || "").trim();
    const pdfSnippet = String(body.pdfTextSnippet || "").slice(0, 1800).trim();

    if (!title && !summaryEn) {
      return NextResponse.json(
        { success: false, error: "Notice title or summary is required." },
        { status: 400 }
      );
    }

    const noticePrompt = `${langRule}

You are PrepPlatform's Citizen Exam Workflow AI Agent helping Tier-2/3 Indian aspirants understand an official government exam circular in ${language} (${langConfig.nativeName}).
Use ONLY verified facts from the circular below (never invent dates, fees, or vacancies; if a detail like exact fee is not mentioned in the text, state clearly that candidates should check the official PDF on ${sourcePortal || "the official portal"}).

OFFICIAL CIRCULAR DETAILS:
- Title: ${title}
- Exam: ${examName}
- Notice Type: ${updateType}
- Official Portal: ${sourcePortal}
- English Summary: ${summaryEn}
${summaryHi ? `- Hindi Summary: ${summaryHi}` : ""}
${pdfSnippet ? `- Extracted PDF Excerpt: ${pdfSnippet}` : ""}

Return strict JSON in ${language} (${langConfig.nativeName}):
{
  "headline": "1 crisp sentence explaining what this government notice means for aspirants",
  "eligibilityAndScope": "Who this notice applies to / eligibility or stage details",
  "datesAndActionWindow": "Important dates, deadlines, or immediate window mentioned",
  "actionChecklist": [
    "Step 1 concrete citizen action",
    "Step 2 concrete citizen action",
    "Step 3 exam preparation action"
  ],
  "spokenBrief": "Warm 3-sentence audio briefing in ${language} ready to be spoken aloud to the student"
}`;

    const noticeResult = await callModelJson<{
      headline: string;
      eligibilityAndScope: string;
      datesAndActionWindow: string;
      actionChecklist: string[];
      spokenBrief: string;
    }>({
      prompt: noticePrompt,
      tier: "fast",
      temperature: 0.15,
      maxOutputTokens: 1200,
    });

    await recordAiUsage({
      userId: dbUserId,
      endpoint: "ANALYST",
      model: noticeResult.modelUsed,
      inputTokens: noticeResult.inputTokens,
      outputTokens: noticeResult.outputTokens,
      latencyMs: noticeResult.latencyMs,
      status: "SUCCESS",
    });

    setLru(cacheKey, {
      data: noticeResult.data,
      language,
      createdAt: Date.now(),
    });

    return NextResponse.json({
      success: true,
      language,
      nativeName: langConfig.nativeName,
      data: noticeResult.data,
      cached: false,
    });
  } catch (err: any) {
    console.error("[POST /api/ai/vernacular] Error:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Could not translate right now. Please try again in a moment.",
      },
      { status: 500 }
    );
  }
}
