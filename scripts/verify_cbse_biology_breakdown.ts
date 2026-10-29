import { prisma } from "../src/lib/prisma";

const SUBJECT_ID = "abb0cd2f-5025-4877-9287-4176a68a54bf";

async function main() {
  const questions = await prisma.question.findMany({
    where: { subjectId: SUBJECT_ID },
    select: {
      id: true,
      year: true,
      shift: true,
      type: true,
      text: true,
      correctAnswer: true,
      imageUrls: true,
    },
    orderBy: [
      { year: "desc" },
      { shift: "asc" },
      { id: "asc" }
    ]
  });

  console.log(`Total questions in PostgreSQL: ${questions.length}`);

  // Group by year and shift
  const paperMap = new Map<string, { year: number; shift: string; mcq: number; subjective: number; total: number; diagrams: number }>();

  let ptoCount = 0;
  let emptyBracesCount = 0;
  let standaloneMarksCount = 0;
  let brokenLineWrapCount = 0;

  for (const q of questions) {
    const key = `${q.year} - ${q.shift}`;
    if (!paperMap.has(key)) {
      paperMap.set(key, { year: q.year || 0, shift: q.shift || "", mcq: 0, subjective: 0, total: 0, diagrams: 0 });
    }
    const entry = paperMap.get(key)!;
    entry.total += 1;
    if (q.type === "MCQ") entry.mcq += 1;
    else entry.subjective += 1;
    if (Array.isArray(q.imageUrls) && q.imageUrls.length > 0) entry.diagrams += q.imageUrls.length;

    if (/\b(?:p\.?t\.?o\.?)\b/i.test(q.text)) ptoCount++;
    if (/\{\s*\}|\[\s*\]/.test(q.text)) emptyBracesCount++;
    if (/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½)\s*$/m.test(q.text)) standaloneMarksCount++;
    if (/[a-zA-Z0-9,]\n(?!\s*(?:\d{1,2}\.|\([A-Da-e]\)|\([iIvVxX]+\)))[a-zA-Z0-9]/.test(q.text)) brokenLineWrapCount++;
  }

  console.log("\nQuality Audit:");
  console.log(`- Questions with P.T.O.: ${ptoCount}`);
  console.log(`- Questions with empty braces: ${emptyBracesCount}`);
  console.log(`- Questions with standalone margin marks: ${standaloneMarksCount}`);
  console.log(`- Questions with mid-sentence line wraps: ${brokenLineWrapCount}`);

  console.log(`\nTotal Papers: ${paperMap.size}`);
  
  // Find any papers with < 26 questions (or non-standard)
  console.log("\nPapers Breakdown (sorted by year desc):");
  const sortedKeys = Array.from(paperMap.keys()).sort((a, b) => {
    const pa = paperMap.get(a)!;
    const pb = paperMap.get(b)!;
    if (pb.year !== pa.year) return pb.year - pa.year;
    return pa.shift.localeCompare(pb.shift);
  });

  let anomalousPapers = 0;
  for (const k of sortedKeys) {
    const p = paperMap.get(k)!;
    const isAnomalous = (p.year >= 2021 && p.total !== 33) || (p.year < 2021 && p.total !== 26 && p.total !== 27);
    if (isAnomalous) {
      console.log(`  ⚠️  [${k}]: ${p.total} Qs (MCQ: ${p.mcq}, Sub: ${p.subjective}, Diag: ${p.diagrams})`);
      anomalousPapers++;
    }
  }

  if (anomalousPapers === 0) {
    console.log("✅ ALL papers strictly have standard complete question counts (33 Qs for 2021-2026, 26-27 Qs for 2015-2020)!");
  } else {
    console.log(`Total anomalous papers: ${anomalousPapers}`);
  }
}

main().catch(console.error);
