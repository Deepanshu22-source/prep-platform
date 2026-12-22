import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  detectTargetLanguageFromUtterance,
  normalizeTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  checkSpeechQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 4.5 * 1024 * 1024; // 4.5 MB safety cap (~30s compressed audio)

async function transcribeWithSarvam(params: {
  audioBuffer: Buffer;
  mimeType: string;
  fileName: string;
  apiKey: string;
}): Promise<{ transcript: string; detectedSarvamCode: string | null; modelUsed: string }> {
  const model = process.env.SARVAM_STT_MODEL || "saaras:v4";

  const makeFormData = (langCode: string, includeMode: boolean) => {
    const fd = new FormData();
    const uint8 = new Uint8Array(params.audioBuffer);
    const blob = new Blob([uint8], { type: params.mimeType || "audio/webm" });
    fd.append("file", blob, params.fileName || "voice.webm");
    fd.append("model", model);
    fd.append("language_code", langCode);
    if (includeMode) {
      fd.append("mode", "transcribe");
    }
    return fd;
  };

  // Primary: Auto-detect spoken Indian language ("unknown" lets Saaras detect across 22 Indic + English)
  // Strict 3.8s AbortSignal timeout ensures Sarvam can NEVER hang a Vercel function!
  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: {
      "api-subscription-key": params.apiKey,
    },
    body: makeFormData("unknown", true),
    signal: AbortSignal.timeout(3800),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Sarvam STT HTTP ${res.status}: ${errBody.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    transcript?: string;
    text?: string;
    language_code?: string | null;
  };
  const transcript = (data.transcript || data.text || "").trim();
  if (!transcript) {
    throw new Error("Sarvam STT returned empty transcript");
  }

  return {
    transcript,
    detectedSarvamCode: data.language_code || null,
    modelUsed: `sarvam:${model}`,
  };
}

async function transcribeWithGeminiFallback(params: {
  audioBuffer: Buffer;
  mimeType: string;
}): Promise<{
  transcript: string;
  detectedLanguage: TutorLanguage | null;
  detectedCode: string | null;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    throw new Error("Neither SARVAM_API_KEY nor GEMINI_API_KEY is configured.");
  }

  const ai = new GoogleGenAI({ apiKey: geminiKey });
  const cleanMime =
    (params.mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
  const base64Audio = params.audioBuffer.toString("base64");

  const prompt = `Listen to this Indian student's spoken exam query and transcribe it in the EXACT language they spoke (do NOT translate to English if they spoke an Indian language; use Perso-Arabic script for Urdu, Devanagari/native script for Hindi, Bhojpuri, Awadhi, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Odia, or Punjabi, Roman script for Hinglish, and English for English).
IMPORTANT DIALECT RULE:
- If the speaker uses Purvanchal Bhojpuri expressions ('बा', 'बानी', 'रउआ', 'कइसे', 'काहे', 'कवन', 'बुझाईं', 'नइखे', 'गइल'), keep exact Bhojpuri words in Devanagari and classify "language" as "Bhojpuri".
- If the speaker uses Central UP Awadhi expressions ('हवै', 'अहइ', 'बाटे', 'कहिस', 'पूछिस', 'कउनो', 'लेईं'), keep exact Awadhi words in Devanagari and classify "language" as "Awadhi".
- If the speaker explicitly asks in Urdu or uses distinct formal Urdu expressions ('آداب', 'بتائیے', 'مسئلہ', 'فیصد'), transcribe in Urdu script and classify "language" as "Urdu".
Return strict JSON only:
{
  "transcript": "exact spoken words",
  "language": "English" | "Hindi" | "Hinglish" | "Bhojpuri" | "Awadhi" | "Urdu" | "Marathi" | "Bengali" | "Tamil" | "Telugu" | "Gujarati" | "Kannada" | "Malayalam" | "Odia" | "Punjabi",
  "languageCode": "en-IN" | "hi-IN" | "ur-IN" | "mr-IN" | "bn-IN" | "ta-IN" | "te-IN" | "gu-IN" | "kn-IN" | "ml-IN" | "od-IN" | "pa-IN"
}`;

  const sttModels = [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
  ];
  let response: any = null;
  let usedSttModel = sttModels[0];
  let lastSttErr: unknown = null;

  for (const m of sttModels) {
    try {
      response = await ai.models.generateContent({
        model: m,
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: cleanMime, data: base64Audio } },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.05,
          maxOutputTokens: 240,
          thinkingConfig: { thinkingBudget: 0 },
        },
      });
      usedSttModel = m;
      break;
    } catch (err) {
      lastSttErr = err;
    }
  }

  if (!response) {
    throw lastSttErr instanceof Error ? lastSttErr : new Error("Gemini STT failed");
  }

  const rawText = (response.text || "").trim();
  let transcript = rawText;
  let detectedLanguage: TutorLanguage | null = null;
  let detectedCode: string | null = null;

  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned);
    if (typeof parsed.transcript === "string") {
      transcript = parsed.transcript.trim();
    }
    if (typeof parsed.language === "string") {
      detectedLanguage = normalizeTutorLanguage(parsed.language);
    }
    if (typeof parsed.languageCode === "string") {
      detectedCode = parsed.languageCode;
    }
  } catch {
    transcript = rawText;
  }

  const usage = (response as any).usageMetadata || {};
  return {
    transcript,
    detectedLanguage,
    detectedCode,
    modelUsed: `${usedSttModel}-stt`,
    inputTokens: Number(usage.promptTokenCount || 0),
    outputTokens: Number(usage.candidatesTokenCount || 0),
  };
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  try {
    const formData = await req.formData();
    const audioEntry = formData.get("audio") || formData.get("file");
    const rawCurrentLang = (formData.get("language") as string) || "English";
    const guestId = (formData.get("guestId") as string) || null;

    if (!audioEntry || typeof (audioEntry as Blob).arrayBuffer !== "function") {
      return NextResponse.json(
        { success: false, error: "Audio blob is required." },
        { status: 400 }
      );
    }

    const blob = audioEntry as File;
    if (blob.size === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Recorded audio was empty. Please speak closer to the mic.",
        },
        { status: 400 }
      );
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Voice clip exceeds 30-second limit (4.5 MB max).",
        },
        { status: 413 }
      );
    }

    const currentLanguage = normalizeTutorLanguage(rawCurrentLang);
    const actor = await resolveAiActor(req, guestId);
    const [speechQuota, dbUserId] = await Promise.all([
      checkSpeechQuota(actor, "SARVAM_STT"),
      ensureActorUserRow(actor),
    ]);
    if (!speechQuota.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Daily voice limit reached (${speechQuota.dailyLimit} voice clips/day). You can keep typing unlimited doubts below!`,
        },
        { status: 429 }
      );
    }

    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    const mimeType = blob.type || "audio/webm";
    const fileName =
      blob.name || (mimeType.includes("mp4") ? "voice.m4a" : "voice.webm");

    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    // Safari MediaRecorder outputs fragmented audio/mp4 (.m4a), which stalls Sarvam's ffmpeg transcoder for >30s!
    // Route audio/mp4 & aac directly to Gemini (~0.9s) while sending WAV/WebM/OGG to Sarvam (~0.45s) with a 3.8s hard timeout.
    const isSafariMp4Container = /\b(mp4|m4a|aac|x-m4a)\b/i.test(
      `${mimeType} ${fileName}`
    );

    let transcript = "";
    let sttLanguageCode: string | null = null;
    let geminiDetectedLang: TutorLanguage | null = null;
    let provider: "sarvam" | "gemini_fallback" = "sarvam";
    let modelUsed = "sarvam:saaras:v4";
    let inputTokens = Math.max(1, Math.round(audioBuffer.byteLength / 1024));
    let outputTokens = 0;

    if (sarvamKey && !isSafariMp4Container) {
      try {
        const res = await transcribeWithSarvam({
          audioBuffer,
          mimeType,
          fileName,
          apiKey: sarvamKey,
        });
        transcript = res.transcript;
        sttLanguageCode = res.detectedSarvamCode;
        modelUsed = res.modelUsed;
        outputTokens = transcript.length;
      } catch (sarvamErr: any) {
        console.warn(
          "[Speech STT] Sarvam fallback to Gemini:",
          sarvamErr?.message || sarvamErr
        );
        const fb = await transcribeWithGeminiFallback({
          audioBuffer,
          mimeType,
        });
        transcript = fb.transcript;
        sttLanguageCode = fb.detectedCode;
        geminiDetectedLang = fb.detectedLanguage;
        provider = "gemini_fallback";
        modelUsed = fb.modelUsed;
        inputTokens = fb.inputTokens;
        outputTokens = fb.outputTokens;
      }
    } else {
      const fb = await transcribeWithGeminiFallback({
        audioBuffer,
        mimeType,
      });
      transcript = fb.transcript;
      sttLanguageCode = fb.detectedCode;
      geminiDetectedLang = fb.detectedLanguage;
      provider = "gemini_fallback";
      modelUsed = fb.modelUsed;
      inputTokens = fb.inputTokens;
      outputTokens = fb.outputTokens;
    }

    const latencyMs = Date.now() - startedAt;
    await recordAiUsage({
      userId: dbUserId,
      endpoint: "SARVAM_STT",
      model: modelUsed,
      inputTokens,
      outputTokens,
      latencyMs,
      status: transcript ? "SUCCESS" : "ERROR",
    });

    if (!transcript) {
      return NextResponse.json(
        { success: false, error: "Could not hear clear speech. Please try again." },
        { status: 422 }
      );
    }

    // Resolve target response & TTS language (handles BOTH "tell me in hindi" AND spoken Hindi/Marathi/Tamil/Bengali!)
    const resolved = detectTargetLanguageFromUtterance({
      text: transcript,
      sttLanguageCode,
      currentLanguage: geminiDetectedLang || currentLanguage,
    });

    return NextResponse.json({
      success: true,
      transcript,
      detectedLanguage: resolved.language,
      autoSwitched: resolved.language !== currentLanguage,
      switchReason: resolved.reason,
      provider,
      latencyMs,
    });
  } catch (err: any) {
    console.error("[Speech STT Error]:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error:
          "Voice transcription temporarily unavailable. You can still type your doubt.",
      },
      { status: 500 }
    );
  }
}
