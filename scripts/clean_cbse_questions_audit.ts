import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("=================================================================");
  console.log("🔍 AUDIT & VERIFY: CBSE QUESTION CLEANING RULES");
  console.log("=================================================================");

  // 1. Audit Pseudo-questions (Instructions)
  const pseudoQs = await prisma.question.findMany({
    where: {
      OR: [
        { text: { startsWith: "mark each." } },
        { text: { contains: "carrying 2 marks each." } },
        { text: { contains: "carrying 3 marks each." } },
        { text: { contains: "There is no overall choice in the question paper." } },
        { text: { contains: "General Instructions" } }
      ]
    },
    select: { id: true, text: true, chapter: { select: { name: true } } }
  });
  console.log(`\n1. Found ${pseudoQs.length} instruction header pseudo-questions to PURGE.`);
  pseudoQs.slice(0, 3).forEach((q, i) => {
    console.log(`   [${i + 1}] ID: ${q.id} (${q.chapter?.name}) -> ${q.text.substring(0, 70)}...`);
  });

  // 2. Audit Embedded Marking Scheme
  const markingSchemeQs = await prisma.question.findMany({
    where: {
      OR: [
        { text: { contains: "DPSVK/" } },
        { text: { contains: "Ans (a)" } },
        { text: { contains: "Ans." } },
        { text: { contains: "= ½" } },
        { text: { contains: "= 1/2" } },
        { text: { contains: "[5 Marks]" } },
        { text: { contains: "[3 Marks]" } },
        { text: { contains: "[2 Marks]" } },
        { text: { contains: "[1 Mark]" } }
      ]
    },
    select: { id: true, text: true }
  });
  console.log(`\n2. Found ${markingSchemeQs.length} questions with embedded marking schemes to SANITIZE.`);
  markingSchemeQs.slice(0, 3).forEach((q, i) => {
    console.log(`   [${i + 1}] ID: ${q.id} -> ${q.text.substring(0, 90)}...`);
  });

  // 3. Audit Krutidev / Hindi font corruption
  const krutiQs = await prisma.question.findMany({
    where: {
      OR: [
        { text: { contains: "IÊS> A" } },
        { text: { contains: "H$m gwPmd" } },
        { text: { contains: "ZrMo Xem©E" } },
        { text: { contains: "CËnmXHVm" } },
        { text: { contains: "àmW{‘H" } }
      ]
    },
    select: { id: true, text: true }
  });
  console.log(`\n3. Found ${krutiQs.length} questions with Krutidev font corruption.`);
  krutiQs.slice(0, 3).forEach((q, i) => {
    console.log(`   [${i + 1}] ID: ${q.id} -> ${q.text.substring(0, 90)}...`);
  });

  // 4. Audit Pseudo-MCQs (1 option with 3 blank options)
  const pseudoMcqs = await prisma.question.findMany({
    where: {
      type: "MCQ",
      OR: [
        { optB: null, optC: null, optD: null },
        { optB: "", optC: "", optD: "" },
        { optD: { contains: "Page" } }
      ]
    },
    select: { id: true, text: true, optA: true, optB: true, optC: true, optD: true }
  });
  console.log(`\n4. Found ${pseudoMcqs.length} broken/pseudo MCQs (missing options or page footer in options).`);
  pseudoMcqs.slice(0, 3).forEach((q, i) => {
    console.log(`   [${i + 1}] ID: ${q.id} -> ${q.text.substring(0, 70)} | OptA: "${q.optA}", OptD: "${q.optD}"`);
  });

  // 5. Audit Fragmented / unanswerable questions
  const fragments = await prisma.question.findMany({
    where: {
      text: { startsWith: "(a) / Intra Cytoplasmic" }
    },
    select: { id: true, text: true }
  });
  console.log(`\n5. Found ${fragments.length} unanswerable OCR fragments.`);
}

main().catch(console.error).finally(() => process.exit(0));
