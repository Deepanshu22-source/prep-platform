"use server";

import { prisma } from "@/lib/prisma";
import {
  parseExplanation,
  getQuestionHint,
  QuestionHint,
  isPlaceholderExplanation,
  isPlaceholderHint,
  cleanSectionPrefix,
} from "@/lib/hintEngine";
import { createClient } from "@/utils/supabase/server";
import { recordAiUsage } from "@/lib/ai/usageGuard";
import { callModelJson } from "@/lib/ai/modelGateway";
import { normalizeNakedLatexOutsideMath } from "@/lib/questionSanitizer";
import {
  buildLanguageRule,
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";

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
  source?: "database" | "generated_and_saved" | "vernacular_generated";
  error?: string;
}

function buildLocalizedFallbackHint(lang: TutorLanguage): QuestionHint {
  switch (lang) {
    case "Hindi":
      return {
        title: "मुख्य सूत्र एवं संकेत",
        content:
          "प्रश्न में दिए गए मानों को पहचानें और विकल्पों की इकाई/अनुमान से तुलना करें।",
        clues: [
          "सबसे पहले प्रश्न में दी गई राशियों और पूछी गई राशि के बीच का मुख्य संबंध लिखें।",
          "मान रखने के बाद इकाई अंक (unit digit) या अनुपात से गलत विकल्प हटाएं।",
        ],
        trap: "जल्दबाज़ी में चिह्न या प्रतिशत के आधार मान (Base value) में गलती न करें।",
        spokenSummary:
          "सबसे पहले दिए गए मानों का मुख्य संबंध लिखें और अनुपात से गलत विकल्प हटाएं।",
        language: lang,
        icon: "💡",
      };
    case "Awadhi":
      return {
        title: "सवाल हल करै के इशारा",
        content:
          "सवाल मा जउन मान दीन हवै ओका पहिले लिख लेईं अउर मुख्य नियम लगाईं।",
        clues: [
          "सबसे पहिले देखीं कि सवाल मा का दीन हवै अउर का निकारै का हवै।",
          "अनुपात या इकाई अंक से गलत विकल्प का पहिले ही छाँट देईं।",
        ],
        trap: "हड़बड़ी मा प्रतिशत के आधार मान मा गड़बड़ी जिन करीं।",
        spokenSummary:
          "सबसे पहिले दीन मान लिख लेईं अउर अनुपात से गलत विकल्प छाँट देईं।",
        language: lang,
        icon: "💡",
      };
    case "Bhojpuri":
      return {
        title: "सवाल हल करे के संकेत",
        content:
          "सवाल में दिहल मान के पहिले पहचानीं अउर मुख्य सूत्र लगाईं।",
        clues: [
          "सबसे पहिले देखीं कि सवाल में का दिहल बा अउर का निकाले के बा।",
          "अनुपात भा इकाई अंक से गलत विकल्प के छाँट दीं।",
        ],
        trap: "जल्दबाजी में प्रतिशत के आधार मान में गलती मत करीं।",
        spokenSummary:
          "सबसे पहिले दिहल मान पहचानीं अउर अनुपात से गलत विकल्प छाँट दीं।",
        language: lang,
        icon: "💡",
      };
    case "Hinglish":
      return {
        title: "Solving Clue & Approach",
        content:
          "Given values ko identify karein aur core relation/ratio apply karein.",
        clues: [
          "Sabse pehle question mein di gayi values aur required quantity ka relation likhein.",
          "Unit digit ya ratio approximation se wrong options eliminate karein.",
        ],
        trap: "Jaldbaazi mein base value ya sign (+/-) ki mistake mat karein.",
        spokenSummary:
          "Sabse pehle given values ka relation likhein aur ratio se wrong options eliminate karein.",
        language: lang,
        icon: "💡",
      };
    case "Urdu":
      return {
        title: "حل کرنے کا اہم اشارہ",
        content:
          "سوال میں دی گئی معلومات کو پہچانیں اور بنیادی اصول استعمال کریں۔",
        clues: [
          "سب سے پہلے سوال میں دیے گئے اعداد اور مطلوبہ مقدار کا تعلق لکھیں۔",
          "تناسب یا اکائی ہندسے کی مدد سے غلط آپشنز کو الگ کریں۔",
        ],
        trap: "جلد بازی میں علامت یا فیصد کی بنیادی قدر میں غلطی نہ کریں۔",
        spokenSummary:
          "سب سے پہلے دی گئی معلومات کا تعلق لکھیں اور غلط آپشنز کو الگ کریں۔",
        language: lang,
        icon: "💡",
      };
    default: {
      const cfg = getLanguageConfig(lang);
      return {
        title: lang === "English" ? "Guiding Principle" : `${cfg.nativeName} • Hint`,
        content:
          "Identify the known quantities in the prompt and set up the core relationship before substituting values.",
        clues: [
          "Write down the given values and connect them using the core topic relation.",
          "Use unit analysis or option elimination to rule out extreme distractors quickly.",
        ],
        trap: "Double-check units and base values to avoid negative-marking traps.",
        language: lang,
        icon: "💡",
      };
    }
  }
}

/**
 * Autonomous Explanation & Solution Self-Healing Engine
 * Uses ModelGateway (`gemini-3.8-flash` primary with resilient fallback chain).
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

    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        chapter: {
          include: {
            subject: true,
          },
        },
        examPhase: {
          select: { name: true },
        },
      },
    });

    if (!question) {
      return { success: false, error: "Question not found" };
    }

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

    if (!process.env.GEMINI_API_KEY) {
      return {
        success: false,
        error: "GEMINI_API_KEY is not configured",
        fallbackAnswer: question.correctAnswer,
      };
    }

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

    const modelRes = await callModelJson<any>({
      prompt,
      tier: "standard",
      temperature: 0.1,
      maxOutputTokens: 1600,
    });
    const generated: any = modelRes.data || {};

    const cleanMath = (s: string) => {
      if (!s || typeof s !== "string") return "";
      return normalizeNakedLatexOutsideMath(
        s
          .replace(/(\b[A-Za-z]+)\s*\$([0-9]+)\s*=/g, "$1 $2 = $")
          .replace(
            /(?:^|\n|\s)\$([0-9]+)\s*=\s*(\\frac|\\text|\b[a-zA-Z])/g,
            (_, num, rest) => `\n${num} = $${rest}`
          )
          .replace(
            /\$([0-9]+)\s*:\s*(\\frac|\\text|\b[a-zA-Z])/g,
            (_, num, rest) => `${num}: $${rest}`
          )
      );
    };

    if (generated.examTrick)
      generated.examTrick = cleanMath(
        cleanSectionPrefix(generated.examTrick, "trick")
      );
    if (generated.stepByStep)
      generated.stepByStep = cleanMath(
        cleanSectionPrefix(generated.stepByStep, "step")
      );
    if (generated.concept)
      generated.concept = cleanSectionPrefix(generated.concept, "concept");
    if (generated.formula)
      generated.formula = cleanMath(
        cleanSectionPrefix(generated.formula, "formula")
      );
    if (generated.commonTrap)
      generated.commonTrap = cleanSectionPrefix(generated.commonTrap, "trap");

    const existing =
      typeof question.aiExplanation === "object" &&
      question.aiExplanation !== null
        ? question.aiExplanation
        : {};
    const merged = { ...existing, ...generated };

    await prisma.question.update({
      where: { id: questionId },
      data: {
        aiExplanation: merged,
      },
    });

    if (actorUserId) {
      await recordAiUsage({
        userId: actorUserId,
        endpoint: "EXPLAIN_PYQ",
        model: modelRes.modelUsed,
        inputTokens: modelRes.inputTokens,
        outputTokens: modelRes.outputTokens,
        latencyMs: Date.now() - startedAt,
        status: "SUCCESS",
      });
    }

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
 * Autonomous Self-Healing AI Hint Engine (15-Language Vernacular Capable)
 * - English hints permanently self-heal in PostgreSQL (`aiExplanation.hint`, 0 future API calls).
 * - Non-English hints (all 14 Indian languages & dialects) generate strictly in the student's active language
 *   with zero answer leak, preserving `$...$` KaTeX math and 0 bytes of DB bloat.
 */
export async function getOrGenerateQuestionHint(
  questionId: string,
  forceRegenerate: boolean = false,
  actorUserId?: string,
  language: string = "English",
  quotaVerifiedByRoute: boolean = false
): Promise<HintResponse> {
  const startedAt = Date.now();
  const targetLang = normalizeTutorLanguage(language);
  const isEnglish = targetLang === "English";

  try {
    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    if (forceRegenerate && !quotaVerifiedByRoute) {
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

    const existing =
      typeof question.aiExplanation === "object" &&
      question.aiExplanation !== null
        ? (question.aiExplanation as any)
        : {};

    const hasValidDbHint = Boolean(
      existing?.hint?.content &&
        existing?.hint?.title &&
        !isPlaceholderHint(existing.hint)
    );

    if (isEnglish && !forceRegenerate && hasValidDbHint) {
      return {
        success: true,
        hint: { ...existing.hint, language: "English" },
        source: "database",
      };
    }

    const localHint = getQuestionHint(question);
    const hasValidLocalHint = Boolean(localHint && !isPlaceholderHint(localHint));

    if (isEnglish && !forceRegenerate && hasValidLocalHint && localHint) {
      const merged = { ...existing, hint: localHint };
      await prisma.question.update({
        where: { id: questionId },
        data: { aiExplanation: merged },
      });
      return {
        success: true,
        hint: { ...localHint, language: "English" },
        source: "database",
      };
    }

    if (!process.env.GEMINI_API_KEY) {
      return {
        success: true,
        hint: isEnglish
          ? localHint || buildLocalizedFallbackHint("English")
          : buildLocalizedFallbackHint(targetLang),
        source: "database",
      };
    }

    const options = [
      question.optA,
      question.optB,
      question.optC,
      question.optD,
      question.optE,
    ].filter(Boolean);

    const subjectName = question.chapter?.subject?.name || "General Subject";
    const chapterName = question.chapter?.name || "Topic";
    const langCfg = getLanguageConfig(targetLang);
    const langRule = buildLanguageRule(targetLang);

    const referenceEnglishHint = hasValidDbHint
      ? existing.hint
      : hasValidLocalHint
      ? localHint
      : null;

    const prompt = `${langRule}
CRITICAL LANGUAGE LOCK: Every text field in your JSON ("title", every item in "clues", "trap", and "spokenSummary") MUST be written strictly in ${targetLang} (${langCfg.nativeName}). Do NOT leave clues, title, or trap in English when ${targetLang} is not English. Keep mathematical variables/equations inside $...$ or $$...$$ LaTeX notation intact.

You are an expert pedagogical tutor for Indian competitive exams (SSC CGL, RRB NTPC, Banking, UP Exams, NEET, JEE, CBSE).
A student is practicing in ${targetLang} and asked for a STRATEGIC HINT on this question.

Subject: ${subjectName}
Chapter: ${chapterName}
Question: ${question.text}
Options: ${options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join(", ") || "Numerical (No options)"}
Official Correct Answer (FOR YOUR INTERNAL CALIBRATION ONLY — NEVER REVEAL): ${question.correctAnswer || "Not specified"}
${
  referenceEnglishHint
    ? `Reference Governing Hint (adapt/refine naturally into ${targetLang} without leaking the answer): ${JSON.stringify(
        {
          title: referenceEnglishHint.title,
          formula: referenceEnglishHint.formula,
          clues: referenceEnglishHint.clues || referenceEnglishHint.content,
          trap: referenceEnglishHint.trap,
        }
      )}`
    : ""
}

CRITICAL RULES FOR HINTS (TESTBOOK / MARKS APP PEDAGOGICAL STANDARD):
1. STRICT ZERO-ANSWER-LEAK: NEVER state or reveal which option letter (A, B, C, D) is correct. NEVER state the final numerical or direct answer.
2. NO WALLS OF TEXT: Break guidance into 2 to 3 sharp, bite-sized solving clues in ${targetLang}.
3. "formula":
   - For Math/Quant/Physics/Chemistry: State the governing formula or equation in clean KaTeX ($$...$$ or $...$). Any words inside \\text{...} or prose should remain clean KaTeX; return null if no mathematical formula applies (e.g. GK, History, Polity, English, Reasoning, Biology).
4. "clues":
   - Array of 2 to 3 concise, actionable setup nudges written strictly in ${targetLang}:
     - Clue 1: What to identify first or initial setup step.
     - Clue 2: Key relation, rule, or elimination logic to apply next (stopping before the final answer).
5. "trap":
   - 1-sentence warning in ${targetLang} about the most common negative-mark mistake on this question.
6. "spokenSummary":
   - Warm, clear 1-to-2 sentence plain spoken audio hint in ${targetLang} (no raw LaTeX backslashes so TTS reads it smoothly).
7. "title": A specific 2-5 word topic title written in ${targetLang}.
8. "icon": An appropriate emoji icon (💡, 📐, ⚡, 🧬, ⚖️).

Return strict JSON:
{
  "title": "2-5 word topic title in ${targetLang}",
  "icon": "📐",
  "formula": "$$\\text{Formula}$$ or null",
  "clues": [
    "Clue 1 in ${targetLang}",
    "Clue 2 in ${targetLang}"
  ],
  "trap": "1-sentence pitfall warning in ${targetLang}",
  "spokenSummary": "1-2 sentence plain spoken hint in ${targetLang}"
}`;

    const modelRes = await callModelJson<any>({
      prompt,
      tier: isEnglish ? "standard" : "fast",
      temperature: 0.15,
      maxOutputTokens: 1100,
    });

    const parsedJson = modelRes.data || {};
    const rawClues = Array.isArray(parsedJson.clues)
      ? parsedJson.clues
          .map((c: any) => normalizeNakedLatexOutsideMath(String(c || "").trim()))
          .filter(Boolean)
      : [];
    const cleanedFormula =
      parsedJson.formula &&
      String(parsedJson.formula).trim().toLowerCase() !== "null"
        ? normalizeNakedLatexOutsideMath(String(parsedJson.formula).trim())
        : undefined;
    const cleanedTrap =
      parsedJson.trap && String(parsedJson.trap).trim().toLowerCase() !== "null"
        ? normalizeNakedLatexOutsideMath(String(parsedJson.trap).trim())
        : undefined;

    const fallbackLocalized = buildLocalizedFallbackHint(targetLang);
    const finalClues =
      rawClues.length > 0 ? rawClues : fallbackLocalized.clues || [];

    const hintObj: QuestionHint = {
      title: String(parsedJson.title || fallbackLocalized.title).trim(),
      content:
        finalClues.join("\n") ||
        String(
          parsedJson.concept ||
            parsedJson.content ||
            fallbackLocalized.content
        ),
      concept: cleanedFormula || finalClues[0] || parsedJson.concept,
      strategy:
        finalClues.length > 1
          ? finalClues.slice(1).join("\n")
          : parsedJson.strategy,
      formula: cleanedFormula,
      clues: finalClues,
      trap: cleanedTrap,
      spokenSummary: parsedJson.spokenSummary
        ? String(parsedJson.spokenSummary).trim()
        : undefined,
      language: targetLang,
      icon: parsedJson.icon || "💡",
    };

    // Only persist canonical English hints in PostgreSQL (`0` bytes DB bloat for 14 vernacular adaptations!)
    if (isEnglish) {
      const merged = { ...existing, hint: hintObj };
      await prisma.question.update({
        where: { id: questionId },
        data: {
          aiExplanation: merged,
        },
      });
    }

    if (actorUserId) {
      await recordAiUsage({
        userId: actorUserId,
        endpoint: isEnglish ? "EXPLAIN_PYQ" : "PYQ_TRANSLATE",
        model: modelRes.modelUsed,
        inputTokens: modelRes.inputTokens,
        outputTokens: modelRes.outputTokens,
        latencyMs: Date.now() - startedAt,
        status: "SUCCESS",
      });
    }

    return {
      success: true,
      hint: hintObj,
      source: isEnglish ? "generated_and_saved" : "vernacular_generated",
    };
  } catch (error: any) {
    console.error("[AutoHint Error]:", error);
    if (isEnglish) {
      const local = getQuestionHint({ id: questionId });
      if (local && !isPlaceholderHint(local)) {
        return {
          success: true,
          hint: { ...local, language: "English" },
          source: "database",
        };
      }
    }
    return {
      success: true,
      hint: buildLocalizedFallbackHint(targetLang),
      source: "database",
    };
  }
}
