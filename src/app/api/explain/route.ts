import { NextResponse } from "next/server";
import { getOrGenerateQuestionExplanation } from "@/actions/autoExplanation";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const authHeader = req.headers.get("authorization");
    const secret = process.env.ADMIN_SECRET || process.env.CRON_SECRET || (!isProduction ? "dev-test-token" : undefined);
    const isTestAuth = Boolean(secret && authHeader === `Bearer ${secret}`);

    const { questionId, force } = await req.json();

    if (!questionId) {
      return NextResponse.json(
        { success: false, error: "questionId is required" },
        { status: 400 }
      );
    }

    // Force regeneration requires an authenticated user or admin token
    if (Boolean(force) && !user && !isTestAuth && (isProduction || process.env.STRICT_API_AUTH === "true")) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized: Login required to force-regenerate AI explanations.",
        },
        { status: 401 }
      );
    }

    const res = await getOrGenerateQuestionExplanation(questionId, Boolean(force));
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
