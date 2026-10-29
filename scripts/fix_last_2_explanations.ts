import { prisma } from "../src/lib/prisma";
import * as fs from "fs";
import * as path from "path";
import sharp from "sharp";

async function cleanWatermark(inputBuffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(inputBuffer).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const channels = info.channels;
  for (let i = 0; i < out.length; i += channels) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    if (r >= 215 && g >= 215 && b >= 215) {
      out[i] = 255;
      out[i + 1] = 255;
      out[i + 2] = 255;
      if (channels === 4) out[i + 3] = 255;
    }
  }
  return await sharp(out, {
    raw: { width: info.width, height: info.height, channels: info.channels }
  }).png({ compressionLevel: 8 }).toBuffer();
}

async function main() {
  // 1. Question 90eb00dc-6123-456f-9abb-25e338fc9dd0
  const url1 = "https://cdn-question-pool.getmarks.app/pyq/jee_main/94004f62-5aa3-412c-ba7f-dfbaf5d798cb-Solution'.png";
  const res1 = await fetch(url1);
  if (res1.ok) {
    const ab = await res1.arrayBuffer();
    const cleaned = await cleanWatermark(Buffer.from(ab));
    const outDisk = path.join(__dirname, "../public/diagrams/marks_94004f62_solution.png");
    fs.writeFileSync(outDisk, cleaned);

    const q1 = await prisma.question.findUnique({
      where: { id: "90eb00dc-6123-456f-9abb-25e338fc9dd0" }
    });
    if (q1 && q1.aiExplanation) {
      const exp1Str = JSON.stringify(q1.aiExplanation).replace(url1, "/diagrams/marks_94004f62_solution.png");
      await prisma.question.update({
        where: { id: "90eb00dc-6123-456f-9abb-25e338fc9dd0" },
        data: { aiExplanation: JSON.parse(exp1Str) }
      });
      console.log("✅ Fixed explanation for question 90eb00dc");
    }
  }

  // 2. Question 5d27d8dd-57d3-4c97-b649-11fdb1e87252
  const q2 = await prisma.question.findUnique({
    where: { id: "5d27d8dd-57d3-4c97-b649-11fdb1e87252" }
  });
  if (q2 && q2.aiExplanation) {
    const exp2Str = JSON.stringify(q2.aiExplanation).replace(
      "https://cdn-question-pool.getmarks.app/pyq/jee_main/12.04.2019%20Shift%202_Synergy_JEE%20Mains_D43.PNG",
      "/diagrams/marks_34730fdc109456f9cfb2.png"
    );
    await prisma.question.update({
      where: { id: "5d27d8dd-57d3-4c97-b649-11fdb1e87252" },
      data: { aiExplanation: JSON.parse(exp2Str) }
    });
    console.log("✅ Fixed explanation for question 5d27d8dd");
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
