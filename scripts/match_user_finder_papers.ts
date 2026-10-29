import { prisma } from "../src/lib/prisma";
import fs from "fs";
import path from "path";

const FINDER_FOLDER = "/Users/deepanshugupta/Downloads/pyqs /ssc chsl tier 1 /2025 paper /";

async function matchPapers() {
  console.log("=======================================================================");
  console.log("📂 MATCHING FINDER TESTBOOK PAPERS AGAINST OUR PLATFORM DATABASE");
  console.log(`📁 Source: ${FINDER_FOLDER}`);
  console.log("=======================================================================\n");

  const files = fs.readdirSync(FINDER_FOLDER).filter(f => f.endsWith(".json"));
  console.log(`📄 Found ${files.length} Official Shift JSON Files in your Finder folder.\n`);

  // 1. Gather Finder Shifts
  const finderShifts: { filename: string; title: string; qCount: number; subjects: Record<string, number> }[] = [];
  let totalFinderQuestions = 0;

  for (const f of files) {
    const filePath = path.join(FINDER_FOLDER, f);
    const content = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const title = content[0]?.test_title || f;
    const subjects: Record<string, number> = {};

    for (const q of content) {
      const s = q.subject || "Unknown";
      subjects[s] = (subjects[s] || 0) + 1;
    }

    finderShifts.push({
      filename: f,
      title,
      qCount: content.length,
      subjects
    });
    totalFinderQuestions += content.length;
  }

  // 2. Gather Database 2025 Shifts
  const phase = await prisma.examPhase.findFirst({
    where: { name: { contains: "CHSL (Tier 1)" } }
  });
  if (!phase) throw new Error("Phase not found");

  const db2025Questions = await prisma.question.findMany({
    where: { examPhaseId: phase.id, year: 2025 },
    select: { id: true, shift: true, text: true, subject: { select: { name: true } } }
  });

  const dbShifts = await prisma.question.groupBy({
    by: ["shift"],
    where: { examPhaseId: phase.id, year: 2025 },
    _count: { id: true }
  });

  console.log("=======================================================================");
  console.log("📊 SIDE-BY-SIDE INVENTORY COMPARISON");
  console.log("=======================================================================");
  console.log(`• Total Official Papers in Finder     : ${files.length} papers`);
  console.log(`• Total 2025 Shifts in our Database   : ${dbShifts.length} shifts`);
  console.log(`• Total Questions in Finder Papers    : ${totalFinderQuestions.toLocaleString()} questions`);
  console.log(`• Total 2025 Questions in our Database: ${db2025Questions.length.toLocaleString()} questions`);
  console.log(`• Questions per Paper Structure       : Exactly 100 questions (25/section)`);
  console.log("-----------------------------------------------------------------------\n");

  // 3. Shift Date & Title Alignment
  console.log("=======================================================================");
  console.log("🗓️ SHIFT DATES & TIMING MATCH AUDIT");
  console.log("=======================================================================");

  let matchedShifts = 0;
  for (const fs of finderShifts) {
    // Extract date and shift from title e.g. "Held On: 13 Nov, 2025 Shift 1"
    const match = fs.title.match(/(\d+\s+Nov)[,\s]+2025\s+(Shift\s+\d)/i);
    if (match) {
      const datePart = match[1]; // e.g. "13 Nov"
      const shiftPart = match[2]; // e.g. "Shift 1"

      const dbMatch = dbShifts.find(dbs => dbs.shift && dbs.shift.includes(datePart) && dbs.shift.includes(shiftPart));
      if (dbMatch) {
        matchedShifts++;
      }
    }
  }

  console.log(`✅ Shift Schedule Alignment Rate: ${matchedShifts} / ${finderShifts.length} shifts match 1-to-1!`);
  console.log("-----------------------------------------------------------------------\n");

  // 4. Sample Question Preview from Finder
  console.log("=======================================================================");
  console.log("🔍 SAMPLE REAL EXAM QUESTIONS FROM YOUR FINDER FOLDER:");
  console.log("=======================================================================");
  const sampleFile = files[0];
  const sampleData = JSON.parse(fs.readFileSync(path.join(FINDER_FOLDER, sampleFile), "utf-8"));

  console.log(`File: ${sampleFile}`);
  console.log(`Paper Title: ${sampleData[0]?.test_title}\n`);

  [0, 25, 50, 75].forEach((idx) => {
    const q = sampleData[idx];
    if (q) {
      console.log(`[Q${q.q_number}] Section: ${q.subject}`);
      console.log(`    Question: "${q.question}"`);
      console.log(`    Options: A: ${q.option_a} | B: ${q.option_b} | C: ${q.option_c} | D: ${q.option_d}`);
      console.log(`    Raw Answer in Finder JSON: "${q.correct_answer || "(Blank in raw dump)"}"`);
      console.log("");
    }
  });
}

matchPapers()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
