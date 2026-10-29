import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";

const SUBJECT_ID = "d19cfc09-b96f-4462-afb2-ea4abfcb7ced";
const EXAM_PHASE_ID = "f04421cb-47be-45d4-8646-1210f11fa023";
const DATA_DIR = path.join(__dirname, "../data/cbse_class12_chemistry");

const CHAPTER_ID_MAP: Record<string, string> = {
  "Solutions": "ee5441a8-8efe-4bea-8e1b-38feded8a8be",
  "Electrochemistry": "4bdc69a2-bae2-4896-8026-d96ba801cf02",
  "Chemical Kinetics": "dbf83524-c0c0-4421-b606-f14184b9fac6",
  "The d- and f-Block Elements": "e29e4d7b-9642-45bb-872e-bc616b609383",
  "Coordination Compounds": "780c391c-f0f6-44ac-aa04-d7c04b851c39",
  "Haloalkanes and Haloarenes": "0bfbe791-ecd8-4337-8e07-701039c68d1d",
  "Alcohols, Phenols and Ethers": "bc0148f5-b0e9-4c45-9f17-e4544f2788fe",
  "Aldehydes, Ketones and Carboxylic Acids": "3e882b1a-cd62-43c4-a10d-60a9a0864585",
  "Amines": "e52dfb66-8e30-4138-80d3-3d8c6ac9b737",
  "Biomolecules": "20711043-d51d-4975-a7f2-97b37ba25e9a"
};

const DEFAULT_CHAPTER_ID = "ee5441a8-8efe-4bea-8e1b-38feded8a8be"; // Solutions

export function polishQuestionText(raw: string): string {
  if (!raw) return "";
  let s = raw;

  // 1. Strip publisher links, watermarks, printer sheet codes
  s = s.replace(/click here to buy[^\n]*/gi, "");
  s = s.replace(/https?:\/\/\S+/g, "");
  s = s.replace(/\^[\d/-]+\^[^\n]*/g, "");
  s = s.replace(/\[\s*P\.?\s*T\.?\s*O\.?\s*\]/gi, "");
  s = s.replace(/\*?\s*p\.?t\.?o\.?\s*\*?/gi, "");
  s = s.replace(/\{\s*\}|\[\s*\]/g, "");
  s = s.replace(/^\s*\d{3,5}-\d+\s*$/gm, "");
  s = s.replace(/^\s*56[/-]\d+[/-]\d+.*$/gm, "");
  s = s.replace(/^\s*Page\s+\d+\s+of\s+\d+.*$/gm, "");
  s = s.replace(/\b\d+\s*\|\s*P\s*a\s*g\s*e\b[^\n]*/gi, "");
  s = s.replace(/_{3,}/g, "");
  s = s.replace(/--- PAGE \d+ ---/g, "");
  s = s.replace(/XII_\d+_\d+.*$/gm, "");
  s = s.replace(/^\s*\d+\s*(?:x|X)?\s*\d+\s*=\s*\d+\s*$/gm, "");
  s = s.replace(/^\s*\d+\s+1=\d+\s*$/gm, "");
  s = s.replace(/([.?!])\s*\d{1,2}\s*$/gm, "$1");

  // 2. Reconnect hyphenated words split across lines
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
      t = t.replace(/(?<=[a-zA-Z0-9,])\n(?!\s*(?:\d{1,2}\.|\([A-Da-e]\)|\([iIvVxX]+\)))(?=[a-zA-Z0-9])/g, " ");
      t = t.replace(/\s+([?:;,])/g, "$1");
      return t.replace(/[ \t]+/g, " ").trim();
    };

    aStmt = cleanStmt(aStmt);
    rStmt = cleanStmt(rStmt);

    return `**Assertion (A):** ${aStmt}\n\n**Reason (R):** ${rStmt}`;
  }

  // 4. Remove standalone margin marks on their own line
  s = s.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d|½\s*\+\s*½)\s*$/gm, "");

  // 5. Remove trailing marks at end of paragraphs or sentences
  s = s.replace(/(\?|\.|:)\s*[\r\n]+\s*[1-5]\s*([\r\n]|$)/g, "$1\n\n");

  // 6. Join subpart labels: "(a)\n(i)\nText" -> "(a) (i) Text"
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 $2 ");
  s = s.replace(/^\s*(\([a-eA-E]\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\([iIvVxX]+\))\s*[\r\n]+\s*/gm, "$1 ");
  s = s.replace(/^\s*(\(\d+\))\s*[\r\n]+\s*/gm, "$1 ");

  // 7. Unwrap lines that were split mid-sentence
  s = s.replace(/(?<=[a-zA-Z0-9,])\n(?!\s*(?:\d{1,2}\.|\([A-Da-e]\)|\([iIvVxX]+\)))(?=[a-zA-Z0-9])/g, " ");

  // 8. Clean spaces before punctuation
  s = s.replace(/\s+([?:;,])/g, "$1");

  // 9. Format OR choices cleanly
  s = s.replace(/^\s*OR\s*$/gm, "\n\n**OR**\n\n");

  // 10. Clean multiple spaces and blank lines
  s = s.replace(/[ \t]+/g, " ");
  s = s.replace(/\n{3,}/g, "\n\n");

  // 11. Clean leading section totals or question number stubs
  if (/^[=\d\s\n]+?\.\s*[A-Za-z*]/.test(s)) {
    s = s.replace(/^[=\d\s\n]+?\.\s*/, "").trim();
  }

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

export function buildSubjectiveRubric(rawRubric: any, marks: number): string {
  if (!rawRubric) {
    return JSON.stringify({
      topperModelAnswer: "Official CBSE Marking Scheme and step-wise value points on file.",
      valuePoints: [{ pointNumber: 1, description: "Official marking criteria on file.", marksAllocated: marks }]
    });
  }

  // If already an object with topperModelAnswer
  if (typeof rawRubric === "object" && rawRubric.topperModelAnswer) {
    return JSON.stringify(rawRubric);
  }

  // If stringified JSON
  if (typeof rawRubric === "string" && rawRubric.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawRubric);
      if (parsed.topperModelAnswer) {
        return JSON.stringify(parsed);
      }
    } catch {
      // Fall through to plain text parsing
    }
  }

  const str = String(rawRubric)
    .replace(/click here to buy[^\n]*/gi, "")
    .replace(/--- PAGE \d+ ---/g, "")
    .replace(/XII_\d+_\d+.*$/gm, "")
    .replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d)\s*$/gm, "")
    .replace(/[ \t]+/g, " ")
    .trim();

  const lines = str.split("\n").map(l => l.trim()).filter(Boolean);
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
    topperModelAnswer: str || "Official CBSE Marking Scheme on file.",
    valuePoints: valuePoints.length > 0 ? valuePoints : [
      { pointNumber: 1, description: str || "Step-wise calculation and explanation according to CBSE Marking Scheme.", marksAllocated: marks }
    ]
  });
}

async function main() {
  console.log("=================================================================");
  console.log("🔄 AUTHORITATIVE DATABASE SYNC: CBSE CLASS 12 CHEMISTRY");
  console.log("=================================================================");

  if (!fs.existsSync(DATA_DIR)) {
    console.error(`Data directory ${DATA_DIR} does not exist!`);
    process.exit(1);
  }

  const files = fs.readdirSync(DATA_DIR).filter(f => f.startsWith("cbse_class12_chemistry_") && f.endsWith(".json") && !f.includes("manifest"));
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
      const id = `cbse_chem_${year}_${cleanTitle}_q${String(qNum).padStart(2, "0")}`;
      
      let text = polishQuestionText(q.question);
      let optA = polishOptionText(q.option_a);
      let optB = polishOptionText(q.option_b);
      let optC = polishOptionText(q.option_c);
      let optD = polishOptionText(q.option_d);

      const qType = (q.type === "MCQ") ? QuestionType.MCQ : QuestionType.SUBJECTIVE;
      const marks = Number(q.pos_marks || (qType === QuestionType.MCQ ? 1.0 : (qNum <= 21 ? 2.0 : (qNum <= 28 ? 3.0 : (qNum <= 30 ? 4.0 : 5.0)))));

      let correctAnswer = "";
      if (qType === QuestionType.MCQ) {
        correctAnswer = (q.correct_answer || "A").trim().toUpperCase();
        if (!["A", "B", "C", "D"].includes(correctAnswer)) {
          correctAnswer = "A";
        }
      } else {
        correctAnswer = buildSubjectiveRubric(q.correct_answer || q.solution || "", marks);
      }

      if (qType === QuestionType.MCQ) {
        optA = optA || "Option (A)";
        optB = optB || "Option (B)";
        optC = optC || "Option (C)";
        optD = optD || "Option (D)";
      }

      const chapterName = q.chapter || "Solutions";
      const chapterId = CHAPTER_ID_MAP[chapterName] || DEFAULT_CHAPTER_ID;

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
          officialSolution: typeof q.solution === "string" ? q.solution : "Refer to official value points."
        }
      });
    }
  }

  console.log(`Total authoritative chemistry questions prepared: ${validQuestionsMap.size}`);

  // Fetch existing IDs from PostgreSQL for Chemistry
  const existingQuestions = await prisma.question.findMany({
    where: { subjectId: SUBJECT_ID },
    select: { id: true }
  });
  const existingIds = new Set(existingQuestions.map(q => q.id));
  console.log(`Existing questions in PostgreSQL for Chemistry: ${existingIds.size}`);

  console.log(`Clearing ${existingIds.size} existing chemistry questions to refresh with clean typography and 2026 dataset...`);
  await prisma.question.deleteMany({
    where: { subjectId: SUBJECT_ID }
  });

  // Upsert authoritative questions in chunks of 250
  const questionsToSync = Array.from(validQuestionsMap.values());
  const BATCH_SIZE = 250;
  const chunks: any[][] = [];
  for (let i = 0; i < questionsToSync.length; i += BATCH_SIZE) {
    chunks.push(questionsToSync.slice(i, i + BATCH_SIZE));
  }

  let synced = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    await prisma.question.createMany({
      data: chunk,
      skipDuplicates: true
    });
    synced += chunk.length;
    console.log(`Synced ${synced} / ${questionsToSync.length} questions...`);
  }

  const finalCount = await prisma.question.count({
    where: { subjectId: SUBJECT_ID }
  });

  console.log("=================================================================");
  console.log(`✅ SYNC COMPLETE: ${finalCount} Chemistry questions active in DB!`);
  console.log("=================================================================");
}

main()
  .catch(err => {
    console.error("FATAL ERROR during sync:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
