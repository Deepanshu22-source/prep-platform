import { prisma } from "../src/lib/prisma";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import sharp from "sharp";

const CONCURRENCY = 25;
const PUBLIC_DIAGRAMS_DIR = path.join(__dirname, "../public/diagrams");
const URLS_FILE = path.join(__dirname, "../raw_data/marks_image_urls.json");
const MAPPING_FILE = path.join(__dirname, "../raw_data/marks_url_mapping.json");

function getLocalHash(url: string): string {
  return crypto.createHash("md5").update(url).digest("hex").slice(0, 20);
}

function getLocalFilename(url: string): string {
  const hash = getLocalHash(url);
  return `marks_${hash}.png`;
}

function getLocalPath(url: string): string {
  return `/diagrams/${getLocalFilename(url)}`;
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
      await new Promise(r => setTimeout(r, 500 * attempt));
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
  console.log("🎨 MARKS WATERMARK REMOVAL & LOCAL SELF-HOSTING PIPELINE");
  console.log("=======================================================================\n");

  fs.mkdirSync(PUBLIC_DIAGRAMS_DIR, { recursive: true });

  if (!fs.existsSync(URLS_FILE)) {
    throw new Error(`URLs file not found at ${URLS_FILE}. Run extract_marks_urls.ts first.`);
  }

  const urls: string[] = JSON.parse(fs.readFileSync(URLS_FILE, "utf-8"));
  console.log(`📋 Total Marks diagram URLs to process: ${urls.length.toLocaleString()}`);

  // Load existing mapping if present
  let mapping: Record<string, string> = {};
  if (fs.existsSync(MAPPING_FILE)) {
    try {
      mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
    } catch {}
  }

  console.log(`💾 Existing cached mappings: ${Object.keys(mapping).length}`);

  // Step 1: Download & Clean all images in parallel pool
  console.log(`\n🚀 Starting concurrent download and watermark eradication (Pool size: ${CONCURRENCY})...`);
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
        console.error(`[Worker ${workerId}] ❌ Error on ${url}: ${err.message}`);
      }

      if (completed % 250 === 0 || queue.length === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = (completed / elapsed).toFixed(1);
        console.log(`⚡ Progress: ${completed}/${urls.length} completed (${rate} img/s, ${failed} failed)`);
        // Periodic save of mapping
        fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
      }
    }
  }

  const queue = [...urls];
  const workers = Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1, queue));
  await Promise.all(workers);

  // Final mapping save
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
  const downloadElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n✅ Image processing finished in ${downloadElapsed}s!`);
  console.log(`   Cleaned & Saved: ${completed}`);
  console.log(`   Failures: ${failed}`);
  console.log(`   Total Mapped: ${Object.keys(mapping).length}`);

  // Step 2: Database In-Place URL Replacement
  console.log("\n=======================================================================");
  console.log("🔄 UPDATING DATABASE QUESTION RECORDS");
  console.log("=======================================================================\n");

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
  console.log(`Found ${allQuestionsToUpdate.length} total questions requiring URL replacement.`);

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
  const BATCH_SIZE = 50;

  for (let i = 0; i < allQuestionsToUpdate.length; i += BATCH_SIZE) {
    const chunk = allQuestionsToUpdate.slice(i, i + BATCH_SIZE);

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
          await prisma.question.update({
            where: { id: q.id },
            data: updateData
          });
          dbUpdatedCount++;
        }
      })
    );

    if ((i + BATCH_SIZE) % 500 === 0 || i + BATCH_SIZE >= allQuestionsToUpdate.length) {
      console.log(`💾 Database updates: ${Math.min(i + BATCH_SIZE, allQuestionsToUpdate.length)}/${allQuestionsToUpdate.length} checked (${dbUpdatedCount} updated)`);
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
