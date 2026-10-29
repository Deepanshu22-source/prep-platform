import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import sharp from "sharp";

async function downloadBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function cleanWatermark(inputBuffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(inputBuffer).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const channels = info.channels;

  for (let i = 0; i < out.length; i += channels) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];

    // High brightness threshold removes Marks faint blue shield (#e7f3fd) and gray text (#e7e7e9)
    if (r >= 215 && g >= 215 && b >= 215) {
      out[i] = 255;
      out[i + 1] = 255;
      out[i + 2] = 255;
      if (channels === 4) {
        out[i + 3] = 255; // full opacity white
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

async function main() {
  const urls: string[] = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../raw_data/marks_image_urls.json"), "utf-8")
  );

  console.log(`Loaded ${urls.length} total URLs. Testing batch of 20...`);
  const testUrls = urls.slice(0, 20);

  const testDir = path.join(__dirname, "../scratch_test_clean");
  fs.mkdirSync(testDir, { recursive: true });

  const start = Date.now();

  for (let i = 0; i < testUrls.length; i++) {
    const u = testUrls[i];
    const hash = crypto.createHash("md5").update(u).digest("hex").slice(0, 20);
    const outFile = path.join(testDir, `marks_${hash}.png`);

    try {
      const rawBuf = await downloadBuffer(u);
      const cleanedBuf = await cleanWatermark(rawBuf);
      fs.writeFileSync(outFile, cleanedBuf);
      console.log(`[${i + 1}/${testUrls.length}] Cleaned: ${u.split("/").pop()} -> marks_${hash}.png (${cleanedBuf.length} bytes)`);
    } catch (err: any) {
      console.error(`Failed ${u}:`, err.message);
    }
  }

  const elapsed = (Date.now() - start) / 1000;
  console.log(`\nProcessed 20 images in ${elapsed.toFixed(2)}s (${(20 / elapsed).toFixed(1)} img/sec sequentially)`);
}

main().catch(console.error);
