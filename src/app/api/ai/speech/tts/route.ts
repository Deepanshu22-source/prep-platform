import crypto from "crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  getLanguageConfig,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import { mathToSpeech } from "@/lib/ai/mathToSpeech";
import {
  checkSpeechQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 25;

interface CachedAudioEntry {
  provider: "sarvam" | "gemini_neural";
  audioBase64: string;
  mimeType: string;
  spokenText: string;
  langCode: string;
  createdAt: number;
}

const MAX_CACHE_ITEMS = 60;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ttsLruCache = new Map<string, CachedAudioEntry>();

function getCachedAudio(key: string): CachedAudioEntry | null {
  const entry = ttsLruCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > CACHE_TTL_MS) {
    ttsLruCache.delete(key);
    return null;
  }
  ttsLruCache.delete(key);
  ttsLruCache.set(key, entry);
  return entry;
}

function setCachedAudio(key: string, entry: CachedAudioEntry): void {
  if (ttsLruCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = ttsLruCache.keys().next().value;
    if (oldestKey) ttsLruCache.delete(oldestKey);
  }
  ttsLruCache.set(key, entry);
}

/**
 * Wraps raw 16-bit mono PCM bytes returned by Gemini Native Audio TTS into a standard
 * 44-byte RIFF/WAVE container so HTML5 <audio> plays natively across Chrome, Safari, iOS & Android.
 */
function wrapRawPcm16MonoToWavBase64(pcmBase64: string, mimeType?: string): string {
  const raw = Buffer.from(pcmBase64, "base64");
  if (raw.length >= 12 && raw.subarray(0, 4).toString("ascii") === "RIFF") {
    return pcmBase64;
  }

  const rateMatch = (mimeType || "").match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + raw.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (Linear PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(raw.length, 40);

  return Buffer.concat([header, raw]).toString("base64");
}

async function synthesizeWithSarvam(params: {
  spokenText: string;
  sarvamCode: string;
  pace: number;
  apiKey: string;
}): Promise<{ audioBase64: string; mimeType: string; modelUsed: string }> {
  const preferredModel = process.env.SARVAM_TTS_MODEL || "bulbul:v3";
  const explicitSpeaker = process.env.SARVAM_TTS_SPEAKER?.trim();

  const payloadPrimary: Record<string, unknown> = {
    text: params.spokenText,
    target_language_code: params.sarvamCode,
    model: preferredModel,
    pace: params.pace,
    speech_sample_rate: 22050,
  };
  if (explicitSpeaker) {
    payloadPrimary.speaker = explicitSpeaker;
  } else if (preferredModel === "bulbul:v3") {
    payloadPrimary.speaker = "shubh";
  }

  let res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": params.apiKey,
    },
    body: JSON.stringify(payloadPrimary),
  });

  if (!res.ok && (res.status === 400 || res.status === 422)) {
    res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": params.apiKey,
      },
      body: JSON.stringify({
        inputs: [params.spokenText],
        target_language_code: params.sarvamCode,
        pace: params.pace,
      }),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Sarvam TTS HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    audios?: string[];
    audio?: string;
  };
  const audioBase64 = (data.audios?.[0] || data.audio || "").trim();
  if (!audioBase64) {
    throw new Error("Sarvam TTS returned empty audio payload");
  }

  return {
    audioBase64,
    mimeType: "audio/wav",
    modelUsed: `sarvam:${preferredModel}`,
  };
}

/**
 * Tier-2 Neural Indic TTS via Gemini 2.5 Flash Native Audio TTS (uses existing GEMINI_API_KEY
 * when SARVAM_API_KEY is not yet configured, delivering warm neural voice across all 13 Bharat
 * languages & Bhojpuri instead of robotic/silent browser speechSynthesis).
 */
async function synthesizeWithGeminiNeuralTts(params: {
  spokenText: string;
  language: TutorLanguage;
  apiKey: string;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const ttsModels = [
    process.env.GEMINI_TTS_MODEL?.trim() || "gemini-2.5-flash-preview-tts",
  ];
  const voiceName = process.env.GEMINI_TTS_VOICE?.trim() || "Kore";

  let lastErr: unknown = null;
  for (const modelName of ttsModels) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: "user",
            parts: [{ text: params.spokenText }],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        } as any,
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p: any) => Boolean(p?.inlineData?.data));
      const rawData = audioPart?.inlineData?.data;
      const rawMime = audioPart?.inlineData?.mimeType || "audio/L16;rate=24000";

      if (!rawData) {
        throw new Error(`No inline audio data from ${modelName}`);
      }

      const wavBase64 =
        rawMime.includes("wav") || rawMime.includes("mp3") || rawMime.includes("mpeg")
          ? rawData
          : wrapRawPcm16MonoToWavBase64(rawData, rawMime);
      const finalMime =
        rawMime.includes("mp3") || rawMime.includes("mpeg")
          ? "audio/mpeg"
          : "audio/wav";

      const usage = (response as any).usageMetadata || {};
      return {
        audioBase64: wavBase64,
        mimeType: finalMime,
        modelUsed: `gemini-tts:${modelName}`,
        inputTokens: Number(usage.promptTokenCount || params.spokenText.length),
        outputTokens: Number(usage.candidatesTokenCount || 0),
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Gemini Neural TTS unavailable");
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  try {
    const body = await req.json().catch(() => ({}));
    const rawText = typeof body.text === "string" ? body.text.trim() : "";
    const language = normalizeTutorLanguage(body.language);
    const forceLocal = Boolean(body.forceLocal);
    const rawPace = Number(body.pace);
    const pace = Number.isFinite(rawPace)
      ? Math.min(Math.max(rawPace, 0.75), 1.5)
      : 1.05;

    if (!rawText) {
      return NextResponse.json(
        { success: false, error: "Text is required for speech synthesis." },
        { status: 400 }
      );
    }

    const langConfig = getLanguageConfig(language);
    const spokenText = mathToSpeech(rawText, language, { maxChars: 460 });

    if (!spokenText) {
      return NextResponse.json(
        { success: false, error: "Nothing speakable after math normalization." },
        { status: 400 }
      );
    }

    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    // Explicit ₹0 Data-Saver Mode or zero server keys -> Browser Speech Fallback
    if (forceLocal || (!sarvamKey && !geminiKey)) {
      return NextResponse.json({
        success: true,
        provider: "browser_fallback",
        spokenText,
        langCode: langConfig.webSpeechLang,
        cached: false,
      });
    }

    // Check 60-item In-Memory RAM LRU Cache first (0ms, ₹0 cost on replay!)
    const cacheKey = crypto
      .createHash("sha256")
      .update(
        `${sarvamKey ? "s" : "g"}:${language}:${langConfig.sarvamCode}:${pace.toFixed(2)}:${spokenText}`
      )
      .digest("hex");

    const cached = getCachedAudio(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        provider: cached.provider,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        spokenText: cached.spokenText,
        langCode: cached.langCode,
        cached: true,
      });
    }

    const actor = await resolveAiActor(req, body.guestId || null);
    const [speechQuota, dbUserId] = await Promise.all([
      checkSpeechQuota(actor, "SARVAM_TTS"),
      ensureActorUserRow(actor),
    ]);

    if (!speechQuota.allowed) {
      return NextResponse.json({
        success: true,
        provider: "browser_fallback",
        spokenText,
        langCode: langConfig.webSpeechLang,
        cached: false,
      });
    }

    // Tier 1: Sarvam Bulbul Neural TTS (when SARVAM_API_KEY is configured and script is supported by Sarvam's 11 Indic locales;
    // Perso-Arabic Nastaliq Urdu routes directly to Tier-2 Gemini 24kHz Neural Audio TTS so Urdu speaks natively without 422/silence)
    const isPersoArabicUrdu =
      language === "Urdu" || /[\u0600-\u06FF]/.test(spokenText);

    if (sarvamKey && !isPersoArabicUrdu) {
      try {
        const synth = await synthesizeWithSarvam({
          spokenText,
          sarvamCode: langConfig.sarvamCode,
          pace,
          apiKey: sarvamKey,
        });

        setCachedAudio(cacheKey, {
          provider: "sarvam",
          audioBase64: synth.audioBase64,
          mimeType: synth.mimeType,
          spokenText,
          langCode: langConfig.webSpeechLang,
          createdAt: Date.now(),
        });

        await recordAiUsage({
          userId: dbUserId,
          endpoint: "SARVAM_TTS",
          model: synth.modelUsed,
          inputTokens: spokenText.length,
          outputTokens: 0,
          latencyMs: Date.now() - startedAt,
          status: "SUCCESS",
        });

        return NextResponse.json({
          success: true,
          provider: "sarvam",
          audioBase64: synth.audioBase64,
          mimeType: synth.mimeType,
          spokenText,
          langCode: langConfig.webSpeechLang,
          cached: false,
        });
      } catch (sarvamErr: any) {
        console.warn(
          "[Speech TTS] Sarvam unavailable, trying Gemini Neural TTS fallback:",
          sarvamErr?.message || sarvamErr
        );
      }
    }

    // Tier 2: Gemini 2.5 Flash Native Neural Audio TTS (works out-of-the-box with GEMINI_API_KEY!)
    if (geminiKey) {
      try {
        const gemSynth = await synthesizeWithGeminiNeuralTts({
          spokenText,
          language,
          apiKey: geminiKey,
        });

        setCachedAudio(cacheKey, {
          provider: "gemini_neural",
          audioBase64: gemSynth.audioBase64,
          mimeType: gemSynth.mimeType,
          spokenText,
          langCode: langConfig.webSpeechLang,
          createdAt: Date.now(),
        });

        await recordAiUsage({
          userId: dbUserId,
          endpoint: "SARVAM_TTS",
          model: gemSynth.modelUsed,
          inputTokens: gemSynth.inputTokens,
          outputTokens: gemSynth.outputTokens,
          latencyMs: Date.now() - startedAt,
          status: "SUCCESS",
        });

        return NextResponse.json({
          success: true,
          provider: "gemini_neural",
          audioBase64: gemSynth.audioBase64,
          mimeType: gemSynth.mimeType,
          spokenText,
          langCode: langConfig.webSpeechLang,
          cached: false,
        });
      } catch (gemErr: any) {
        console.warn(
          "[Speech TTS] Gemini Neural TTS unavailable, falling back to browser Web Speech:",
          gemErr?.message || gemErr
        );
      }
    }

    // Tier 3: Zero-Cost Browser Web Speech Fallback
    return NextResponse.json({
      success: true,
      provider: "browser_fallback",
      spokenText,
      langCode: langConfig.webSpeechLang,
      cached: false,
    });
  } catch (err: any) {
    console.error("[Speech TTS Error]:", err?.message || err);
    return NextResponse.json(
      { success: false, error: "Speech synthesis failed." },
      { status: 500 }
    );
  }
}
