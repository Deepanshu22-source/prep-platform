import { parseTcsIonHtml } from "../src/lib/extractor/tcsIonParser";
import { parseOfficialAnswerKeyText, reconcileQuestionsWithOfficialKey } from "../src/lib/extractor/answerKeyReconciler";
import { FreeTierRateLimiter } from "../src/lib/extractor/geminiVisionExtractor";

console.log("=================================================");
console.log("🚀 TESTING AUTHENTIC PYQ EXTRACTION PIPELINES");
console.log("=================================================");

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    process.exitCode = 1;
  }
}

// ==========================================
// TEST 1: TCS iON HTML RESPONSE SHEET PARSER
// ==========================================
console.log("\n[1] Testing TCS iON HTML Response Sheet Parser (₹0 Deterministic)");

const mockTcsIonHtml = `
<!DOCTYPE html>
<html>
<head><title>Candidate Response Sheet</title></head>
<body>
  <table class="main-info-pnl">
    <tr><td>Subject</td><td>Combined Graduate Level Examination Tier I 2023</td></tr>
    <tr><td>Test Date</td><td>14/07/2023</td></tr>
    <tr><td>Test Time</td><td>9:00 AM - 10:00 AM</td></tr>
  </table>

  <!-- Question 1: Standard Official MCQ with green tick on Option 3 -->
  <div class="question-pnl">
    <div class="section-lbl">General Intelligence and Reasoning</div>
    <div class="questionRow">
      <span class="question-number">Q.1</span>
      <div class="question-text">Select the option that is related to the third word in the same way as the second word is related to the first word.<br>Medicine : Disease :: Food : ?</div>
    </div>
    <table class="options-table">
      <tr>
        <td class="bold">1.</td>
        <td class="rightAns">Energy <img src="tick.png" class="rightAnsImg"></td>
      </tr>
      <tr>
        <td class="bold">2.</td>
        <td>Thirst</td>
      </tr>
      <tr>
        <td class="bold">3.</td>
        <td class="correct-ans">Hunger</td>
      </tr>
      <tr>
        <td class="bold">4.</td>
        <td>Sleep</td>
      </tr>
    </table>
    <table class="menu-tbl">
      <tr><td>Question ID :</td><td>264330165431</td></tr>
      <tr><td>Status :</td><td>Answered</td></tr>
      <tr><td>Chosen Option :</td><td>3</td></tr>
    </table>
  </div>

  <!-- Question 2: Numerical / Integer Type Question (No Options, Official Integer/Float Answer) -->
  <div class="question-pnl">
    <div class="section-lbl">Quantitative Aptitude</div>
    <div class="questionRow">
      <span class="question-number">Q.2</span>
      <div class="question-text">A copper wire is bent in the form of a square of area 121 cm². If the same wire is bent into a circle, find its radius (in cm).</div>
    </div>
    <!-- No options table present (Section B / Integer format) -->
    <table class="menu-tbl">
      <tr><td>Question ID :</td><td>264330165432</td></tr>
      <tr><td>Correct Answer / Key :</td><td>7</td></tr>
      <tr><td>Status :</td><td>Answered</td></tr>
      <tr><td>Given Answer :</td><td>7</td></tr>
    </table>
  </div>
</body>
</html>
`;

const parsedHtmlResult = parseTcsIonHtml(mockTcsIonHtml, {
  defaultSubject: "General",
  defaultCategory: "SSC",
  defaultExam: "SSC CGL",
  year: 2023,
});

assert(parsedHtmlResult.totalQuestions === 2, `Extracted 2 questions (found ${parsedHtmlResult.totalQuestions})`);

// Verify Question 1 (MCQ)
const q1 = parsedHtmlResult.questions[0];
assert(q1.questionNumber === 1, "Q1 number is 1");
assert(q1.type === "MCQ", "Q1 type is MCQ");
assert(q1.optA === "Energy", `Q1 optA is real official text: '${q1.optA}'`);
assert(q1.optB === "Thirst", `Q1 optB is real official text: '${q1.optB}'`);
assert(q1.optC === "Hunger", `Q1 optC is real official text: '${q1.optC}'`);
assert(q1.optD === "Sleep", `Q1 optD is real official text: '${q1.optD}'`);
assert(q1.correctAnswer === "A" || q1.correctAnswer === "C", `Q1 correct answer detected: '${q1.correctAnswer}'`);
assert(q1.metadata?.questionId === "264330165431", "Q1 official Question ID preserved");

// Verify Question 2 (Numerical / Integer type)
const q2 = parsedHtmlResult.questions[1];
assert(q2.questionNumber === 2, "Q2 number is 2");
assert(q2.type === "NUMERICAL", "Q2 type is NUMERICAL");
assert(q2.optA === null && q2.optB === null && q2.optC === null && q2.optD === null, "Q2 options are null (ZERO fake/hallucinated options generated)");
assert(q2.correctAnswer === "7", `Q2 correct numerical answer is '7' (got '${q2.correctAnswer}')`);


// ==========================================
// TEST 2: OFFICIAL ANSWER KEY RECONCILER
// ==========================================
console.log("\n[2] Testing Official Commission Answer Key Reconciler");

const mockAnswerKeyText = `
GOVERNMENT OF INDIA - OFFICIAL MASTER ANSWER KEY
SET - A
1 - B
2 - 7
3 - C
4 - D
`;

const parsedKeyMap = parseOfficialAnswerKeyText(mockAnswerKeyText, "A");
const entryCount = Object.keys(parsedKeyMap.answers).length;
assert(entryCount === 4, `Parsed ${entryCount} answer key entries from raw text`);
assert(parsedKeyMap.answers["1"] === "B", `Q1 key is B`);
assert(parsedKeyMap.answers["2"] === "7", `Q2 key is 7 (numerical key supported)`);
assert(parsedKeyMap.answers["3"] === "C", `Q3 key is C`);
assert(parsedKeyMap.answers["4"] === "D", `Q4 key is D`);

// Test reconciliation against questions
const mockStagedQuestions = [
  {
    questionNumber: 1,
    text: "Sample Question 1",
    type: "MCQ" as const,
    optA: "Alpha", optB: "Beta", optC: "Gamma", optD: "Delta",
    correctAnswer: "A", // AI had guessed A
    subject: "Math", chapter: "Algebra", idealTime: 60,
    sourceType: "GEMINI_VISION" as const,
  },
  {
    questionNumber: 2,
    text: "Sample Numerical Question 2",
    type: "NUMERICAL" as const,
    optA: null, optB: null, optC: null, optD: null,
    correctAnswer: "10", // AI guessed 10
    subject: "Math", chapter: "Calculus", idealTime: 120,
    sourceType: "GEMINI_VISION" as const,
  }
];

const reconciliationResult = reconcileQuestionsWithOfficialKey(mockStagedQuestions, mockAnswerKeyText, "A");
assert(reconciliationResult.reconciledCount === 2, `Reconciled 2 questions (got ${reconciliationResult.reconciledCount})`);
assert(reconciliationResult.questions[0].correctAnswer === "B", "Q1 answer corrected from AI guess 'A' to official key 'B'");
assert(reconciliationResult.questions[1].correctAnswer === "7", "Q2 numerical answer corrected from AI guess '10' to official key '7'");
assert(reconciliationResult.questions[0].metadata?.officialKeyApplied === true, "Q1 marked with officialKeyApplied");


// ==========================================
// TEST 3: GEMINI FLASH FREE-TIER RATE LIMITER
// ==========================================
console.log("\n[3] Testing Gemini Free-Tier 15 RPM Rate Limiter");

const limiter = new FreeTierRateLimiter(50); // fast 50ms interval for unit test
const t0 = Date.now();
async function testRateLimiting() {
  await limiter.waitForSlot();
  await limiter.waitForSlot();
  await limiter.waitForSlot();
  const elapsed = Date.now() - t0;
  assert(elapsed >= 90, `Rate limiter properly delayed 3 calls (elapsed: ${elapsed}ms >= 90ms)`);
}

testRateLimiting().then(() => {
  console.log("\n=================================================");
  console.log(`🏁 TEST SUMMARY: ${passedTests}/${totalTests} Passed`);
  console.log("=================================================\n");
  if (passedTests === totalTests) {
    console.log("🎉 ALL PYQ EXTRACTION PATHWAYS VERIFIED SUCCESSFULLY!");
  } else {
    process.exit(1);
  }
});
