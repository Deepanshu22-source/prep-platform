import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callGeminiJson, sanitizeGeminiMathMarkdown } from "@/lib/ai/geminiClient";
import { getVernacularLanguageMeta } from "@/lib/vernacularLanguages";
import { parseExplanation, isPlaceholderExplanation } from "@/lib/hintEngine";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const languageCode = String(body.language || "en").trim();
    const langMeta = getVernacularLanguageMeta(languageCode);
    const kind = String(body.kind || "question") as "question" | "explanation" | "hint";
    const questionId = body.questionId ? String(body.questionId).trim() : "";
    const inlineQuestion = body.questionPayload || null;
    const inlineExplanation = body.explanationPayload || null;
    const inlineHint = body.hintPayload || null;

    if (langMeta.code === "en") {
      return NextResponse.json({
        success: true,
        language: "en",
        data:
          kind === "question"
            ? inlineQuestion
            : kind === "explanation"
            ? inlineExplanation
            : inlineHint,
      });
    }

    // Resolve question source either from inline payload (e.g. dummy sandbox) or DB
    interface QuestionSource {
      id?: string;
      type?: string;
      passage?: string | null;
      text?: string;
      optA?: string | null;
      optB?: string | null;
      optC?: string | null;
      optD?: string | null;
      optE?: string | null;
      passage_hi?: string | null;
      text_hi?: string | null;
      optA_hi?: string | null;
      optB_hi?: string | null;
      optC_hi?: string | null;
      optD_hi?: string | null;
      optE_hi?: string | null;
      correctAnswer?: string;
      aiExplanation?: unknown;
    }
    let qSource: QuestionSource | null = inlineQuestion;
    if (!qSource && questionId) {
      qSource = await prisma.question.findUnique({
        where: { id: questionId },
        select: {
          id: true,
          type: true,
          passage: true,
          text: true,
          optA: true,
          optB: true,
          optC: true,
          optD: true,
          optE: true,
          passage_hi: true,
          text_hi: true,
          optA_hi: true,
          optB_hi: true,
          optC_hi: true,
          optD_hi: true,
          optE_hi: true,
          correctAnswer: true,
          aiExplanation: true,
          chapter: { select: { name: true, subject: { select: { name: true } } } },
          examPhase: { select: { name: true } },
        },
      });
    }

    if (kind === "question") {
      if (!qSource || !qSource.text) {
        return NextResponse.json(
          { success: false, error: "Question payload not found." },
          { status: 400 }
        );
      }

      // Fast-path: return pre-stored Hindi DB fields if complete
      if (langMeta.code === "hi" && qSource.text_hi) {
        return NextResponse.json({
          success: true,
          language: langMeta.code,
          source: "database",
          data: {
            passage: qSource.passage_hi || qSource.passage || "",
            text: qSource.text_hi,
            optA: qSource.optA_hi || qSource.optA || null,
            optB: qSource.optB_hi || qSource.optB || null,
            optC: qSource.optC_hi || qSource.optC || null,
            optD: qSource.optD_hi || qSource.optD || null,
            optE: qSource.optE_hi || qSource.optE || null,
          },
        });
      }

      const prompt = `Translate this Indian competitive/board exam question into ${langMeta.englishName} (${langMeta.nativeName}).
${langMeta.geminiPromptInstruction}

STRICT RULES:
1. Preserve ALL LaTeX math expressions ($...$, $$...$$), chemical formulas, numbers, units, and [IMAGE_1] / [IMAGE_2] placeholders EXACTLY as written.
2. Do NOT solve or alter the meaning of the question or options.
3. Return strict JSON with these exact keys (use null for absent options or passage):
{
  "passage": string | null,
  "text": string,
  "optA": string | null,
  "optB": string | null,
  "optC": string | null,
  "optD": string | null,
  "optE": string | null
}

SOURCE QUESTION:
${JSON.stringify({
  passage: qSource.passage || null,
  text: qSource.text,
  optA: qSource.optA || null,
  optB: qSource.optB || null,
  optC: qSource.optC || null,
  optD: qSource.optD || null,
  optE: qSource.optE || null,
})}`;

      const res = await callGeminiJson<{
        passage?: string | null;
        text: string;
        optA?: string | null;
        optB?: string | null;
        optC?: string | null;
        optD?: string | null;
        optE?: string | null;
      }>({
        tier: "fast",
        prompt,
        temperature: 0.1,
        maxOutputTokens: 2048,
      });

      return NextResponse.json({
        success: true,
        language: langMeta.code,
        source: "gemini",
        data: {
          passage: res.data.passage ? sanitizeGeminiMathMarkdown(res.data.passage) : null,
          text: sanitizeGeminiMathMarkdown(res.data.text || qSource.text),
          optA: res.data.optA ?? qSource.optA ?? null,
          optB: res.data.optB ?? qSource.optB ?? null,
          optC: res.data.optC ?? qSource.optC ?? null,
          optD: res.data.optD ?? qSource.optD ?? null,
          optE: res.data.optE ?? qSource.optE ?? null,
        },
      });
    }

    if (kind === "hint") {
      const sourceHint = inlineHint || parseExplanation(qSource?.aiExplanation)?.hint;
      if (!sourceHint) {
        return NextResponse.json({ success: false, error: "Hint not available" }, { status: 400 });
      }
      const prompt = `Translate this exam hint into ${langMeta.englishName} (${langMeta.nativeName}) without revealing the final answer.
${langMeta.geminiPromptInstruction}
Keep all LaTeX formulas ($...$, $$...$$) intact. Return strict JSON with keys: title, icon, formula, clues (string[]), trap.

SOURCE HINT:
${JSON.stringify(sourceHint)}`;

      const res = await callGeminiJson({
        tier: "fast",
        prompt,
        temperature: 0.1,
        maxOutputTokens: 1200,
      });

      return NextResponse.json({
        success: true,
        language: langMeta.code,
        data: res.data,
      });
    }

    // kind === "explanation": translate existing explanation OR generate directly in vernacular
    const baseParsed = inlineExplanation || parseExplanation(qSource?.aiExplanation);
    const hasRichBase =
      baseParsed &&
      !isPlaceholderExplanation(baseParsed) &&
      (baseParsed.examTrick || baseParsed.stepByStep || baseParsed.text);

    if (hasRichBase) {
      const prompt = `Translate this verified competitive exam solution into ${langMeta.englishName} (${langMeta.nativeName}).
${langMeta.geminiPromptInstruction}

RULES:
1. Keep ALL LaTeX math ($...$ and $$...$$), step numbers (1., 2., 3.), and option letters (A/B/C/D) exact.
2. Keep each field concise, structured, and scannable — never merge steps into one wall of text.
3. Return strict JSON with these exact keys:
{
  "examTrick": string,
  "stepByStep": string,
  "concept": string,
  "formula": string,
  "commonTrap": string
}

SOURCE SOLUTION:
${JSON.stringify({
  examTrick: baseParsed.examTrick || "",
  stepByStep: baseParsed.stepByStep || baseParsed.solutionHtml || baseParsed.text || "",
  concept: baseParsed.concept || "",
  formula: baseParsed.formula || "",
  commonTrap: baseParsed.commonTrap || "",
})}`;

      const res = await callGeminiJson<Record<string, string>>({
        tier: "fast",
        prompt,
        temperature: 0.15,
        maxOutputTokens: 2800,
      });

      return NextResponse.json({
        success: true,
        language: langMeta.code,
        data: {
          examTrick: sanitizeGeminiMathMarkdown(res.data.examTrick || ""),
          stepByStep: sanitizeGeminiMathMarkdown(res.data.stepByStep || ""),
          concept: sanitizeGeminiMathMarkdown(res.data.concept || ""),
          formula: sanitizeGeminiMathMarkdown(res.data.formula || ""),
          commonTrap: sanitizeGeminiMathMarkdown(res.data.commonTrap || ""),
        },
      });
    }

    // Generate full explanation directly in the selected vernacular language
    if (!qSource?.text) {
      return NextResponse.json(
        { success: false, error: "Question details required to generate vernacular explanation." },
        { status: 400 }
      );
    }

    const opts = [qSource.optA, qSource.optB, qSource.optC, qSource.optD, qSource.optE].filter(Boolean);
    const prompt = `You are the #1 Topper & Master Faculty for Indian competitive exams.
Generate a complete, structured solution for this question in ${langMeta.englishName} (${langMeta.nativeName}).
${langMeta.geminiPromptInstruction}

Question: ${qSource.text}
Options: ${opts.map((o, i) => `${String.fromCharCode(65 + i)}: ${o}`).join(" | ") || "Numerical"}
Official Correct Answer: ${qSource.correctAnswer || "Not specified"}

RULES:
- Keep all math expressions in clean LaTeX ($...$ or $$...$$).
- Keep option letters (A, B, C, D) in English capitals.
- Return strict JSON with keys:
{
  "examTrick": "2-4 short numbered mental shortcut steps in ${langMeta.englishName}",
  "stepByStep": "Clean numbered (1., 2., 3.) step-by-step derivation in ${langMeta.englishName}",
  "concept": "1-2 concise sentences on the core concept in ${langMeta.englishName}",
  "formula": "Key governing formula in LaTeX $$...$$",
  "commonTrap": "Most common mistake students make in ${langMeta.englishName}"
}`;

    const res = await callGeminiJson<Record<string, string>>({
      tier: "standard",
      prompt,
      temperature: 0.15,
      maxOutputTokens: 3000,
    });

    return NextResponse.json({
      success: true,
      language: langMeta.code,
      data: {
        examTrick: sanitizeGeminiMathMarkdown(res.data.examTrick || ""),
        stepByStep: sanitizeGeminiMathMarkdown(res.data.stepByStep || ""),
        concept: sanitizeGeminiMathMarkdown(res.data.concept || ""),
        formula: sanitizeGeminiMathMarkdown(res.data.formula || ""),
        commonTrap: sanitizeGeminiMathMarkdown(res.data.commonTrap || ""),
      },
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[POST /api/practice/translate] Error:", error);
    return NextResponse.json(
      { success: false, error: errMsg || "Vernacular translation failed" },
      { status: 500 }
    );
  }
}
