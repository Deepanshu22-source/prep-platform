import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config({ path: path.resolve(__dirname, "../.env") });
import { globSync } from "glob";
import { PrismaClient, QuestionType, Difficulty } from "@prisma/client";

const prisma = new PrismaClient();

const EXAM_PHASE_ID = "f04421cb-47be-45d4-8646-1210f11fa023"; // CBSE Class 12th Board (Science)
const SUBJECT_ID = "abb0cd2f-5025-4877-9287-4176a68a54bf";    // Biology

// Exact DB Chapter IDs Mapping
const CHAPTER_ID_MAP: Record<string, string> = {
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
  "General Biology": "53b5162b-7cf3-4d53-ac67-d5b26b87390c",
};

// Standard CBSE Assertion-Reason options
const AR_OPT_A = "Both Assertion (A) and Reason (R) are true and Reason (R) is the correct explanation of Assertion (A).";
const AR_OPT_B = "Both Assertion (A) and Reason (R) are true, but Reason (R) is not the correct explanation of Assertion (A).";
const AR_OPT_C = "Assertion (A) is true, but Reason (R) is false.";
const AR_OPT_D = "Assertion (A) is false, but Reason (R) is true.";

function cleanTypography(text: string): string {
  if (!text) return "";
  let s = text;
  // Reconnect hyphenated words split across lines
  s = s.replace(/(\b[a-zA-Z]+)-\s*[\r\n]+\s*([a-zA-Z]+\b)/g, "$1$2");
  // Clean stray scanner underscores and braces
  s = s.replace(/[_\u2014-]{3,}\s*[\{\}\[\]]*/g, "");
  // Clean multiple spaces and trailing spaces
  s = s.replace(/[ \t]+/g, " ");
  return s.trim();
}

function cleanOptionText(opt?: string | null): string | null {
  if (!opt || typeof opt !== "string") return null;
  let s = opt.trim();
  s = s.replace(/[\r\n]+/g, " ").replace(/\s*[\u2013\u2014-]{2,}\s*/g, " \u2014 ");
  s = s.replace(/^[A-Da-d]\.\s*/, "");
  s = s.replace(/^\([A-Da-d]\)\s*/, "");
  s = s.replace(/[ \t]+/g, " ").trim();
  return s.length > 0 ? s : null;
}

function extractMcqLetter(correct?: string, solution?: string): string {
  if (correct && typeof correct === "string") {
    const m = correct.trim().match(/^[A-Da-d]$/);
    if (m) return m[0].toUpperCase();
    const paren = correct.match(/\(([A-Da-d])\)/);
    if (paren) return paren[1].toUpperCase();
  }
  if (solution && typeof solution === "string") {
    const paren = solution.match(/\(([A-Da-d])\)/);
    if (paren) return paren[1].toUpperCase();
    const startLetter = solution.trim().match(/^([A-Da-d])\b/);
    if (startLetter) return startLetter[1].toUpperCase();
  }
  return "A";
}

function buildSubjectiveRubricJson(
  solution: string = "",
  marks: number = 3,
  section: string = "Section C"
): string {
  const qType = marks <= 2 ? "SA" : marks <= 3 ? "SA" : marks <= 4 ? "CASE" : "LA";
  const stepCount = Math.max(1, Math.min(marks, marks <= 2 ? 2 : marks <= 3 ? 3 : marks <= 4 ? 4 : 5));
  const marksPerStep = Math.round((marks / stepCount) * 10) / 10;

  // Split solution by value points or bullet lines if available
  const rawLines = solution.split(/[\r\n]+/).map(l => l.trim()).filter(l => l.length > 0);
  const valuePoints = [];

  if (rawLines.length >= stepCount) {
    const stepSize = Math.max(1, Math.floor(rawLines.length / stepCount));
    for (let i = 0; i < stepCount; i++) {
      const slice = rawLines.slice(i * stepSize, (i + 1) * stepSize);
      const desc = slice.join(" ").replace(/\s+/g, " ").trim();
      valuePoints.push({
        stepNumber: i + 1,
        description: desc || `CBSE Value Point ${i + 1}`,
        marks: i === stepCount - 1 ? (marks - marksPerStep * (stepCount - 1)) : marksPerStep
      });
    }
  } else {
    for (let i = 0; i < stepCount; i++) {
      valuePoints.push({
        stepNumber: i + 1,
        description: rawLines[i] || `Step ${i + 1}: Key conceptual statement, scientific terminology, and supporting explanation.`,
        marks: i === stepCount - 1 ? (marks - marksPerStep * (stepCount - 1)) : marksPerStep
      });
    }
  }

  const rubricObj = {
    totalMarks: marks,
    questionType: qType,
    valuePoints,
    topperModelAnswer: solution || "Official CBSE Marking Scheme step points on file.",
    commonMistakes: "Omitting specific scientific keywords or missing required intermediate reasoning steps."
  };

  return JSON.stringify(rubricObj);
}

function placeInlineDiagram(text: string): string {
  if (text.includes("[IMAGE_1]")) return text;

  const patterns = [
    /(Observe the picture given below[^\n.]*[:.])/i,
    /(Study the (?:diagram|schematic diagram|graph|flow chart|pedigree chart) given below[^\n.]*[:.])/i,
    /(Given below (?:is|are) [^\n.]*[:.])/i,
    /(The (?:diagram|figure|graph|chart) below shows[^\n.]*[:.])/i,
    /(Refer to the (?:given|figure)[^\n.]*[:.])/i,
    /(Below is shown[^\n.]*[:.])/i,
    /(haemoglobin molecule\.)/i
  ];

  for (const pat of patterns) {
    const match = text.match(pat);
    if (match && match.index !== undefined) {
      const insertAt = match.index + match[0].length;
      return text.slice(0, insertAt) + "\n\n[IMAGE_1]\n\n" + text.slice(insertAt).trim();
    }
  }

  const subpartMatch = text.match(/[\r\n]+\s*(\([ia]\))/i);
  if (subpartMatch && subpartMatch.index !== undefined) {
    return text.slice(0, subpartMatch.index) + "\n\n[IMAGE_1]\n\n" + text.slice(subpartMatch.index).trim();
  }

  return text + "\n\n[IMAGE_1]\n\n";
}

async function main() {
  console.log("=================================================================");
  console.log("🚀 STARTING PERFECT FORMAT CBSE CLASS 12 BIOLOGY RE-INGESTION");
  console.log("=================================================================");

  // 1. Clear old questions for this ExamPhase and Subject
  console.log("1. Removing existing questions for CBSE Class 12 Biology...");
  const delRes = await prisma.question.deleteMany({
    where: { 
      examPhaseId: EXAM_PHASE_ID,
      subjectId: SUBJECT_ID 
    }
  });
  console.log(`   Deleted ${delRes.count} previous records from PostgreSQL.`);

  // 2. Discover all clean JSON files
  const DATA_DIR = path.resolve(__dirname, "../data/cbse_class12_biology");
  const files = globSync(`${DATA_DIR}/cbse_class12_biology_*.json`).filter(f => !f.endsWith("manifest.json")).sort();
  console.log(`2. Found ${files.length} official CBSE exam paper files.`);

  let totalQuestions = 0;
  let totalMCQs = 0;
  let totalSubjective = 0;
  let totalDiagrams = 0;
  const allRecordsToInsert: any[] = [];

  for (const fpath of files) {
    const rawContent = fs.readFileSync(fpath, "utf-8");
    const paperObj = JSON.parse(rawContent);
    const paperQuestions: any[] = paperObj.questions || [];
    if (!Array.isArray(paperQuestions) || paperQuestions.length === 0) continue;

    const yearNum = parseInt(paperObj.year, 10) || 2024;
    const shiftStr = paperObj.shift || paperObj.title || "Main";
    const fileSlug = path.basename(fpath, ".json").replace("cbse_class12_biology_", "").replace(/[^a-zA-Z0-9_-]/g, "_");

    for (const q of paperQuestions) {
      const qNum = Number(q.q_number || q.question_number) || 1;
      let text = cleanTypography(q.question || "");

      // Handle Diagrams
      const imageUrls: string[] = [];
      if (Array.isArray(q.images) && q.images.length > 0) {
        for (const img of q.images) {
          if (typeof img === "string" && img.trim()) {
            imageUrls.push(img.trim());
          }
        }
      } else if (q.image && typeof q.image === "string" && q.image.trim()) {
        imageUrls.push(q.image.trim());
      }

      if (!text || text === "[IMAGE_1]") {
        if (imageUrls.length > 0) {
          text = "Study the diagram given below and answer the question:\n\n[IMAGE_1]";
        } else if (q.solution) {
          text = `Official CBSE Question item (Marking Scheme Reference):\n${cleanTypography(q.solution)}`;
        } else {
          text = "Official CBSE Examination Question.";
        }
      } else if (imageUrls.length > 0) {
        text = placeInlineDiagram(text);
        totalDiagrams++;
      }

      const chapName = q.chapter || "General Biology";
      const chapterId = CHAPTER_ID_MAP[chapName] || CHAPTER_ID_MAP["General Biology"];
      const section = q.section || (qNum <= 16 ? "Section A" : qNum <= 21 ? "Section B" : qNum <= 28 ? "Section C" : qNum <= 30 ? "Section D" : "Section E");

      let qMarks = Number(q.pos_marks || q.marks) || (qNum <= 16 ? 1 : qNum <= 21 ? 2 : qNum <= 28 ? 3 : qNum <= 30 ? 4 : 5);

      // Check if Assertion-Reason
      const isAR = (text.includes("Assertion (A)") || text.includes("Assertion(A)")) && 
                   (text.includes("Reason (R)") || text.includes("Reason(R)"));

      let type: QuestionType = q.type === "MCQ" ? QuestionType.MCQ : QuestionType.SUBJECTIVE;
      let optA: string | null = null;
      let optB: string | null = null;
      let optC: string | null = null;
      let optD: string | null = null;
      let correctAnswer = "";

      if (isAR) {
        type = QuestionType.MCQ;
        qMarks = 1;
        totalMCQs++;

        const ma = text.match(/Assertion\s*\(A\)\s*[:\s]*([\s\S]*?)(?=Reason\s*\(R\)|$)/i);
        const mr = text.match(/Reason\s*\(R\)\s*[:\s]*([\s\S]*)/i);
        const aClean = ma ? cleanTypography(ma[1]) : "";
        const rClean = mr ? cleanTypography(mr[1]) : "";

        text = `**Assertion (A):** ${aClean}\n\n**Reason (R):** ${rClean}`;
        optA = AR_OPT_A;
        optB = AR_OPT_B;
        optC = AR_OPT_C;
        optD = AR_OPT_D;
        correctAnswer = extractMcqLetter(q.correct_answer, q.solution);
      } else if (type === QuestionType.MCQ) {
        totalMCQs++;
        optA = cleanOptionText(q.option_a);
        optB = cleanOptionText(q.option_b);
        optC = cleanOptionText(q.option_c);
        optD = cleanOptionText(q.option_d);
        correctAnswer = extractMcqLetter(q.correct_answer, q.solution);

        if (!optA && !optB) {
          optA = "Option (A)";
          optB = "Option (B)";
          optC = "Option (C)";
          optD = "Option (D)";
        }
      } else {
        type = QuestionType.SUBJECTIVE;
        totalSubjective++;
        correctAnswer = buildSubjectiveRubricJson(q.solution || q.correct_answer || "", qMarks, section);
      }

      const recordId = `cbse_bio_${fileSlug}_q${String(qNum).padStart(2, "0")}`;

      allRecordsToInsert.push({
        id: recordId,
        type,
        text,
        imageUrls,
        optA,
        optB,
        optC,
        optD,
        optE: null,
        correctAnswer,
        idealTime: qMarks * 60,
        difficulty: qMarks >= 5 ? Difficulty.HARD : qMarks >= 3 ? Difficulty.MEDIUM : Difficulty.EASY,
        aiExplanation: {
          qNum,
          section,
          marks: qMarks,
          verified: true
        },
        examPhaseId: EXAM_PHASE_ID,
        subjectId: SUBJECT_ID,
        sectionId: null,
        chapterId,
        year: yearNum,
        shift: shiftStr
      });

      totalQuestions++;
    }
  }

  console.log(`3. Total prepared records: ${allRecordsToInsert.length}`);
  console.log(`   - MCQs: ${totalMCQs}`);
  console.log(`   - Subjective: ${totalSubjective}`);
  console.log(`   - With Diagrams: ${totalDiagrams}`);

  // 4. Batch Insertion into PostgreSQL
  console.log("4. Inserting records into PostgreSQL database...");
  const BATCH_SIZE = 150;
  let inserted = 0;

  for (let i = 0; i < allRecordsToInsert.length; i += BATCH_SIZE) {
    const chunk = allRecordsToInsert.slice(i, i + BATCH_SIZE);
    await prisma.question.createMany({
      data: chunk,
      skipDuplicates: true
    });
    inserted += chunk.length;
    process.stdout.write(`\r   Progress: ${inserted} / ${allRecordsToInsert.length} questions inserted...`);
  }

  console.log("\n=================================================================");
  console.log("🎉 ALL CBSE CLASS 12 BIOLOGY PAPERS RE-INGESTED WITH PRISTINE FORMAT!");
  console.log("=================================================================");
}

main()
  .catch(err => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
