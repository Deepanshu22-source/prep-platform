const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// CLASS 12TH BOARD TAXONOMIES (CBSE & ISC) — SCIENCE & COMMERCE
// ============================================================================

const CBSE_12_SCIENCE = {
  name: "CBSE Class 12th Board (Science)",
  category: "School Boards",
  subjects: {
    "Physics": [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
      "Electromagnetic Waves",
      "Ray Optics and Optical Instruments",
      "Wave Optics",
      "Dual Nature of Radiation and Matter",
      "Atoms",
      "Nuclei",
      "Semiconductor Electronics: Materials, Devices and Simple Circuits"
    ],
    "Chemistry": [
      "Solutions",
      "Electrochemistry",
      "Chemical Kinetics",
      "The d- and f-Block Elements",
      "Coordination Compounds",
      "Haloalkanes and Haloarenes",
      "Alcohols, Phenols and Ethers",
      "Aldehydes, Ketones and Carboxylic Acids",
      "Amines",
      "Biomolecules"
    ],
    "Mathematics": [
      "Relations and Functions",
      "Inverse Trigonometric Functions",
      "Matrices",
      "Determinants",
      "Continuity and Differentiability",
      "Application of Derivatives",
      "Integrals",
      "Application of Integrals",
      "Differential Equations",
      "Vector Algebra",
      "Three Dimensional Geometry",
      "Linear Programming",
      "Probability"
    ],
    "Biology": [
      "Sexual Reproduction in Flowering Plants",
      "Human Reproduction",
      "Reproductive Health",
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
      "Human Health and Disease",
      "Microbes in Human Welfare",
      "Biotechnology: Principles and Processes",
      "Biotechnology and its Applications",
      "Organisms and Populations",
      "Ecosystem",
      "Biodiversity and Conservation"
    ],
    "English Core": [
      // Flamingo Prose
      "The Last Lesson",
      "Lost Spring",
      "Deep Water",
      "The Rattrap",
      "Indigo",
      "Poets and Pancakes",
      "The Interview",
      "Going Places",
      // Flamingo Poetry
      "My Mother at Sixty-Six",
      "Keeping Quiet",
      "A Thing of Beauty",
      "A Roadside Stand",
      "Aunt Jennifer's Tigers",
      // Vistas
      "The Third Level",
      "The Tiger King",
      "Journey to the End of the Earth",
      "The Enemy",
      "On the Face of It",
      "Memories of Childhood"
    ]
  }
};

const CBSE_12_COMMERCE = {
  name: "CBSE Class 12th Board (Commerce)",
  category: "School Boards",
  subjects: {
    "Accountancy": [
      "Accounting for Partnership Firms — Fundamentals",
      "Goodwill: Nature and Valuation",
      "Change in Profit Sharing Ratio among Existing Partners",
      "Admission of a Partner",
      "Retirement and Death of a Partner",
      "Dissolution of a Partnership Firm",
      "Accounting for Share Capital",
      "Issue and Redemption of Debentures",
      "Financial Statements of a Company",
      "Accounting Ratios",
      "Cash Flow Statement"
    ],
    "Business Studies": [
      "Nature and Significance of Management",
      "Principles of Management",
      "Business Environment",
      "Planning",
      "Organising",
      "Staffing",
      "Directing",
      "Controlling",
      "Financial Management",
      "Financial Markets",
      "Marketing Management",
      "Consumer Protection"
    ],
    "Economics": [
      // Macroeconomics
      "National Income and Related Aggregates",
      "Money and Banking",
      "Determination of Income and Employment",
      "Government Budget and the Economy",
      "Balance of Payments & Foreign Exchange",
      // Indian Economic Development
      "Indian Economy on the Eve of Independence",
      "Indian Economy (1950–1990)",
      "Liberalisation, Privatisation and Globalisation (LPG)",
      "Human Capital Formation in India",
      "Rural Development",
      "Employment: Growth, Informalisation and Other Issues",
      "Environment and Sustainable Development",
      "Comparative Development Experiences of India and Its Neighbours"
    ],
    "Mathematics": [
      "Relations and Functions",
      "Matrices and Determinants",
      "Continuity and Differentiability",
      "Application of Derivatives",
      "Integrals",
      "Differential Equations",
      "Probability",
      "Linear Programming",
      "Financial Mathematics",
      "Linear Inequalities & Time Series"
    ],
    "English Core": [
      "The Last Lesson",
      "Lost Spring",
      "Deep Water",
      "The Rattrap",
      "Indigo",
      "My Mother at Sixty-Six",
      "Keeping Quiet",
      "A Thing of Beauty",
      "The Third Level",
      "The Tiger King",
      "The Enemy",
      "Formal Letter & Notice Writing",
      "Report Writing & Article Writing"
    ]
  }
};

const ISC_12_SCIENCE = {
  name: "ISC Class 12th (Science)",
  category: "School Boards",
  subjects: {
    "Physics": [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
      "Electromagnetic Waves",
      "Ray Optics and Optical Instruments",
      "Wave Optics",
      "Dual Nature of Radiation and Matter",
      "Atoms",
      "Nuclei",
      "Semiconductor Electronics"
    ],
    "Chemistry": [
      "Solutions",
      "Electrochemistry",
      "Chemical Kinetics",
      "d- and f-Block Elements",
      "Coordination Compounds",
      "Haloalkanes and Haloarenes",
      "Alcohols, Phenols and Ethers",
      "Aldehydes, Ketones and Carboxylic Acids",
      "Organic Compounds Containing Nitrogen",
      "Biomolecules"
    ],
    "Mathematics": [
      "Relations and Functions",
      "Inverse Trigonometric Functions",
      "Matrices",
      "Determinants",
      "Continuity and Differentiability",
      "Application of Derivatives",
      "Integrals",
      "Application of Integrals",
      "Differential Equations",
      "Vectors",
      "Three Dimensional Geometry",
      "Linear Programming",
      "Probability"
    ],
    "Biology": [
      "Reproduction in Organisms & Flowering Plants",
      "Human Reproduction and Reproductive Health",
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
      "Human Health and Diseases",
      "Microbes in Human Welfare",
      "Biotechnology: Principles and Processes",
      "Biotechnology and its Applications",
      "Organisms and Populations",
      "Ecosystem",
      "Biodiversity and its Conservation",
      "Environmental Issues"
    ],
    "English": [
      "The Tempest (Drama)",
      "Reverie: A Collection of ISC Poems",
      "Echoes: A Collection of ISC Short Stories",
      "Directed Writing & Proposal Writing",
      "Grammar and Functional Language Skills"
    ]
  }
};

const ISC_12_COMMERCE = {
  name: "ISC Class 12th (Commerce)",
  category: "School Boards",
  subjects: {
    "Accounts": [
      "Partnership Accounts: Fundamentals",
      "Goodwill and Change in Profit Sharing Ratio",
      "Reconstitution: Admission of a Partner",
      "Reconstitution: Retirement and Death of a Partner",
      "Dissolution of a Partnership Firm",
      "Joint Stock Company: Issue of Shares",
      "Joint Stock Company: Issue of Debentures",
      "Redemption of Debentures",
      "Final Accounts of Companies",
      "Financial Statement Analysis & Comparative Statements",
      "Cash Flow Statement"
    ],
    "Commerce": [
      "Business Environment",
      "Financing: Capital Structure and Sources of Finance",
      "Banking: Latest Trends and Fintech",
      "Management: Principles and Functions",
      "Planning, Organising and Staffing",
      "Directing and Controlling",
      "Marketing Concept and Functions",
      "Marketing Mix (4 Ps)",
      "Consumer Protection",
      "Insurance and Transport in Commerce"
    ],
    "Economics": [
      "Theory of Demand and Elasticity of Demand",
      "Theory of Supply and Elasticity of Supply",
      "Theory of Consumer Behaviour (Utility & Indifference Curve)",
      "Theory of Production and Cost",
      "Forms of Market and Price Determination",
      "National Income and Circular Flow of Income",
      "Money and Banking",
      "Theory of Income and Employment",
      "Government Budget and the Economy",
      "Balance of Payments and Foreign Exchange Rates",
      "Fiscal Policy and Monetary Policy"
    ],
    "Business Studies": [
      "Human Resource Management",
      "Job Analysis and Recruitment",
      "Training and Development",
      "Staff Morale and Motivation",
      "Staff Remuneration",
      "Staff Leadership and Communication",
      "Staff Appraisal and Promotion",
      "Industrial Relations and Trade Unions",
      "Business Communication and E-Commerce"
    ],
    "English": [
      "The Tempest (Drama)",
      "Reverie: ISC Poems",
      "Echoes: ISC Short Stories",
      "Proposal Writing & Report Writing",
      "Grammar and Comprehension"
    ]
  }
};

const EXAM_DEFINITIONS = [
  CBSE_12_SCIENCE,
  CBSE_12_COMMERCE,
  ISC_12_SCIENCE,
  ISC_12_COMMERCE
];

// Sample board questions for Class 12
function getSampleQuestion(examName, subjectName) {
  const sLower = subjectName.toLowerCase();

  if (sLower.includes("physics")) {
    return {
      chapterName: "Electric Charges and Fields",
      text: "Two point charges +3 µC and +8 µC repel each other with a force of 40 N. If a charge of -5 µC is added to each of them, the new force between them will be:",
      text_hi: "दो बिंदु आवेश +3 µC और +8 µC एक दूसरे को 40 N के बल से प्रतिकर्षित करते हैं। यदि उनमें से प्रत्येक में -5 µC का आवेश जोड़ दिया जाए, तो उनके बीच नया बल क्या होगा?",
      optA: "10 N (attractive)",
      optA_hi: "10 N (आकर्षण)",
      optB: "10 N (repulsive)",
      optB_hi: "10 N (प्रतिकर्षण)",
      optC: "20 N (attractive)",
      optC_hi: "20 N (आकर्षण)",
      optD: "40 N (attractive)",
      optD_hi: "40 N (आकर्षण)",
      correctAnswer: "A",
      idealTime: 40,
      difficulty: "MEDIUM",
      aiExplanation: {
        explanation: "Initial: F₁ = k * (3 * 8) / r² = 24k / r² = 40 N. After adding -5 µC, new charges are q₁' = 3 - 5 = -2 µC and q₂' = 8 - 5 = +3 µC. New force F₂ = k * |-2 * 3| / r² = 6k / r². Since 24k/r² = 40 N, 6k/r² = 40 / 4 = 10 N. Because charges have opposite signs, the force is attractive.",
        explanation_hi: "प्रारंभिक बल: F₁ = 24k/r² = 40 N। -5 µC जोड़ने पर नए आवेश -2 µC और +3 µC हो जाते हैं। नया बल F₂ = 6k/r² = 40/4 = 10 N। विपरीत आवेश होने के कारण प्रकृति आकर्षण होगी।"
      }
    };
  } else if (sLower.includes("chem")) {
    return {
      chapterName: "Solutions",
      text: "Which of the following colligative properties is most commonly used for the determination of molar masses of polymers and biomolecules?",
      text_hi: "बहुलकों (Polymers) और जैव-अणुओं के आणविक द्रव्यमान के निर्धारण के लिए निम्नलिखित में से किस अणुसंख्य गुणधर्म (Colligative property) का सबसे अधिक उपयोग किया जाता है?",
      optA: "Relative lowering of vapour pressure",
      optA_hi: "वाष्प दाब का आपेक्षिक अवनमन",
      optB: "Elevation of boiling point",
      optB_hi: "क्वथनांक का उन्नयन",
      optC: "Depression of freezing point",
      optC_hi: "हिमांक का अवनमन",
      optD: "Osmotic pressure",
      optD_hi: "परासरण दाब",
      correctAnswer: "D",
      aiExplanation: {
        explanation: "Osmotic pressure measurement is widely used for determining molar masses of proteins, polymers, and macromolecules because it can be measured at room temperature and uses molarity instead of molality.",
        explanation_hi: "परासरण दाब विधि का उपयोग प्रोटीनों और बहुलकों के मोलर द्रव्यमान निर्धारण हेतु किया जाता है क्योंकि इसका मापन कमरे के तापमान पर संभव है तथा इसका परिमाण मापने योग्य होता है।"
      }
    };
  } else if (sLower.includes("math")) {
    return {
      chapterName: "Matrices",
      text: "If A is a square matrix of order 3 such that |A| = 5, then the value of |adj(A)| is:",
      text_hi: "यदि A कोटि 3 का एक वर्ग आव्यूह है जिससे |A| = 5 है, तो |adj(A)| का मान क्या होगा?",
      optA: "5",
      optA_hi: "5",
      optB: "25",
      optB_hi: "25",
      optC: "125",
      optC_hi: "125",
      optD: "1/5",
      optD_hi: "1/5",
      correctAnswer: "B",
      idealTime: 30,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "For any square matrix A of order n, |adj(A)| = |A|^(n - 1). Here n = 3 and |A| = 5. Therefore, |adj(A)| = 5^(3 - 1) = 5² = 25.",
        explanation_hi: "कोटि n के वर्ग आव्यूह के लिए |adj(A)| = |A|^(n-1) होता है। यहाँ n = 3 और |A| = 5। अतः |adj(A)| = 5² = 25।"
      }
    };
  } else if (sLower.includes("bio")) {
    return {
      chapterName: "Sexual Reproduction in Flowering Plants",
      text: "In an angiosperm, the functional megaspore develops into:",
      text_hi: "आवृतबीजी पादपों (Angiosperms) में कार्यशील गुरुबीजाणु किसमें विकसित होता है?",
      optA: "Embryo sac",
      optA_hi: "भ्रूणकोष (Embryo sac)",
      optB: "Endosperm",
      optB_hi: "भ्रूणपोष (Endosperm)",
      optC: "Ovule",
      optC_hi: "बीजांड (Ovule)",
      optD: "Pollen sac",
      optD_hi: "परागकोष (Pollen sac)",
      correctAnswer: "A",
      idealTime: 25,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "In flowering plants, of the four megaspores formed after meiosis, three degenerate and one functional megaspore undergoes three mitotic divisions to develop into the 7-celled, 8-nucleate female gametophyte (embryo sac).",
        explanation_hi: "कार्यशील गुरुबीजाणु 3 सूत्री विभाजनों द्वारा 7-कोशिकीय एवं 8-केंद्रकीय मादा युग्मकोद्भिद (भ्रूणकोष) का निर्माण करता है।"
      }
    };
  } else if (sLower.includes("account")) {
    return {
      chapterName: "Accounting for Partnership Firms — Fundamentals",
      text: "In the absence of a partnership deed, the rate of interest allowed on a partner's loan to the firm is:",
      text_hi: "साझेदारी संलेख के अभाव में, फर्म को दिए गए साझेदार के ऋण पर ब्याज की अनुमत दर क्या है?",
      optA: "6% per annum (Simple Interest)",
      optA_hi: "6% वार्षिक (साधारण ब्याज)",
      optB: "10% per annum",
      optB_hi: "10% वार्षिक",
      optC: "12% per annum",
      optC_hi: "12% वार्षिक",
      optD: "No interest is allowed",
      optD_hi: "कोई ब्याज नहीं दिया जाता",
      correctAnswer: "A",
      idealTime: 20,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "As per the Indian Partnership Act, 1932, in the absence of an agreement, interest on advances/loans given by a partner is allowed at 6% p.a. as a charge against profits.",
        explanation_hi: "भारतीय साझेदारी अधिनियम, 1932 के अनुसार, संलेख के अभाव में साझेदार के ऋण पर 6% प्रति वर्ष की दर से ब्याज प्रभारित किया जाता है।"
      }
    };
  } else if (sLower.includes("business") || sLower.includes("commerce")) {
    return {
      chapterName: "Principles of Management",
      text: "Which principle of scientific management propounded by F.W. Taylor emphasizes that there should be an equal division of work and responsibility between workers and management?",
      text_hi: "एफ.डब्ल्यू. टेलर द्वारा प्रतिपादित वैज्ञानिक प्रबंधन का कौन सा सिद्धांत श्रमिकों और प्रबंधन के बीच कार्य और उत्तरदायित्व के समान विभाजन पर बल देता है?",
      optA: "Cooperation, not Individualism",
      optA_hi: "सहयोग न कि व्यक्तिवाद",
      optB: "Science, not Rule of Thumb",
      optB_hi: "विज्ञान न कि रूढ़िवादिता",
      optC: "Harmony, not Discord",
      optC_hi: "सद्भाव न कि विवाद",
      optD: "Maximum Output",
      optD_hi: "अधिकतम उत्पादन",
      correctAnswer: "A",
      idealTime: 25,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "'Cooperation, not Individualism' is an extension of 'Harmony, not Discord' and stresses that management and workers should work hand-in-hand with equal division of responsibility.",
        explanation_hi: "'सहयोग न कि व्यक्तिवाद' सिद्धांत प्रबंधन और कर्मचारियों के बीच उत्तरदायित्व के उचित और समान विभाजन की वकालत करता है।"
      }
    };
  } else if (sLower.includes("econ")) {
    return {
      chapterName: "Money and Banking",
      text: "If the Legal Reserve Ratio (LRR) is 20%, what is the value of the Money Multiplier?",
      text_hi: "यदि वैधानिक आरक्षित अनुपात (LRR) 20% है, तो मुद्रा गुणक (Money Multiplier) का मान क्या होगा?",
      optA: "2",
      optA_hi: "2",
      optB: "5",
      optB_hi: "5",
      optC: "10",
      optC_hi: "10",
      optD: "20",
      optD_hi: "20",
      correctAnswer: "B",
      idealTime: 25,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Money Multiplier = 1 / LRR = 1 / 0.20 = 5. This means an initial deposit can generate total credit up to 5 times its value.",
        explanation_hi: "मुद्रा गुणक = 1 / LRR = 1 / 0.20 = 5। इसका तात्पर्य है कि बैंक प्रारंभिक जमा का 5 गुना ऋण सृजित कर सकते हैं।"
      }
    };
  } else {
    return {
      chapterName: "The Last Lesson",
      text: "In Alphonse Daudet's 'The Last Lesson', what was Franz expected to be prepared with for school that morning?",
      text_hi: "अल्फोंस डोडे की 'The Last Lesson' कहानी में फ्रांज को उस सुबह स्कूल के लिए क्या तैयार करके जाने की उम्मीद थी?",
      optA: "Rules for Participles",
      optA_hi: "पार्टिसिपल्स (Participles) के नियम",
      optB: "French Verb Conjugations",
      optB_hi: "क्रिया रूप",
      optC: "History dates",
      optC_hi: "इतिहास की तिथियाँ",
      optD: "Poetry recitation",
      optD_hi: "कविता पाठ",
      correctAnswer: "A",
      idealTime: 20,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "M. Hamel had announced that he would question the students on participles, and Franz admitted he did not know the first word about them.",
        explanation_hi: "एम. हेमल ने घोषणा की थी कि वे पार्टिसिपल्स के नियमों पर प्रश्न पूछेंगे, जिसके बारे में फ्रांज को कुछ भी नहीं पता था।"
      }
    };
  }
}

async function main() {
  console.log("==================================================================");
  console.log("⚡ SEEDING CLASS 12 BOARDS: CBSE & ISC (SCIENCE & COMMERCE)");
  console.log("==================================================================");

  let totalPhases = 0;
  let totalSubjects = 0;
  let totalChapters = 0;
  let totalQuestions = 0;

  for (const examDef of EXAM_DEFINITIONS) {
    console.log(`\n-------------------------------------------------------------`);
    console.log(`📌 Processing Phase: '${examDef.name}' (${examDef.category})`);
    console.log(`-------------------------------------------------------------`);

    let phase = await prisma.examPhase.findFirst({
      where: { name: examDef.name },
      include: {
        subjects: {
          include: { chapters: true }
        }
      }
    });

    if (!phase) {
      phase = await prisma.examPhase.create({
        data: {
          name: examDef.name,
          category: examDef.category
        },
        include: {
          subjects: {
            include: { chapters: true }
          }
        }
      });
      console.log(`✓ Created new ExamPhase: '${examDef.name}'`);
    } else {
      console.log(`✓ Located existing ExamPhase: '${examDef.name}'`);
    }
    totalPhases++;

    for (const [subjName, chapList] of Object.entries(examDef.subjects)) {
      let subj = phase.subjects.find(s => s.name.toLowerCase().trim() === subjName.toLowerCase().trim());
      if (!subj) {
        subj = await prisma.subject.create({
          data: {
            name: subjName,
            examPhaseId: phase.id
          },
          include: { chapters: true }
        });
        console.log(`  + Created Subject: '${subjName}'`);
      } else {
        console.log(`  ✓ Matched Subject: '${subjName}'`);
      }
      totalSubjects++;

      // Seed chapters
      const existingChaps = await prisma.chapter.findMany({
        where: { subjectId: subj.id }
      });
      const chapMap = new Map(existingChaps.map(c => [c.name.toLowerCase().trim(), c]));

      let newChapCount = 0;
      let firstChap = null;

      for (const chapName of chapList) {
        const key = chapName.toLowerCase().trim();
        let chap = chapMap.get(key);
        if (!chap) {
          chap = await prisma.chapter.create({
            data: {
              name: chapName,
              subjectId: subj.id
            }
          });
          chapMap.set(key, chap);
          newChapCount++;
        }
        if (!firstChap) firstChap = chap;
        totalChapters++;
      }

      console.log(`    ↳ '${subjName}': ${chapList.length} Chapters total (${newChapCount} newly inserted).`);

      // Seed sample board question
      const existingQCount = await prisma.question.count({
        where: { examPhaseId: phase.id, subjectId: subj.id }
      });

      if (existingQCount === 0 && firstChap) {
        const sq = getSampleQuestion(examDef.name, subjName);
        await prisma.question.create({
          data: {
            text: sq.text,
            text_hi: sq.text_hi,
            optA: sq.optA,
            optA_hi: sq.optA_hi,
            optB: sq.optB,
            optB_hi: sq.optB_hi,
            optC: sq.optC,
            optC_hi: sq.optC_hi,
            optD: sq.optD,
            optD_hi: sq.optD_hi,
            correctAnswer: sq.correctAnswer,
            aiExplanation: sq.aiExplanation,
            idealTime: sq.idealTime,
            difficulty: sq.difficulty,
            examPhaseId: phase.id,
            subjectId: subj.id,
            chapterId: firstChap.id,
            year: 2024,
            shift: "Main Board Exam"
          }
        });
        totalQuestions++;
        console.log(`    ✓ Seeded authentic Board sample question for '${subjName}'`);
      }
    }
  }

  console.log("\n==================================================================");
  console.log("🎉 ALL CLASS 12 BOARDS (CBSE & ISC) SUCCESSFULLY SEEDED IN DB!");
  console.log(`Summary:`);
  console.log(`- Exam Phases:   ${totalPhases}`);
  console.log(`- Total Subjects: ${totalSubjects}`);
  console.log(`- Total Chapters: ${totalChapters}`);
  console.log(`- New Questions:  ${totalQuestions}`);
  console.log("==================================================================");
}

main()
  .catch((e) => {
    console.error("❌ Fatal Seeding Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
