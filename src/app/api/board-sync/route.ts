import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Serverless-safe sync store backed by PostgreSQL (BackgroundJob table)
// so phone-to-laptop QR uploads work across isolated Vercel Lambda instances.
interface SyncPayload {
  imageUrl?: string;
  studentNotes?: string;
  bulkImages?: string[];
  uploadedAt: number;
}

const SYNC_JOB_TYPE = "BOARD_SYNC";
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionToken, questionId, imageUrl, studentNotes, bulkImages } = body;

    if (!sessionToken || !questionId) {
      return NextResponse.json(
        { error: "Missing sessionToken or questionId" },
        { status: 400 }
      );
    }

    const key = `${String(sessionToken).slice(0, 128)}:${String(questionId).slice(0, 128)}`;

    // Opportunistically prune stale QR sync rows (>6h old) to protect the 500MB DB quota
    await prisma.backgroundJob
      .deleteMany({
        where: {
          type: SYNC_JOB_TYPE,
          updatedAt: { lt: new Date(Date.now() - SIX_HOURS_MS) },
        },
      })
      .catch(() => {});

    const existingRow = await prisma.backgroundJob.findFirst({
      where: { type: SYNC_JOB_TYPE, message: key },
      orderBy: { updatedAt: "desc" },
    });

    const prevPayload =
      existingRow?.result && typeof existingRow.result === "object"
        ? (existingRow.result as unknown as SyncPayload)
        : ({ uploadedAt: Date.now() } as SyncPayload);

    const nextPayload: SyncPayload = {
      imageUrl: imageUrl || prevPayload.imageUrl,
      studentNotes:
        studentNotes !== undefined ? studentNotes : prevPayload.studentNotes,
      bulkImages: bulkImages || prevPayload.bulkImages,
      uploadedAt: Date.now(),
    };

    if (existingRow) {
      await prisma.backgroundJob.update({
        where: { id: existingRow.id },
        data: {
          status: "COMPLETED",
          progress: 100,
          result: nextPayload as any,
        },
      });
    } else {
      await prisma.backgroundJob.create({
        data: {
          type: SYNC_JOB_TYPE,
          status: "COMPLETED",
          progress: 100,
          message: key,
          result: nextPayload as any,
        },
      });
    }

    return NextResponse.json({ success: true, key });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Sync failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionToken = searchParams.get("sessionToken");
    const questionId = searchParams.get("questionId");

    if (!sessionToken || !questionId) {
      return NextResponse.json(
        { error: "Missing sessionToken or questionId" },
        { status: 400 }
      );
    }

    const key = `${String(sessionToken).slice(0, 128)}:${String(questionId).slice(0, 128)}`;
    const row = await prisma.backgroundJob.findFirst({
      where: {
        type: SYNC_JOB_TYPE,
        message: key,
        updatedAt: { gte: new Date(Date.now() - SIX_HOURS_MS) },
      },
      orderBy: { updatedAt: "desc" },
    });

    if (!row || !row.result || typeof row.result !== "object") {
      return NextResponse.json({ uploaded: false });
    }

    const data = row.result as unknown as SyncPayload;
    return NextResponse.json({
      uploaded: Boolean(
        data.imageUrl ||
          data.studentNotes ||
          (data.bulkImages && data.bulkImages.length > 0)
      ),
      imageUrl: data.imageUrl || null,
      studentNotes: data.studentNotes || null,
      bulkImages: data.bulkImages || [],
      uploadedAt: data.uploadedAt || row.updatedAt.getTime(),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Poll failed" },
      { status: 500 }
    );
  }
}
