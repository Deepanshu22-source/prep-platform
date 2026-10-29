"use server";

import { prisma } from "@/lib/prisma";

export async function getDashboardStats(userId: string, targetExam: string) {
  try {
    // 1. Fetch all attempts for this user (for the specific target exam)
    const attempts = await prisma.attempt.findMany({
      where: { 
        userId: userId,
        // We do a loose match in case the examName was saved as "SSC CGL - Mock Test"
        examName: { contains: targetExam } 
      },
      orderBy: { createdAt: 'desc' },
      include: {
        telemetry: {
          include: {
            question: {
              include: { chapter: { include: { subject: true } } }
            }
          }
        }
      }
    });

    if (attempts.length === 0) {
      return { success: true, data: null }; // No data yet
    }

    // 2. Calculate aggregations
    let totalQuestions = 0;
    let correctAnswers = 0;
    
    for (const attempt of attempts) {
      totalQuestions += attempt.telemetry.length;
      correctAnswers += attempt.telemetry.filter(t => t.isCorrect).length;
    }

    const rawAccuracy = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    
    // AI Prediction Mock logic (based on accuracy)
    const aiPrediction = totalQuestions > 0 ? Math.min(99, Math.round((rawAccuracy * 0.85) + 10)) : 0;

    // 3. Up Next Logic (Find the subject/chapter of their most recent test)
    const latestAttempt = attempts[0];
    let upNextSubject = "General";
    let upNextChapter = "Mixed Practice";
    
    if (latestAttempt.telemetry.length > 0 && latestAttempt.telemetry[0].question?.chapter) {
      upNextSubject = latestAttempt.telemetry[0].question.chapter.subject?.name || upNextSubject;
      upNextChapter = latestAttempt.telemetry[0].question.chapter.name || upNextChapter;
    }

    // 4. Recent Activity (Format the last 5 attempts)
    const recentActivity = attempts.slice(0, 5).map(att => {
      const attTotal = att.telemetry.length;
      const attCorrect = att.telemetry.filter(t => t.isCorrect).length;
      const attAccuracy = attTotal > 0 ? Math.round((attCorrect / attTotal) * 100) : 0;
      
      return {
        id: att.id,
        name: att.examName,
        accuracy: attAccuracy,
        date: att.createdAt
      };
    });

    return {
      success: true,
      data: {
        totalAttempts: attempts.length,
        accuracy: rawAccuracy,
        totalQuestions: totalQuestions,
        probability: aiPrediction,
        upNext: {
          subject: upNextSubject,
          chapter: upNextChapter
        },
        recentScores: recentActivity
      }
    };

  } catch (error) {
    console.error("Dashboard Stats Error:", error);
    return { success: false, error: "Failed to load dashboard data." };
  }
}
