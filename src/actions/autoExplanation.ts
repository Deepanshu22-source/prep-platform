"use server";

import { prisma } from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";
import { parseExplanation, getQuestionHint, QuestionHint, isPlaceholderExplanation, isPlaceholderHint, cleanSectionPrefix } from "@/lib/hintEngine";
import { createClient } from "@/utils/supabase/server";
import { recordAiUsage } from "@/lib/ai/usageGuard";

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
 *    If valid & non-placeholder -> returns it immediately (0 API calls, $0.00 cost).
 * 2. If absent or a generic answer-key placeholder -> calls Gemini 3.8 Flash to generate
 *    a high-speed Topper breakdown (30-Sec Exam Shortcut, Step-by-Step, Formula, Concept, Trap).
 * 3. Permanently saves the generated solution to PostgreSQL.
 * 4. Any future student practicing or viewing this question receives the solution
 *    directly from the database with 0 additional API requests.
 */
export async function getOrGenerateQuestionExplanation(
  questionId: string,
  forceRegenerate: boolean = false,
  actorUserId?: string,
  quotaVerifiedByRoute: boolean = false
): Promise<ExplanationResponse> {
  const startedAt = Date.now();
  try {
    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    // Protect direct Server Action invocations from unauthenticated forceRegenerate spam
    if (forceRegenerate && !quotaVerifiedByRoute) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return {
          success: false,
          error: "Authentication required to force-regenerate explanations.",
        };
      }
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
        examPhase: {
          select: { name: true }
        }
      },
    });

    if (!question) {
      return { success: false, error: "Question not found" };
    }

    // 2. Check if a high-quality explanation is already present in DB
    const parsed = parseExplanation(question.aiExplanation);
    if (!forceRegenerate && !isPlaceholderExplanation(parsed)) {
      if (
        parsed &&
        (parsed.solutionHtml ||
          (parsed.stepByStep && parsed.stepByStep.length > 30) ||
          (parsed.concept && (parsed.formula || parsed.examTrick)))
      ) {
        return {
          success: true,
          explanation: parsed,
          source: "database",
        };
      }
    }

    // 3. No high-quality explanation in DB -> Generate on-the-fly with Gemini 3.8 Flash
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

    const examName = (question as any).examPhase?.name || "Competitive Exam";
    const subjectName = question.chapter?.subject?.name || "General";
    const chapterName = question.chapter?.name || "Topic";

    const prompt = `
You are the #1 Topper and Master Faculty for Indian Government & Competitive Exams (${examName} - ${subjectName} - ${chapterName}).
Government exam candidates have less than 45 seconds per question, so they urgently need two things:
1. An aggressive, 30-Second Topper Speed Hack (Unit digits, digital sum, ratio shortcut, smart option elimination, or Vedic math).
2. A crystal-clear, mathematically rigorous step-by-step derivation.

Question: ${question.text}
Options: ${options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join(", ") || "Numerical (No options)"}
Official Correct Answer: ${question.correctAnswer || "Not specified"}

CRITICAL FORMATTING & PEDAGOGICAL RULES (Testbook / MARKS App Standard):
1. All mathematical equations MUST use standard LaTeX properly wrapped in $...$ (inline) or $$...$$ (block math).
   - NEVER place a dollar sign in the middle of a variable name (e.g., do NOT write "Speed $1 = ...", write "Speed 1: $S_1 = ...$" or "$\\text{Speed}_1 = ...$").
   - Every formula, fraction, unit, and subscript must be fully enclosed inside the matching $ signs.
2. DO NOT write dense walls of text or giant unbroken paragraphs!
3. DO NOT prefix strings with emojis or section names (e.g. do NOT start "examTrick" with "⚡ 30-Second Topper Speed Hack:"). Start directly with the actual solution.
4. "examTrick": Structure as 2-4 clean, bite-sized mental steps (1., 2., 3. or bullet points) that a topper computes mentally without scratch paper. Highlight the core shortcut (e.g. Deviation Method, Digital Root, Ratio Balance) and state the final result.
5. "stepByStep": Structure as cleanly numbered steps:
   1. **[Step 1 Action]**: Clear calculation with clean LaTeX.
   2. **[Step 2 Action]**: Next calculation step.
   ...
   Final Step: State the final calculated answer matching the official key.
6. "formula": State the governing formula cleanly wrapped in $$...$$ (e.g. "$$\\text{Average Speed} = \\frac{\\text{Total Distance}}{\\text{Total Time}}$$").
7. Return strict JSON with exactly these 5 keys:
{
  "examTrick": "2-4 bite-sized mental steps in LaTeX explaining the fastest mental shortcut without long algebra.",
  "stepByStep": "A clearly numbered (1., 2., 3.) step-by-step mathematical derivation with clean LaTeX equations.",
  "concept": "1-2 concise sentences explaining the underlying theory, law, or rule being tested.",
  "formula": "Key governing formula or identity written in LaTeX $...$.",
  "commonTrap": "The silly pitfall or misconception where 80% of students lose negative marks."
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

    // 4. Sanitize section prefixes and math syntax so stored data remains pristine
    const cleanMath = (s: string) => {
      if (!s || typeof s !== "string") return "";
      return s
        .replace(/(\b[A-Za-z]+)\s*\$([0-9]+)\s*=/g, "$1 $2 = $")
        .replace(/(?:^|\n|\s)\$([0-9]+)\s*=\s*(\\frac|\\text|\b[a-zA-Z])/g, (_, num, rest) => `\n${num} = $${rest}`)
        .replace(/\$([0-9]+)\s*:\s*(\\frac|\\text|\b[a-zA-Z])/g, (_, num, rest) => `${num}: $${rest}`);
    };

    if (generated.examTrick) generated.examTrick = cleanMath(cleanSectionPrefix(generated.examTrick, "trick"));
    if (generated.stepByStep) generated.stepByStep = cleanMath(cleanSectionPrefix(generated.stepByStep, "step"));
    if (generated.concept) generated.concept = cleanSectionPrefix(generated.concept, "concept");
    if (generated.formula) generated.formula = cleanMath(cleanSectionPrefix(generated.formula, "formula"));
    if (generated.commonTrap) generated.commonTrap = cleanSectionPrefix(generated.commonTrap, "trap");

    // 5. Preserve existing fields (e.g. solutionHtml) and merge with new breakdown
    const existing =
      typeof question.aiExplanation === "object" && question.aiExplanation !== null
        ? question.aiExplanation
        : {};
    const merged = { ...existing, ...generated };

    // 6. Permanently save to PostgreSQL so future students get it with 0 API calls
    await prisma.question.update({
      where: { id: questionId },
      data: {
        aiExplanation: merged,
      },
    });

    if (actorUserId) {
      const usage = (response as any).usageMetadata || {};
      await recordAiUsage({
        userId: actorUserId,
        endpoint: "EXPLAIN_PYQ",
        model: "gemini-3.8-flash",
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
        status: "SUCCESS",
      });
    }

    console.log(`[AutoExplanation] Successfully generated and permanently cached speed solution for question ${questionId}.`);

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
  questionId: string,
  forceRegenerate: boolean = false,
  actorUserId?: string
): Promise<HintResponse> {
  const startedAt = Date.now();
  try {
    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    if (forceRegenerate) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return {
          success: false,
          error: "Authentication required to force-regenerate hints.",
        };
      }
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

    // 2. Check if a rich hint is already cached in DB (must not be a placeholder)
    const existing =
      typeof question.aiExplanation === "object" && question.aiExplanation !== null
        ? (question.aiExplanation as any)
        : {};

    if (!forceRegenerate && existing?.hint?.content && existing?.hint?.title && !isPlaceholderHint(existing.hint)) {
      return {
        success: true,
        hint: existing.hint,
        source: "database",
      };
    }

    // 3. Check if local hint engine has a specific governing formula (must not be a placeholder)
    const localHint = getQuestionHint(question);
    if (!forceRegenerate && localHint && !isPlaceholderHint(localHint)) {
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
You are an expert, pedagogical tutor for Indian competitive exams (SSC CGL, RRB NTPC, Banking, CDS, NEET, JEE).
A student is practicing and asked for a HINT on this question. They are stuck and need real guidance, NOT generic textbook titles or placeholders like "Standard governing principles of...".

Subject: ${subjectName}
Chapter: ${chapterName}
Question: ${question.text}
Options: ${options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join(", ") || "Numerical (No options)"}
Official Correct Answer: ${question.correctAnswer || "Not specified"}

CRITICAL RULES FOR HINTS (TESTBOOK / MARKS APP PEDAGOGICAL STANDARD):
1. STRICT ZERO-ANSWER-LEAK: NEVER state or reveal which option letter (A, B, C, D) is correct. NEVER state the final numerical or direct answer.
2. NO WALLS OF TEXT OR DENSE PROSE: Never write unbroken paragraphs. Break guidance down into bite-sized units so students can scan and grasp immediately.
3. "formula":
   - For Math/Quantitative/Physics/Chemistry: State the governing formula, relation, or equation in clean KaTeX ($$...$$ or $...$). Return null if no formula applies (e.g. for pure verbal/reasoning questions).
4. "clues":
   - Provide an array of 2 to 3 concise, bite-sized bullet points (each 1 sharp sentence):
     - Clue 1: What to identify or first substitution step (e.g., "Let Selling Price be $6$ units; then Gain is $1$ unit.").
     - Clue 2: The key relation or next move (e.g., "Find Cost Price: $\\text{CP} = \\text{SP} - \\text{Gain} = 5$ units.").
     - Clue 3: Next setup hook without calculating the final answer.
5. "trap":
   - A 1-sentence warning about the most common negative mark mistake students make on this question (e.g., "Gain percentage is always calculated on Cost Price, never on Selling Price.").
6. "title": A 2-4 word specific topic title (e.g., "Successive Discounts" or "Profit & Loss Units").
7. "icon": An appropriate emoji icon (💡, 📐, ⚡, 🧬, ⚖️).

Return strict JSON:
{
  "title": "A 2-4 word specific topic title",
  "icon": "📐",
  "formula": "$$\\text{Governing KaTeX formula or equation (or null)}$$",
  "clues": [
    "Clue 1: Actionable starting move with LaTeX math",
    "Clue 2: Key relation setup with LaTeX math"
  ],
  "trap": "1-sentence pitfall to avoid (or null)"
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
        content: Array.isArray(parsedJson.clues) ? parsedJson.clues.join("\n") : (parsedJson.concept || parsedJson.content || "Apply the fundamental principles of this topic."),
        concept: parsedJson.formula || (Array.isArray(parsedJson.clues) ? parsedJson.clues[0] : parsedJson.concept),
        strategy: Array.isArray(parsedJson.clues) ? parsedJson.clues.slice(1).join("\n") : parsedJson.strategy,
        formula: parsedJson.formula || undefined,
        clues: Array.isArray(parsedJson.clues) ? parsedJson.clues : undefined,
        trap: parsedJson.trap || undefined,
        icon: parsedJson.icon || "💡",
      };
    } catch {
      const firstBrace = clean.indexOf("{");
      const lastBrace = clean.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        const parsedJson = JSON.parse(clean.substring(firstBrace, lastBrace + 1));
        hintObj = {
          title: parsedJson.title || "Guiding Principle",
          content: Array.isArray(parsedJson.clues) ? parsedJson.clues.join("\n") : (parsedJson.concept || parsedJson.content || "Apply the fundamental principles of this topic."),
          concept: parsedJson.formula || (Array.isArray(parsedJson.clues) ? parsedJson.clues[0] : parsedJson.concept),
          strategy: Array.isArray(parsedJson.clues) ? parsedJson.clues.slice(1).join("\n") : parsedJson.strategy,
          formula: parsedJson.formula || undefined,
          clues: Array.isArray(parsedJson.clues) ? parsedJson.clues : undefined,
          trap: parsedJson.trap || undefined,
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

    if (actorUserId) {
      const usage = (response as any).usageMetadata || {};
      await recordAiUsage({
        userId: actorUserId,
        endpoint: "EXPLAIN_PYQ",
        model: "gemini-3.8-flash",
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
        status: "SUCCESS",
      });
    }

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
