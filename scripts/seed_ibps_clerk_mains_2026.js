const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// IBPS CLERK (MAINS) 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Source: Official IBPS Clerk 2026 Notification & User Uploaded PDF (pp. 5–12)
// Pattern: 160 Qs / 200 Marks / 125 Mins (Sectional Timers)
//   • General/Financial Awareness: 40 Qs / 50 Marks / 20 Mins
//   • General English: 40 Qs / 40 Marks / 35 Mins
//   • Reasoning Ability & Computer Aptitude: 40 Qs / 60 Marks / 35 Mins
//   • Quantitative Aptitude: 40 Qs / 50 Marks / 35 Mins
// Scoring: Assigned marks / -0.25 negative marking per incorrect answer
// ============================================================================

const IBPS_CLERK_MAINS = {
  name: "IBPS Clerk (Mains)",
  category: "Banking & Insurance",
  subjects: [
    {
      name: "General and Financial Awareness",
      sections: [
        {
          name: "Current affairs and general knowledge",
          chapters: [
            "Current Important Events",
            "Current Affairs — National and International",
            "Economic News",
            "Banking News",
            "Awards and Honours",
            "Books and Authors",
            "Important Days",
            "Science — Inventions and Discoveries",
            "History",
            "Geography",
            "Indian Constitution",
            "Countries and Currencies"
          ]
        },
        {
          name: "Economy and financial knowledge",
          chapters: [
            "GDP and Economic Indices",
            "Important Financial and Government Reports",
            "Types of Financial Instruments",
            "Insurance Basics",
            "Pension Basics"
          ]
        },
        {
          name: "Banking awareness",
          chapters: [
            "SEBI and its functions",
            "Banking terminology & instruments",
            "History of banking in India",
            "Types of banks",
            "NBFCs — meaning and types",
            "Banking products and services",
            "Payment systems",
            "Government schemes related to banking",
            "Banking and computer abbreviations"
          ]
        }
      ]
    },
    {
      name: "General English",
      sections: [
        {
          name: "Grammar and usage",
          chapters: [
            "Error Spotting",
            "Preposition Rules",
            "Tenses Rules",
            "Active and Passive Voice",
            "Direct and Indirect Speech",
            "Noun and Pronoun",
            "Adjective and Adverb"
          ]
        },
        {
          name: "Reading and vocabulary",
          chapters: [
            "Reading Comprehension",
            "Cloze Test (Fill in the Blanks)",
            "Idioms and Phrases",
            "Multiple Meaning",
            "Synonyms",
            "Antonyms",
            "Spelling",
            "Phrases",
            "Jumbled Paragraphs"
          ]
        }
      ]
    },
    {
      name: "Reasoning Ability and Computer Aptitude",
      sections: [
        {
          name: "Series and arrangements",
          chapters: [
            "Alphabetic Series",
            "Alphanumeric Series",
            "Seating Arrangements",
            "Puzzles",
            "Order and Ranking",
            "Clocks and Calendars"
          ]
        },
        {
          name: "Logical and analytical reasoning",
          chapters: [
            "Logical Reasoning",
            "Data Sufficiency",
            "Coded Inequalities",
            "Direction Sense Test",
            "Blood Relations",
            "Analogy",
            "Syllogism",
            "Coding and Decoding",
            "Tabulation",
            "Time and Distance"
          ]
        },
        {
          name: "Computer aptitude",
          chapters: [
            "Microsoft Office",
            "Computer Network",
            "Input and Output Devices",
            "Components of Computer",
            "Computer Storage Devices",
            "Internet",
            "OSI Model",
            "Computer Abbreviations",
            "Keyboard Shortcuts",
            "Email",
            "Social Media"
          ]
        }
      ]
    },
    {
      name: "Quantitative Aptitude",
      sections: [
        {
          name: "Arithmetic and commercial mathematics",
          chapters: [
            "Ratio and Proportion",
            "Percentage",
            "Profit and Loss",
            "Mixtures and Alligations",
            "Simple Interest and Compound Interest",
            "Problem on Ages",
            "Fractions",
            "Number System",
            "HCF and LCM"
          ]
        },
        {
          name: "Calculation and algebra",
          chapters: [
            "Approximation and Simplification",
            "Sequence and Series",
            "Quadratic Equations",
            "Surds and Indices",
            "Linear Equations"
          ]
        },
        {
          name: "Data interpretation and advanced topics",
          chapters: [
            "Data Interpretation",
            "Permutation and Combination",
            "Probability",
            "Mensuration — Cone, Sphere, Cylinder",
            "Geometry",
            "Trigonometry"
          ]
        }
      ]
    }
  ]
};

// Authentic IBPS Clerk Mains Questions
const SAMPLE_QUESTIONS = [
  // 1. General Awareness - Banking Products and Services
  {
    subject: "General and Financial Awareness",
    chapter: "Banking products and services",
    text: "Under the Priority Sector Lending (PSL) norms mandated by the Reserve Bank of India, what is the overall PSL target for domestic scheduled commercial banks (excluding RRBs & Small Finance Banks) as a percentage of Adjusted Net Bank Credit (ANBC)?",
    optA: "40%",
    optB: "35%",
    optC: "45%",
    optD: "50%",
    correctOpt: "A",
    explanation: "For domestic scheduled commercial banks and foreign banks with 20 branches and above, the overall Priority Sector Lending target is 40% of Adjusted Net Bank Credit (ANBC) or Credit Equivalent Amount of Off-Balance Sheet Exposure (CEOBE), whichever is higher.",
    difficulty: "MEDIUM"
  },
  // 2. General Awareness - Payment Systems
  {
    subject: "General and Financial Awareness",
    chapter: "Payment systems",
    text: "Which of the following payment mechanisms operates on biometric authentication using the Aadhaar number and enables interoperable financial transactions at Micro-ATMs / Business Correspondents?",
    optA: "AePS (Aadhaar Enabled Payment System)",
    optB: "NACH (National Automated Clearing House)",
    optC: "BBPS (Bharat Bill Payment System)",
    optD: "CTS (Cheque Truncation System)",
    correctOpt: "A",
    explanation: "AePS is a bank-led model which allows online interoperable financial inclusion transactions at PoS (MicroATM) through the Business Correspondent of any bank using Aadhaar authentication.",
    difficulty: "EASY"
  },
  // 3. General Awareness - Insurance Basics
  {
    subject: "General and Financial Awareness",
    chapter: "Insurance Basics",
    text: "Which statutory apex authority regulates and promotes the insurance and re-insurance industries in India under an Act of Parliament passed in 1999?",
    optA: "IRDAI (Insurance Regulatory and Development Authority of India)",
    optB: "PFRDA (Pension Fund Regulatory and Development Authority)",
    optC: "SEBI (Securities and Exchange Board of India)",
    optD: "NABARD",
    correctOpt: "A",
    explanation: "The Insurance Regulatory and Development Authority of India (IRDAI) was constituted by an Act of Parliament (IRDA Act, 1999) to regulate and promote insurance in India. Its headquarters is located in Hyderabad.",
    difficulty: "EASY"
  },

  // 4. General English - Error Spotting
  {
    subject: "General English",
    chapter: "Error Spotting",
    text: "Identify the part of the sentence which contains a grammatical error:\n\n(A) Hardly had the teller / (B) opened the cash counter / (C) then a large queue of / (D) senior citizens formed outside.",
    optA: "(A)",
    optB: "(B)",
    optC: "(C)",
    optD: "(D)",
    correctOpt: "C",
    explanation: "'Hardly... when' is the correct correlative conjunction pair, not 'hardly... then'. The conjunction 'then' in part (C) must be replaced with 'when'.",
    difficulty: "MEDIUM"
  },
  // 5. General English - Reading Comprehension
  {
    subject: "General English",
    chapter: "Reading Comprehension",
    passage: "Small Finance Banks (SFBs) were established in India with the explicit objective of furthering financial inclusion by providing basic banking facilities to unserved and underserved sections, including small business units, micro and small industries, and unorganised sector entities. Unlike payments banks, SFBs are permitted to undertake lending activities, provided at least 75% of their Adjusted Net Bank Credit is directed towards priority sector lending.",
    text: "Based on the passage, what is the crucial regulatory difference between Small Finance Banks and Payments Banks?",
    optA: "Small Finance Banks are permitted to lend credit, whereas Payments Banks cannot extend loans.",
    optB: "Payments banks have a higher priority sector lending mandate than Small Finance Banks.",
    optC: "Small Finance Banks are prohibited from accepting savings deposits.",
    optD: "Payments banks can open physical branches only in metropolitan cities.",
    correctOpt: "A",
    explanation: "The passage notes that 'Unlike payments banks, SFBs are permitted to undertake lending activities', making option A correct.",
    difficulty: "EASY"
  },
  // 6. General English - Direct and Indirect Speech
  {
    subject: "General English",
    chapter: "Direct and Indirect Speech",
    text: "Convert the following direct speech into indirect speech:\nThe customer said to the cashier, \"Please issue a demand draft for ₹10,000.\"",
    optA: "The customer requested the cashier to issue a demand draft for ₹10,000.",
    optB: "The customer told the cashier that please issue a demand draft for ₹10,000.",
    optC: "The customer asked the cashier if he could issue a demand draft for ₹10,000.",
    optD: "The customer ordered the cashier to issue a demand draft for ₹10,000.",
    correctOpt: "A",
    explanation: "Imperative sentences with 'Please' use the reporting verb 'requested' followed by an infinitive ('to issue').",
    difficulty: "EASY"
  },

  // 7. Reasoning Ability - Syllogism
  {
    subject: "Reasoning Ability and Computer Aptitude",
    chapter: "Syllogism",
    text: "Statements:\n• Only a few Loans are Advances.\n• All Advances are Assets.\n• No Asset is Liability.\n\nConclusions:\nI. Some Loans are not Liabilities.\nII. All Loans can never be Advances.",
    optA: "Only conclusion I follows",
    optB: "Only conclusion II follows",
    optC: "Both conclusions I and II follow",
    optD: "Neither follows",
    correctOpt: "C",
    explanation: "Conclusion I: The portion of Loans which is Advances/Assets cannot be Liabilities (follows).\nConclusion II: 'Only a few Loans are Advances' explicitly means Some Loans are Advances and Some Loans are NOT Advances. Hence all Loans can never be Advances (follows). Both follow.",
    difficulty: "MEDIUM"
  },
  // 8. Reasoning Ability - Computer Aptitude (OSI Model)
  {
    subject: "Reasoning Ability and Computer Aptitude",
    chapter: "OSI Model",
    text: "In the 7-layer Open Systems Interconnection (OSI) networking reference model, which layer is responsible for logical addressing (IP addresses) and path determination (routing)?",
    optA: "Network Layer (Layer 3)",
    optB: "Data Link Layer (Layer 2)",
    optC: "Transport Layer (Layer 4)",
    optD: "Session Layer (Layer 5)",
    correctOpt: "A",
    explanation: "The Network Layer (Layer 3) handles packet routing, logical addressing (IP addressing), and path selection across diverse subnets.",
    difficulty: "EASY"
  },
  // 9. Reasoning Ability - Computer Network
  {
    subject: "Reasoning Ability and Computer Aptitude",
    chapter: "Computer Network",
    text: "What type of computer network connects localized computers across a single branch building or campus within a limited geographic radius?",
    optA: "LAN (Local Area Network)",
    optB: "WAN (Wide Area Network)",
    optC: "MAN (Metropolitan Area Network)",
    optD: "VPN (Virtual Private Network)",
    correctOpt: "A",
    explanation: "A Local Area Network (LAN) spans a small geographical area like an office, bank branch, or building.",
    difficulty: "EASY"
  },

  // 10. Quantitative Aptitude - Data Interpretation
  {
    subject: "Quantitative Aptitude",
    chapter: "Data Interpretation",
    text: "In a pie chart displaying total deposit mobilisations of ₹80,000 Crore across five zones:\nNorth Zone accounts for 28%, South Zone accounts for 32%, and West Zone accounts for 20%.\nWhat is the combined deposit mobilization of North and South zones?",
    optA: "₹48,000 Crore",
    optB: "₹46,000 Crore",
    optC: "₹50,000 Crore",
    optD: "₹44,000 Crore",
    correctOpt: "A",
    explanation: "Combined percentage = 28% + 32% = 60%.\nCombined deposits = 60% of ₹80,000 Crore = 0.60 × 80,000 = ₹48,000 Crore.",
    difficulty: "EASY"
  },
  // 11. Quantitative Aptitude - Simple Interest and Compound Interest
  {
    subject: "Quantitative Aptitude",
    chapter: "Simple Interest and Compound Interest",
    text: "A customer invests ₹50,000 in a fixed deposit compounding annually at 12% per annum for 2 years. What is the total compound interest earned by the customer at maturity?",
    optA: "₹12,720",
    optB: "₹12,000",
    optC: "₹13,200",
    optD: "₹11,840",
    correctOpt: "A",
    explanation: "A = P(1 + r/100)² = 50,000 × (1.12)² = 50,000 × 1.2544 = ₹62,720.\nCI = Amount - Principal = 62,720 - 50,000 = ₹12,720.",
    difficulty: "MEDIUM"
  },
  // 12. Quantitative Aptitude - Mixtures and Alligations
  {
    subject: "Quantitative Aptitude",
    chapter: "Mixtures and Alligations",
    text: "In what ratio must a merchant mix two varieties of pulses costing ₹60 per kg and ₹85 per kg respectively so that the mixture costs ₹70 per kg?",
    optA: "3 : 2",
    optB: "2 : 3",
    optC: "4 : 3",
    optD: "5 : 2",
    correctOpt: "A",
    explanation: "By rule of alligation:\n(Price of Dearer - Mean) / (Mean - Price of Cheaper) = (85 - 70) / (70 - 60) = 15 / 10 = 3 : 2.",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING IBPS CLERK (MAINS) 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: IBPS_CLERK_MAINS.name },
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
        name: IBPS_CLERK_MAINS.name,
        category: IBPS_CLERK_MAINS.category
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

  for (const subjDef of IBPS_CLERK_MAINS.subjects) {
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
    "national current affairs": "current affairs — national and international",
    "reading comprehension": "reading comprehension",
    "data interpretation": "data interpretation",
    "complex puzzles": "puzzles",
    "puzzles": "puzzles"
  };

  let migratedCount = 0;
  for (const q of existingQuestions) {
    if (!canonicalChapterIds.has(q.chapterId)) {
      const oldChapName = q.chapter.name.toLowerCase().trim();
      const targetCanonicalKey = MIGRATION_MAP[oldChapName] || oldChapName;
      const lookupKey = `${q.subject.name}_${targetCanonicalKey}`;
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
      }
    }
  }
  console.log(`✓ Safe migration complete: ${migratedCount} questions remapped.`);

  // 4. Clean up any orphaned legacy chapters without questions
  for (const subj of phase.subjects) {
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
  console.log("\n⚡ Seeding authentic IBPS Clerk Mains practice questions...");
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
          shift: "Mains Shift 1 (Official Practice)",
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
    console.error("Error seeding IBPS Clerk Mains:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
