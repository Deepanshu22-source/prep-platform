import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// const prisma = new PrismaClient();

export async function POST(req: Request) {
  try {
    const { id, name, age } = await req.json();
    
    if (!id) return NextResponse.json({ error: "Missing user ID" }, { status: 400 });

    const updatedUser = await prisma.user.upsert({
      where: { id: id },
      update: { name: name || undefined },
      create: { id: id, email: `${id}@temp.com`, name: name || "Student" }
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
