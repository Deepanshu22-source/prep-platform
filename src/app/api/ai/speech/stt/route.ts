import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getLanguageConfig, normalizeTutorLanguage } from "@/lib/ai/indicLanguages";
import { ensureActorUserRow, recordAiUsage, resolveAiActor } from "@/lib/ai/usageGuard";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 4.5 * 1024 * 1024; // 4.5 MB safety cap (~30s compressed audio)

async function transcribeWithSarvam(params: {
  audioBuffer: Buffer;
  mimeType: string;
  fileName: string;
  sarvamCode: string;
  sttMode: "transcribe" | "codemix";
  apiKey: string;
}): Promise<{ transcript: string; modelUsed: string }> {
  const model = process.env.SARVAM_STT_MODEL || "saaras:v4";

  const makeFormData = (includeMode: boolean) => {
    const fd = new FormData();
    const uint8 = new Uint8Array(params.audioBuffer);
    const blob = new Blob([uint8], { type: params.mimeType || "audio/webm" });
    fd.append("file", blob, params.fileName || "voice.webm");
    fd.append("model", model);
    fd.append("language_code", params.sarvamCode);
    if (includeMode) {
      fd.append("mode", params.sttMode);
    }
    return fd;
  };

  let res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: {
      "api-subscription-key": params.apiKey,
    },
    body: makeFormData(true),
  });

  // Fallback to legacy saaras:v3 without mode parameter if account model differs
  if (!res.ok && res.status === 400) {
    const fdFallback = new FormData();
    const uint8 = new Uint8Array(params.audioBuffer);
    fdFallback.append(
      "file",
      new Blob([uint8], { type: params.mimeType || "audio/webm" }),
      params.fileName || "voice.webm"
    );
    fdFallback.append("language_code", params.sarvamCode);
    res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": params.apiKey,
      },
      body: fdFallback,
    });
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Sarvam STT HTTP ${res.status}: ${errBody.slice(0, 180)}`);
  }

  const data = (await res.json()) as { transcript?: string; text?: string };
  const transcript = (data.transcript || data.text || "").trim();
  if (!transcript) {
    throw new Error("Sarvam STT returned empty transcript");
  }

  return { transcript, modelUsed: `sarvam:${model}` };
}

async function transcribeWithGeminiFallback(params: {
  audioBuffer: Buffer;
  mimeType: string;
  languageName: string;
}): Promise<{ transcript: string; modelUsed: string; inputTokens: number; outputTokens: number }> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    throw new Error("Neither SARVAM_API_KEY nor GEMINI_API_KEY is configured.");
  }

  const ai = new GoogleGenAI({ apiKey: geminiKey });
  const cleanMime = (params.mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
  const base64Audio = params.audioBuffer.toString("base64");

  const prompt =
    params.languageName === "Hinglish"
      ? "Transcribe this Indian student's spoken exam doubt accurately into Hinglish (Roman script). Output ONLY the transcribed spoken words with no extra commentary."
      : `Transcribe this Indian student's spoken exam doubt accurately in ${params.languageName} (preserve English math/exam terms naturally if spoken). Output ONLY the exact transcript with no extra commentary.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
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
      temperature: 0.1,
      maxOutputTokens: 300,
    },
  });

  const transcript = (response.text || "").trim();
  const usage = (response as any).usageMetadata || {};
  return {
    transcript,
    modelUsed: "gemini-3.5-flash-lite-stt",
    inputTokens: Number(usage.promptTokenCount || 0),
    outputTokens: Number(usage.candidatesTokenCount || 0),
  };
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  try {
    const formData = await req.formData();
    const audioEntry = formData.get("audio") || formData.get("file");
    const rawLang = (formData.get("language") as string) || "English";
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
        { success: false, error: "Recorded audio was empty. Please speak closer to the mic." },
        { status: 400 }
      );
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { success: false, error: "Voice clip exceeds 30-second limit (4.5 MB max)." },
        { status: 413 }
      );
    }

    const language = normalizeTutorLanguage(rawLang);
    const langConfig = getLanguageConfig(language);
    const actor = await resolveAiActor(req, guestId);
    const dbUserId = await ensureActorUserRow(actor);

    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    const mimeType = blob.type || "audio/webm";
    const fileName = blob.name || (mimeType.includes("mp4") ? "voice.m4a" : "voice.webm");

    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    let transcript = "";
    let provider: "sarvam" | "gemini_fallback" = "sarvam";
    let modelUsed = "sarvam:saaras:v4";
    let inputTokens = Math.max(1, Math.round(audioBuffer.byteLength / 1024));
    let outputTokens = 0;

    if (sarvamKey) {
      try {
        const res = await transcribeWithSarvam({
          audioBuffer,
          mimeType,
          fileName,
          sarvamCode: langConfig.sarvamCode,
          sttMode: langConfig.sttMode,
          apiKey: sarvamKey,
        });
        transcript = res.transcript;
        modelUsed = res.modelUsed;
        outputTokens = transcript.length;
      } catch (sarvamErr: any) {
        console.warn("[Speech STT] Sarvam fallback to Gemini:", sarvamErr?.message || sarvamErr);
        const fb = await transcribeWithGeminiFallback({
          audioBuffer,
          mimeType,
          languageName: language,
        });
        transcript = fb.transcript;
        provider = "gemini_fallback";
        modelUsed = fb.modelUsed;
        inputTokens = fb.inputTokens;
        outputTokens = fb.outputTokens;
      }
    } else {
      const fb = await transcribeWithGeminiFallback({
        audioBuffer,
        mimeType,
        languageName: language,
      });
      transcript = fb.transcript;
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

    return NextResponse.json({
      success: true,
      transcript,
      provider,
      language,
      latencyMs,
    });
  } catch (err: any) {
    console.error("[Speech STT Error]:", err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: "Voice transcription temporarily unavailable. You can still type your doubt.",
      },
      { status: 500 }
    );
  }
}
