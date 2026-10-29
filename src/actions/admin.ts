"use server";

import { prisma } from "@/lib/prisma";
import { assertAdminSession } from "@/utils/auth";

// // Fetch all existing exams to populate the smart dropdown
export async function getExistingExams() {
  try {
    const phases = await prisma.examPhase.findMany({
      select: { name: true, category: true },
      orderBy: { name: "asc" }
    });
    return phases;
  } catch (error) {
    console.error("Failed to fetch exams:", error);
    return [];
  }
}

export async function publishQuestionsToDb(questions: any[], targetExam: string = "SSC CGL (Tier 1)", examCategory: string = "Staff Selection Commission (SSC)", year?: number, shift?: string) {
  try {
    // 0. Verify administrator session
    await assertAdminSession();

    // 1. Ensure the Exam Phase exists
    let examPhase = await prisma.examPhase.findUnique({
      where: { name: targetExam }
    });

    if (!examPhase) {
      examPhase = await prisma.examPhase.create({
        data: { name: targetExam, category: examCategory }
      });
    }

    // 2. Prepare the questions for insertion
    for (const q of questions) {
      

      // Determine the subject dynamically based on the AI's tag
      const subjectName = q.subject || "Mixed Subjects";
      let subject = await prisma.subject.findFirst({
        where: { examPhaseId: examPhase.id, name: subjectName }
      });

      if (!subject) {
        subject = await prisma.subject.create({
          data: { name: subjectName, examPhaseId: examPhase.id }
        });
      }

      // Determine the section dynamically based on the AI's tag
      const sectionName = q.section || "General";
      let section = await prisma.section.findFirst({
        where: { subjectId: subject.id, name: sectionName }
      });

      if (!section) {
        section = await prisma.section.create({
          data: { name: sectionName, subjectId: subject.id }
        });
      }

      // Create or find the chapter dynamically based on the AI's tag
      const chapterName = q.chapter || "Mixed Questions";
      let chapter = await prisma.chapter.findFirst({
        where: { subjectId: subject.id, sectionId: section.id, name: chapterName }
      });

      if (!chapter) {
        chapter = await prisma.chapter.create({
          data: { name: chapterName, subjectId: subject.id, sectionId: section.id }
        });
      }


      // Map "A", "B", "C", "D" answers to the actual option text if the AI returned a letter (for MCQs)
      let finalCorrectAnswer = q.correctAnswer;
      if (q.type !== 'NUMERICAL') {
        if (q.correctAnswer === "A" && q.optA) finalCorrectAnswer = q.optA;
        if (q.correctAnswer === "B" && q.optB) finalCorrectAnswer = q.optB;
        if (q.correctAnswer === "C" && q.optC) finalCorrectAnswer = q.optC;
        if (q.correctAnswer === "D" && q.optD) finalCorrectAnswer = q.optD;
      }

      // Ensure type is valid (fallback to MCQ if AI hallucinated)
      const validTypes = ["MCQ", "NUMERICAL", "SUBJECTIVE"];
      const finalType = validTypes.includes(q.type) ? (q.type as any) : "MCQ";

      // Insert the question
      await prisma.question.create({
        data: {
          type: finalType, // Safely handles AI hallucinating "single"
          passage: q.passage || null,
          text: q.text,
          imageUrls: q.imageUrls || [],
          optA: q.optA || "",
          optB: q.optB || "",
          optC: q.optC || "",
          optD: q.optD || "",
          passage_hi: q.passage_hi || null,
          text_hi: q.text_hi || null,
          optA_hi: q.optA_hi || null,
          optB_hi: q.optB_hi || null,
          optC_hi: q.optC_hi || null,
          optD_hi: q.optD_hi || null,
          correctAnswer: finalCorrectAnswer || "",
          idealTime: q.idealTime ? parseInt(q.idealTime.toString()) : 60,
          difficulty: "MEDIUM",
          year: year || new Date().getFullYear(),
          shift: shift || null,
          examPhaseId: examPhase.id,
          subjectId: subject.id,
          chapterId: chapter.id,
        }
      });
    }

    return { success: true, count: questions.length };
  } catch (error: any) {
    console.error("Error publishing to DB:", error);
    return { success: false, error: error.message };
  }
}
