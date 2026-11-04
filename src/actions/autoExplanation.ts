"use server";

import { prisma } from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";
import { parseExplanation, getQuestionHint, QuestionHint } from "@/lib/hintEngine";

export interface ExplanationResponse {
  success: boolean;
  explanation?: any;
  source?: "database" | "generated_and_saved";
  error?: string;
  fallbackAnswer?: string | null;
}

export interface HintResponse {
  success: boolean;
  hint?: QuestionHint;
  source?: "database" | "generated_and_saved";
  error?: string;
}

/**
 * Autonomous Explanation & Solution Self-Healing Engine
 * 
 * 1. Checks if the question already has an explanation in PostgreSQL.
 *    If yes -> returns it immediately (0 API calls, $0.00 cost).
 * 2. If absent -> calls Gemini 3.8 Flash to generate a high-yield 4-part breakdown
 *    (Core Concept, Formula in LaTeX, Step-by-Step Derivation, and Exam Shortcut).
 * 3. Permanently saves the generated solution to PostgreSQL.
 * 4. Any future student practicing or viewing this question receives the solution
 *    directly from the database with 0 additional API requests.
 */
export async function getOrGenerateQuestionExplanation(
  questionId: string
): Promise<ExplanationResponse> {
  try {
    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    // 1. Fetch Question from Database
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        chapter: {
          include: {
            subject: true,
          },
        },
      },
    });

    if (!question) {
      return { success: false, error: "Question not found" };
    }

    // 2. Check if explanation is already present in DB
    const parsed = parseExplanation(question.aiExplanation);
    if (
      parsed &&
      (parsed.solutionHtml ||
        parsed.stepByStep ||
        (parsed.text && parsed.text.length > 20) ||
        (parsed.concept && (parsed.formula || parsed.stepByStep)))
    ) {
      return {
        success: true,
        explanation: parsed,
        source: "database",
      };
    }

    // 3. No explanation in DB -> Generate on-the-fly with Gemini 3.8 Flash
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        success: false,
        error: "GEMINI_API_KEY is not configured",
        fallbackAnswer: question.correctAnswer,
      };
    }

    const ai = new GoogleGenAI({ apiKey });

    const options = [
      question.optA,
      question.optB,
      question.optC,
      question.optD,
      question.optE,
    ].filter(Boolean);

    const subjectName = question.chapter?.subject?.name || "General";
    const chapterName = question.chapter?.name || "Topic";

    const prompt = `
You are an expert, highly encouraging tutor for Indian competitive examinations (${subjectName} - ${chapterName}).
A student needs a complete, mathematically rigorous step-by-step solution for this exam question:

Question: ${question.text}
Options: ${options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join(", ") || "Numerical (No options)"}
Official Correct Answer: ${question.correctAnswer || "Not specified"}

CRITICAL FORMATTING & PEDAGOGICAL RULES:
1. Provide a rigorous, step-by-step derivation.
2. Format all mathematical equations in LaTeX wrapped in $...$ (inline) or $$...$$ (block math).
3. Do NOT produce broken LaTeX (no unescaped '&' symbols without an enclosing \\begin{aligned} environment).
4. Return strict JSON with exactly these 4 keys:
{
  "concept": "A 1-2 sentence simple explanation of the core concept or physical law being tested.",
  "formula": "Any governing formula or theorem in LaTeX $...$.",
  "stepByStep": "A beautifully formatted, numbered step-by-step derivation using clear paragraphs and LaTeX equations.",
  "examTrick": "A 1-sentence speed shortcut or elimination tip for exam day."
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const raw = (response.text || "{}").trim();
    const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    let generated: any;
    try {
      generated = JSON.parse(clean);
    } catch {
      const firstBrace = clean.indexOf("{");
      const lastBrace = clean.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        generated = JSON.parse(clean.substring(firstBrace, lastBrace + 1));
      } else {
        throw new Error("Invalid AI JSON format returned by Gemini");
      }
    }

    // 4. Preserve any existing fields (e.g. solutionHtml) and merge with new breakdown
    const existing =
      typeof question.aiExplanation === "object" && question.aiExplanation !== null
        ? question.aiExplanation
        : {};
    const merged = { ...existing, ...generated };

    // 5. Permanently save to PostgreSQL so future students get it with 0 API calls
    await prisma.question.update({
      where: { id: questionId },
      data: {
        aiExplanation: merged,
      },
    });

    console.log(`[AutoExplanation] Successfully generated and permanently cached solution for question ${questionId}.`);

    return {
      success: true,
      explanation: merged,
      source: "generated_and_saved",
    };
  } catch (error: any) {
    console.error("[AutoExplanation Error]:", error);
    return {
      success: false,
      error: error.message || "Failed to generate explanation",
    };
  }
}

/**
 * Autonomous Self-Healing AI Hint Engine
 * 
 * 1. Checks if question.aiExplanation already has a cached hint in PostgreSQL.
 *    If yes -> returns instantly in 0ms ($0.00 cost, 0 API calls).
 * 2. Checks if local algorithmic formula extraction produced a specific formula.
 *    If yes -> caches it and returns in 0ms ($0.00 cost).
 * 3. For conceptual, non-formula questions (Biology, History, Polity, English, Reasoning),
 *    calls Gemini 3.8 Flash with strict Zero-Answer-Leak instructions.
 * 4. Permanently saves the generated hint to PostgreSQL so future students get it
 *    with 0 additional API requests.
 */
export async function getOrGenerateQuestionHint(
  questionId: string
): Promise<HintResponse> {
  try {
    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    // 1. Fetch Question from Database
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        chapter: {
          include: {
            subject: true,
          },
        },
      },
    });

    if (!question) {
      return { success: false, error: "Question not found" };
    }

    // 2. Check if a rich hint is already cached in DB
    const existing =
      typeof question.aiExplanation === "object" && question.aiExplanation !== null
        ? (question.aiExplanation as any)
        : {};

    if (existing?.hint?.content && existing?.hint?.title) {
      return {
        success: true,
        hint: existing.hint,
        source: "database",
      };
    }

    // 3. Check if local hint engine has a specific governing formula
    const localHint = getQuestionHint(question);
    const isGenericFallback =
      !localHint ||
      localHint.title.startsWith("Governing Law for") ||
      localHint.title.startsWith("Approach Guide") ||
      localHint.title === "Biological Key";

    if (localHint && !isGenericFallback) {
      // High-precision local formula/concept match: cache and return with 0 API calls
      const merged = { ...existing, hint: localHint };
      await prisma.question.update({
        where: { id: questionId },
        data: { aiExplanation: merged },
      });
      return {
        success: true,
        hint: localHint,
        source: "database",
      };
    }

    // 4. Non-formula question or complex concept: Call Gemini 3.8 Flash
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        success: true,
        hint: localHint || {
          title: "Guiding Principle",
          content: "Identify the known quantities and apply the fundamental definitions for this topic.",
          icon: "💡",
        },
        source: "database",
      };
    }

    const ai = new GoogleGenAI({ apiKey });

    const options = [
      question.optA,
      question.optB,
      question.optC,
      question.optD,
      question.optE,
    ].filter(Boolean);

    const subjectName = question.chapter?.subject?.name || "General Subject";
    const chapterName = question.chapter?.name || "Topic";

    const prompt = `
You are an expert, pedagogical tutor for Indian competitive exams (NEET, JEE, UPSC, SSC, Banking, Boards).
A student needs a strategic 2-level progressive HINT to solve this question independently without looking at the answer key:

Subject: ${subjectName}
Chapter: ${chapterName}
Question: ${question.text}
Options: ${options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join(", ") || "Numerical (No options)"}
Official Correct Answer: ${question.correctAnswer || "Not specified"}

CRITICAL RULES FOR HINTS:
1. STRICT ZERO-ANSWER-LEAK: NEVER state or reveal which option letter (A, B, C, D) is correct. NEVER state the final numeric or direct answer.
2. Level 1 ("concept"):
   - For Numerical/Math/Physics: State the fundamental physical law, definition, or theorem with governing formula in LaTeX $...$.
   - For Conceptual/Biology/Reasoning/English: Provide the core principle, physiological mechanism, or definition.
3. Level 2 ("strategy"):
   - State the first setup step, algebraic relationship, or elimination hook that shows how to begin solving.
4. Keep each level to 1-2 concise sentences.
5. Select an appropriate emoji icon (e.g. 🧬, ⚡, 💡, 📐, ⚖️, 🧭, 🔬).

Return strict JSON:
{
  "title": "A 2-4 word specific topic title (e.g. 'Meiosis I in Oogenesis' or 'Spring Constant and Length')",
  "icon": "💡",
  "concept": "1-2 sentence core concept or governing formula.",
  "strategy": "1-2 sentence starting step or elimination strategy."
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const raw = (response.text || "{}").trim();
    const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    let hintObj: QuestionHint;
    try {
      const parsedJson = JSON.parse(clean);
      hintObj = {
        title: parsedJson.title || "Guiding Principle",
        content: parsedJson.concept || parsedJson.content || "Apply the fundamental principles of this topic.",
        concept: parsedJson.concept || parsedJson.content,
        strategy: parsedJson.strategy,
        icon: parsedJson.icon || "💡",
      };
    } catch {
      const firstBrace = clean.indexOf("{");
      const lastBrace = clean.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        const parsedJson = JSON.parse(clean.substring(firstBrace, lastBrace + 1));
        hintObj = {
          title: parsedJson.title || "Guiding Principle",
          content: parsedJson.concept || parsedJson.content || "Apply the fundamental principles of this topic.",
          concept: parsedJson.concept || parsedJson.content,
          strategy: parsedJson.strategy,
          icon: parsedJson.icon || "💡",
        };
      } else {
        throw new Error("Invalid AI JSON format returned by Gemini for hint");
      }
    }

    // 5. Permanently save to PostgreSQL so future students get it with 0 API calls
    const merged = { ...existing, hint: hintObj };
    await prisma.question.update({
      where: { id: questionId },
      data: {
        aiExplanation: merged,
      },
    });

    console.log(`[AutoHint] Successfully generated and permanently cached AI hint for question ${questionId}.`);

    return {
      success: true,
      hint: hintObj,
      source: "generated_and_saved",
    };
  } catch (error: any) {
    console.error("[AutoHint Error]:", error);
    const local = getQuestionHint({ id: questionId });
    return {
      success: true,
      hint: local || {
        title: "Guiding Principle",
        content: "Carefully analyze given constraints and review governing definitions.",
        icon: "💡",
      },
      source: "database",
    };
  }
}
