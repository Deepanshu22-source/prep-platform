"use server";

import { prisma } from "@/lib/prisma";
import { isBoardExam } from "@/lib/boardExam";

// 5-minute in-memory cache for library taxonomy
const libraryCache = new Map<string, { timestamp: number; data: any }>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_VERSION = "v4";

export async function getLibraryData(targetExam: string) {
  try {
    const cacheKey = `${CACHE_VERSION}_${targetExam}`;
    const cached = libraryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    const ALIAS_MAP: Record<string, string> = {
      "NEET": "NEET UG",
      "SBI Clerk": "SBI Clerk (Prelims)",
      "IBPS Clerk": "IBPS Clerk (Prelims)",
      "IBPS Clerk Mains": "IBPS Clerk (Mains)",
      "RRB Clerk": "RRB Clerk (Prelims)",
      "RRB Clerk Prelims": "RRB Clerk (Prelims)",
      "RRB Clerk Mains": "RRB Clerk (Mains)",
      "IBPS RRB Clerk": "RRB Clerk (Prelims)",
      "IBPS RRB Clerk Mains": "RRB Clerk (Mains)",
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
      "IBPS PO Mains": "IBPS PO (Mains)",
      "SSC CGL": "SSC CGL (Tier 1)",
      "SSC CGL Tier 1": "SSC CGL (Tier 1)",
      "SSC CGL Tier-1": "SSC CGL (Tier 1)",
      "SSC CGL Tier 2": "SSC CGL (Tier 2)",
      "SSC CGL Tier-2": "SSC CGL (Tier 2)",
      "SSC CGL Tier-II": "SSC CGL (Tier 2)",
      "SSC CGL Tier II": "SSC CGL (Tier 2)",
      "SSC CGL Mains": "SSC CGL (Tier 2)",
      "SSC CHSL": "SSC CHSL (Tier 1)",
      "SSC CHSL Tier 1": "SSC CHSL (Tier 1)",
      "SSC CHSL Tier 2": "SSC CHSL (Tier 2)",
      "SSC CHSL Tier-2": "SSC CHSL (Tier 2)",
      "SSC CHSL Tier-II": "SSC CHSL (Tier 2)",
      "SSC CHSL Tier II": "SSC CHSL (Tier 2)",
      "SSC CPO": "SSC CPO (Paper 1)",
      "SSC CPO Paper 1": "SSC CPO (Paper 1)",
      "SSC CPO Paper 2": "SSC CPO (Paper 2)",
      "SSC CPO Paper-2": "SSC CPO (Paper 2)",
      "SSC CPO Paper-II": "SSC CPO (Paper 2)",
      "RRB ALP CBT 1": "RRB ALP (CBT 1)",
      "RRB ALP CBT 2": "RRB ALP (CBT 2)",
      "RRB ALP CBT-2": "RRB ALP (CBT 2)",
      "RRB ALP": "RRB ALP (CBT 1)",
      "ALP": "RRB ALP (CBT 1)",
      "RRB ALP (Assistant Loco Pilot)": "RRB ALP (CBT 1)",
      "RRB ALP Assistant Loco Pilot": "RRB ALP (CBT 1)",
      "RRB ALP 2026": "RRB ALP (CBT 1)",
      "RRB NTPC CBT 1": "RRB NTPC Graduate (CBT 1)",
      "RRB NTPC CBT 2": "RRB NTPC Graduate (CBT 2)",
      "RRB NTPC CBT-2": "RRB NTPC Graduate (CBT 2)",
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
      include: {
        subjects: {
          include: {
            chapters: {
              where: {
                questions: {
                  some: {}
                }
              }
            },
            sections: {
              include: {
                chapters: {
                  where: {
                    questions: {
                      some: {}
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!phase) {
      return { subjects: ["All"], chapters: [], error: "No data found for this exam." };
    }

    const isBoard = isBoardExam(phase.name || targetExam);
    const subMap = new Map(phase.subjects.map(s => [s.id, s.name]));

    const invalidQuestionsFilter = {
      NOT: [
        { text: { contains: "carrying 2 marks each" } },
        { text: { contains: "carrying 3 marks each" } },
        { text: { contains: "carry 3 marks each" } },
        { text: { contains: "Answers should be brief and to the point" } },
        { text: { contains: "General Instructions" } },
        { text: { contains: "{ZX}e:" } },
        { text: { contains: "Use of calculators is not allowed" } },
        { text: { contains: "alternatives in such questions" } },
        { text: { startsWith: "mark each.\n" } },
        { text: { startsWith: "marks each.\n" } },
        { text: { equals: "mark each.\n(iii)" } },
        { text: { contains: "Questions number 6 to 10 are short answer questions" } }
      ]
    };

    // Parallel execution: fetch grouped question counts by chapter and by shift
    const [chapterCounts, groupedQuestions] = await Promise.all([
      prisma.question.groupBy({
        by: ["chapterId"],
        _count: { id: true },
        where: { examPhaseId: phase.id, ...invalidQuestionsFilter }
      }),
      isBoard
        ? prisma.question.groupBy({
            by: ["subjectId", "year", "shift"],
            where: { examPhaseId: phase.id, ...invalidQuestionsFilter },
            _count: { id: true },
            orderBy: [
              { year: "desc" },
              { shift: "asc" }
            ]
          })
        : prisma.question.groupBy({
            by: ["year", "shift"],
            where: { examPhaseId: phase.id, ...invalidQuestionsFilter },
            _count: { id: true },
            orderBy: [
              { year: "desc" },
              { shift: "asc" }
            ]
          })
    ]);

    const countMap = new Map<string, number>();
    for (const c of chapterCounts) {
      countMap.set(c.chapterId, c._count.id);
    }

    // Add a 'Full Mocks' filter tab to the UI
    const subjects = ["All", "Full Mocks", ...phase.subjects.map(s => s.name)];
    const allFormattedItems: any[] = [];

    // 1. Group full papers by Year and Shift (and Subject for Board Exams)
    if (groupedQuestions.length > 0) {
      const tests = groupedQuestions.map((group: any) => {
        const title = group.shift ? `${group.year} • ${group.shift}` : `${group.year}`;
        const subjectName = group.subjectId ? subMap.get(group.subjectId) : undefined;

        let queryParams = group.shift 
          ? `year=${group.year}&shift=${encodeURIComponent(group.shift)}` 
          : `year=${group.year}&shift=null`;

        if (group.subjectId) {
          queryParams += `&subjectId=${group.subjectId}`;
        }

        // Clean authentic display name
        const displayName = isBoard && subjectName
          ? `CBSE 12th ${subjectName} • ${group.year} (${group.shift || "Official Set"})`
          : `${phase.name} ${title}`;

        return {
          name: displayName,
          subjectName: subjectName || "Full Mock",
          subjectId: group.subjectId,
          year: group.year,
          shift: group.shift,
          questionCount: group._count.id,
          status: "New",
          score: "-",
          isBoard: isBoard,
          url: `/exam?type=full&${queryParams}`
        };
      });

      allFormattedItems.push({
        id: "full-exam",
        subject: "Full Mocks",
        name: isBoard ? "Previous Year Official Board Papers" : "Previous Year Official Papers",
        progress: 0,
        tests: tests
      });
    }

    // 2. Iterate over Subjects for Sectionals and Chapters
    phase.subjects.forEach(sub => {
      // Calculate total questions for this specific subject by summing across all chapters
      let totalSubQs = 0;
      if (sub.chapters) {
        sub.chapters.forEach(c => {
          totalSubQs += countMap.get(c.id) || 0;
        });
      }
      if (sub.sections) {
        sub.sections.forEach(sec => {
          sec.chapters.forEach(c => {
            totalSubQs += countMap.get(c.id) || 0;
          });
        });
      }

      // Add Sectional Test if questions exist
      if (totalSubQs > 0) {
        allFormattedItems.push({
          id: `subject-${sub.id}`,
          subject: sub.name,
          name: `${sub.name} Sectional Tests`,
          progress: 0,
          tests: [{ 
            name: `${sub.name} Full Section (${totalSubQs} Qs)`, 
            status: "New", 
            score: "-",
            url: `/exam?type=subject&subjectId=${sub.id}`
          }]
        });
      }

      // Add Subject-level chapters (where sectionId is null)
      if (sub.chapters) {
        sub.chapters.forEach(chap => {
          const questionCount = countMap.get(chap.id) || 0;
          if (chap.sectionId === null) {
            allFormattedItems.push({
              id: chap.id,
              subject: sub.name,
              name: chap.name,
              status: chap.status || null,
              progress: 0, 
              questionCount: questionCount,
              tests: [{ 
                name: questionCount > 0 ? `${chap.name} Practice (${questionCount} Qs)` : `${chap.name} (0 Qs)`, 
                status: questionCount > 0 ? "New" : "Locked", 
                score: "-",
                questionCount: questionCount,
                url: questionCount > 0 ? `/exam?type=chapter&chapterId=${chap.id}` : "#"
              }]
            });
          }
        });
      }

      // Add Sectional Breakdowns (if Sections exist)
      if (sub.sections) {
        sub.sections.forEach(sec => {
          let totalSecQs = 0;
          sec.chapters.forEach(c => {
            totalSecQs += countMap.get(c.id) || 0;
          });

          if (totalSecQs > 0) {
            allFormattedItems.push({
              id: `section-${sec.id}`,
              subject: sub.name,
              name: `${sec.name} (Sectional)`,
              progress: 0,
              questionCount: totalSecQs,
              tests: [{
                name: `${sec.name} Practice (${totalSecQs} Qs)`,
                status: "New",
                score: "-",
                questionCount: totalSecQs,
                url: `/exam?type=section&sectionId=${sec.id}`
              }]
            });
          }

          // Add Chapter Tests for this Section
          sec.chapters.forEach(chap => {
            const questionCount = countMap.get(chap.id) || 0;
            allFormattedItems.push({
              id: chap.id,
              subject: sub.name,
              name: chap.name,
              status: chap.status || null,
              sectionName: sec.name,
              progress: 0, 
              questionCount: questionCount,
              tests: [{ 
                name: questionCount > 0 ? `${chap.name} Practice (${questionCount} Qs)` : `${chap.name} (0 Qs)`, 
                status: questionCount > 0 ? "New" : "Locked", 
                score: "-",
                questionCount: questionCount,
                url: questionCount > 0 ? `/exam?type=chapter&chapterId=${chap.id}` : "#"
              }]
            });
          });
        });
      } 
    });

    const result = { subjects, chapters: allFormattedItems, error: null };
    libraryCache.set(cacheKey, { timestamp: Date.now(), data: result });

    // Background server cache pre-warming for sibling phases
    const SIBLING_PAIRS: Record<string, string> = {
      "RRB NTPC Graduate (CBT 1)": "RRB NTPC Graduate (CBT 2)",
      "RRB NTPC Graduate (CBT 2)": "RRB NTPC Graduate (CBT 1)",
      "RRB NTPC Undergraduate (CBT 1)": "RRB NTPC Undergraduate (CBT 2)",
      "RRB NTPC Undergraduate (CBT 2)": "RRB NTPC Undergraduate (CBT 1)",
      "RRB ALP (CBT 1)": "RRB ALP (CBT 2)",
      "RRB ALP (CBT 2)": "RRB ALP (CBT 1)",
      "SSC CGL (Tier 1)": "SSC CGL (Tier 2)",
      "SSC CGL (Tier 2)": "SSC CGL (Tier 1)",
      "SSC CHSL (Tier 1)": "SSC CHSL (Tier 2)",
      "SSC CHSL (Tier 2)": "SSC CHSL (Tier 1)",
      "SSC CPO (Paper 1)": "SSC CPO (Paper 2)",
      "SSC CPO (Paper 2)": "SSC CPO (Paper 1)",
      "IBPS PO (Prelims)": "IBPS PO (Mains)",
      "IBPS PO (Mains)": "IBPS PO (Prelims)",
      "SBI PO (Prelims)": "SBI PO (Mains)",
      "SBI PO (Mains)": "SBI PO (Prelims)",
    };

    const siblingName = SIBLING_PAIRS[phase.name] || SIBLING_PAIRS[targetExam];
    if (siblingName) {
      const sibCacheKey = `${CACHE_VERSION}_${siblingName}`;
      if (!libraryCache.has(sibCacheKey)) {
        setTimeout(() => {
          getLibraryData(siblingName).catch(() => {});
        }, 50);
      }
    }

    return result;
  } catch (error) {
    console.error("Library DB Error:", error);
    return { subjects: ["All"], chapters: [], error: "Failed to fetch library data." };
  }
}
