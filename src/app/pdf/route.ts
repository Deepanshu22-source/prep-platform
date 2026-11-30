import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const chapter = searchParams.get("chapter") || searchParams.get("title") || "Sexual_Reproduction_in_Flowering_Plants";
  const scope = searchParams.get("scope") === "unique" ? "Unique_Questions" : "All_Questions";
  const cleanName = chapter
    .replace(/\s+Practice$/i, "")
    .replace(/^CBSE\s+Class\s+12\s+Biology\s*[-–:]\s*/i, "")
    .replace(/\s*\(\d{4}[-–]\d{4}\)$/i, "")
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  const fileName = `${cleanName || "Sexual_Reproduction_in_Flowering_Plants"}_${scope}_CBSE_Class12_PYQs.pdf`;
  return NextResponse.redirect(new URL(`/downloads/${fileName}`, request.url));
}
