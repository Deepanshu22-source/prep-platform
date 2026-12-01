import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAiActor } from "@/lib/ai/usageGuard";

const VALID_FEEDBACK = new Set([
  "HELPFUL",
  "INCORRECT",
  "POOR",
  "IRRELEVANT",
  "WRONG_LANGUAGE",
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messageId = String(body.messageId || "").trim();
    const feedback = String(body.feedback || "").trim().toUpperCase();
    const guestId = body.guestId ? String(body.guestId).trim() : undefined;

    if (!messageId || !VALID_FEEDBACK.has(feedback)) {
      return NextResponse.json(
        { success: false, error: "Invalid feedback payload." },
        { status: 400 }
      );
    }

    const actor = await resolveAiActor(req, guestId);

    const msg = await prisma.aiMessage.findUnique({
      where: { id: messageId },
      include: { conversation: { select: { userId: true } } },
    });

    if (!msg || msg.conversation.userId !== actor.userId) {
      return NextResponse.json(
        { success: false, error: "Message not found." },
        { status: 404 }
      );
    }

    await prisma.aiMessage.update({
      where: { id: messageId },
      data: { feedback },
    });

    return NextResponse.json({ success: true, feedback });
  } catch (error) {
    console.error("[POST /api/ai/feedback] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save feedback." },
      { status: 500 }
    );
  }
}
