"use server";

import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { evaluateAnswerCorrectness, sortFullPaperQuestions } from "@/lib/examUtils";
import { getExamBenchmark, getQuestionMarkingScheme } from "@/lib/analytics/examBenchmarks";
import { isBoardExam } from "@/lib/boardExam";
import { INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER, isPseudoQuestion, sanitizeQuestionRecord, cleanBarcodeNoise, cleanTrailingPaperCodes } from "@/lib/questionSanitizer";
import { invalidateUserAnalyticsCache } from "@/actions/analytics";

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
  "CBSE Class 12 Biology": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Biology": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Chemistry": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Chemistry": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Physics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Physics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Mathematics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Mathematics": "CBSE Class 12th Board (Science)",
  "CBSE Class 12 Maths": "CBSE Class 12th Board (Science)",
  "CBSE Class 12th Maths": "CBSE Class 12th Board (Science)",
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
  filter?: string,
  userId?: string
) {
  // 1. Find the Exam Phase (with clean URL normalization and comprehensive aliases)
  const rawExam = targetExam || "";
  const normalizedTarget = decodeURIComponent(rawExam).replace(/_/g, " ").trim();
  const searchTarget = ALIAS_MAP[normalizedTarget] || ALIAS_MAP[rawExam] || normalizedTarget;
  let phase = await prisma.examPhase.findFirst({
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
    include: { subjects: { select: { id: true, name: true } } }
  });

  // Fallback: If phase not matched by name, but chapterId or subjectId is provided, resolve from chapter or subject!
  if (!phase && chapterId) {
    const ch = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { subject: { include: { examPhase: { include: { subjects: { select: { id: true, name: true } } } } } } }
    });
    if (ch?.subject?.examPhase) {
      phase = ch.subject.examPhase;
    }
  } else if (!phase && subjectId) {
    const sub = await prisma.subject.findUnique({
      where: { id: subjectId },
      include: { examPhase: { include: { subjects: { select: { id: true, name: true } } } } }
    });
    if (sub?.examPhase) {
      phase = sub.examPhase;
    }
  }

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
  } else if (type === "chapter" && !chapterId && !resolvedSubjectId && !year && (!shift || shift === "null" || shift === "undefined")) {
    // Prevent unbounded full-exam queries when visiting /exam without chapterId
    const fallbackQ = await prisma.question.findFirst({
      where: {
        examPhaseId: phase.id,
        NOT: INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER,
        chapter: { is: { name: { not: "Archived Marking Guidelines" } } },
      },
      orderBy: [{ year: "desc" }, { id: "asc" }],
      select: { chapterId: true },
    });
    if (fallbackQ?.chapterId) {
      whereClause.chapterId = fallbackQ.chapterId;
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

  // Support Smart MARKS Filters: "recent" (latest 3 exam years) & "unattempted" (exclude solved Qs)
  if (filter === "recent") {
    const newestQ = await prisma.question.findFirst({
      where: whereClause,
      orderBy: { year: "desc" },
      select: { year: true },
    });
    const cutoffYear = newestQ?.year ? Math.max(2019, newestQ.year - 2) : 2022;
    whereClause.year = { gte: cutoffYear };
  } else if (filter === "unattempted" && userId) {
    const solvedLogs = await prisma.telemetry.findMany({
      where: {
        attempt: { userId },
        studentAnswer: { not: null },
        ...(chapterId ? { question: { chapterId } } : {}),
      },
      select: { questionId: true },
      distinct: ["questionId"],
    });
    const solvedIds = solvedLogs.map((l) => l.questionId).filter(Boolean);
    if (solvedIds.length > 0) {
      const remainingCount = await prisma.question.count({
        where: { ...whereClause, id: { notIn: solvedIds } },
      });
      if (remainingCount > 0) {
        whereClause.id = { notIn: solvedIds };
      }
    }
  }

  const takeCount = count === "all"
    ? undefined
    : (typeof count === "number" && count > 0 
        ? count 
        : (typeof count === "string" && !isNaN(parseInt(count, 10)) && parseInt(count, 10) > 0
            ? parseInt(count, 10)
            : (type === "full" ? 200 : 25)));
  // When count === "all", do NOT skip in DB so all questions are loaded for seamless navigation
  const skipCount = count === "all" ? 0 : (offset && offset > 0 ? offset : 0);

  const isChapterOrSubject = type === "chapter" || type === "subject";
  const fetchLimit = isChapterOrSubject && takeCount ? takeCount * 2 : takeCount;

  const [totalCount, questions] = await Promise.all([
    prisma.question.count({ where: whereClause }),
    prisma.question.findMany({
      where: whereClause,
      take: fetchLimit,
      skip: skipCount,
      orderBy: isChapterOrSubject
        ? [
            { year: "desc" },
            { id: "asc" }
          ]
        : undefined,
      include: {
        chapter: {
          include: {
            subject: {
              include: {
                examPhase: true,
              },
            },
          },
        },
        subject: {
          include: {
            examPhase: true,
          },
        },
        section: true,
      },
    }),
  ]);

  // 1. Filter out pseudo questions and cover page remnants
  const validQuestions = questions.filter(rawQ => !isPseudoQuestion(rawQ.text));

  // 2. Sort questions in authentic exam sequence:
  // - For Full Exam Mocks: strictly group continuously by official exam subject sequence (Reasoning -> GA -> Quant -> English, etc.)
  // - For Chapter & Subject archives: sort by Year Descending (2026 -> 2025 -> 2024...) then qNum/id
  const sorted = !isChapterOrSubject
    ? sortFullPaperQuestions(validQuestions, phase?.name || targetExam, isBoard)
    : validQuestions.sort((a, b) => {
        const yearA = a.year ?? 0;
        const yearB = b.year ?? 0;
        if (yearA !== yearB) return yearB - yearA;

        const qNumA = (a.aiExplanation as any)?.qNum ?? (a.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
        const qNumB = (b.aiExplanation as any)?.qNum ?? (b.id.match(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 9999);
        if (qNumA !== qNumB) return qNumA - qNumB;
        return a.id.localeCompare(b.id);
      });

  // 3. For Chapter and Subject practice archives:
  // If filter === "unique" (explicitly requested by PDF or toggle), deduplicate identical questions across paper sets.
  // Otherwise (default for website practice and full archives), keep ALL questions across all sets!
  let deduplicated = sorted;
  if (isChapterOrSubject && filter === "unique") {
    const seen = new Set<string>();
    const uniqueList: typeof sorted = [];
    for (const q of sorted) {
      const sanitized = sanitizeQuestionRecord(q);
      const firstBranch = (sanitized.text || "").split(/(?:^|\n)\s*(?:\*\*OR\*\*|\bOR\b)\s*(?:\n|$)/)[0] || sanitized.text || "";
      const normKey = `${sanitized.year ?? ""}_${firstBranch.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60)}`;
      if (normKey && !seen.has(normKey)) {
        seen.add(normKey);
        uniqueList.push(q);
      }
    }
    // If a specific takeCount was requested, slice to that exact count after deduplication
    deduplicated = takeCount ? uniqueList.slice(0, takeCount) : uniqueList;
  } else if (takeCount) {
    deduplicated = sorted.slice(0, takeCount);
  }

  const benchmark = getExamBenchmark(phase?.name || targetExam);
  const mapped = deduplicated.map((rawQ, idx) => {
    const q = sanitizeQuestionRecord(rawQ);
    let m = Number((q.aiExplanation as any)?.marks);
    if (isNaN(m) || m <= 0) {
      if (isBoard) {
        m = idx < 16 ? 1 : idx < 21 ? 2 : idx < 28 ? 3 : idx < 30 ? 4 : 5;
      } else {
        m = benchmark.posMarks;
      }
    }
    return {
      ...q,
      marks: m
    };
  });

  return { 
    questions: mapped, 
    totalCount: (isChapterOrSubject && filter === "unique") ? mapped.length : (totalCount || mapped.length),
    rawTotalCount: totalCount || mapped.length
  };
}

// Warm-instance RAM LRU + Next.js incremental cache for sub-50ms practice & mock loads
const globalForExamPacks = globalThis as unknown as {
  examPackLru?: Map<string, { res: any; expiresAt: number }>;
};
const examPackLru =
  globalForExamPacks.examPackLru ||
  new Map<string, { res: any; expiresAt: number }>();
globalForExamPacks.examPackLru = examPackLru;
const EXAM_PACK_TTL_MS = 30 * 60 * 1000;

const getCachedQuestions = unstable_cache(
  fetchQuestionsFromDB,
  ["exam-questions-cache-v2"],
  { revalidate: 3600 }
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
  filter?: string,
  userId?: string
) {
  try {
    const isUserSpecificFilter = filter === "unattempted" && Boolean(userId);
    const packKey = JSON.stringify([
      targetExam || "",
      type || "chapter",
      chapterId || "",
      subjectId || "",
      sectionId || "",
      year ?? "",
      shift ?? "",
      count ?? "",
      offset ?? 0,
      filter ?? "",
    ]);

    if (!isUserSpecificFilter) {
      const memHit = examPackLru.get(packKey);
      if (memHit && memHit.expiresAt > Date.now()) {
        return memHit.res;
      }
    }

    const res = isUserSpecificFilter
      ? await fetchQuestionsFromDB(
          targetExam,
          type,
          chapterId,
          subjectId,
          sectionId,
          year,
          shift,
          count,
          offset,
          filter,
          userId
        )
      : await getCachedQuestions(
          targetExam,
          type,
          chapterId,
          subjectId,
          sectionId,
          year,
          shift,
          count,
          offset,
          filter,
          undefined
        );

    if (!res || !res.questions || res.questions.length === 0) {
      return { questions: [], totalCount: 0 };
    }

    const payload = {
      questions: res.questions,
      totalCount: res.totalCount,
      rawTotalCount: res.rawTotalCount,
    };

    if (!isUserSpecificFilter) {
      if (examPackLru.size >= 50) {
        const oldest = examPackLru.keys().next().value;
        if (oldest) examPackLru.delete(oldest);
      }
      examPackLru.set(packKey, {
        res: payload,
        expiresAt: Date.now() + EXAM_PACK_TTL_MS,
      });
    }

    return payload;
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
        aiExplanation: true,
        subject: { select: { name: true } },
        chapter: { select: { subject: { select: { name: true } } } },
      }
    });
    const qMap = new Map(dbQuestions.map(q => [q.id, q]));

    const isBoard = isBoardExam(targetExam);
    let recalculatedScore = 0;
    const verifiedTelemetry = telemetryPayload.map(t => {
      const dbQ = qMap.get(t.questionId);
      const studentAns = t.selectedOption ?? t.studentAnswer ?? null;
      const isSubj =
        dbQ?.type === "SUBJECTIVE" ||
        (isBoard && dbQ && (!dbQ.optA || !dbQ.optB));

      if (isSubj) {
        return {
          questionId: t.questionId,
          timeSpent: t.timeSpent || 0,
          visits: t.visits || 1,
          answerSwaps: t.swaps || 0,
          isCorrect: Boolean(studentAns),
          isMarkedReview: Boolean(t.isMarkedReview ?? t.markedReview),
          studentAnswer: studentAns,
        };
      }

      const isCorrect = dbQ ? evaluateAnswerCorrectness(dbQ, studentAns) : Boolean(t.isCorrect);

      const { posMarks: qPosMarks, negMarks: qNegMarks } = getQuestionMarkingScheme(
        targetExam,
        dbQ
      );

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
        isMarkedReview: Boolean(t.isMarkedReview ?? t.markedReview),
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
        email: `guest-${userId}@guest.prepplatform.local`, 
        name: "Guest Aspirant",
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

    invalidateUserAnalyticsCache(userId).catch(() => {});
    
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
  chapterId?: string;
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
    const { attemptId, userId, targetExam, subject, chapter, chapterId, scope = "current", filter = "incorrect", limit = 50 } = options;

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

          if (chapterId) {
            whereClause.question.chapterId = chapterId;
          } else if (chapter && chapter !== "All") {
            whereClause.question.chapter = {
              ...(whereClause.question.chapter || {}),
              name: chapter
            };
            examTitle = `${chapter} Re-attempt (${matchedPhases[0].name})`;
          }
        } else {
          whereClause.question = { examPhaseId: "__none__" };
        }
      } else if (chapterId) {
        whereClause.question = { chapterId };
      }

      const telemetryLogs = await prisma.telemetry.findMany({
        where: whereClause,
        orderBy: { attempt: { createdAt: "desc" } },
        take: limit * 3,
        include: {
          question: {
            include: {
              chapter: true,
              subject: true
            }
          }
        }
      });

      // Exclude questions that the student has ALREADY conquered on their most recent attempt!
      const candidateIds = Array.from(
        new Set(telemetryLogs.map((l) => l.questionId).filter(Boolean))
      );
      const conqueredIds = new Set<string>();
      if (candidateIds.length > 0) {
        const latestStatusLogs = await prisma.telemetry.findMany({
          where: {
            attempt: { userId },
            questionId: { in: candidateIds },
            studentAnswer: { not: null },
          },
          orderBy: { attempt: { createdAt: "desc" } },
          select: { questionId: true, isCorrect: true, isMarkedReview: true },
        });
        const seenLatest = new Set<string>();
        for (const row of latestStatusLogs) {
          if (!seenLatest.has(row.questionId)) {
            seenLatest.add(row.questionId);
            if (row.isCorrect && !row.isMarkedReview) {
              conqueredIds.add(row.questionId);
            }
          }
        }
      }

      const seen = new Set<string>();
      for (const log of telemetryLogs) {
        if (
          log.question &&
          !seen.has(log.questionId) &&
          !conqueredIds.has(log.questionId)
        ) {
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

