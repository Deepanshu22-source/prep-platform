import { PrismaClient } from '@prisma/client';
import {
  buildQuestionCacheKey,
  QuestionForAiVerify,
  SyllabusMap,
  verifyChaptersWithGemini,
} from './syllabusChapterVerifier';
import { resolvePhaseTaxonomyIds } from './taxonomyHelpers';
import { classifyForPhaseSyllabus } from './universalTaxonomyMapper';

export interface PhaseTaxonomyContext {
  phaseId: string;
  phaseName: string;
  subMap: Map<string, string>;
  chMap: Map<string, Map<string, string>>;
  subNameById: Map<string, string>;
  chNameById: Map<string, string>;
  syllabus: SyllabusMap;
}

export async function loadPhaseTaxonomyContext(
  prisma: PrismaClient,
  where: { id?: string; name?: string }
): Promise<PhaseTaxonomyContext> {
  const phase = await prisma.examPhase.findFirst({
    where,
    include: { subjects: { include: { chapters: true } } },
  });
  if (!phase) {
    throw new Error(`ExamPhase not found for ${JSON.stringify(where)}`);
  }

  const subMap = new Map<string, string>();
  const chMap = new Map<string, Map<string, string>>();
  const subNameById = new Map<string, string>();
  const chNameById = new Map<string, string>();
  const syllabus: SyllabusMap = {};

  for (const s of phase.subjects) {
    subMap.set(s.name, s.id);
    subNameById.set(s.id, s.name);
    const m = new Map<string, string>();
    for (const c of s.chapters) {
      m.set(c.name, c.id);
      chNameById.set(c.id, `${s.name} :: ${c.name}`);
    }
    chMap.set(s.id, m);
    syllabus[s.name] = s.chapters.map(c => c.name);
  }

  return { phaseId: phase.id, phaseName: phase.name, subMap, chMap, subNameById, chNameById, syllabus };
}

/**
 * Classifies an array of raw JSON archive questions using Stages 1-3 (Exact map ->
 * Word-boundary split -> Gemini Batch Verifier with local JSON cache) and resolves
 * canonical database `(subjectId, chapterId)` pairs.
 */
export async function resolveRawQuestionsForPhase<
  T extends {
    subject?: string | null;
    section?: string | null;
    chapter?: string | null;
    question?: string | null;
    text?: string | null;
    passage?: string | null;
    option_a?: string | null;
    option_b?: string | null;
    option_c?: string | null;
    option_d?: string | null;
  }
>(
  questions: T[],
  ctx: PhaseTaxonomyContext,
  cachePath?: string
): Promise<Array<{ subjectName: string; chapterName: string; subjectId: string; chapterId: string }>> {
  const bases = questions.map(q =>
    classifyForPhaseSyllabus(
      {
        subject: q.subject,
        section: q.section,
        chapter: q.chapter,
        question: String(q.question || q.text || ''),
        passage: q.passage,
      },
      ctx.syllabus
    )
  );

  const aiItems: QuestionForAiVerify[] = [];
  const itemKeys: Array<string | null> = new Array(questions.length).fill(null);

  for (let i = 0; i < questions.length; i++) {
    if (!bases[i].needsAiReview) continue;
    const q = questions[i];
    const payload: QuestionForAiVerify = {
      subjectHint: q.subject || q.section || '',
      sourceChapterHint: q.chapter || '',
      text: String(q.question || q.text || '').slice(0, 700),
      optA: q.option_a || null,
      optB: q.option_b || null,
      optC: q.option_c || null,
      optD: q.option_d || null,
    };
    const key = `${ctx.phaseName}::${buildQuestionCacheKey(payload)}`;
    payload.key = key;
    itemKeys[i] = key;
    aiItems.push(payload);
  }

  const aiRes =
    aiItems.length > 0 && process.env.GEMINI_API_KEY
      ? await verifyChaptersWithGemini({
          items: aiItems,
          syllabus: ctx.syllabus,
          cachePath,
          batchSize: 30,
          concurrency: 4,
          minConfidence: 0.75,
        })
      : null;

  return questions.map((_, i) => {
    const base = bases[i];
    const dec = itemKeys[i] && aiRes ? aiRes.decisions.get(itemKeys[i]!) : undefined;
    const subjectName = dec ? dec.subject : base.subject;
    const chapterName = dec ? dec.chapter : base.chapter;
    const { subjectId, chapterId } = resolvePhaseTaxonomyIds(
      { subject: subjectName, chapter: chapterName },
      ctx.subMap,
      ctx.chMap
    );
    return { subjectName, chapterName, subjectId, chapterId };
  });
}

/**
 * Refines CBSE subject records whose initial lookup fell back to Chapter-1 / General Biology
 * by running subject-scoped Gemini verification using the persistent CBSE JSON cache.
 */
export async function refineFallbackChapterIdsForCbseSubject<
  T extends { text: string; optA?: string | null; optB?: string | null; optC?: string | null; optD?: string | null; chapterId: string }
>(opts: {
  subjectName: string;
  records: T[];
  chapterIdMap: Record<string, string>;
  fallbackChapterId: string;
  excludeFallbackFromChoices?: boolean;
  cachePath?: string;
}): Promise<void> {
  if (!process.env.GEMINI_API_KEY) return;
  const targets = opts.records.filter(r => r.chapterId === opts.fallbackChapterId);
  if (targets.length === 0) return;

  const allowedChapters = Object.keys(opts.chapterIdMap).filter(name =>
    opts.excludeFallbackFromChoices ? opts.chapterIdMap[name] !== opts.fallbackChapterId : true
  );
  const items: QuestionForAiVerify[] = targets.map(r => {
    const p: QuestionForAiVerify = {
      subjectHint: opts.subjectName,
      text: r.text.slice(0, 700),
      optA: r.optA || null,
      optB: r.optB || null,
      optC: r.optC || null,
      optD: r.optD || null,
    };
    p.key = `CBSE12::${opts.subjectName}::${buildQuestionCacheKey(p)}`;
    return p;
  });

  const res = await verifyChaptersWithGemini({
    items,
    syllabus: { [opts.subjectName]: allowedChapters },
    cachePath: opts.cachePath || 'scripts/cache/cbse_science_gemini_chapter_cache.json',
    batchSize: 30,
    concurrency: 4,
    minConfidence: 0.72,
  });

  for (let i = 0; i < targets.length; i++) {
    const dec = res.decisions.get(items[i].key!);
    if (dec && opts.chapterIdMap[dec.chapter]) {
      targets[i].chapterId = opts.chapterIdMap[dec.chapter];
    }
  }
}
