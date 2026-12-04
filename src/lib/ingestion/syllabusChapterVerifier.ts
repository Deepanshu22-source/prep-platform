import { GoogleGenAI } from '@google/genai';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface QuestionForAiVerify {
  key?: string;
  subjectHint?: string | null;
  sectionHint?: string | null;
  sourceChapterHint?: string | null;
  text: string;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
}

export interface GeminiChapterDecision {
  subject: string;
  chapter: string;
  confidence: number;
  model: string;
  verifiedAt: string;
}

export type SyllabusMap = Record<string, string[]>; // subjectName -> chapterName[]

/**
 * Computes a deterministic SHA-256 cache key so identical questions across
 * Graduate/Undergraduate phases or re-ingestions are verified once and cached.
 */
export function buildQuestionCacheKey(q: QuestionForAiVerify): string {
  if (q.key) return q.key;
  const payload = [
    (q.subjectHint || '').trim().toLowerCase(),
    (q.text || '').trim().replace(/\s+/g, ' '),
    (q.optA || '').trim().replace(/\s+/g, ' '),
    (q.optB || '').trim().replace(/\s+/g, ' '),
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 24);
}

function loadCache(cachePath?: string): Record<string, GeminiChapterDecision> {
  if (!cachePath || !fs.existsSync(cachePath)) return {};
  try {
    const raw = fs.readFileSync(cachePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cachePath: string | undefined, cache: Record<string, GeminiChapterDecision>) {
  if (!cachePath) return;
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only or serverless runtimes
  }
}

function isAllowedTarget(syllabus: SyllabusMap, subject: string, chapter: string): boolean {
  const list = syllabus[subject];
  return Array.isArray(list) && list.includes(chapter);
}

/**
 * Classifies ambiguous or unlabelled questions in batches using Gemini Structured JSON Output,
 * constrained strictly to the real Postgres `(subject, chapter)` syllabus enum.
 */
export async function verifyChaptersWithGemini(options: {
  items: QuestionForAiVerify[];
  syllabus: SyllabusMap;
  cachePath?: string;
  batchSize?: number;
  minConfidence?: number;
  concurrency?: number;
  onProgress?: (done: number, total: number, cachedHits: number) => void;
}): Promise<{
  decisions: Map<string, GeminiChapterDecision>;
  lowConfidenceKeys: string[];
  failedKeys: string[];
}> {
  const {
    items,
    syllabus,
    cachePath,
    batchSize = 30,
    minConfidence = 0.75,
    concurrency = 4,
    onProgress,
  } = options;

  const cache = loadCache(cachePath);
  const decisions = new Map<string, GeminiChapterDecision>();
  const lowConfidenceKeys: string[] = [];
  const failedKeys: string[] = [];

  // Deduplicate uncached items by key
  const pendingByKey = new Map<string, QuestionForAiVerify>();
  let cacheHits = 0;

  for (const item of items) {
    const key = buildQuestionCacheKey(item);
    const hit = cache[key];
    if (hit && isAllowedTarget(syllabus, hit.subject, hit.chapter) && hit.confidence >= minConfidence) {
      decisions.set(key, hit);
      cacheHits++;
    } else if (!pendingByKey.has(key)) {
      pendingByKey.set(key, { ...item, key });
    }
  }

  const pending = [...pendingByKey.values()];
  if (onProgress) onProgress(cacheHits, cacheHits + pending.length, cacheHits);
  if (pending.length === 0) {
    return { decisions, lowConfidenceKeys, failedKeys };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment; cannot run Gemini batch verifier.');
  }
  const ai = new GoogleGenAI({ apiKey });

  const syllabusPromptText = Object.entries(syllabus)
    .map(([sub, chs]) => `- Subject "${sub}": ${chs.map(c => `"${c}"`).join(', ')}`)
    .join('\n');

  let processedNew = 0;
  const batches: QuestionForAiVerify[][] = [];
  for (let i = 0; i < pending.length; i += batchSize) {
    batches.push(pending.slice(i, i + batchSize));
  }

  let nextIdx = 0;
  async function runBatch(batchIdx: number) {
    const batch = batches[batchIdx];
    const compactInput = batch.map((item, idx) => ({
      id: idx,
      hint: item.subjectHint || undefined,
      question: item.text.slice(0, 700),
      options: [item.optA, item.optB, item.optC, item.optD].filter(Boolean).slice(0, 4),
    }));

    const prompt = `You are a strict Indian Competitive & Board Exam syllabus taxonomy classifier.
Classify EVERY question below by the PRIMARY academic concept tested into ONE exact (subject, chapter) pair from this closed syllabus list:

${syllabusPromptText}

Rules:
1. Pick ONLY exact "subject" and "chapter" strings from the syllabus above. Never invent or paraphrase names.
2. Focus on the PRIMARY skill/concept tested:
   - Do not classify "ratio of volumes/areas of cones" as Ratio — that tests Mensuration.
   - Do not classify "word problem mentioning %" in Profit & Loss / Discount / SI / CI / DI as Percentage.
   - Only classify into Reading Comprehension / Cloze Test / Para Jumbles / Vocabulary / Grammar based on the actual question task.
3. Return strict JSON:
{
  "results": [
    { "id": 0, "subject": "...", "chapter": "...", "confidence": 0.95 }
  ]
}

Questions:
${JSON.stringify(compactInput)}`;

    let rawText = '';
    let usedModel = 'gemini-flash-latest';

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const model = attempt === 3 ? 'gemini-3.8-flash' : 'gemini-flash-latest';
        usedModel = model;
        const callPromise = ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Gemini timeout (35s) on batch ${batchIdx}`)), 35_000)
        );
        const resp = await Promise.race([callPromise, timeoutPromise]);
        rawText = (resp.text || '').trim();
        if (rawText) break;
      } catch (err: any) {
        if (attempt === 3) {
          console.error(`Gemini batch ${batchIdx * batchSize}-${batchIdx * batchSize + batch.length} failed:`, err?.message || err);
        } else {
          await new Promise(r => setTimeout(r, 1500 * attempt));
        }
      }
    }

    try {
      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned || '{}');
      const rows: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.results) ? parsed.results : [];
      const rowById = new Map<number, any>();
      for (const r of rows) {
        if (typeof r?.id === 'number') rowById.set(r.id, r);
      }

      for (let idx = 0; idx < batch.length; idx++) {
        const item = batch[idx];
        const key = item.key!;
        const r = rowById.get(idx);
        const sub = String(r?.subject || '').trim();
        const ch = String(r?.chapter || '').trim();
        const conf = typeof r?.confidence === 'number' ? r.confidence : 0;

        if (isAllowedTarget(syllabus, sub, ch)) {
          const rec: GeminiChapterDecision = {
            subject: sub,
            chapter: ch,
            confidence: conf,
            model: usedModel,
            verifiedAt: new Date().toISOString(),
          };
          cache[key] = rec;
          if (conf >= minConfidence) {
            decisions.set(key, rec);
          } else {
            lowConfidenceKeys.push(key);
          }
        } else {
          failedKeys.push(key);
        }
      }
    } catch {
      for (const item of batch) {
        failedKeys.push(item.key!);
      }
    }

    saveCache(cachePath, cache);
    processedNew += batch.length;
    if (onProgress) onProgress(cacheHits + processedNew, cacheHits + pending.length, cacheHits);
  }

  const workerCount = Math.max(1, Math.min(concurrency, batches.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < batches.length) {
        const current = nextIdx++;
        await runBatch(current);
      }
    })
  );

  return { decisions, lowConfidenceKeys, failedKeys };
}
