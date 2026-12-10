import { GoogleGenAI } from "@google/genai";

export type ModelTier = "fast" | "standard";

const MODEL_CHAINS: Record<ModelTier, string[]> = {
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

export interface ModelTurnMessage {
  role: "user" | "model";
  text: string;
}

export interface ModelCallOptions {
  prompt: string;
  systemInstruction?: string;
  history?: ModelTurnMessage[];
  tier?: ModelTier;
  temperature?: number;
  maxOutputTokens?: number;
  enableThinking?: boolean;
}

export interface ModelTextResult {
  text: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface ModelJsonResult<T> {
  data: T;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey: string | null = null;

function getProviderClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("AI model API key is not configured on the server.");
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({ apiKey });
    cachedAiKey = apiKey;
  }
  return cachedAiClient;
}

/**
 * Prevents broken inline LaTeX variable boundaries (e.g., "Speed $1 = 40$" -> "Speed 1 = $40$")
 */
export function sanitizeMathMarkdown(text: string): string {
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

export async function callModelText(
  opts: ModelCallOptions
): Promise<ModelTextResult> {
  const ai = getProviderClient();
  const chain = MODEL_CHAINS[opts.tier || "standard"];
  const startedAt = Date.now();

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (opts.history && opts.history.length > 0) {
    for (const turn of opts.history.slice(-10)) {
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
        text: sanitizeMathMarkdown(rawText),
        modelUsed: modelName,
        inputTokens: Number(usage.promptTokenCount || 0),
        outputTokens: Number(usage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[ModelGateway] Model ${modelName} failed:`, err?.message || err);
    }
  }

  throw lastError || new Error("All models in fallback chain failed.");
}

export async function callModelTextStream(
  opts: ModelCallOptions,
  onDelta: (chunkText: string) => void
): Promise<ModelTextResult> {
  const ai = getProviderClient();
  const chain = MODEL_CHAINS[opts.tier || "standard"];
  const startedAt = Date.now();

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (opts.history && opts.history.length > 0) {
    for (const turn of opts.history.slice(-10)) {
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
    let accumulated = "";
    try {
      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction: opts.systemInstruction || undefined,
          temperature: opts.temperature ?? 0.2,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          ...(opts.enableThinking && !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 128 } }
            : !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 0 } }
            : {}),
        },
      });

      let lastUsage: any = {};
      for await (const chunk of stream) {
        const piece = chunk.text || "";
        if (piece) {
          accumulated += piece;
          onDelta(piece);
        }
        if ((chunk as any).usageMetadata) {
          lastUsage = (chunk as any).usageMetadata;
        }
      }

      const rawText = accumulated.trim();
      if (!rawText) {
        throw new Error(`Empty stream returned by ${modelName}`);
      }

      return {
        text: sanitizeMathMarkdown(rawText),
        modelUsed: modelName,
        inputTokens: Number(lastUsage.promptTokenCount || 0),
        outputTokens: Number(lastUsage.candidatesTokenCount || 0),
        latencyMs: Date.now() - startedAt,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(
        `[ModelGateway Stream] Model ${modelName} failed:`,
        err?.message || err
      );
      if (accumulated.trim().length > 40) {
        return {
          text: sanitizeMathMarkdown(accumulated.trim()),
          modelUsed: modelName,
          inputTokens: 0,
          outputTokens: 0,
          latencyMs: Date.now() - startedAt,
        };
      }
    }
  }

  throw lastError || new Error("All streaming models in fallback chain failed.");
}

/**
 * Repairs unescaped LaTeX backslashes (`\%`, `\frac`, `\text`, `\mathrm`, `\sqrt`, `\times`, `\neq`, etc.)
 * and raw control characters inside LLM JSON string literals before calling `JSON.parse`.
 */
export function parseLatexSafeJson<T = any>(rawInput: string): T {
  const clean = (rawInput || "{}")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const extractJsonEnvelope = (src: string): string => {
    const firstObj = src.indexOf("{");
    const lastObj = src.lastIndexOf("}");
    if (firstObj !== -1 && lastObj !== -1 && lastObj > firstObj) {
      return src.substring(firstObj, lastObj + 1);
    }
    return src;
  };

  const repairJsonStrings = (src: string): string => {
    let out = "";
    let inString = false;
    let i = 0;

    while (i < src.length) {
      const ch = src[i];

      if (!inString) {
        if (ch === '"') inString = true;
        out += ch;
        i++;
        continue;
      }

      // Inside a JSON string literal
      if (ch === '"') {
        inString = false;
        out += ch;
        i++;
        continue;
      }

      if (ch === "\n") {
        out += "\\n";
        i++;
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        i++;
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        i++;
        continue;
      }

      if (ch === "\\") {
        const next = src[i + 1];
        if (next === undefined) {
          out += "\\\\";
          i++;
          continue;
        }
        // Valid structural escapes: \\, \", \/
        if (next === "\\" || next === '"' || next === "/") {
          out += ch + next;
          i += 2;
          continue;
        }
        // Valid \uXXXX unicode escape
        if (next === "u" && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
          out += src.slice(i, i + 6);
          i += 6;
          continue;
        }
        // \f and \b are never real formatting in exam JSON — always LaTeX (\frac, \beta, \binom, \bar, \boxed)
        if (next === "f" || next === "b") {
          out += "\\\\" + next;
          i += 2;
          continue;
        }
        // \t or \r followed by letters = LaTeX (\text, \times, \theta, \tan, \triangle, \to, \right, \rho, \Rightarrow)
        if ((next === "t" || next === "r") && /[a-zA-Z]/.test(src[i + 2] || "")) {
          out += "\\\\" + next;
          i += 2;
          continue;
        }
        if (next === "t" || next === "r") {
          out += ch + next;
          i += 2;
          continue;
        }
        // \n: preserve real JSON newlines UNLESS it matches a LaTeX macro (\neq, \ne, \not, \nu, \nabla, \natural)
        if (next === "n") {
          const rest = src.slice(i + 1, i + 12);
          if (
            /^(?:neq|ne(?![a-zA-Z])|not(?![a-zA-Z])|nu(?![a-zA-Z])|nabla|natural|nmid|nparallel|nsubseteq)/.test(
              rest
            )
          ) {
            out += "\\\\n";
          } else {
            out += "\\n";
          }
          i += 2;
          continue;
        }

        // Any other \X (\%, \mathrm, \sqrt, \cm, \alpha, \div, \pm, \le, \ge, \{, \}, etc.) -> escape backslash!
        out += "\\\\" + next;
        i += 2;
        continue;
      }

      out += ch;
      i++;
    }

    return out;
  };

  const candidate = extractJsonEnvelope(clean);
  const repaired = repairJsonStrings(candidate);
  try {
    return JSON.parse(repaired) as T;
  } catch {
    return JSON.parse(candidate) as T;
  }
}

export async function callModelJson<T = any>(
  opts: ModelCallOptions
): Promise<ModelJsonResult<T>> {
  const ai = getProviderClient();
  const chain = MODEL_CHAINS[opts.tier || "fast"];
  const startedAt = Date.now();

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (opts.history && opts.history.length > 0) {
    for (const turn of opts.history.slice(-10)) {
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
          responseMimeType: "application/json",
          temperature: opts.temperature ?? 0.15,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          ...(opts.enableThinking && !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 128 } }
            : !modelName.includes("lite")
            ? { thinkingConfig: { thinkingBudget: 0 } }
            : {}),
        },
      });

      const raw = (response.text || "{}").trim();
      const parsed = parseLatexSafeJson<T>(raw);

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
      console.warn(`[ModelGateway JSON] Model ${modelName} failed:`, err?.message || err);
    }
  }

  throw lastError || new Error("All JSON models in fallback chain failed.");
}
