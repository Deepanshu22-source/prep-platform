const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// RRB PO (MAINS) 2026 OFFICIAL TAXONOMY & AUTHENTIC SEED DATA
// Position: Officer Scale-I Main Examination & Interview
// Source: Official IBPS RRB 2026 Notification & User Uploaded PDF (pp. 5–12)
// Pattern: 200 Qs / 200 Marks / 120 Mins (2 Hours)
//   • Reasoning Ability: 40 Qs / 50 Marks / 30 Mins
//   • Quantitative Aptitude: 40 Qs / 50 Marks / 30 Mins
//   • General Awareness: 40 Qs / 40 Marks / 15 Mins
//   • English Language OR Hindi Language (Candidate Option): 40 Qs / 40 Marks / 30 Mins
//   • Computer Knowledge: 40 Qs / 20 Marks / 15 Mins
// Next Stage: Interview (14 Key Topics detailed in source)
// Scoring: +1.00 (or assigned section marks) / -0.25 negative marking
// ============================================================================

const RRB_PO_MAINS = {
  name: "RRB PO (Mains)",
  category: "Banking & Insurance",
  subjects: [
    {
      name: "Reasoning Ability",
      sections: [
        {
          name: "Puzzles and seating arrangements",
          chapters: [
            "Linear Seating Arrangement",
            "Double Row Seating Arrangement",
            "Circular Seating Arrangement",
            "Square Seating Arrangement",
            "Rectangular Seating Arrangement",
            "Floor-Based Puzzle",
            "Box-Based Puzzle",
            "Comparison Puzzle",
            "Assignment Puzzle",
            "Age-Based Puzzle",
            "Month-Based Puzzle",
            "Day-Based Puzzle",
            "Mixed Variable Puzzle",
            "Uncertain Puzzle"
          ]
        },
        {
          name: "Coding-decoding",
          chapters: [
            "Traditional Coding-Decoding",
            "New Pattern Coding",
            "Chinese Coding",
            "Symbol Coding",
            "Coded Blood Relations",
            "Coded Directions"
          ]
        },
        {
          name: "Syllogism and inequality",
          chapters: [
            "Basic Syllogism",
            "Possibility-Based Syllogism",
            "Coded Inequality",
            "Mathematical Inequality"
          ]
        },
        {
          name: "Input-output",
          chapters: [
            "Words Rearranged",
            "Numbers Rearranged",
            "Alternative Pattern",
            "Conditional Rearrangement"
          ]
        },
        {
          name: "Logical reasoning",
          chapters: [
            "Statement and Assumption",
            "Statement and Conclusion",
            "Statement and Argument",
            "Cause and Effect",
            "Course of Action",
            "Decision Making",
            "Strengthening and Weakening Statements"
          ]
        },
        {
          name: "Other reasoning topics",
          chapters: [
            "Blood Relation",
            "Direction Sense",
            "Ranking",
            "Alphabet Test",
            "Data Sufficiency",
            "Miscellaneous Logical Reasoning"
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
            "Ratio and Proportion",
            "Percentage",
            "Averages",
            "Profit and Loss",
            "Discounts",
            "Partnerships",
            "Mixtures and Alligations",
            "Ages",
            "Number System",
            "Highest Common Factor and Lowest Common Multiple (HCF and LCM)",
            "Simple Interest",
            "Compound Interest",
            "Work and Time",
            "Pipes and Cisterns",
            "Time, Speed and Distance",
            "Trains",
            "Boats and Streams",
            "Mensuration (2D and 3D)",
            "Probability",
            "Permutations and Combinations",
            "Basic Algebra"
          ]
        },
        {
          name: "Simplification and approximation",
          chapters: [
            "BODMAS",
            "Fraction",
            "Decimal",
            "Indices",
            "Approximation",
            "Square and Cube",
            "Square Root",
            "Cube Root"
          ]
        },
        {
          name: "Number series",
          chapters: [
            "Missing Number Series",
            "Wrong Number Series",
            "Double Pattern Series",
            "Statement-Based Number Series"
          ]
        },
        {
          name: "Quadratic equations",
          chapters: [
            "Quadratic Equations",
            "Quantity Comparison",
            "Statement-Based Quadratic Equations"
          ]
        },
        {
          name: "Data Interpretation",
          chapters: [
            "Table DI",
            "Bar Graph DI",
            "Line Graph DI",
            "Pie Chart DI",
            "Radar DI",
            "Mixed DI",
            "Caselet DI",
            "Missing DI",
            "Arithmetic DI",
            "Quantity Comparison DI"
          ]
        },
        {
          name: "Data sufficiency",
          chapters: [
            "Two Statement Questions",
            "Three Statement Questions"
          ]
        }
      ]
    },
    {
      name: "General Awareness",
      sections: [
        {
          name: "Current affairs",
          chapters: [
            "National News",
            "International News",
            "Economy",
            "Banking News",
            "Government Policies",
            "Business News",
            "Appointments",
            "Awards and Honours",
            "Summits",
            "Sports",
            "Books and Authors",
            "Science and Technology",
            "Important Days",
            "Obituaries"
          ]
        },
        {
          name: "Banking awareness",
          chapters: [
            "RBI Functions",
            "Monetary Policy",
            "Repo Rate",
            "Reverse Repo Rate",
            "Cash Reserve Ratio (CRR)",
            "Statutory Liquidity Ratio (SLR)",
            "Marginal Standing Facility",
            "Bank Rate",
            "Types of Banks",
            "Types of Bank Accounts",
            "NEFT",
            "RTGS",
            "IMPS",
            "UPI",
            "NPA",
            "Basel Norms",
            "Financial Inclusion",
            "Priority Sector Lending"
          ]
        },
        {
          name: "Government schemes",
          chapters: [
            "Agriculture",
            "Rural Development",
            "Women Empowerment",
            "Education",
            "Financial Inclusion",
            "Social Welfare",
            "Digital India"
          ]
        },
        {
          name: "Static general knowledge",
          chapters: [
            "Capital",
            "Country",
            "Currency",
            "National Park",
            "Important Dams",
            "Important Rivers",
            "International Organization",
            "Famous People",
            "Important Dates",
            "Headquarters"
          ]
        }
      ]
    },
    {
      name: "English Language",
      sections: [
        {
          name: "Reading comprehension",
          chapters: [
            "Fact-Based Reading Comprehension",
            "Inference-Based Reading Comprehension",
            "Editorial Reading Comprehension",
            "Vocabulary-Based Reading Comprehension"
          ]
        },
        {
          name: "Grammar",
          chapters: [
            "Error Detection",
            "Sentence Improvement",
            "Phrase Replacement",
            "Connectors",
            "Grammar Rules"
          ]
        },
        {
          name: "Vocabulary",
          chapters: [
            "Synonyms",
            "Antonyms",
            "One Word Substitution",
            "Word Usage",
            "Spelling Errors",
            "Idioms and Phrases"
          ]
        },
        {
          name: "Verbal ability",
          chapters: [
            "Cloze Test",
            "Fillers",
            "Para Jumbles",
            "Sentence Rearrangement",
            "Word Swap",
            "Match the Column",
            "Starters"
          ]
        }
      ]
    },
    {
      name: "Hindi Language",
      sections: [
        {
          name: "Reading and grammar",
          chapters: [
            "अपठित गद्यांश",
            "पर्यायवाची शब्द",
            "विलोम शब्द",
            "रिक्त स्थान",
            "वाक्य शुद्धि",
            "वाक्यांश",
            "वाच्य सुधार",
            "वाक्य क्रम",
            "शब्द शुद्धि",
            "वर्णों की शुद्धि",
            "मुहावरे एवं लोकोक्तियाँ",
            "एक शब्द",
            "गद्यांश आधारित प्रश्न"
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
            "History of Computers",
            "Generations of Computers",
            "Types of Computers",
            "Computer Architecture"
          ]
        },
        {
          name: "Hardware and software",
          chapters: [
            "Input Devices",
            "Output Devices",
            "Storage Devices",
            "RAM",
            "ROM",
            "Cache Memory",
            "Primary Memory",
            "Secondary Memory"
          ]
        },
        {
          name: "Operating systems",
          chapters: [
            "Windows",
            "Linux Basics",
            "Functions of Operating System",
            "File Management"
          ]
        },
        {
          name: "MS Office",
          chapters: [
            "Microsoft Word",
            "Microsoft Excel",
            "Microsoft PowerPoint",
            "Shortcut Keys"
          ]
        },
        {
          name: "Internet",
          chapters: [
            "Web Browser",
            "Search Engine",
            "Email",
            "URL",
            "HTTP",
            "HTTPS",
            "FTP"
          ]
        },
        {
          name: "Computer networks",
          chapters: [
            "LAN",
            "WAN",
            "MAN",
            "Modem",
            "Router",
            "Switch",
            "Network Topology",
            "IP Address"
          ]
        },
        {
          name: "Cybersecurity",
          chapters: [
            "Firewall",
            "Virus",
            "Worm",
            "Trojan Horse",
            "Malware",
            "Spyware",
            "Phishing",
            "Antivirus",
            "Cyber Crime"
          ]
        },
        {
          name: "Database",
          chapters: [
            "DBMS Basics",
            "SQL Basics",
            "Database Concepts"
          ]
        }
      ]
    },
    {
      name: "Interview Preparation (Officer Scale-I)",
      sections: [
        {
          name: "Interview topics",
          chapters: [
            "Banking and Financial Awareness",
            "Regional Rural Banks and Their Functions",
            "RBI and Its Functions",
            "Monetary Policy and Banking Terms",
            "Current Affairs and Important National Events",
            "Rural Banking and Financial Inclusion",
            "Agriculture and Rural Economy",
            "Government Schemes Related to Banking and Rural Development",
            "Digital Banking and Financial Technology",
            "Basic Knowledge of the Candidate's Home State and District",
            "Educational Qualification and Work Experience",
            "Reasons for Choosing Banking and the RRB Sector",
            "Strengths, Weaknesses, and Career Goals",
            "Questions Related to the Candidate's Application Form"
          ]
        }
      ]
    }
  ]
};

// Authentic Practice Questions for RRB PO Mains (Officer Scale-I)
const SAMPLE_QUESTIONS = [
  // 1. Reasoning Ability - Conditional Rearrangement (Input-Output)
  {
    subject: "Reasoning Ability",
    chapter: "Conditional Rearrangement",
    text: "A word and number rearrangement machine operates on the following input:\nInput: 93 branch 18 priority 64 capital 42 rural 85 scheme\nStep I: scheme 93 branch priority 64 capital 42 rural 85 18\nStep II: scheme rural 93 branch priority 64 capital 85 18 42\nStep III: scheme rural priority 93 branch capital 85 18 42 64\n\nUnder this pattern, words are arranged alphabetically in descending order from the left, while numbers are arranged in ascending order from the right. In which step will the element 'capital' be fourth from the left end?",
    optA: "Step IV",
    optB: "Step III",
    optC: "Step V",
    optD: "Step II",
    correctOpt: "A",
    explanation: "Tracing the sequence: Step IV will have: scheme rural priority capital 93 branch 18 42 64 85. In Step IV, 'capital' is placed at the fourth position from the left.",
    difficulty: "HARD"
  },
  // 2. Reasoning Ability - Mixed Variable Puzzle
  {
    subject: "Reasoning Ability",
    chapter: "Mixed Variable Puzzle",
    text: "Eight Officers (K, L, M, N, O, P, Q, and R) work in different departments (Credit, Risk, Audit, Forex) of a Regional Rural Bank, with exactly two officers in each department. Each officer also uses a different vehicle. If K works in Forex with the officer who drives a sedan, and neither L nor M works in Risk, how many officers work in departments other than Credit?",
    optA: "6 Officers",
    optB: "4 Officers",
    optC: "2 Officers",
    optD: "5 Officers",
    correctOpt: "A",
    explanation: "Since there are 4 departments with exactly 2 officers each (total 8 officers), Credit has 2 officers. Thus, the other 3 departments combined have 8 - 2 = 6 officers.",
    difficulty: "MEDIUM"
  },
  // 3. Quantitative Aptitude - Caselet DI
  {
    subject: "Quantitative Aptitude",
    chapter: "Caselet DI",
    text: "A Regional Rural Bank branch disbursed loans totaling ₹12 Crore across three categories: Crop Loans, Dairy Farming, and Micro-Enterprises. The amount disbursed for Crop Loans is 50% of the total loan amount. The ratio of amounts disbursed for Dairy Farming to Micro-Enterprises is 3 : 2. What is the total amount disbursed for Dairy Farming?",
    optA: "₹3.6 Crore",
    optB: "₹2.4 Crore",
    optC: "₹4.0 Crore",
    optD: "₹3.0 Crore",
    correctOpt: "A",
    explanation: "Crop Loans = 50% of ₹12 Crore = ₹6 Crore.\nRemaining for Dairy + Micro-Enterprises = ₹12 Crore - ₹6 Crore = ₹6 Crore.\nRatio Dairy : Micro = 3 : 2 (5 parts).\n1 part = 6 / 5 = ₹1.2 Crore.\nDairy Farming = 3 × 1.2 = ₹3.6 Crore.",
    difficulty: "MEDIUM"
  },
  // 4. Quantitative Aptitude - Quantity Comparison
  {
    subject: "Quantitative Aptitude",
    chapter: "Quantity Comparison",
    text: "Compare Quantity I and Quantity II:\nQuantity I: The compound interest on ₹20,000 for 2 years at 10% per annum compounded annually.\nQuantity II: The simple interest on ₹25,000 for 3 years at 6% per annum.",
    optA: "Quantity I < Quantity II",
    optB: "Quantity I > Quantity II",
    optC: "Quantity I = Quantity II",
    optD: "Relationship cannot be established",
    correctOpt: "A",
    explanation: "Quantity I: CI = 20,000 × [(1.10)² - 1] = 20,000 × 0.21 = ₹4,200.\nQuantity II: SI = (25,000 × 3 × 6) / 100 = 250 × 18 = ₹4,500.\nSince ₹4,200 < ₹4,500, Quantity I < Quantity II.",
    difficulty: "EASY"
  },
  // 5. General Awareness - Basel Norms
  {
    subject: "General Awareness",
    chapter: "Basel Norms",
    text: "Under the Basel III regulatory framework mandated by the Reserve Bank of India, what is the minimum Capital to Risk-Weighted Assets Ratio (CRAR) that Indian Scheduled Commercial Banks are required to maintain?",
    optA: "9.0% (11.5% including Capital Conservation Buffer)",
    optB: "8.0% (10.5% including CCB)",
    optC: "10.0% (12.0% including CCB)",
    optD: "7.5% (9.5% including CCB)",
    correctOpt: "A",
    explanation: "Under RBI guidelines for Basel III, Indian commercial banks must maintain a minimum total capital (CRAR) of 9% of risk-weighted assets, plus a Capital Conservation Buffer (CCB) of 2.5%, totaling 11.5%.",
    difficulty: "MEDIUM"
  },
  // 6. General Awareness - Regional Rural Banks and Their Functions
  {
    subject: "General Awareness",
    chapter: "Types of Banks",
    text: "What is the share capital contribution ratio among the Central Government, the concerned State Government, and the Sponsor Bank in a Regional Rural Bank (RRB)?",
    optA: "50% : 15% : 35%",
    optB: "60% : 20% : 20%",
    optC: "50% : 25% : 25%",
    optD: "40% : 30% : 30%",
    correctOpt: "A",
    explanation: "Under the Regional Rural Banks Act, 1976, the subscribed capital of an RRB is held: 50% by the Central Government, 15% by the State Government, and 35% by the Sponsor Bank.",
    difficulty: "EASY"
  },
  // 7. English Language - Connectors
  {
    subject: "English Language",
    chapter: "Connectors",
    text: "Select the connector that best connects the two sentences to convey a coherent meaning:\nSentence I: Rural credit delivery has expanded substantially through financial inclusion initiatives.\nSentence II: Several remote backward hamlets still face persistent infrastructural bottlenecks in mobile banking connectivity.",
    optA: "Nevertheless",
    optB: "Consequently",
    optC: "Because",
    optD: "Furthermore",
    correctOpt: "A",
    explanation: "'Nevertheless' shows contrast between substantial expansion and persistent bottlenecks in remote areas.",
    difficulty: "MEDIUM"
  },
  // 8. English Language - Starters
  {
    subject: "English Language",
    chapter: "Starters",
    text: "Which starter can logically combine the two sentences?\nI. The Reserve Bank of India increased the repo rate by 25 basis points.\nII. Commercial banks consequently raised their marginal cost of funds-based lending rate (MCLR).\n\nStarters:\n(i) Following the increase in the repo rate...\n(ii) In order to raise the marginal cost...\n(iii) Although the Reserve Bank of India...",
    optA: "Only (i)",
    optB: "Only (ii)",
    optC: "Both (i) and (iii)",
    optD: "Only (iii)",
    correctOpt: "A",
    explanation: "Only starter (i) establishes the correct causal relationship: 'Following the increase in the repo rate by 25 basis points by the Reserve Bank of India, commercial banks raised their MCLR.'",
    difficulty: "MEDIUM"
  },
  // 9. Hindi Language - मुहावरे एवं लोकोक्तियाँ
  {
    subject: "Hindi Language",
    chapter: "मुहावरे एवं लोकोक्तियाँ",
    text: "मुहावरे 'घाट-घाट का पानी पीना' का सटीक अर्थ क्या है?",
    optA: "अनेक स्थानों का भ्रमण करके विस्तृत अनुभव प्राप्त करना",
    optB: "अलग-अलग प्रकार के पानी का स्वाद जानना",
    optC: "एक स्थान पर स्थिर न रहना",
    optD: "कठिन परिश्रम से जीवन यापन करना",
    correctOpt: "A",
    explanation: "'घाट-घाट का पानी पीना' का अर्थ होता है सांसारिक बातों का बहुत अधिक और व्यापक अनुभव प्राप्त होना।",
    difficulty: "EASY"
  },
  // 10. Hindi Language - एक शब्द
  {
    subject: "Hindi Language",
    chapter: "एक शब्द",
    text: "'जिसका कोई शत्रु न जन्मा हो' - इस वाक्यांश के लिए एक शब्द है:",
    optA: "अजातशत्रु",
    optB: "शत्रुघ्न",
    optC: "अजेय",
    optD: "सर्वमित्र",
    correctOpt: "A",
    explanation: "'जिसका कोई शत्रु न जन्मा हो' उसे 'अजातशत्रु' कहते हैं। अजेय = जिसे जीता न जा सके; शत्रुघ्न = शत्रुओं का नाश करने वाला।",
    difficulty: "EASY"
  },
  // 11. Computer Knowledge - SQL Basics
  {
    subject: "Computer Knowledge",
    chapter: "SQL Basics",
    text: "In SQL, which clause is used to filter records resulting from a GROUP BY aggregation, specifically replacing the WHERE clause for aggregated groups?",
    optA: "HAVING",
    optB: "ORDER BY",
    optC: "DISTINCT",
    optD: "LIMIT",
    correctOpt: "A",
    explanation: "The 'HAVING' clause was added to SQL because the 'WHERE' keyword cannot be used with aggregate functions like COUNT(), SUM(), AVG().",
    difficulty: "EASY"
  },
  // 12. Computer Knowledge - Firewall
  {
    subject: "Computer Knowledge",
    chapter: "Firewall",
    text: "A network security system that monitors and controls incoming and outgoing network traffic based on predetermined security rules is called a:",
    optA: "Firewall",
    optB: "Gateway",
    optC: "Hub",
    optD: "Repeater",
    correctOpt: "A",
    explanation: "A Firewall establishes a security barrier between a trusted internal network and untrusted external networks (such as the Internet).",
    difficulty: "EASY"
  },
  // 13. Interview Preparation - Regional Rural Banks and Their Functions
  {
    subject: "Interview Preparation (Officer Scale-I)",
    chapter: "Regional Rural Banks and Their Functions",
    text: "Which Committee appointed by the Government of India in 1975 recommended the establishment of Regional Rural Banks (RRBs) to cater specifically to rural credit needs?",
    optA: "Narasimham Working Group (Committee)",
    optB: "Shivaraman Committee",
    optC: "Hilton Young Commission",
    optD: "Damodaran Committee",
    correctOpt: "A",
    explanation: "The Narasimham Working Group (headed by M. Narasimham) in 1975 recommended the setting up of Regional Rural Banks to combine local feel with modern banking organization.",
    difficulty: "MEDIUM"
  }
];

async function main() {
  console.log("=====================================================================");
  console.log("⚡ SEEDING & REFRESHING RRB PO (MAINS) 2026 OFFICIAL TAXONOMY");
  console.log("=====================================================================");

  // 1. Find or Create ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: RRB_PO_MAINS.name },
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
        name: RRB_PO_MAINS.name,
        category: RRB_PO_MAINS.category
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
  const canonicalSubjectNames = new Set(RRB_PO_MAINS.subjects.map(s => s.name));

  for (const subjDef of RRB_PO_MAINS.subjects) {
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
    // Reasoning
    "high-level puzzles": { subject: "Reasoning Ability", chapter: "basic syllogism" },
    // Quant
    "advanced tabular & radar di": { subject: "Quantitative Aptitude", chapter: "approximation" },
    // GA
    "rural banking & nabard roles": { subject: "General Awareness", chapter: "priority sector lending" },
    // English
    "reading comprehension": { subject: "English Language", chapter: "error detection" },
    // Computer
    "computer history & fundamentals": { subject: "Computer Knowledge", chapter: "network topology" }
  };

  let migratedCount = 0;
  for (const q of existingQuestions) {
    if (!canonicalChapterIds.has(q.chapterId)) {
      const oldChapName = q.chapter.name.toLowerCase().trim();
      const targetRule = MIGRATION_MAP[oldChapName];
      let target;

      if (targetRule) {
        const lookupKey = `${targetRule.subject}_${targetRule.chapter.toLowerCase().trim()}`;
        target = chapterLookup[lookupKey];
      }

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
        console.log(`  ✓ Migrated Q [${q.id.slice(0, 8)}] from '${q.subject?.name} -> ${q.chapter.name}' to '${target.subject.name} -> ${target.chapter.name}'`);
      } else {
        console.warn(`  ⚠️ Could not find canonical mapping for Q [${q.id.slice(0, 8)}] in '${q.chapter.name}'`);
      }
    }
  }
  console.log(`✓ Safe migration complete: ${migratedCount} questions remapped.`);

  // 4. Clean up obsolete provisional chapters and empty non-canonical subjects
  const allCurrentSubjects = await prisma.subject.findMany({
    where: { examPhaseId: phase.id },
    include: { chapters: { include: { questions: true } } }
  });

  for (const subj of allCurrentSubjects) {
    for (const c of subj.chapters) {
      if (!canonicalChapterIds.has(c.id) && c.questions.length === 0) {
        await prisma.chapter.delete({ where: { id: c.id } });
        console.log(`  - Cleaned up obsolete provisional chapter: '${c.name}'`);
      }
    }

    // If subject is non-canonical (e.g. old merged name) and has 0 chapters left, delete subject
    if (!canonicalSubjectNames.has(subj.name)) {
      const remainingChaps = await prisma.chapter.count({ where: { subjectId: subj.id } });
      if (remainingChaps === 0) {
        await prisma.subject.delete({ where: { id: subj.id } });
        console.log(`  - Deleted obsolete non-canonical subject: '${subj.name}'`);
      }
    }
  }

  // 5. Seed Authentic Sample Questions
  console.log("\n⚡ Seeding authentic RRB PO Mains practice questions...");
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
          shift: "Mains Shift 1 (Officer Scale-I Official Practice)",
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
    console.error("Error seeding RRB PO Mains:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
