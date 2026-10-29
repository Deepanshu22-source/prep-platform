const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// UPSC NDA & NA (NATIONAL DEFENCE ACADEMY & NAVAL ACADEMY) 2026 TAXONOMY
// Conducting Body: Union Public Service Commission (UPSC) - upsc.gov.in
// Scheme: Appendix-I of Official UPSC NDA Notification
//
// Stage 1: Paper I - Mathematics (Code 01)
//          120 Questions | 300 Marks | 150 Mins | +2.50 / -0.833 Marking Scheme
// Stage 2: Paper II - General Ability Test (GAT) (Code 02)
//          150 Questions | 600 Marks | 150 Mins | +4.00 / -1.333 Marking Scheme
// Category: Defence Exams
// ============================================================================

const NDA_PAPER_1 = {
  name: "NDA (Paper 1 - Mathematics)",
  category: "Defence Exams",
  subjects: [
    {
      name: "Mathematics",
      sections: [
        {
          name: "Algebra",
          chapters: [
            "Sets, Relations and Functions",
            "Complex Numbers",
            "Binary Numbers",
            "Progressions (AP, GP, HP)",
            "Quadratic Equations and Inequations",
            "Permutations and Combinations",
            "Binomial Theorem",
            "Logarithms",
            "Mathematical Induction & Principles"
          ]
        },
        {
          name: "Matrices and Determinants",
          chapters: [
            "Matrices and Operations",
            "Determinants and Cramer's Rule"
          ]
        },
        {
          name: "Trigonometry",
          chapters: [
            "Trigonometric Ratios and Identities",
            "Compound, Multiple and Submultiple Angles",
            "Inverse Trigonometric Functions",
            "Properties of Triangles & Heights and Distances"
          ]
        },
        {
          name: "Analytical Geometry of 2D and 3D",
          chapters: [
            "Cartesian System and Straight Lines",
            "Circles",
            "Conic Sections (Parabola, Ellipse, Hyperbola)",
            "Three-Dimensional Coordinate Geometry",
            "Lines and Planes in Space"
          ]
        },
        {
          name: "Differential Calculus",
          chapters: [
            "Functions, Limits and Continuity",
            "Differentiability and Methods of Differentiation",
            "Applications of Derivatives (Rate Measure, Tangents & Normals)",
            "Monotonicity and Maxima-Minima"
          ]
        },
        {
          name: "Integral Calculus and Differential Equations",
          chapters: [
            "Indefinite Integrals",
            "Definite Integrals and Area Under Curves",
            "Differential Equations"
          ]
        },
        {
          name: "Vector Algebra",
          chapters: [
            "Vectors and Basic Operations",
            "Dot and Cross Products of Vectors"
          ]
        },
        {
          name: "Statistics and Probability",
          chapters: [
            "Statistics and Measures of Dispersion",
            "Probability and Bayes' Theorem"
          ]
        }
      ]
    }
  ]
};

const NDA_PAPER_2 = {
  name: "NDA (Paper 2 - General Ability Test)",
  category: "Defence Exams",
  subjects: [
    {
      name: "English",
      sections: [
        {
          name: "Part A: English Language",
          chapters: [
            "Grammar and Sentence Correction",
            "Vocabulary (Synonyms, Antonyms & Idioms)",
            "Sentence Construction and Rearrangement",
            "Reading Comprehension"
          ]
        }
      ]
    },
    {
      name: "Physics",
      sections: [
        {
          name: "Part B: Physics (Section A)",
          chapters: [
            "Physical Properties of Matter, States & Mechanics",
            "Kinematics, Dynamics, Work, Energy & Power",
            "Gravitation & Planetary Motion",
            "Heat and Thermodynamics",
            "Optics and Wave Motion",
            "Electricity and Magnetism"
          ]
        }
      ]
    },
    {
      name: "Chemistry",
      sections: [
        {
          name: "Part B: Chemistry (Section B)",
          chapters: [
            "Matter, Chemical Changes & Laws of Combination",
            "Structure of Atom & Periodic Concepts",
            "Acids, Bases, Salts & Redox Reactions",
            "Important Elements, Compounds & Industrial Chemistry"
          ]
        }
      ]
    },
    {
      name: "General Science",
      sections: [
        {
          name: "Part B: General Science / Biology (Section C)",
          chapters: [
            "Cell Biology and Basis of Life",
            "Human Physiology, Nutrition & Organ Systems",
            "Health, Hygiene & Infectious Diseases"
          ]
        }
      ]
    },
    {
      name: "History & Freedom Movement",
      sections: [
        {
          name: "Part B: History & Culture (Section D)",
          chapters: [
            "Ancient and Medieval Indian History",
            "The Indian National Freedom Movement (1857–1947)",
            "Gandhian Era, Revolutionary Nationalism & Independence",
            "World History & Major Revolutions"
          ]
        }
      ]
    },
    {
      name: "Geography",
      sections: [
        {
          name: "Part B: Geography (Section E)",
          chapters: [
            "The Earth, Coordinate Systems & Motions",
            "Geomorphology and Internal Structure",
            "Climatology and Oceanography",
            "Physical Geography of India",
            "Economic and Human Geography of India"
          ]
        }
      ]
    },
    {
      name: "Current Events",
      sections: [
        {
          name: "Part B: Current Affairs & Defence (Section F)",
          chapters: [
            "National and International Affairs & Global Summits",
            "Defence Preparedness, Military Exercises & Scientific Developments"
          ]
        }
      ]
    }
  ]
};

// ============================================================================
// AUTHENTIC UPSC NDA PRACTICE QUESTIONS
// ============================================================================

const PAPER_1_QUESTIONS = [
  {
    subject: "Mathematics",
    chapter: "Complex Numbers",
    text: "If ω is a complex cube root of unity and ω ≠ 1, then what is the value of (1 - ω + ω²)(1 + ω - ω²)?",
    optA: "1",
    optB: "2",
    optC: "4",
    optD: "0",
    correctOpt: "C",
    explanation: "Since ω is a cube root of unity, 1 + ω + ω² = 0, so 1 + ω² = -ω and 1 + ω = -ω². Therefore, (1 - ω + ω²) = (-ω - ω) = -2ω, and (1 + ω - ω²) = (-ω² - ω²) = -2ω². Multiplying both terms gives (-2ω)(-2ω²) = 4ω³ = 4(1) = 4.",
    difficulty: "EASY"
  },
  {
    subject: "Mathematics",
    chapter: "Matrices and Operations",
    text: "If A is a square matrix of order 3 such that det(A) = 4, then what is the value of det(2A)?",
    optA: "8",
    optB: "16",
    optC: "32",
    optD: "64",
    correctOpt: "C",
    explanation: "For a square matrix A of order n and any scalar k, det(kA) = kⁿ det(A). Here n = 3, k = 2, and det(A) = 4. Hence, det(2A) = 2³ × det(A) = 8 × 4 = 32.",
    difficulty: "EASY"
  },
  {
    subject: "Mathematics",
    chapter: "Compound, Multiple and Submultiple Angles",
    text: "What is the value of sin 15°?",
    optA: "(√6 - √2)/4",
    optB: "(√6 + √2)/4",
    optC: "(√3 - 1)/(2√2)",
    optD: "Both A and C are correct",
    correctOpt: "D",
    explanation: "sin 15° = sin(45° - 30°) = sin 45° cos 30° - cos 45° sin 30° = (1/√2)(√3/2) - (1/√2)(1/2) = (√3 - 1)/(2√2). Multiplying numerator and denominator by √2 yields (√6 - √2)/4. Thus both expressions A and C are mathematically identical and correct.",
    difficulty: "MEDIUM"
  },
  {
    subject: "Mathematics",
    chapter: "Functions, Limits and Continuity",
    text: "What is the value of lim(x → 0) [(e^(3x) - 1) / sin(2x)]?",
    optA: "3/2",
    optB: "2/3",
    optC: "1",
    optD: "0",
    correctOpt: "A",
    explanation: "lim(x → 0) [(e^(3x) - 1) / sin(2x)] = lim(x → 0) [((e^(3x) - 1)/(3x) × 3x) / ( (sin(2x)/(2x)) × 2x )]. Since lim(u → 0) (e^u - 1)/u = 1 and lim(v → 0) sin(v)/v = 1, the limit simplifies to (1 × 3x) / (1 × 2x) = 3/2.",
    difficulty: "EASY"
  },
  {
    subject: "Mathematics",
    chapter: "Dot and Cross Products of Vectors",
    text: "If vector a and vector b are unit vectors and θ is the angle between them, then |a - b| is equal to:",
    optA: "2 cos(θ/2)",
    optB: "2 sin(θ/2)",
    optC: "sin(θ/2)",
    optD: "cos(θ/2)",
    correctOpt: "B",
    explanation: "|a - b|² = |a|² + |b|² - 2(a · b) = 1 + 1 - 2|a||b|cos θ = 2 - 2 cos θ = 2(1 - cos θ) = 2(2 sin²(θ/2)) = 4 sin²(θ/2). Taking the positive square root gives |a - b| = 2 sin(θ/2).",
    difficulty: "MEDIUM"
  },
  {
    subject: "Mathematics",
    chapter: "Probability and Bayes' Theorem",
    text: "Two fair dice are thrown simultaneously. What is the probability that the sum of the numbers appearing on the dice is 8 or greater?",
    optA: "5/12",
    optB: "7/36",
    optC: "15/36",
    optD: "5/18",
    correctOpt: "A",
    explanation: "Total outcomes = 36. Outcomes with sum ≥ 8: Sum 8: (2,6),(3,5),(4,4),(5,3),(6,2) [5 ways]; Sum 9: (3,6),(4,5),(5,4),(6,3) [4 ways]; Sum 10: (4,6),(5,5),(6,4) [3 ways]; Sum 11: (5,6),(6,5) [2 ways]; Sum 12: (6,6) [1 way]. Total favorable outcomes = 5 + 4 + 3 + 2 + 1 = 15. Probability = 15/36 = 5/12.",
    difficulty: "EASY"
  }
];

const PAPER_2_QUESTIONS = [
  {
    subject: "English",
    chapter: "Grammar and Sentence Correction",
    text: "Identify the part of the sentence containing an error: 'Neither of the two candidates (A) / have paid their subscription fee (B) / for the upcoming examination (C) / No error (D)'",
    optA: "Neither of the two candidates",
    optB: "have paid their subscription fee",
    optC: "for the upcoming examination",
    optD: "No error",
    correctOpt: "B",
    explanation: "'Neither of' takes a singular verb and singular pronoun. Thus, 'have paid their' should be corrected to 'has paid his/her subscription fee'.",
    difficulty: "EASY"
  },
  {
    subject: "English",
    chapter: "Vocabulary (Synonyms, Antonyms & Idioms)",
    text: "Select the word that is nearest in meaning (Synonym) to the underlined word: 'The General was admired for his TENACIOUS defense of the strategic post.'",
    optA: "Yielding",
    optB: "Resolute",
    optC: "Cowardly",
    optD: "Fragile",
    correctOpt: "B",
    explanation: "'Tenacious' means persistent, determined, and stubborn in adhering to a purpose or position. 'Resolute' is its closest synonym. 'Yielding' and 'fragile' are antonyms.",
    difficulty: "EASY"
  },
  {
    subject: "Physics",
    chapter: "Kinematics, Dynamics, Work, Energy & Power",
    text: "If the momentum of a body is increased by 50%, by what percentage does its kinetic energy increase?",
    optA: "50%",
    optB: "100%",
    optC: "125%",
    optD: "225%",
    correctOpt: "C",
    explanation: "Kinetic energy K = p² / (2m). If new momentum p' = 1.5p, then new kinetic energy K' = (1.5p)² / (2m) = 2.25 [p² / (2m)] = 2.25 K. The percentage increase = ((2.25 K - K) / K) × 100% = 125%.",
    difficulty: "MEDIUM"
  },
  {
    subject: "Physics",
    chapter: "Optics and Wave Motion",
    text: "Which of the following optical phenomena is primarily responsible for the twinkling of stars observed from Earth?",
    optA: "Total internal reflection of starlight",
    optB: "Atmospheric refraction of starlight",
    optC: "Diffraction of light by clouds",
    optD: "Dispersion of light by moisture",
    correctOpt: "B",
    explanation: "Twinkling of stars is caused by atmospheric refraction of starlight passing through layers of air with continuously varying temperatures and refractive indices.",
    difficulty: "EASY"
  },
  {
    subject: "Chemistry",
    chapter: "Matter, Chemical Changes & Laws of Combination",
    text: "Which one of the following is NOT a chemical change?",
    optA: "Rusting of iron",
    optB: "Curdling of milk",
    optC: "Boiling of water to form steam",
    optD: "Burning of a candle wick",
    correctOpt: "C",
    explanation: "Boiling of water is a physical change because only the state of matter changes from liquid to gas without changing the molecular composition (H₂O). Rusting, curdling, and combustion involve chemical reactions.",
    difficulty: "EASY"
  },
  {
    subject: "General Science",
    chapter: "Human Physiology, Nutrition & Organ Systems",
    text: "Which vitamin is synthesized in the human skin through the action of ultraviolet sunlight rays?",
    optA: "Vitamin A",
    optB: "Vitamin C",
    optC: "Vitamin D",
    optD: "Vitamin K",
    correctOpt: "C",
    explanation: "Vitamin D (cholecalciferol) is synthesized in human skin when 7-dehydrocholesterol absorbs ultraviolet-B (UVB) radiation from sunlight.",
    difficulty: "EASY"
  },
  {
    subject: "History & Freedom Movement",
    chapter: "The Indian National Freedom Movement (1857–1947)",
    text: "Who was the Viceroy of India when the Indian National Congress (INC) was established in 1885?",
    optA: "Lord Ripon",
    optB: "Lord Dufferin",
    optC: "Lord Curzon",
    optD: "Lord Dalhousie",
    correctOpt: "B",
    explanation: "Lord Dufferin was the Viceroy of India when the Indian National Congress was founded in December 1885 in Bombay under the leadership of A.O. Hume.",
    difficulty: "EASY"
  },
  {
    subject: "Geography",
    chapter: "Physical Geography of India",
    text: "Which one of the following mountain passes connects Srinagar with Leh in Jammu & Kashmir / Ladakh?",
    optA: "Nathu La",
    optB: "Zoji La",
    optC: "Shipki La",
    optD: "Rohtang Pass",
    correctOpt: "B",
    explanation: "Zoji La pass is located on National Highway 1 between Srinagar and Leh in the Western Himalayas. Nathu La connects Sikkim with Tibet; Shipki La is in Himachal Pradesh connecting with Tibet.",
    difficulty: "MEDIUM"
  },
  {
    subject: "Current Events",
    chapter: "Defence Preparedness, Military Exercises & Scientific Developments",
    text: "Where is the headquarters of the Indian Army's Eastern Command located?",
    optA: "Lucknow",
    optB: "Kolkata",
    optC: "Shillong",
    optD: "Pune",
    correctOpt: "B",
    explanation: "The Eastern Command of the Indian Army is headquartered at Fort William in Kolkata, West Bengal. Central Command is in Lucknow, and Southern Command is in Pune.",
    difficulty: "EASY"
  }
];

// ============================================================================
// MAIN SEED EXECUTION
// ============================================================================

async function seedExamPhase(phaseDef, questionsList) {
  console.log(`\n=====================================================================`);
  console.log(`⚡ SEEDING: ${phaseDef.name} [${phaseDef.category}]`);
  console.log(`=====================================================================`);

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: phaseDef.name },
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
        name: phaseDef.name,
        category: phaseDef.category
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

  for (const subjDef of phaseDef.subjects) {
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
  console.log(`\n⚡ Seeding authentic practice questions for ${phaseDef.name}...`);
  let questionsAdded = 0;

  for (const q of questionsList) {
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
          shift: "UPSC Official NDA Model (2026 Cycle)",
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
  console.log(`\n🎉 SUMMARY: ${finalPhase.name}`);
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
}

async function main() {
  console.log("=====================================================================");
  console.log("🇮🇳 SEEDING OFFICIAL UPSC NDA & NA 2026 EXAMINATION TAXONOMY");
  console.log("=====================================================================");

  // Seed Paper 1 (Mathematics)
  await seedExamPhase(NDA_PAPER_1, PAPER_1_QUESTIONS);

  // Seed Paper 2 (General Ability Test)
  await seedExamPhase(NDA_PAPER_2, PAPER_2_QUESTIONS);

  console.log("\n=====================================================================");
  console.log("✅ BOTH NDA EXAM PHASES SUCCESSFULLY SEEDED AND VERIFIED!");
  console.log("=====================================================================");
}

main()
  .catch((e) => {
    console.error("Error seeding NDA 2026:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
