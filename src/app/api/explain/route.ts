import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";

const ai = new GoogleGenAI(); // Automatically uses GEMINI_API_KEY from .env

export async function POST(req: Request) {
  try {
    // 0. AUTHENTICATION GATE: Prevent unauthenticated bot abuse of Gemini AI API
    const isProduction = process.env.NODE_ENV === "production";
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // Check optional Authorization Bearer header for automated testing
    const authHeader = req.headers.get("authorization");
    const isTestAuth = authHeader === `Bearer ${process.env.ADMIN_SECRET || process.env.CRON_SECRET || "dev-test-token"}`;

    if (!user && !isTestAuth) {
      if (isProduction || process.env.STRICT_API_AUTH === "true") {
        return NextResponse.json(
          { success: false, error: "Unauthorized: Active user login required to request AI explanations." },
          { status: 401 }
        );
      }
    }

    const { questionId, question, options, correctAnswer, studentAnswer } = await req.json();

    if (!question) {
      return NextResponse.json({ error: "Question text is required" }, { status: 400 });
    }

    // 1. CHECK CACHE: Only return if the cache already contains a rich AI diagnostic breakdown
    let existingExplanation: any = null;
    if (questionId) {
      const dbQuestion = await prisma.question.findUnique({
        where: { id: questionId },
        select: { aiExplanation: true }
      });
      existingExplanation = dbQuestion?.aiExplanation;
      
      let parsed: any = null;
      if (typeof existingExplanation === "object") {
        parsed = existingExplanation;
      } else if (typeof existingExplanation === "string") {
        try { parsed = JSON.parse(existingExplanation); } catch {}
      }

      if (parsed && parsed.concept && (parsed.stepByStep || parsed.formula)) {
        console.log("Returned rich AI explanation from CACHE (Cost: $0.00)");
        return NextResponse.json({ success: true, data: parsed });
      }
    }


    const optionsText = Array.isArray(options)
      ? options.filter(Boolean).join(", ")
      : (typeof options === "string" ? options : "None");

    const prompt = `
      You are an expert, highly encouraging tutor for Indian competitive exams (SSC CGL / UPSC).
      A student just asked for help with this question:
      
      Question: ${question}
      Options: ${optionsText}
      Correct Answer: ${correctAnswer || "Not specified"}
      Student's Answer: ${studentAnswer || "Skipped"}
      
      Generate a strict JSON response breaking down the solution into exactly 4 parts.
      CRITICAL FORMATTING RULES:
      1. Use rich Markdown formatting (bolding, lists).
      2. For the stepByStep section, you MUST use \n\n to separate steps into distinct paragraphs (e.g. "Step 1: ... \n\nStep 2: ..."). Do not output a flat block of text.
      3. For any Math or Algebraic formulas, you MUST use standard LaTeX wrapped in $ or $. (e.g., $(x + y + z)^2 = x^2 + y^2 + z^2 + 2(xy + yz + xz)$).
      
      {
        "concept": "A 1-2 sentence simple explanation of the core concept being tested.",
        "formula": "Any specific formula or rule used formatted in LaTeX $...$. (If none, write 'Logical Deduction').",
        "stepByStep": "A beautifully formatted, numbered step-by-step breakdown using Markdown lists and LaTeX.",
        "examTrick": "A 1-sentence 'Ninja Trick' or shortcut to solve this 5x faster in the real exam."
      }
      
      Return ONLY valid JSON.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json", 
      }
    });

    const rawText = (response.text || "{}").trim();
    const cleanedText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    let explanation;
    try {
      explanation = JSON.parse(cleanedText);
    } catch {
      const firstBrace = cleanedText.indexOf("{");
      const lastBrace = cleanedText.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1) {
        explanation = JSON.parse(cleanedText.substring(firstBrace, lastBrace + 1));
      } else {
        throw new Error("Invalid AI JSON response format");
      }
    }

    // 2. SAVE TO CACHE: Merge with existing solutionHtml so official solutions are preserved
    if (questionId) {
      let currentObj: any = {};
      if (existingExplanation && typeof existingExplanation === "object") {
        currentObj = existingExplanation;
      } else if (existingExplanation && typeof existingExplanation === "string") {
        try { currentObj = JSON.parse(existingExplanation); } catch {}
      }
      const merged = { ...currentObj, ...explanation };

      await prisma.question.update({
        where: { id: questionId },
        data: { aiExplanation: merged }
      });
      console.log("Saved new rich AI explanation to CACHE");
    }

    return NextResponse.json({ success: true, data: explanation });


  } catch (error: any) {
    console.error("AI Explanation Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate explanation" }, { status: 500 });
  }
}
