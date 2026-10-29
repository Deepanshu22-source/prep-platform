import { NextRequest, NextResponse } from "next/server";

// In-memory sync store for live QR code phone-to-laptop bridging
// Key format: `${sessionToken}:${questionId}`
interface SyncPayload {
  imageUrl?: string;
  studentNotes?: string;
  bulkImages?: string[];
  uploadedAt: number;
}

// Global cache object across route calls within the Node process
const globalSyncStore = new Map<string, SyncPayload>();

// Periodic cleanup of sessions older than 4 hours
setInterval(() => {
  const fourHoursAgo = Date.now() - 4 * 60 * 60 * 1000;
  for (const [key, val] of globalSyncStore.entries()) {
    if (val.uploadedAt < fourHoursAgo) {
      globalSyncStore.delete(key);
    }
  }
}, 30 * 60 * 1000);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionToken, questionId, imageUrl, studentNotes, bulkImages } = body;

    if (!sessionToken || !questionId) {
      return NextResponse.json({ error: "Missing sessionToken or questionId" }, { status: 400 });
    }

    const key = `${sessionToken}:${questionId}`;
    const existing = globalSyncStore.get(key) || { uploadedAt: Date.now() };

    globalSyncStore.set(key, {
      ...existing,
      imageUrl: imageUrl || existing.imageUrl,
      studentNotes: studentNotes !== undefined ? studentNotes : existing.studentNotes,
      bulkImages: bulkImages || existing.bulkImages,
      uploadedAt: Date.now(),
    });

    return NextResponse.json({ success: true, key });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Sync failed" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionToken = searchParams.get("sessionToken");
    const questionId = searchParams.get("questionId");

    if (!sessionToken || !questionId) {
      return NextResponse.json({ error: "Missing sessionToken or questionId" }, { status: 400 });
    }

    const key = `${sessionToken}:${questionId}`;
    const data = globalSyncStore.get(key);

    if (!data) {
      return NextResponse.json({ uploaded: false });
    }

    return NextResponse.json({
      uploaded: Boolean(data.imageUrl || data.studentNotes || (data.bulkImages && data.bulkImages.length > 0)),
      imageUrl: data.imageUrl || null,
      studentNotes: data.studentNotes || null,
      bulkImages: data.bulkImages || [],
      uploadedAt: data.uploadedAt,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Poll failed" }, { status: 500 });
  }
}
