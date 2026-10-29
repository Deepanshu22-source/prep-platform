import { prisma } from "../src/lib/prisma";
import fs from "fs";
import path from "path";


const EXPORTS_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports";

function normalizeText(s: string): string {
  if (!s) return "";
  return s
    .replace(/!\[.*?\]\(.*?\)/g, "") // strip markdown images
    .replace(/<img[^>]*>/gi, "")    // strip HTML images
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&divide;/g, "\\div ")
    .replace(/&times;/g, "\\times ")
    .replace(/&rarr;/g, "\\rightarrow ")
    .replace(/\\/g, "")             // strip backslashes (including \$)
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function cleanDiagramPath(s: string): string {
  if (!s) return "";
  return s.replace(/\/static\/diagrams\//g, "/diagrams/");
}

function extractDiagramUrls(s: string): string[] {
  if (!s) return [];
  const matches = s.match(/\/static\/diagrams\/[a-zA-Z0-9_\-\.]+/g) || [];
  return matches.map(m => m.replace("/static/diagrams/", "/diagrams/"));
}

function extractDateAndShift(title: string): { dateStr: string; shiftStr: string } {
  if (!title) return { dateStr: "", shiftStr: "" };
  const dateMatch = title.match(/([0-9]{1,2}\s+[A-Za-z]{3,})/i);
  const shiftMatch = title.match(/Shift\s*([0-9])/i);
  return {
    dateStr: dateMatch ? dateMatch[1].trim().toLowerCase() : "",
    shiftStr: shiftMatch ? `shift ${shiftMatch[1].trim().toLowerCase()}` : ""
  };
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");
  console.log(`=======================================================`);
  console.log(`🖼️  MASTER DIAGRAM RESTORER & DB ENRICHER`);
  console.log(`    Mode: ${isDryRun ? "🔍 DRY RUN (Audit only)" : "⚡ LIVE UPDATE"}`);
  console.log(`=======================================================\n`);

  // 1. Fetch Exam Phases
  const phases = await prisma.examPhase.findMany({
    select: { id: true, name: true }
  });
  const phaseMap: Record<string, string> = {};
  for (const p of phases) {
    phaseMap[p.name] = p.id;
  }

  const files = fs.readdirSync(EXPORTS_DIR).filter(f => f.endsWith(".json")).map(f => path.join(EXPORTS_DIR, f));
  console.log(`📁 Found ${files.length} export files in pyq_exports.`);

  let totalScannedQuestions = 0;
  let totalDiagramQuestions = 0;
  let totalMatchedQuestions = 0;
  let totalUpdatedQuestions = 0;
  let totalQuestionFigures = 0;
  let totalOptionFigures = 0;

  // Group files by Exam Phase and Year to minimize DB queries
  const groupedFiles: Record<string, string[]> = {};
  for (const f of files) {
    const bname = path.basename(f);
    let phaseName = "";
    if (bname.includes("CPO")) {
      phaseName = "SSC CPO (Paper 1)";
    } else if (bname.includes("Tier2") || bname.includes("tier2") || bname.includes("Tier-2") || bname.includes("Tier 2")) {
      phaseName = "SSC CGL (Tier 2)";
    } else if (bname.includes("CGL")) {
      phaseName = "SSC CGL (Tier 1)";
    } else if (bname.includes("CHSL")) {
      phaseName = "SSC CHSL (Tier 1)";
    }

    if (phaseName && phaseMap[phaseName]) {
      if (!groupedFiles[phaseName]) groupedFiles[phaseName] = [];
      groupedFiles[phaseName].push(f);
    }
  }

  for (const [phaseName, phaseFiles] of Object.entries(groupedFiles)) {
    const phaseId = phaseMap[phaseName];
    console.log(`\n📌 Processing [${phaseName}] (${phaseFiles.length} files)...`);

    // Fetch all questions for this phase from DB
    const dbQuestions = await prisma.question.findMany({
      where: { examPhaseId: phaseId },
      select: {
        id: true,
        text: true,
        year: true,
        shift: true,
        imageUrls: true,
        optA: true,
        optB: true,
        optC: true,
        optD: true
      }
    });

    console.log(`   Found ${dbQuestions.length} existing DB questions in this phase.`);

    // Build lookup index: normText -> DB Question[]
    const normIndex = new Map<string, typeof dbQuestions>();
    const prefixIndex = new Map<string, typeof dbQuestions>();

    for (const dbQ of dbQuestions) {
      const norm = normalizeText(dbQ.text);
      if (!normIndex.has(norm)) normIndex.set(norm, []);
      normIndex.get(norm)!.push(dbQ);

      const prefix = norm.slice(0, 40);
      if (prefix.length >= 20) {
        if (!prefixIndex.has(prefix)) prefixIndex.set(prefix, []);
        prefixIndex.get(prefix)!.push(dbQ);
      }
    }

    let phaseMatched = 0;
    let phaseDiagrams = 0;

    for (const f of phaseFiles) {
      let exportData: any[];
      try {
        exportData = JSON.parse(fs.readFileSync(f, "utf-8"));
      } catch {
        continue;
      }

      for (const q of exportData) {
        totalScannedQuestions++;
        const rawQText = q.question || "";
        const rawOpts = q.all_options || {};

        const hasQFig = rawQText.includes("/static/diagrams/");
        const hasOptFig = Object.values(rawOpts).some((val: any) => typeof val === "string" && val.includes("/static/diagrams/"));

        if (!hasQFig && !hasOptFig) continue; // Skip text-only questions

        phaseDiagrams++;
        totalDiagramQuestions++;
        if (hasQFig) totalQuestionFigures++;
        if (hasOptFig) totalOptionFigures++;

        const normQ = normalizeText(rawQText);
        const prefixQ = normQ.slice(0, 40);

        // Try exact match
        let matches = normIndex.get(normQ) || [];

        // If no exact match, try prefix match
        if (matches.length === 0 && prefixQ.length >= 20) {
          matches = prefixIndex.get(prefixQ) || [];
        }

        // Narrow down by date & shift and year
        const qYear = parseInt(q.year, 10);
        const { dateStr, shiftStr } = extractDateAndShift(q.test_title || path.basename(f));

        let targetDbQ: any = null;

        if (matches.length === 1) {
          targetDbQ = matches[0];
        } else if (matches.length > 1) {
          // Find matching shift & date
          if (dateStr && shiftStr) {
            targetDbQ = matches.find(m => {
              const sLower = (m.shift || "").toLowerCase();
              return sLower.includes(dateStr) && sLower.includes(shiftStr);
            });
          }
          if (!targetDbQ && dateStr) {
            targetDbQ = matches.find(m => (m.shift || "").toLowerCase().includes(dateStr));
          }
          if (!targetDbQ && !isNaN(qYear)) {
            targetDbQ = matches.find(m => m.year === qYear);
          }
          if (!targetDbQ) {
            targetDbQ = matches[0];
          }
        }

        if (targetDbQ) {
          phaseMatched++;
          totalMatchedQuestions++;

          if (!isDryRun) {
            // Prepare clean data
            const cleanText = cleanDiagramPath(rawQText);
            const newImageUrls = Array.from(new Set([
              ...targetDbQ.imageUrls,
              ...extractDiagramUrls(rawQText)
            ]));

            const updateData: any = {};

            // Update text if question has diagram
            if (hasQFig && cleanText !== targetDbQ.text) {
              updateData.text = cleanText;
            }

            // Update imageUrls
            if (newImageUrls.length !== targetDbQ.imageUrls.length) {
              updateData.imageUrls = newImageUrls;
            }

            // Update options if options have diagrams
            if (hasOptFig) {
              if (rawOpts["A"]) updateData.optA = cleanDiagramPath(rawOpts["A"]);
              if (rawOpts["B"]) updateData.optB = cleanDiagramPath(rawOpts["B"]);
              if (rawOpts["C"]) updateData.optC = cleanDiagramPath(rawOpts["C"]);
              if (rawOpts["D"]) updateData.optD = cleanDiagramPath(rawOpts["D"]);
            }

            if (Object.keys(updateData).length > 0) {
              await prisma.question.update({
                where: { id: targetDbQ.id },
                data: updateData
              });
              totalUpdatedQuestions++;
              if (totalUpdatedQuestions % 50 === 0) {
                process.stdout.write(`\r   ⚡ Enriched ${totalUpdatedQuestions} questions in DB...`);
              }
            }
          }
        }
      }
    }

    console.log(`\n   ✅ Phase Complete: Matched ${phaseMatched} / ${phaseDiagrams} diagram questions.`);
  }

  console.log(`\n=======================================================`);
  console.log(`📊 MASTER ENRICHMENT SUMMARY:`);
  console.log(`   Total Questions Scanned:   ${totalScannedQuestions}`);
  console.log(`   Total Diagram Questions:   ${totalDiagramQuestions}`);
  console.log(`     - Question Figures:      ${totalQuestionFigures}`);
  console.log(`     - Option Figures:        ${totalOptionFigures}`);
  console.log(`   Total Matched with DB:     ${totalMatchedQuestions} (${((totalMatchedQuestions / (totalDiagramQuestions || 1)) * 100).toFixed(1)}%)`);
  if (!isDryRun) {
    console.log(`   Total DB Rows Enriched:    ${totalUpdatedQuestions}`);
  }
  console.log(`=======================================================`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
