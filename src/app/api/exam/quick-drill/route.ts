import { NextRequest, NextResponse } from "next/server";
import { generateCustomExamAction } from "@/actions/customTest";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const exam = searchParams.get("exam") || "SSC CGL (Tier 1)";
    const chaptersParam = searchParams.get("chapters") || "";
    const chapterIds = chaptersParam
      ? chaptersParam.split(",").filter(Boolean)
      : undefined;
    const yearsParam = searchParams.get("years") || "";
    const years = yearsParam
      ? yearsParam
          .split(",")
          .map((n) => parseInt(n, 10))
          .filter((n) => !isNaN(n))
      : undefined;
    const difficulty = (searchParams.get("difficulty") || "ALL") as
      | "EASY"
      | "MEDIUM"
      | "HARD"
      | "ALL";
    const count = Math.max(
      5,
      Math.min(100, parseInt(searchParams.get("count") || "10", 10) || 10)
    );
    const submode =
      searchParams.get("submode") === "exam" ? "exam" : ("drill" as const);

    const result = await generateCustomExamAction({
      examPhaseName: exam,
      chapterIds,
      years,
      difficulty,
      questionCount: count,
      mode: submode,
    });

    return NextResponse.json(result, {
      status: result.success ? 200 : 404,
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Failed to load quick practice drill",
        questions: [],
        examName: "",
      },
      { status: 500 }
    );
  }
}
