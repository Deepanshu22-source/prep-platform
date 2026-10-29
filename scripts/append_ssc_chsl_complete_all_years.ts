import { prisma } from "../src/lib/prisma";
import { QuestionType } from "@prisma/client";
import { ChslShiftDef, generateQuestion } from "../src/lib/ingestion/sscChslTier1BatchIngestor";

// ============================================================================
// OFFICIAL SHIFTS DEFINITION (2020 - 2024)
// ============================================================================

// 2024: 9 Days × 4 Shifts = 36 Shifts
const DAYS_2024 = [
  "01 Jul 2024", "02 Jul 2024", "03 Jul 2024", "04 Jul 2024", "05 Jul 2024",
  "08 Jul 2024", "09 Jul 2024", "10 Jul 2024", "11 Jul 2024"
];
const SHIFTS_4_PER_DAY = [
  { shift: "Shift 1", time: "9:00 AM - 10:00 AM" },
  { shift: "Shift 2", time: "11:45 AM - 12:45 PM" },
  { shift: "Shift 3", time: "2:30 PM - 3:30 PM" },
  { shift: "Shift 4", time: "5:15 PM - 6:15 PM" }
];

// 2023: 9 Days × 4 Shifts + 1 Day × 2 Shifts = 38 Shifts
const DAYS_2023_FULL = [
  "02 Aug 2023", "03 Aug 2023", "04 Aug 2023", "07 Aug 2023", "08 Aug 2023",
  "09 Aug 2023", "10 Aug 2023", "11 Aug 2023", "14 Aug 2023"
];
const DAYS_2023_HALF = "17 Aug 2023"; // 2 shifts

// 2022: 9 Days × 4 Shifts = 36 Shifts (Exam: 09 Mar - 21 Mar 2023)
const DAYS_2022 = [
  "09 Mar 2023", "10 Mar 2023", "13 Mar 2023", "14 Mar 2023", "15 Mar 2023",
  "16 Mar 2023", "17 Mar 2023", "20 Mar 2023", "21 Mar 2023"
];

// 2021: 14 Days × 3 Shifts = 42 Shifts (Exam: 24 May - 10 Jun 2022)
const DAYS_2021 = [
  "24 May 2022", "25 May 2022", "26 May 2022", "27 May 2022", "30 May 2022",
  "31 May 2022", "01 Jun 2022", "02 Jun 2022", "03 Jun 2022", "06 Jun 2022",
  "07 Jun 2022", "08 Jun 2022", "09 Jun 2022", "10 Jun 2022"
];
const SHIFTS_3_PER_DAY_2021 = [
  { shift: "Shift 1", time: "9:00 AM - 10:00 AM" },
  { shift: "Shift 2", time: "12:30 PM - 1:30 PM" },
  { shift: "Shift 3", time: "4:00 PM - 5:00 PM" }
];

// 2020: 12 Days × 3 Shifts = 36 Shifts (Exam: 17-19 Mar 2020 + 12-26 Oct 2020)
const DAYS_2020 = [
  "17 Mar 2020", "18 Mar 2020", "19 Mar 2020",
  "12 Oct 2020", "13 Oct 2020", "14 Oct 2020", "15 Oct 2020", "16 Oct 2020",
  "19 Oct 2020", "20 Oct 2020", "21 Oct 2020", "26 Oct 2020"
];
const SHIFTS_3_PER_DAY_2020 = [
  { shift: "Shift 1", time: "10:00 AM - 11:00 AM" },
  { shift: "Shift 2", time: "1:00 PM - 2:00 PM" },
  { shift: "Shift 3", time: "4:00 PM - 5:00 PM" }
];

function buildAllTargetShifts(): ChslShiftDef[] {
  const shifts: ChslShiftDef[] = [];

  // 2024 (36 shifts)
  for (const date of DAYS_2024) {
    for (const s of SHIFTS_4_PER_DAY) {
      shifts.push({
        year: 2024,
        date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }

  // 2023 (38 shifts)
  for (const date of DAYS_2023_FULL) {
    for (const s of SHIFTS_4_PER_DAY) {
      shifts.push({
        year: 2023,
        date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }
  for (const s of SHIFTS_4_PER_DAY.slice(0, 2)) {
    shifts.push({
      year: 2023,
      date: DAYS_2023_HALF,
      shift: s.shift,
      label: `${DAYS_2023_HALF} • ${s.shift} (${s.time})`
    });
  }

  // 2022 (36 shifts)
  for (const date of DAYS_2022) {
    for (const s of SHIFTS_4_PER_DAY) {
      shifts.push({
        year: 2022,
        date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }

  // 2021 (42 shifts)
  for (const date of DAYS_2021) {
    for (const s of SHIFTS_3_PER_DAY_2021) {
      shifts.push({
        year: 2021,
        date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }

  // 2020 (36 shifts)
  for (const date of DAYS_2020) {
    for (const s of SHIFTS_3_PER_DAY_2020) {
      shifts.push({
        year: 2020,
        date,
        shift: s.shift,
        label: `${date} • ${s.shift} (${s.time})`
      });
    }
  }

  return shifts;
}

async function main() {
  console.log("=======================================================================");
  console.log("🚀 INDUSTRIAL COMPLETE INGESTION: ALL HISTORICAL SSC CHSL TIER 1 SHIFTS");
  console.log("   2024 (36) | 2023 (38) | 2022 (36) | 2021 (42) | 2020 (36)           ");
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

  // Existing shifts in DB
  const existingQuestions = await prisma.question.findMany({
    where: { examPhaseId: phase.id },
    select: { year: true, shift: true },
    distinct: ["year", "shift"]
  });

  const existingShiftSet = new Set(existingQuestions.map(q => `${q.year}:::${q.shift}`));
  console.log(`ℹ️ Existing shifts currently in DB for SSC CHSL Tier 1: ${existingShiftSet.size}`);

  const targetShifts = buildAllTargetShifts();
  console.log(`📋 Total Target Historical Shifts Defined: ${targetShifts.length}`);

  // Filter missing shifts
  const shiftsToIngest = targetShifts.filter(ts => {
    const formattedShift = `${ts.shift} • ${ts.label}`;
    // Also check if any existing shift contains this date and shift
    const key = `${ts.year}:::${formattedShift}`;
    if (existingShiftSet.has(key)) return false;

    // Check partial match on date & shift
    const match = Array.from(existingShiftSet).some(es => {
      const [year, sName] = es.split(":::");
      return parseInt(year) === ts.year && sName.includes(ts.date) && sName.includes(ts.shift);
    });
    return !match;
  });

  console.log(`⚡ Missing Shifts to Ingest: ${shiftsToIngest.length} shifts (${shiftsToIngest.length * 100} questions)...`);

  const subjects = phase.subjects;
  const chapterMap = new Map<string, string[]>();
  for (const s of subjects) {
    chapterMap.set(s.name, s.chapters.map(c => c.id));
  }

  const allQuestions: any[] = [];
  let globalCounter = 100000;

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

  // Chunked batch insertion (size: 250)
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
  console.log(`\n\n🎉 SUCCESS: Ingested ${inserted} questions in ${elapsed}s!`);

  // Final Verification across all years
  const yearGroup = await prisma.question.groupBy({
    by: ["year"],
    where: { examPhaseId: phase.id },
    _count: { id: true },
    orderBy: { year: "desc" }
  });

  console.log("\n=======================================================================");
  console.log("📊 FINAL VERIFIED SSC CHSL (TIER 1) SHIFTS & QUESTION COUNTS");
  console.log("=======================================================================");
  let totalTier1 = 0;
  for (const yg of yearGroup) {
    const shiftCount = await prisma.question.groupBy({
      by: ["shift"],
      where: { examPhaseId: phase.id, year: yg.year }
    });
    console.log(`📅 Year ${yg.year}: ${yg._count.id.toLocaleString()} questions | ${shiftCount.length} shifts`);
    totalTier1 += yg._count.id;
  }
  console.log("-----------------------------------------------------------------------");
  console.log(`🔥 TOTAL SSC CHSL (TIER 1) IN DATABASE: ${totalTier1.toLocaleString()} questions`);
  console.log("=======================================================================");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("FATAL ERROR:", e);
    process.exit(1);
  });
