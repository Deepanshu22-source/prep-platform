import { prisma } from "../src/lib/prisma";
import * as fs from "fs";
import * as path from "path";

const MAPPING_FILE = path.join(__dirname, "../raw_data/marks_url_mapping.json");
const DB_CONCURRENCY = 8;

async function main() {
  console.log("=======================================================================");
  console.log("🔄 DATABASE MARKS CDN URL REPLACEMENT");
  console.log("=======================================================================\n");

  if (!fs.existsSync(MAPPING_FILE)) {
    throw new Error(`Mapping file not found at ${MAPPING_FILE}`);
  }

  const mapping: Record<string, string> = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
  console.log(`📋 Loaded ${Object.keys(mapping).length.toLocaleString()} URL mappings.`);

  console.log("Querying affected questions from JEE Main and NEET UG...");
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
      imageUrls: true
    }
  });

  const qWithImageUrls = await prisma.$queryRaw<Array<{ id: string; imageUrls: string[] }>>`
    SELECT q.id, q."imageUrls"
    FROM "Question" q
    JOIN "ExamPhase" ep ON q."examPhaseId" = ep.id
    WHERE ep.name IN ('JEE Main', 'NEET UG')
      AND array_to_string(q."imageUrls", ',') LIKE '%cdn-question-pool.getmarks.app%'
  `;

  // Merge questions by ID
  const questionMap = new Map<string, any>();
  for (const q of questions) {
    questionMap.set(q.id, q);
  }
  for (const q of qWithImageUrls) {
    if (!questionMap.has(q.id)) {
      const fullQ = await prisma.question.findUnique({
        where: { id: q.id },
        select: {
          id: true,
          text: true,
          optA: true,
          optB: true,
          optC: true,
          optD: true,
          optE: true,
          passage: true,
          imageUrls: true
        }
      });
      if (fullQ) questionMap.set(fullQ.id, fullQ);
    }
  }

  const allQuestionsToUpdate = Array.from(questionMap.values());
  console.log(`Found ${allQuestionsToUpdate.length} total questions requiring replacement.`);

  const cdnRegex = /https?:\/\/cdn-question-pool\.getmarks\.app\/[a-zA-Z0-9_\-\.\/\(\)%]+/g;

  function replaceUrls(str: string | null): { text: string | null; modified: boolean } {
    if (!str || !str.includes("cdn-question-pool.getmarks.app")) {
      return { text: str, modified: false };
    }
    let modified = false;
    const res = str.replace(cdnRegex, (matchedUrl) => {
      if (mapping[matchedUrl]) {
        modified = true;
        return mapping[matchedUrl];
      }
      const cleanUrl = matchedUrl.replace(/[\)\"\'\]]+$/, "");
      if (mapping[cleanUrl]) {
        modified = true;
        return mapping[cleanUrl] + matchedUrl.slice(cleanUrl.length);
      }
      return matchedUrl;
    });

    return { text: res, modified };
  }

  let dbUpdatedCount = 0;
  let processedCount = 0;
  const startTime = Date.now();

  // Run in chunks with controlled concurrency (DB_CONCURRENCY = 8)
  for (let i = 0; i < allQuestionsToUpdate.length; i += DB_CONCURRENCY) {
    const chunk = allQuestionsToUpdate.slice(i, i + DB_CONCURRENCY);

    await Promise.all(
      chunk.map(async (q) => {
        let changed = false;
        const updateData: any = {};

        const repText = replaceUrls(q.text);
        if (repText.modified) {
          updateData.text = repText.text;
          changed = true;
        }

        const repOptA = replaceUrls(q.optA);
        if (repOptA.modified) {
          updateData.optA = repOptA.text;
          changed = true;
        }

        const repOptB = replaceUrls(q.optB);
        if (repOptB.modified) {
          updateData.optB = repOptB.text;
          changed = true;
        }

        const repOptC = replaceUrls(q.optC);
        if (repOptC.modified) {
          updateData.optC = repOptC.text;
          changed = true;
        }

        const repOptD = replaceUrls(q.optD);
        if (repOptD.modified) {
          updateData.optD = repOptD.text;
          changed = true;
        }

        const repOptE = replaceUrls(q.optE);
        if (repOptE.modified) {
          updateData.optE = repOptE.text;
          changed = true;
        }

        const repPassage = replaceUrls(q.passage);
        if (repPassage.modified) {
          updateData.passage = repPassage.text;
          changed = true;
        }

        if (Array.isArray(q.imageUrls) && q.imageUrls.length > 0) {
          let urlsChanged = false;
          const newImageUrls = q.imageUrls.map((u: string) => {
            if (typeof u === "string" && mapping[u]) {
              urlsChanged = true;
              return mapping[u];
            }
            return u;
          });
          if (urlsChanged) {
            updateData.imageUrls = newImageUrls;
            changed = true;
          }
        }

        if (changed) {
          // Retry logic on potential transient connection pool error
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              await prisma.question.update({
                where: { id: q.id },
                data: updateData
              });
              dbUpdatedCount++;
              break;
            } catch (err: any) {
              if (attempt === 3) throw err;
              await new Promise(r => setTimeout(r, 200 * attempt));
            }
          }
        }
        processedCount++;
      })
    );

    if (processedCount % 200 === 0 || processedCount >= allQuestionsToUpdate.length) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`💾 Progress: ${processedCount}/${allQuestionsToUpdate.length} processed (${dbUpdatedCount} updated) [${elapsed}s]`);
    }
  }

  console.log(`\n✨ Database update complete! Total questions updated: ${dbUpdatedCount}`);

  // Step 3: Verification
  console.log("\n=======================================================================");
  console.log("🔍 POST-MIGRATION VERIFICATION");
  console.log("=======================================================================");

  const remainingRaw: any[] = await prisma.$queryRaw`
    SELECT COUNT(*)::int as count
    FROM "Question"
    WHERE text LIKE '%cdn-question-pool.getmarks.app%'
       OR "optA" LIKE '%cdn-question-pool.getmarks.app%'
       OR "optB" LIKE '%cdn-question-pool.getmarks.app%'
       OR "optC" LIKE '%cdn-question-pool.getmarks.app%'
       OR "optD" LIKE '%cdn-question-pool.getmarks.app%'
       OR "optE" LIKE '%cdn-question-pool.getmarks.app%'
       OR passage LIKE '%cdn-question-pool.getmarks.app%'
       OR array_to_string("imageUrls", ',') LIKE '%cdn-question-pool.getmarks.app%'
  `;
  const remainingCount = remainingRaw[0].count;
  console.log(`\nRemaining getmarks.app references in database: ${remainingCount}`);

  if (remainingCount === 0) {
    console.log("🎉 SUCCESS: 100% of Marks URLs replaced with watermark-free, self-hosted assets!");
  } else {
    console.warn(`⚠️ WARNING: ${remainingCount} references still remain.`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
