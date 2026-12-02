import { NextResponse } from "next/server";
import { getOrGenerateQuestionHint } from "@/actions/autoExplanation";
import { prisma } from "@/lib/prisma";
import { checkAiQuota, resolveAiActor } from "@/lib/ai/usageGuard";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { questionId, guestId } = body;

    if (!questionId) {
      return NextResponse.json(
        { success: false, error: "questionId is required" },
        { status: 400 }
      );
    }

    // 1. Check if hint is already cached in PostgreSQL (0 LLM cost — always allowed for both guests & signed-in users!)
    const existing = await prisma.question.findUnique({
      where: { id: String(questionId) },
      select: { aiExplanation: true },
    });
    const hasCachedHint = Boolean((existing?.aiExplanation as any)?.hint);

    // 2. If generating a brand-new hint via Gemini, enforce per-actor daily AI quota (works for both guests & users)
    let actorUserId: string | undefined;
    if (!hasCachedHint) {
      const actor = await resolveAiActor(req, guestId || null);
      actorUserId = actor.userId;
      const quota = await checkAiQuota(actor);
      if (!quota.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: "Daily AI hint quota reached. Resets within 24 hours.",
            quota,
          },
          { status: 429 }
        );
      }
    }

    const res = await getOrGenerateQuestionHint(String(questionId), false, actorUserId);
    return NextResponse.json(res);
  } catch (error: any) {
    console.error("API Hint Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process hint request" },
      { status: 500 }
    );
  }
}
