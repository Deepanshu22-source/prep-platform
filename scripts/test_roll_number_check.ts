// ============================================================================
// FILE: scripts/test_roll_number_check.ts
// PURPOSE: Automated test verification for Subphase 3.3
//          - Roll number text extraction & pattern parsing
//          - Leading-zero tolerance search
//          - Database indexing & server action qualification check
//          - Telegram & WhatsApp deep link generation
// ============================================================================

import { prisma } from "../src/lib/prisma";
import {
  extractRollNumbersFromText,
  searchRollNumberInIndex,
  searchRollNumberInExamUpdate
} from "../src/lib/sentinel/roll-number-indexer";
import { formatTelegramBroadcastMessage } from "../src/lib/sentinel/telegram-formatter";
import { formatWhatsAppBroadcastMessage } from "../src/lib/sentinel/whatsapp-formatter";
import { checkRollNumberAction } from "../src/actions/examUpdates";
import { Prisma, ExamUpdate, UpdateType } from "@prisma/client";

async function runRollNumberTests() {
  console.log("================================================================================");
  console.log("🧪 SUBPHASE 3.3 TEST SUITE: ROLL NUMBER INDEXER & INSTANT QUALIFICATION MICRO-APP");
  console.log("================================================================================\n");

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    totalTests++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      if (details) console.error(`     ↳ Details: ${details}`);
    }
  }

  // --------------------------------------------------------------------------
  // TEST 1: Extraction from UPSC-style tabular candidate circular
  // --------------------------------------------------------------------------
  console.log("TEST 1: Roll Number Extraction Parser");
  const samplePdfText = `
    UNION PUBLIC SERVICE COMMISSION
    COMBINED DEFENCE SERVICES EXAMINATION (II), 2024
    LIST OF QUALIFIED CANDIDATES IN ORDER OF MERIT / ROLL NUMBER

    S.NO.   ROLL NO.    NAME OF CANDIDATE             COMMUNITY
    1       0812345     ANIL KUMAR SHARMA             EWS
    2       0812346     PRIYA NAIR                   UR
    3       0812347     ROHIT VERMA                  OBC
    4       0812348     VIKRAM SINGH RATHORE         UR
    5       0812349     SNEHA PATEL                  SC

    THE CANDIDATURE OF THESE 5 CANDIDATES IS PROVISIONAL.
    DATE OF EXAMINATION: 20240901. CIRCULAR NO. 45/2024.
  `;

  const index = extractRollNumbersFromText(samplePdfText, "UPSC CDS (II) 2024");
  assert(index.totalRollNumbers >= 5, "Extracted candidate roll numbers from PDF text", `Found: ${index.totalRollNumbers}`);
  assert(index.hasNameMapping === true, "Identified candidate names mapping");
  assert(index.rollNumbers.includes("0812345"), "Contains roll 0812345");
  assert(index.rollNumbers.includes("0812349"), "Contains roll 0812349");

  const anilRecord = index.candidates?.find((c) => c.rollNumber === "0812345");
  assert(anilRecord?.name === "ANIL KUMAR SHARMA", "Extracted name ANIL KUMAR SHARMA for 0812345");
  assert(anilRecord?.category === "EWS", "Extracted category EWS for 0812345");

  // --------------------------------------------------------------------------
  // TEST 2: Leading zero tolerance & search algorithm
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: Leading Zero Tolerance & Qualification Search");
  // Test exact match
  const resExact = searchRollNumberInIndex("0812345", index);
  assert(resExact.isQualified === true, "Exact match '0812345' returns isQualified = true");
  assert(resExact.candidateName === "ANIL KUMAR SHARMA", "Returns candidate name on exact match");
  assert(resExact.category === "EWS", "Returns candidate category on exact match");
  assert(resExact.celebrationMessage.includes("Congratulations"), "Returns celebratory message on qualified");

  // Test unpadded roll number (user enters 812345 without leading zero)
  const resUnpadded = searchRollNumberInIndex("812345", index);
  assert(resUnpadded.isQualified === true, "Tolerance match '812345' correctly matches '0812345'");
  assert(resUnpadded.candidateName === "ANIL KUMAR SHARMA", "Returns candidate name on unpadded match");

  // Test non-shortlisted candidate
  const resFailed = searchRollNumberInIndex("9999999", index);
  assert(resFailed.isQualified === false, "Unknown roll '9999999' returns isQualified = false");
  assert(resFailed.adviceMessage.includes("Don't be disheartened"), "Returns encouragement advice for unqualified");

  // --------------------------------------------------------------------------
  // TEST 3: Telegram & WhatsApp Micro-App Link Inclusion
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: Telegram & WhatsApp Micro-App Link Generation");
  // Create mock ExamUpdate
  const mockResultUpdate = {
    id: "test-update-result-123",
    slug: "upsc-cds-2024-final-result",
    examName: "UPSC CDS (II) 2024",
    title: "Final Result Declared for CDS II 2024",
    sourcePortal: "upsc.gov.in",
    officialUrl: "https://upsc.gov.in/cds-res.pdf",
    cloudMirrorUrl: "https://supabase.co/storage/v1/object/public/exam-circulars/cds-res.pdf",
    category: "Defence Exams",
    updateType: "RESULT" as UpdateType,
    importance: "CRITICAL" as const,
    summaryEn: "Final merit list declared with 5 shortlisted candidates.",
    summaryHi: "5 चयनित उम्मीदवारों के साथ अंतिम मेरिट सूची घोषित की गई।",
    pdfHash: "testhash123",
    pdfMetadata: {
      rollNumbers: index,
      cutoffs: {
        hasCutoffData: true,
        categories: [{ category: "UR", cutoffMarks: "145" }]
      }
    },
    publishedAt: new Date(),
    detectedAt: new Date(),
    isArchived: false,
    examPhaseId: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // Test Telegram formatting
  const telegramPost = formatTelegramBroadcastMessage(mockResultUpdate as unknown as ExamUpdate, {
    appUrl: "https://prepplatform.in"
  });

  const allButtons = telegramPost.inlineKeyboard.inline_keyboard.flat();
  const checkBtn = allButtons.find((btn) => btn.text.includes("Check Roll Number"));
  assert(!!checkBtn, "Telegram post contains 'Check Roll Number' inline keyboard button");
  assert(
    checkBtn?.url === "https://prepplatform.in/updates/test-update-result-123/check",
    `Telegram button links directly to check micro-app (${checkBtn?.url})`
  );

  // Test WhatsApp formatting
  const whatsappMsg = formatWhatsAppBroadcastMessage(mockResultUpdate as unknown as ExamUpdate, {
    appUrl: "https://prepplatform.in"
  });

  assert(
    whatsappMsg.includes("Instant Roll Number Check (No PDF Download Needed)"),
    "WhatsApp message contains dedicated Instant Roll Number Check section"
  );
  assert(
    whatsappMsg.includes("https://prepplatform.in/updates/test-update-result-123/check"),
    "WhatsApp message includes micro-app URL"
  );

  // --------------------------------------------------------------------------
  // TEST 4: Database Index Persistence & Server Action Lookup
  // --------------------------------------------------------------------------
  console.log("\nTEST 4: Database Persistence & checkRollNumberAction");
  
  // Find or create test record in Supabase
  let dbRecord = await prisma.examUpdate.findFirst({
    where: { updateType: "RESULT" }
  });

  if (!dbRecord) {
    dbRecord = await prisma.examUpdate.create({
      data: {
        examName: "UPSC CDS (II) 2024",
        title: "UPSC CDS (II) 2024 Final Result & Merit List",
        sourcePortal: "upsc.gov.in",
        officialUrl: "https://upsc.gov.in/test.pdf",
        category: "Defence Exams",
        updateType: "RESULT",
        importance: "CRITICAL",
        summaryEn: "Merit list published for qualified candidates.",
        pdfMetadata: {
          rollNumbers: index as unknown as Prisma.InputJsonValue
        } as unknown as Prisma.InputJsonValue
      }
    });
  } else {
    // Update existing record with the roll number index
    dbRecord = await prisma.examUpdate.update({
      where: { id: dbRecord.id },
      data: {
        pdfMetadata: {
          ...((dbRecord.pdfMetadata as Record<string, unknown>) || {}),
          rollNumbers: index as unknown as Prisma.InputJsonValue
        } as unknown as Prisma.InputJsonValue
      }
    });
  }

  // Test searchRollNumberInExamUpdate directly on db record
  const searchDirect = searchRollNumberInExamUpdate("0812346", dbRecord);
  assert(searchDirect.isQualified === true, "searchRollNumberInExamUpdate finds roll '0812346'");
  assert(searchDirect.candidateName === "PRIYA NAIR", "Identified candidate name PRIYA NAIR");

  // Test checkRollNumberAction Server Action
  const actionRes = await checkRollNumberAction(dbRecord.id, "0812347");
  assert(actionRes.success === true, "checkRollNumberAction returned success: true");
  assert(actionRes.result?.isQualified === true, "checkRollNumberAction confirms qualification for '0812347'");
  assert(actionRes.result?.candidateName === "ROHIT VERMA", "Server action returned candidate name ROHIT VERMA");

  // Test Server Action with unpadded roll number
  const actionResUnpadded = await checkRollNumberAction(dbRecord.id, "812347");
  assert(actionResUnpadded.result?.isQualified === true, "checkRollNumberAction tolerates missing leading zeros");

  // Test Server Action with invalid roll number
  const actionResFailed = await checkRollNumberAction(dbRecord.id, "0000000");
  assert(actionResFailed.result?.isQualified === false, "checkRollNumberAction correctly returns not qualified");

  console.log("\n================================================================================");
  console.log(`🏁 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("================================================================================");

  if (passedTests === totalTests) {
    console.log("🎉 ALL SUBPHASE 3.3 TESTS PASSED PERFECTLY!\n");
  } else {
    throw new Error(`Test suite failed: ${totalTests - passedTests} failures.`);
  }
}

runRollNumberTests()
  .catch((err) => {
    console.error("Test execution failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
