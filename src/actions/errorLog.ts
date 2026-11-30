"use server";

import { prisma } from "@/lib/prisma";

const ALIAS_MAP: Record<string, string> = {
  "SBI Clerk": "SBI Clerk (Prelims)",
  "IBPS Clerk": "IBPS Clerk (Prelims)",
  "IBPS Clerk Mains": "IBPS Clerk (Mains)",
  "RRB Clerk": "RRB Clerk (Prelims)",
  "RRB Clerk Prelims": "RRB Clerk (Prelims)",
  "IBPS RRB Clerk": "RRB Clerk (Prelims)",
  "RRB PO": "RRB PO (Prelims)",
  "RRB PO Prelims": "RRB PO (Prelims)",
  "IBPS RRB PO": "RRB PO (Prelims)",
  "IBPS RRB PO Prelims": "RRB PO (Prelims)",
  "RRB PO Mains": "RRB PO (Mains)",
  "IBPS RRB PO Mains": "RRB PO (Mains)",
  "RBI Assistant": "RBI Assistant (Prelims)",
  "RBI Assistant Prelims": "RBI Assistant (Prelims)",
  "RBI Assistant Mains": "RBI Assistant (Mains)",
  "SBI PO": "SBI PO (Prelims)",
  "SBI PO Mains": "SBI PO (Mains)",
  "IBPS PO": "IBPS PO (Prelims)",
  "SSC CGL": "SSC CGL (Tier 1)",
  "SSC CHSL": "SSC CHSL (Tier 1)",
  "SSC CPO": "SSC CPO (Paper 1)",
  "CBSE Class 10": "CBSE Class 10th Board",
  "Class 10th Board": "CBSE Class 10th Board",
  "CBSE 10th": "CBSE Class 10th Board",
  "CBSE Class 10th": "CBSE Class 10th Board",
  "CBSE Class 12 Science": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Board Science": "CBSE Class 12th Board (Science)",
  "CBSE 12th Science": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Commerce": "CBSE Class 12th Board (Commerce)",
  "CBSE Class 12th Board Commerce": "CBSE Class 12th Board (Commerce)",
  "CBSE 12th Commerce": "CBSE Class 12th Board (Commerce)",
  "ISC Class 12": "ISC Class 12th (Science)",
  "ISC Class 12 Science": "ISC Class 12th (Science)",
  "ISC Class 12 Commerce": "ISC Class 12th (Commerce)",
  "ICSE 10th": "ICSE Class 10th",
  "ICSE Class 10": "ICSE Class 10th",
  "NDA": "NDA (Paper 1 - Mathematics)",
  "NDA Paper 1": "NDA (Paper 1 - Mathematics)",
  "NDA (Paper 1)": "NDA (Paper 1 - Mathematics)",
  "NDA Maths": "NDA (Paper 1 - Mathematics)",
  "NDA (Maths)": "NDA (Paper 1 - Mathematics)",
  "NDA Mathematics": "NDA (Paper 1 - Mathematics)",
  "NDA Paper 2": "NDA (Paper 2 - General Ability Test)",
  "NDA (Paper 2)": "NDA (Paper 2 - General Ability Test)",
  "NDA GAT": "NDA (Paper 2 - General Ability Test)",
  "NDA (GAT)": "NDA (Paper 2 - General Ability Test)",
  "NDA General Ability Test": "NDA (Paper 2 - General Ability Test)",
  "Railway RRB NTPC (CBT 1)": "RRB NTPC Graduate (CBT 1)",
  "Railway RRB NTPC (CBT 2)": "RRB NTPC Graduate (CBT 2)",
  "Railway RRB NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Graduate": "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Undergraduate": "RRB NTPC Undergraduate (CBT 1)",
  "RRB NTPC UG": "RRB NTPC Undergraduate (CBT 1)",
  "RRB NTPC 12th Pass": "RRB NTPC Undergraduate (CBT 1)"
};

export async function getErrorLog(
  userId: string,
  targetExam?: string
) {
  try {
    // 1. Resolve matching exam phases if targetExam is supplied
    let phaseIds: string[] = [];
    let officialSubjects: string[] = [];
    const subjectChaptersMap: Record<string, string[]> = {};
    let cleanExamName = targetExam || "";

    if (targetExam) {
      const rawExam = targetExam.trim();
      const normalizedTarget = decodeURIComponent(rawExam).replace(/_/g, " ").trim();
      const searchTarget = ALIAS_MAP[normalizedTarget] || ALIAS_MAP[rawExam] || normalizedTarget;
      cleanExamName = searchTarget;

      const matchedPhases = await prisma.examPhase.findMany({
        where: {
          OR: [
            { name: searchTarget },
            { name: normalizedTarget },
            { name: rawExam },
            { name: { equals: searchTarget, mode: "insensitive" } },
            { name: { equals: normalizedTarget, mode: "insensitive" } },
            { name: { startsWith: searchTarget.split("(")[0].trim(), mode: "insensitive" } },
            { name: { contains: searchTarget, mode: "insensitive" } }
          ]
        },
        include: {
          subjects: {
            select: {
              id: true,
              name: true,
              chapters: {
                select: { id: true, name: true }
              }
            }
          }
        }
      });

      phaseIds = matchedPhases.map(p => p.id);
      officialSubjects = Array.from(new Set(matchedPhases.flatMap(p => p.subjects.map(s => s.name))));

      for (const p of matchedPhases) {
        for (const s of p.subjects) {
          if (!subjectChaptersMap[s.name]) subjectChaptersMap[s.name] = [];
          for (const c of s.chapters) {
            if (!subjectChaptersMap[s.name].includes(c.name)) {
              subjectChaptersMap[s.name].push(c.name);
            }
          }
        }
      }
    }

    // 2. Query telemetry mistakes strictly scoped to the active targetExam
    const whereClause: any = {
      attempt: { userId },
      OR: [
        { isCorrect: false, studentAnswer: { not: null } },
        { isMarkedReview: true }
      ]
    };

    if (targetExam) {
      if (phaseIds.length > 0) {
        whereClause.question = { examPhaseId: { in: phaseIds } };
      } else {
        whereClause.question = { examPhaseId: "__none__" };
      }
    }

    const problemLogs = await prisma.telemetry.findMany({
      where: whereClause,
      orderBy: { attempt: { createdAt: "desc" } },
      include: {
        attempt: {
          select: { createdAt: true, examName: true }
        },
        question: {
          include: {
            examPhase: { select: { id: true, name: true, category: true } },
            subject: { select: { id: true, name: true } },
            chapter: {
              include: {
                subject: true
              }
            }
          }
        }
      }
    });

    // 3. Deduplicate by questionId so we only show each unique question once in the error log
    const uniqueQuestionsMap = new Map<string, any>();
    for (const log of problemLogs) {
      if (!uniqueQuestionsMap.has(log.questionId)) {
        uniqueQuestionsMap.set(log.questionId, log);
      }
    }
    const candidateQuestionIds = Array.from(uniqueQuestionsMap.keys());

    // 4. Verify against student's latest attempt for each question:
    // If the student later answered the question correctly, it is mastered and removed from the active Error Log!
    let finalErrors = Array.from(uniqueQuestionsMap.values());
    if (candidateQuestionIds.length > 0) {
      const latestTelemetry = await prisma.telemetry.findMany({
        where: {
          attempt: { userId },
          questionId: { in: candidateQuestionIds }
        },
        orderBy: { attempt: { createdAt: "desc" } },
        select: { questionId: true, isCorrect: true, isMarkedReview: true }
      });

      const masteredQuestionIds = new Set<string>();
      const processed = new Set<string>();
      for (const t of latestTelemetry) {
        if (!processed.has(t.questionId)) {
          processed.add(t.questionId);
          // If the most recent attempt is correct and not marked for review, question is conquered!
          if (t.isCorrect && !t.isMarkedReview) {
            masteredQuestionIds.add(t.questionId);
          }
        }
      }

      finalErrors = finalErrors.filter((e) => !masteredQuestionIds.has(e.questionId));
    }

    return {
      success: true,
      data: finalErrors,
      examSubjects: officialSubjects,
      subjectChaptersMap,
      resolvedExamName: cleanExamName,
      totalMistakes: finalErrors.length
    };
  } catch (error) {
    console.error("Error Log Fetch Error:", error);
    return {
      success: false,
      error: "Failed to fetch error log",
      data: [],
      examSubjects: [],
      subjectChaptersMap: {},
      totalMistakes: 0,
      resolvedExamName: targetExam || ""
    };
  }
}
