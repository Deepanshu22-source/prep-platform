import { prisma } from "../src/lib/prisma";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("Fetching JEE Main and NEET UG questions...");
  const questions = await prisma.question.findMany({
    where: {
      examPhase: {
        name: { in: ["JEE Main", "NEET UG"] }
      },
      OR: [
        { text: { contains: "cdn-question-pool.getmarks.app" } },
        { optA: { contains: "cdn-question-pool.getmarks.app" } },
        { optB: { contains: "cdn-question-pool.getmarks.app" } },
        { optC: { contains: "cdn-question-pool.getmarks.app" } },
        { optD: { contains: "cdn-question-pool.getmarks.app" } },
        { optE: { contains: "cdn-question-pool.getmarks.app" } },
        { passage: { contains: "cdn-question-pool.getmarks.app" } }
      ]
    },
    select: {
      id: true,
      text: true,
      optA: true,
      optB: true,
      optC: true,
      optD: true,
      optE: true,
      passage: true,
      imageUrls: true,
      examPhase: { select: { name: true } }
    }
  });

  console.log(`Fetched ${questions.length} questions.`);

  const qWithImageUrls = await prisma.$queryRaw<Array<{ id: string; imageUrls: string[] }>>`
    SELECT q.id, q."imageUrls"
    FROM "Question" q
    JOIN "ExamPhase" ep ON q."examPhaseId" = ep.id
    WHERE ep.name IN ('JEE Main', 'NEET UG')
      AND array_to_string(q."imageUrls", ',') LIKE '%cdn-question-pool.getmarks.app%'
  `;

  console.log(`Fetched ${qWithImageUrls.length} questions with imageUrls.`);

  // Regex targeting src="..." or src='...'
  const srcRegex = /src=["'](https?:\/\/cdn-question-pool\.getmarks\.app\/[^"']+)["']/g;
  // Fallback regex for raw URLs if any
  const rawUrlRegex = /https?:\/\/cdn-question-pool\.getmarks\.app\/[a-zA-Z0-9_\-\.\/\(\)%]+/g;

  const uniqueUrls = new Set<string>();

  function extract(str: string | null) {
    if (!str) return;
    let match;
    let foundInSrc = false;
    while ((match = srcRegex.exec(str)) !== null) {
      uniqueUrls.add(match[1].trim());
      foundInSrc = true;
    }
    srcRegex.lastIndex = 0;

    if (!foundInSrc && str.includes("cdn-question-pool.getmarks.app")) {
      while ((match = rawUrlRegex.exec(str)) !== null) {
        uniqueUrls.add(match[0].trim());
      }
      rawUrlRegex.lastIndex = 0;
    }
  }

  for (const q of questions) {
    extract(q.text);
    extract(q.optA);
    extract(q.optB);
    extract(q.optC);
    extract(q.optD);
    extract(q.optE);
    extract(q.passage);
    if (Array.isArray(q.imageUrls)) {
      for (const u of q.imageUrls) {
        if (typeof u === "string" && u.includes("cdn-question-pool.getmarks.app")) {
          uniqueUrls.add(u.trim());
        }
      }
    }
  }

  for (const q of qWithImageUrls) {
    if (Array.isArray(q.imageUrls)) {
      for (const u of q.imageUrls) {
        if (typeof u === "string" && u.includes("cdn-question-pool.getmarks.app")) {
          uniqueUrls.add(u.trim());
        }
      }
    }
  }

  console.log(`\nTotal Unique Marks URLs: ${uniqueUrls.size}`);

  const anomalies = Array.from(uniqueUrls).filter(u => !u.match(/\.(png|jpg|jpeg)$/i));
  console.log(`Non-standard extension URLs (${anomalies.length}):`, anomalies);

  const urlList = Array.from(uniqueUrls);
  const outPath = path.join(__dirname, "../raw_data/marks_image_urls.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(urlList, null, 2));
  console.log(`Saved ${urlList.length} URLs to ${outPath}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
