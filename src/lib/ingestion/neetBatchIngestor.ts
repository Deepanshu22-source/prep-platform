import fs from "fs";
import path from "path";
import { prisma } from "../prisma";
import { QuestionType, Difficulty } from "@prisma/client";
import { resolveBatchToCanonicalPhaseTaxonomy } from "./adminTaxonomyNormalizer";

const NEET_YEARWISE_DIR = "/Users/deepanshugupta/Downloads/pyqs /neet/yearwise";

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
 * Derive clean, authentic shift name from NEET paper title and filename
 */
export function deriveNeetShiftName(paperTitle: string, fileName: string): string {
  const match = (paperTitle || "").match(/\((.*?)\)/);
  if (match && match[1]) {
    const raw = match[1].trim();
    if (raw.toLowerCase().includes("re-neet")) return "Re-NEET";
    if (raw.toLowerCase().includes("cancelled")) return "Cancelled";
    if (raw.toLowerCase().includes("manipur")) return "Manipur";
    if (raw.toLowerCase().includes("all india")) return "All India";
    if (raw.toLowerCase().includes("phase 1")) return "Phase 1";
    if (raw.toLowerCase().includes("phase 2")) return "Phase 2";
    if (raw.toLowerCase().includes("karnataka")) return "Karnataka";
    if (raw.toLowerCase().includes("odisha")) return "Odisha";
    if (raw.toLowerCase().includes("screening")) return "Screening";
    if (raw.toLowerCase().includes("mains")) return "Mains";
    return raw;
  }

  // Fallbacks based on filename
  if (fileName.includes("Re-NEET")) return "Re-NEET";
  if (fileName.includes("Cancelled")) return "Cancelled";
  if (fileName.includes("Manipur")) return "Manipur";
  if (fileName.includes("All_India")) return "All India";
  if (fileName.includes("Karnataka")) return "Karnataka";
  if (fileName.includes("Odisha")) return "Odisha";
  if (fileName.includes("Phase_1")) return "Phase 1";
  if (fileName.includes("Phase_2")) return "Phase 2";
  if (fileName.includes("Screening")) return "Screening";
  if (fileName.includes("Mains")) return "Mains";

  return "Official Paper";
}

/**
 * Scan all NEET shift files from yearwise directory
 */
export function scanNeetShiftFiles(targetYear?: number): ShiftFileInfo[] {
  if (!fs.existsSync(NEET_YEARWISE_DIR)) {
    throw new Error(`NEET yearwise directory not found: ${NEET_YEARWISE_DIR}`);
  }

  const files = fs.readdirSync(NEET_YEARWISE_DIR).filter(
    (f) => f.startsWith("NEET_") && f.endsWith(".json")
  );

  const results: ShiftFileInfo[] = [];

  for (const fileName of files) {
    try {
      const filePath = path.join(NEET_YEARWISE_DIR, fileName);
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (!Array.isArray(raw) || raw.length === 0) continue;

      const first = raw[0];
      const year = first.year || parseInt(fileName.match(/NEET_(\d{4})/)?.[1] || "0", 10);
      if (targetYear && year !== targetYear) continue;

      const shiftName = deriveNeetShiftName(first.paper_title || "", fileName);

      results.push({
        fileName,
        filePath,
        year,
        shiftName,
        questionCount: raw.length,
      });
    } catch (err: any) {
      console.warn(`[scanNeetShiftFiles] Could not parse ${fileName}: ${err.message}`);
    }
  }

  // Sort by year desc, then shiftName asc
  return results.sort((a, b) => b.year - a.year || a.shiftName.localeCompare(b.shiftName));
}

/**
 * Ingest a single NEET shift JSON file with complete integrity checks
 */
export async function ingestSingleNeetShift(
  fileInfo: ShiftFileInfo,
  dryRun = false
): Promise<{ success: boolean; shiftName: string; year: number; count: number; error?: string }> {
  try {
    const raw = JSON.parse(fs.readFileSync(fileInfo.filePath, "utf8"));
    if (!Array.isArray(raw) || raw.length === 0) {
      return { success: false, shiftName: fileInfo.shiftName, year: fileInfo.year, count: 0, error: "Empty or invalid file" };
    }

    if (dryRun) {
      return {
        success: true,
        shiftName: fileInfo.shiftName,
        year: fileInfo.year,
        count: raw.length,
      };
    }

    // 1. Ensure ExamPhase "NEET UG" exists
    let examPhase = await prisma.examPhase.findFirst({
      where: {
        OR: [
          { name: "NEET UG" },
          { name: { equals: "NEET UG", mode: "insensitive" } },
        ],
      },
    });

    if (!examPhase) {
      examPhase = await prisma.examPhase.create({
        data: {
          name: "NEET UG",
          category: "Medical Entrance",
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
      console.log(`ℹ️ NEET Paper "${fileInfo.shiftName}" (${fileInfo.year}) already has ${existingCount} questions in DB. Skipping to prevent duplicates.`);
      return {
        success: true,
        shiftName: fileInfo.shiftName,
        year: fileInfo.year,
        count: existingCount,
      };
    }

    // 4. Prepare & canonicalize questions against existing NEET taxonomy before insertion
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
        let rawSub = (q.subject || "General").trim();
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
          const existingChap = subject.chapters?.find(
            (c: any) => c.name.toLowerCase().trim() === rawChap.toLowerCase()
          );
          if (existingChap) {
            chapter = existingChap;
            chapterMap.set(chapKey, existingChap);
          } else {
            chapter = await prisma.chapter.create({
              data: { name: rawChap, subjectId: subject.id },
            });
            chapterMap.set(chapKey, chapter);
          }
        }
        targetSubjectId = subject.id;
        targetChapterId = chapter.id;
      }

      // Options
      const options = q.options || [];
      const optA = options[0]?.text || "";
      const optB = options[1]?.text || "";
      const optC = options[2]?.text || "";
      const optD = options[3]?.text || "";

      // Correct Answer text resolution
      const rawCorrect = (q.correct_option || "").toString().trim().toUpperCase();
      let correctAnswer = optA;
      if (rawCorrect === "A" && optA) correctAnswer = optA;
      else if (rawCorrect === "B" && optB) correctAnswer = optB;
      else if (rawCorrect === "C" && optC) correctAnswer = optC;
      else if (rawCorrect === "D" && optD) correctAnswer = optD;
      else if (rawCorrect) correctAnswer = rawCorrect;

      // Extract image URLs from <img> tags in question text if any
      const text = q.question || "";
      const imgUrls: string[] = [];
      const imgRegex = /<img[^>]+src=["']([^"']+)["']/g;
      let imgMatch: RegExpExecArray | null;
      while ((imgMatch = imgRegex.exec(text)) !== null) {
        if (imgMatch[1]) imgUrls.push(imgMatch[1]);
      }

      questionsToInsert.push({
        type: QuestionType.MCQ,
        text,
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
        idealTime: 60,
        difficulty: Difficulty.MEDIUM,
        imageUrls: imgUrls,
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
    console.error(`[ingestSingleNeetShift] Failed on ${fileInfo.fileName}:`, err);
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
 * Ingest all shifts for a specific year or all papers
 */
export async function runNeetBatchIngestion(options: IngestOptions = {}) {
  const { year, fileName, dryRun = false, limitShifts } = options;

  let shiftFiles = scanNeetShiftFiles(year);

  if (fileName) {
    shiftFiles = shiftFiles.filter((f) => f.fileName === fileName);
  }

  if (limitShifts && limitShifts > 0) {
    shiftFiles = shiftFiles.slice(0, limitShifts);
  }

  console.log(`\n🚀 [runNeetBatchIngestion] Found ${shiftFiles.length} NEET paper files to process (dryRun: ${dryRun})...\n`);

  let totalQuestions = 0;
  let successfulShifts = 0;
  let failedShifts = 0;
  const shiftReports: any[] = [];

  for (const shiftFile of shiftFiles) {
    const res = await ingestSingleNeetShift(shiftFile, dryRun);
    if (res.success) {
      successfulShifts++;
      totalQuestions += res.count;
      console.log(`✓ [${shiftFile.year}] ${res.shiftName} (${shiftFile.fileName}): Ingested ${res.count} questions`);
    } else {
      failedShifts++;
      console.error(`✗ [${shiftFile.year}] ${res.shiftName} (${shiftFile.fileName}): FAILED - ${res.error}`);
    }
    shiftReports.push(res);
  }

  console.log(`\n========================================`);
  console.log(`🏁 Ingestion Finished!`);
  console.log(`   Total Papers Processed: ${shiftFiles.length}`);
  console.log(`   Successful: ${successfulShifts}`);
  console.log(`   Failed: ${failedShifts}`);
  console.log(`   Total Live Questions: ${totalQuestions}`);
  console.log(`========================================\n`);

  return {
    totalShifts: shiftFiles.length,
    successfulShifts,
    failedShifts,
    totalQuestions,
    shiftReports,
  };
}
