import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "image/gif",
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

async function isAuthorizedAdmin(request: NextRequest): Promise<boolean> {
  const isProduction = process.env.NODE_ENV === "production";
  const isStrict = process.env.STRICT_ADMIN_AUTH === "true";
  const adminSecret = process.env.ADMIN_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const adminKeyHeader = request.headers.get("x-admin-key");

  if (adminSecret && (authHeader === `Bearer ${adminSecret}` || adminKeyHeader === adminSecret)) {
    return true;
  }
  if (!isProduction && !isStrict) {
    return true;
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const adminEmails = process.env.ADMIN_EMAILS
    ? process.env.ADMIN_EMAILS.split(",").map((e) => e.trim().toLowerCase())
    : process.env.ADMIN_EMAIL
    ? [process.env.ADMIN_EMAIL.trim().toLowerCase()]
    : [];

  if (adminEmails.length > 0) {
    const email = user.email?.toLowerCase();
    return Boolean(email && adminEmails.includes(email));
  }
  return true;
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAuthorizedAdmin(request))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!serviceKey || !supabaseUrl) {
      return NextResponse.json(
        { error: "Server missing SUPABASE_SERVICE_ROLE_KEY in environment variables." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const prefix = String(formData.get("prefix") || "diagram").replace(/[^a-zA-Z0-9_-]/g, "");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: `Unsupported file type: ${file.type}` }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File exceeds 5 MB limit" }, { status: 400 });
    }

    const rawExt = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const fileName = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${rawExt}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const adminSupabase = createClient(supabaseUrl, serviceKey);
    const { error } = await adminSupabase.storage
      .from("diagrams")
      .upload(fileName, buffer, { contentType: file.type, upsert: false, cacheControl: "31536000" });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: publicData } = adminSupabase.storage.from("diagrams").getPublicUrl(fileName);
    return NextResponse.json({ success: true, publicUrl: publicData.publicUrl });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Upload failed" }, { status: 500 });
  }
}
