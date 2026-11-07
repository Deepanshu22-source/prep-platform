import { prisma } from "../src/lib/prisma";

async function checkPureKruti() {
  const allKruti = await prisma.question.findMany({
    where: {
      OR: [
        { text: { contains: "H$m" } },
        { text: { contains: "H$s" } },
        { text: { contains: "IÊS>" } },
        { text: { contains: "AWdm" } },
        { text: { contains: "{b{IE" } }
      ]
    },
    select: { id: true, text: true }
  });

  const pureKruti = allKruti.filter(q => {
    // English words with 3+ characters
    const engWords = (q.text.match(/[a-zA-Z]{3,}/g) || []).filter(w => !["Ans", "OR", "Page", "Marks", "DPSVK"].includes(w));
    return engWords.length < 5;
  });

  const mixedKruti = allKruti.filter(q => !pureKruti.includes(q));

  console.log("Total questions with Krutidev markers:", allKruti.length);
  console.log("Pure Krutidev (no English / completely illegible):", pureKruti.length);
  console.log("Mixed Krutidev (contains clean English question):", mixedKruti.length);

  console.log("\nSample Pure Krutidev (to DELETE):");
  pureKruti.slice(0, 3).forEach(q => console.log(q.id, "->", q.text.substring(0, 80).replace(/\n/g, " ")));

  console.log("\nSample Mixed Krutidev (to EXTRACT English):");
  mixedKruti.slice(0, 3).forEach(q => console.log(q.id, "->", q.text.substring(0, 80).replace(/\n/g, " ")));
}

checkPureKruti().catch(console.error).finally(() => process.exit(0));
