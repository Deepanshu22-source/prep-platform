import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callGeminiText, GeminiTurnMessage } from "@/lib/ai/geminiClient";
import { searchRelevantPyqs, PyqSource } from "@/lib/ai/pyqSearch";
import {
  checkAiQuota,
  ensureActorUserRow,
  recordAiUsage,
  resolveAiActor,
} from "@/lib/ai/usageGuard";

export type TutorMode = "TEACH" | "EXPLAIN_PYQ" | "PRACTICE";
export type TutorLanguage = "English" | "Hindi" | "Hinglish";

function buildLanguageInstruction(language: string): string {
  if (language === "Hindi") {
    return `LANGUAGE RULE: Respond in clear, student-friendly Hindi (Devanagari script). Keep technical math symbols, option letters (A/B/C/D), and LaTeX equations ($...$) in standard notation.`;
  }
  if (language === "Hinglish") {
    return `LANGUAGE RULE: Respond in natural Hinglish (conversational Hindi + English in Roman script, just like top Indian competitive exam educators teach). Keep math formulas in clean LaTeX ($...$).`;
  }
  return `LANGUAGE RULE: Respond in crisp, clear, encouraging Indian competitive-exam English.`;
}

function buildModeInstruction(
  mode: TutorMode,
  studentAnswer?: string | null
): string {
  if (mode === "EXPLAIN_PYQ") {
    return `PEDAGOGICAL MODE — EXPLAIN OFFICIAL PYQ:
1. State the **Official Correct Answer** clearly at the top (never contradict the official key provided in context).
2. ${
      studentAnswer
        ? `The student selected **"${studentAnswer}"**. Briefly and empathetically diagnose why "${studentAnswer}" is incorrect (or confirm if they got it right) and explain the exact conceptual or calculation trap.`
        : `Highlight the most common exam trap where aspirants lose negative marks on this question.`
    }
3. **⚡ 30-Second Topper Shortcut**: Show the fastest exam-hall method (ratio, unit digit, elimination, value-putting, or direct rule) in 2–3 tight bullet points.
4. **📐 Step-by-Step Solution**: Give a clean numbered derivation using proper LaTeX ($...$ inline, $$...$$ block).
5. **🎯 Exam Takeaway**: End with 1 sentence on how this pattern repeats in shifts.`;
  }

  if (mode === "PRACTICE") {
    return `PEDAGOGICAL MODE — INTERACTIVE PRACTICE COACH:
1. Act as an active Socratic coach using the retrieved official PYQs as anchor drills.
2. If the student is asking to practice a topic, present **1 real PYQ** (from the retrieved context, WITHOUT revealing the answer yet!) with its options A/B/C/D, and invite them to reply with their answer or ask for a hint.
3. If the student just answered a practice question in the conversation, verify their answer, praise what they got right, fix any mistake with a fast shortcut, and offer the next PYQ challenge.`;
  }

  return `PEDAGOGICAL MODE — TEACH ME A TOPIC:
1. **Core Concept (Simple Intuition)**: Explain the topic from first principles in 3–4 short, crystal-clear lines. No textbook jargon walls.
2. **Key Formula / Rule Sheet**: List the 1–3 governing formulas or rules in clean LaTeX ($...$ or $$...$$).
3. **Solved Official PYQ Walkthrough**: Pick 1 real retrieved PYQ from the context below, cite its exam & year (e.g., *"[SSC CGL 2024]"*), and solve it using the fastest exam shortcut.
4. **Quick Check**: End with 1 short follow-up micro-question to check if the student understood.`;
}

function formatPyqContextBlock(sources: PyqSource[]): string {
  if (sources.length === 0) {
    return `RETRIEVED PYQ CONTEXT: NONE FOUND IN CURRENT EXAM ARCHIVE.
CRITICAL GROUNDING RULE: Explicitly note in one brief line that no exact matching PYQ was retrieved from this exam's archive, then teach using verified standard NCERT/competitive-exam fundamentals. DO NOT invent fake PYQ years, shift names, cutoffs, or exam dates.`;
  }

  const blocks = sources.map((s, idx) => {
    const opts =
      s.options.length > 0
        ? s.options.map((o) => `  (${o.label}) ${o.text}`).join("\n")
        : "  [Subjective / Numerical Question]";
    return `[PYQ #${idx + 1}] Exam: ${s.exam} | Year: ${s.year}${
      s.shift ? ` | Shift: ${s.shift}` : ""
    } | Subject: ${s.subject} | Chapter: ${s.chapter}
Question: ${s.text}
Options:
${opts}
Official Verified Answer: ${s.correctAnswer}
${s.verifiedSolution ? `Verified Solution Notes: ${s.verifiedSolution}` : ""}`;
  });

  return `RETRIEVED OFFICIAL PYQ ARCHIVE (${sources.length} Verified Questions):
${blocks.join("\n\n---\n\n")}

CRITICAL GROUNDING RULES:
1. Ground your teaching, examples, and patterns strictly in the official PYQs above.
2. NEVER contradict the "Official Verified Answer" of any retrieved PYQ.
3. NEVER invent exam notification dates, cutoffs, or fabricated shift citations.
4. Format all math equations cleanly inside $...$ (inline) or $$...$$ (display block). Never put a bare $ inside a word.`;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const guestId = searchParams.get("guestId");
    const conversationId = searchParams.get("conversationId");

    const actor = await resolveAiActor(req, guestId);
    const quota = await checkAiQuota(actor);

    const existingUser = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true },
    });

    if (!existingUser) {
      return NextResponse.json({
        success: true,
        conversations: [],
        messages: [],
        quota,
      });
    }

    if (conversationId) {
      const conv = await prisma.aiConversation.findFirst({
        where: { id: conversationId, userId: existingUser.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (!conv) {
        return NextResponse.json(
          { success: false, error: "Conversation not found." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        conversation: conv,
        messages: conv.messages,
        quota,
      });
    }

    const conversations = await prisma.aiConversation.findMany({
      where: { userId: existingUser.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        targetExam: true,
        mode: true,
        language: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      conversations,
      quota,
    });
  } catch (error: any) {
    console.error("[GET /api/ai/tutor] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load AI Tutor history." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessage = String(body.message || "").trim();
    const mode: TutorMode = ["TEACH", "EXPLAIN_PYQ", "PRACTICE"].includes(body.mode)
      ? body.mode
      : "TEACH";
    const language: TutorLanguage = ["English", "Hindi", "Hinglish"].includes(
      body.language
    )
      ? body.language
      : "English";
    const targetExam = String(body.targetExam || "SSC CGL (Tier 1)").trim();
    const conversationId = body.conversationId
      ? String(body.conversationId).trim()
      : null;
    const questionId = body.questionId ? String(body.questionId).trim() : undefined;
    const studentAnswer = body.studentAnswer
      ? String(body.studentAnswer).trim()
      : undefined;
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;

    if (!rawMessage && !questionId) {
      return NextResponse.json(
        { success: false, error: "Please enter a question or select a PYQ to explain." },
        { status: 400 }
      );
    }

    const actor = await resolveAiActor(req, guestId);
    const quota = await checkAiQuota(actor);

    if (!quota.allowed) {
      await recordAiUsage({
        userId: actor.userId,
        endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
        model: "rate-limit-guard",
        status: "RATE_LIMITED",
      });
      return NextResponse.json(
        {
          success: false,
          error: actor.isGuest
            ? `Daily guest AI limit reached (${quota.dailyLimit} queries/day). Sign in for ${80} daily AI sessions!`
            : `Daily AI Tutor limit reached (${quota.dailyLimit} queries/day). Your quota resets automatically within 24 hours.`,
          quota,
        },
        { status: 429 }
      );
    }

    const dbUserId = await ensureActorUserRow(actor, targetExam);

    // 1. Retrieve grounded PYQs via hybrid semantic + indexed Postgres search
    const rag = await searchRelevantPyqs({
      query: rawMessage,
      targetExam,
      questionId,
      limit: 5,
    });

    const effectiveUserPrompt =
      rawMessage ||
      (rag.sources[0]
        ? `Please explain this ${rag.sources[0].exam} (${rag.sources[0].year}) question from ${rag.sources[0].chapter}${
            studentAnswer ? ` — my answer was "${studentAnswer}"` : ""
          }:\n\n${rag.sources[0].text.slice(0, 320)}`
        : "Explain this question step by step.");

    // 2. Load prior conversation turns if continuing an existing thread
    let activeConvId = conversationId;
    const historyTurns: GeminiTurnMessage[] = [];

    if (activeConvId) {
      const existingConv = await prisma.aiConversation.findFirst({
        where: { id: activeConvId, userId: dbUserId },
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 6,
          },
        },
      });
      if (existingConv) {
        const ordered = [...existingConv.messages].reverse();
        for (const msg of ordered) {
          historyTurns.push({
            role: msg.role === "assistant" ? "model" : "user",
            text: msg.content.slice(0, 1400),
          });
        }
      } else {
        activeConvId = null;
      }
    }

    // 3. Construct Grounded System Instruction + User Prompt
    const systemInstruction = `You are PrepPlatform AI Tutor — a calm, ultra-sharp master educator for Indian competitive & board exams (${rag.resolvedExamName}).
${buildLanguageInstruction(language)}
${buildModeInstruction(mode, studentAnswer)}

FORMATTING & CLARITY RULES:
- Use clean Markdown headings, bold key terms, and short scannable bullet points (never write giant walls of text).
- Put each algebraic step or equation on its own separate line (or inside $$...$$ display blocks for fractions) so two equations never sit side-by-side on the same line.
- Enclose ALL mathematical expressions cleanly in $...$ (inline) or $$...$$ (display math).`;

    const fullPrompt = `${formatPyqContextBlock(rag.sources)}

STUDENT TARGET EXAM: ${rag.resolvedExamName}
STUDENT MESSAGE:
${effectiveUserPrompt}`;

    const aiResult = await callGeminiText({
      tier: "standard",
      systemInstruction,
      prompt: fullPrompt,
      history: historyTurns,
      temperature: 0.25,
      maxOutputTokens: 4096,
    });

    // 4. Persist Conversation & Messages in PostgreSQL
    if (!activeConvId) {
      const titleBase =
        questionId && rag.sources[0]
          ? `${rag.sources[0].chapter} (${rag.sources[0].year} PYQ)`
          : effectiveUserPrompt.replace(/\s+/g, " ").slice(0, 60);

      const createdConv = await prisma.aiConversation.create({
        data: {
          userId: dbUserId,
          targetExam: rag.resolvedExamName,
          mode,
          language,
          title: titleBase || "AI Tutor Session",
        },
      });
      activeConvId = createdConv.id;
    } else {
      await prisma.aiConversation.update({
        where: { id: activeConvId },
        data: { mode, language, updatedAt: new Date() },
      });
    }

    const compactSources = rag.sources.map((s) => ({
      id: s.id,
      exam: s.exam,
      year: s.year,
      shift: s.shift,
      subject: s.subject,
      chapterId: s.chapterId,
      chapter: s.chapter,
      difficulty: s.difficulty,
      text: s.text.slice(0, 260),
      correctAnswer: s.correctAnswer,
    }));

    await prisma.aiMessage.create({
      data: {
        conversationId: activeConvId,
        role: "user",
        content: effectiveUserPrompt,
        contextSufficient: rag.contextSufficient,
      },
    });

    const assistantMsg = await prisma.aiMessage.create({
      data: {
        conversationId: activeConvId,
        role: "assistant",
        content: aiResult.text,
        sources: compactSources,
        contextSufficient: rag.contextSufficient,
      },
    });

    await recordAiUsage({
      userId: actor.userId,
      endpoint: mode === "EXPLAIN_PYQ" ? "EXPLAIN_PYQ" : "TUTOR",
      model: aiResult.modelUsed,
      inputTokens: aiResult.inputTokens,
      outputTokens: aiResult.outputTokens,
      latencyMs: aiResult.latencyMs,
      status: "SUCCESS",
    });

    const updatedQuota = {
      ...quota,
      usedToday: quota.usedToday + 1,
      remaining: Math.max(0, quota.remaining - 1),
    };

    return NextResponse.json({
      success: true,
      conversationId: activeConvId,
      messageId: assistantMsg.id,
      userPrompt: effectiveUserPrompt,
      answer: aiResult.text,
      sources: compactSources,
      contextSufficient: rag.contextSufficient,
      resolvedExamName: rag.resolvedExamName,
      matchedChapters: rag.matchedChapters,
      quota: updatedQuota,
    });
  } catch (error: any) {
    console.error("[POST /api/ai/tutor] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error?.message || "AI Tutor encountered a temporary issue. Please try again.",
      },
      { status: 500 }
    );
  }
}
