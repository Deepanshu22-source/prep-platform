import { prisma } from "../src/lib/prisma";

const SUBJECT_ID = "abb0cd2f-5025-4877-9287-4176a68a54bf";

export function polishQuestionText(raw: string): string {
  if (!raw) return "";
  let s = raw;

  // 1. Strip publisher links, watermarks, printer sheet codes
  s = s.replace(/click here to buy[^\n]*/gi, "");
  s = s.replace(/https?:\/\/\S+/g, "");
  s = s.replace(/\*?\s*p\.?t\.?o\.?\s*\*?/gi, "");
  s = s.replace(/\{\s*\}|\[\s*\]/g, "");
  s = s.replace(/^\s*\d{3,5}-\d+\s*$/gm, "");
  s = s.replace(/^\s*57[/-]\d+[/-]\d+.*$/gm, "");
  s = s.replace(/^\s*Page\s+\d+\s+of\s+\d+.*$/gm, "");
  s = s.replace(/_{3,}/g, "");
  s = s.replace(/--- PAGE \d+ ---/g, "");
  s = s.replace(/XII_\d+_\d+.*$/gm, "");

  // 2. Reconnect hyphenated words split across lines: "off-\nsprings" -> "offspring"
  s = s.replace(/(\b[a-zA-Z]+)-\s*[\r\n]+\s*([a-zA-Z]+\b)/g, "$1$2");

  // 3. Handle Assertion-Reason specifically
  if ((s.includes("Assertion (A)") || s.includes("Assertion(A)")) && 
      (s.includes("Reason (R)") || s.includes("Reason(R)"))) {
    const ma = s.match(/Assertion\s*\(A\)\s*[\*:\s]*([\s\S]*?)(?=Reason\s*\(R\)|$)/i);
    const mr = s.match(/Reason\s*\(R\)\s*[\*:\s]*([\s\S]*)/i);
    let aStmt = ma ? ma[1].replace(/^[\*:\s]+/, "").replace(/[\*:\s]+$/, "").trim() : "";
    let rStmt = mr ? mr[1].replace(/^[\*:\s]+/, "").replace(/[\*:\s]+$/, "").trim() : "";

    const cleanStmt = (stmt: string) => {
      let t = stmt;
      t = t.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");
      t = t.replace(/(\?|\.|:)\s*[\r\n]+\s*[1-5]\s*([\r\n]|$)/g, "$1\n\n");
      t = t.replace(/(?<=[a-zA-Z0-9,])\n(?=[a-zA-Z0-9])/g, " ");
      t = t.replace(/\s+([?:;,])/g, "$1");
      return t.replace(/[ \t]+/g, " ").trim();
    };

    aStmt = cleanStmt(aStmt);
    rStmt = cleanStmt(rStmt);

    return `**Assertion (A):** ${aStmt}\n\n**Reason (R):** ${rStmt}`;
  }

  // 4. Remove standalone margin marks on their own line
  s = s.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");

  // 5. Remove trailing marks at end of paragraphs or sentences
  s = s.replace(/(\?|\.|:)\s*[\r\n]+\s*[1-5]\s*([\r\n]|$)/g, "$1\n\n");

  // 6. Join subpart labels: "(a)\n(i)\nText" -> "(a) (i) Text"
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 $2 ");
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\(\d+\))\s*[\r\n]+\s*/gm, "$1 ");

  // 7. Unwrap lines that were split mid-sentence
  s = s.replace(/(?<=[a-zA-Z0-9,])\n(?=[a-zA-Z0-9])/g, " ");

  // 8. Clean spaces before punctuation
  s = s.replace(/\s+([?:;,])/g, "$1");

  // 9. Format OR choices cleanly
  s = s.replace(/^\s*OR\s*$/gm, "\n\n**OR**\n\n");

  // 10. Clean multiple spaces and blank lines
  s = s.replace(/[ \t]+/g, " ");
  s = s.replace(/\n{3,}/g, "\n\n");

  return s.trim();
}

export function polishOptionText(opt?: string | null): string | null {
  if (!opt || typeof opt !== "string") return null;
  let s = opt.trim();
  s = s.replace(/click here to buy[^\n]*/gi, "");
  s = s.replace(/https?:\/\/\S+/g, "");
  s = s.replace(/^\([A-Da-d]\)\s*/, "");
  s = s.replace(/^[A-Da-d]\.\s*/, "");
  s = s.replace(/[\r\n]+/g, " ");
  s = s.replace(/\s*[\u2013\u2014-]{2,}\s*/g, " — ");
  s = s.replace(/\s+([?:;,])/g, "$1");
  s = s.replace(/[ \t]+/g, " ").trim();
  return s.length > 0 ? s : null;
}

export function polishSubjectiveSolution(correctAnswer: string): string {
  if (!correctAnswer || !correctAnswer.startsWith("{")) return correctAnswer;
  try {
    const rubric = JSON.parse(correctAnswer);
    if (rubric.topperModelAnswer) {
      let t = rubric.topperModelAnswer;
      t = t.replace(/click here to buy[^\n]*/gi, "");
      t = t.replace(/--- PAGE \d+ ---/g, "");
      t = t.replace(/XII_\d+_\d+.*$/gm, "");
      t = t.replace(/Page-\d+/g, "");
      t = t.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");
      t = t.replace(/[ \t]+/g, " ").trim();
      rubric.topperModelAnswer = t;
    }
    if (Array.isArray(rubric.valuePoints)) {
      rubric.valuePoints = rubric.valuePoints.map((vp: any) => {
        let desc = vp.description || "";
        desc = desc.replace(/click here to buy[^\n]*/gi, "");
        desc = desc.replace(/--- PAGE \d+ ---/g, "");
        desc = desc.replace(/XII_\d+_\d+.*$/gm, "");
        desc = desc.replace(/Page-\d+/g, "");
        desc = desc.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");
        desc = desc.replace(/[ \t]+/g, " ").trim();
        return {
          ...vp,
          description: desc
        };
      });
    }
    return JSON.stringify(rubric);
  } catch {
    return correctAnswer;
  }
}

async function main() {
  console.log("=================================================================");
  console.log("✨ POLISHING ALL CBSE CLASS 12 BIOLOGY QUESTIONS (USER POV)");
  console.log("=================================================================");

  const questions = await prisma.question.findMany({
    where: { subjectId: SUBJECT_ID },
    select: {
      id: true,
      text: true,
      type: true,
      optA: true,
      optB: true,
      optC: true,
      optD: true,
      correctAnswer: true,
      imageUrls: true,
      aiExplanation: true
    }
  });

  console.log(`Found ${questions.length} questions in PostgreSQL database.`);

  let updatedCount = 0;
  const updates: any[] = [];

  for (const q of questions) {
    const cleanedText = polishQuestionText(q.text);
    const cleanedOptA = polishOptionText(q.optA);
    const cleanedOptB = polishOptionText(q.optB);
    const cleanedOptC = polishOptionText(q.optC);
    const cleanedOptD = polishOptionText(q.optD);
    const cleanedCorrect = q.type === "SUBJECTIVE" 
      ? polishSubjectiveSolution(q.correctAnswer)
      : q.correctAnswer;

    // Check specific fix for Q2 (2026 Set 2) option A
    let finalOptA = cleanedOptA;
    if (q.id === "cbse_bio_2026_57-2-1_Set_2_Subset_1_q02" && cleanedOptA?.includes("Tropics between")) {
      finalOptA = "Tropics between 23.5° N – 23.5° S — Higher biodiversity than temperate areas";
    }

    const hasChanges = 
      cleanedText !== q.text ||
      finalOptA !== q.optA ||
      cleanedOptB !== q.optB ||
      cleanedOptC !== q.optC ||
      cleanedOptD !== q.optD ||
      cleanedCorrect !== q.correctAnswer;

    if (hasChanges) {
      updates.push({
        id: q.id,
        text: cleanedText,
        optA: finalOptA,
        optB: cleanedOptB,
        optC: cleanedOptC,
        optD: cleanedOptD,
        correctAnswer: cleanedCorrect
      });
      updatedCount++;
    }
  }

  console.log(`Questions requiring formatting refinement: ${updatedCount} / ${questions.length}`);

  // Batch update in PostgreSQL using transactions of 100
  const BATCH_SIZE = 100;
  let saved = 0;

  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const chunk = updates.slice(i, i + BATCH_SIZE);
    await prisma.$transaction(
      chunk.map(u => prisma.question.update({
        where: { id: u.id },
        data: {
          text: u.text,
          optA: u.optA,
          optB: u.optB,
          optC: u.optC,
          optD: u.optD,
          correctAnswer: u.correctAnswer
        }
      }))
    );
    saved += chunk.length;
    process.stdout.write(`\r   Progress: ${saved} / ${updates.length} polished questions saved...`);
  }

  console.log("\n=================================================================");
  console.log("🎉 ALL QUESTIONS POLISHED TO PERFECTION!");
  console.log("=================================================================");

  await prisma.$disconnect();
}

main().catch(err => {
  console.error("Polishing error:", err);
  process.exit(1);
});
