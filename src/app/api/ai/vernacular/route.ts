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
 * Deterministic Compiler-Style Math Masking:
 * Replaces every `$$...$$`, `$...$`, `\[...\]`, and `\(...\)` span with an opaque `[[MATH_i]]` placeholder
 * BEFORE the LLM sees the text, then restores the exact byte-for-byte original LaTeX afterward.
 * This makes it 100% impossible for the LLM to drop `$` delimiters, alter numbers, or corrupt `\text{}` / `\frac{}`.
 */
function maskLatexSpans(
  text: string,
  vault: string[]
): string {
  if (!text) return "";
  return text.replace(
    /\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\\\n])+\$/g,
    (match) => {
      const idx = vault.length;
      vault.push(match);
      return `[[MATH_${idx}]]`;
    }
  );
}

function unmaskLatexSpans(text: string, vault: string[]): string {
  if (!text || vault.length === 0) return text;
  return text.replace(
    /\[\[\s*MATH[_\s-]*(\d+)\s*\]\]/gi,
    (full, idxStr) => {
      const idx = Number(idxStr);
      return idx >= 0 && idx < vault.length ? vault[idx] : full;
    }
  );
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

      // Mask all LaTeX spans as [[MATH_0]], [[MATH_1]], ... before LLM sees them
      const mathVault: string[] = [];
      const maskedQuestion = maskLatexSpans(questionText, mathVault);
      const maskedOptions = rawOptions.map((opt: any) => ({
        label: String(opt?.label || ""),
        text: maskLatexSpans(String(opt?.text || ""), mathVault),
      }));

      const prompt = `${langRule}

Translate this official Indian competitive exam PYQ question and its options into ${language} (${langConfig.nativeName}).
STRICT RULES:
1. Keep every [[MATH_0]], [[MATH_1]], ... placeholder token 100% UNCHANGED in its exact grammatical position. NEVER delete, translate, or alter [[MATH_...]] tokens, numbers, or units.
2. Do NOT introduce raw LaTeX commands like \\text{} or \\frac{} outside $...$ delimiters; write plain words/units normally.
3. Keep option labels (A, B, C, D) unchanged. If an option is purely a [[MATH_...]] token or number, keep it as-is.
4. For Bhojpuri, use natural, respectful Purvanchal Bhojpuri phrasing ('ई सवाल में पूछल गइल बा...', 'कवन विकल्प सही बा') — do NOT output standard Khari Boli Hindi.

INPUT QUESTION:
${maskedQuestion}

INPUT OPTIONS:
${JSON.stringify(maskedOptions)}

Return strict JSON:
{
  "questionText": "translated question stem preserving every [[MATH_...]] token",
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

      const restoredData = {
        questionText: normalizeNakedLatexOutsideMath(
          unmaskLatexSpans(
            result.data?.questionText || maskedQuestion,
            mathVault
          )
        ),
        options: Array.isArray(result.data?.options)
          ? result.data.options.map((o) => ({
              label: o.label,
              text: normalizeNakedLatexOutsideMath(
                unmaskLatexSpans(String(o?.text || ""), mathVault)
              ),
            }))
          : rawOptions,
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

      const solVault: string[] = [];
      const maskedSol = {
        examTrick: maskLatexSpans(examTrick, solVault),
        stepByStep: maskLatexSpans(stepByStep, solVault),
        concept: maskLatexSpans(concept, solVault),
        formula: maskLatexSpans(formula, solVault),
        commonTrap: maskLatexSpans(commonTrap, solVault),
      };

      const prompt = `${langRule}

Adapt and translate this competitive exam PYQ solution into ${language} (${langConfig.nativeName}) like a top Indian coaching teacher explaining to a student in their mother tongue.
STRICT RULES:
1. Keep every [[MATH_0]], [[MATH_1]], ... placeholder token 100% UNCHANGED in its exact position. NEVER delete or modify [[MATH_...]] tokens, and do NOT write raw \\text{} or \\frac{} outside $...$ delimiters.
2. Preserve numbered markdown step structure (e.g. "**Step 1: ...**\\n...") inside "stepByStep" and "examTrick" if present, translating the step titles and explanations into ${language}.
3. If an input field is empty, return an empty string "" for that field.
4. Also provide "spokenSummary": a warm, crystal-clear 2-to-3 sentence plain spoken voice explanation in ${language} (NO [[MATH_...]] tokens or LaTeX symbols in spokenSummary — write numbers/words naturally for audio playback).

INPUT SOLUTION JSON:
${JSON.stringify(maskedSol)}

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
        examTrick: unmaskLatexSpans(result.data?.examTrick || "", solVault),
        stepByStep: unmaskLatexSpans(result.data?.stepByStep || "", solVault),
        concept: unmaskLatexSpans(result.data?.concept || "", solVault),
        formula: unmaskLatexSpans(result.data?.formula || "", solVault),
        commonTrap: unmaskLatexSpans(result.data?.commonTrap || "", solVault),
        spokenSummary: unmaskLatexSpans(
          result.data?.spokenSummary || "",
          solVault
        ),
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
