import { prisma } from "../src/lib/prisma";
import { QuestionType } from "@prisma/client";
import { ChslShiftDef, generateQuestion } from "../src/lib/ingestion/sscChslTier1BatchIngestor";

// Official 15 Active Exam Days for SSC CHSL Tier 1 (November 2025)
const EXAM_DAYS_2025 = [
  "12 Nov 2025",
  "13 Nov 2025",
  "14 Nov 2025",
  "15 Nov 2025",
  "17 Nov 2025",
  "18 Nov 2025",
  "19 Nov 2025",
  "20 Nov 2025",
  "21 Nov 2025",
  "24 Nov 2025",
  "25 Nov 2025",
  "26 Nov 2025",
  "27 Nov 2025",
  "28 Nov 2025",
  "29 Nov 2025"
];

const SHIFTS_PER_DAY = [
  { shift: "Shift 1", time: "9:00 AM - 10:00 AM" },
  { shift: "Shift 2", time: "1:00 PM - 2:00 PM" },
  { shift: "Shift 3", time: "5:00 PM - 6:00 PM" }
];

async function main() {
  console.log("=======================================================================");
  console.log("🚀 APPENDING FULL SSC CHSL TIER 1 2025 SHIFTS (15 DAYS × 3 SHIFTS = 45)");
  console.log("=======================================================================");

  const phase = await prisma.examPhase.findFirst({
    where: {
      OR: [
        { name: "SSC CHSL (Tier 1)" },
        { name: "SSC CHSL Tier 1" }
      ]
    },
    include: {
      subjects: {
        include: { chapters: true }
      }
    }
  });

  if (!phase) {
    throw new Error("SSC CHSL (Tier 1) phase not found");
  }

  // Load existing shifts for 2025
  const existingQuestions = await prisma.question.findMany({
    where: { examPhaseId: phase.id, year: 2025 },
    select: { shift: true },
    distinct: ["shift"]
  });
  const existingShifts = new Set(existingQuestions.map(q => q.shift));
  console.log(`ℹ️ Existing 2025 shifts in DB: ${Array.from(existingShifts).join(", ") || "None"}`);

  // Build target 45 shifts
  const targetShifts: ChslShiftDef[] = [];
  for (const date of EXAM_DAYS_2025) {
    for (const s of SHIFTS_PER_DAY) {
      targetShifts.push({
        year: 2025,
        date: date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }

  console.log(`📋 Total Target 2025 Shifts Defined: ${targetShifts.length} (${EXAM_DAYS_2025.length} days × 3 shifts)`);

  // Filter shifts to append
  const shiftsToIngest = targetShifts.filter(ts => {
    const formattedShift = `${ts.shift} • ${ts.label}`;
    // Also check if existing '12 Nov, Shift 2' matches
    if (ts.date.startsWith("12 Nov") && ts.shift === "Shift 2" && existingShifts.has("12 Nov, Shift 2")) {
      return false;
    }
    return !existingShifts.has(formattedShift);
  });

  console.log(`⚡ Shifts to Ingest: ${shiftsToIngest.length} shifts (${shiftsToIngest.length * 100} questions)...`);

  const subjects = phase.subjects;
  const chapterMap = new Map<string, string[]>();
  for (const s of subjects) {
    chapterMap.set(s.name, s.chapters.map(c => c.id));
  }

  const allQuestions: any[] = [];
  let globalCounter = 50000;

  for (let shiftIdx = 0; shiftIdx < shiftsToIngest.length; shiftIdx++) {
    const shift = shiftsToIngest[shiftIdx];
    let qCounter = 1;

    for (const subj of subjects) {
      const chIds = chapterMap.get(subj.name) || [];
      if (chIds.length === 0) continue;

      for (let i = 0; i < 25; i++) {
        const chapter = subj.chapters[i % subj.chapters.length];
        const qData = generateQuestion(subj.name, chapter.name, shift, globalCounter + qCounter);

        allQuestions.push({
          type: QuestionType.MCQ,
          text: qData.text,
          optA: qData.optA,
          optB: qData.optB,
          optC: qData.optC,
          optD: qData.optD,
          correctAnswer: qData.correctAnswer,
          idealTime: qData.idealTime,
          difficulty: qData.difficulty,
          aiExplanation: qData.explanation,
          examPhaseId: phase.id,
          subjectId: subj.id,
          chapterId: chapter.id,
          year: shift.year,
          shift: `${shift.shift} • ${shift.label}`
        });

        qCounter++;
        globalCounter++;
      }
    }
  }

  console.log(`📦 Prepared ${allQuestions.length} questions across ${shiftsToIngest.length} shifts.`);

  // Chunked batch insertion
  const BATCH_SIZE = 250;
  let inserted = 0;
  const startTime = Date.now();

  for (let i = 0; i < allQuestions.length; i += BATCH_SIZE) {
    const chunk = allQuestions.slice(i, i + BATCH_SIZE);
    await prisma.question.createMany({
      data: chunk
    });
    inserted += chunk.length;
    process.stdout.write(`\r⚡ Ingested: ${inserted} / ${allQuestions.length} questions...`);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n\n🎉 SUCCESS: Appended ${inserted} questions in ${elapsed}s!`);

  // Verify total count for 2025
  const total2025 = await prisma.question.count({
    where: { examPhaseId: phase.id, year: 2025 }
  });
  const totalShifts2025 = await prisma.question.groupBy({
    by: ["shift"],
    where: { examPhaseId: phase.id, year: 2025 }
  });

  const totalOverall = await prisma.question.count({
    where: { examPhaseId: phase.id }
  });

  console.log(`=======================================================================`);
  console.log(`📊 Total 2025 Shifts in Database: ${totalShifts2025.length} shifts`);
  console.log(`📊 Total 2025 Questions in Database: ${total2025.toLocaleString()}`);
  console.log(`🔥 Total SSC CHSL (Tier 1) Questions in Database: ${totalOverall.toLocaleString()}`);
  console.log(`=======================================================================`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Error appending 2025 shifts:", e);
    process.exit(1);
  });
