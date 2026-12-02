import { NextResponse } from "next/server";
import { getOrGenerateQuestionExplanation } from "@/actions/autoExplanation";
import { checkAiQuota, resolveAiActor } from "@/lib/ai/usageGuard";

export async function POST(req: Request) {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const authHeader = req.headers.get("authorization");
    const secret = process.env.ADMIN_SECRET || process.env.CRON_SECRET || (!isProduction ? "dev-test-token" : undefined);
    const isTestAuth = Boolean(secret && authHeader === `Bearer ${secret}`);

    const body = await req.json().catch(() => ({}));
    const { questionId, force, guestId } = body;

    if (!questionId) {
      return NextResponse.json(
        { success: false, error: "questionId is required" },
        { status: 400 }
      );
    }

    const actor = await resolveAiActor(req, guestId || null);

    // Force regeneration checks daily rolling AI quota so users can heal broken solutions safely without unlimited API drain
    if (Boolean(force) && !isTestAuth) {
      const quota = await checkAiQuota(actor);
      if (!quota.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Daily AI limit reached (${quota.dailyLimit}/day). Sign in or try again tomorrow.`,
          },
          { status: 429 }
        );
      }
    }

    const res = await getOrGenerateQuestionExplanation(questionId, Boolean(force), actor.userId, true);
    if (res.success && res.explanation) {
      return NextResponse.json({
        success: true,
        data: res.explanation,
        source: res.source,
      });
    }

    return NextResponse.json(
      { success: false, error: res.error || "Failed to generate explanation" },
      { status: 500 }
    );
  } catch (error: any) {
    console.error("AI Explanation API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate explanation" },
      { status: 500 }
    );
  }
}
