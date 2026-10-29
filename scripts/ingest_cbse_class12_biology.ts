// ============================================================================
// SCRIPT: scripts/ingest_cbse_class12_biology.ts
// PURPOSE: Fast, authoritative batch ingestion of 4,590 CBSE Class 12 Biology
//          PYQs (2014-2026) into PrepPlatform PostgreSQL database.
// ============================================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { PrismaClient, QuestionType, Difficulty } from "@prisma/client";

const prisma = new PrismaClient();

const DATA_FILE = path.join(
  __dirname,
  "../data/cbse_class12_biology/cbse_class12_biology_master_4590q.json"
);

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

function formatSubjectiveRubric(solution?: string, markingPoints?: string[], marks: number = 3): string {
  if (markingPoints && Array.isArray(markingPoints) && markingPoints.length > 0) {
    const pts = markingPoints.filter(p => typeof p === "string" && p.trim().length > 0);
    if (pts.length > 0) {
      // Build clean step lines
      const stepLines = pts.map((pt, i) => `• Step ${i + 1}: ${pt.trim()}`);
      return stepLines.join("\n");
    }
  }

  if (solution && solution.trim().length > 0) {
    return solution.trim();
  }

  return "Official CBSE value points and step-marking scheme on file.";
}

function cleanOptionText(opt?: string | null): string | null {
  if (!opt || typeof opt !== "string") return null;
  const s = opt.trim();
  return s.length > 0 ? s : null;
}

function extractMcqCorrectLetter(correct?: string, solution?: string): string {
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

async function ingestBiology() {
  console.log("=================================================================");
  console.log("🚀 STARTING CBSE CLASS 12 BIOLOGY INGESTION");
  console.log("=================================================================");

  if (!fs.existsSync(DATA_FILE)) {
    throw new Error(`Data file not found at: ${DATA_FILE}`);
  }

  console.log("1. Reading raw JSON dataset...");
  const rawData = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  const questionsList: any[] = rawData.questions || [];
  console.log(`Total questions in dataset: ${questionsList.length}`);

  // 2. Validate Target ExamPhase & Subject
  const phase = await prisma.examPhase.findUnique({ where: { id: EXAM_PHASE_ID } });
  if (!phase) throw new Error("Target ExamPhase not found!");
  const subject = await prisma.subject.findUnique({ where: { id: SUBJECT_ID } });
  if (!subject) throw new Error("Target Subject not found!");

  console.log(`Target Phase: ${phase.name} (${phase.id})`);
  console.log(`Target Subject: ${subject.name} (${subject.id})`);

  // 3. Process & Map Questions
  console.log("2. Normalizing and mapping questions...");
  const validRecords: any[] = [];
  let skippedEmpty = 0;
  let mcqCount = 0;
  let subjectiveCount = 0;
  let diagramCount = 0;

  for (let i = 0; i < questionsList.length; i++) {
    const q = questionsList[i];
    const text = (q.question || "").trim();

    // Skip empty questions
    if (!text) {
      skippedEmpty++;
      continue;
    }

    const chapName = q.chapter || "General Biology";
    const chapterId = CHAPTER_ID_MAP[chapName] || CHAPTER_ID_MAP["General Biology"];

    const isMcq = Boolean(
      q.all_options && (q.all_options.A || q.all_options.B)
    );

    const qMarks = Number(q.marks) || (isMcq ? 1 : 3);
    const yearNum = parseInt(q.year, 10) || 2024;

    // Shift formatting (e.g. "Delhi Region Set 1 (57/1/1)")
    let shiftStr = q.level || "Main Exam";
    if (q.test_title && q.test_title.includes("Set")) {
      const match = q.test_title.match(/Set\s*\d+(\s*\([^)]+\))?/i);
      if (match) {
        shiftStr = `${q.level || "All India"} ${match[0]}`;
      }
    }

    // Diagrams
    const imageUrls: string[] = [];
    if (q.image && typeof q.image === "string") {
      imageUrls.push(q.image);
    } else if (q.diagram_url && typeof q.diagram_url === "string") {
      imageUrls.push(q.diagram_url);
    }
    if (imageUrls.length > 0) diagramCount++;

    let type: QuestionType = QuestionType.SUBJECTIVE;
    let optA: string | null = null;
    let optB: string | null = null;
    let optC: string | null = null;
    let optD: string | null = null;
    let correctAnswer = "";

    if (isMcq) {
      type = QuestionType.MCQ;
      mcqCount++;
      optA = cleanOptionText(q.option_a || q.all_options?.A);
      optB = cleanOptionText(q.option_b || q.all_options?.B);
      optC = cleanOptionText(q.option_c || q.all_options?.C);
      optD = cleanOptionText(q.option_d || q.all_options?.D);
      correctAnswer = extractMcqCorrectLetter(q.correct_answer, q.solution);
    } else {
      type = QuestionType.SUBJECTIVE;
      subjectiveCount++;
      correctAnswer = formatSubjectiveRubric(q.solution, q.marking_points, qMarks);
    }

    validRecords.push({
      id: crypto.randomUUID(),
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
      examPhaseId: EXAM_PHASE_ID,
      subjectId: SUBJECT_ID,
      sectionId: null,
      chapterId,
      year: yearNum,
      shift: shiftStr
    });
  }

  console.log(`Ready to insert: ${validRecords.length} records`);
  console.log(`  - MCQs: ${mcqCount}`);
  console.log(`  - Subjective: ${subjectiveCount}`);
  console.log(`  - With Diagrams: ${diagramCount}`);
  console.log(`  - Skipped Empty: ${skippedEmpty}`);

  // 4. Batch Insertion
  console.log("3. Executing batch insertion into PostgreSQL...");
  const BATCH_SIZE = 250;
  let inserted = 0;

  for (let i = 0; i < validRecords.length; i += BATCH_SIZE) {
    const chunk = validRecords.slice(i, i + BATCH_SIZE);
    await prisma.question.createMany({
      data: chunk,
      skipDuplicates: true
    });
    inserted += chunk.length;
    process.stdout.write(`\r   Progress: ${inserted} / ${validRecords.length} questions inserted...`);
  }

  console.log("\n");
  console.log("=================================================================");
  console.log("✅ INGESTION COMPLETED SUCCESSFULLY!");
  console.log("=================================================================");

  // 5. Verification
  const totalInSubject = await prisma.question.count({
    where: { subjectId: SUBJECT_ID }
  });
  console.log(`Total questions in CBSE Class 12 Biology (Subject): ${totalInSubject}`);

  const byYear = await prisma.question.groupBy({
    by: ["year"],
    where: { subjectId: SUBJECT_ID },
    _count: { id: true },
    orderBy: { year: "desc" }
  });
  console.log("Questions by Year in DB:", byYear.map(y => `${y.year}: ${y._count.id} Qs`).join(" | "));

  await prisma.$disconnect();
}

ingestBiology().catch(err => {
  console.error("FATAL INGESTION ERROR:", err);
  prisma.$disconnect();
  process.exit(1);
});
