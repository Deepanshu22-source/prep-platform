const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// ICSE CLASS 10TH OFFICIAL TAXONOMY & AUTHENTIC SEED DATA (2025–2026)
// Council for the Indian School Certificate Examinations (CISCE)
// Official Portal: cisce.org (Regulations & Syllabuses)
// Evaluation: 80 Marks External Board Theory + 20 Marks Internal Assessment
// Scoring: +1.00 per correct answer / 0.00 negative marking (School Board Standard)
// Category: School Boards
// ============================================================================

const ICSE_CLASS_10 = {
  name: "ICSE Class 10th",
  category: "School Boards",
  subjects: [
    {
      name: "Mathematics",
      sections: [
        {
          name: "Commercial Mathematics",
          chapters: [
            "Goods and Services Tax (GST)",
            "Banking",
            "Shares and Dividends"
          ]
        },
        {
          name: "Algebra",
          chapters: [
            "Linear Inequations",
            "Quadratic Equations",
            "Ratio and Proportion",
            "Factorisation of Polynomials",
            "Matrices",
            "Arithmetic and Geometric Progression"
          ]
        },
        {
          name: "Geometry",
          chapters: [
            "Similarity",
            "Loci",
            "Circles"
          ]
        },
        {
          name: "Coordinate Geometry",
          chapters: [
            "Coordinate Geometry"
          ]
        },
        {
          name: "Mensuration",
          chapters: [
            "Mensuration (Cylinder, Cone, Sphere)"
          ]
        },
        {
          name: "Trigonometry",
          chapters: [
            "Trigonometry (Identities, Heights and Distances)"
          ]
        },
        {
          name: "Statistics and Probability",
          chapters: [
            "Statistics",
            "Probability"
          ]
        }
      ]
    },
    {
      name: "Physics",
      sections: [
        {
          name: "Force, Work, Power and Energy",
          chapters: [
            "Turning Forces and Moments",
            "Work, Energy and Power",
            "Machines"
          ]
        },
        {
          name: "Light",
          chapters: [
            "Refraction at Plane Surfaces",
            "Refraction through Lenses",
            "Spectrum"
          ]
        },
        {
          name: "Sound",
          chapters: [
            "Sound and Vibrations"
          ]
        },
        {
          name: "Electricity and Magnetism",
          chapters: [
            "Current Electricity",
            "Household Circuits",
            "Electromagnetism"
          ]
        },
        {
          name: "Heat",
          chapters: [
            "Calorimetry"
          ]
        },
        {
          name: "Modern Physics",
          chapters: [
            "Radioactivity"
          ]
        }
      ]
    },
    {
      name: "Chemistry",
      sections: [
        {
          name: "Periodic Properties and Chemical Bonding",
          chapters: [
            "Periodic Properties",
            "Chemical Bonding"
          ]
        },
        {
          name: "Acids, Bases, Salts and Analytical Chemistry",
          chapters: [
            "Acids, Bases and Salts",
            "Analytical Chemistry"
          ]
        },
        {
          name: "Mole Concept and Electrolysis",
          chapters: [
            "Mole Concept and Stoichiometry",
            "Electrolysis"
          ]
        },
        {
          name: "Metallurgy and Study of Compounds",
          chapters: [
            "Metallurgy",
            "Study of Compounds (HCl, NH3, HNO3, H2SO4)",
            "Metals and Alloys"
          ]
        },
        {
          name: "Organic Chemistry",
          chapters: [
            "Organic Chemistry"
          ]
        }
      ]
    },
    {
      name: "Biology",
      sections: [
        {
          name: "Basic Biology",
          chapters: [
            "Cell Division and Chromosomes",
            "Genetics"
          ]
        },
        {
          name: "Plant Physiology",
          chapters: [
            "Absorption by Roots",
            "Transpiration",
            "Photosynthesis",
            "Chemical Coordination in Plants"
          ]
        },
        {
          name: "Human Physiology",
          chapters: [
            "Circulatory System",
            "Excretory System",
            "Nervous System",
            "Sense Organs",
            "Endocrine Glands",
            "Reproductive System"
          ]
        },
        {
          name: "Human Evolution, Population and Pollution",
          chapters: [
            "Human Evolution and Population",
            "Pollution and Health"
          ]
        }
      ]
    },
    {
      name: "History & Civics",
      sections: [
        {
          name: "Civics",
          chapters: [
            "The Union Legislature",
            "The Union Executive",
            "The Judiciary"
          ]
        },
        {
          name: "History",
          chapters: [
            "The First War of Independence (1857)",
            "Growth of Nationalism and Muslim League",
            "Mass Phase and Mahatma Gandhi",
            "Forward Bloc and INA",
            "Independence and Partition of India",
            "The World Wars and Dictatorships",
            "The United Nations and NAM"
          ]
        }
      ]
    },
    {
      name: "Geography",
      sections: [
        {
          name: "Map Work and Topography",
          chapters: [
            "Topographical Maps",
            "Map of India"
          ]
        },
        {
          name: "Geography of India",
          chapters: [
            "Climate of India",
            "Soil Resources",
            "Natural Vegetation",
            "Water Resources",
            "Mineral and Energy Resources",
            "Agriculture in India",
            "Manufacturing Industries",
            "Transport",
            "Waste Management"
          ]
        }
      ]
    },
    {
      name: "English Language",
      sections: [
        {
          name: "English Language",
          chapters: [
            "Essay Writing",
            "Letter Writing",
            "Notice and Email Writing",
            "Reading Comprehension",
            "Functional Grammar"
          ]
        }
      ]
    },
    {
      name: "Literature in English",
      sections: [
        {
          name: "Drama",
          chapters: [
            "Drama (The Merchant of Venice / Prescribed Play)"
          ]
        },
        {
          name: "Prose",
          chapters: [
            "Prose (Short Stories Collection)"
          ]
        },
        {
          name: "Poetry",
          chapters: [
            "Poetry (Poems Collection)"
          ]
        }
      ]
    },
    {
      name: "Computer Applications",
      sections: [
        {
          name: "OOP and Java Basics",
          chapters: [
            "OOP Concepts and Java Revision",
            "Class and Objects",
            "Constructors"
          ]
        },
        {
          name: "Methods and Data Structures",
          chapters: [
            "User-Defined Methods",
            "Arrays (1D and 2D)",
            "String Handling"
          ]
        },
        {
          name: "Advanced Concepts and Library",
          chapters: [
            "Library Classes and Wrapper Classes",
            "Encapsulation and Access Specifiers"
          ]
        }
      ]
    }
  ]
};

// Authentic ICSE Class 10th Practice Questions
const SAMPLE_QUESTIONS = [
  // 1. Mathematics - Goods and Services Tax (GST)
  {
    subject: "Mathematics",
    chapter: "Goods and Services Tax (GST)",
    text: "A dealer in Mumbai buys an article from a manufacturer in Mumbai at a marked price of ₹12,000 at a discount of 20%. If the rate of GST is 18%, calculate the amount of CGST and SGST paid by the dealer.",
    optA: "CGST = ₹864, SGST = ₹864",
    optB: "CGST = ₹1,080, SGST = ₹1,080",
    optC: "CGST = ₹960, SGST = ₹960",
    optD: "CGST = ₹720, SGST = ₹720",
    correctOpt: "A",
    explanation: "Discounted Price = ₹12,000 - 20% of 12,000 = ₹12,000 - ₹2,400 = ₹9,600.\nSince the transaction is intra-state (within Maharashtra), GST is shared equally:\nCGST = 9% of ₹9,600 = 0.09 × 9,600 = ₹864.\nSGST = 9% of ₹9,600 = ₹864.",
    difficulty: "EASY"
  },
  // 2. Mathematics - Banking
  {
    subject: "Mathematics",
    chapter: "Banking",
    text: "Priya opens a Recurring Deposit account in a bank and deposits ₹1,000 per month for 2 years (24 months). If the bank pays simple interest at 10% per annum, what is the maturity value she receives?",
    optA: "₹26,500",
    optB: "₹25,800",
    optC: "₹27,000",
    optD: "₹26,000",
    correctOpt: "A",
    explanation: "Total Principal Deposited = P × n = 1,000 × 24 = ₹24,000.\nTotal Interest I = P × [n(n + 1) / (2 × 12)] × (r / 100)\nI = 1,000 × [(24 × 25) / 24] × (10 / 100) = 1,000 × 25 × 0.10 = ₹2,500.\nMaturity Value = Deposited Amount + Interest = ₹24,000 + ₹2,500 = ₹26,500.",
    difficulty: "EASY"
  },
  // 3. Physics - Machines
  {
    subject: "Physics",
    chapter: "Machines",
    text: "A block and tackle pulley system has 5 pulleys. If an effort of 200 N is needed to raise a load of 800 N, what is the mechanical advantage (MA) and the efficiency of the pulley system?",
    optA: "MA = 4.0, Efficiency = 80%",
    optB: "MA = 5.0, Efficiency = 100%",
    optC: "MA = 3.5, Efficiency = 70%",
    optD: "MA = 4.5, Efficiency = 90%",
    correctOpt: "A",
    explanation: "Mechanical Advantage (MA) = Load / Effort = 800 / 200 = 4.0.\nVelocity Ratio (VR) for a 5-pulley system = number of pulleys = 5.\nEfficiency η = (MA / VR) × 100% = (4 / 5) × 100% = 80%.",
    difficulty: "EASY"
  },
  // 4. Physics - Refraction through Lenses
  {
    subject: "Physics",
    chapter: "Refraction through Lenses",
    text: "An object is placed at a distance of 30 cm in front of a convex lens of focal length 20 cm. What is the nature and position of the image formed?",
    optA: "Real, inverted and at a distance of 60 cm behind the lens",
    optB: "Virtual, erect and at a distance of 60 cm in front of the lens",
    optC: "Real, inverted and at a distance of 30 cm behind the lens",
    optD: "Real, inverted and at a distance of 50 cm behind the lens",
    correctOpt: "A",
    explanation: "Using lens formula: 1/f = 1/v - 1/u.\nHere f = +20 cm, u = -30 cm.\n1/v = 1/f + 1/u = 1/20 - 1/30 = (3 - 2) / 60 = 1/60 => v = +60 cm.\nSince v is positive, the image is real, inverted, and 60 cm behind the lens.",
    difficulty: "EASY"
  },
  // 5. Chemistry - Periodic Properties
  {
    subject: "Chemistry",
    chapter: "Periodic Properties",
    text: "Across a period from left to right in the Modern Periodic Table, which of the following properties generally decreases?",
    optA: "Atomic radius",
    optB: "Ionization energy",
    optC: "Electronegativity",
    optD: "Non-metallic character",
    correctOpt: "A",
    explanation: "As we move across a period from left to right, nuclear charge increases while the number of shells remains constant. The stronger nuclear pull pulls electrons closer to the nucleus, causing atomic radius to decrease.",
    difficulty: "EASY"
  },
  // 6. Chemistry - Electrolysis
  {
    subject: "Chemistry",
    chapter: "Electrolysis",
    text: "During the electrolysis of acidified water using platinum electrodes, what is the ratio of the volume of hydrogen gas collected at the cathode to oxygen gas collected at the anode?",
    optA: "2 : 1",
    optB: "1 : 2",
    optC: "1 : 1",
    optD: "4 : 1",
    correctOpt: "A",
    explanation: "Reaction at cathode: 2H⁺ + 2e⁻ → H₂.\nReaction at anode: 4OH⁻ - 4e⁻ → 2H₂O + O₂.\nOverall stoichiometry shows that 2 volumes of H₂ gas are produced for every 1 volume of O₂ gas (2 : 1 ratio).",
    difficulty: "EASY"
  },
  // 7. Biology - Genetics
  {
    subject: "Biology",
    chapter: "Genetics",
    text: "In a monohybrid cross between a homozygous pure tall pea plant (TT) and a homozygous pure dwarf pea plant (tt), what is the phenotypic ratio obtained in the F2 generation?",
    optA: "3 Tall : 1 Dwarf",
    optB: "1 Tall : 2 Medium : 1 Dwarf",
    optC: "All Tall",
    optD: "9 : 3 : 3 : 1",
    correctOpt: "A",
    explanation: "F1 generation yields heterozygous tall plants (Tt). Self-pollinating F1 (Tt × Tt) produces genotypes 1 TT : 2 Tt : 1 tt. Since T is dominant over t, 3 plants appear tall and 1 appears dwarf, giving a phenotypic ratio of 3 : 1.",
    difficulty: "EASY"
  },
  // 8. History & Civics - The Union Legislature
  {
    subject: "History & Civics",
    chapter: "The Union Legislature",
    text: "Under the Constitution of India, who presides over a joint sitting of both Houses of Parliament in case of a deadlock on an ordinary bill?",
    optA: "The Speaker of the Lok Sabha",
    optB: "The President of India",
    optC: "The Vice-President of India (Chairman of Rajya Sabha)",
    optD: "The Prime Minister of India",
    correctOpt: "A",
    explanation: "Under Article 118(4) of the Indian Constitution, a joint sitting of both Houses of Parliament is summoned by the President but is presided over by the Speaker of the Lok Sabha.",
    difficulty: "EASY"
  },
  // 9. Geography - Climate of India
  {
    subject: "Geography",
    chapter: "Climate of India",
    text: "Which atmospheric phenomenon is primarily responsible for winter rainfall in North and North-Western India, which is highly beneficial for the Rabi wheat crop?",
    optA: "Western Disturbances originating from the Mediterranean Sea",
    optB: "South-West Monsoon winds",
    optC: "Tropical Cyclones from the Arabian Sea",
    optD: "Kalbaisakhi thunderstorms",
    correctOpt: "A",
    explanation: "Western Disturbances are temperate cyclonic depressions originating in the Mediterranean Sea brought to northwestern India by subtropical westerly jet streams, bringing winter rain crucial for wheat cultivation.",
    difficulty: "EASY"
  },
  // 10. Computer Applications - String Handling
  {
    subject: "Computer Applications",
    chapter: "String Handling",
    text: "What will be the output of the following Java expression?\nString s = \"COMPUTER\";\nSystem.out.println(s.substring(2, 5));",
    optA: "\"MPU\"",
    optB: "\"MPUT\"",
    optC: "\"OMP\"",
    optD: "\"OMPU\"",
    correctOpt: "A",
    explanation: "In Java, `substring(beginIndex, endIndex)` extracts characters from `beginIndex` (inclusive) to `endIndex` (exclusive).\nIndices for \"COMPUTER\": C(0), O(1), M(2), P(3), U(4), T(5), E(6), R(7).\nCharacters at indices 2, 3, 4 are 'M', 'P', 'U'. Output is \"MPU\".",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING ICSE CLASS 10TH OFFICIAL CISCE TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: ICSE_CLASS_10.name },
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
        name: ICSE_CLASS_10.name,
        category: ICSE_CLASS_10.category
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

  for (const subjDef of ICSE_CLASS_10.subjects) {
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
  console.log("\n⚡ Seeding authentic ICSE Class 10th practice questions...");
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
          optA: q.optA,
          optB: q.optB,
          optC: q.optC,
          optD: q.optD,
          correctAnswer: q.correctOpt,
          aiExplanation: { en: q.explanation },
          difficulty: q.difficulty || "EASY",
          year: 2026,
          shift: "Board Model (CISCE Official Curriculum)",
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
    console.error("Error seeding ICSE Class 10:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
