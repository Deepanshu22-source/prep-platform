import { prisma } from "../src/lib/prisma";

async function verify() {
  console.log("=== VERIFICATION OF PREVIOUSLY REPORTED DEFECTS ===\n");

  // 1. Verify Instruction pseudo-questions are gone
  const instructions = await prisma.question.count({
    where: {
      OR: [
        { text: { startsWith: "mark each." } },
        { text: { contains: "carrying 2 marks each." } },
        { text: { contains: "There is no overall choice in the question paper." } }
      ]
    }
  });
  console.log("1. Instruction Header Pseudo-Questions Remaining:", instructions, instructions === 0 ? "✅ (ALL PURGED)" : "❌");

  // 2. Verify Q60 (Sporopollenin marking scheme)
  const q60 = await prisma.question.findUnique({
    where: { id: "cbse_bio_2016_57-3_All_India_Scheme_Set_3_q11" }
  });
  console.log("\n2. Q60 Text Cleanliness:");
  console.log("   Contains DPSVK/:", q60?.text.includes("DPSVK/"));
  console.log("   Contains Ans (a):", q60?.text.includes("Ans (a)"));
  console.log("   Clean Question Stem:\n" + q60?.text);

  // 3. Verify Spermatogenesis question chapter
  const spermQ = await prisma.question.findFirst({
    where: { text: { contains: "Where does spermatogenesis occur in human testes" } },
    include: { chapter: true }
  });
  console.log("\n3. Spermatogenesis Question Chapter:", spermQ?.chapter?.name, spermQ?.chapter?.name === "Human Reproduction" ? "✅ (PROPERLY RECLASSIFIED)" : "❌");

  // 4. Verify Insulin question chapter
  const insulinQ = await prisma.question.findFirst({
    where: { text: { contains: "With respect to insulin, choose the correct option" } },
    include: { chapter: true }
  });
  console.log("4. Insulin Question Chapter:", insulinQ?.chapter?.name, insulinQ?.chapter?.name === "Biotechnology and its Applications" ? "✅ (PROPERLY RECLASSIFIED)" : "❌");

  // 5. Verify remaining questions with Krutidev markers
  const krutiRemaining = await prisma.question.count({
    where: {
      id: { startsWith: "cbse_bio_" },
      OR: [
        { text: { contains: "IÊS> A" } },
        { text: { contains: "gm_mÝ` {ZX}e" } },
        { text: { contains: "CËnmXHVm" } }
      ]
    }
  });
  console.log("5. Krutidev Corrupted Questions Remaining in CBSE Biology:", krutiRemaining, krutiRemaining === 0 ? "✅ (CLEANED)" : "❌");
}

verify().catch(console.error).finally(() => process.exit(0));
