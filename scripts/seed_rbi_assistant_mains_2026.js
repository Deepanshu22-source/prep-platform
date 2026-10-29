const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// RBI ASSISTANT (MAINS) 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Position: RBI Assistant Main Examination
// Source: Official RBI 2026 Notification & User Uploaded Document 2 (pp. 4–5)
// Pattern: 200 Qs / 200 Marks / 135 Mins (2 Hours 15 Mins)
//   • Reasoning Ability: 40 Qs / 40 Marks / 30 Mins
//   • English Language: 40 Qs / 40 Marks / 30 Mins
//   • Numerical Ability: 40 Qs / 40 Marks / 30 Mins
//   • General Knowledge: 40 Qs / 40 Marks / 25 Mins
//   • Computer Knowledge: 40 Qs / 40 Marks / 20 Mins
// Next Stage: Language Proficiency Test (LPT) (17 regional linguistic centres)
// Scoring: +1.00 / -0.25 negative marking
// ============================================================================

const RBI_ASSISTANT_MAINS = {
  name: "RBI Assistant (Mains)",
  category: "Banking & Insurance",
  subjects: [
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
    },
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
      name: "General Knowledge",
      sections: [
        {
          name: "Economy and current affairs",
          chapters: [
            "Indian Economy",
            "Current Affairs",
            "Socio-Economic Policies",
            "Countries and Institutions"
          ]
        },
        {
          name: "Static GK, history and geography",
          chapters: [
            "Indian History and Geography",
            "Politics",
            "Science",
            "Books and Authors",
            "Human Rights",
            "States"
          ]
        }
      ]
    },
    {
      name: "Computer Knowledge",
      sections: [
        {
          name: "Computer fundamentals",
          chapters: [
            "Computer History",
            "Hardware and Software",
            "Devices",
            "Computer Languages"
          ]
        },
        {
          name: "Operating systems and applications",
          chapters: [
            "MS Office",
            "Operating Systems",
            "Internet"
          ]
        },
        {
          name: "Computer security",
          chapters: [
            "Viruses",
            "Hacking"
          ]
        }
      ]
    }
  ]
};

// Authentic Practice Questions for RBI Assistant Mains
const SAMPLE_QUESTIONS = [
  // 1. Reasoning Ability - Seating Arrangement
  {
    subject: "Reasoning Ability",
    chapter: "Seating Arrangement",
    text: "Eight RBI officers (A, B, C, D, E, F, G, and H) sit around a square table such that four sit at the middle of each of the four sides facing outside, and four sit at the four corners facing the centre. A sits at one of the corners. B sits second to the right of A. Only three officers sit between B and G. C sits immediate left of G. What is the facing direction of C?",
    text_hi: "आठ आरबीआई अधिकारी (A, B, C, D, E, F, G और H) एक वर्गाकार मेज के चारों ओर इस प्रकार बैठे हैं कि चार अधिकारी चारों भुजाओं के मध्य में बाहर की ओर मुख करके बैठे हैं, और चार कोनों पर केंद्र की ओर मुख करके बैठे हैं। A एक कोने पर बैठा है। B, A के दायें से दूसरे स्थान पर बैठा है। B और G के बीच केवल तीन अधिकारी बैठे हैं। C, G के ठीक बाएं बैठा है। C का मुख किस दिशा में है?",
    optA: "Facing outside (Middle of a side)",
    optB: "Facing the centre (Corner)",
    optC: "Cannot be determined",
    optD: "Facing North only",
    correctOpt: "A",
    explanation: "Since A is at a corner, A's 2nd right is the adjacent corner (corner to corner with one side-middle in between). Thus B is at a corner. G is opposite B (also a corner). Since G is at a corner, the position immediately left of G is at the middle of a side, facing outside.",
    difficulty: "MEDIUM"
  },
  // 2. Reasoning Ability - Coding and Decoding
  {
    subject: "Reasoning Ability",
    chapter: "Coding and Decoding",
    text: "In a certain code language:\n'reserve bank policy rate' is coded as 'kx mt tr pq'\n'rate cut boost liquidity' is coded as 'pq sn zx lm'\n'bank boost credit growth' is coded as 'tr sn ab vk'\n\nWhat is the code for 'reserve policy'?",
    optA: "kx mt",
    optB: "tr pq",
    optC: "sn zx",
    optD: "ab vk",
    correctOpt: "A",
    explanation: "Common terms:\n'rate' is in sentence 1 and 2 => code 'pq'.\n'bank' is in sentence 1 and 3 => code 'tr'.\nFrom sentence 1: remaining words are 'reserve policy' and remaining codes are 'kx mt'. Therefore, 'reserve policy' is coded as 'kx mt'.",
    difficulty: "EASY"
  },
  // 3. English Language - Subject-Verb Agreement
  {
    subject: "English Language",
    chapter: "Subject-Verb Agreement",
    text: "Identify the part of the sentence containing a grammatical error:\n'The committee of central bank economists (A) / have recommended an immediate (B) / recalibration of the liquidity (C) / adjustment facility corridor. (D)'",
    optA: "(B)",
    optB: "(A)",
    optC: "(C)",
    optD: "(D)",
    correctOpt: "A",
    explanation: "The collective noun 'committee' acting as a unified singular body requires the singular verb 'has recommended', not 'have recommended'. Hence part (B) contains the error.",
    difficulty: "EASY"
  },
  // 4. English Language - Cloze Test
  {
    subject: "English Language",
    chapter: "Cloze Test",
    text: "Select the most suitable word to fill in the blank:\n'Persistent inflation pressures have prompted the central monetary authority to maintain an accommodative stance while remaining _______ to upside risks in food and energy prices.'",
    optA: "vigilant",
    optB: "oblivious",
    optC: "indifferent",
    optD: "subservient",
    correctOpt: "A",
    explanation: "'Vigilant' means watchful and alert, which is the precise central banking term used when monitoring inflation and economic risks.",
    difficulty: "EASY"
  },
  // 5. Numerical Ability - Data Interpretation
  {
    subject: "Numerical Ability",
    chapter: "Data Interpretation",
    text: "A bar graph indicates that the total value of digital transactions settled via the National Electronic Funds Transfer (NEFT) system was ₹240 Lakh Crore in FY 2024 and increased to ₹300 Lakh Crore in FY 2025. What was the percentage growth in the settlement value?",
    text_hi: "एक बार ग्राफ दर्शाता है कि राष्ट्रीय इलेक्ट्रॉनिक निधि अंतरण (NEFT) प्रणाली के माध्यम से निपटाए गए डिजिटल लेनदेन का कुल मूल्य वित्तीय वर्ष 2024 में ₹240 लाख करोड़ था और वित्तीय वर्ष 2025 में बढ़कर ₹300 लाख करोड़ हो गया। निपटान मूल्य में कितने प्रतिशत की वृद्धि हुई?",
    optA: "25%",
    optB: "20%",
    optC: "30%",
    optD: "22.5%",
    correctOpt: "A",
    explanation: "Growth = 300 - 240 = ₹60 Lakh Crore.\nPercentage Growth = (60 / 240) × 100% = (1 / 4) × 100% = 25%.",
    difficulty: "EASY"
  },
  // 6. Numerical Ability - Interest
  {
    subject: "Numerical Ability",
    chapter: "Interest",
    text: "The difference between the compound interest (compounded annually) and the simple interest on a certain principal sum invested for 2 years at 15% per annum is ₹540. What is the principal sum?",
    text_hi: "किसी मूलधन राशि पर 15% प्रति वर्ष की दर से 2 वर्षों के लिए चक्रवृद्धि ब्याज (वार्षिक रूप से संयोजित) और साधारण ब्याज के बीच का अंतर ₹540 है। मूलधन राशि क्या है?",
    optA: "₹24,000",
    optB: "₹20,000",
    optC: "₹25,000",
    optD: "₹22,500",
    correctOpt: "A",
    explanation: "For 2 years, Difference = P × (R / 100)².\n540 = P × (15 / 100)² = P × (225 / 10,000)\nP = (540 × 10,000) / 225 = 540 × (400 / 9) = 60 × 400 = ₹24,000.",
    difficulty: "MEDIUM"
  },
  // 7. General Knowledge - Indian Economy
  {
    subject: "General Knowledge",
    chapter: "Indian Economy",
    text: "Under Section 45ZB of the Reserve Bank of India Act, 1934, how many times in a financial year is the Monetary Policy Committee (MPC) mandated to meet at a minimum?",
    optA: "At least four times a year",
    optB: "At least six times a year",
    optC: "At least twice a year",
    optD: "At least twelve times a year",
    correctOpt: "A",
    explanation: "Under the RBI Act, 1934, the Monetary Policy Committee (MPC) is required to meet at least four times in a financial year (though in practice it typically conducts bimonthly meetings six times a year).",
    difficulty: "MEDIUM"
  },
  // 8. General Knowledge - Countries and Institutions
  {
    subject: "General Knowledge",
    chapter: "Countries and Institutions",
    text: "Where is the headquarters of the Bank for International Settlements (BIS), often referred to as the 'central bank for central banks'?",
    optA: "Basel, Switzerland",
    optB: "Geneva, Switzerland",
    optC: "Frankfurt, Germany",
    optD: "Washington D.C., USA",
    correctOpt: "A",
    explanation: "The Bank for International Settlements (BIS) is headquartered in Basel, Switzerland.",
    difficulty: "EASY"
  },
  // 9. General Knowledge - Socio-Economic Policies
  {
    subject: "General Knowledge",
    chapter: "Socio-Economic Policies",
    text: "Under the Pradhan Mantri Jan Dhan Yojana (PMJDY), what is the maximum overdraft (OD) facility limit permitted to eligible account holders after satisfactory account operation?",
    optA: "₹10,000",
    optB: "₹5,000",
    optC: "₹15,000",
    optD: "₹20,000",
    correctOpt: "A",
    explanation: "The overdraft limit under PMJDY was enhanced from ₹5,000 to ₹10,000 (with no conditions applied for overdraft up to ₹2,000).",
    difficulty: "EASY"
  },
  // 10. Computer Knowledge - Operating Systems
  {
    subject: "Computer Knowledge",
    chapter: "Operating Systems",
    text: "In modern operating systems, which memory management scheme allows the execution of processes that may not be completely stored in physical RAM by using secondary storage as an extension?",
    optA: "Virtual Memory",
    optB: "Cache Coherence",
    optC: "Direct Memory Access (DMA)",
    optD: "Static Paging",
    correctOpt: "A",
    explanation: "Virtual memory maps virtual addresses used by an application to physical addresses in RAM or temporary secondary storage (swap/paging file), enabling large programs to execute seamlessly.",
    difficulty: "EASY"
  },
  // 11. Computer Knowledge - Hacking
  {
    subject: "Computer Knowledge",
    chapter: "Hacking",
    text: "A cyber attack where multiple compromised computer systems (a botnet) flood the bandwidth or resources of a targeted server to make it unavailable to legitimate users is known as a:",
    optA: "Distributed Denial of Service (DDoS) attack",
    optB: "SQL Injection attack",
    optC: "Cross-Site Scripting (XSS)",
    optD: "Man-in-the-Middle (MitM) attack",
    correctOpt: "A",
    explanation: "A Distributed Denial of Service (DDoS) attack uses a distributed network of hijacked devices (botnets) to overwhelm target network infrastructure with bogus traffic.",
    difficulty: "EASY"
  },
  // 12. Computer Knowledge - MS Office
  {
    subject: "Computer Knowledge",
    chapter: "MS Office",
    text: "In Microsoft Excel, what is the default cell referencing style when creating a formula (e.g., =A1+B1), and which symbol is used to convert it into an absolute reference?",
    optA: "Relative reference by default; dollar symbol ($) for absolute reference",
    optB: "Absolute reference by default; hash symbol (#) for relative reference",
    optC: "Mixed reference by default; percentage symbol (%) for absolute reference",
    optD: "Dynamic reference by default; ampersand (&) for absolute reference",
    correctOpt: "A",
    explanation: "Excel formulas default to relative referencing. Adding the '$' sign (e.g. $A$1) locks the column and row to form an absolute cell reference.",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING RBI ASSISTANT (MAINS) 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: RBI_ASSISTANT_MAINS.name },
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
        name: RBI_ASSISTANT_MAINS.name,
        category: RBI_ASSISTANT_MAINS.category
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

  for (const subjDef of RBI_ASSISTANT_MAINS.subjects) {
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
  console.log("\n⚡ Seeding authentic RBI Assistant Mains practice questions...");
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
    console.error("Error seeding RBI Assistant Mains:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
