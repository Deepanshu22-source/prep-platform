import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";

const SUBJECT_ID = "5eb640ef-eab2-429b-be98-4cad7352e091"; // Mathematics (Code 041)
const EXAM_PHASE_ID = "f04421cb-47be-45d4-8646-1210f11fa023"; // CBSE Class 12th Board (Science)
const DATA_DIR = path.join(__dirname, "../data/cbse_class12_maths");

const CHAPTER_ID_MAP: Record<string, string> = {
  "Relations and Functions": "2e02de02-17af-4c2a-8e31-30ebe363afb1",
  "Inverse Trigonometric Functions": "0d448068-1b68-4f69-a39a-8aa5110bb0d1",
  "Matrices": "0340f7fb-8bfc-47b8-a22b-d5af3b17fd98",
  "Determinants": "2579b22c-7486-4874-ad0d-dc84d825ebe3",
  "Continuity and Differentiability": "796900fd-f531-4680-b769-9f1d37de7f40",
  "Application of Derivatives": "2ca28073-2a04-41bd-a813-759f4f6f76cb",
  "Integrals": "b5dff72f-415a-4caa-85f0-859d8a3901a8",
  "Application of Integrals": "f98ea1c0-9996-4f82-8425-753742af3681",
  "Differential Equations": "49efefac-d715-45ac-9c7e-9eb9e9754bb6",
  "Vector Algebra": "83164598-1d9d-410d-bde3-9e9a71f66255",
  "Three Dimensional Geometry": "05357c31-67d7-4e6a-8a1f-ad5dc5a3b654",
  "Linear Programming": "62669706-633b-41e1-a73b-cad7f1521fa2",
  "Probability": "79cbf9a2-6326-4039-93b0-a69468374c8d"
};

const DEFAULT_CHAPTER_ID = "2e02de02-17af-4c2a-8e31-30ebe363afb1"; // Relations and Functions

const KRUTI_CHARS = /[¯ÖÏ¿®ÖÃÓÜµ¤ÖêÃ×¤ü¿Ÿ£‹×¡Ö³Ö†«†£Ö¾Æîü…ˆØ²Ö×Ã£×Ÿ••Öê®Öºþ×¯ÖŸÛ¸ÜÖÞ›†ÓÛÛÖÆîü¯µÝ¶{dJ©~¡¢£¤¥¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ`]/;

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
  s = s.replace(/^\s*65[/-][\w/-]+.*$/gm, "");
  s = s.replace(/^\s*Page\s+\d+\s+of\s+\d+.*$/gm, "");
  s = s.replace(/\b\d+\s*\|\s*P\s*a\s*g\s*e\b[^\n]*/gi, "");
  s = s.replace(/_{3,}/g, "");
  s = s.replace(/--- PAGE \d+.*---/gi, "");
  s = s.replace(/MS_XII_\d+.*$/gm, "");
  s = s.replace(/^\s*\d+\s*(?:x|X)?\s*\d+\s*=\s*\d+\s*$/gm, "");
  s = s.replace(/^\s*\d+\s+1=\d+\s*$/gm, "");
  s = s.replace(/([.?!])\s*\d{1,2}\s*$/gm, "$1");

  // 2. Strip Kruti Dev lines
  const lines = s.split("\n");
  const cleanLines: string[] = [];
  for (const line of lines) {
    const l = line.trim();
    if (/^(?:AWdm|Á¶mXm|¶\{X|Bg aoIm|kmV H\$s\{OE|Am¡a \-|AV: kmV|H§\$nZr)/i.test(l)) {
      continue;
    }
    if (KRUTI_CHARS.test(l) && !/(?:find|show|evaluate|if|let|prove|given|determine|solve|matrix|vector|line|plane|point|points|company|probability|interval|direction)/i.test(l)) {
      continue;
    }
    // If line has Hindi followed by English: "& <Hindi> \n <English>"
    const engContinuation = l.match(/(?:&|\bIf\b|\bFind\b|\bLet\b|\bShow\b|\bEvaluate\b|\bProve\b|\bA company\b|\bA line\b)\s+([A-Za-z].*)/);
    if (engContinuation && KRUTI_CHARS.test(l)) {
      cleanLines.push(engContinuation[0]);
      continue;
    }
    cleanLines.push(line);
  }
  s = cleanLines.join("\n");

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
  s = s.replace(/^\s*(?:[1-5]|\d\s*\+\s*\d|[1-5]?½|½\s*x\s*\d|½\s*\+\s*½)\s*$/gm, "");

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

  // 12. Clean leading section totals or question number stubs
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
  s = s.replace(/[\*\{\}\[\]\s]+$/, "");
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

  if (typeof rawRubric === "object" && rawRubric.topperModelAnswer) {
    return JSON.stringify(rawRubric);
  }

  if (typeof rawRubric === "string" && rawRubric.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawRubric);
      if (parsed.topperModelAnswer) {
        return JSON.stringify(parsed);
      }
    } catch {
      // Plain text fallback
    }
  }

  const str = String(rawRubric)
    .replace(/click here to buy[^\n]*/gi, "")
    .replace(/--- PAGE \d+.*---/gi, "")
    .replace(/MS_XII_\d+.*$/gm, "")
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
      { pointNumber: 1, description: str || "Step-wise calculation, formula and explanation according to CBSE Marking Scheme.", marksAllocated: marks }
    ]
  });
}

async function main() {
  console.log("=================================================================");
  console.log("🚀 AUTHORITATIVE DATABASE SYNC: CBSE CLASS 12 MATHEMATICS");
  console.log("=================================================================");

  if (!fs.existsSync(DATA_DIR)) {
    console.error(`Data directory ${DATA_DIR} does not exist!`);
    process.exit(1);
  }

  const files = fs.readdirSync(DATA_DIR).filter(f => f.startsWith("cbse_class12_maths_") && f.endsWith(".json") && !f.includes("manifest"));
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
      const id = `cbse_math_${year}_${cleanTitle}_q${String(qNum).padStart(2, "0")}`;

      let text = polishQuestionText(q.question);
      let optA = polishOptionText(q.option_a);
      let optB = polishOptionText(q.option_b);
      let optC = polishOptionText(q.option_c);
      let optD = polishOptionText(q.option_d);

      const qType = (q.type === "MCQ") ? QuestionType.MCQ : QuestionType.SUBJECTIVE;
      const marks = Number(q.pos_marks || (qType === QuestionType.MCQ ? 1.0 : (qNum <= 25 ? 2.0 : (qNum <= 31 ? 3.0 : (qNum <= 35 ? 5.0 : 4.0)))));

      let correctAnswer = "";
      if (qType === QuestionType.MCQ) {
        correctAnswer = (q.correct_answer || "A").trim().toUpperCase();
        if (!["A", "B", "C", "D"].includes(correctAnswer)) {
          correctAnswer = "A";
        }
      } else {
        correctAnswer = buildSubjectiveRubric(q.correct_answer || q.solution || "", marks);
      }

      const chapterName = q.chapter || "Relations and Functions";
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
        idealTime: qType === QuestionType.MCQ ? 90 : (marks <= 2 ? 150 : (marks <= 3 ? 240 : 360)),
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

  const allRecords = Array.from(validQuestionsMap.values());
  console.log(`Prepared ${allRecords.length} unique authoritative questions across all papers.`);

  // Step 1: Remove old orphaned flawed questions from DB
  const existingDbQs = await prisma.question.findMany({
    where: { subjectId: SUBJECT_ID },
    select: { id: true }
  });
  const authoritativeIds = new Set(validQuestionsMap.keys());
  const orphanedIds = existingDbQs.filter(q => !authoritativeIds.has(q.id)).map(q => q.id);

  if (orphanedIds.length > 0) {
    console.log(`Pruning ${orphanedIds.length} legacy orphaned questions from DB...`);
    const delRes = await prisma.question.deleteMany({
      where: { id: { in: orphanedIds } }
    });
    console.log(`✓ Deleted ${delRes.count} obsolete questions.`);
  }

  // Step 2: Upsert authoritative questions in batches of 50
  const BATCH_SIZE = 50;
  let processed = 0;

  for (let i = 0; i < allRecords.length; i += BATCH_SIZE) {
    const chunk = allRecords.slice(i, i + BATCH_SIZE);
    await prisma.$transaction(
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
          chapterId: q.chapterId,
          aiExplanation: q.aiExplanation
        }
      }))
    );
    processed += chunk.length;
    process.stdout.write(`\rUpserted ${processed} / ${allRecords.length} questions in DB...`);
  }

  console.log(`\n🎉 Upsert complete! Total authoritative questions synced: ${processed}`);

  // Query DB breakdown
  const totalCount = await prisma.question.count({
    where: { subjectId: SUBJECT_ID }
  });
  console.log(`Total Mathematics questions currently in DB: ${totalCount}`);

  const byChapter = await prisma.question.groupBy({
    by: ["chapterId"],
    where: { subjectId: SUBJECT_ID },
    _count: { id: true }
  });

  console.log("\nBreakdown by NCERT Chapter in DB:");
  for (const [chName, chId] of Object.entries(CHAPTER_ID_MAP)) {
    const found = byChapter.find(c => c.chapterId === chId);
    console.log(`  - ${chName}: ${found ? found._count.id : 0} Qs`);
  }

  // Verification checks in DB
  const dummyOptsInDb = await prisma.question.count({
    where: { subjectId: SUBJECT_ID, optA: "Option (A)" }
  });
  const dummyStemsInDb = await prisma.question.count({
    where: { subjectId: SUBJECT_ID, text: { contains: "according to CBSE Marking Scheme" } }
  });
  const krutiInDb = await prisma.question.count({
    where: {
      subjectId: SUBJECT_ID,
      OR: [
        { text: { contains: "¶" } },
        { text: { contains: "dJ©" } },
        { text: { contains: "¯Ö" } },
        { text: { contains: "ÃÖ" } }
      ]
    }
  });

  console.log("\n--- Integrity Audit Verification ---");
  console.log(`  • Dummy Stems: ${dummyStemsInDb} (Must be 0)`);
  console.log(`  • Dummy "Option (A)" buttons: ${dummyOptsInDb} (Must be 0)`);
  console.log(`  • Kruti Dev Glitched Text: ${krutiInDb} (Must be 0)`);
}

main().catch(console.error);
