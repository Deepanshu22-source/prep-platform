// ============================================================================
// FILE: src/app/api/revalidate/route.ts
// PURPOSE: Authenticated on-demand Next.js ISR edge revalidation webhook endpoint.
//          Used by Cloudflare, Vercel, Sentinel background workers, and admin desk.
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";

const DEV_TEST_SECRET = "prepplatform-edge-revalidate-secret-2026";

function isAuthorized(req: NextRequest): boolean {
  const isProduction = process.env.NODE_ENV === "production";
  const configuredSecret = process.env.REVALIDATION_SECRET;

  if (isProduction && !configuredSecret) {
    console.error("[RevalidateRoute] Security Alert: REVALIDATION_SECRET must be configured in production environment.");
    return false;
  }

  const expectedSecret = configuredSecret || (!isProduction ? DEV_TEST_SECRET : undefined);
  if (!expectedSecret) {
    return false;
  }

  const searchParams = req.nextUrl.searchParams;
  const secretFromParam = searchParams.get("secret");

  if (secretFromParam && secretFromParam === expectedSecret) {
    return true;
  }

  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token === expectedSecret) {
      return true;
    }
  }

  return false;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json(
      { success: false, error: "Invalid or missing revalidation secret token." },
      { status: 401 }
    );
  }

  const searchParams = req.nextUrl.searchParams;
  const path = searchParams.get("path");
  const tag = searchParams.get("tag");

  const revalidatedPaths: string[] = [];
  const revalidatedTags: string[] = [];

  if (path) {
    try {
      revalidatePath(path);
      revalidatedPaths.push(path);
    } catch (err: unknown) {
      console.warn(`[RevalidateRoute] Error revalidating path "${path}":`, err);
    }
  }

  if (tag) {
    try {
      revalidateTag(tag, { expire: 0 });
      revalidatedTags.push(tag);
    } catch (err: unknown) {
      console.warn(`[RevalidateRoute] Error revalidating tag "${tag}":`, err);
    }
  }

  if (!path && !tag) {
    // Default fallback: revalidate home and updates
    revalidatePath("/");
    revalidatePath("/updates");
    revalidatedPaths.push("/", "/updates");
  }

  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    paths: revalidatedPaths,
    tags: revalidatedTags
  });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json(
      { success: false, error: "Invalid or missing revalidation secret token." },
      { status: 401 }
    );
  }

  let body: { path?: string; paths?: string[]; tag?: string; tags?: string[] } = {};
  try {
    body = await req.json();
  } catch {
    // Body is optional or empty
  }

  const paths = body.paths || (body.path ? [body.path] : []);
  const tags = body.tags || (body.tag ? [body.tag] : []);

  const revalidatedPaths: string[] = [];
  const revalidatedTags: string[] = [];

  for (const p of paths) {
    try {
      revalidatePath(p);
      revalidatedPaths.push(p);
    } catch (err: unknown) {
      console.warn(`[RevalidateRoute] Error revalidating path "${p}":`, err);
    }
  }

  for (const t of tags) {
    try {
      revalidateTag(t, { expire: 0 });
      revalidatedTags.push(t);
    } catch (err: unknown) {
      console.warn(`[RevalidateRoute] Error revalidating tag "${t}":`, err);
    }
  }

  if (revalidatedPaths.length === 0 && revalidatedTags.length === 0) {
    revalidatePath("/");
    revalidatePath("/updates");
    revalidatedPaths.push("/", "/updates");
  }

  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    paths: revalidatedPaths,
    tags: revalidatedTags
  });
}
