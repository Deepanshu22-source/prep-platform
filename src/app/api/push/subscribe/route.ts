// ============================================================================
// FILE: src/app/api/push/subscribe/route.ts
// PURPOSE: REST API endpoints for PWA Web Push subscription management.
//          - GET: Returns the public VAPID application server key.
//          - POST: Registers or updates a client PushSubscription.
//          - DELETE: Deactivates an unsubscribed or revoked endpoint.
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getVapidConfig } from "@/lib/sentinel/web-push-formatter";

export async function GET() {
  try {
    const vapid = getVapidConfig();
    return NextResponse.json({
      success: true,
      publicKey: vapid.publicKey,
      isConfigured: vapid.isConfigured,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { endpoint, keys, targetExam, userId, userAgent } = body || {};

    if (!endpoint || typeof endpoint !== "string") {
      return NextResponse.json(
        { success: false, error: "Missing or invalid 'endpoint' parameter." },
        { status: 400 }
      );
    }

    if (!keys || !keys.p256dh || !keys.auth) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid cryptographic 'keys' (p256dh, auth)." },
        { status: 400 }
      );
    }

    // Upsert subscription: if endpoint exists, reactivate and update keys/target
    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        endpoint,
        p256dh: String(keys.p256dh),
        auth: String(keys.auth),
        targetExam: targetExam ? String(targetExam) : null,
        userId: userId ? String(userId) : null,
        userAgent: userAgent ? String(userAgent) : req.headers.get("user-agent") || null,
        isActive: true,
      },
      update: {
        p256dh: String(keys.p256dh),
        auth: String(keys.auth),
        targetExam: targetExam ? String(targetExam) : null,
        userId: userId ? String(userId) : null,
        userAgent: userAgent ? String(userAgent) : req.headers.get("user-agent") || null,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      id: subscription.id,
      endpoint: subscription.endpoint,
      targetExam: subscription.targetExam,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    let endpoint: string | null = null;

    // Check query parameter
    const url = new URL(req.url);
    endpoint = url.searchParams.get("endpoint");

    // If not in query, check body
    if (!endpoint) {
      try {
        const body = await req.json();
        endpoint = body?.endpoint || null;
      } catch {
        // Body may be empty
      }
    }

    if (!endpoint) {
      return NextResponse.json(
        { success: false, error: "Missing 'endpoint' parameter to deactivate." },
        { status: 400 }
      );
    }

    await prisma.pushSubscription.updateMany({
      where: { endpoint },
      data: { isActive: false },
    });

    return NextResponse.json({
      success: true,
      message: "Push subscription successfully deactivated.",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}
