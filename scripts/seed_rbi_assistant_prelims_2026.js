const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// RBI ASSISTANT (PRELIMS) 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Position: RBI Assistant Preliminary Examination
// Source: Official RBI 2026 Notification & User Uploaded Document 1 (pp. 2–3)
// Pattern: 100 Qs / 100 Marks / 60 Mins (1 Hour)
//   • English Language: 30 Qs / 30 Marks / 20 Mins
//   • Numerical Ability: 35 Qs / 35 Marks / 20 Mins
//   • Reasoning Ability: 35 Qs / 35 Marks / 20 Mins
// Scoring: +1.00 / -0.25 negative marking (Qualifying for Mains)
// Medium: Bilingual (English & Hindi CBT except English Language)
// ============================================================================

const RBI_ASSISTANT_PRELIMS = {
  name: "RBI Assistant (Prelims)",
  category: "Banking & Insurance",
  subjects: [
    {
      name: "English Language",
      sections: [
        {
          name: "Grammar and usage",
          chapters: [
            "Subject-Verb Agreement",
            "Tenses",
            "Direct and Indirect Speech",
            "Spelling Correction"
          ]
        },
        {
          name: "Vocabulary and comprehension",
          chapters: [
            "Reading Comprehension",
            "Cloze Test",
            "Sentence Rearrangement",
            "Synonyms and Antonyms",
            "One-Word Substitution",
            "Sentence Completion"
          ]
        }
      ]
    },
    {
      name: "Numerical Ability",
      sections: [
        {
          name: "Arithmetic and commercial mathematics",
          chapters: [
            "Percentages",
            "Averages",
            "Profit and Loss",
            "Interest",
            "Mensuration (2D)"
          ]
        },
        {
          name: "Algebra, series and data interpretation",
          chapters: [
            "Algebra",
            "Quadratic Equations",
            "Number Series",
            "Data Interpretation"
          ]
        }
      ]
    },
    {
      name: "Reasoning Ability",
      sections: [
        {
          name: "Logical and analytical reasoning",
          chapters: [
            "Odd One Out",
            "Blood Relations",
            "Coding and Decoding",
            "Analogy",
            "Direction-Based Questions",
            "Symbols",
            "Number Series"
          ]
        },
        {
          name: "Arrangements and patterns",
          chapters: [
            "Seating Arrangement"
          ]
        }
      ]
    }
  ]
};

// Authentic RBI Assistant Prelims Practice Questions
const SAMPLE_QUESTIONS = [
  // 1. English Language - Subject-Verb Agreement
  {
    subject: "English Language",
    chapter: "Subject-Verb Agreement",
    text: "Select the grammatically correct sentence from the options below:\n(A) Neither the Governor nor the Deputy Governors was present at the symposium.\n(B) Neither the Governor nor the Deputy Governors were present at the symposium.\n(C) Neither the Governor nor the Deputy Governors is present at the symposium.\n(D) Neither the Governor nor the Deputy Governors has been present at the symposium.",
    optA: "B",
    optB: "A",
    optC: "C",
    optD: "D",
    correctOpt: "A",
    explanation: "When two subjects are joined by 'neither... nor', the verb agrees with the closer subject. Here, 'Deputy Governors' is plural, so the plural verb 'were' is required.",
    difficulty: "EASY"
  },
  // 2. English Language - Direct and Indirect Speech
  {
    subject: "English Language",
    chapter: "Direct and Indirect Speech",
    text: "Choose the correct indirect narration for the following sentence:\nThe Branch Manager said to the clerk, 'Verify the signatures on this cheque immediately.'",
    optA: "The Branch Manager ordered the clerk to verify the signatures on that cheque immediately.",
    optB: "The Branch Manager told to the clerk that he verifies the signatures on this cheque.",
    optC: "The Branch Manager asked the clerk verify the signatures on that cheque immediately.",
    optD: "The Branch Manager requested the clerk if he could verify the signatures on this cheque.",
    correctOpt: "A",
    explanation: "An imperative sentence expressing an instruction/order transforms using 'ordered/instructed + object + to + verb stem'. Also, 'this' changes to 'that'.",
    difficulty: "EASY"
  },
  // 3. English Language - Cloze Test
  {
    subject: "English Language",
    chapter: "Cloze Test",
    text: "Select the most appropriate word to fill in the blank:\n'The Reserve Bank of India has introduced stringent guidelines to _______ cyber resilience across commercial banks and payment system operators.'",
    optA: "fortify",
    optB: "diminish",
    optC: "waive",
    optD: "procrastinate",
    correctOpt: "A",
    explanation: "'Fortify' means to strengthen or reinforce, which accurately conveys bolstering security and cyber resilience.",
    difficulty: "EASY"
  },
  // 4. English Language - One-Word Substitution
  {
    subject: "English Language",
    chapter: "One-Word Substitution",
    text: "Select the option that can substitute the given group of words:\n'A person who is unable to pay their debts and liabilities in full.'",
    optA: "Insolvent",
    optB: "Spendthrift",
    optC: "Mercenary",
    optD: "Arbitrator",
    correctOpt: "A",
    explanation: "An 'insolvent' (or bankrupt) person is someone who cannot pay off their debts. Spendthrift = one who wastes money; Mercenary = one working solely for money.",
    difficulty: "EASY"
  },
  // 5. Numerical Ability - Percentages
  {
    subject: "Numerical Ability",
    chapter: "Percentages",
    text: "In an RBI Assistant recruitment drive, 60% of total applicants passed the preliminary screening test. Of those who passed, 25% qualified for the language proficiency test. If 4,500 candidates qualified for the language proficiency test, what was the total number of applicants?",
    text_hi: "आरबीआई सहायक भर्ती अभियान में, कुल आवेदकों में से 60% ने प्रारंभिक स्क्रीनिंग परीक्षा उत्तीर्ण की। उत्तीर्ण होने वालों में से 25% ने भाषा दक्षता परीक्षा के लिए अर्हता प्राप्त की। यदि 4,500 उम्मीदवारों ने भाषा दक्षता परीक्षा के लिए अर्हता प्राप्त की, तो कुल आवेदकों की संख्या क्या थी?",
    optA: "30,000",
    optB: "25,000",
    optC: "36,000",
    optD: "28,000",
    correctOpt: "A",
    explanation: "Let total applicants = N.\nCandidates passing prelims = 0.60N.\nCandidates qualifying LPT = 0.25 × 0.60N = 0.15N.\nGiven: 0.15N = 4,500 => N = 4,500 / 0.15 = 30,000.",
    difficulty: "EASY"
  },
  // 6. Numerical Ability - Profit and Loss
  {
    subject: "Numerical Ability",
    chapter: "Profit and Loss",
    text: "An article is sold at a gain of 12%. Had it been sold for ₹180 more, the gain would have been 18%. What is the cost price of the article?",
    text_hi: "एक वस्तु को 12% के लाभ पर बेचा जाता है। यदि इसे ₹180 अधिक में बेचा गया होता, तो लाभ 18% होता। वस्तु का क्रय मूल्य क्या है?",
    optA: "₹3,000",
    optB: "₹2,500",
    optC: "₹3,200",
    optD: "₹2,800",
    correctOpt: "A",
    explanation: "Difference in percentage gain = 18% - 12% = 6% of CP.\nGiven: 6% of CP = ₹180 => CP = (180 / 6) × 100 = ₹3,000.",
    difficulty: "EASY"
  },
  // 7. Numerical Ability - Interest
  {
    subject: "Numerical Ability",
    chapter: "Interest",
    text: "A sum of ₹16,000 deposited in an RBI bond earns simple interest of ₹3,840 in 3 years. What is the annual rate of interest?",
    text_hi: "आरबीआई बॉन्ड में जमा ₹16,000 की राशि पर 3 वर्षों में ₹3,840 का साधारण ब्याज मिलता है। वार्षिक ब्याज दर क्या है?",
    optA: "8% per annum",
    optB: "7.5% per annum",
    optC: "9% per annum",
    optD: "8.5% per annum",
    correctOpt: "A",
    explanation: "SI = (P × R × T) / 100\n3,840 = (16,000 × R × 3) / 100 = 480 × R\nR = 3,840 / 480 = 8% per annum.",
    difficulty: "EASY"
  },
  // 8. Numerical Ability - Quadratic Equations
  {
    subject: "Numerical Ability",
    chapter: "Quadratic Equations",
    text: "Solve the two quadratic equations and establish the relation:\nI. x² - 9x + 20 = 0\nII. y² - 13y + 42 = 0",
    text_hi: "दो द्विघात समीकरणों को हल करें और संबंध स्थापित करें:\nI. x² - 9x + 20 = 0\nII. y² - 13y + 42 = 0",
    optA: "x < y",
    optB: "x > y",
    optC: "x ≤ y",
    optD: "x = y or relationship cannot be determined",
    correctOpt: "A",
    explanation: "I. (x - 4)(x - 5) = 0 => x = +4, +5.\nII. (y - 6)(y - 7) = 0 => y = +6, +7.\nSince both roots of x (4, 5) are strictly smaller than both roots of y (6, 7), x < y.",
    difficulty: "EASY"
  },
  // 9. Reasoning Ability - Coding and Decoding
  {
    subject: "Reasoning Ability",
    chapter: "Coding and Decoding",
    text: "In a certain code language, if 'BANK' is coded as 'DCPI', what is the code for 'LOAN'?",
    text_hi: "एक निश्चित कूट भाषा में, यदि 'BANK' को 'DCPI' लिखा जाता है, तो 'LOAN' को क्या लिखा जाएगा?",
    optA: "NQCP",
    optB: "NQCO",
    optC: "MQCP",
    optD: "NRCP",
    correctOpt: "A",
    explanation: "Pattern: +2, +2, +2, -2:\nB (+2) -> D\nA (+2) -> C\nN (+2) -> P\nK (-2) -> I\nApplying to LOAN:\nL (+2) -> N\nO (+2) -> Q\nA (+2) -> C\nN (+2) -> P (or with same shift). Here +2 on each gives NQCP.",
    difficulty: "EASY"
  },
  // 10. Reasoning Ability - Blood Relations
  {
    subject: "Reasoning Ability",
    chapter: "Blood Relations",
    text: "Pointing to a photograph of a woman, Rajesh said, 'Her mother is the only daughter of my maternal grandmother.' How is the woman in the photograph related to Rajesh?",
    text_hi: "एक महिला की तस्वीर की ओर इशारा करते हुए राजेश ने कहा, 'उसकी माँ मेरी नानी की इकलौती बेटी है।' तस्वीर में दिख रही महिला का राजेश से क्या संबंध है?",
    optA: "Sister",
    optB: "Aunt",
    optC: "Mother",
    optD: "Daughter",
    correctOpt: "A",
    explanation: "Rajesh's maternal grandmother's only daughter is Rajesh's mother. The woman's mother is also Rajesh's mother. Therefore, the woman in the photograph is Rajesh's sister.",
    difficulty: "EASY"
  },
  // 11. Reasoning Ability - Seating Arrangement
  {
    subject: "Reasoning Ability",
    chapter: "Seating Arrangement",
    text: "Six colleagues (P, Q, R, S, T, and U) are sitting in a row facing North. P sits third to the right of Q. Neither P nor Q sits at extreme ends of the row. R sits second to the left of P. S sits immediate right of R. Who sits at the extreme left end of the row?",
    text_hi: "छह सहकर्मी (P, Q, R, S, T और U) उत्तर की ओर मुख करके एक पंक्ति में बैठे हैं। P, Q के दायें से तीसरे स्थान पर बैठा है। न तो P और न ही Q पंक्ति के अंतिम छोर पर बैठे हैं। R, P के बाएं से दूसरे स्थान पर बैठा है। S, R के ठीक दायें बैठा है। पंक्ति के अंतिम बाएं छोर पर कौन बैठा है?",
    optA: "T or U",
    optB: "Q",
    optC: "R",
    optD: "S",
    correctOpt: "A",
    explanation: "Row has 6 positions: 1 to 6. Since neither P nor Q is at ends, and P is 3rd right of Q (Q _ _ P), Q must be at position 2 and P at position 5. Position 1 is at the extreme left, occupied by either T or U.",
    difficulty: "MEDIUM"
  },
  // 12. Reasoning Ability - Direction-Based Questions
  {
    subject: "Reasoning Ability",
    chapter: "Direction-Based Questions",
    text: "A courier starts from the RBI regional office and drives 15 km towards South. He takes a right turn and drives 8 km. What is the shortest distance and direction from his stopping point back to the RBI office?",
    text_hi: "एक कूरियर आरबीआई क्षेत्रीय कार्यालय से शुरू होता है और दक्षिण की ओर 15 किमी ड्राइव करता है। वह दायें मुड़ता है और 8 किमी ड्राइव करता है। उसके रुकने के स्थान से वापस आरबीआई कार्यालय की न्यूनतम दूरी और दिशा क्या है?",
    optA: "17 km, North-East",
    optB: "17 km, South-West",
    optC: "15 km, North",
    optD: "23 km, North-East",
    correctOpt: "A",
    explanation: "From office (0,0): South 15 km -> (0, -15). Right turn is West -> (-8, -15). Shortest distance back to office = √(8² + 15²) = √(64 + 225) = √289 = 17 km. Direction from stopping point back to office is North-East.",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING RBI ASSISTANT (PRELIMS) 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: RBI_ASSISTANT_PRELIMS.name },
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
        name: RBI_ASSISTANT_PRELIMS.name,
        category: RBI_ASSISTANT_PRELIMS.category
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

  for (const subjDef of RBI_ASSISTANT_PRELIMS.subjects) {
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

  // 3. Seed Authentic Sample Questions
  console.log("\n⚡ Seeding authentic RBI Assistant Prelims bilingual practice questions...");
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
          difficulty: q.difficulty || "EASY",
          year: 2026,
          shift: "Prelims Shift 1 (Official Practice)",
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

  // 4. Verification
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
    console.error("Error seeding RBI Assistant Prelims:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
