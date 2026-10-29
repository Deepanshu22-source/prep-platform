import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const job = await prisma.backgroundJob.findUnique({
      where: { id: resolvedParams.id }
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, job });
  } catch (error: any) {
    console.error("Job Fetch Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
