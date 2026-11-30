import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const chapter =
    searchParams.get("chapter") ||
    searchParams.get("title") ||
    "Sexual Reproduction in Flowering Plants";
  const scope = searchParams.get("scope") === "unique" ? "unique" : "all";
  const exam = searchParams.get("exam") || "CBSE Class 12th Board (Science)";

  const printUrl = new URL("/exam/print", request.url);
  printUrl.searchParams.set("exam", exam);
  printUrl.searchParams.set("title", chapter);
  printUrl.searchParams.set("scope", scope);
  printUrl.searchParams.set("count", "all");

  return NextResponse.redirect(printUrl);
}
