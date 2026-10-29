// ============================================================================
// FILE: src/app/api/updates/[id]/check-roll/route.ts
// PURPOSE: REST API endpoint for Roll Number qualification checks.
//          Supports GET (?roll=...) and POST ({ rollNumber: ... }).
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchRollNumberInExamUpdate } from "@/lib/sentinel/roll-number-indexer";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const url = new URL(req.url);
    const rollQuery = url.searchParams.get("roll") || url.searchParams.get("rollNumber") || "";

    if (!rollQuery) {
      return NextResponse.json(
        { error: "Query parameter 'roll' is required." },
        { status: 400 }
      );
    }

    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return NextResponse.json(
        { error: "Exam update not found." },
        { status: 404 }
      );
    }

    const result = searchRollNumberInExamUpdate(update, rollQuery);
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await req.json();
    const rollQuery = String(body.rollNumber || body.roll || "");

    if (!rollQuery) {
      return NextResponse.json(
        { error: "Field 'rollNumber' is required in request body." },
        { status: 400 }
      );
    }

    const update = await prisma.examUpdate.findUnique({
      where: { id }
    });

    if (!update) {
      return NextResponse.json(
        { error: "Exam update not found." },
        { status: 404 }
      );
    }

    const result = searchRollNumberInExamUpdate(update, rollQuery);
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
