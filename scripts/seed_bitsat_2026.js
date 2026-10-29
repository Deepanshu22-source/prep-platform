const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// BITSAT 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Exam: Birla Institute of Technology and Science Admission Test (BITSAT 2026)
// Source: Official BITSAT 2026 Brochure & User Uploaded MARKS App Syllabus
// Pattern: 130 Questions / 390 Marks / 180 Minutes (3 Hours)
//   • Mathematics: 40 Qs / 120 Marks
//   • Physics: 30 Qs / 90 Marks
//   • Chemistry: 30 Qs / 90 Marks
//   • English Proficiency: 10 Qs / 30 Marks
//   • Logical Reasoning: 20 Qs / 60 Marks
//   • (Optional: 12 Bonus Questions for completing all 130)
// Scoring: +3.00 for correct, -1.00 for incorrect, 0 for unattempted
// Category: Engineering Entrance
// ============================================================================

const BITSAT = {
  name: "BITSAT",
  category: "Engineering Entrance",
  subjects: [
    {
      name: "Mathematics",
      sections: [
        {
          name: "Algebra",
          chapters: [
            "Basic Math",
            "Complex Numbers",
            "Quadratic Equations",
            "Permutations & Combinations (P&C)",
            "Binomial Theorem",
            "Sequences & Series",
            "Matrices",
            "Determinants"
          ]
        },
        {
          name: "Trigonometry",
          chapters: [
            "Trigonometry",
            "Trigonometric Equations",
            "Properties of Triangles",
            "Inverse Trigonometric Functions (ITF)"
          ]
        },
        {
          name: "Coordinate Geometry",
          chapters: [
            "Straight Lines",
            "Pair of Lines",
            "Circle",
            "Parabola",
            "Ellipse",
            "Hyperbola",
            "3D Geometry"
          ]
        },
        {
          name: "Calculus",
          chapters: [
            "Functions",
            "Limits",
            "C&D",
            "Differentiation",
            "Applications of Derivatives (AOD)",
            "Indefinite Integration",
            "Definite Integration",
            "Area Under Curves",
            "Differential Equations"
          ]
        },
        {
          name: "Vectors and Applied Mathematics",
          chapters: [
            "Vector Algebra",
            "Statistics",
            "Probability",
            "Linear Programming",
            "Mathematical Induction",
            "Mathematical Reasoning",
            "Sets & Relations",
            "Heights & Distances"
          ]
        }
      ]
    },
    {
      name: "Physics",
      sections: [
        {
          name: "Mechanics",
          chapters: [
            "Math in Physics",
            "Units & Dimensions",
            "Motion in 1D",
            "Motion in 2D",
            "Laws of Motion",
            "Work, Power & Energy",
            "Centre of Mass (COM) & Collisions",
            "Rotational Motion",
            "Gravitation"
          ]
        },
        {
          name: "Properties of Matter & Thermodynamics",
          chapters: [
            "Properties of Solids",
            "Properties of Fluids",
            "Thermal Properties",
            "Thermodynamics",
            "Kinetic Theory of Gases (KTG)"
          ]
        },
        {
          name: "Oscillations & Waves",
          chapters: [
            "Oscillations",
            "Waves & Sound"
          ]
        },
        {
          name: "Electrodynamics",
          chapters: [
            "Electrostatics",
            "Capacitance",
            "Current Electricity",
            "Magnetism & Current",
            "Magnetic Properties",
            "Electromagnetic Induction (EMI)",
            "AC Circuits",
            "Electromagnetic Waves"
          ]
        },
        {
          name: "Optics & Modern Physics",
          chapters: [
            "Ray Optics",
            "Wave Optics",
            "Dual Nature",
            "Atomic Physics",
            "Nuclear Physics",
            "Semiconductors",
            "Experimental Physics"
          ]
        }
      ]
    },
    {
      name: "Chemistry",
      sections: [
        {
          name: "Physical Chemistry",
          chapters: [
            "Mole Concept",
            "Atomic Structure",
            "States of Matter",
            "Thermodynamics (C)",
            "Chemical Equilibrium",
            "Ionic Equilibrium",
            "Redox Reactions",
            "Solid State",
            "Solutions",
            "Chemical Kinetics"
          ]
        },
        {
          name: "Inorganic Chemistry",
          chapters: [
            "Periodic Table",
            "Chemical Bonding",
            "Hydrogen",
            "s-Block",
            "p-Block (Groups 13–14)",
            "p-Block (Groups 15–18)",
            "d- and f-Block Elements",
            "Coordination Compounds",
            "Metallurgy"
          ]
        },
        {
          name: "Organic Chemistry",
          chapters: [
            "General Organic Chemistry (GOC)",
            "Hydrocarbons",
            "Haloalkanes & Haloarenes",
            "Alcohols, Phenols & Ethers",
            "Aldehydes & Ketones",
            "Carboxylic Acids",
            "Amines",
            "Biomolecules",
            "Polymers",
            "Everyday Chemistry",
            "Environmental Chemistry"
          ]
        },
        {
          name: "Applied & Analytical Chemistry",
          chapters: [
            "Surface Chemistry",
            "Electrochemistry",
            "Practical Chemistry"
          ]
        }
      ]
    },
    {
      name: "English Proficiency",
      sections: [
        {
          name: "English Proficiency",
          chapters: [
            "Grammar & Usage",
            "Vocabulary",
            "Reading Comprehension",
            "Composition & Sentence Rearrangement"
          ]
        }
      ]
    },
    {
      name: "Logical Reasoning",
      sections: [
        {
          name: "Logical Reasoning",
          chapters: [
            "Verbal Reasoning",
            "Non-Verbal Reasoning"
          ]
        }
      ]
    }
  ]
};

// Authentic BITSAT Practice Questions (+3 / -1 scheme)
const SAMPLE_QUESTIONS = [
  // 1. Mathematics - Complex Numbers
  {
    subject: "Mathematics",
    chapter: "Complex Numbers",
    text: "If ω is a complex cube root of unity, then the value of (1 - ω + ω²)⁵ + (1 + ω - ω²)⁵ is equal to:",
    optA: "32",
    optB: "-32",
    optC: "16",
    optD: "-16",
    correctOpt: "A",
    explanation: "Since 1 + ω + ω² = 0, we have 1 + ω² = -ω and 1 + ω = -ω².\nTherefore:\n(1 - ω + ω²)⁵ = (-ω - ω)⁵ = (-2ω)⁵ = -32ω⁵ = -32ω².\n(1 + ω - ω²)⁵ = (-ω² - ω²)⁵ = (-2ω²)⁵ = -32ω¹⁰ = -32ω.\nSum = -32(ω² + ω) = -32(-1) = 32.",
    difficulty: "EASY"
  },
  // 2. Mathematics - Definite Integration
  {
    subject: "Mathematics",
    chapter: "Definite Integration",
    text: "The value of the definite integral \\int_{0}^{\\pi/2} \\frac{\\sin^3 x}{\\sin^3 x + \\cos^3 x} dx is:",
    optA: "\\pi / 4",
    optB: "\\pi / 2",
    optC: "\\pi",
    optD: "1",
    correctOpt: "A",
    explanation: "Using King's property: \\int_{a}^{b} f(x) dx = \\int_{a}^{b} f(a+b-x) dx.\nI = \\int_{0}^{\\pi/2} \\frac{\\sin^3 x}{\\sin^3 x + \\cos^3 x} dx\nI = \\int_{0}^{\\pi/2} \\frac{\\cos^3 x}{\\cos^3 x + \\sin^3 x} dx\nAdding both gives 2I = \\int_{0}^{\\pi/2} 1 dx = \\pi/2 => I = \\pi/4.",
    difficulty: "EASY"
  },
  // 3. Mathematics - Vector Algebra
  {
    subject: "Mathematics",
    chapter: "Vector Algebra",
    text: "If \\vec{a}, \\vec{b}, and \\vec{c} are unit vectors such that \\vec{a} + \\vec{b} + \\vec{c} = \\vec{0}, then the value of \\vec{a} \\cdot \\vec{b} + \\vec{b} \\cdot \\vec{c} + \\vec{c} \\cdot \\vec{a} is:",
    optA: "-3/2",
    optB: "3/2",
    optC: "-3",
    optD: "0",
    correctOpt: "A",
    explanation: "|\\vec{a} + \\vec{b} + \\vec{c}|² = |\\vec{a}|² + |\\vec{b}|² + |\\vec{c}|² + 2(\\vec{a}\\cdot\\vec{b} + \\vec{b}\\cdot\\vec{c} + \\vec{c}\\cdot\\vec{a}) = 0.\nSince |\\vec{a}| = |\\vec{b}| = |\\vec{c}| = 1, we get 1 + 1 + 1 + 2S = 0 => 2S = -3 => S = -3/2.",
    difficulty: "EASY"
  },
  // 4. Physics - Rotational Motion
  {
    subject: "Physics",
    chapter: "Rotational Motion",
    text: "A solid sphere and a hollow sphere of identical mass and radius roll down without slipping from the top of an inclined plane from rest. The ratio of their translational velocities at the bottom of the incline is:",
    optA: "\\sqrt{25/21}",
    optB: "\\sqrt{14/15}",
    optC: "\\sqrt{7/5}",
    optD: "\\sqrt{10/7}",
    correctOpt: "A",
    explanation: "For pure rolling on an incline: v = \\sqrt{2gh / (1 + k²/R²)}.\nFor solid sphere: k²/R² = 2/5 => 1 + k²/R² = 7/5 => v_solid = \\sqrt{10gh/7}.\nFor hollow sphere: k²/R² = 2/3 => 1 + k²/R² = 5/3 => v_hollow = \\sqrt{6gh/5}.\nRatio v_solid / v_hollow = \\sqrt{(10/7) / (6/5)} = \\sqrt{50/42} = \\sqrt{25/21}.",
    difficulty: "MEDIUM"
  },
  // 5. Physics - Current Electricity
  {
    subject: "Physics",
    chapter: "Current Electricity",
    text: "In a potentiometer wire experiment of length 10 m and resistance 20 Ω, a cell of emf 2 V and internal resistance 5 Ω is connected in series. What is the potential gradient along the potentiometer wire?",
    optA: "0.16 V/m",
    optB: "0.20 V/m",
    optC: "0.08 V/m",
    optD: "0.24 V/m",
    correctOpt: "A",
    explanation: "Total resistance in primary circuit = R_wire + r = 20 + 5 = 25 Ω.\nCurrent I = E / R_total = 2 / 25 = 0.08 A.\nPotential drop across 10 m wire = I × R_wire = 0.08 × 20 = 1.6 V.\nPotential gradient k = V / L = 1.6 V / 10 m = 0.16 V/m.",
    difficulty: "EASY"
  },
  // 6. Physics - Dual Nature
  {
    subject: "Physics",
    chapter: "Dual Nature",
    text: "The de Broglie wavelength of an electron accelerated through a potential difference of 100 V is approximately:",
    optA: "1.227 Å",
    optB: "0.123 Å",
    optC: "12.27 Å",
    optD: "0.012 Å",
    correctOpt: "A",
    explanation: "For an electron, λ = 12.27 / \\sqrt{V} Å.\nWith V = 100 V: λ = 12.27 / \\sqrt{100} = 12.27 / 10 = 1.227 Å.",
    difficulty: "EASY"
  },
  // 7. Chemistry - Coordination Compounds
  {
    subject: "Chemistry",
    chapter: "Coordination Compounds",
    text: "According to Crystal Field Theory, the electronic configuration of d⁶ in a high-spin octahedral complex is:",
    optA: "t_{2g}^4 e_g^2",
    optB: "t_{2g}^6 e_g^0",
    optC: "t_{2g}^3 e_g^3",
    optD: "t_{2g}^5 e_g^1",
    correctOpt: "A",
    explanation: "In a high-spin octahedral field, Δ_o < P (pairing energy), so electrons first enter t_{2g} and e_g singly before pairing. For d⁶, 3 electrons occupy t_{2g}, 2 occupy e_g, and the 6th pairs in t_{2g}, yielding t_{2g}⁴ e_g².",
    difficulty: "EASY"
  },
  // 8. Chemistry - Chemical Kinetics
  {
    subject: "Chemistry",
    chapter: "Chemical Kinetics",
    text: "For a first-order reaction, the time required for 99.9% completion is approximately how many times the half-life (t_{1/2}) of the reaction?",
    optA: "10 times",
    optB: "2 times",
    optC: "5 times",
    optD: "100 times",
    correctOpt: "A",
    explanation: "t = (2.303 / k) log(100 / (100 - 99.9)) = (2.303 / k) log(1000) = (2.303 × 3) / k.\nSince t_{1/2} = 0.693 / k = (2.303 × 0.301) / k, t_{99.9%} / t_{1/2} = 3 / 0.301 ≈ 10.",
    difficulty: "EASY"
  },
  // 9. Chemistry - General Organic Chemistry (GOC)
  {
    subject: "Chemistry",
    chapter: "General Organic Chemistry (GOC)",
    text: "Which of the following carbocations is the most stable?",
    optA: "Tropylium cation (C₇H₇⁺)",
    optB: "Triphenylmethyl cation ((C₆H₅)₃C⁺)",
    optC: "tert-Butyl cation ((CH₃)₃C⁺)",
    optD: "Benzyl cation (C₆H₅CH₂⁺)",
    correctOpt: "A",
    explanation: "The tropylium cation (cycloheptatrienyl cation) is planar, completely conjugated with 6 π electrons ((4n + 2) π where n = 1), and is aromatic, conferring exceptional thermodynamic stability.",
    difficulty: "MEDIUM"
  },
  // 10. English Proficiency - Grammar & Usage
  {
    subject: "English Proficiency",
    chapter: "Grammar & Usage",
    text: "Select the correct option to fill in the blank:\n'Had the research scholars _______ the experimental protocol diligently, the anomalous contamination would not have occurred.'",
    optA: "followed",
    optB: "follow",
    optC: "following",
    optD: "have followed",
    correctOpt: "A",
    explanation: "In third conditional inverted sentences: 'Had + subject + past participle (V3)... would have + V3'. Hence, 'followed' is the correct past participle.",
    difficulty: "EASY"
  },
  // 11. Logical Reasoning - Verbal Reasoning
  {
    subject: "Logical Reasoning",
    chapter: "Verbal Reasoning",
    text: "Find the odd pair out among the following:\n(A) Volume : Litre\n(B) Force : Newton\n(C) Resistance : Ohm\n(D) Pressure : Joule",
    optA: "D",
    optB: "A",
    optC: "B",
    optD: "C",
    correctOpt: "A",
    explanation: "Volume is measured in Litres, Force in Newtons, Resistance in Ohms. But Pressure is measured in Pascals (N/m²), whereas Joule is the SI unit of Work and Energy. Hence (D) is the odd pair.",
    difficulty: "EASY"
  },
  // 12. Logical Reasoning - Non-Verbal Reasoning
  {
    subject: "Logical Reasoning",
    chapter: "Non-Verbal Reasoning",
    text: "A standard six-faced die has numbers 1 through 6 on its faces. If two opposite faces always sum to 7, which of the following pairs cannot be on adjacent faces?",
    optA: "1 and 6",
    optB: "2 and 3",
    optC: "3 and 5",
    optD: "4 and 6",
    correctOpt: "A",
    explanation: "Since opposite faces sum to 7 (1 opposite 6, 2 opposite 5, 3 opposite 4), opposite faces cannot be adjacent to each other. Therefore, 1 and 6 cannot be on adjacent faces.",
    difficulty: "EASY"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING BITSAT 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: BITSAT.name },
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
        name: BITSAT.name,
        category: BITSAT.category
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

  for (const subjDef of BITSAT.subjects) {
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
  console.log("\n⚡ Seeding authentic BITSAT (+3 / -1) practice questions...");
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
          difficulty: q.difficulty || "MEDIUM",
          year: 2026,
          shift: "Session 1 (Official Practice)",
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
    console.error("Error seeding BITSAT:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
