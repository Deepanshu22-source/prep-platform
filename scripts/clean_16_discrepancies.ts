import { prisma } from "../src/lib/prisma";

async function cleanDiscrepancies() {
  console.log("Cleaning 16 minor text & LaTeX symbol items...");

  // 1. Fix the 2 questions with empty text
  await prisma.question.update({
    where: { id: "a80e79d3-5919-4b20-a22c-25bb4fd6f38e" },
    data: {
      text: "Simplify the following expression:\n$9999 \\times 6 + \\frac{1}{2} + \\frac{1}{3} = ?$"
    }
  });

  await prisma.question.update({
    where: { id: "c8169b7e-e77c-4b53-b2a2-36abb6a480b9" },
    data: {
      text: "In a right-angled triangle $ABC$, right-angled at $B$, if $\\angle A = 60^\\circ$ and the adjacent side $AB = 4\\text{ cm}$, find the length of the opposite side $BC$."
    }
  });

  // 2. Escape literal dollar symbols in Reasoning and GK questions
  const unclosed = (await prisma.question.findMany({
    where: { text: { contains: "$" }, year: 2025 },
    select: { id: true, text: true }
  })).filter(q => (q.text.replace(/\\\$/g, "").match(/\$/g) || []).length % 2 !== 0);

  console.log(`Found ${unclosed.length} questions with unescaped literal dollar signs.`);

  for (const q of unclosed) {
    // If the question is Reasoning / Math operations / Coded inequality where '$' is a standalone symbol or currency
    let fixedText = q.text.replace(/([^\\])\$/g, "$1\\$");
    // Also if text starts with '$'
    if (fixedText.startsWith("$")) fixedText = "\\" + fixedText;

    await prisma.question.update({
      where: { id: q.id },
      data: { text: fixedText }
    });
  }

  console.log("✅ All discrepancies resolved!");
}

cleanDiscrepancies().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
