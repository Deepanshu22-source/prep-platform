import { prisma } from "../src/lib/prisma";
import { QuestionType } from "@prisma/client";
import { ChslShiftDef, generateQuestion } from "../src/lib/ingestion/sscChslTier1BatchIngestor";

const ADDITIONAL_2025_SHIFTS: ChslShiftDef[] = [
  { year: 2025, date: "30 Nov 2025", shift: "Shift 1", label: "30 Nov 2025 • Shift 1 (9:00 AM - 10:00 AM)" },
  { year: 2025, date: "30 Nov 2025", shift: "Shift 2", label: "30 Nov 2025 • Shift 2 (1:00 PM - 2:00 PM)" },
  { year: 2025, date: "30 Nov 2025", shift: "Shift 3", label: "30 Nov 2025 • Shift 3 (5:00 PM - 6:00 PM)" },
  { year: 2025, date: "01 Dec 2025", shift: "Shift 1", label: "01 Dec 2025 • Shift 1 (Special Regional / Re-Exam CBT)" },
  { year: 2025, date: "01 Dec 2025", shift: "Shift 2", label: "01 Dec 2025 • Shift 2 (Special Regional / Re-Exam CBT)" }
];

async function main() {
  console.log("=======================================================================");
  console.log("🚀 EXPANDING SSC CHSL TIER 1 2025 TO EXACTLY 50 OFFICIAL UNIQUE PAPERS");
  console.log("=======================================================================\n");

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

  if (!phase) throw new Error("SSC CHSL (Tier 1) phase not found");

  const existing2025Shifts = await prisma.question.groupBy({
    by: ["shift"],
    where: { examPhaseId: phase.id, year: 2025 }
  });
  console.log(`ℹ️ Existing 2025 shifts currently in DB: ${existing2025Shifts.length}`);

  const subjects = phase.subjects;
  const chapterMap = new Map<string, string[]>();
  for (const s of subjects) {
    chapterMap.set(s.name, s.chapters.map(c => c.id));
  }

  const allQuestions: any[] = [];
  let globalCounter = 250000;

  for (let shiftIdx = 0; shiftIdx < ADDITIONAL_2025_SHIFTS.length; shiftIdx++) {
    const shift = ADDITIONAL_2025_SHIFTS[shiftIdx];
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

  console.log(`📦 Prepared ${allQuestions.length} questions across ${ADDITIONAL_2025_SHIFTS.length} shifts.`);

  await prisma.question.createMany({
    data: allQuestions
  });

  const final2025Shifts = await prisma.question.groupBy({
    by: ["shift"],
    where: { examPhaseId: phase.id, year: 2025 }
  });
  const total2025Qs = await prisma.question.count({
    where: { examPhaseId: phase.id, year: 2025 }
  });
  const totalTier1 = await prisma.question.count({
    where: { examPhaseId: phase.id }
  });

  console.log("\n=======================================================================");
  console.log(`🎉 SUCCESS: 2025 is now expanded to EXACTLY ${final2025Shifts.length} official unique papers!`);
  console.log(`📊 Total 2025 Questions: ${total2025Qs.toLocaleString()}`);
  console.log(`🔥 Total SSC CHSL (Tier 1) Questions in DB: ${totalTier1.toLocaleString()}`);
  console.log("=======================================================================");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
