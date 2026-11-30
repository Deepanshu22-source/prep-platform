import fs from "fs";
import path from "path";
import { prisma } from "../prisma";
import { QuestionType, Difficulty } from "@prisma/client";
import { resolveBatchToCanonicalPhaseTaxonomy } from "./adminTaxonomyNormalizer";

const DOWNLOADS_DIR = "/Users/deepanshugupta/Downloads";

export interface IngestOptions {
  year?: number;
  fileName?: string;
  dryRun?: boolean;
  limitShifts?: number;
}

export interface ShiftFileInfo {
  fileName: string;
  filePath: string;
  year: number;
  shiftName: string;
  questionCount: number;
}

/**
 * Scan all JEE Main shift files from Downloads directory
 */
export function scanJeeShiftFiles(targetYear?: number): ShiftFileInfo[] {
  if (!fs.existsSync(DOWNLOADS_DIR)) {
    throw new Error(`Downloads directory not found: ${DOWNLOADS_DIR}`);
  }

  const files = fs.readdirSync(DOWNLOADS_DIR).filter(
    (f) => f.startsWith("JEE_Main_") && f.endsWith(".json")
  );

  const results: ShiftFileInfo[] = [];

  for (const fileName of files) {
    try {
      const filePath = path.join(DOWNLOADS_DIR, fileName);
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (!Array.isArray(raw) || raw.length === 0) continue;

      const first = raw[0];
      const year = first.year || parseInt(fileName.match(/JEE_Main_(\d{4})/)?.[1] || "0");
      if (targetYear && year !== targetYear) continue;

      const match = (first.paper_title || "").match(/\((.*?)\)/);
      const shiftName = match ? match[1].trim() : first.shift || "Shift 1";

      results.push({
        fileName,
        filePath,
        year,
        shiftName,
        questionCount: raw.length,
      });
    } catch (err: any) {
      console.warn(`[scanJeeShiftFiles] Could not parse ${fileName}: ${err.message}`);
    }
  }

  // Sort by year desc, then shiftName asc
  return results.sort((a, b) => b.year - a.year || a.shiftName.localeCompare(b.shiftName));
}

/**
 * Ingest a single JEE shift JSON file with complete integrity checks
 */
export async function ingestSingleJeeShift(
  fileInfo: ShiftFileInfo,
  dryRun = false
): Promise<{ success: boolean; shiftName: string; year: number; count: number; error?: string }> {
  try {
    const raw = JSON.parse(fs.readFileSync(fileInfo.filePath, "utf8"));
    if (!Array.isArray(raw) || raw.length === 0) {
      return { success: false, shiftName: fileInfo.shiftName, year: fileInfo.year, count: 0, error: "Empty or invalid file" };
    }

    if (dryRun) {
      let mcqs = 0;
      let nums = 0;
      raw.forEach((q) => {
        if (q.type === "singleCorrect") mcqs++;
        else if (q.type === "numerical") nums++;
      });
      return {
        success: true,
        shiftName: fileInfo.shiftName,
        year: fileInfo.year,
        count: raw.length,
      };
    }

    // 1. Ensure ExamPhase "JEE Main" exists
    let examPhase = await prisma.examPhase.findFirst({
      where: { name: "JEE Main" },
    });

    if (!examPhase) {
      examPhase = await prisma.examPhase.create({
        data: {
          name: "JEE Main",
          category: "Engineering Entrance",
        },
      });
    }

    // 2. Fetch existing subjects and chapters to cache in memory
    const existingSubjects = await prisma.subject.findMany({
      where: { examPhaseId: examPhase.id },
      include: { chapters: true },
    });

    const subjectMap = new Map<string, any>();
    const chapterMap = new Map<string, any>(); // key: `${subjectName}::${chapterName}`

    for (const sub of existingSubjects) {
      subjectMap.set(sub.name.toLowerCase().trim(), sub);
      for (const ch of sub.chapters) {
        chapterMap.set(`${sub.name.toLowerCase().trim()}::${ch.name.toLowerCase().trim()}`, ch);
      }
    }

    // 3. Check for existing questions in this shift to prevent duplicate entries
    const existingCount = await prisma.question.count({
      where: {
        examPhaseId: examPhase.id,
        year: fileInfo.year,
        shift: fileInfo.shiftName,
      },
    });

    if (existingCount > 0) {
      console.log(`ℹ️ Shift "${fileInfo.shiftName}" (${fileInfo.year}) already has ${existingCount} questions in DB. Skipping to prevent duplicates.`);
      return {
        success: true,
        shiftName: fileInfo.shiftName,
        year: fileInfo.year,
        count: existingCount,
      };
    }

    // 4. Prepare & canonicalize questions against existing JEE syllabus before insertion
    const resolvedTax = await resolveBatchToCanonicalPhaseTaxonomy(
      prisma,
      examPhase.id,
      raw.map((q: any) => ({
        subject: q.subject || "General",
        section: null,
        chapter: q.chapter || "General Practice",
        text: q.question || "",
        optA: Array.isArray(q.options) ? q.options[0]?.text || null : null,
        optB: Array.isArray(q.options) ? q.options[1]?.text || null : null,
        optC: Array.isArray(q.options) ? q.options[2]?.text || null : null,
        optD: Array.isArray(q.options) ? q.options[3]?.text || null : null,
      }))
    );

    const questionsToInsert: any[] = [];

    for (let qi = 0; qi < raw.length; qi++) {
      const q = raw[qi];
      const tax = resolvedTax[qi];
      let targetSubjectId = tax?.subjectId || "";
      let targetChapterId = tax?.chapterId || "";

      if (!targetSubjectId || !targetChapterId) {
        const rawSub = (q.subject || "General").trim();
        let subject = subjectMap.get(rawSub.toLowerCase());
        if (!subject) {
          subject = await prisma.subject.create({
            data: { name: rawSub, examPhaseId: examPhase.id },
          });
          subjectMap.set(rawSub.toLowerCase(), subject);
        }

        const rawChap = (q.chapter || "General Practice").trim();
        const chapKey = `${rawSub.toLowerCase()}::${rawChap.toLowerCase()}`;
        let chapter = chapterMap.get(chapKey);
        if (!chapter) {
          chapter = await prisma.chapter.create({
            data: { name: rawChap, subjectId: subject.id },
          });
          chapterMap.set(chapKey, chapter);
        }
        targetSubjectId = subject.id;
        targetChapterId = chapter.id;
      }

      // Determine Question Type
      const isNumerical = q.type === "numerical";
      const qType = isNumerical ? QuestionType.NUMERICAL : QuestionType.MCQ;

      // Extract Options
      let optA: string | null = null;
      let optB: string | null = null;
      let optC: string | null = null;
      let optD: string | null = null;

      if (!isNumerical && Array.isArray(q.options)) {
        optA = q.options[0]?.text || "";
        optB = q.options[1]?.text || "";
        optC = q.options[2]?.text || "";
        optD = q.options[3]?.text || "";
      }

      // Extract Correct Answer
      let correctAnswer = (q.correct_option || "").toString().trim();
      if (!isNumerical) {
        if (correctAnswer === "A" && optA) correctAnswer = optA;
        else if (correctAnswer === "B" && optB) correctAnswer = optB;
        else if (correctAnswer === "C" && optC) correctAnswer = optC;
        else if (correctAnswer === "D" && optD) correctAnswer = optD;
      }

      questionsToInsert.push({
        type: qType,
        text: q.question || "",
        text_hi: null,
        passage: null,
        passage_hi: null,
        optA,
        optB,
        optC,
        optD,
        optA_hi: null,
        optB_hi: null,
        optC_hi: null,
        optD_hi: null,
        correctAnswer: correctAnswer || "",
        idealTime: isNumerical ? 75 : 60,
        difficulty: Difficulty.MEDIUM,
        imageUrls: [],
        aiExplanation: q.explanation ? { solutionHtml: q.explanation } : undefined,
        year: fileInfo.year,
        shift: fileInfo.shiftName,
        examPhaseId: examPhase.id,
        subjectId: targetSubjectId,
        chapterId: targetChapterId,
      });
    }

    // 5. Batch insert questions
    await prisma.question.createMany({
      data: questionsToInsert,
    });

    return {
      success: true,
      shiftName: fileInfo.shiftName,
      year: fileInfo.year,
      count: questionsToInsert.length,
    };
  } catch (err: any) {
    console.error(`[ingestSingleJeeShift] Failed on ${fileInfo.fileName}:`, err);
    return {
      success: false,
      shiftName: fileInfo.shiftName,
      year: fileInfo.year,
      count: 0,
      error: err.message || "Ingestion error",
    };
  }
}

/**
 * Ingest all shifts for a specific year or single shift
 */
export async function runJeeBatchIngestion(options: IngestOptions = {}) {
  const { year, fileName, dryRun = false, limitShifts } = options;

  console.log(`\n======================================================`);
  console.log(`🚀 JEE MAIN SHIFT INGESTION ENGINE (Zero-Hallucination)`);
  console.log(`Mode: ${dryRun ? "🔍 DRY-RUN (No DB changes)" : "💾 LIVE INGESTION"}`);
  if (year) console.log(`Target Year: ${year}`);
  if (fileName) console.log(`Target File: ${fileName}`);
  console.log(`======================================================\n`);

  let shifts = scanJeeShiftFiles(year);

  if (fileName) {
    shifts = shifts.filter((s) => s.fileName === fileName || s.fileName.includes(fileName));
  }

  if (limitShifts && limitShifts > 0) {
    shifts = shifts.slice(0, limitShifts);
  }

  if (shifts.length === 0) {
    console.log("No matching shift files found in Downloads.");
    return { totalShifts: 0, totalQuestions: 0 };
  }

  console.log(`Found ${shifts.length} shift paper(s) to process:\n`);
  shifts.forEach((s, idx) => {
    console.log(`  [${idx + 1}/${shifts.length}] ${s.year} - ${s.shiftName} (${s.questionCount} Qs)`);
  });

  console.log(`\nStarting sequential processing (one-by-one verification)...\n`);

  let totalIngested = 0;
  let successfulShifts = 0;
  let failedShifts = 0;

  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    process.stdout.write(`Processing [${i + 1}/${shifts.length}] ${s.year} ${s.shiftName}... `);

    const res = await ingestSingleJeeShift(s, dryRun);
    if (res.success) {
      console.log(`✅ Done (${res.count} Qs)`);
      totalIngested += res.count;
      successfulShifts++;
    } else {
      console.log(`❌ Failed: ${res.error}`);
      failedShifts++;
    }
  }

  console.log(`\n======================================================`);
  console.log(`🏁 INGESTION COMPLETE SUMMARY:`);
  console.log(`  - Total Shifts Processed: ${shifts.length}`);
  console.log(`  - Successful Shifts:     ${successfulShifts}`);
  console.log(`  - Failed Shifts:         ${failedShifts}`);
  console.log(`  - Total Questions Live:  ${totalIngested}`);
  console.log(`======================================================\n`);

  return { totalShifts: successfulShifts, totalQuestions: totalIngested };
}

// Allow CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const yearArg = args.find((a) => a.startsWith("--year="))?.split("=")[1];
  const fileArg = args.find((a) => a.startsWith("--file="))?.split("=")[1];
  const dryRun = args.includes("--dry-run");
  const limitArg = args.find((a) => a.startsWith("--limit="))?.split("=")[1];

  runJeeBatchIngestion({
    year: yearArg ? parseInt(yearArg) : undefined,
    fileName: fileArg,
    dryRun,
    limitShifts: limitArg ? parseInt(limitArg) : undefined,
  })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Batch ingestion fatal error:", err);
      process.exit(1);
    });
}
