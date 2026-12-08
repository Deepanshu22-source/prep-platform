import { GoogleGenAI } from "@google/genai";
import { parseLatexSafeJson, sanitizeMathMarkdown } from "./modelGateway";
import { buildLanguageRule, type TutorLanguage } from "./indicLanguages";

export type RoughSheetMode =
  | "HANDWRITTEN_ERROR_FOUND"
  | "HANDWRITTEN_ALL_CORRECT"
  | "PRINTED_QUESTION_ONLY"
  | "UNREADABLE_OR_INVALID";

export type RoughSheetMistakeTag =
  | "Sign / Calculation Trap"
  | "Formula Slip"
  | "Concept Gap"
  | "Unit / Conversion Slip"
  | "Incomplete Work"
  | "None";

export interface RoughSheetAuditedStep {
  lineNumber: number;
  studentLatex: string;
  status: "CORRECT" | "ERROR_HERE" | "CASCADED";
  correctedLatex?: string | null;
  note: string;
}

export interface RoughSheetForensicsPayload {
  modeDetected: RoughSheetMode;
  readabilityConfidence: "HIGH" | "MEDIUM" | "LOW";
  detectedChapter: string;
  detectedSubject: string;
  pyqSearchQuery: string;
  extractedQuestion: string;
  firstBrokenLine: number | null;
  mistakeTag: RoughSheetMistakeTag;
  headlineVerdict: string;
  spokenSummary: string;
  steps: RoughSheetAuditedStep[];
  verifiedFinalAnswer: string;
  topperShortcut: string;
}

export interface RoughSheetAnalysisResult {
  forensics: RoughSheetForensicsPayload;
  markdownSummary: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

const VISION_MODEL_CHAIN = [
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.5-flash-lite",
];

const DATA_URL_REGEX =
  /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_IMAGE_BYTES = 2.2 * 1024 * 1024; // 2.2 MB decoded cap

export function parseAndValidateImageDataUrl(imageDataUrl: string): {
  mimeType: string;
  base64Data: string;
} {
  const trimmed = (imageDataUrl || "").trim();
  const match = trimmed.match(DATA_URL_REGEX);
  if (!match) {
    throw new Error(
      "Unsupported image format. Please upload a clear JPEG, PNG, or WebP photo."
    );
  }
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const base64Data = match[2].replace(/\s+/g, "");
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    throw new Error(
      "Image exceeds the 2.2 MB upload limit. Please re-attach so automatic compression can shrink it."
    );
  }
  return { mimeType, base64Data };
}

function normalizeMistakeTag(raw: unknown): RoughSheetMistakeTag {
  const val = String(raw || "").trim();
  const allowed: RoughSheetMistakeTag[] = [
    "Sign / Calculation Trap",
    "Formula Slip",
    "Concept Gap",
    "Unit / Conversion Slip",
    "Incomplete Work",
    "None",
  ];
  if (allowed.includes(val as RoughSheetMistakeTag)) {
    return val as RoughSheetMistakeTag;
  }
  if (/sign|calc|arith/i.test(val)) return "Sign / Calculation Trap";
  if (/formula|identity/i.test(val)) return "Formula Slip";
  if (/unit|conver/i.test(val)) return "Unit / Conversion Slip";
  if (/incomp|stuck/i.test(val)) return "Incomplete Work";
  if (/concept/i.test(val)) return "Concept Gap";
  return "None";
}

function normalizeMode(raw: unknown): RoughSheetMode {
  const val = String(raw || "").trim().toUpperCase();
  if (
    val === "HANDWRITTEN_ERROR_FOUND" ||
    val === "HANDWRITTEN_ALL_CORRECT" ||
    val === "PRINTED_QUESTION_ONLY" ||
    val === "UNREADABLE_OR_INVALID"
  ) {
    return val;
  }
  return "PRINTED_QUESTION_ONLY";
}

function formatMarkdownFromForensics(f: RoughSheetForensicsPayload): string {
  if (f.modeDetected === "UNREADABLE_OR_INVALID") {
    return sanitizeMathMarkdown(
      `**⚠️ ${f.headlineVerdict}**\n\n${f.spokenSummary}`
    );
  }

  const lines: string[] = [];
  lines.push(`**${f.headlineVerdict}**`);

  if (
    f.modeDetected === "HANDWRITTEN_ERROR_FOUND" &&
    f.firstBrokenLine !== null
  ) {
    const errStep =
      f.steps.find((s) => s.status === "ERROR_HERE") ||
      f.steps[f.firstBrokenLine - 1];
    if (errStep) {
      lines.push(
        `Root-cause slip spotted at **Step ${errStep.lineNumber}** (${f.mistakeTag}): ${errStep.note}`
      );
    }
  } else if (f.modeDetected === "HANDWRITTEN_ALL_CORRECT") {
    lines.push(
      `Every handwritten step you wrote is mathematically sound. Verified final answer: **${f.verifiedFinalAnswer}**.`
    );
  } else {
    lines.push(`Verified Answer: **${f.verifiedFinalAnswer}**`);
  }

  if (f.topperShortcut) {
    lines.push(`**⚡ Exam-Hall Shortcut:** ${f.topperShortcut}`);
  }

  return sanitizeMathMarkdown(lines.join("\n\n"));
}

export async function analyzeRoughSheetImage(params: {
  imageDataUrl: string;
  studentNote?: string;
  targetExam: string;
  language: TutorLanguage;
  pinnedQuestion?: {
    text: string;
    chapter: string;
    subject: string;
    correctAnswer: string;
    options?: Array<{ label: string; text: string }>;
  } | null;
}): Promise<RoughSheetAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { mimeType, base64Data } = parseAndValidateImageDataUrl(
    params.imageDataUrl
  );
  const ai = new GoogleGenAI({ apiKey });
  const startedAt = Date.now();

  const pinnedBlock = params.pinnedQuestion
    ? `PINNED OFFICIAL PYQ CONTEXT (AUTHORITATIVE GROUND TRUTH — NEVER CONTRADICT):
- Subject / Chapter: ${params.pinnedQuestion.subject} • ${params.pinnedQuestion.chapter}
- Question: ${params.pinnedQuestion.text}
${
  params.pinnedQuestion.options?.length
    ? `- Options:\n${params.pinnedQuestion.options
        .map((o) => `  (${o.label}) ${o.text}`)
        .join("\n")}\n`
    : ""
}- Official Verified Correct Answer: ${params.pinnedQuestion.correctAnswer}`
    : "NO PRE-PINNED QUESTION: Infer the problem statement directly from the uploaded rough-sheet / book photo (and optional student note).";

  const systemInstruction = `You are PrepPlatform Rough-Sheet Forensic Examiner — an elite mathematical, scientific, and reasoning step-auditor for Indian competitive & board exams (${params.targetExam}).
${buildLanguageRule(params.language)}

ZERO-MISTAKE FORENSIC VERIFICATION PROTOCOL:
1. SOLVE INDEPENDENTLY FIRST: Before grading any handwritten step, work out the true mathematical/conceptual answer from scratch (and if a PINNED OFFICIAL PYQ CONTEXT is supplied, lock strictly onto its Official Verified Correct Answer).
2. IGNORE SCRATCHED-OUT DRAFTS: If a student crossed/scribbled out a term on their notebook, ignore the crossed-out text and read their intended active line.
3. EQUIVALENT METHOD TOLERANCE: Students frequently use ratio tricks, base-100 assumptions, unitary shortcuts, or mental step-skipping instead of textbook algebra. If a handwritten step is mathematically valid and equivalent, mark it "CORRECT" — NEVER penalize a valid alternative method!
4. STRICT ROOT-CAUSE ISOLATION (NO FALSE MULTI-BLAME):
   - Audit handwritten steps top-to-bottom (1, 2, 3...).
   - Mark valid steps "CORRECT".
   - Mark the VERY FIRST step where an algebraic, sign, arithmetic, formula, unit, or conceptual error happens as "ERROR_HERE", and provide the exact fixed math in "correctedLatex".
   - If later lines only have wrong numbers because they carried forward the wrong value from an earlier "ERROR_HERE" step (while doing valid arithmetic on that carried value), mark those downstream lines "CASCADED" — do NOT falsely accuse them of a second independent error!
5. HANDLE ALL 4 REAL-WORLD PHOTO TYPES:
   - "HANDWRITTEN_ERROR_FOUND": Handwritten rough work has at least one broken or incomplete step.
   - "HANDWRITTEN_ALL_CORRECT": Handwritten rough work reaches the right result cleanly with valid steps.
   - "PRINTED_QUESTION_ONLY": Photo shows only a printed/typed question (from a book, PDF, or screen) with NO handwritten solution steps. Put 3-5 clean solution steps (all "CORRECT") into "steps" so the student gets a full step-by-step walkthrough!
   - "UNREADABLE_OR_INVALID": Photo is blank, non-academic, severely blurry, or cut off mid-equation so handwriting cannot be read with certainty. NEVER guess or hallucinate unreadable handwriting!
6. FORMAT & LANGUAGE SEPARATION:
   - "detectedChapter", "detectedSubject", and "pyqSearchQuery" MUST ALWAYS be in clean ENGLISH (e.g. "Percentage", "Profit and Loss", "Quadratic Equations", "Current Electricity") so database PYQ retrieval succeeds.
   - Wrap mathematical expressions in single-line inline KaTeX $...$ inside "extractedQuestion", "studentLatex", "correctedLatex", "verifiedFinalAnswer", and "topperShortcut".
   - "headlineVerdict", "steps[].note", and "topperShortcut" MUST follow the requested language rule (${params.language}).
   - "spokenSummary" MUST be 2-3 natural spoken sentences in ${params.language} with NO raw LaTeX backslashes or dollar signs (write spoken math words so TTS reads it smoothly).`;

  const userPrompt = `${pinnedBlock}
${
  params.studentNote?.trim()
    ? `\nSTUDENT TYPED NOTE / DOUBT: "${params.studentNote.trim()}"`
    : ""
}

Inspect the attached photo carefully and return strictly valid JSON matching this exact structure:
{
  "modeDetected": "HANDWRITTEN_ERROR_FOUND" | "HANDWRITTEN_ALL_CORRECT" | "PRINTED_QUESTION_ONLY" | "UNREADABLE_OR_INVALID",
  "readabilityConfidence": "HIGH" | "MEDIUM" | "LOW",
  "detectedChapter": "English syllabus chapter name",
  "detectedSubject": "English subject name",
  "pyqSearchQuery": "4 to 8 English keywords describing the exact concept and exam chapter for PYQ database search",
  "extractedQuestion": "Problem statement read or inferred from the sheet (use $...$ for math)",
  "firstBrokenLine": 2,
  "mistakeTag": "Sign / Calculation Trap" | "Formula Slip" | "Concept Gap" | "Unit / Conversion Slip" | "Incomplete Work" | "None",
  "headlineVerdict": "Crisp 1-line diagnosis in ${params.language}",
  "spokenSummary": "2-3 natural voice-friendly sentences in ${params.language} explaining what went wrong (or solution summary) with zero LaTeX symbols",
  "steps": [
    {
      "lineNumber": 1,
      "studentLatex": "Exact step written by student (or solution step if PRINTED_QUESTION_ONLY) using $...$",
      "status": "CORRECT" | "ERROR_HERE" | "CASCADED",
      "correctedLatex": "Corrected expression using $...$ ONLY when status is ERROR_HERE, else null",
      "note": "Short 1-line check or exact error explanation in ${params.language}"
    }
  ],
  "verifiedFinalAnswer": "Verified final answer with units/option if applicable (use $...$)",
  "topperShortcut": "20-second exam-hall shortcut or trap-prevention tip in ${params.language} (use $...$)"
}`;

  let lastError: unknown = null;

  for (const modelName of VISION_MODEL_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: "user",
            parts: [
              { text: userPrompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.1,
          maxOutputTokens: 2400,
          ...(!modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 512 } }
            : {}),
        },
      });

      const rawText = (response.text || "{}").trim();
      const parsed = parseLatexSafeJson<any>(rawText);

      const modeDetected = normalizeMode(parsed.modeDetected);
      const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
      const steps: RoughSheetAuditedStep[] = rawSteps
        .slice(0, 12)
        .map((s: any, idx: number) => {
          const st = String(s?.status || "CORRECT").toUpperCase();
          const status: RoughSheetAuditedStep["status"] =
            st === "ERROR_HERE"
              ? "ERROR_HERE"
              : st === "CASCADED"
              ? "CASCADED"
              : "CORRECT";
          return {
            lineNumber:
              typeof s?.lineNumber === "number" ? s.lineNumber : idx + 1,
            studentLatex: sanitizeMathMarkdown(String(s?.studentLatex || "")),
            status,
            correctedLatex:
              status === "ERROR_HERE" && s?.correctedLatex
                ? sanitizeMathMarkdown(String(s.correctedLatex))
                : null,
            note: sanitizeMathMarkdown(String(s?.note || "")),
          };
        })
        .filter((s: RoughSheetAuditedStep) => Boolean(s.studentLatex || s.note));

      const firstErrorStep = steps.find((s) => s.status === "ERROR_HERE");
      const firstBrokenLine =
        modeDetected === "HANDWRITTEN_ERROR_FOUND"
          ? firstErrorStep?.lineNumber ??
            (typeof parsed.firstBrokenLine === "number"
              ? parsed.firstBrokenLine
              : null)
          : null;

      const confidenceRaw = String(
        parsed.readabilityConfidence || "HIGH"
      ).toUpperCase();
      const readabilityConfidence: "HIGH" | "MEDIUM" | "LOW" =
        confidenceRaw === "LOW"
          ? "LOW"
          : confidenceRaw === "MEDIUM"
          ? "MEDIUM"
          : "HIGH";

      const forensics: RoughSheetForensicsPayload = {
        modeDetected,
        readabilityConfidence,
        detectedChapter:
          String(
            parsed.detectedChapter ||
              params.pinnedQuestion?.chapter ||
              "General Aptitude"
          )
            .trim()
            .slice(0, 80) || "General Aptitude",
        detectedSubject:
          String(
            parsed.detectedSubject ||
              params.pinnedQuestion?.subject ||
              "General"
          )
            .trim()
            .slice(0, 80) || "General",
        pyqSearchQuery:
          String(
            parsed.pyqSearchQuery ||
              parsed.detectedChapter ||
              params.pinnedQuestion?.chapter ||
              "important exam concepts"
          )
            .trim()
            .slice(0, 140) || "important exam concepts",
        extractedQuestion: sanitizeMathMarkdown(
          String(parsed.extractedQuestion || params.pinnedQuestion?.text || "")
        ),
        firstBrokenLine,
        mistakeTag:
          modeDetected === "HANDWRITTEN_ERROR_FOUND"
            ? normalizeMistakeTag(parsed.mistakeTag)
            : "None",
        headlineVerdict: sanitizeMathMarkdown(
          String(
            parsed.headlineVerdict ||
              (modeDetected === "UNREADABLE_OR_INVALID"
                ? "Please upload a clearer photo of your rough work or question."
                : "Rough-Sheet Step Audit Complete")
          )
        ),
        spokenSummary: String(
          parsed.spokenSummary || parsed.headlineVerdict || ""
        )
          .replace(/[$\\{}]/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
        steps,
        verifiedFinalAnswer: sanitizeMathMarkdown(
          String(
            parsed.verifiedFinalAnswer ||
              params.pinnedQuestion?.correctAnswer ||
              ""
          )
        ),
        topperShortcut: sanitizeMathMarkdown(
          String(parsed.topperShortcut || "")
        ),
      };

      const usage = (response as any).usageMetadata || {};
      return {
        forensics,
        markdownSummary: formatMarkdownFromForensics(forensics),
        modelUsed: modelName,
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(
        `[RoughSheetForensics] Model ${modelName} failed:`,
        err?.message || err
      );
    }
  }

  throw (
    lastError ||
    new Error("Rough-sheet forensic vision engine failed across all models.")
  );
}
