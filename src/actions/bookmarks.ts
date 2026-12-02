"use server";

import { prisma } from "@/lib/prisma";
import { BookmarkTag } from "@prisma/client";
import { resolveExamPhaseRecord } from "@/lib/ai/examResolver";

export interface ToggleBookmarkOptions {
  userId: string;
  questionId: string;
  tag?: BookmarkTag;
  notes?: string;
  forceAction?: "bookmark" | "unbookmark";
}

export interface BookmarkWithDetails {
  id: string;
  userId: string;
  questionId: string;
  tag: BookmarkTag;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  question: any;
}

/**
 * PHASE 4 KILLER FEATURE: Smart Revision Vault & Tagged Bookmarks
 * Toggle or upsert a bookmark with category tags (Calculation Trap, Formula, Concept Doubt, etc.)
 */
export async function toggleBookmarkAction(options: ToggleBookmarkOptions) {
  try {
    const { userId, questionId, tag = "GENERAL", notes, forceAction } = options;

    if (!userId || !questionId) {
      return { success: false, error: "userId and questionId are required" };
    }

    const existing = await prisma.bookmark.findUnique({
      where: {
        userId_questionId: { userId, questionId }
      }
    });

    if (existing) {
      if (forceAction === "unbookmark" || (!forceAction && existing.tag === tag && notes === undefined)) {
        // Remove bookmark
        await prisma.bookmark.delete({
          where: { id: existing.id }
        });
        return {
          success: true,
          isBookmarked: false,
          bookmark: null
        };
      }

      // Update existing bookmark tag or notes
      const updated = await prisma.bookmark.update({
        where: { id: existing.id },
        data: {
          tag,
          ...(notes !== undefined ? { notes } : {})
        }
      });
      return {
        success: true,
        isBookmarked: true,
        bookmark: updated
      };
    }

    if (forceAction === "unbookmark") {
      return { success: true, isBookmarked: false, bookmark: null };
    }

    // Ensure guest/student row exists in User table to satisfy foreign key
    await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        email: `guest-${userId.slice(0, 12)}@prepplatform.in`,
        name: "Aspirant"
      }
    });

    // Create new bookmark
    const created = await prisma.bookmark.create({
      data: {
        userId,
        questionId,
        tag,
        notes: notes || null
      }
    });

    return {
      success: true,
      isBookmarked: true,
      bookmark: created
    };
  } catch (error: any) {
    console.error("toggleBookmarkAction Error:", error);
    return { success: false, error: error?.message || "Failed to update bookmark" };
  }
}

export interface UserBookmarksResult {
  success: boolean;
  error?: string;
  bookmarks: any[];
  countsByTag: Record<string, number>;
  totalCount: number;
}

/**
 * Fetch all bookmarks for a user with question relations and tag breakdown
 */
export async function getUserBookmarksAction(options: {
  userId: string;
  tagFilter?: BookmarkTag | "ALL";
  subjectId?: string;
  targetExam?: string;
}): Promise<UserBookmarksResult> {
  try {
    const { userId, tagFilter = "ALL", subjectId, targetExam } = options;

    if (!userId) {
      return { success: false, error: "userId is required", bookmarks: [], countsByTag: {}, totalCount: 0 };
    }

    const resolvedPhase = targetExam ? await resolveExamPhaseRecord(targetExam) : null;

    const whereClause: any = { userId };
    const tagCountWhere: any = { userId };
    if (tagFilter !== "ALL") {
      whereClause.tag = tagFilter;
    }
    if (resolvedPhase) {
      whereClause.question = { examPhaseId: resolvedPhase.id };
      tagCountWhere.question = { examPhaseId: resolvedPhase.id };
    }
    if (subjectId) {
      whereClause.question = { ...(whereClause.question || {}), subjectId };
    }

    const [bookmarks, allUserBookmarks] = await Promise.all([
      prisma.bookmark.findMany({
        where: whereClause,
        include: {
          question: {
            include: {
              chapter: true,
              subject: true
            }
          }
        },
        orderBy: { updatedAt: "desc" }
      }),
      // Aggregate tag counts for tabs
      prisma.bookmark.groupBy({
        by: ["tag"],
        where: tagCountWhere,
        _count: { tag: true }
      })
    ]);

    const countsByTag: Record<string, number> = {
      ALL: 0,
      CALCULATION_TRAP: 0,
      FORMULA_TO_MEMORIZE: 0,
      CONCEPT_DOUBT: 0,
      REVISE_BEFORE_EXAM: 0,
      GENERAL: 0
    };

    let totalAll = 0;
    allUserBookmarks.forEach(b => {
      countsByTag[b.tag] = b._count.tag;
      totalAll += b._count.tag;
    });
    countsByTag.ALL = totalAll;

    return {
      success: true,
      bookmarks,
      countsByTag,
      totalCount: totalAll
    };
  } catch (error: any) {
    console.error("getUserBookmarksAction Error:", error);
    return { success: false, error: error?.message || "Failed to fetch bookmarks", bookmarks: [], countsByTag: {}, totalCount: 0 };
  }
}

/**
 * Get bookmark status for a specific question
 */
export async function getQuestionBookmarkStatusAction(userId: string, questionId: string) {
  try {
    if (!userId || !questionId) return { isBookmarked: false, bookmark: null };

    const bookmark = await prisma.bookmark.findUnique({
      where: {
        userId_questionId: { userId, questionId }
      }
    });

    return {
      isBookmarked: Boolean(bookmark),
      bookmark
    };
  } catch {
    return { isBookmarked: false, bookmark: null };
  }
}

/**
 * PHASE 4 KILLER FEATURE: 1-Click Instant Revision Test Generator
 * Converts bookmarked questions into an active CBT test session payload!
 */
export async function generateRevisionSessionAction(options: {
  userId: string;
  tagFilter?: BookmarkTag | "ALL";
  chapterId?: string;
  chapterName?: string;
  targetExam?: string;
  limit?: number;
}) {
  try {
    const { userId, tagFilter = "ALL", chapterId, chapterName, targetExam, limit = 50 } = options;

    if (!userId) {
      return { success: false, error: "userId is required", questions: [], examName: "" };
    }

    const resolvedPhase = targetExam ? await resolveExamPhaseRecord(targetExam) : null;

    const whereClause: any = { userId };
    if (tagFilter !== "ALL") {
      whereClause.tag = tagFilter;
    }
    if (resolvedPhase) {
      whereClause.question = { examPhaseId: resolvedPhase.id };
    }
    if (chapterId) {
      whereClause.question = { ...(whereClause.question || {}), chapterId };
    } else if (chapterName && chapterName !== "ALL") {
      whereClause.question = {
        ...(whereClause.question || {}),
        chapter: { name: chapterName },
      };
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: whereClause,
      include: {
        question: {
          include: {
            chapter: true,
            subject: true
          }
        }
      },
      orderBy: { updatedAt: "desc" },
      take: limit
    });

    if (bookmarks.length === 0) {
      return {
        success: true,
        questions: [],
        examName: resolvedPhase ? `${resolvedPhase.name} • Revision Session` : "Revision Session",
        totalQuestions: 0
      };
    }

    // Format human-friendly exam title (retaining official exam name so marking schemes resolve accurately!)
    let tagLabel = "Vault Revision";
    switch (tagFilter) {
      case "CALCULATION_TRAP":
        tagLabel = "Calculation Traps Drill";
        break;
      case "FORMULA_TO_MEMORIZE":
        tagLabel = "Key Formulas Revision";
        break;
      case "CONCEPT_DOUBT":
        tagLabel = "Concept Doubts Cleansing";
        break;
      case "REVISE_BEFORE_EXAM":
        tagLabel = "Pre-Exam Priority Drill";
        break;
      default:
        tagLabel = "Smart Revision Vault";
    }

    const examName = resolvedPhase
      ? `${resolvedPhase.name} • ${tagLabel} (${bookmarks.length} Qs)`
      : `${tagLabel} (${bookmarks.length} Qs)`;
    const questions = bookmarks.map(b => b.question);

    return {
      success: true,
      questions,
      examName,
      totalQuestions: questions.length
    };
  } catch (error: any) {
    console.error("generateRevisionSessionAction Error:", error);
    return { success: false, error: error?.message || "Failed to generate revision session", questions: [], examName: "" };
  }
}
