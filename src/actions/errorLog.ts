"use server";

import { prisma } from "@/lib/prisma";

export async function getErrorLog(userId: string) {
  try {
    // We want to find all telemetry logs for this user where they got it wrong or marked it for review.
    // Since they might have attempted the same question multiple times, we want distinct questions.
    // A simple way is to find all telemetry matching the criteria, then group by question.
    
    const problemLogs = await prisma.telemetry.findMany({
      where: {
        attempt: { userId: userId },
        OR: [
          { isCorrect: false, studentAnswer: { not: null } }, // Incorrect attempts
          { isMarkedReview: true } // Bookmarked / Marked for Review
        ]
      },
      orderBy: { attempt: { createdAt: 'desc' } },
      include: {
        attempt: {
          select: { createdAt: true }
        },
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
    });

    // Deduplicate by questionId so we only show each unique question once in the error log
    const uniqueQuestionsMap = new Map();
    for (const log of problemLogs) {
      if (!uniqueQuestionsMap.has(log.questionId)) {
        uniqueQuestionsMap.set(log.questionId, log);
      }
    }

    const uniqueErrors = Array.from(uniqueQuestionsMap.values());

    return { success: true, data: uniqueErrors };

  } catch (error) {
    console.error("Error Log Fetch Error:", error);
    return { success: false, error: "Failed to fetch error log" };
  }
}
