import crypto from "crypto";
import { NextResponse } from "next/server";
import { getLanguageConfig, normalizeTutorLanguage } from "@/lib/ai/indicLanguages";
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
  audioBase64: string;
  mimeType: string;
  spokenText: string;
  langCode: string;
  createdAt: number;
}

const MAX_CACHE_ITEMS = 50;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ttsLruCache = new Map<string, CachedAudioEntry>();

function getCachedAudio(key: string): CachedAudioEntry | null {
  const entry = ttsLruCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > CACHE_TTL_MS) {
    ttsLruCache.delete(key);
    return null;
  }
  // Refresh LRU order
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

async function synthesizeWithSarvam(params: {
  spokenText: string;
  sarvamCode: string;
  pace: number;
  apiKey: string;
}): Promise<{ audioBase64: string; mimeType: string; modelUsed: string }> {
  const preferredModel = process.env.SARVAM_TTS_MODEL || "bulbul:v3";
  const explicitSpeaker = process.env.SARVAM_TTS_SPEAKER?.trim();

  // Attempt 1: Sarvam Bulbul API (supports bulbul:v3 & bulbul:v4-flash)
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

  // Attempt 2: Retry with `language_code` + `inputs` shape if model variant expects v4/v2 schema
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

    // Tier 2 Explicit Saver Mode or Missing Sarvam Key -> Zero-cost Browser Speech Fallback
    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    if (forceLocal || !sarvamKey) {
      return NextResponse.json({
        success: true,
        provider: "browser_fallback",
        spokenText,
        langCode: langConfig.webSpeechLang,
        cached: false,
      });
    }

    // Check 50-item In-Memory RAM LRU Cache first (0ms, ₹0 cost on replay!)
    const cacheKey = crypto
      .createHash("sha256")
      .update(`${langConfig.sarvamCode}:${pace.toFixed(2)}:${spokenText}`)
      .digest("hex");

    const cached = getCachedAudio(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        provider: "sarvam",
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        spokenText: cached.spokenText,
        langCode: cached.langCode,
        cached: true,
      });
    }

    try {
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

      const synth = await synthesizeWithSarvam({
        spokenText,
        sarvamCode: langConfig.sarvamCode,
        pace,
        apiKey: sarvamKey,
      });

      setCachedAudio(cacheKey, {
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
        inputTokens: spokenText.length, // Character count tracked in inputTokens for exact INR costing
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
        "[Speech TTS] Sarvam unavailable, graceful fallback to browser Web Speech:",
        sarvamErr?.message || sarvamErr
      );
      return NextResponse.json({
        success: true,
        provider: "browser_fallback",
        spokenText,
        langCode: langConfig.webSpeechLang,
        cached: false,
      });
    }
  } catch (err: any) {
    console.error("[Speech TTS Error]:", err?.message || err);
    return NextResponse.json(
      { success: false, error: "Speech synthesis failed." },
      { status: 500 }
    );
  }
}
