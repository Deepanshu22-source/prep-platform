"use server";

import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import { isBoardExam } from "@/lib/boardExam";
import { INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER, isPseudoQuestion, sanitizeQuestionRecord } from "@/lib/questionSanitizer";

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

// Query logic separated so it works both under Next.js incremental cache and direct DB contexts
async function fetchQuestionsFromDB(
  targetExam: string,
  type: string,
  chapterId?: string,
  subjectId?: string,
  sectionId?: string,
  year?: number | string,
  shift?: string,
  count?: number | string,
  offset?: number,
  filter?: string
) {
  // 1. Find the Exam Phase (with clean URL normalization and comprehensive aliases)
  const rawExam = targetExam || "";
  const normalizedTarget = decodeURIComponent(rawExam).replace(/_/g, " ").trim();
  const searchTarget = ALIAS_MAP[normalizedTarget] || ALIAS_MAP[rawExam] || normalizedTarget;
  const phase = await prisma.examPhase.findFirst({
    where: { 
      OR: [
        { name: searchTarget },
        { name: normalizedTarget },
        { name: rawExam },
        { name: { equals: searchTarget, mode: "insensitive" } },
        { name: { equals: normalizedTarget, mode: "insensitive" } },
        { name: { contains: searchTarget, mode: "insensitive" } }
      ]
    },
    include: { subjects: { include: { chapters: true } } }
  });

  if (!phase || phase.subjects.length === 0) {
    return null;
  }

  // 2. Resolve Subject (accepts Subject UUID or Subject Name like "Mathematics")
  let resolvedSubjectId: string | undefined = undefined;
  if (subjectId) {
    const rawSub = String(subjectId).trim();
    const foundSub = phase.subjects.find(
      s => s.id === rawSub || s.name.toLowerCase() === rawSub.toLowerCase()
    );
    resolvedSubjectId = foundSub ? foundSub.id : rawSub;
  }

  const isBoard = isBoardExam(phase?.name || normalizedTarget);

  // For Board Exams in full test mode: board tests are always subject-specific.
  // If no subject is explicitly passed, default to Mathematics or the first subject.
  if (isBoard && !resolvedSubjectId && (type === "full" || type === "subject")) {
    const mathSub = phase.subjects.find(s => s.name.toLowerCase().includes("math"));
    resolvedSubjectId = mathSub ? mathSub.id : phase.subjects[0]?.id;
  }

  let whereClause: any = { 
    examPhaseId: phase.id,
    NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER
  };
  if (type === "chapter" && chapterId) {
    whereClause.chapterId = chapterId;
    // Auto-align examPhaseId to the chapter's actual parent examPhase if mismatched
    const ch = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { subject: { select: { examPhaseId: true } } }
    });
    if (ch?.subject?.examPhaseId) {
      whereClause.examPhaseId = ch.subject.examPhaseId;
    }
  }
  if (resolvedSubjectId) {
    whereClause.subjectId = resolvedSubjectId;
  }
  if (type === "section" && sectionId) {
    whereClause.OR = [
      { sectionId: sectionId },
      { chapter: { sectionId: sectionId } }
    ];
  }
  
  // Filter by year and shift if taking a full PYQ paper
  const parsedYear = year ? (typeof year === "string" ? parseInt(year, 10) : Number(year)) : undefined;
  let parsedShift = shift && shift !== "null" && shift !== "undefined" ? shift : undefined;

  // If taking a full mock paper without explicit year/shift, automatically load the latest authoritative official paper
  if (type === "full" && (!parsedYear || !parsedShift)) {
    const latestPaper = await prisma.question.findFirst({
      where: whereClause,
      orderBy: [
        { year: "desc" },
        { shift: "asc" }
      ],
      select: { year: true, shift: true }
    });

    if (latestPaper) {
      if (!parsedYear && latestPaper.year) whereClause.year = latestPaper.year;
      if (!parsedShift && latestPaper.shift) whereClause.shift = latestPaper.shift;
    }
  } else {
    if (parsedYear && !isNaN(parsedYear)) whereClause.year = parsedYear;
    if (parsedShift) {
      whereClause.shift = parsedShift;
    } else if (shift === "null") {
      whereClause.shift = null;
    }
  }

  // Support Year Range filter (e.g. recent shifts only)
  if (filter === "recent") {
    whereClause.year = { gte: 2021 };
  }

  // Count total questions available in this chapter/module for mastery tracking
  const totalCount = await prisma.question.count({ where: whereClause });

  const takeCount = count === "all"
    ? undefined
    : (typeof count === "number" && count > 0 
        ? count 
        : (typeof count === "string" && !isNaN(parseInt(count, 10)) && parseInt(count, 10) > 0
            ? parseInt(count, 10)
            : (type === "full" ? 200 : 25)));
  // When count === "all", do NOT skip in DB so all questions are loaded for seamless navigation
  const skipCount = count === "all" ? 0 : (offset && offset > 0 ? offset : 0);

  const questions = await prisma.question.findMany({
    where: whereClause,
    take: takeCount,
    skip: skipCount,
    include: {
      chapter: {
        include: {
          subject: true,
        },
      },
      subject: true,
      section: true,
    },
  });

  // 1. Filter out pseudo questions and cover page remnants
  const validQuestions = questions.filter(rawQ => !isPseudoQuestion(rawQ.text));

  // 2. Sort questions in authentic exam sequence
  const sorted = validQuestions.sort((a, b) => {
    const qNumA = (a.aiExplanation as any)?.qNum ?? (a.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
    const qNumB = (b.aiExplanation as any)?.qNum ?? (b.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
    if (qNumA !== qNumB) return qNumA - qNumB;
    return a.id.localeCompare(b.id);
  });

  // 3. For Chapter and Subject practice archives, deduplicate identical questions across paper sets
  let deduplicated = sorted;
  if (type === "chapter" || type === "subject") {
    const seen = new Set<string>();
    const uniqueList: typeof sorted = [];
    for (const q of sorted) {
      const normKey = q.text.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 150);
      if (!seen.has(normKey)) {
        seen.add(normKey);
        uniqueList.push(q);
      }
    }
    deduplicated = uniqueList;
  }

  const mapped = deduplicated.map((rawQ, idx) => {
    const q = sanitizeQuestionRecord(rawQ);
    let m = Number((q.aiExplanation as any)?.marks);
    if (isNaN(m) || m <= 0) {
      if (isBoard) {
        m = idx < 16 ? 1 : idx < 21 ? 2 : idx < 28 ? 3 : idx < 30 ? 4 : 5;
      } else {
        const u = (phase?.name || targetExam).toUpperCase();
        m = (u.includes("JEE") || u.includes("NEET") || u.includes("BITSAT")) ? 4 :
            (u.includes("TIER 2") || u.includes("MTS")) ? 3 : 1;
      }
    }
    return {
      ...q,
      marks: m
    };
  });

  return { questions: mapped, totalCount: totalCount || mapped.length };
}

// Wrap in unstable_cache for production Next.js runtime scaling
const getCachedQuestions = unstable_cache(
  fetchQuestionsFromDB,
  ['exam-questions-cache'],
  { revalidate: 3600 } // Cache for 1 hour
);

// This action fetches questions for the exam engine.
export async function getExamQuestions(
  targetExam: string,
  type: string = "chapter",
  chapterId?: string,
  subjectId?: string,
  sectionId?: string,
  year?: number | string,
  shift?: string,
  count?: number | string,
  offset?: number,
  filter?: string
) {
  try {
    const res = await fetchQuestionsFromDB(targetExam, type, chapterId, subjectId, sectionId, year, shift, count, offset, filter);

    if (!res || !res.questions || res.questions.length === 0) {
      console.log("No questions found in cache/DB.");
      return { questions: [], totalCount: 0 };
    }

    return { questions: res.questions, totalCount: res.totalCount };

  } catch (error) {
    console.error("Exam Fetch Error:", error);
    return { error: "Failed to fetch exam questions.", questions: [], totalCount: 0 };
  }
}

export async function submitExamAttempt(userId: string, targetExam: string, telemetryPayload: any[], totalTime: number, totalScore: number) {
  try {
    // 1. Authoritative Server-side Verification of Questions & Scoring
    const qIds = telemetryPayload.map(t => t.questionId).filter(Boolean);
    const dbQuestions = await prisma.question.findMany({
      where: { id: { in: qIds } },
      select: {
        id: true,
        type: true,
        correctAnswer: true,
        optA: true,
        optB: true,
        optC: true,
        optD: true,
        optE: true,
        optA_hi: true,
        optB_hi: true,
        optC_hi: true,
        optD_hi: true,
        optE_hi: true,
        aiExplanation: true
      }
    });
    const qMap = new Map(dbQuestions.map(q => [q.id, q]));

    // Determine exam marking scheme
    const isBoard = isBoardExam(targetExam);
    const lowerName = targetExam.toLowerCase();
    const isFourMinusOne = lowerName.includes("neet") || lowerName.includes("jee") || lowerName.includes("gate");
    const isBanking = lowerName.includes("ibps") || lowerName.includes("sbi") || lowerName.includes("rrb po") || lowerName.includes("rrb clerk");
    const isRailway = lowerName.includes("rrb") || lowerName.includes("railway");
    const isTier2OrMTS = lowerName.includes("tier 2") || lowerName.includes("mts");
    const defaultPosMarks = isFourMinusOne ? 4.0 : (isTier2OrMTS ? 3.0 : 1.0);
    const defaultNegMarks = isBoard ? 0.0 : (isFourMinusOne ? 1.0 : (isBanking ? 0.25 : (isRailway ? (1.0 / 3.0) : 0.5)));

    let recalculatedScore = 0;
    const verifiedTelemetry = telemetryPayload.map(t => {
      const dbQ = qMap.get(t.questionId);
      const studentAns = t.selectedOption ?? t.studentAnswer ?? null;
      const isCorrect = dbQ ? evaluateAnswerCorrectness(dbQ, studentAns) : Boolean(t.isCorrect);

      const qPosMarks = Number(
        (dbQ?.aiExplanation as any)?.marks ??
        defaultPosMarks
      );
      const qNegMarks = isBoard ? 0.0 : defaultNegMarks;

      if (isCorrect) {
        recalculatedScore += qPosMarks;
      } else if (studentAns !== null && studentAns !== "") {
        recalculatedScore -= qNegMarks;
      }

      return {
        questionId: t.questionId,
        timeSpent: t.timeSpent || 0,
        visits: t.visits || 1,
        answerSwaps: t.swaps || 0,
        isCorrect,
        isMarkedReview: Boolean(t.isMarkedReview),
        studentAnswer: studentAns
      };
    });

    const finalScore = Number.isFinite(recalculatedScore) ? Math.round(recalculatedScore * 100) / 100 : totalScore;

    // 2. Guarantee the user exists in the public schema to satisfy the foreign key constraint
    // Calculate prep coins (1 coin per 2 points scored)
    const earnedCoins = Math.max(0, Math.floor(finalScore / 2));

    await prisma.user.upsert({
      where: { id: userId },
      update: {
        walletCoins: { increment: earnedCoins }
      },
      create: { 
        id: userId, 
        email: `student-${userId.substring(0,6)}@prep.com`, 
        name: "Student",
        walletCoins: earnedCoins
      }
    });

    // 3. Create the attempt with verified telemetry
    const attempt = await prisma.attempt.create({
      data: {
        userId: userId,
        examName: (targetExam.includes("Mock") || targetExam.includes("Test") || targetExam.includes("Paper") || targetExam.includes("Drill") || targetExam.includes("Shift") || targetExam.includes("•"))
          ? targetExam 
          : `${targetExam} - Mock Test`,
        totalTime: totalTime,
        totalScore: finalScore,
        telemetry: {
          create: verifiedTelemetry
        }
      }
    });
    
    return { success: true, attemptId: attempt.id };
  } catch (error) {
    console.error("Telemetry Submission Error:", error);
    return { error: "Failed to save exam results." };
  }
}

export interface ReattemptOptions {
  attemptId?: string;
  userId?: string;
  targetExam?: string;
  subject?: string;
  chapter?: string;
  scope?: "current" | "all";
  filter?: "incorrect" | "unattempted" | "all_failed";
  limit?: number;
}

/**
 * PHASE 1 KILLER FEATURE: 1-Click Free Weak-Area / Error Re-Attempt Engine
 * Fetches only the questions a student got wrong or skipped from a specific attempt or global error log.
 */
export async function getReattemptQuestionsAction(options: ReattemptOptions) {
  try {
    const { attemptId, userId, targetExam, subject, chapter, scope = "current", filter = "incorrect", limit = 50 } = options;

    if (!attemptId && !userId) {
      return { success: false, error: "Either attemptId or userId must be provided.", questions: [], examName: "" };
    }

    let examTitle = "Re-attempt Session";
    const questions: any[] = [];

    if (attemptId) {
      const originalAttempt = await prisma.attempt.findUnique({
        where: { id: attemptId },
        select: { examName: true }
      });
      if (originalAttempt?.examName) {
        examTitle = `Re-attempt: ${originalAttempt.examName}`;
      }

      const whereClause: any = { attemptId };
      if (filter === "incorrect") {
        whereClause.isCorrect = false;
        whereClause.studentAnswer = { not: null };
      } else if (filter === "unattempted") {
        whereClause.studentAnswer = null;
      } else {
        // all_failed: incorrect OR unattempted
        whereClause.isCorrect = false;
      }

      const telemetryLogs = await prisma.telemetry.findMany({
        where: whereClause,
        include: {
          question: {
            include: {
              chapter: true,
              subject: true
            }
          }
        }
      });

      // Deduplicate by questionId
      const seen = new Set<string>();
      for (const log of telemetryLogs) {
        if (log.question && !seen.has(log.questionId)) {
          seen.add(log.questionId);
          questions.push(log.question);
        }
      }
    } else if (userId) {
      examTitle = targetExam ? `${targetExam} Re-attempt Session` : "Error Log Re-attempt Session";
      const whereClause: any = {
        attempt: { userId },
        isCorrect: false
      };
      if (filter === "incorrect") {
        whereClause.studentAnswer = { not: null };
      } else if (filter === "unattempted") {
        whereClause.studentAnswer = null;
      }

      // If targetExam is provided and scope is "current", scope strictly to matching exam phases
      if (targetExam && scope !== "all") {
        const rawExam = targetExam.trim();
        const normalizedTarget = decodeURIComponent(rawExam).replace(/_/g, " ").trim();
        const searchTarget = ALIAS_MAP[normalizedTarget] || ALIAS_MAP[rawExam] || normalizedTarget;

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
          select: { id: true, name: true }
        });

        if (matchedPhases.length > 0) {
          whereClause.question = { examPhaseId: { in: matchedPhases.map(p => p.id) } };
          examTitle = `${matchedPhases[0].name} Re-attempt Session`;

          if (subject && subject !== "All") {
            whereClause.question.chapter = {
              subject: { name: subject }
            };
            examTitle = `${subject} Re-attempt (${matchedPhases[0].name})`;
          }

          if (chapter && chapter !== "All") {
            whereClause.question.chapter = {
              ...(whereClause.question.chapter || {}),
              name: chapter
            };
            examTitle = `${chapter} Re-attempt`;
          }
        } else {
          whereClause.question = { examPhaseId: "__none__" };
        }
      }

      const telemetryLogs = await prisma.telemetry.findMany({
        where: whereClause,
        orderBy: { attempt: { createdAt: "desc" } },
        take: limit * 2, // Account for duplicate mistakes across multiple attempts
        include: {
          question: {
            include: {
              chapter: true,
              subject: true
            }
          }
        }
      });

      const seen = new Set<string>();
      for (const log of telemetryLogs) {
        if (log.question && !seen.has(log.questionId)) {
          seen.add(log.questionId);
          questions.push(log.question);
          if (questions.length >= limit) break;
        }
      }
    }

    return {
      success: true,
      questions,
      examName: examTitle,
      totalQuestions: questions.length
    };
  } catch (error: any) {
    console.error("Reattempt Questions Fetch Error:", error);
    return { success: false, error: error?.message || "Failed to load reattempt questions.", questions: [], examName: "" };
  }
}

