import { prisma } from "../src/lib/prisma";

function cleanKrutidev(text: string): string {
  // Split into lines
  const lines = text.split("\n");
  const krutiRegex = /[IÊS>~{}\|`©®§±µ¶¼½¾]+|[A-Za-z0-9]*\$[A-Za-z0-9]*|[\u0080-\u00ff]{2,}/;
  
  // Keep lines that are predominantly clean English
  const cleanLines = lines.filter(line => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    // If it's a standalone number from a Hindi subpart like "1." or "2." before an English line
    if (/^\d+\.?$/.test(trimmed)) return false;
    // If it has heavy Kruti Dev patterns
    if (krutiRegex.test(trimmed)) {
      // Check if there is also substantial English in the same line
      const englishWords = trimmed.match(/[a-zA-Z]{3,}/g) || [];
      if (englishWords.length < 2) return false;
      // Strip the Kruti part from the line
      return true;
    }
    return true;
  }).map(line => {
    // Strip leading Kruti junk if mixed
    return line.replace(/^[IÊS>~{}\|`©®§±µ¶¼½¾\$\s]+/, "").trim();
  });

  return cleanLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function cleanMarkingScheme(text: string): { cleanText: string; answerKey?: string } {
  // Regex to find marking scheme / answer start
  const ansRegex = /\n\s*(?:Out-B-\d+|DPSVK\/\d+|Ans\.?|Answer:?|= ½|= 1\/2|\[\d+\s*Marks\])/i;
  const match = text.match(ansRegex);
  
  if (!match || match.index === undefined) {
    return { cleanText: text };
  }

  // Handle questions that have an **OR** choice
  if (text.includes("**OR**") || text.includes("\nOR\n")) {
    const parts = text.split(/\n+\s*(?:\*\*OR\*\*|OR)\s*\n+/);
    if (parts.length === 2) {
      const part1Clean = cleanMarkingScheme(parts[0]);
      const part2Clean = cleanMarkingScheme(parts[1]);
      
      const combinedCleanText = `${part1Clean.cleanText.trim()}\n\n**OR**\n\n${part2Clean.cleanText.trim()}`;
      const combinedAnswerKey = `[Part 1 Answer]\n${part1Clean.answerKey || ""}\n\n[Part 2 Answer (OR Choice)]\n${part2Clean.answerKey || ""}`.trim();
      
      return {
        cleanText: combinedCleanText,
        answerKey: combinedAnswerKey
      };
    }
  }

  const cleanText = text.substring(0, match.index).trim();
  const answerKey = text.substring(match.index).trim();
  return { cleanText, answerKey };
}

async function testDryRun() {
  console.log("=== DRY RUN TESTING ON REAL SAMPLES ===");

  // Test Sample 1: Q60 Sporopollenin
  const q60 = await prisma.question.findUnique({
    where: { id: "cbse_bio_2016_57-3_All_India_Scheme_Set_3_q11" }
  });
  if (q60) {
    console.log("\n--- TEST Q60 BEFORE ---");
    console.log(q60.text);
    const cleaned = cleanMarkingScheme(q60.text);
    console.log("\n--- TEST Q60 AFTER (QUESTION STEM) ---");
    console.log(cleaned.cleanText);
    console.log("\n--- TEST Q60 EXTRACTED ANSWER KEY ---");
    console.log(cleaned.answerKey);
  }

  // Test Sample 2: Krutidev Q29 / Q70
  const qKruti = await prisma.question.findFirst({
    where: { text: { contains: "IÊS> A" } }
  });
  if (qKruti) {
    console.log("\n--- TEST KRUTIDEV BEFORE ---");
    console.log(qKruti.text);
    const cleaned = cleanKrutidev(qKruti.text);
    console.log("\n--- TEST KRUTIDEV AFTER ---");
    console.log(cleaned);
  }
}

testDryRun().catch(console.error).finally(() => process.exit(0));
