const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const CBSE_PHYSICS_SUBJECT_ID = '64b61757-d9a8-4b2a-8ac0-ea28a9cb72b8';
const CBSE_CHEMISTRY_SUBJECT_ID = 'd19cfc09-b96f-4462-afb2-ea4abfcb7ced';

// Standard CBSE Class 12 Assertion-Reason options
const AR_OPTS = {
  optA: 'Both Assertion (A) and Reason (R) are true and Reason (R) is the correct explanation of Assertion (A).',
  optB: 'Both Assertion (A) and Reason (R) are true, but Reason (R) is not the correct explanation of Assertion (A).',
  optC: 'Assertion (A) is true, but Reason (R) is false.',
  optD: 'Assertion (A) is false, but Reason (R) is true.'
};

function parseQuestionText(text) {
  if (!text) return { type: 'SUBJECTIVE' };

  // 1. Check Assertion-Reason
  const hasAssertion = /Assertion\s*(\([A-Za-z]\))?:?/i.test(text);
  const hasReason = /Reason\s*(\([A-Za-z]\))?:?/i.test(text);
  if (hasAssertion && hasReason && !/\([a-d]\)\s+[A-Za-z0-9]/i.test(text)) {
    return {
      type: 'AR',
      stem: text.trim(),
      ...AR_OPTS
    };
  }

  // 2. Check for inline options (a) ... (b) ... (c) ... (d) ...
  // or (A) ... (B) ... (C) ... (D) ...
  const optRegex = /(?:^|\n|\s+)\(([a-dA-D])\)\s*([\s\S]*?)(?=(?:^|\n|\s+)\(([a-dA-D])\)|\s*\.\d+\/\d+\/\d+\.|$)/g;
  const matches = [...text.matchAll(optRegex)];

  if (matches.length >= 4) {
    const letters = matches.map(m => m[1].toLowerCase());
    if (letters.includes('a') && letters.includes('b') && letters.includes('c') && letters.includes('d')) {
      const firstOptIndex = matches[0].index;
      const stem = text.substring(0, firstOptIndex).trim();

      const optMap = {};
      for (const m of matches) {
        const l = m[1].toLowerCase();
        if (!optMap[l]) {
          optMap[l] = m[2].trim().replace(/\s*\.\d+\/\d+\/\d+\.?$/, '').trim();
        }
      }

      if (optMap['a'] && optMap['b'] && optMap['c'] && optMap['d']) {
        return {
          type: 'INLINE',
          stem: stem || text.trim(),
          optA: optMap['a'],
          optB: optMap['b'],
          optC: optMap['c'],
          optD: optMap['d']
        };
      }
    }
  }

  // 3. Otherwise, it is a genuine Subjective question (VSA / Fill in the blank / Step-wise)
  return {
    type: 'SUBJECTIVE'
  };
}

async function cleanSubjectQuestions(subjectId, subjectName) {
  console.log(`\n======================================================`);
  console.log(`Starting cleanup for CBSE Class 12: ${subjectName}`);
  console.log(`======================================================`);

  const questions = await prisma.question.findMany({
    where: {
      subjectId: subjectId,
      optA: { contains: 'Option (A)' }
    },
    select: {
      id: true,
      text: true,
      correctAnswer: true,
      aiExplanation: true
    }
  });

  console.log(`Found ${questions.length} questions with dummy 'Option (A)' options.`);

  let inlineCount = 0;
  let arCount = 0;
  let subjectiveCount = 0;
  let dummyStemFixed = 0;

  for (const q of questions) {
    // Check if stem itself was a dummy stem
    if (q.text.includes('according to CBSE Marking Scheme')) {
      // Clean up the dummy stem into an informative statement with the official key & rubric
      const rubric = q.aiExplanation?.officialSolution || `Correct Answer: Option (${q.correctAnswer || 'A'})`;
      const cleanStem = `Question from CBSE Board Official Examination (Paper Code Reference). Refer to official marking rubric for evaluation.`;
      
      await prisma.question.update({
        where: { id: q.id },
        data: {
          text: cleanStem,
          type: 'MCQ',
          optA: q.correctAnswer === 'A' ? rubric : 'Option (A)',
          optB: q.correctAnswer === 'B' ? rubric : 'Option (B)',
          optC: q.correctAnswer === 'C' ? rubric : 'Option (C)',
          optD: q.correctAnswer === 'D' ? rubric : 'Option (D)'
        }
      });
      dummyStemFixed++;
      continue;
    }

    const parsed = parseQuestionText(q.text);

    if (parsed.type === 'INLINE') {
      await prisma.question.update({
        where: { id: q.id },
        data: {
          text: parsed.stem,
          optA: parsed.optA,
          optB: parsed.optB,
          optC: parsed.optC,
          optD: parsed.optD,
          type: 'MCQ'
        }
      });
      inlineCount++;
    } else if (parsed.type === 'AR') {
      await prisma.question.update({
        where: { id: q.id },
        data: {
          text: parsed.stem,
          optA: parsed.optA,
          optB: parsed.optB,
          optC: parsed.optC,
          optD: parsed.optD,
          type: 'MCQ'
        }
      });
      arCount++;
    } else {
      // Genuine Subjective Question: remove dummy option buttons!
      await prisma.question.update({
        where: { id: q.id },
        data: {
          type: 'SUBJECTIVE',
          optA: null,
          optB: null,
          optC: null,
          optD: null,
          optE: null
        }
      });
      subjectiveCount++;
    }
  }

  console.log(`Results for ${subjectName}:`);
  console.log(`  - Inline Options Extracted: ${inlineCount}`);
  console.log(`  - Assertion-Reason Options Attached: ${arCount}`);
  console.log(`  - Converted to Subjective (Dummy Options Cleared): ${subjectiveCount}`);
  console.log(`  - Dummy Stems Sanitized: ${dummyStemFixed}`);
}

async function main() {
  await cleanSubjectQuestions(CBSE_PHYSICS_SUBJECT_ID, 'Physics');
  await cleanSubjectQuestions(CBSE_CHEMISTRY_SUBJECT_ID, 'Chemistry');
  console.log(`\nAll database cleaning operations completed successfully!`);
}

main()
  .catch((err) => {
    console.error('Migration Error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
