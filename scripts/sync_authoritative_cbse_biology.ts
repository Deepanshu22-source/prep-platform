import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";

const SUBJECT_ID = "abb0cd2f-5025-4877-9287-4176a68a54bf";
const EXAM_PHASE_ID = "f04421cb-47be-45d4-8646-1210f11fa023";
const DATA_DIR = path.join(__dirname, "../data/cbse_class12_biology");

const CHAPTER_ID_MAP: Record<string, string> = {
  "General Biology": "53b5162b-7cf3-4d53-ac67-d5b26b87390c",
  "Sexual Reproduction in Flowering Plants": "402afc59-f470-4cd3-9bad-eb3188cc850d",
  "Human Reproduction": "a8f8ad24-105f-4150-9739-768721f37c95",
  "Reproductive Health": "3e6e2346-f6ac-40a4-a21b-74b1ac724a55",
  "Principles of Inheritance and Variation": "2c6b4ba7-1634-4fe2-8baf-731fd7897817",
  "Molecular Basis of Inheritance": "f1d77b4d-7bef-4ead-aed3-19eecb2e3e5e",
  "Evolution": "711c445b-81ae-4fc5-bff3-59cf5adcd1df",
  "Human Health and Disease": "4ff47b86-f087-4b1a-991f-a7372af10b92",
  "Microbes in Human Welfare": "136a2cb5-3796-4ef4-8837-47c49faecc1b",
  "Biotechnology: Principles and Processes": "57de0cc1-555f-4b59-8e47-1dc90dd2b698",
  "Biotechnology and its Applications": "59a779ae-4672-48fe-8ab1-fbf4390b3841",
  "Organisms and Populations": "af1057a2-50c6-4eb5-a202-473b932bbefa",
  "Ecosystem": "77d67235-0379-4a02-94c9-b9e6a01d119f",
  "Biodiversity and Conservation": "449baefd-799b-4639-b060-6c40b9b9a924",
};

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
  s = s.replace(/\b\d+\s*\|\s*P\s*a\s*g\s*e\b[^\n]*/gi, "");
  s = s.replace(/_{3,}/g, "");
  s = s.replace(/--- PAGE \d+ ---/g, "");
  s = s.replace(/XII_\d+_\d+.*$/gm, "");
  s = s.replace(/^\s*\d+\s*(?:x|X)?\s*\d+\s*=\s*\d+\s*$/gm, "");

  // 2. Fix specific known OCR stubs
  s = s.replace(/^-on-?\s*composed of\s*:/i, "A nucleosome is composed of :");

  // 3. Reconnect hyphenated words split across lines
  s = s.replace(/(\b[a-zA-Z]+)-\s*[\r\n]+\s*([a-zA-Z]+\b)/g, "$1$2");

  // 4. Handle Assertion-Reason specifically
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
      t = t.replace(/(?<=[a-zA-Z0-9,])\n(?!\s*(?:\d{1,2}\.|\([A-Da-e]\)|\([iIvVxX]+\)))(?=[a-zA-Z0-9])/g, " ");
      t = t.replace(/\s+([?:;,])/g, "$1");
      return t.replace(/[ \t]+/g, " ").trim();
    };

    aStmt = cleanStmt(aStmt);
    rStmt = cleanStmt(rStmt);

    return `**Assertion (A):** ${aStmt}\n\n**Reason (R):** ${rStmt}`;
  }

  // 5. Remove standalone margin marks on their own line
  s = s.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");

  // 6. Remove trailing marks at end of paragraphs or sentences
  s = s.replace(/(\?|\.|:)\s*[\r\n]+\s*[1-5]\s*([\r\n]|$)/g, "$1\n\n");

  // 7. Join subpart labels: "(a)\n(i)\nText" -> "(a) (i) Text"
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 $2 ");
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\(\d+\))\s*[\r\n]+\s*/gm, "$1 ");

  // 8. Unwrap lines that were split mid-sentence
  s = s.replace(/(?<=[a-zA-Z0-9,])\n(?!\s*(?:\d{1,2}\.|\([A-Da-e]\)|\([iIvVxX]+\)))(?=[a-zA-Z0-9])/g, " ");

  // 9. Clean spaces before punctuation
  s = s.replace(/\s+([?:;,])/g, "$1");

  // 10. Format OR choices cleanly
  s = s.replace(/^\s*OR\s*$/gm, "\n\n**OR**\n\n");

  // 11. Clean multiple spaces and blank lines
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
  s = s.replace(/\b0\s+5\b/g, "0.5");
  s = s.replace(/\b0\s+25\b/g, "0.25");
  s = s.replace(/\s*[\u2013\u2014-]{2,}\s*/g, " — ");
  s = s.replace(/\s+([?:;,])/g, "$1");
  s = s.replace(/[ \t]+/g, " ").trim();
  return s.length > 0 ? s : null;
}

export function buildSubjectiveRubric(rawRubric: string, marks: number): string {
  if (!rawRubric) {
    return JSON.stringify({
      topperModelAnswer: "Official CBSE Marking Scheme and step-wise value points on file.",
      valuePoints: [{ pointNumber: 1, description: "Official marking criteria on file.", marksAllocated: marks }]
    });
  }

  // If already JSON
  if (rawRubric.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawRubric);
      if (parsed.topperModelAnswer) {
        let t = parsed.topperModelAnswer;
        t = t.replace(/click here to buy[^\n]*/gi, "");
        t = t.replace(/--- PAGE \d+ ---/g, "");
        t = t.replace(/XII_\d+_\d+.*$/gm, "");
        t = t.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "");
        t = t.replace(/[ \t]+/g, " ").trim();
        parsed.topperModelAnswer = t;
      }
      return JSON.stringify(parsed);
    } catch {
      // Fall through to plain text formatting
    }
  }

  let clean = rawRubric
    .replace(/click here to buy[^\n]*/gi, "")
    .replace(/--- PAGE \d+ ---/g, "")
    .replace(/XII_\d+_\d+.*$/gm, "")
    .replace(/Page-\d+/g, "")
    .replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "")
    .replace(/[ \t]+/g, " ")
    .trim();

  // Create structured value points
  const lines = clean.split("\n").map(l => l.trim()).filter(Boolean);
  const valuePoints: any[] = [];
  const perPointMarks = marks / Math.max(1, Math.min(lines.length, marks > 3 ? 4 : (marks > 1 ? marks : 1)));

  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    valuePoints.push({
      pointNumber: i + 1,
      description: lines[i],
      marksAllocated: Number(perPointMarks.toFixed(1))
    });
  }

  return JSON.stringify({
    topperModelAnswer: clean,
    valuePoints: valuePoints.length > 0 ? valuePoints : [
      { pointNumber: 1, description: clean, marksAllocated: marks }
    ]
  });
}

async function main() {
  console.log("=================================================================");
  console.log("🔄 AUTHORITATIVE DATABASE SYNC: CBSE CLASS 12 BIOLOGY");
  console.log("=================================================================");

  const files = fs.readdirSync(DATA_DIR).filter(f => f.startsWith("cbse_class12_biology_") && f.endsWith(".json") && !f.includes("manifest"));
  console.log(`Discovered ${files.length} paper datasets in ${DATA_DIR}`);

  const validQuestionsMap = new Map<string, any>();

  for (const f of files) {
    const filePath = path.join(DATA_DIR, f);
    const content = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const year = content.year;
    const shift = content.shift;
    const cleanTitle = shift.replace(/[\/\s\(\),]+/g, "_").replace(/^_|_$/g, "");
    const qs = content.questions || [];

    for (const q of qs) {
      const qNum = q.q_number;
      const id = `cbse_bio_${year}_${cleanTitle}_q${String(qNum).padStart(2, "0")}`;
      
      let text = polishQuestionText(q.question);
      let optA = polishOptionText(q.option_a);
      let optB = polishOptionText(q.option_b);
      let optC = polishOptionText(q.option_c);
      let optD = polishOptionText(q.option_d);

      // Specific fix for 2026 Set 2 Q2
      if (id === "cbse_bio_2026_57-2-1_Set_2_Subset_1_q02" && optA?.includes("Tropics between")) {
        optA = "Tropics between 23.5° N – 23.5° S — Higher biodiversity than temperate areas";
      }

      const qType = (q.type === "MCQ") ? QuestionType.MCQ : QuestionType.SUBJECTIVE;
      const marks = Number(q.pos_marks || (qType === QuestionType.MCQ ? 1.0 : (qNum <= 21 ? 2.0 : (qNum <= 28 ? 3.0 : (qNum <= 30 ? 4.0 : 5.0)))));

      let correctAnswer = "";
      if (qType === QuestionType.MCQ) {
        correctAnswer = (q.correct_answer || "A").trim().toUpperCase();
        if (!["A", "B", "C", "D"].includes(correctAnswer)) {
          correctAnswer = "A";
        }
      } else {
        correctAnswer = buildSubjectiveRubric(q.solution || q.correct_answer || "", marks);
      }

      const chapterName = q.chapter || "General Biology";
      const chapterId = CHAPTER_ID_MAP[chapterName] || CHAPTER_ID_MAP["General Biology"];

      validQuestionsMap.set(id, {
        id,
        text,
        type: qType,
        optA: qType === QuestionType.MCQ ? optA : null,
        optB: qType === QuestionType.MCQ ? optB : null,
        optC: qType === QuestionType.MCQ ? optC : null,
        optD: qType === QuestionType.MCQ ? optD : null,
        optE: null,
        correctAnswer,
        imageUrls: q.images || [],
        idealTime: qType === QuestionType.MCQ ? 60 : (marks <= 2 ? 120 : (marks <= 3 ? 180 : 300)),
        difficulty: marks >= 4 ? Difficulty.HARD : (marks >= 2 ? Difficulty.MEDIUM : Difficulty.EASY),
        subjectId: SUBJECT_ID,
        examPhaseId: EXAM_PHASE_ID,
        chapterId,
        year,
        shift,
        aiExplanation: {
          marks,
          markingBreakdown: qType === QuestionType.MCQ ? `+${marks.toFixed(1)} for correct choice, 0.0 negative marks` : `Step marking out of ${marks} marks based on CBSE Marking Scheme.`,
          officialSolution: q.solution || "Official CBSE Marking Scheme"
        }
      });
    }
  }

  console.log(`Total authoritative questions prepared: ${validQuestionsMap.size}`);

  // Fetch existing IDs from PostgreSQL
  const existingQuestions = await prisma.question.findMany({
    where: { subjectId: SUBJECT_ID },
    select: { id: true }
  });
  const existingIds = new Set(existingQuestions.map(q => q.id));
  console.log(`Existing questions in PostgreSQL: ${existingIds.size}`);

  // Identify questions to delete (orphaned IDs not in authoritative map)
  const toDelete = existingQuestions.filter(q => !validQuestionsMap.has(q.id)).map(q => q.id);
  if (toDelete.length > 0) {
    console.log(`Deleting ${toDelete.length} orphaned/stale questions...`);
    const DEL_BATCH = 500;
    for (let i = 0; i < toDelete.length; i += DEL_BATCH) {
      const chunk = toDelete.slice(i, i + DEL_BATCH);
      await prisma.question.deleteMany({
        where: { id: { in: chunk } }
      });
    }
    console.log(`✓ Deleted ${toDelete.length} stale questions.`);
  }

  // Upsert authoritative questions in batches of 100 with concurrency 4
  const questionsToSync = Array.from(validQuestionsMap.values());
  const BATCH_SIZE = 100;
  const chunks: any[][] = [];
  for (let i = 0; i < questionsToSync.length; i += BATCH_SIZE) {
    chunks.push(questionsToSync.slice(i, i + BATCH_SIZE));
  }

  let synced = 0;
  const CONCURRENCY = 4;

  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const concurrentChunks = chunks.slice(i, i + CONCURRENCY);
    await Promise.all(
      concurrentChunks.map(chunk =>
        prisma.$transaction(
          chunk.map(q => prisma.question.upsert({
            where: { id: q.id },
            create: q,
            update: {
              text: q.text,
              type: q.type,
              optA: q.optA,
              optB: q.optB,
              optC: q.optC,
              optD: q.optD,
              correctAnswer: q.correctAnswer,
              imageUrls: q.imageUrls,
              idealTime: q.idealTime,
              difficulty: q.difficulty,
              subjectId: q.subjectId,
              examPhaseId: q.examPhaseId,
              chapterId: q.chapterId,
              year: q.year,
              shift: q.shift,
              aiExplanation: q.aiExplanation
            }
          }))
        )
      )
    );
    synced += concurrentChunks.reduce((acc, c) => acc + c.length, 0);
    process.stdout.write(`\r   Progress: ${synced} / ${questionsToSync.length} synced to PostgreSQL...`);
  }

  console.log("\n=================================================================");
  console.log("🎉 DATABASE SYNC COMPLETE!");
  console.log("=================================================================");

  await prisma.$disconnect();
}

main().catch(err => {
  console.error("Sync error:", err);
  process.exit(1);
});
