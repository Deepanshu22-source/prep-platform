"use server";

import { prisma } from "@/lib/prisma";

export async function getLatestAttempt(userId: string) {
  try {
    const attempt = await prisma.attempt.findFirst({
      where: { userId: userId },
      orderBy: { createdAt: "desc" },
      include: {
        telemetry: {
          include: {
            question: {
              include: {
                chapter: {
                  include: {
                    subject: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!attempt) return { error: "No attempts found" };

    return { attempt };
  } catch (error) {
    console.error("Results Fetch Error:", error);
    return { error: "Failed to fetch results" };
  }
}
