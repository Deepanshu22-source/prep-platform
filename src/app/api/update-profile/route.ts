import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, name, age } = await req.json();
    if (id && id !== user.id) {
      return NextResponse.json({ error: "Forbidden: User ID mismatch" }, { status: 403 });
    }

    const parsedAge = age !== undefined && age !== null && age !== "" ? parseInt(String(age), 10) : undefined;

    const updatedUser = await prisma.user.upsert({
      where: { id: user.id },
      update: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(parsedAge && !isNaN(parsedAge) ? { age: parsedAge } : {}),
      },
      create: {
        id: user.id,
        email: user.email || `${user.id}@prepplatform.in`,
        name: name ? String(name).trim() : "Aspirant",
        ...(parsedAge && !isNaN(parsedAge) ? { age: parsedAge } : {}),
      },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
