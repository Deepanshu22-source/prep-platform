import { prisma } from "../src/lib/prisma";

interface AuditIssue {
  id: string;
  exam: string;
  year: number | null;
  shift: string | null;
  issue: string;
}

async function auditQuestions() {
  console.log("=======================================================================");
  console.log("🔍 COMPREHENSIVE QUESTION FORMAT & INTEGRITY AUDIT");
  console.log("=======================================================================\n");

  const startTime = Date.now();
  const totalCount = await prisma.question.count();
  console.log(`📊 Total Database Questions to Audit: ${totalCount.toLocaleString()}`);

  const CHUNK_SIZE = 5000;
  let audited = 0;
  const issues: AuditIssue[] = [];

  let missingText = 0;
  let missingOptions = 0;
  let invalidCorrectAnswer = 0;
  let unclosedLatex = 0;
  let missingExplanation = 0;
  let invalidIdealTime = 0;
  let missingTaxonomy = 0;

  // Track counts per exam phase
  const examStats: Record<string, { total: number; clean: number; issues: number }> = {};

  for (let skip = 0; skip < totalCount; skip += CHUNK_SIZE) {
    const chunk = await prisma.question.findMany({
      skip,
      take: CHUNK_SIZE,
      include: {
        examPhase: { select: { name: true } },
        subject: { select: { name: true } },
        chapter: { select: { name: true } }
      }
    });

    for (const q of chunk) {
      audited++;
      const examName = q.examPhase?.name || "Unknown Exam";
      if (!examStats[examName]) {
        examStats[examName] = { total: 0, clean: 0, issues: 0 };
      }
      examStats[examName].total++;

      let hasIssue = false;

      // 1. Text check
      if (!q.text || q.text.trim().length === 0) {
        missingText++;
        hasIssue = true;
        issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: "Empty/Missing text" });
      }

      // 2. Options check for MCQs
      if (q.type === "MCQ") {
        if (!q.optA || !q.optB || !q.optC || !q.optD) {
          missingOptions++;
          hasIssue = true;
          issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: "Missing one or more MCQ options (A/B/C/D)" });
        }
      }

      // 3. Correct Answer check
      if (!q.correctAnswer || q.correctAnswer.trim().length === 0) {
        invalidCorrectAnswer++;
        hasIssue = true;
        issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: "Missing correctAnswer" });
      }

      // 4. LaTeX unclosed dollar signs check
      if (q.text) {
        // Count unescaped dollar signs
        const textWithoutEscapes = q.text.replace(/\\\$/g, "");
        const dollarCount = (textWithoutEscapes.match(/\$/g) || []).length;
        if (dollarCount % 2 !== 0) {
          unclosedLatex++;
          hasIssue = true;
          issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: `Unclosed LaTeX dollar signs (count: ${dollarCount})` });
        }
      }

      // 5. Explanation check
      if (!q.aiExplanation) {
        missingExplanation++;
        hasIssue = true;
        issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: "Missing aiExplanation" });
      }

      // 6. Ideal Time check
      if (!q.idealTime || q.idealTime <= 0) {
        invalidIdealTime++;
        hasIssue = true;
        issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: `Invalid idealTime (${q.idealTime})` });
      }

      // 7. Taxonomy link check
      if (!q.subjectId || !q.chapterId) {
        missingTaxonomy++;
        hasIssue = true;
        issues.push({ id: q.id, exam: examName, year: q.year, shift: q.shift, issue: "Missing Subject or Chapter foreign key" });
      }

      if (hasIssue) {
        examStats[examName].issues++;
      } else {
        examStats[examName].clean++;
      }
    }

    process.stdout.write(`\r⏳ Audited: ${audited} / ${totalCount} questions (${((audited / totalCount) * 100).toFixed(1)}%)...`);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n\n✅ AUDIT COMPLETE in ${duration}s!\n`);

  console.log("=======================================================================");
  console.log("📋 AUDIT SUMMARY BY METRIC");
  console.log("=======================================================================");
  console.log(`• Empty / Missing Text       : ${missingText === 0 ? "✅ 0 (Flawless)" : `❌ ${missingText}`}`);
  console.log(`• Missing MCQ Options (A-D)  : ${missingOptions === 0 ? "✅ 0 (Flawless)" : `❌ ${missingOptions}`}`);
  console.log(`• Invalid / Missing Answers  : ${invalidCorrectAnswer === 0 ? "✅ 0 (Flawless)" : `❌ ${invalidCorrectAnswer}`}`);
  console.log(`• Unclosed LaTeX Math Tags   : ${unclosedLatex === 0 ? "✅ 0 (Flawless)" : `❌ ${unclosedLatex}`}`);
  console.log(`• Missing AI Explanations    : ${missingExplanation === 0 ? "✅ 0 (Flawless)" : `⚠️ ${missingExplanation}`}`);
  console.log(`• Invalid Ideal Times        : ${invalidIdealTime === 0 ? "✅ 0 (Flawless)" : `❌ ${invalidIdealTime}`}`);
  console.log(`• Missing Chapter Taxonomy   : ${missingTaxonomy === 0 ? "✅ 0 (Flawless)" : `❌ ${missingTaxonomy}`}`);
  console.log("-----------------------------------------------------------------------");

  console.log("\n=======================================================================");
  console.log("🏛️ AUDIT BREAKDOWN BY EXAM PHASE");
  console.log("=======================================================================");
  for (const [exam, stat] of Object.entries(examStats)) {
    const healthPercent = ((stat.clean / stat.total) * 100).toFixed(1);
    const badge = stat.issues === 0 ? "🟢 100% HEALTHY" : `🟡 ${healthPercent}% Valid`;
    console.log(`• ${exam.padEnd(35)} : ${stat.total.toLocaleString().padStart(6)} Qs | Clean: ${stat.clean.toLocaleString().padStart(6)} | Issues: ${stat.issues} (${badge})`);
  }

  if (issues.length > 0) {
    console.log("\n=======================================================================");
    console.log(`⚠️ DETECTED ISSUES (${issues.length} total, showing first 10):`);
    console.log("=======================================================================");
    issues.slice(0, 10).forEach((iss, idx) => {
      console.log(`${idx + 1}. [${iss.exam}] (${iss.year} • ${iss.shift}) Q-ID: ${iss.id} -> ${iss.issue}`);
    });
  } else {
    console.log("\n🎉 PERFECT SCORE! 100% of questions in the database meet strict formatting requirements!");
  }
}

auditQuestions()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("FATAL ERROR in audit:", e);
    process.exit(1);
  });
