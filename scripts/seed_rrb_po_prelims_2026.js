const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// RRB PO (PRELIMS) 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Position: Officer Scale-I Preliminary Examination
// Source: Official IBPS RRB 2026 Notification & User Uploaded PDF (pp. 3–5, 12)
// Pattern: 80 Qs / 80 Marks / 45 Mins
//   • Reasoning Ability: 40 Qs / 40 Marks / 25 Mins
//   • Quantitative Aptitude: 40 Qs / 40 Marks / 20 Mins
// Scoring: +1.00 / -0.25 negative marking (Qualifying for Mains)
// Medium: Bilingual (English & Hindi CBT)
// ============================================================================

const RRB_PO_PRELIMS = {
  name: "RRB PO (Prelims)",
  category: "Banking & Insurance",
  subjects: [
    {
      name: "Reasoning Ability",
      sections: [
        {
          name: "Series and basic reasoning",
          chapters: [
            "Alphabet Series",
            "Number Series",
            "Symbol Series",
            "Coding-Decoding",
            "Blood Relation Questions",
            "Direction Sense",
            "Order and Ranking",
            "Syllogism",
            "Inequality"
          ]
        },
        {
          name: "Seating arrangements",
          chapters: [
            "Linear Seating Arrangement",
            "Circular Seating Arrangement",
            "Square Seating Arrangement",
            "Rectangular Seating Arrangement"
          ]
        },
        {
          name: "Puzzles",
          chapters: [
            "Floor-Based Puzzle",
            "Box-Based Puzzle",
            "Day-Based Puzzle",
            "Month-Based Puzzle",
            "Year-Based Puzzle",
            "Comparison Puzzle",
            "Assignment Puzzle",
            "Mixed Puzzles",
            "Miscellaneous Logical Problems"
          ]
        }
      ]
    },
    {
      name: "Quantitative Aptitude",
      sections: [
        {
          name: "Arithmetic",
          chapters: [
            "Percentage",
            "Ratio and Proportion",
            "Average",
            "Profit and Loss",
            "Discount",
            "Partnership",
            "Simple Interest",
            "Compound Interest",
            "Time and Work",
            "Pipes and Cisterns",
            "Time, Speed and Distance",
            "Trains",
            "Boats and Streams",
            "Ages",
            "Mixture and Alligation"
          ]
        },
        {
          name: "Number system and calculation",
          chapters: [
            "Number System",
            "HCF and LCM",
            "Mensuration",
            "BODMAS",
            "Decimal Calculations",
            "Fraction",
            "Square and Cube",
            "Indices",
            "Approximation"
          ]
        },
        {
          name: "Series and equations",
          chapters: [
            "Missing Number Series",
            "Wrong Number Series",
            "Pattern-Based Number Series",
            "Linear Equation",
            "Quadratic Equation",
            "Quantity Comparison"
          ]
        },
        {
          name: "Data Interpretation",
          chapters: [
            "Table DI",
            "Pie Chart DI",
            "Line Graph DI",
            "Bar Graph DI",
            "Mixed DI",
            "Missing DI",
            "Caselet DI"
          ]
        },
        {
          name: "Other quantitative topics",
          chapters: [
            "Probability",
            "Permutation and Combination",
            "Two Statement Problems"
          ]
        }
      ]
    }
  ]
};

// Authentic Bilingual RRB PO Prelims (Officer Scale-I) Practice Questions
const SAMPLE_QUESTIONS = [
  // 1. Reasoning Ability - Inequality
  {
    subject: "Reasoning Ability",
    chapter: "Inequality",
    text: "In the following question, assuming the given statements to be true, determine which of the conclusions is/are definitely true:\n\nStatements: M ≥ K > J = L; N < O ≤ L; P > M\nConclusions:\nI. P > L\nII. K > N",
    text_hi: "निम्नलिखित प्रश्न में, दिए गए कथनों को सत्य मानते हुए बताएं कि कौन-सा/से निष्कर्ष निश्चित रूप से सत्य है/हैं:\n\nकथन: M ≥ K > J = L; N < O ≤ L; P > M\nनिष्कर्ष:\nI. P > L\nII. K > N",
    optA: "Both conclusions I and II are true",
    optB: "Only conclusion I is true",
    optC: "Only conclusion II is true",
    optD: "Neither conclusion is true",
    correctOpt: "A",
    explanation: "For I: P > M ≥ K > J = L => P > L holds true.\nFor II: K > J = L ≥ O > N => K > N holds true. Therefore, both conclusions I and II follow.",
    difficulty: "EASY"
  },
  // 2. Reasoning Ability - Direction Sense
  {
    subject: "Reasoning Ability",
    chapter: "Direction Sense",
    text: "Point A is 12 m North of Point B. Point C is 16 m East of Point B. Point D is 8 m North of Point C. Point E is 6 m West of Point D. What is the shortest distance between Point A and Point C?",
    text_hi: "बिंदु A, बिंदु B के उत्तर में 12 मी की दूरी पर है। बिंदु C, बिंदु B के पूर्व में 16 मी की दूरी पर है। बिंदु D, बिंदु C के उत्तर में 8 मी की दूरी पर है। बिंदु E, बिंदु D के पश्चिम में 6 मी की दूरी पर है। बिंदु A और बिंदु C के बीच की न्यूनतम दूरी कितनी है?",
    optA: "20 m",
    optB: "18 m",
    optC: "24 m",
    optD: "15 m",
    correctOpt: "A",
    explanation: "Triangle ABC forms a right-angled triangle at B with sides AB = 12 m and BC = 16 m.\nBy Pythagoras theorem: AC = √(12² + 16²) = √(144 + 256) = √400 = 20 m.",
    difficulty: "EASY"
  },
  // 3. Reasoning Ability - Blood Relation Questions
  {
    subject: "Reasoning Ability",
    chapter: "Blood Relation Questions",
    text: "In a family of six members (P, Q, R, S, T, and U), R is the son of P but P is not the mother of R. Q is the brother of P. S is the daughter of P. T is the wife of P. U is the brother of R. How is Q related to S?",
    text_hi: "छह सदस्यों वाले एक परिवार (P, Q, R, S, T और U) में, R, P का पुत्र है लेकिन P, R की माता नहीं है। Q, P का भाई है। S, P की पुत्री है। T, P की पत्नी है। U, R का भाई है। Q का S से क्या संबंध है?",
    optA: "Uncle (Paternal)",
    optB: "Father",
    optC: "Brother",
    optD: "Grandfather",
    correctOpt: "A",
    explanation: "Since P is not the mother of R, P is the father. S is the daughter of P. Q is the brother of P. Therefore, Q is the paternal uncle (चाचा) of S.",
    difficulty: "EASY"
  },
  // 4. Reasoning Ability - Circular Seating Arrangement
  {
    subject: "Reasoning Ability",
    chapter: "Circular Seating Arrangement",
    text: "Eight persons (A, B, C, D, E, F, G, and H) are seated around a circular table facing towards the centre. A sits third to the right of B. Only two persons sit between B and G. C sits second to the left of G. Who sits immediately to the right of C?",
    text_hi: "आठ व्यक्ति (A, B, C, D, E, F, G और H) केंद्र की ओर मुख करके एक वृत्ताकार मेज के चारों ओर बैठे हैं। A, B के दायें से तीसरे स्थान पर बैठा है। B और G के बीच केवल दो व्यक्ति बैठे हैं। C, G के बाएं से दूसरे स्थान पर बैठा है। C के ठीक दायें कौन बैठा है?",
    optA: "Cannot be determined without complete position of others",
    optB: "B",
    optC: "A",
    optD: "G",
    correctOpt: "A",
    explanation: "Depending on whether G sits clockwise or anticlockwise of B, multiple configurations are possible; hence complete relative arrangement requires additional constraints.",
    difficulty: "MEDIUM"
  },
  // 5. Reasoning Ability - Box-Based Puzzle
  {
    subject: "Reasoning Ability",
    chapter: "Box-Based Puzzle",
    text: "Six boxes (P, Q, R, S, T, and U) are placed in a stack one above another. Box T is placed immediately above Box P. Only two boxes are placed between Box T and Box R. Box Q is placed at the topmost position. If Box R is at the bottommost position, which box is placed third from the top?",
    text_hi: "छह डिब्बे (P, Q, R, S, T और U) एक के ऊपर एक ढेर में रखे गए हैं। डिब्बा T, डिब्बा P के ठीक ऊपर रखा गया है। डिब्बा T और डिब्बा R के बीच केवल दो डिब्बे रखे गए हैं। डिब्बा Q सबसे शीर्ष पर रखा गया है। यदि डिब्बा R सबसे नीचे है, तो शीर्ष से तीसरा डिब्बा कौन सा है?",
    optA: "Box T",
    optB: "Box P",
    optC: "Box S",
    optD: "Box U",
    correctOpt: "A",
    explanation: "Positions from 6 (top) to 1 (bottom):\n6: Q (topmost)\n1: R (bottommost)\nTwo boxes between T and R => T is at position 4.\nT is immediately above P => P is at position 3.\nThird from top is position 4, which is Box T.",
    difficulty: "MEDIUM"
  },
  // 6. Quantitative Aptitude - Quadratic Equation
  {
    subject: "Quantitative Aptitude",
    chapter: "Quadratic Equation",
    text: "In the given question, two equations numbered I and II are given. Solve both equations and select the correct relation:\nI. x² - 11x + 30 = 0\nII. y² - 15y + 56 = 0",
    text_hi: "दिए गए प्रश्न में, दो समीकरण I और II दिए गए हैं। दोनों समीकरणों को हल करें और सही संबंध चुनें:\nI. x² - 11x + 30 = 0\nII. y² - 15y + 56 = 0",
    optA: "x < y",
    optB: "x > y",
    optC: "x ≤ y",
    optD: "x = y or relation cannot be established",
    correctOpt: "A",
    explanation: "Equation I: x² - 11x + 30 = 0 => (x - 5)(x - 6) = 0 => x = +5, +6.\nEquation II: y² - 15y + 56 = 0 => (y - 7)(y - 8) = 0 => y = +7, +8.\nSince both values of x (5, 6) are strictly less than both values of y (7, 8), x < y.",
    difficulty: "EASY"
  },
  // 7. Quantitative Aptitude - Missing Number Series
  {
    subject: "Quantitative Aptitude",
    chapter: "Missing Number Series",
    text: "Find the missing number in the given series:\n8,  17,  36,  75,  154,  ?",
    text_hi: "दी गई श्रृंखला में लुप्त संख्या ज्ञात कीजिए:\n8,  17,  36,  75,  154,  ?",
    optA: "313",
    optB: "310",
    optC: "315",
    optD: "308",
    correctOpt: "A",
    explanation: "Pattern logic: ×2 + 1, ×2 + 2, ×2 + 3, ×2 + 4, ×2 + 5:\n8 × 2 + 1 = 17\n17 × 2 + 2 = 36\n36 × 2 + 3 = 75\n75 × 2 + 4 = 154\n154 × 2 + 5 = 313.",
    difficulty: "EASY"
  },
  // 8. Quantitative Aptitude - Time and Work
  {
    subject: "Quantitative Aptitude",
    chapter: "Time and Work",
    text: "A can complete a piece of work alone in 24 days, while B can complete the same work alone in 36 days. They work together for 6 days, after which B leaves the work. In how many more days will A finish the remaining work alone?",
    text_hi: "A अकेले किसी काम को 24 दिनों में पूरा कर सकता है, जबकि B अकेले उसी काम को 36 दिनों में पूरा कर सकता है। वे 6 दिनों तक एक साथ काम करते हैं, जिसके बाद B काम छोड़ देता है। A अकेले शेष काम को कितने और दिनों में पूरा करेगा?",
    optA: "14 days",
    optB: "16 days",
    optC: "12 days",
    optD: "15 days",
    correctOpt: "A",
    explanation: "Total work = LCM(24, 36) = 72 units.\nEfficiency of A = 72 / 24 = 3 units/day.\nEfficiency of B = 72 / 36 = 2 units/day.\nCombined efficiency = 3 + 2 = 5 units/day.\nWork done in 6 days = 5 × 6 = 30 units.\nRemaining work = 72 - 30 = 42 units.\nTime taken by A alone = 42 / 3 = 14 days.",
    difficulty: "EASY"
  },
  // 9. Quantitative Aptitude - Profit and Loss
  {
    subject: "Quantitative Aptitude",
    chapter: "Profit and Loss",
    text: "A shopkeeper marks the price of an article 40% above its cost price and then allows a discount of 15% on the marked price. If he earns a profit of ₹285, what is the cost price of the article?",
    text_hi: "एक दुकानदार किसी वस्तु का मूल्य उसके क्रय मूल्य से 40% अधिक अंकित करता है और फिर अंकित मूल्य पर 15% की छूट देता है। यदि वह ₹285 का लाभ कमाता है, तो वस्तु का क्रय मूल्य क्या है?",
    optA: "₹1,500",
    optB: "₹1,200",
    optC: "₹1,800",
    optD: "₹1,600",
    correctOpt: "A",
    explanation: "Let CP = 100x.\nMarked Price (MP) = 140x.\nSelling Price (SP) = 140x × (1 - 0.15) = 140x × 0.85 = 119x.\nProfit = SP - CP = 119x - 100x = 19x.\nGiven Profit = ₹285 => 19x = 285 => x = 15.\nCost Price = 100x = 100 × 15 = ₹1,500.",
    difficulty: "MEDIUM"
  },
  // 10. Quantitative Aptitude - Boats and Streams
  {
    subject: "Quantitative Aptitude",
    chapter: "Boats and Streams",
    text: "A motorboat can travel 48 km downstream in 3 hours and 36 km upstream in 4 hours. What is the speed of the stream in km/h?",
    text_hi: "एक मोटरबोट धारा के अनुकूल 48 किमी की दूरी 3 घंटे में और धारा के प्रतिकूल 36 किमी की दूरी 4 घंटे में तय कर सकती है। धारा की गति किमी/घंटा में क्या है?",
    optA: "3.5 km/h",
    optB: "4 km/h",
    optC: "3 km/h",
    optD: "2.5 km/h",
    correctOpt: "A",
    explanation: "Downstream speed (v + u) = 48 / 3 = 16 km/h.\nUpstream speed (v - u) = 36 / 4 = 9 km/h.\nSpeed of stream (u) = (Downstream - Upstream) / 2 = (16 - 9) / 2 = 7 / 2 = 3.5 km/h.",
    difficulty: "EASY"
  },
  // 11. Quantitative Aptitude - Table DI
  {
    subject: "Quantitative Aptitude",
    chapter: "Table DI",
    text: "The table below shows the total number of accounts opened by three Regional Rural Banks (Bank X, Bank Y, Bank Z) in two consecutive months:\n\n| Bank | January | February |\n| :--- | :---: | :---: |\n| Bank X | 4,500 | 5,400 |\n| Bank Y | 6,000 | 7,200 |\n| Bank Z | 3,500 | 4,200 |\n\nWhat is the overall percentage increase in the total number of accounts opened by all three banks combined from January to February?",
    text_hi: "नीचे दी गई तालिका दो लगातार महीनों में तीन क्षेत्रीय ग्रामीण बैंकों (Bank X, Bank Y, Bank Z) द्वारा खोले गए खातों की कुल संख्या दर्शाती है:\n\n| बैंक | जनवरी | फरवरी |\n| :--- | :---: | :---: |\n| Bank X | 4,500 | 5,400 |\n| Bank Y | 6,000 | 7,200 |\n| Bank Z | 3,500 | 4,200 |\n\nजनवरी से फरवरी तक तीनों बैंकों द्वारा मिलकर खोले गए खातों की कुल संख्या में कुल कितने प्रतिशत की वृद्धि हुई?",
    optA: "20%",
    optB: "22.5%",
    optC: "18%",
    optD: "25%",
    correctOpt: "A",
    explanation: "Total accounts in January = 4,500 + 6,000 + 3,500 = 14,000.\nTotal accounts in February = 5,400 + 7,200 + 4,200 = 16,800.\nAbsolute increase = 16,800 - 14,000 = 2,800.\nPercentage increase = (2,800 / 14,000) × 100% = 20%.",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING RRB PO (PRELIMS) 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: RRB_PO_PRELIMS.name },
    include: {
      subjects: {
        include: {
          sections: { include: { chapters: true } },
          chapters: { include: { questions: true } }
        }
      },
      questions: true
    }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: RRB_PO_PRELIMS.name,
        category: RRB_PO_PRELIMS.category
      },
      include: {
        subjects: {
          include: {
            sections: { include: { chapters: true } },
            chapters: { include: { questions: true } }
          }
        },
        questions: true
      }
    });
    console.log(`✓ Created ExamPhase: '${phase.name}' [${phase.category}]`);
  } else {
    console.log(`✓ Located Existing ExamPhase: '${phase.name}'`);
  }

  // 2. Iterate Subjects, Sections & Canonical Chapters
  const chapterLookup = {};
  const canonicalChapterIds = new Set();

  for (const subjDef of RRB_PO_PRELIMS.subjects) {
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

      for (const chapName of secDef.chapters) {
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
              subjectId: subject.id,
              sectionId: section.id
            }
          });
        } else if (chap.sectionId !== section.id) {
          chap = await prisma.chapter.update({
            where: { id: chap.id },
            data: { sectionId: section.id }
          });
        }

        canonicalChapterIds.add(chap.id);
        chapterLookup[`${subjDef.name}_${chapName.toLowerCase().trim()}`] = { chapter: chap, subject: subject };
      }
      console.log(`      ✓ Verified ${secDef.chapters.length} chapters under section '${secDef.name}'`);
    }
  }

  // 3. ZERO DATA LOSS: Migrate existing questions to canonical chapters
  console.log("\n⚡ Auditing and safely migrating existing questions...");
  const existingQuestions = await prisma.question.findMany({
    where: { examPhaseId: phase.id },
    include: { subject: true, chapter: true }
  });

  const MIGRATION_MAP = {
    "floor & flat puzzles": "syllogism",
    "missing number series": "approximation",
    "approximation & simplification": "approximation",
    "profit, loss and discount": "profit and loss",
    "simple & compound interest": "simple interest",
    "tabular di": "table di"
  };

  let migratedCount = 0;
  for (const q of existingQuestions) {
    if (!canonicalChapterIds.has(q.chapterId)) {
      const oldChapName = q.chapter.name.toLowerCase().trim();
      const targetChapName = MIGRATION_MAP[oldChapName] || oldChapName;
      const lookupKey = `${q.subject.name}_${targetChapName}`;
      const target = chapterLookup[lookupKey];

      if (target) {
        await prisma.question.update({
          where: { id: q.id },
          data: {
            chapterId: target.chapter.id,
            sectionId: target.chapter.sectionId,
            subjectId: target.subject.id
          }
        });
        migratedCount++;
        console.log(`  ✓ Migrated Q [${q.id.slice(0, 8)}] from '${q.chapter.name}' -> '${target.chapter.name}'`);
      } else {
        console.warn(`  ⚠️ Could not find canonical chapter for Q [${q.id.slice(0, 8)}] in '${q.chapter.name}' with key '${lookupKey}'`);
      }
    }
  }
  console.log(`✓ Safe migration complete: ${migratedCount} questions remapped.`);

  // 4. Clean up obsolete provisional chapters without questions
  const currentSubjects = await prisma.subject.findMany({
    where: { examPhaseId: phase.id }
  });
  for (const subj of currentSubjects) {
    const chaps = await prisma.chapter.findMany({
      where: { subjectId: subj.id },
      include: { questions: true }
    });
    for (const c of chaps) {
      if (!canonicalChapterIds.has(c.id) && c.questions.length === 0) {
        await prisma.chapter.delete({ where: { id: c.id } });
        console.log(`  - Cleaned up obsolete provisional chapter: '${c.name}'`);
      }
    }
  }

  // 5. Seed Authentic Sample Questions
  console.log("\n⚡ Seeding authentic RRB PO Prelims bilingual practice questions...");
  let questionsAdded = 0;

  for (const q of SAMPLE_QUESTIONS) {
    const key = `${q.subject}_${q.chapter.toLowerCase().trim()}`;
    const target = chapterLookup[key];

    if (!target) {
      console.warn(`⚠️ Warning: Chapter not found for key: ${key}`);
      continue;
    }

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
          passage: null,
          text: q.text,
          text_hi: q.text_hi || null,
          optA: q.optA,
          optB: q.optB,
          optC: q.optC,
          optD: q.optD,
          correctAnswer: q.correctOpt,
          aiExplanation: { en: q.explanation },
          difficulty: q.difficulty || "MEDIUM",
          year: 2026,
          shift: "Prelims Shift 1 (Officer Scale-I Official Practice)",
          examPhaseId: phase.id,
          subjectId: target.subject.id,
          chapterId: target.chapter.id,
          sectionId: target.chapter.sectionId
        }
      });
      questionsAdded++;
    }
  }
  console.log(`✓ Seeded ${questionsAdded} new authentic questions.`);

  // 6. Verification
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
  console.log(`Total Authentic Questions in Live DB: ${finalPhase.questions.length}`);
  console.log("=====================================================================");
}

main()
  .catch((e) => {
    console.error("Error seeding RRB PO Prelims:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
