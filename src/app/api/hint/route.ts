import { NextResponse } from "next/server";
import { getOrGenerateQuestionHint } from "@/actions/autoExplanation";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
  try {
    // 0. AUTHENTICATION GATE: Prevent unauthenticated bot abuse of Gemini AI API
    const isProduction = process.env.NODE_ENV === "production";
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const authHeader = req.headers.get("authorization");
    const secret =
      process.env.ADMIN_SECRET ||
      process.env.CRON_SECRET ||
      (!isProduction ? "dev-test-token" : undefined);
    const isTestAuth = Boolean(secret && authHeader === `Bearer ${secret}`);

    if (!user && !isTestAuth) {
      if (isProduction || process.env.STRICT_API_AUTH === "true") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Unauthorized: Active user login required to request AI hints.",
          },
          { status: 401 }
        );
      }
    }

    const { questionId } = await req.json();

    if (!questionId) {
      return NextResponse.json(
        { success: false, error: "questionId is required" },
        { status: 400 }
      );
    }

    const res = await getOrGenerateQuestionHint(questionId);
    return NextResponse.json(res);
  } catch (error: any) {
    console.error("API Hint Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process hint request" },
      { status: 500 }
    );
  }
}
