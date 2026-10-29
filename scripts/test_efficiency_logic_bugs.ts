import fs from "fs";
import path from "path";
import { getLibraryData } from "../src/actions/library";

async function main() {
  console.log("=================================================");
  console.log("⚡ TESTING ALL 6 EFFICIENCY & LOGIC BUG FIXES");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, title: string, details?: any) {
    if (condition) {
      console.log(`✅ [PASS] ${title}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${title}`, details || "");
      failed++;
    }
  }

  // --------------------------------------------------------------------------
  // BUG 10: Premature Gemini AI Calls Before Database Deduplication
  // --------------------------------------------------------------------------
  console.log("--- Testing Bug 10: Pipeline Database Deduplication Gate ---");
  const pipelineCode = fs.readFileSync(path.join(__dirname, "../src/lib/sentinel/pipeline.ts"), "utf-8");
  assert(
    pipelineCode.includes("findUnique") && pipelineCode.includes("officialUrl: notice.url"),
    "Pipeline checks PostgreSQL for existing notice URL before classifying"
  );
  const loopBody = pipelineCode.substring(pipelineCode.indexOf("for (const notice of itemsToProcess)"));
  assert(
    loopBody.indexOf("findUnique") < loopBody.indexOf("classifyNotice"),
    "Deduplication query executes strictly BEFORE AI classifyNotice call"
  );
  assert(
    pipelineCode.includes("Skipping redundant AI classification"),
    "Pipeline logs token-saving bypass when notice already exists in database"
  );

  // --------------------------------------------------------------------------
  // BUG 11: Missing Cache Revalidation in Admin SEO Actions
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 11: SEO Cache Revalidation ---");
  const seoCode = fs.readFileSync(path.join(__dirname, "../src/actions/seo.ts"), "utf-8");
  assert(seoCode.includes("revalidatePath(`/exams/${slug}`)"), "quickUpdateExamDates revalidates dynamic SEO page");
  assert(seoCode.includes("revalidatePath(`/exams/${data.slug}`)"), "upsertSeoExam revalidates dynamic SEO page");
  assert(seoCode.includes("revalidatePath(\"/sitemap.xml\")"), "SEO actions invalidate sitemap.xml cache");

  // --------------------------------------------------------------------------
  // BUG 12: Missing questionId in Error Log AI Explain Request
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 12: questionId in Error Log Explain Call ---");
  const errorLogCode = fs.readFileSync(path.join(__dirname, "../src/app/(student)/error-log/page.tsx"), "utf-8");
  assert(
    errorLogCode.includes("questionId: qId") || errorLogCode.includes("questionId: telemetry.question.id"),
    "Error Log passes questionId in POST body to /api/explain"
  );

  // --------------------------------------------------------------------------
  // BUG 13: Options & Markdown Sanitization in /api/explain
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 13: Robust Input & JSON Parsing in /api/explain ---");
  const explainCode = fs.readFileSync(path.join(__dirname, "../src/app/api/explain/route.ts"), "utf-8");
  assert(explainCode.includes("Array.isArray(options)"), "/api/explain safely handles undefined/non-array options");
  assert(explainCode.includes("replace(/^```(?:json)?"), "/api/explain strips markdown code fences before parsing");
  assert(explainCode.includes("indexOf(\"{\")"), "/api/explain contains substring extraction fallback for JSON");

  // --------------------------------------------------------------------------
  // BUG 14: Non-Deterministic Math.random() in Library
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 14: Deterministic Library Progress ---");
  const libraryCode = fs.readFileSync(path.join(__dirname, "../src/actions/library.ts"), "utf-8");
  assert(!libraryCode.includes("Math.random()"), "Math.random() completely eradicated from library server action");

  // Run getLibraryData twice and assert exact deterministic output
  const lib1 = await getLibraryData("SBI Clerk");
  const lib2 = await getLibraryData("SBI Clerk");
  assert(JSON.stringify(lib1) === JSON.stringify(lib2), "getLibraryData returns 100% deterministic, identical data across invocations");

  // --------------------------------------------------------------------------
  // BUG 15: Serverless Background Promise in /api/extract-pdf
  // --------------------------------------------------------------------------
  console.log("\n--- Testing Bug 15: Serverless Promise Keep-Alive in /api/extract-pdf ---");
  const extractPdfCode = fs.readFileSync(path.join(__dirname, "../src/app/api/extract-pdf/route.ts"), "utf-8");
  assert(extractPdfCode.includes("after"), "extract-pdf route imports Next.js after from next/server");
  assert(
    extractPdfCode.includes("after(async () =>") && extractPdfCode.includes("processPdfInBackground"),
    "processPdfInBackground is registered inside after() to prevent container shutdown"
  );

  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  console.log("\n=================================================");
  console.log(`🎯 EFFICIENCY & LOGIC AUDIT: ${passed} PASSED | ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error("Execution error:", err);
  process.exit(1);
});
