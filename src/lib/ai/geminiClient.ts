import { GoogleGenAI } from "@google/genai";

export type GeminiModelTier = "fast" | "standard";

const MODEL_CHAINS: Record<GeminiModelTier, string[]> = {
  fast: [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
  ],
  standard: [
    "gemini-3.8-flash",
    "gemini-flash-latest",
    "gemini-3.5-flash-lite",
  ],
};

export interface GeminiTurnMessage {
  role: "user" | "model";
  text: string;
}

export interface GeminiCallOptions {
  prompt: string;
  systemInstruction?: string;
  history?: GeminiTurnMessage[];
  tier?: GeminiModelTier;
  temperature?: number;
  maxOutputTokens?: number;
  enableThinking?: boolean;
}

export interface GeminiTextResult {
  text: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface GeminiJsonResult<T> {
  data: T;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Prevents broken inline LaTeX variable boundaries (e.g., "Speed $1 = 40$" -> "Speed 1: $40$")
 */
export function sanitizeGeminiMathMarkdown(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/(\b[A-Za-z]+)\s*\$([0-9]+)\s*=/g, "$1 $2 = $")
    .replace(
      /(?:^|\n|\s)\$([0-9]+)\s*=\s*(\\frac|\\text|\b[a-zA-Z])/g,
      (_, num, rest) => `\n${num} = $${rest}`
    )
    .replace(
      /\$([0-9]+)\s*:\s*(\\frac|\\text|\b[a-zA-Z])/g,
      (_, num, rest) => `${num}: $${rest}`
    )
    .trim();
}

export async function callGeminiText(
  opts: GeminiCallOptions
): Promise<GeminiTextResult> {
  const ai = getGenAIClient();
  const chain = MODEL_CHAINS[opts.tier || "standard"];
  const startedAt = Date.now();

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (opts.history && opts.history.length > 0) {
    for (const turn of opts.history.slice(-8)) {
      if (!turn.text?.trim()) continue;
      contents.push({
        role: turn.role,
        parts: [{ text: turn.text }],
      });
    }
  }
  contents.push({
    role: "user",
    parts: [{ text: opts.prompt }],
  });

  let lastError: unknown = null;

  for (const modelName of chain) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction: opts.systemInstruction || undefined,
          temperature: opts.temperature ?? 0.25,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          ...(opts.enableThinking && !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 128 } }
            : !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 0 } }
            : {}),
        },
      });

      const rawText = (response.text || "").trim();
      if (!rawText) {
        throw new Error(`Empty response returned by ${modelName}`);
      }

      const usage = (response as any).usageMetadata || {};
      return {
        text: sanitizeGeminiMathMarkdown(rawText),
        modelUsed: modelName,
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[GeminiClient] Model ${modelName} failed:`, err?.message || err);
    }
  }

  throw lastError || new Error("All Gemini models in fallback chain failed.");
}

export async function callGeminiJson<T = any>(
  opts: GeminiCallOptions
): Promise<GeminiJsonResult<T>> {
  const ai = getGenAIClient();
  const chain = MODEL_CHAINS[opts.tier || "fast"];
  const startedAt = Date.now();

  let lastError: unknown = null;

  for (const modelName of chain) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
        config: {
          systemInstruction: opts.systemInstruction || undefined,
          responseMimeType: "application/json",
          temperature: opts.temperature ?? 0.15,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          ...(!modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 128 } }
            : {}),
        },
      });

      const raw = (response.text || "{}").trim();
      const clean = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      let parsed: T;
      try {
        parsed = JSON.parse(clean) as T;
      } catch {
        const firstBrace = clean.indexOf("{");
        const lastBrace = clean.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          parsed = JSON.parse(clean.substring(firstBrace, lastBrace + 1)) as T;
        } else {
          throw new Error(`Malformed JSON returned by ${modelName}`);
        }
      }

      const usage = (response as any).usageMetadata || {};
      return {
        data: parsed,
        modelUsed: modelName,
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[GeminiClient JSON] Model ${modelName} failed:`, err?.message || err);
    }
  }

  throw lastError || new Error("All Gemini JSON models in fallback chain failed.");
}
