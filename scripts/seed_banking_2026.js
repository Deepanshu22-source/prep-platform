const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// BANKING 2026 TAXONOMIES: IBPS CLERK, RRB PO, RRB CLERK (PRELIMS & MAINS)
// ============================================================================

const IBPS_CLERK_PRELIMS = {
  name: "IBPS Clerk (Prelims)",
  category: "Banking & Insurance",
  subjects: {
    "English Language": [
      "Reading Comprehension", "Cloze Test", "Error Detection", "Sentence Improvement",
      "Phrase Replacement", "Fill in the Blanks", "Para Jumbles", "Sentence Rearrangement",
      "Word Swap", "Word Usage", "Vocabulary", "Spelling Errors", "Idioms and Phrases",
      "Sentence Connectors", "Column Matching"
    ],
    "Numerical Ability": [
      "Simplification", "Approximation", "Number Series", "Quadratic Equations",
      "Number System", "Percentage", "Ratio and Proportion", "Average",
      "Profit, Loss and Discount", "Simple Interest", "Compound Interest", "Time and Work",
      "Pipes and Cisterns", "Time, Speed and Distance", "Trains", "Boats and Streams",
      "Partnership", "Mixture and Alligation", "Ages", "Mensuration",
      "Data Interpretation", "Data Sufficiency", "Quantity Comparison"
    ],
    "Reasoning Ability": [
      "Puzzles", "Seating Arrangement", "Syllogism", "Inequality", "Coding-Decoding",
      "Blood Relations", "Direction Sense", "Alphanumeric Series", "Order and Ranking",
      "Data Sufficiency", "Input-Output", "Alphabetical & Word Formation", "Venn Diagrams",
      "Statement and Assumption", "Statement and Conclusion", "Critical Reasoning"
    ]
  }
};

const IBPS_CLERK_MAINS = {
  name: "IBPS Clerk (Mains)",
  category: "Banking & Insurance",
  subjects: {
    "General and Financial Awareness": [
      "National Current Affairs", "International Current Affairs", "Banking Awareness",
      "RBI & Monetary Policy", "Digital Banking & Payment Systems", "NPCI Products & UPI",
      "Financial Institutions", "Banking Regulation & Acts", "Government Schemes",
      "Economy & Fiscal Policy", "Union Budget & Economic Survey", "Reports & Indices",
      "Appointments & Resignations", "Awards and Honours", "Books and Authors",
      "Sports & Tournaments", "Important National & International Days", "Static GK",
      "Banking Terminology & Abbreviations", "Priority Sector Lending & Financial Inclusion",
      "Basel Norms & NPA Management"
    ],
    "General English": [
      "Reading Comprehension", "Inference-Based Questions", "Vocabulary in Context",
      "Cloze Test", "Error Detection", "Sentence Improvement", "Phrase Replacement",
      "Para Jumbles", "Paragraph Completion", "Sentence Connectors & Starters",
      "Word Swap & Usage", "Fillers", "Column Matching", "Grammar Rules",
      "Idioms & Phrasal Verbs", "Odd Sentence Out", "Coherence and Tone"
    ],
    "Quantitative Aptitude": [
      "Data Interpretation", "Caselet DI", "Missing Value DI", "Arithmetic-Based DI",
      "Data Sufficiency", "Quantity Comparison", "Number Series", "Quadratic Equations",
      "Simplification and Approximation", "Percentage & Ratio", "Average & Age",
      "Profit, Loss and Discount", "Simple & Compound Interest", "Time and Work & Efficiency",
      "Pipes and Cisterns", "Time, Speed and Distance & Trains", "Boats and Streams",
      "Partnership & Investments", "Mixture and Alligation", "Mensuration",
      "Probability & Combinatorics", "Number System & HCF/LCM", "Data Interpretation Analysis",
      "Applied Business Mathematics"
    ],
    "Reasoning Ability and Computer Aptitude": [
      // Reasoning
      "Complex Puzzles", "Multi-variable Seating Arrangement", "Machine Input-Output",
      "High-level Coding-Decoding", "Syllogism (Reverse & Coded)", "Coded Inequality",
      "Coded Blood Relations", "Coded Direction Sense", "Order and Ranking",
      "Data Sufficiency", "Statement and Assumption", "Statement and Conclusion",
      "Statement and Argument", "Cause and Effect", "Course of Action",
      "Logical Deduction", "Critical Reasoning", "Decision Making",
      // Computer Aptitude
      "Computer Fundamentals & Generations", "Hardware Components & Architecture",
      "Operating Systems", "Computer Memory & Storage", "MS Word", "MS Excel",
      "MS PowerPoint", "Internet & Web Browsers", "Computer Networking & Protocols",
      "DBMS & SQL Basics", "Cybersecurity & Malware", "Keyboard Shortcuts",
      "Computer & Tech Abbreviations", "Number Systems & Binary Conversion",
      "Digital Banking & Fintech Security", "Cloud Computing & Modern Tech",
      "Input & Output Devices", "System & Application Software", "Computer Ethics"
    ]
  }
};

const RRB_PO_PRELIMS = {
  name: "RRB PO (Prelims)",
  category: "Banking & Insurance",
  subjects: {
    "Reasoning Ability": [
      "Floor & Flat Puzzles", "Box Puzzles", "Scheduling Puzzles", "Circular Seating Arrangement",
      "Linear Seating Arrangement", "Square & Triangular Seating Arrangement", "Syllogism",
      "Inequality", "Coding-Decoding", "Blood Relations", "Direction Sense",
      "Order and Ranking", "Alphanumeric & Number Series", "Data Sufficiency",
      "Input-Output", "Logical Word Formation", "Alphabetical Operations", "Critical Reasoning"
    ],
    "Quantitative Aptitude": [
      "Missing Number Series", "Wrong Number Series", "Approximation & Simplification",
      "Quadratic Equations", "Tabular DI", "Bar Graph DI", "Line Graph DI", "Pie Chart DI",
      "Caselet DI", "Data Sufficiency", "Quantity Comparison", "Percentage",
      "Ratio and Proportion", "Average", "Ages", "Profit, Loss and Discount",
      "Simple & Compound Interest", "Time and Work", "Pipes and Cisterns",
      "Time, Speed and Distance", "Boats and Streams", "Mensuration"
    ]
  }
};

const RRB_PO_MAINS = {
  name: "RRB PO (Mains)",
  category: "Banking & Insurance",
  subjects: {
    "Reasoning Ability": [
      "High-Level Puzzles", "Multi-variable Seating Arrangement", "Machine Input-Output",
      "Coded Inequalities", "Coded Blood Relations", "Coded Direction Sense",
      "Advanced Syllogism", "Coded Coding-Decoding", "Statement and Assumption",
      "Statement and Argument", "Statement and Conclusion", "Cause and Effect",
      "Course of Action", "Drawing Inference", "Critical Reasoning",
      "Data Sufficiency", "Decision Making", "Logical Deduction", "Syllogistic Deductions"
    ],
    "Quantitative Aptitude & Data Interpretation": [
      "Advanced Tabular & Radar DI", "Missing Data Interpretation", "Caselet DI",
      "Arithmetic-Based DI", "Funnel & Scatter DI", "High-Degree Quadratic Equations",
      "Wrong Number Series Patterns", "Data Sufficiency", "Quantity Comparison",
      "Percentage & Profit-Loss", "Ratio & Partnership", "Simple & Compound Interest",
      "Time, Speed, Distance & Races", "Boats and Streams", "Time & Work & Pipes",
      "Mixture & Alligation", "Mensuration 3D & Solid Geometry", "Permutation and Combination",
      "Probability", "Number System & Remainder Theorem", "Approximation Techniques",
      "Average & Ages", "Business Calculations", "Mathematical Modelling"
    ],
    "General Awareness (Banking & Rural Economy)": [
      "Rural Banking & NABARD Roles", "Regional Rural Banks (RRBs) Structure",
      "Priority Sector Lending (PSL) Targets", "Agriculture & Rural Development Schemes",
      "Government Schemes & Subsidies", "RBI Monetary Policy & Repo Rates",
      "Banking & Financial News", "National Current Affairs", "International Current Affairs",
      "Union Budget & Economic Survey", "Digital Payments & Financial Inclusion",
      "Reports, Indices & Rankings", "Appointments & Committees", "Awards & Honours",
      "Sports Tournaments", "Books & Authors", "Important Days & Themes",
      "Static GK", "Capital, Currency & Head Offices",
      "Financial Terminology & Abbreviations", "Inflation, GDP & Economic Indicators"
    ],
    "English Language": [
      "Reading Comprehension", "Tone & Theme Identification", "Cloze Test",
      "Error Detection & Correction", "Sentence Improvement", "Phrase Replacement",
      "Para Jumbles", "Paragraph Completion", "Fill in the Blanks", "Word Swap & Word Usage",
      "Column Matching", "Sentence Connectors & Starters", "Vocabulary",
      "Idioms & Phrases", "Misspelt Words", "Coherent Passage Reorganisation"
    ],
    "Computer Knowledge": [
      "Computer History & Fundamentals", "Hardware Components & Architecture",
      "Software Types & Firmware", "Input & Output Peripherals", "Operating Systems",
      "Memory Hierarchy", "Storage Units & Data Formats", "Microsoft Office",
      "Networking Concepts & Topologies", "Internet & Web Browsers", "Network Security & Firewalls",
      "Cyber Threats & Antivirus", "DBMS Basics", "Computer Shortcuts & Function Keys",
      "Computer & Internet Abbreviations", "Number Systems", "Cloud Services & Emerging Tech",
      "E-mail & Protocols"
    ]
  }
};

const RRB_CLERK_PRELIMS = {
  name: "RRB Clerk (Prelims)",
  category: "Banking & Insurance",
  subjects: {
    "Reasoning Ability": [
      "Puzzles", "Seating Arrangement", "Syllogism", "Inequality", "Coding-Decoding",
      "Blood Relations", "Direction Sense", "Order and Ranking", "Alphanumeric Series",
      "Number Series", "Alpha-Numeric Symbol Sequences", "Data Sufficiency",
      "Word Formation", "Number Operations", "Alphabetical Operations",
      "Venn Diagrams", "Statement and Conclusion", "Critical Reasoning"
    ],
    "Numerical Ability": [
      "Simplification", "Approximation", "Number Series", "Quadratic Equations",
      "Data Interpretation", "Percentage", "Ratio and Proportion", "Average",
      "Problems on Ages", "Profit and Loss", "Simple Interest", "Compound Interest",
      "Time and Work", "Pipes and Cisterns", "Time, Speed and Distance",
      "Boats and Streams", "Partnership", "Mixture and Alligation",
      "Mensuration", "Quantity Comparison"
    ]
  }
};

const RRB_CLERK_MAINS = {
  name: "RRB Clerk (Mains)",
  category: "Banking & Insurance",
  subjects: {
    "Reasoning Ability": [
      "Puzzles", "Seating Arrangement", "Syllogism", "Inequality", "Coding-Decoding",
      "Blood Relations", "Direction Sense", "Order and Ranking", "Alphanumeric Series",
      "Input-Output", "Data Sufficiency", "Word Formation", "Statement and Assumption",
      "Statement and Conclusion", "Cause and Effect", "Critical Reasoning Basics",
      "Venn Diagrams", "Decision Making"
    ],
    "Numerical Ability": [
      "Simplification & Approximation", "Number Series", "Quadratic Equations",
      "Table DI", "Bar Graph DI", "Line Graph DI", "Pie Chart DI", "Caselet DI",
      "Data Sufficiency", "Quantity Comparison", "Percentage", "Ratio and Proportion",
      "Average", "Ages", "Profit and Loss", "Simple and Compound Interest",
      "Time and Work", "Pipes and Cisterns", "Time, Speed and Distance",
      "Boats and Streams", "Partnership", "Mensuration"
    ],
    "General Awareness": [
      "Current Affairs", "Banking Awareness", "Rural Banking & Agriculture Schemes",
      "RBI Functions & Currency", "Government Welfare Schemes", "Financial Awareness",
      "Union Budget Highlights", "Awards and Honours", "Sports Events & Champions",
      "Books and Authors", "Important Dates & Themes", "Summits and Conferences",
      "Reports and Rankings", "Appointments", "Static GK",
      "Bank Headquarters & Taglines", "Science and Technology in News",
      "Banking Abbreviations", "Defense Exercises", "Economic Indicators"
    ],
    "English Language": [
      "Reading Comprehension", "Cloze Test", "Spotting Errors", "Sentence Improvement",
      "Phrase Replacement", "Para Jumbles", "Fillers", "Word Swap", "Word Usage",
      "Spelling Errors", "Sentence Connectors", "Idioms and Phrases", "Column Matching",
      "Vocabulary & Contextual Meaning", "Sentence Completion", "Grammar Essentials"
    ],
    "Computer Knowledge": [
      "Introduction to Computers", "Hardware Devices", "Software & Operating Systems",
      "Input and Output Devices", "Computer Memory", "Storage Units & Media",
      "MS Word Essentials", "MS Excel Shortcuts & Formulas", "MS PowerPoint",
      "Internet Basics & Browsers", "LAN, WAN & Network Topologies", "Cybersecurity & Antivirus",
      "Email & Internet Services", "Basic DBMS Terms", "Important Keyboard Shortcuts",
      "Computer Abbreviations", "Number System Basics", "History & Generations of Computers"
    ]
  }
};

const EXAM_DEFINITIONS = [
  IBPS_CLERK_PRELIMS,
  IBPS_CLERK_MAINS,
  RRB_PO_PRELIMS,
  RRB_PO_MAINS,
  RRB_CLERK_PRELIMS,
  RRB_CLERK_MAINS
];

// Helper sample questions generator for CBT simulation
function getSampleQuestionsForSubject(examName, subjectName, year = 2024, shift = "Shift 1") {
  const qList = [];
  const sLower = subjectName.toLowerCase();

  if (sLower.includes("english")) {
    qList.push({
      text: `In the following sentence, identify the segment which contains a grammatical error: "Neither of the two candidates who applied for the banking assistant post were eligible according to the notification."`,
      text_hi: `निम्नलिखित वाक्य में उस खंड की पहचान करें जिसमें व्याकरण संबंधी त्रुटि है: "Neither of the two candidates who applied for the banking assistant post were eligible according to the notification."`,
      optA: "Neither of the two candidates",
      optA_hi: "Neither of the two candidates",
      optB: "who applied for the banking assistant post",
      optB_hi: "who applied for the banking assistant post",
      optC: "were eligible according to",
      optC_hi: "were eligible according to (Singular subject requires 'was')",
      optD: "the notification",
      optD_hi: "the notification",
      correctAnswer: "C",
      aiExplanation: {
        explanation: "With 'Neither of + plural noun', the singular verb 'was' must be used instead of the plural 'were'. Thus, 'were eligible' should be 'was eligible'.",
        explanation_hi: "'Neither of + plural noun' के साथ एकवचन क्रिया 'was' का प्रयोग होता है, न कि 'were' का।"
      },
      idealTime: 30,
      difficulty: "MEDIUM",
      year,
      shift
    });
  } else if (sLower.includes("reasoning")) {
    qList.push({
      text: "Statements: Only a few Banks are Institutes. Some Institutes are Academies. All Academies are Centers.\nConclusions:\nI. Some Banks can never be Academies.\nII. Some Centers are Institutes.",
      text_hi: "कथन: केवल कुछ Banks, Institutes हैं। कुछ Institutes, Academies हैं। सभी Academies, Centers हैं।\nनिष्कर्ष:\nI. कुछ Banks कभी भी Academies नहीं हो सकते।\nII. कुछ Centers, Institutes हैं।",
      optA: "Only Conclusion I follows",
      optA_hi: "केवल निष्कर्ष I अनुसरण करता है",
      optB: "Only Conclusion II follows",
      optB_hi: "केवल निष्कर्ष II अनुसरण करता है",
      optC: "Both Conclusions I and II follow",
      optC_hi: "दोनों निष्कर्ष I और II अनुसरण करते हैं",
      optD: "Neither Conclusion I nor II follows",
      optD_hi: "न तो निष्कर्ष I और न ही II अनुसरण करता है",
      correctAnswer: "B",
      aiExplanation: {
        explanation: "Since some Institutes are Academies and all Academies are Centers, the overlapping portion of Institutes and Academies is definitely part of Centers. Thus conclusion II follows.",
        explanation_hi: "चूंकि कुछ Institutes, Academies हैं और सभी Academies, Centers हैं, तो Institutes का भाग Centers में अवश्य होगा।"
      },
      idealTime: 45,
      difficulty: "MEDIUM",
      year,
      shift
    });
  } else if (sLower.includes("numerical") || sLower.includes("quantitative")) {
    qList.push({
      text: "What approximate value should come in place of the question mark (?) in the following equation?\n44.98% of 599.91 + 35.02% of 799.85 = ?",
      text_hi: "निम्नलिखित समीकरण में प्रश्न चिह्न (?) के स्थान पर लगभग क्या मान आना चाहिए?\n44.98% of 599.91 + 35.02% of 799.85 = ?",
      optA: "550",
      optA_hi: "550",
      optB: "540",
      optB_hi: "540",
      optC: "560",
      optC_hi: "560",
      optD: "530",
      optD_hi: "530",
      correctAnswer: "A",
      aiExplanation: {
        explanation: "Approximate: 45% of 600 + 35% of 800 = 270 + 280 = 550.",
        explanation_hi: "लगभग: 45% * 600 + 35% * 800 = 270 + 280 = 550।"
      },
      idealTime: 35,
      difficulty: "EASY",
      year,
      shift
    });
  } else if (sLower.includes("general") || sLower.includes("financial") || sLower.includes("awareness")) {
    qList.push({
      text: "Under the Priority Sector Lending (PSL) norms mandated by the Reserve Bank of India, what is the mandatory target for Domestic Scheduled Commercial Banks as a percentage of ANBC or CEOBE?",
      text_hi: "भारतीय रिज़र्व बैंक (RBI) द्वारा अनिवार्य प्राथमिकता क्षेत्र ऋण (PSL) मानदंडों के तहत, घरेलू अनुसूचित वाणिज्यिक बैंकों के लिए ANBC या CEOBE का अनिवार्य लक्ष्य कितने प्रतिशत है?",
      optA: "40%",
      optA_hi: "40%",
      optB: "75%",
      optB_hi: "75%",
      optC: "35%",
      optC_hi: "35%",
      optD: "50%",
      optD_hi: "50%",
      correctAnswer: "A",
      aiExplanation: {
        explanation: "For Domestic Scheduled Commercial Banks, the overall PSL target is 40% of ANBC or CEOBE, whichever is higher.",
        explanation_hi: "घरेलू अनुसूचित वाणिज्यिक बैंकों के लिए समग्र PSL लक्ष्य ANBC या CEOBE का 40% है।"
      },
      idealTime: 20,
      difficulty: "MEDIUM",
      year,
      shift
    });
  } else if (sLower.includes("computer")) {
    qList.push({
      text: "In computer networking, which layer of the OSI model is responsible for end-to-end communication, error detection, flow control, and data segmentation?",
      text_hi: "कंप्यूटर नेटवर्किंग में, OSI मॉडल की कौन सी परत एंड-टू-एंड संचार, त्रुटि का पता लगाने, प्रवाह नियंत्रण और डेटा विभाजन के लिए जिम्मेदार है?",
      optA: "Transport Layer",
      optA_hi: "Transport Layer",
      optB: "Network Layer",
      optB_hi: "Network Layer",
      optC: "Data Link Layer",
      optC_hi: "Data Link Layer",
      optD: "Session Layer",
      optD_hi: "Session Layer",
      correctAnswer: "A",
      aiExplanation: {
        explanation: "The Transport Layer (Layer 4) of the OSI model provides end-to-end communication services via protocols like TCP and UDP.",
        explanation_hi: "OSI मॉडल की Transport Layer (Layer 4) एंड-टू-एंड संचार और डेटा विभाजन के लिए जिम्मेदार होती है।"
      },
      idealTime: 20,
      difficulty: "EASY",
      year,
      shift
    });
  }

  return qList;
}

async function main() {
  console.log("==================================================================");
  console.log("⚡ STARTING 2026 BANKING EXAM SUITE SEEDING & STANDARDIZATION");
  console.log("==================================================================");

  let totalPhases = 0;
  let totalSubjects = 0;
  let totalChapters = 0;
  let totalQuestions = 0;

  for (const examDef of EXAM_DEFINITIONS) {
    console.log(`\n-------------------------------------------------------------`);
    console.log(`📌 Processing Phase: '${examDef.name}' (${examDef.category})`);
    console.log(`-------------------------------------------------------------`);

    // 1. Find or create the ExamPhase
    let phase = await prisma.examPhase.findFirst({
      where: {
        OR: [
          { name: examDef.name },
          ...(examDef.name.includes("Prelims") ? [{ name: examDef.name.replace(" (Prelims)", "") }] : [])
        ]
      },
      include: {
        subjects: {
          include: {
            chapters: true
          }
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
      if (phase.name !== examDef.name) {
        await prisma.examPhase.update({
          where: { id: phase.id },
          data: { name: examDef.name, category: examDef.category }
        });
        console.log(`✓ Standardized ExamPhase name to '${examDef.name}'`);
      } else {
        console.log(`✓ Found existing ExamPhase: '${examDef.name}'`);
      }
    }
    totalPhases++;

    // 2. Process Subjects & Chapters
    const subjectEntries = Object.entries(examDef.subjects);

    for (const [subjName, chapList] of subjectEntries) {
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

      console.log(`    ↳ ${chapList.length} Chapters total (${newChapCount} newly inserted).`);

      // 3. Ensure high-yield sample questions exist for CBT simulation
      const existingQCount = await prisma.question.count({
        where: { examPhaseId: phase.id, subjectId: subj.id }
      });

      if (existingQCount === 0 && firstChap) {
        const sampleQs = getSampleQuestionsForSubject(examDef.name, subjName);
        for (const sq of sampleQs) {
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
              year: sq.year,
              shift: sq.shift
            }
          });
          totalQuestions++;
        }
        console.log(`    ✓ Seeded ${sampleQs.length} high-yield questions for '${subjName}'`);
      }
    }
  }

  console.log("\n==================================================================");
  console.log("🎉 ALL BANKING EXAMS SUCCESSFULLY VERIFIED & SEEDED IN DB!");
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
