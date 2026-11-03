/**
 * ============================================================================
 * FILE: src/app/api/questions/route.ts
 * PURPOSE: API Route to fetch questions from the database.
 * 
 * HOW IT WORKS: 
 * When our React Frontend (the Exam Engine) needs questions, it calls this API.
 * This API securely talks to the PostgreSQL database, grabs 25 questions for 
 * the student's specific exam, and sends them back to the frontend.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER, sanitizeQuestionRecord } from "@/lib/questionSanitizer";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const targetExam = searchParams.get("exam");
    const targetSubject = searchParams.get("subject");
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)));

    const whereClause: any = {};

    let examPhaseId: string | undefined = undefined;
    if (targetExam) {
      const ep = await prisma.examPhase.findFirst({
        where: { name: { contains: targetExam.replace(/_/g, " "), mode: "insensitive" } },
        select: { id: true }
      });
      if (ep) examPhaseId = ep.id;
    }

    let subjectId: string | undefined = undefined;
    if (targetSubject) {
      const sub = await prisma.subject.findFirst({
        where: { 
          name: { contains: targetSubject.replace(/_/g, " "), mode: "insensitive" },
          ...(examPhaseId ? { examPhaseId } : {})
        },
        select: { id: true }
      });
      if (sub) subjectId = sub.id;
    }

    if (examPhaseId) whereClause.examPhaseId = examPhaseId;
    if (subjectId) whereClause.subjectId = subjectId;
    whereClause.NOT = INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER;

    let questions = await prisma.question.findMany({
      where: whereClause,
      include: {
        chapter: true,
        subject: true,
        examPhase: true
      },
      take: limit
    });

    // Fallback: If filtered query yielded zero questions, return sample questions
    if (questions.length === 0 && Object.keys(whereClause).length > 0) {
      questions = await prisma.question.findMany({
        where: { NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER },
        include: {
          chapter: true,
          subject: true,
          examPhase: true
        },
        take: limit
      });
    }

    questions = questions.map(sanitizeQuestionRecord);

    const formatted = questions.map((q) => {
      const isA = q.correctAnswer === "A" || q.correctAnswer === "opt_A" || q.correctAnswer === q.optA;
      const isB = q.correctAnswer === "B" || q.correctAnswer === "opt_B" || q.correctAnswer === q.optB;
      const isC = q.correctAnswer === "C" || q.correctAnswer === "opt_C" || q.correctAnswer === q.optC;
      const isD = q.correctAnswer === "D" || q.correctAnswer === "opt_D" || q.correctAnswer === q.optD;

      return {
        id: q.id,
        type: q.type,
        rawText: q.text,
        text: q.text,
        text_hi: q.text_hi,
        subject: q.subject?.name || "General Studies",
        chapter: q.chapter?.name || "General",
        examPhase: q.examPhase?.name || "General",
        difficultyLevel: q.difficulty,
        idealTime: q.idealTime,
        year: q.year,
        shift: q.shift,
        aiExplanation: q.aiExplanation,
        options: [
          { id: "opt_A", label: "A", text: q.optA, text_hi: q.optA_hi, isCorrect: isA },
          { id: "opt_B", label: "B", text: q.optB, text_hi: q.optB_hi, isCorrect: isB },
          { id: "opt_C", label: "C", text: q.optC, text_hi: q.optC_hi, isCorrect: isC },
          { id: "opt_D", label: "D", text: q.optD, text_hi: q.optD_hi, isCorrect: isD },
        ].filter((o) => o.text !== null && o.text !== undefined)
      };
    });

    return NextResponse.json({
      success: true,
      message: "Questions retrieved successfully",
      count: formatted.length,
      data: formatted
    }, { status: 200 });

  } catch (error: any) {
    console.error("[API Error] Failed to fetch questions:", error);
    return NextResponse.json({
      success: false,
      message: "Server Error: Could not fetch questions.",
      error: error?.message || "Unknown error"
    }, { status: 500 });
  }
}

