import { Prisma, PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

export interface BaseClassification {
  subject: string;
  chapter: string;
  stage: 'EXACT_MAP' | 'WORD_BOUNDARY_SPLIT' | 'GEMINI_VERIFIED' | 'WORD_BOUNDARY_FALLBACK' | 'UNMAPPED';
  needsAiReview: boolean;
  sourceTag: string;
}

export function normTag(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&amp;/g, '&')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\s+/g, ' ');
}

export function escapeLatexDollars(text: string): string {
  if (!text) return text;
  const parts = text.split('$');
  if (parts.length === 1) return text;
  if ((parts.length - 1) % 2 === 0) {
    return text.replace(/\$(\d+)/g, '\\$$$1');
  }
  return text.replace(/\$/g, '\\$');
}

export function cleanOptionText(opt: any, label: string): string {
  if (!opt || String(opt).trim().length === 0) {
    return `Option ${label}`;
  }
  return escapeLatexDollars(String(opt).trim());
}

export function extractBaseShift(filename: string, testTitle: string): string {
  const match = (filename + ' ' + testTitle).match(/Shift[\s_]?(\d+)/i);
  if (match) return `Shift ${match[1]}`;
  return 'Single Shift';
}

export function normalizeDbShift(dbShift: string): string {
  const withoutPaper = dbShift.replace(/\s*•\s*Paper\s*\d+$/i, '').trim();
  const m = withoutPaper.match(/Shift\s*\d+/i);
  if (m) return `Shift ${m[0].replace(/\D+/g, '')}`;
  return withoutPaper;
}

export function getAllJsonFiles(dir: string): string[] {
  let results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      results = results.concat(getAllJsonFiles(fullPath));
    } else if (file.endsWith('.json')) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

export function loadDotEnvIfNeeded() {
  if (process.env.GEMINI_API_KEY && process.env.DATABASE_URL) return;
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

export function matchWordBoundaryRule(text: string, rules: Array<[string, RegExp]>): string | null {
  for (const [chapter, regex] of rules) {
    if (regex.test(text)) return chapter;
  }
  return null;
}

export function resolvePhaseTaxonomyIds(
  classification: { subject: string; chapter: string },
  subMap: Map<string, string>,
  chMap: Map<string, Map<string, string>>
): { subjectId: string; chapterId: string } {
  const subjectId = subMap.get(classification.subject);
  if (!subjectId) {
    throw new Error(`Subject not found in phase: "${classification.subject}"`);
  }
  const chs = chMap.get(subjectId);
  const chapterId = chs?.get(classification.chapter);
  if (!chapterId) {
    throw new Error(
      `Chapter "${classification.chapter}" not found under subject "${classification.subject}"`
    );
  }
  return { subjectId, chapterId };
}

/**
 * Applies in-place updates on `Question` (`subjectId`, `chapterId`) in batches of 500
 * while keeping all Question IDs and user relations 100% intact.
 */
export async function applyBatchedTaxonomyUpdates(
  prisma: PrismaClient,
  updates: Array<{ id: string; subjectId: string; chapterId: string }>
) {
  const BATCH_SIZE = 500;
  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const chunk = updates.slice(i, i + BATCH_SIZE);
    const values = Prisma.join(
      chunk.map(u => Prisma.sql`(${u.id}, ${u.subjectId}, ${u.chapterId})`)
    );
    await prisma.$executeRaw`
      UPDATE "Question" AS q
      SET "subjectId" = v.sub_id, "chapterId" = v.ch_id
      FROM (VALUES ${values}) AS v(id, sub_id, ch_id)
      WHERE q.id = v.id
    `;
  }
}
