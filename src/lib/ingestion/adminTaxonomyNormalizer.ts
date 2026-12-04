import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import { buildQuestionCacheKey, QuestionForAiVerify, SyllabusMap, verifyChaptersWithGemini } from './syllabusChapterVerifier';
import { classifyForPhaseSyllabus } from './universalTaxonomyMapper';

export interface IncomingQuestionTaxonomyInput {
  subject?: string | null;
  section?: string | null;
  chapter?: string | null;
  text: string;
  passage?: string | null;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
}

export interface TaxonomyNormalizeOptions {
  verifyAll?: boolean;
  cachePath?: string;
  minConfidence?: number;
}

/**
 * Normalizes a batch of incoming admin/staged questions cleanly against an ExamPhase's
 * existing canonical `(Subject, Chapter)` taxonomy in PostgreSQL.
 * Prevents duplicate/splinter chapters from AI PDF extraction typos and invokes
 * Gemini batch verification (for flagged entries, or all entries when `verifyAll: true`).
 */
export async function resolveBatchToCanonicalPhaseTaxonomy(
  prisma: PrismaClient,
  examPhaseId: string,
  items: IncomingQuestionTaxonomyInput[],
  options?: TaxonomyNormalizeOptions
): Promise<Array<{ subjectId: string; sectionId: string | null; chapterId: string; subjectName: string; chapterName: string }>> {
  const phase = await prisma.examPhase.findUnique({
    where: { id: examPhaseId },
    include: {
      subjects: {
        include: {
          sections: true,
          chapters: true,
        },
      },
    },
  });

  if (!phase) {
    throw new Error(`ExamPhase not found: ${examPhaseId}`);
  }

  // If phase already has an established syllabus, snap everything canonically to it
  const totalExistingChapters = phase.subjects.reduce((sum, s) => sum + s.chapters.length, 0);
  const subByName = new Map(phase.subjects.map(s => [s.name, s]));
  const syllabus: SyllabusMap = {};
  for (const s of phase.subjects) {
    syllabus[s.name] = s.chapters.map(c => c.name);
  }

  const results: Array<{ subjectId: string; sectionId: string | null; chapterId: string; subjectName: string; chapterName: string }> = [];

  if (totalExistingChapters >= 3) {
    const preClassified = items.map(item =>
      classifyForPhaseSyllabus(
        {
          subject: item.subject,
          section: item.section,
          chapter: item.chapter,
          question: item.text,
          passage: item.passage,
        },
        syllabus
      )
    );

    const verifyAll = Boolean(options?.verifyAll);
    const cachePath = options?.cachePath ?? path.join(process.cwd(), 'scripts/cache/admin_gemini_chapter_cache.json');
    const minConfidence = options?.minConfidence ?? 0.72;

    const aiCandidates = items
      .map((item, idx) => ({ c: preClassified[idx], item, idx }))
      .filter(x => verifyAll || x.c.needsAiReview);

    let aiDecisions = new Map<string, { subject: string; chapter: string }>();
    const aiKeyForIdx = (idx: number): string => {
      const item = items[idx];
      const payload: QuestionForAiVerify = {
        subjectHint: item.subject || item.section || '',
        sourceChapterHint: item.chapter || '',
        text: item.text.slice(0, 700),
        optA: item.optA || null,
        optB: item.optB || null,
        optC: item.optC || null,
        optD: item.optD || null,
      };
      return `${examPhaseId}::${buildQuestionCacheKey(payload)}`;
    };

    if (aiCandidates.length > 0 && process.env.GEMINI_API_KEY) {
      try {
        const res = await verifyChaptersWithGemini({
          items: aiCandidates.map(({ item, idx }) => ({
            key: aiKeyForIdx(idx),
            subjectHint: item.subject || item.section || '',
            sourceChapterHint: item.chapter || '',
            text: item.text.slice(0, 700),
            optA: item.optA || null,
            optB: item.optB || null,
            optC: item.optC || null,
            optD: item.optD || null,
          })),
          syllabus,
          cachePath,
          batchSize: 30,
          concurrency: 4,
          minConfidence,
        });
        aiDecisions = res.decisions;
      } catch (err: any) {
        console.warn('[adminTaxonomyNormalizer] Gemini batch audit skipped:', err?.message);
      }
    }

    for (let i = 0; i < items.length; i++) {
      const base = preClassified[i];
      const aiDec = aiDecisions.get(aiKeyForIdx(i));
      const subName = aiDec?.subject || base.subject;
      const chName = aiDec?.chapter || base.chapter;

      const subObj = subByName.get(subName) || phase.subjects[0];
      const chObj = subObj.chapters.find(c => c.name === chName) || subObj.chapters[0];
      results.push({
        subjectId: subObj.id,
        sectionId: chObj.sectionId || null,
        chapterId: chObj.id,
        subjectName: subObj.name,
        chapterName: chObj.name,
      });
    }

    return results;
  }

  // Fallback for brand-new empty ExamPhase without pre-seeded chapters: find or create sequentially
  for (const item of items) {
    const subjectName = item.subject?.trim() || 'General';
    let subject = await prisma.subject.findFirst({
      where: { examPhaseId, name: subjectName },
    });
    if (!subject) {
      subject = await prisma.subject.create({
        data: { name: subjectName, examPhaseId },
      });
    }

    const sectionName = item.section?.trim() || 'General';
    let section = await prisma.section.findFirst({
      where: { subjectId: subject.id, name: sectionName },
    });
    if (!section) {
      section = await prisma.section.create({
        data: { name: sectionName, subjectId: subject.id },
      });
    }

    const chapterName = item.chapter?.trim() || 'General Practice';
    let chapter = await prisma.chapter.findFirst({
      where: { subjectId: subject.id, name: chapterName },
    });
    if (!chapter) {
      chapter = await prisma.chapter.create({
        data: { name: chapterName, subjectId: subject.id, sectionId: section.id },
      });
    }

    results.push({
      subjectId: subject.id,
      sectionId: section.id,
      chapterId: chapter.id,
      subjectName: subject.name,
      chapterName: chapter.name,
    });
  }

  return results;
}
