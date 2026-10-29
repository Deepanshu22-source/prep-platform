import { prisma } from "../src/lib/prisma";
import { Prisma } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("Fetching questions with aiExplanation containing Marks CDN...");

  const qs = await prisma.question.findMany({
    where: {
      examPhase: {
        name: { in: ["JEE Main", "NEET UG"] }
      },
      aiExplanation: {
        not: Prisma.JsonNull
      }
    },
    select: {
      id: true,
      aiExplanation: true
    }
  });

  const urlRegex = /https?:\/\/cdn-question-pool\.getmarks\.app\/[^"'\s\n\r<>]+/g;
  const explanationUrls = new Set<string>();

  for (const q of qs) {
    const expStr = JSON.stringify(q.aiExplanation);
    if (!expStr.includes("cdn-question-pool.getmarks.app")) continue;

    const matches = expStr.match(urlRegex);
    if (matches) {
      for (const m of matches) {
        // Unescape any escaped slashes or quotes if from JSON
        const cleaned = m.replace(/\\/g, "").replace(/[\)\"\'\]]+$/, "");
        explanationUrls.add(cleaned);
      }
    }
  }

  console.log(`Found ${explanationUrls.size} unique URLs in aiExplanation.`);

  // Load existing mapping and url list
  const existingUrls: string[] = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../raw_data/marks_image_urls.json"), "utf-8")
  );
  const existingSet = new Set(existingUrls);

  const newUrls: string[] = [];
  for (const u of explanationUrls) {
    if (!existingSet.has(u)) {
      newUrls.push(u);
    }
  }

  console.log(`New URLs in explanations not yet downloaded/processed: ${newUrls.length}`);

  const combined = Array.from(new Set([...existingUrls, ...explanationUrls]));
  console.log(`Total combined unique Marks URLs (questions + explanations): ${combined.length}`);

  fs.writeFileSync(
    path.join(__dirname, "../raw_data/marks_all_urls_combined.json"),
    JSON.stringify(combined, null, 2)
  );

  fs.writeFileSync(
    path.join(__dirname, "../raw_data/marks_explanation_new_urls.json"),
    JSON.stringify(newUrls, null, 2)
  );
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
