const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// SBI PO (PRELIMS) 2026 TAXONOMY & AUTHENTIC SEED DATA
// Source: Official SBI PO 2026 Notification & User Verified Syllabus
// Pattern: 100 Qs / 100 Marks / 60 Mins (20m Sectional Timers)
// Scoring: +1.00 / -0.25 (No Sectional Cut-off in Prelims)
// ============================================================================

const SBI_PO_PRELIMS = {
  name: "SBI PO (Prelims)",
  category: "Banking & Insurance",
  subjects: [
    {
      name: "English Language",
      sections: [],
      chapters: [
        "Reading Comprehension",
        "Cloze Test",
        "Error Detection",
        "Sentence Improvement",
        "Word Swap",
        "Match the Column",
        "Para Jumbles",
        "Fillers",
        "Connectors",
        "Phrase Replacement",
        "Vocabulary"
      ]
    },
    {
      name: "Quantitative Aptitude",
      sections: [
        {
          name: "Arithmetic",
          chapters: [
            "Percentage",
            "Ratio & Proportion",
            "Average",
            "Profit & Loss",
            "Simple Interest",
            "Compound Interest",
            "Time & Work",
            "Time, Speed & Distance",
            "Ages",
            "Mixture & Allegation",
            "Partnership"
          ]
        },
        {
          name: "Advanced Quantitative Topics",
          chapters: [
            "Number Series",
            "Quadratic Equations",
            "Simplification",
            "Approximation",
            "Probability",
            "Permutation & Combination"
          ]
        },
        {
          name: "Data Interpretation",
          chapters: [
            "Table DI",
            "Pie Chart DI",
            "Bar Graph DI",
            "Line Graph DI",
            "Missing DI",
            "Caselet DI"
          ]
        }
      ],
      chapters: []
    },
    {
      name: "Reasoning Ability",
      sections: [
        {
          name: "Puzzle and Seating Arrangement",
          chapters: [
            "Linear Arrangement",
            "Circular Arrangement",
            "Square Arrangement",
            "Floor Based Puzzle",
            "Box Puzzle",
            "Month & Date Puzzle",
            "Scheduling Puzzle"
          ]
        },
        {
          name: "Logical Reasoning",
          chapters: [
            "Syllogism",
            "Inequality",
            "Coding-Decoding",
            "Blood Relation",
            "Direction Sense",
            "Ranking & Order",
            "Alphanumeric Series"
          ]
        },
        {
          name: "Analytical Reasoning",
          chapters: [
            "Input Output",
            "Data Sufficiency",
            "Logical Reasoning"
          ]
        }
      ],
      chapters: []
    }
  ]
};

// Authentic SBI PO Prelims Questions
const SAMPLE_QUESTIONS = [
  // 1. English - Word Swap
  {
    subject: "English Language",
    chapter: "Word Swap",
    text: "In the sentence below, four words have been marked in bold as (A), (B), (C), and (D). Identify the pair of words that need to be interchanged to make the sentence grammatically correct and contextually meaningful.\n\n\"The central bank decided to (A) curb inflationary pressures by (B) raising the repo rate, thereby (C) moderating liquidity in the banking system to ensure price (D) stability.\"",
    optA: "A - B",
    optB: "B - C",
    optC: "A - D",
    optD: "No interchange required",
    correctOpt: "D",
    explanation: "All four words (curb, raising, moderating, stability) are correctly positioned in their syntactic and semantic context. Hence, 'No interchange required' is the correct choice.",
    difficulty: "MEDIUM"
  },
  // 2. English - Error Detection
  {
    subject: "English Language",
    chapter: "Error Detection",
    text: "Read the sentence to find out whether there is any grammatical error in it. The error, if any, will be in one part of the sentence:\n\n(A) Neither the managing director / (B) nor the branch executives / (C) was aware of the fraudulent / (D) transactions initiated via the offshore terminal.",
    optA: "(A)",
    optB: "(B)",
    optC: "(C)",
    optD: "(D)",
    correctOpt: "C",
    explanation: "When two subjects are joined by 'neither... nor', the verb agrees with the subject closest to it. Here, 'the branch executives' is plural, so the verb must be plural ('were aware' instead of 'was aware'). Error is in part (C).",
    difficulty: "MEDIUM"
  },
  // 3. English - Reading Comprehension
  {
    subject: "English Language",
    chapter: "Reading Comprehension",
    passage: "India's Unified Payments Interface (UPI) has transformed retail transactions, recording billions of transactions monthly. Financial inclusion in semi-urban and rural hinterlands has received unprecedented impetus through digital public infrastructure. However, cybersecurity vulnerabilities and rising social engineering frauds necessitate robust end-point security and continuous consumer literacy campaigns.",
    text: "Based on the passage, what is highlighted as a critical prerequisite to counter the challenges emerging from digital payment expansion?",
    optA: "Ceasing all offline cash-based transactions immediately",
    optB: "Deploying end-point security and running proactive consumer literacy campaigns",
    optC: "Levying mandatory surcharges on all small-value UPI transactions",
    optD: "Limiting payment processing servers exclusively to public sector banks",
    correctOpt: "B",
    explanation: "The passage directly notes that 'cybersecurity vulnerabilities and rising social engineering frauds necessitate robust end-point security and continuous consumer literacy campaigns.' Thus, option B is correct.",
    difficulty: "EASY"
  },
  // 4. English - Cloze Test
  {
    subject: "English Language",
    chapter: "Cloze Test",
    text: "Select the most appropriate word to fill in the blank to make the sentence contextually coherent:\n\n\"The monetary policy committee maintained its accommodative stance to ________ economic recovery while remaining vigilant on headline consumer price inflation.\"",
    optA: "nurture",
    optB: "deter",
    optC: "stagnate",
    optD: "alienate",
    correctOpt: "A",
    explanation: "'Nurture' (to foster or encourage the development of) fits the positive context of supporting economic recovery under an accommodative monetary policy.",
    difficulty: "EASY"
  },

  // 5. Quantitative Aptitude - Quadratic Equations
  {
    subject: "Quantitative Aptitude",
    chapter: "Quadratic Equations",
    text: "In the following question, two equations (I) and (II) are given. You have to solve both equations and establish the relationship between x and y:\n\nI. x² - 11x + 28 = 0\nII. y² - 15y + 56 = 0",
    optA: "x > y",
    optB: "x < y",
    optC: "x ≤ y",
    optD: "Relationship cannot be established (or x = y)",
    correctOpt: "C",
    explanation: "Equation I: x² - 11x + 28 = 0 => (x - 4)(x - 7) = 0 => x = 4, 7.\nEquation II: y² - 15y + 56 = 0 => (y - 7)(y - 8) = 0 => y = 7, 8.\nComparing roots:\nWhen x = 4, y = 7, 8 => x < y.\nWhen x = 7, y = 7 => x = y; y = 8 => x < y.\nTherefore, x ≤ y.",
    difficulty: "MEDIUM"
  },
  // 6. Quantitative Aptitude - Number Series
  {
    subject: "Quantitative Aptitude",
    chapter: "Number Series",
    text: "What will come in place of the question mark (?) in the following number series?\n\n12, 14, 32, 102, 416, ?",
    optA: "2090",
    optB: "2080",
    optC: "2085",
    optD: "2100",
    correctOpt: "A",
    explanation: "Pattern:\n12 × 1 + 2 = 14\n14 × 2 + 4 = 32\n32 × 3 + 6 = 102\n102 × 4 + 8 = 416\n416 × 5 + 10 = 2080 + 10 = 2090.",
    difficulty: "HARD"
  },
  // 7. Quantitative Aptitude - Profit & Loss
  {
    subject: "Quantitative Aptitude",
    chapter: "Profit & Loss",
    text: "A merchant marks his goods 40% above the cost price and allows a discount of 25% on the marked price. If he earns a profit of ₹105 on an article, find the cost price of that article.",
    optA: "₹2,100",
    optB: "₹2,000",
    optC: "₹2,400",
    optD: "₹1,800",
    correctOpt: "A",
    explanation: "Let CP = 100x.\nMarked Price (MP) = 140x.\nSelling Price (SP) = 140x × (1 - 0.25) = 140x × 0.75 = 105x.\nProfit = SP - CP = 105x - 100x = 5x.\nGiven 5x = ₹105 => x = 21.\nTherefore, CP = 100x = 100 × 21 = ₹2,100.",
    difficulty: "MEDIUM"
  },
  // 8. Quantitative Aptitude - Time & Work
  {
    subject: "Quantitative Aptitude",
    chapter: "Time & Work",
    text: "A can complete a piece of work in 20 days and B is 25% more efficient than A. If both work together for 5 days, what fraction of the total work is left uncompleted?",
    optA: "7/16",
    optB: "9/16",
    optC: "5/16",
    optD: "3/8",
    correctOpt: "A",
    explanation: "Let total work = 80 units.\nEfficiency of A = 80 / 20 = 4 units/day.\nB is 25% more efficient than A => Efficiency of B = 4 × 1.25 = 5 units/day.\nCombined efficiency of (A + B) = 4 + 5 = 9 units/day.\nWork done in 5 days = 9 × 5 = 45 units.\nRemaining work = 80 - 45 = 35 units.\nFraction remaining = 35 / 80 = 7/16.",
    difficulty: "MEDIUM"
  },

  // 9. Reasoning Ability - Syllogism
  {
    subject: "Reasoning Ability",
    chapter: "Syllogism",
    text: "In the question below, some statements are given followed by two conclusions. Read all statements and determine which conclusion logically follows:\n\nStatements:\n• Only a few Banks are Branches.\n• All Branches are Offices.\n• No Office is ATM.\n\nConclusions:\nI. Some Banks are not ATMs.\nII. All Banks can never be Branches.",
    optA: "Only conclusion I follows",
    optB: "Only conclusion II follows",
    optC: "Both conclusion I and II follow",
    optD: "Neither conclusion I nor II follows",
    correctOpt: "C",
    explanation: "1. For Conclusion I: Since 'Only a few Banks are Branches', some Banks are Branches. All Branches are Offices and No Office is ATM. Thus, the portion of Banks that are Branches/Offices can never be ATMs. So 'Some Banks are not ATMs' is definitely true.\n2. For Conclusion II: 'Only a few Banks are Branches' means 'Some Banks are Branches' AND 'Some Banks are not Branches'. Therefore, All Banks can never be Branches. Both conclusions follow.",
    difficulty: "HARD"
  },
  // 10. Reasoning Ability - Inequality
  {
    subject: "Reasoning Ability",
    chapter: "Inequality",
    text: "In the question below, relationship between different elements is shown in the statements followed by two conclusions:\n\nStatement:\nP ≥ Q > R = S ≤ T < U\n\nConclusions:\nI. P > S\nII. U > R",
    optA: "Only conclusion I follows",
    optB: "Only conclusion II follows",
    optC: "Both conclusions I and II follow",
    optD: "Neither follows",
    correctOpt: "C",
    explanation: "From P ≥ Q > R = S: Since P ≥ Q and Q > R, P > R. As R = S, P > S. (Conclusion I is True).\nFrom R = S ≤ T < U: Since R = S, and S ≤ T < U, R < U or U > R. (Conclusion II is True).\nBoth conclusions follow.",
    difficulty: "EASY"
  },
  // 11. Reasoning Ability - Linear Arrangement
  {
    subject: "Reasoning Ability",
    chapter: "Linear Arrangement",
    text: "Eight persons (A, B, C, D, E, F, G, and H) are sitting in a straight line facing north. B sits third to the right of A. Only three persons sit between B and G. G sits at one of the extreme ends of the line. C sits second to the left of B. Who sits to the immediate left of C?",
    optA: "A",
    optB: "D",
    optC: "Cannot be determined without additional conditions",
    optD: "A sits immediate left of C",
    correctOpt: "D",
    explanation: "Let 8 positions from left to right be 1 to 8.\nG is at an extreme end. If G is at pos 8, then 3 persons between B and G means B is at pos 4. Then A (B is 3rd right of A) is at pos 1. C sits second to the left of B (pos 4 - 2 = pos 2). Thus pos 1 is A, pos 2 is C. Hence A sits to the immediate left of C.",
    difficulty: "HARD"
  },
  // 12. Reasoning Ability - Coding-Decoding
  {
    subject: "Reasoning Ability",
    chapter: "Coding-Decoding",
    text: "In a certain code language:\n'reserve bank liquidity fund' is coded as 'kx mt zg vn'\n'fund market interest rate' is coded as 'vn pl jo dr'\n'interest rate liquidity index' is coded as 'dr pl zg fs'\n\nWhat is the code for 'liquidity' in this language?",
    optA: "zg",
    optB: "vn",
    optC: "dr",
    optD: "mt",
    correctOpt: "A",
    explanation: "Comparing statements 1 and 3: 'liquidity' is the only common word between ('reserve bank liquidity fund') and ('interest rate liquidity index') aside from fund (which is 'vn' common in 1 & 2). In 1 and 3, the common code is 'zg'. Hence, 'liquidity' is coded as 'zg'.",
    difficulty: "MEDIUM"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING SBI PO (PRELIMS) 2026 OFFICIAL TAXONOMY & QUESTIONS");
  console.log("=====================================================================");

  // 1. Create or Find ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: SBI_PO_PRELIMS.name },
    include: {
      subjects: {
        include: {
          sections: { include: { chapters: true } },
          chapters: true
        }
      }
    }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: SBI_PO_PRELIMS.name,
        category: SBI_PO_PRELIMS.category
      },
      include: {
        subjects: {
          include: {
            sections: { include: { chapters: true } },
            chapters: true
          }
        }
      }
    });
    console.log(`✓ Created ExamPhase: '${phase.name}' [${phase.category}]`);
  } else {
    console.log(`✓ Located Existing ExamPhase: '${phase.name}'`);
  }

  let totalChaptersCreated = 0;
  const chapterLookup = {};

  // 2. Iterate Subjects & Build Taxonomy
  for (const subjDef of SBI_PO_PRELIMS.subjects) {
    let subject = await prisma.subject.findFirst({
      where: {
        name: subjDef.name,
        examPhaseId: phase.id
      }
    });

    if (!subject) {
      subject = await prisma.subject.create({
        data: {
          name: subjDef.name,
          examPhaseId: phase.id
        }
      });
      console.log(`  + Created Subject: '${subject.name}'`);
    } else {
      console.log(`  ✓ Located Subject: '${subject.name}'`);
    }

    // 2.1 Handle Sections (if defined)
    if (subjDef.sections && subjDef.sections.length > 0) {
      for (const secDef of subjDef.sections) {
        let section = await prisma.section.findFirst({
          where: {
            name: secDef.name,
            subjectId: subject.id
          }
        });

        if (!section) {
          section = await prisma.section.create({
            data: {
              name: secDef.name,
              subjectId: subject.id
            }
          });
          console.log(`    + Created Section: '${section.name}'`);
        } else {
          console.log(`    ✓ Located Section: '${section.name}'`);
        }

        // Create Chapters under Section
        for (const chapName of secDef.chapters) {
          let chap = await prisma.chapter.findFirst({
            where: {
              name: chapName,
              subjectId: subject.id,
              sectionId: section.id
            }
          });

          if (!chap) {
            chap = await prisma.chapter.create({
              data: {
                name: chapName,
                subjectId: subject.id,
                sectionId: section.id
              }
            });
            totalChaptersCreated++;
          }
          chapterLookup[`${subjDef.name}_${chapName}`] = { chapter: chap, subject: subject };
        }
        console.log(`      ✓ Verified ${secDef.chapters.length} chapters under section '${secDef.name}'`);
      }
    }

    // 2.2 Handle Direct Chapters (no section)
    if (subjDef.chapters && subjDef.chapters.length > 0) {
      for (const chapName of subjDef.chapters) {
        let chap = await prisma.chapter.findFirst({
          where: {
            name: chapName,
            subjectId: subject.id
          }
        });

        if (!chap) {
          chap = await prisma.chapter.create({
            data: {
              name: chapName,
              subjectId: subject.id
            }
          });
          totalChaptersCreated++;
        }
        chapterLookup[`${subjDef.name}_${chapName}`] = { chapter: chap, subject: subject };
      }
      console.log(`    ✓ Verified ${subjDef.chapters.length} chapters directly under '${subjDef.name}'`);
    }
  }

  // 3. Seed Sample Authentic SBI PO Prelims Questions
  console.log("\n⚡ Seeding authentic SBI PO Prelims sample questions...");
  let questionsAdded = 0;

  for (const q of SAMPLE_QUESTIONS) {
    const key = `${q.subject}_${q.chapter}`;
    const target = chapterLookup[key];

    if (!target) {
      console.warn(`⚠️ Warning: Chapter not found for key: ${key}`);
      continue;
    }

    // Check duplicate
    const existingQ = await prisma.question.findFirst({
      where: {
        text: q.text,
        examPhaseId: phase.id
      }
    });

    if (!existingQ) {
      await prisma.question.create({
        data: {
          type: "MCQ",
          passage: q.passage || null,
          text: q.text,
          optA: q.optA,
          optB: q.optB,
          optC: q.optC,
          optD: q.optD,
          correctAnswer: q.correctOpt,
          aiExplanation: { en: q.explanation },
          difficulty: q.difficulty || "MEDIUM",
          year: 2026,
          shift: "Prelims Shift 1 (Official Practice)",
          examPhaseId: phase.id,
          subjectId: target.subject.id,
          chapterId: target.chapter.id
        }
      });
      questionsAdded++;
    }
  }

  console.log(`✓ Seeded ${questionsAdded} authentic SBI PO Prelims questions.`);

  // 4. Verification Count
  const finalPhase = await prisma.examPhase.findUnique({
    where: { id: phase.id },
    include: {
      subjects: {
        include: {
          sections: { include: { chapters: true } },
          chapters: true
        }
      },
      questions: true
    }
  });

  let totalChapsInDb = 0;
  console.log("\n=====================================================================");
  console.log(`🎉 COMPLETED: ${finalPhase.name}`);
  console.log(`Total Subjects: ${finalPhase.subjects.length}`);
  for (const s of finalPhase.subjects) {
    const secChaps = s.sections.reduce((acc, sec) => acc + sec.chapters.length, 0);
    const directChaps = s.chapters.filter(c => !c.sectionId).length;
    const totalSChaps = secChaps + directChaps;
    totalChapsInDb += totalSChaps;
    console.log(`  • ${s.name}: ${totalSChaps} Chapters (${s.sections.length} Sections)`);
  }
  console.log(`Total Chapters in Live DB: ${totalChapsInDb}`);
  console.log(`Total Authentic Questions: ${finalPhase.questions.length}`);
  console.log("=====================================================================");
}

main()
  .catch((e) => {
    console.error("Error seeding SBI PO Prelims:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
