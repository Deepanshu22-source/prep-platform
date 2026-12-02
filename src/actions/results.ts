"use server";

import { prisma } from "@/lib/prisma";

export async function getLatestAttempt(userId?: string, attemptId?: string) {
  try {
    let whereClause: any = {};
    if (attemptId) {
      whereClause = { id: attemptId };
    } else if (userId) {
      whereClause = { userId: userId };
    } else {
      return { error: "No attempts found" };
    }

    const attempt = await prisma.attempt.findFirst({
      where: whereClause,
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
