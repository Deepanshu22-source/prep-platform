import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";
import { getVernacularLanguageMeta } from "@/lib/vernacularLanguages";

const LIVE_MODEL = "gemini-live-2.5-flash-preview";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, fallbackOnly: true, error: "GEMINI_API_KEY is not configured." },
        { status: 200 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const langMeta = getVernacularLanguageMeta(body.language);
    const examName = String(body.examTitle || "Competitive Exam").slice(0, 120);
    const questionText = String(body.questionText || "").slice(0, 1500);
    const optionsText = Array.isArray(body.options)
      ? body.options
          .filter(Boolean)
          .map((o: string, idx: number) => `${String.fromCharCode(65 + idx)}: ${o}`)
          .join(" | ")
      : "";
    const studentAnswer = body.studentAnswer ? String(body.studentAnswer) : "Not attempted yet";
    const correctAnswer = body.correctAnswer ? String(body.correctAnswer) : "";

    const systemInstruction = `You are PrepPlatform's realtime voice study mentor helping an Indian student practice for ${examName}.
LANGUAGE REQUIREMENT: Always speak and respond strictly in ${langMeta.englishName} (${langMeta.nativeName}) unless the student explicitly switches. ${langMeta.geminiPromptInstruction}

ACTIVE PRACTICE QUESTION CONTEXT:
Question: ${questionText}
${optionsText ? `Options: ${optionsText}` : ""}
Student's current selection: ${studentAnswer}
${correctAnswer ? `Official Key: ${correctAnswer} (Only share the final answer directly if the student asks for the solution or already answered; otherwise guide them step-by-step!)` : ""}

VOICE MENTOR STYLE:
- Keep spoken replies concise (2-4 crisp sentences per turn), warm, encouraging, and crystal clear for voice listening.
- Explain math formulas in natural spoken words as well as clear logic so it's effortless to follow by ear.
- Directly address the student's question or mistake.`;

    const expireTime = new Date(Date.now() + 25 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const token = await ai.authTokens.create({
      config: {
        uses: 3,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction,
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
      },
    });

    if (!token?.name) {
      return NextResponse.json({
        success: false,
        fallbackOnly: true,
        systemInstruction,
        error: "Ephemeral token unavailable; using speech fallback.",
      });
    }

    return NextResponse.json({
      success: true,
      token: token.name,
      model: LIVE_MODEL,
      language: langMeta.code,
      systemInstruction,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.warn("[POST /api/ai/live-token] Fallback mode:", errMsg);
    return NextResponse.json({
      success: false,
      fallbackOnly: true,
      error: errMsg || "Live token unavailable; falling back to Speech + Tutor API.",
    });
  }
}
