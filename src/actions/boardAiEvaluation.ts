"use server";

import { GoogleGenAI } from "@google/genai";
import { parseBoardRubric } from "@/lib/boardExam";

export interface BoardEvaluationResult {
  success: boolean;
  marksAwarded: number;
  maxMarks: number;
  percentage: number;
  stepBreakdown: Array<{
    step: string;
    marksAwarded: number;
    maxMarks: number;
    verdict: "CORRECT" | "PARTIAL" | "MISSED";
    explanation: string;
  }>;
  transcribedText?: string;
  topperPresentationTip: string;
  examinerSummary: string;
  error?: string;
}

export async function evaluateBoardSubjectiveAnswerAction(
  questionText: string,
  correctAnswerOrRubric: string,
  studentAnswerPayload: string | null,
  totalMarks: number = 3
): Promise<BoardEvaluationResult> {
  try {
    if (!studentAnswerPayload) {
      return {
        success: true,
        marksAwarded: 0,
        maxMarks: totalMarks,
        percentage: 0,
        stepBreakdown: [
          {
            step: "Submission",
            marksAwarded: 0,
            maxMarks: totalMarks,
            verdict: "MISSED",
            explanation: "Question skipped or unattempted in physical booklet.",
          },
        ],
        topperPresentationTip: "Attempt every question in board exams to score step marks for formulas and given values.",
        examinerSummary: "Unattempted question.",
      };
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not configured.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const rubricData = parseBoardRubric(correctAnswerOrRubric, totalMarks);

    // Parse student answer payload (may contain imageUrl, notes, or raw string)
    let imageUrl: string | null = null;
    let studentNotes: string = "";

    try {
      if (studentAnswerPayload.startsWith("{") && studentAnswerPayload.includes("HANDWRITTEN_NOTEBOOK")) {
        const parsed = JSON.parse(studentAnswerPayload);
        imageUrl = parsed.imageUrl || null;
        studentNotes = parsed.notes || "";
      } else if (studentAnswerPayload.startsWith("data:image") || studentAnswerPayload.startsWith("http")) {
        imageUrl = studentAnswerPayload;
      } else {
        studentNotes = studentAnswerPayload;
      }
    } catch {
      studentNotes = studentAnswerPayload;
    }

    const systemPrompt = `You are a Chief Head Examiner for CBSE Class 10th and 12th Board Examinations.
You evaluate student handwritten answer copies with precision, fairness, and official board valuation standards.

CRITICAL VALUATION PRINCIPLES:
1. SEMANTIC EQUIVALENCE OVER WORDING:
   Students write using different vocabulary, phrasing, sentence structure, and personal styles.
   If the core scientific, mathematical, or grammatical concept is correct, award full marks for that step.
   NEVER deduct marks because a student did not use the exact words from the model answer.

2. STEP-MARKING (CBSE VALUE POINTS):
   Board evaluation strictly assigns fractional step-marks (e.g., 0.5, 1.0, 1.5):
   - Formula / Principle / Law stated: Check if recognized.
   - Substitution / Working / Intermediate steps: Check mathematical validity.
   - Final Result & SI Units: Check accuracy and presence of required units.

3. SEPARATE CORRECTNESS FROM PRESENTATION:
   - "marksAwarded": Strictly based on factual and conceptual accuracy.
   - "topperPresentationTip": Constructive coaching on presentation (bullet points, boxing final results, underlining keywords, labeling diagrams).

OFFICIAL CBSE RUBRIC / VALUE POINTS FOR THIS QUESTION:
${JSON.stringify(rubricData, null, 2)}

OUTPUT FORMAT:
Respond strictly in valid JSON matching this schema:
{
  "marksAwarded": number,
  "maxMarks": ${totalMarks},
  "transcribedText": "Transcribed version of what the student wrote on their notebook",
  "stepBreakdown": [
    {
      "step": "Step description",
      "marksAwarded": number,
      "maxMarks": number,
      "verdict": "CORRECT" | "PARTIAL" | "MISSED",
      "explanation": "Detailed examiner comment on why this mark was awarded"
    }
  ],
  "topperPresentationTip": "Specific formatting advice comparing student answer to a 100/100 Topper Copy (e.g. boxed answers, bullet points)",
  "examinerSummary": "Brief 1-2 sentence overall feedback"
}`;

    const promptText = `QUESTION (${totalMarks} Marks):
${questionText}

OFFICIAL CORRECT ANSWER / MODEL ANSWER:
${rubricData.topperModelAnswer || correctAnswerOrRubric}

STUDENT SUBMISSION:
${studentNotes ? `Student Typed Notes / Summary: ${studentNotes}` : ""}
${imageUrl ? `(Handwritten notebook image attached below for OCR valuation)` : ""}`;

    const contents: any[] = [{ text: systemPrompt }, { text: promptText }];

    // If an image was attached, include the image part
    if (imageUrl && imageUrl.startsWith("data:image/")) {
      const match = imageUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        contents.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        });
      }
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const text = response.text?.trim() || "{}";
    const parsed = JSON.parse(text);

    return {
      success: true,
      marksAwarded: typeof parsed.marksAwarded === "number" ? parsed.marksAwarded : 0,
      maxMarks: totalMarks,
      percentage: Math.round(((parsed.marksAwarded || 0) / Math.max(1, totalMarks)) * 100),
      stepBreakdown: Array.isArray(parsed.stepBreakdown) ? parsed.stepBreakdown : [],
      transcribedText: parsed.transcribedText || "",
      topperPresentationTip:
        parsed.topperPresentationTip ||
        "Highlight your final answer in a neat rectangular box and write key steps in bullet points.",
      examinerSummary: parsed.examinerSummary || "Evaluated against official CBSE Value Points.",
    };
  } catch (error: any) {
    console.error("Board Subjective Valuation Error:", error);
    return {
      success: false,
      marksAwarded: 0,
      maxMarks: totalMarks,
      percentage: 0,
      stepBreakdown: [],
      topperPresentationTip: "Refer to official CBSE marking scheme for step allocation.",
      examinerSummary: "Evaluation failed: " + (error.message || "Unknown error"),
      error: error.message,
    };
  }
}
