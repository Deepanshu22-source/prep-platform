import { prisma } from "../src/lib/prisma";
import { Prisma } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import sharp from "sharp";

const CONCURRENCY = 25;
const PUBLIC_DIAGRAMS_DIR = path.join(__dirname, "../public/diagrams");
const NEW_URLS_FILE = path.join(__dirname, "../raw_data/marks_explanation_new_urls.json");
const MAPPING_FILE = path.join(__dirname, "../raw_data/marks_url_mapping.json");
const DB_CONCURRENCY = 8;

function getLocalHash(url: string): string {
  return crypto.createHash("md5").update(url).digest("hex").slice(0, 20);
}

function getLocalFilename(url: string): string {
  const hash = getLocalHash(url);
  return `marks_${hash}.png`;
}

async function downloadBuffer(url: string, retries = 3): Promise<Buffer> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const arrayBuffer = await res.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err: any) {
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 400 * attempt));
    }
  }
  throw new Error(`Failed to download ${url} after ${retries} attempts`);
}

async function cleanWatermark(inputBuffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(inputBuffer).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const channels = info.channels;

  for (let i = 0; i < out.length; i += channels) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];

    // High brightness threshold: eliminates light blue shield (#e7f3fd) and gray MARKS text (#e7e7e9)
    if (r >= 215 && g >= 215 && b >= 215) {
      out[i] = 255;
      out[i + 1] = 255;
      out[i + 2] = 255;
      if (channels === 4) {
        out[i + 3] = 255; // full opacity white background
      }
    }
  }

  return await sharp(out, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels
    }
  }).png({ compressionLevel: 8 }).toBuffer();
}

async function processImage(url: string): Promise<string> {
  const filename = getLocalFilename(url);
  const fullDiskPath = path.join(PUBLIC_DIAGRAMS_DIR, filename);

  // If already exists and valid size, skip processing
  if (fs.existsSync(fullDiskPath) && fs.statSync(fullDiskPath).size > 100) {
    return `/diagrams/${filename}`;
  }

  const rawBuf = await downloadBuffer(url);
  const cleanedBuf = await cleanWatermark(rawBuf);
  fs.writeFileSync(fullDiskPath, cleanedBuf);
  return `/diagrams/${filename}`;
}

async function main() {
  console.log("=======================================================================");
  console.log("🎨 MARKS WATERMARK ERADICATION - PHASE 2 (EXPLANATIONS & FULL SYNC)");
  console.log("=======================================================================\n");

  fs.mkdirSync(PUBLIC_DIAGRAMS_DIR, { recursive: true });

  const newUrls: string[] = JSON.parse(fs.readFileSync(NEW_URLS_FILE, "utf-8"));
  console.log(`📋 Total new Explanation URLs to download & clean: ${newUrls.length.toLocaleString()}`);

  let mapping: Record<string, string> = {};
  if (fs.existsSync(MAPPING_FILE)) {
    try {
      mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
    } catch {}
  }
  console.log(`💾 Existing cached mappings: ${Object.keys(mapping).length.toLocaleString()}`);

  // Step 1: Download & Clean new explanation images
  const startTime = Date.now();
  let completed = 0;
  let failed = 0;

  async function worker(workerId: number, queue: string[]) {
    while (queue.length > 0) {
      const url = queue.pop();
      if (!url) break;

      try {
        const localPath = await processImage(url);
        mapping[url] = localPath;
        completed++;
      } catch (err: any) {
        failed++;
        // console.error(`[Worker ${workerId}] ❌ Error on ${url}: ${err.message}`);
      }

      if (completed % 250 === 0 || queue.length === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = (completed / elapsed).toFixed(1);
        console.log(`⚡ Download & Clean: ${completed}/${newUrls.length} completed (${rate} img/s, ${failed} failed)`);
        fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
      }
    }
  }

  const queue = [...newUrls];
  const workers = Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1, queue));
  await Promise.all(workers);

  // Save final mapping
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
  console.log(`\n✅ Image processing finished! Total mapped URLs: ${Object.keys(mapping).length.toLocaleString()}`);

  // Step 2: Fix the specific dead NEET question floral formulas
  console.log("\n=======================================================================");
  console.log("🛠️ FIXING DEAD NEET BOTANY FLORAL FORMULAS");
  console.log("=======================================================================");

  const neetFloralQ = await prisma.question.findUnique({
    where: { id: "9f1ed85e-80e6-44ba-96a8-019a5059ce2b" }
  });

  if (neetFloralQ) {
    let fixedText = neetFloralQ.text
      .replace(
        '<img src="https://cdn-question-pool.getmarks.app/pyq/neet/eury8y887guiu.png">',
        '$\\text{Br } \\oplus \\text{ \\female \\male } \\mathrm{P}_{(3+3)} \\mathrm{A}_{3+3} \\underline{\\mathrm{G}}_{(3)}$'
      )
      .replace(
        '<img src="https://cdn-question-pool.getmarks.app/pyq/neet/gy97887556dtr.png">',
        '$\\oplus \\text{ \\female \\male } \\mathrm{K}_{(5)} \\mathrm{C}_{(5)} \\mathrm{A}_{5} \\underline{\\mathrm{G}}_{(2)}$'
      );

    await prisma.question.update({
      where: { id: "9f1ed85e-80e6-44ba-96a8-019a5059ce2b" },
      data: {
        text: fixedText,
        imageUrls: []
      }
    });
    console.log("✅ Fixed dead NEET floral formulas with clean KaTeX markup.");
  }

  // Also fix optA in JEE question 0df4aadf-bf6a-4b06-ae29-52c9dbee3c95 if still pointing to Marks
  const jeeQ = await prisma.question.findUnique({
    where: { id: "0df4aadf-bf6a-4b06-ae29-52c9dbee3c95" }
  });
  if (jeeQ && jeeQ.optA && jeeQ.optA.includes("cdn-question-pool.getmarks.app")) {
    await prisma.question.update({
      where: { id: "0df4aadf-bf6a-4b06-ae29-52c9dbee3c95" },
      data: {
        optA: jeeQ.optA.replace(
          "https://cdn-question-pool.getmarks.app/pyq/jee_main/d3291e78-f0f2-49d9-a557-7d60aba9b9c4-9893925_!.PNG",
          "/diagrams/marks_a0a5925b690439215bfd.png"
        )
      }
    });
    console.log("✅ Fixed JEE reaction question optA URL.");
  }

  // Step 3: Update aiExplanation across all questions in JEE Main and NEET UG
  console.log("\n=======================================================================");
  console.log("🔄 UPDATING aiExplanation IN DATABASE");
  console.log("=======================================================================\n");

  const explanationQuestions = await prisma.question.findMany({
    where: {
      examPhase: {
        name: { in: ["JEE Main", "NEET UG"] }
      },
      aiExplanation: { not: Prisma.JsonNull }
    },
    select: {
      id: true,
      aiExplanation: true
    }
  });

  const affectedExpQuestions = explanationQuestions.filter(q => {
    return JSON.stringify(q.aiExplanation).includes("cdn-question-pool.getmarks.app");
  });

  console.log(`Found ${affectedExpQuestions.length.toLocaleString()} questions with Marks CDN in aiExplanation.`);

  const cdnRegex = /https?:\/\/cdn-question-pool\.getmarks\.app\/[a-zA-Z0-9_\-\.\/\(\)%!]+/g;

  function replaceInObject(obj: any): { newObj: any; modified: boolean } {
    const raw = JSON.stringify(obj);
    if (!raw.includes("cdn-question-pool.getmarks.app")) {
      return { newObj: obj, modified: false };
    }

    let modified = false;
    const replacedRaw = raw.replace(cdnRegex, (matchedUrl) => {
      // Unescape if escaped inside JSON string
      const cleanMatched = matchedUrl.replace(/\\/g, "");
      if (mapping[cleanMatched]) {
        modified = true;
        return mapping[cleanMatched];
      }
      const withoutPunct = cleanMatched.replace(/[\)\"\'\]]+$/, "");
      if (mapping[withoutPunct]) {
        modified = true;
        return mapping[withoutPunct] + cleanMatched.slice(withoutPunct.length);
      }
      return matchedUrl;
    });

    if (modified) {
      try {
        return { newObj: JSON.parse(replacedRaw), modified: true };
      } catch {
        return { newObj: obj, modified: false };
      }
    }
    return { newObj: obj, modified: false };
  }

  let expUpdatedCount = 0;
  let expProcessed = 0;
  const expStartTime = Date.now();

  for (let i = 0; i < affectedExpQuestions.length; i += DB_CONCURRENCY) {
    const chunk = affectedExpQuestions.slice(i, i + DB_CONCURRENCY);

    await Promise.all(
      chunk.map(async (q) => {
        const { newObj, modified } = replaceInObject(q.aiExplanation);
        if (modified) {
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              await prisma.question.update({
                where: { id: q.id },
                data: { aiExplanation: newObj }
              });
              expUpdatedCount++;
              break;
            } catch (err: any) {
              if (attempt === 3) throw err;
              await new Promise(r => setTimeout(r, 200 * attempt));
            }
          }
        }
        expProcessed++;
      })
    );

    if (expProcessed % 500 === 0 || expProcessed >= affectedExpQuestions.length) {
      const elapsed = ((Date.now() - expStartTime) / 1000).toFixed(1);
      console.log(`💾 Explanations progress: ${expProcessed}/${affectedExpQuestions.length} (${expUpdatedCount} updated) [${elapsed}s]`);
    }
  }

  console.log(`\n✨ aiExplanation update complete! Total updated: ${expUpdatedCount}`);

  // Step 4: Final Database Verification
  console.log("\n=======================================================================");
  console.log("🔍 COMPREHENSIVE POST-MIGRATION INTEGRITY AUDIT");
  console.log("=======================================================================");

  const remainingAll: any[] = await prisma.$queryRaw`
    SELECT 
      COUNT(*) FILTER (WHERE text LIKE '%cdn-question-pool.getmarks.app%')::int AS text_rem,
      COUNT(*) FILTER (WHERE "optA" LIKE '%cdn-question-pool.getmarks.app%')::int AS opta_rem,
      COUNT(*) FILTER (WHERE "optB" LIKE '%cdn-question-pool.getmarks.app%')::int AS optb_rem,
      COUNT(*) FILTER (WHERE "optC" LIKE '%cdn-question-pool.getmarks.app%')::int AS optc_rem,
      COUNT(*) FILTER (WHERE "optD" LIKE '%cdn-question-pool.getmarks.app%')::int AS optd_rem,
      COUNT(*) FILTER (WHERE "optE" LIKE '%cdn-question-pool.getmarks.app%')::int AS opte_rem,
      COUNT(*) FILTER (WHERE passage LIKE '%cdn-question-pool.getmarks.app%')::int AS passage_rem,
      COUNT(*) FILTER (WHERE array_to_string("imageUrls", ',') LIKE '%cdn-question-pool.getmarks.app%')::int AS imgurls_rem,
      COUNT(*) FILTER (WHERE "aiExplanation"::text LIKE '%cdn-question-pool.getmarks.app%')::int AS aiexp_rem
    FROM "Question";
  `;

  console.log("\nRemaining Marks CDN references in database:", remainingAll[0]);

  const totalRemaining = Object.values(remainingAll[0]).reduce((a: any, b: any) => a + b, 0);

  if (totalRemaining === 0) {
    console.log("\n🎉 PERFECT SUCCESS: 0 getmarks.app references remain in the entire database!");
    console.log("All questions and solutions are 100% self-hosted, watermark-free, and pristine.");
  } else {
    console.warn(`\n⚠️ Notice: ${totalRemaining} references still detected.`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
