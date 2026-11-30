"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/utils/supabase/server";
import { verifyAdminSession } from "@/utils/auth";
import { revalidatePath } from "next/cache";

// Initialize Gemini client (uses GEMINI_API_KEY from environment)
function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function safeRevalidate(paths: string[]) {
  try {
    for (const p of paths) {
      revalidatePath(p);
    }
  } catch {
    // Safely ignore when called outside Next.js request stores
  }
}

export type IssueType =
  | "WRONG_ANSWER_KEY"
  | "WRONG_CHAPTER"
  | "TYPO_FORMATTING"
  | "DIAGRAM_ISSUE"
  | "OUT_OF_SYLLABUS"
  | "OTHER";

export interface SubmitReportInput {
  questionId: string;
  issueType: IssueType;
  description?: string;
  suggestedAnswer?: string;
  userId?: string;
}

export interface ResolveReportInput {
  reportId: string;
  decision: "RESOLVE_AND_REWARD" | "REJECT";
  updatedCorrectAnswer?: string;
  updatedChapterId?: string;
  adminNotes?: string;
}

/**
 * 1. STUDENT ACTION: Submit a question report with crowdsourced bug bounty
 */
export async function submitQuestionReportAction(input: SubmitReportInput) {
  try {
    const { questionId, issueType, description, suggestedAnswer, userId } = input;

    if (!questionId) {
      return { success: false, error: "Question ID is required" };
    }

    // Identify user: from input or from Supabase auth session
    let effectiveUserId: string | null = userId || null;
    if (!effectiveUserId) {
      try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id) {
          // Check if user exists in Prisma db, or find by email
          const dbUser = await prisma.user.findFirst({
            where: {
              OR: [{ id: user.id }, { email: user.email || "" }]
            },
            select: { id: true }
          });
          if (dbUser) {
            effectiveUserId = dbUser.id;
          }
        }
      } catch (authErr) {
        console.warn("Could not retrieve active auth user for report:", authErr);
      }
    }

    // Verify question exists (with full ExamPhase taxonomy if WRONG_CHAPTER audit is needed)
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        examPhase: {
          select: {
            name: true,
            subjects: {
              select: {
                name: true,
                chapters: { select: { name: true } }
              }
            }
          }
        },
        subject: { select: { name: true } },
        chapter: { select: { name: true } }
      }
    });

    if (!question) {
      return { success: false, error: "Question not found" };
    }

    // Check if duplicate pending report exists from same user
    if (effectiveUserId) {
      const existingReport = await prisma.questionReport.findFirst({
        where: {
          questionId,
          userId: effectiveUserId,
          status: "PENDING"
        }
      });
      if (existingReport) {
        return {
          success: true,
          reportId: existingReport.id,
          message: "You have already submitted a pending report for this question. Our team and AI are auditing it!",
          alreadyReported: true
        };
      }
    }

    // Insert Report in PENDING state
    const report = await prisma.questionReport.create({
      data: {
        questionId,
        userId: effectiveUserId,
        issueType,
        description: description?.trim() || null,
        suggestedAnswer: suggestedAnswer?.trim() || null,
        status: "PENDING"
      }
    });

    // Run AI Consistency & Answer Key Verification Audit (Gemini)
    let aiVerdict = "NEEDS_MANUAL_REVIEW";
    let aiReasoning = "Automated consistency audit queued for administrative review.";

    try {
      const validChapterNames = new Set<string>(
        (question.examPhase?.subjects || []).flatMap(s => s.chapters.map(c => c.name))
      );
      const syllabusBlock = (question.examPhase?.subjects || [])
        .map(s => `- ${s.name}: ${s.chapters.map(c => c.name).join(", ")}`)
        .join("\n");

      const prompt = issueType === "WRONG_CHAPTER"
        ? `
You are the Chief Syllabus Auditor for Indian Competitive Examinations (SSC, Railways RRB, Banking, UPSC, NEET, JEE).
An examinee reported that the following question is placed in the WRONG Chapter/Topic:

=== CURRENT TAXONOMY ===
Exam: ${question.examPhase?.name || "Competitive Exam"}
Current Subject: ${question.subject?.name || "General"}
Current Chapter: ${question.chapter?.name || "General"}

=== AVAILABLE SYLLABUS CHAPTERS IN THIS EXAM ===
${syllabusBlock || "None listed"}

=== QUESTION CONTENT ===
Passage: ${question.passage || "None"}
Question Text: ${question.text}
Option A: ${question.optA || "N/A"}
Option B: ${question.optB || "N/A"}
Option C: ${question.optC || "N/A"}
Option D: ${question.optD || "N/A"}

=== STUDENT'S REPORT ===
Student's Suggested Chapter: "${suggestedAnswer || "None"}"
Student's Note: "${description || "Belongs to another chapter"}"

=== YOUR TASK ===
1. Identify the PRIMARY chapter/concept tested by this question.
2. Check if Current Chapter ("${question.chapter?.name || "General"}") is wrong and another exact chapter from the syllabus list fits much better.
3. Classify the verdict strictly:
   - "CONFIRMED_ERROR": Current Chapter is clearly wrong; pick exact "recommendedChapter" from the syllabus list above.
   - "LIKELY_VALID": Current Chapter is already accurate.
   - "NEEDS_MANUAL_REVIEW": Borderline / spans multiple chapters.

Return strict JSON:
{
  "verdict": "CONFIRMED_ERROR" | "LIKELY_VALID" | "NEEDS_MANUAL_REVIEW",
  "reasoning": "2 concise sentences explaining why this question belongs to that chapter.",
  "recommendedChapter": "Exact chapter name from the syllabus list above, or current chapter if valid",
  "confidenceScore": 0.95
}
`
        : `
You are the Chief Academic Auditor for Indian Competitive Examinations (SSC, UPSC, Banking, NEET, JEE).
An examinee has flagged a potential error on the following question:

=== QUESTION METADATA ===
Exam: ${question.examPhase?.name || "Competitive Exam"}
Subject: ${question.subject?.name || "General"}
Chapter: ${question.chapter?.name || "General"}
Question Type: ${question.type}

=== QUESTION CONTENT ===
Passage: ${question.passage || "None"}
Question Text: ${question.text}
Option A: ${question.optA || "N/A"}
Option B: ${question.optB || "N/A"}
Option C: ${question.optC || "N/A"}
Option D: ${question.optD || "N/A"}
Option E: ${question.optE || "N/A"}

Current Official Stored Answer Key: "${question.correctAnswer}"

=== STUDENT'S REPORT ===
Reported Issue Category: "${issueType}"
Student's Stated Concern / Reason: "${description || "Disputed answer key"}"
Student's Suggested Correct Answer: "${suggestedAnswer || "None"}"

=== YOUR TASK ===
1. Independently solve this exact question step-by-step.
2. Verify if the "Current Official Stored Answer Key" is mathematically, scientifically, or grammatically correct.
3. Compare the true answer against the Official Key and the Student's Suggested Answer.
4. Classify the verdict into one of three strict categories:
   - "CONFIRMED_ERROR": The stored answer key is unequivocally WRONG, or there is a fatal typo making the question invalid.
   - "LIKELY_VALID": The stored answer key is completely CORRECT and valid; the student is mistaken.
   - "NEEDS_MANUAL_REVIEW": Ambiguity exists, key is open to multiple interpretations, or specialized human judgement is required.

Return a strict JSON object with this exact shape:
{
  "verdict": "CONFIRMED_ERROR" | "LIKELY_VALID" | "NEEDS_MANUAL_REVIEW",
  "reasoning": "2-3 concise sentences explaining the mathematical / factual proof.",
  "correctAnswerFound": "The single definite correct option letter (A, B, C, D) or exact numerical value.",
  "confidenceScore": 0.95
}
`;

      const ai = getGeminiClient();
      let geminiResponse;
      try {
        geminiResponse = await ai.models.generateContent({
          model: "gemini-flash-latest",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: {
            responseMimeType: "application/json"
          }
        });
      } catch {
        geminiResponse = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: {
            responseMimeType: "application/json"
          }
        });
      }

      const rawText = (geminiResponse.text || "{}").trim();
      const cleanedText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const auditResult = JSON.parse(cleanedText);

      if (auditResult?.verdict) {
        aiVerdict = auditResult.verdict;
        aiReasoning = auditResult.reasoning || aiReasoning;
      }

      const updateReportData: { aiVerdict: string; aiReasoning: string; suggestedAnswer?: string } = {
        aiVerdict,
        aiReasoning
      };

      if (
        issueType === "WRONG_CHAPTER" &&
        !suggestedAnswer?.trim() &&
        typeof auditResult?.recommendedChapter === "string" &&
        validChapterNames.has(auditResult.recommendedChapter.trim())
      ) {
        updateReportData.suggestedAnswer = auditResult.recommendedChapter.trim();
      }

      // Update report with AI audit findings
      await prisma.questionReport.update({
        where: { id: report.id },
        data: updateReportData
      });
    } catch (auditErr: any) {
      console.warn("AI Consistency check encountered an error, falling back to manual review:", auditErr?.message);
    }

    return {
      success: true,
      reportId: report.id,
      aiVerdict,
      message: "Report submitted successfully! If verified by our audit team, 50 coins will be automatically credited to your wallet."
    };
  } catch (error: any) {
    console.error("Failed to submit question report:", error);
    return { success: false, error: error.message || "Failed to submit report" };
  }
}

/**
 * 2. ADMIN ACTION: Fetch moderation queue of question reports
 */
export async function getQuestionReportsAction(params?: {
  status?: string;
  issueType?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.isAdmin) {
      return { success: false, error: adminCheck.error || "Admin access required" };
    }

    const statusFilter = params?.status && params.status !== "ALL" ? params.status : undefined;
    const issueTypeFilter = params?.issueType && params.issueType !== "ALL" ? params.issueType : undefined;
    const page = Math.max(1, params?.page || 1);
    const limit = Math.min(50, Math.max(1, params?.limit || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = {};
    if (statusFilter) whereClause.status = statusFilter;
    if (issueTypeFilter) whereClause.issueType = issueTypeFilter;

    const [reports, totalCount, pendingCount, confirmedErrorCount, resolvedCount, totalRewardedStats] = await Promise.all([
      prisma.questionReport.findMany({
        where: whereClause,
        orderBy: [
          { status: "asc" }, // PENDING first
          { createdAt: "desc" }
        ],
        skip,
        take: limit,
        include: {
          question: {
            include: {
              examPhase: { select: { name: true } },
              subject: { select: { name: true } },
              chapter: { select: { name: true } }
            }
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              walletCoins: true
            }
          }
        }
      }),
      prisma.questionReport.count({ where: whereClause }),
      prisma.questionReport.count({ where: { status: "PENDING" } }),
      prisma.questionReport.count({ where: { status: "PENDING", aiVerdict: "CONFIRMED_ERROR" } }),
      prisma.questionReport.count({ where: { status: "RESOLVED" } }),
      prisma.questionReport.aggregate({
        _sum: { rewardCoins: true }
      })
    ]);

    const phaseIds = Array.from(
      new Set(reports.map(r => r.question?.examPhaseId).filter((id): id is string => Boolean(id)))
    );
    const chaptersByPhase: Record<
      string,
      Array<{ id: string; name: string; subjectId: string; subjectName: string }>
    > = {};

    if (phaseIds.length > 0) {
      const phasesWithSyllabus = await prisma.examPhase.findMany({
        where: { id: { in: phaseIds } },
        select: {
          id: true,
          subjects: {
            select: {
              id: true,
              name: true,
              chapters: {
                select: { id: true, name: true },
                orderBy: { name: "asc" }
              }
            }
          }
        }
      });
      for (const ph of phasesWithSyllabus) {
        chaptersByPhase[ph.id] = ph.subjects.flatMap(sub =>
          sub.chapters.map(ch => ({
            id: ch.id,
            name: ch.name,
            subjectId: sub.id,
            subjectName: sub.name
          }))
        );
      }
    }

    return {
      success: true,
      data: reports,
      chaptersByPhase,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit)
      },
      stats: {
        pendingCount,
        confirmedErrorCount,
        resolvedCount,
        totalCoinsAwarded: totalRewardedStats._sum.rewardCoins || 0
      }
    };
  } catch (error: any) {
    console.error("Failed to fetch question reports:", error);
    return { success: false, error: error.message || "Failed to load reports queue" };
  }
}

/**
 * 3. ADMIN ACTION: Resolve or Reject a Report with 1-click answer key or chapter hotfix and coin award
 */
export async function resolveQuestionReportAction(input: ResolveReportInput) {
  try {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.isAdmin) {
      return { success: false, error: adminCheck.error || "Admin access required" };
    }

    const { reportId, decision, updatedCorrectAnswer, updatedChapterId, adminNotes } = input;

    const report = await prisma.questionReport.findUnique({
      where: { id: reportId },
      include: {
        question: {
          include: {
            chapter: { select: { name: true } }
          }
        },
        user: true
      }
    });

    if (!report) {
      return { success: false, error: "Report not found" };
    }

    if (decision === "RESOLVE_AND_REWARD") {
      let resolutionSummary = "";

      if (report.issueType === "WRONG_CHAPTER" || updatedChapterId) {
        let targetChapter = updatedChapterId
          ? await prisma.chapter.findUnique({
              where: { id: updatedChapterId },
              include: { subject: { select: { id: true, name: true, examPhaseId: true } } }
            })
          : null;

        if (!targetChapter && report.suggestedAnswer) {
          targetChapter = await prisma.chapter.findFirst({
            where: {
              name: { equals: report.suggestedAnswer.trim(), mode: "insensitive" },
              subject: { examPhaseId: report.question.examPhaseId }
            },
            include: { subject: { select: { id: true, name: true, examPhaseId: true } } }
          });
        }

        if (!targetChapter) {
          return {
            success: false,
            error: "Could not resolve target chapter ID. Please choose the exact destination chapter."
          };
        }

        if (targetChapter.subject.examPhaseId !== report.question.examPhaseId) {
          return {
            success: false,
            error: "Selected chapter belongs to a different ExamPhase."
          };
        }

        await prisma.question.update({
          where: { id: report.questionId },
          data: {
            subjectId: targetChapter.subjectId,
            chapterId: targetChapter.id
          }
        });
        resolutionSummary = `Chapter moved to "${targetChapter.subject.name} -> ${targetChapter.name}"`;
      } else {
        const newAnswerKey = updatedCorrectAnswer?.trim() || report.suggestedAnswer?.trim();

        // If an updated answer key was supplied, apply hotfix to Question
        if (newAnswerKey && newAnswerKey !== report.question.correctAnswer) {
          await prisma.question.update({
            where: { id: report.questionId },
            data: {
              correctAnswer: newAnswerKey,
              // Invalidate cached AI explanation so new explanation reflects the verified correct answer
              aiExplanation: Prisma.DbNull
            }
          });
        }
        resolutionSummary = `Stored answer key set to "${newAnswerKey || report.question.correctAnswer}"`;
      }

      // Award +50 coins to reporting student (if student exists)
      const rewardCoins = 50;
      if (report.userId) {
        await prisma.user.update({
          where: { id: report.userId },
          data: {
            walletCoins: { increment: rewardCoins }
          }
        });
      }

      // Mark report as RESOLVED
      const updatedReport = await prisma.questionReport.update({
        where: { id: reportId },
        data: {
          status: "RESOLVED",
          rewardCoins: report.userId ? rewardCoins : 0,
          rewardedAt: report.userId ? new Date() : null,
          description: adminNotes ? `${report.description || ""}\n[Admin Note]: ${adminNotes}`.trim() : report.description
        }
      });

      safeRevalidate(["/admin/reports", "/admin/questions", "/exam", "/results", "/library", "/analytics"]);

      return {
        success: true,
        data: updatedReport,
        message: `Hotfix applied! ${resolutionSummary}. ${
          report.userId ? `+${rewardCoins} coins rewarded to student.` : ""
        }`
      };
    } else {
      // Mark report as REJECTED
      const updatedReport = await prisma.questionReport.update({
        where: { id: reportId },
        data: {
          status: "REJECTED",
          description: adminNotes ? `${report.description || ""}\n[Admin Note]: ${adminNotes}`.trim() : report.description
        }
      });

      safeRevalidate(["/admin/reports"]);

      return {
        success: true,
        data: updatedReport,
        message: "Report marked as rejected (Answer key verified valid)."
      };
    }
  } catch (error: any) {
    console.error("Failed to resolve question report:", error);
    return { success: false, error: error.message || "Failed to process resolution" };
  }
}

/**
 * 4. STUDENT / CLIENT QUERY: Check user's report status for a specific question
 */
export async function getQuestionReportStatusAction(questionId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: true, hasReported: false };
    }

    const dbUser = await prisma.user.findFirst({
      where: {
        OR: [{ id: user.id }, { email: user.email || "" }]
      },
      select: { id: true }
    });

    if (!dbUser) {
      return { success: true, hasReported: false };
    }

    const existingReport = await prisma.questionReport.findFirst({
      where: {
        questionId,
        userId: dbUser.id
      },
      select: {
        id: true,
        status: true,
        issueType: true,
        rewardCoins: true,
        createdAt: true
      }
    });

    return {
      success: true,
      hasReported: Boolean(existingReport),
      report: existingReport
    };
  } catch (error) {
    return { success: true, hasReported: false };
  }
}
