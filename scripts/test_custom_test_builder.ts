import { prisma } from "../src/lib/prisma";
import {
  getCustomTestTaxonomyAction,
  generateCustomExamAction
} from "../src/actions/customTest";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

async function runCustomTestBuilderTests() {
  console.log("==========================================================================");
  console.log("📌 PHASE 5 KILLER FEATURE: MARKS APP-STYLE CUSTOM TEST BUILDER TEST SUITE");
  console.log("==========================================================================\n");

  let createdExamPhaseId = "";
  let createdSubjectId = "";
  let createdChapter1Id = "";
  let createdChapter2Id = "";
  const createdQuestionIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // STEP 1: SETUP TEST FIXTURES
    // -------------------------------------------------------------------------
    console.log("Step 1: Setting up isolated test exam, subjects, chapters, and multi-year questions...");
    
    const timestamp = Date.now();
    const testExamName = `Test Exam Custom ${timestamp}`;

    const examPhase = await prisma.examPhase.create({
      data: {
        name: testExamName,
        category: "MOCK_TEST"
      }
    });
    createdExamPhaseId = examPhase.id;
    assert(Boolean(createdExamPhaseId), `Created test exam phase: ${testExamName} (${createdExamPhaseId})`);

    const subject = await prisma.subject.create({
      data: {
        name: `Quantitative Aptitude ${timestamp}`,
        examPhaseId: examPhase.id
      }
    });
    createdSubjectId = subject.id;

    const chapter1 = await prisma.chapter.create({
      data: {
        name: `Percentage & Profit Loss ${timestamp}`,
        subjectId: subject.id
      }
    });
    createdChapter1Id = chapter1.id;

    const chapter2 = await prisma.chapter.create({
      data: {
        name: `Time, Speed & Distance ${timestamp}`,
        subjectId: subject.id
      }
    });
    createdChapter2Id = chapter2.id;

    // Seed questions with varying difficulties and years
    // Chapter 1: 4 questions (Years 2022, 2023, 2024; Difficulties EASY, MEDIUM, HARD)
    const qData = [
      {
        text: `Q1: Profit calculation problem 2024`,
        optA: "10%", optB: "20%", optC: "30%", optD: "40%",
        correctAnswer: "B",
        difficulty: "EASY" as const,
        year: 2024,
        chapterId: chapter1.id
      },
      {
        text: `Q2: Percentage discount problem 2023`,
        optA: "15%", optB: "25%", optC: "35%", optD: "45%",
        correctAnswer: "A",
        difficulty: "MEDIUM" as const,
        year: 2023,
        chapterId: chapter1.id
      },
      {
        text: `Q3: Successive discount problem 2023`,
        optA: "28%", optB: "30%", optC: "32%", optD: "34%",
        correctAnswer: "C",
        difficulty: "MEDIUM" as const,
        year: 2023,
        chapterId: chapter1.id
      },
      {
        text: `Q4: Advanced loss margin problem 2022`,
        optA: "12.5%", optB: "16.66%", optC: "20%", optD: "25%",
        correctAnswer: "D",
        difficulty: "HARD" as const,
        year: 2022,
        chapterId: chapter1.id
      },
      // Chapter 2: 3 questions (Years 2023, 2024; Difficulties MEDIUM, HARD)
      {
        text: `Q5: Relative speed train problem 2024`,
        optA: "60 km/h", optB: "72 km/h", optC: "90 km/h", optD: "108 km/h",
        correctAnswer: "B",
        difficulty: "MEDIUM" as const,
        year: 2024,
        chapterId: chapter2.id
      },
      {
        text: `Q6: Circular track race problem 2024`,
        optA: "120s", optB: "240s", optC: "360s", optD: "480s",
        correctAnswer: "A",
        difficulty: "HARD" as const,
        year: 2024,
        chapterId: chapter2.id
      },
      {
        text: `Q7: Upstream downstream boat problem 2023`,
        optA: "4 km/h", optB: "6 km/h", optC: "8 km/h", optD: "10 km/h",
        correctAnswer: "C",
        difficulty: "MEDIUM" as const,
        year: 2023,
        chapterId: chapter2.id
      }
    ];

    for (const q of qData) {
      const created = await prisma.question.create({
        data: {
          text: q.text,
          optA: q.optA,
          optB: q.optB,
          optC: q.optC,
          optD: q.optD,
          correctAnswer: q.correctAnswer,
          difficulty: q.difficulty,
          year: q.year,
          chapterId: q.chapterId,
          subjectId: subject.id,
          examPhaseId: examPhase.id,
          idealTime: 60
        }
      });
      createdQuestionIds.push(created.id);
    }
    assert(createdQuestionIds.length === 7, `Seeded 7 mock questions across 2 chapters, 3 years, and 3 difficulty tiers`);

    // -------------------------------------------------------------------------
    // STEP 2: TEST TAXONOMY ACTION
    // -------------------------------------------------------------------------
    console.log("\nStep 2: Testing getCustomTestTaxonomyAction...");
    const taxonomyRes = await getCustomTestTaxonomyAction(testExamName);
    assert(taxonomyRes.success === true, "Taxonomy action returned success: true");
    assert(taxonomyRes.availableExams.length >= 1, `Taxonomy returned ${taxonomyRes.availableExams.length} available exams`);
    assert(taxonomyRes.currentExam?.name === testExamName, `Resolved current exam to ${testExamName}`);
    assert(taxonomyRes.subjects.length >= 1, `Subject hierarchy found (${taxonomyRes.subjects.length} subjects)`);
    
    const targetSubject = taxonomyRes.subjects.find(s => s.id === createdSubjectId);
    assert(Boolean(targetSubject), "Target subject resolved in taxonomy hierarchy");
    assert(targetSubject?.chapters.length === 2, `Subject has exactly 2 chapters`);
    
    const c1 = targetSubject?.chapters.find(c => c.id === createdChapter1Id);
    const c2 = targetSubject?.chapters.find(c => c.id === createdChapter2Id);
    assert(c1?.questionCount === 4, `Chapter 1 accurately reported 4 questions (got ${c1?.questionCount})`);
    assert(c2?.questionCount === 3, `Chapter 2 accurately reported 3 questions (got ${c2?.questionCount})`);

    // Verify available years
    assert(taxonomyRes.availableYears.includes(2024), "Available years contains 2024");
    assert(taxonomyRes.availableYears.includes(2023), "Available years contains 2023");
    assert(taxonomyRes.availableYears.includes(2022), "Available years contains 2022");

    // Verify difficulty counts
    assert(taxonomyRes.difficultyCounts.EASY === 1, `Difficulty EASY count = 1 (got ${taxonomyRes.difficultyCounts.EASY})`);
    assert(taxonomyRes.difficultyCounts.MEDIUM === 4, `Difficulty MEDIUM count = 4 (got ${taxonomyRes.difficultyCounts.MEDIUM})`);
    assert(taxonomyRes.difficultyCounts.HARD === 2, `Difficulty HARD count = 2 (got ${taxonomyRes.difficultyCounts.HARD})`);
    assert(taxonomyRes.difficultyCounts.ALL === 7, `Difficulty ALL count = 7 (got ${taxonomyRes.difficultyCounts.ALL})`);

    // -------------------------------------------------------------------------
    // STEP 3: TEST GENERATE CUSTOM EXAM - SINGLE CHAPTER FILTER
    // -------------------------------------------------------------------------
    console.log("\nStep 3: Testing single chapter filtering...");
    const singleChapRes = await generateCustomExamAction({
      examPhaseName: testExamName,
      chapterIds: [createdChapter1Id],
      questionCount: 10,
      mode: "exam"
    });

    assert(singleChapRes.success === true, "Single chapter generation succeeded");
    assert(singleChapRes.questions.length === 4, `Returned all 4 questions belonging to Chapter 1`);
    assert(singleChapRes.questions.every((q: any) => q.chapterId === createdChapter1Id), "All returned questions belong strictly to Chapter 1");
    assert(singleChapRes.examName.startsWith("Custom Mock:"), `Exam title starts with 'Custom Mock:' (got: ${singleChapRes.examName})`);

    // -------------------------------------------------------------------------
    // STEP 4: TEST MULTI-CHAPTER SELECTION
    // -------------------------------------------------------------------------
    console.log("\nStep 4: Testing multi-chapter combination...");
    const multiChapRes = await generateCustomExamAction({
      examPhaseName: testExamName,
      chapterIds: [createdChapter1Id, createdChapter2Id],
      questionCount: 10,
      mode: "drill"
    });

    assert(multiChapRes.success === true, "Multi-chapter generation succeeded");
    assert(multiChapRes.questions.length === 7, `Returned all 7 questions across both chapters`);
    assert(multiChapRes.mode === "drill", "Preserved drill mode property");
    assert(multiChapRes.examName.startsWith("Custom Drill:"), `Exam title starts with 'Custom Drill:' (got: ${multiChapRes.examName})`);

    // -------------------------------------------------------------------------
    // STEP 5: TEST YEAR FILTERING
    // -------------------------------------------------------------------------
    console.log("\nStep 5: Testing PYQ year filtering...");
    const year2024Res = await generateCustomExamAction({
      examPhaseName: testExamName,
      years: [2024],
      questionCount: 10,
      mode: "exam"
    });

    assert(year2024Res.success === true, "Year-filtered generation succeeded");
    assert(year2024Res.questions.length === 3, `Returned exactly 3 questions from PYQ year 2024 (got ${year2024Res.questions.length})`);
    assert(year2024Res.questions.every((q: any) => q.year === 2024), "All returned questions have year === 2024");

    const multiYearRes = await generateCustomExamAction({
      examPhaseName: testExamName,
      years: [2022, 2023],
      questionCount: 10,
      mode: "exam"
    });
    assert(multiYearRes.questions.length === 4, `Returned exactly 4 questions for 2022 + 2023 (got ${multiYearRes.questions.length})`);
    assert(multiYearRes.questions.every((q: any) => q.year === 2022 || q.year === 2023), "All returned questions belong to 2022 or 2023");

    // -------------------------------------------------------------------------
    // STEP 6: TEST DIFFICULTY TIER FILTERING
    // -------------------------------------------------------------------------
    console.log("\nStep 6: Testing difficulty tier filtering...");
    const hardRes = await generateCustomExamAction({
      examPhaseName: testExamName,
      difficulty: "HARD",
      questionCount: 10,
      mode: "drill"
    });

    assert(hardRes.success === true, "Difficulty-filtered generation succeeded");
    assert(hardRes.questions.length === 2, `Returned exactly 2 HARD questions (got ${hardRes.questions.length})`);
    assert(hardRes.questions.every((q: any) => q.difficulty === "HARD"), "All questions have difficulty === 'HARD'");

    // -------------------------------------------------------------------------
    // STEP 7: TEST QUESTION COUNT CAPPING
    // -------------------------------------------------------------------------
    console.log("\nStep 7: Testing question count capping...");
    const cappedRes = await generateCustomExamAction({
      examPhaseName: testExamName,
      questionCount: 5,
      mode: "exam"
    });

    assert(cappedRes.success === true, "Capped test generation succeeded");
    assert(cappedRes.questions.length === 5, `Strictly capped at 5 questions (got ${cappedRes.questions.length})`);

    // -------------------------------------------------------------------------
    // STEP 8: TEST ERROR & BOUNDARY CASES
    // -------------------------------------------------------------------------
    console.log("\nStep 8: Testing error handling and boundary conditions...");
    const emptyExamRes = await generateCustomExamAction({
      examPhaseName: "Non Existent Phantom Exam 99999",
      questionCount: 10
    });
    assert(emptyExamRes.success === false, "Handles non-existent exam name with success: false");
    assert(Boolean(emptyExamRes.error), `Returned informative error: ${emptyExamRes.error}`);

    console.log("\n🎉 ALL 24 CUSTOM TEST BUILDER TESTS PASSED WITH 100% SUCCESS!");

  } finally {
    // CLEANUP
    console.log("\nCleaning up test fixtures...");
    if (createdQuestionIds.length > 0) {
      await prisma.question.deleteMany({ where: { id: { in: createdQuestionIds } } });
    }
    if (createdChapter1Id || createdChapter2Id) {
      await prisma.chapter.deleteMany({ where: { id: { in: [createdChapter1Id, createdChapter2Id].filter(Boolean) } } });
    }
    if (createdSubjectId) {
      await prisma.subject.deleteMany({ where: { id: createdSubjectId } });
    }
    if (createdExamPhaseId) {
      await prisma.examPhase.deleteMany({ where: { id: createdExamPhaseId } });
    }
    console.log("Cleanup completed.");
  }
}

runCustomTestBuilderTests()
  .then(() => process.exit(0))
  .catch(err => {
    console.error("Test execution fatal error:", err);
    process.exit(1);
  });
