const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SSC_CGL_TIER2_TAXONOMY = {
  // PAPER-I (Compulsory for All Candidates)
  "Mathematical Abilities": [
    "Number Systems & Number Relationships",
    "Fundamental Arithmetic (Percentage, Ratio-Proportion, Averages)",
    "Simple and Compound Interest",
    "Commercial Arithmetic (Profit-Loss, Discount & Partnership)",
    "Mixture and Alligation",
    "Time-Based Problems (Time & Work, Time, Speed & Distance)",
    "Algebra (Identities, Elementary Surds & Linear Equation Graphs)",
    "Geometry: Triangles & Centers (Similarity & Congruence)",
    "Circles (Chords, Tangents & Angle Theorems)",
    "Mensuration (2D Plane Figures & 3D Solids)",
    "Trigonometry & Heights and Distances",
    "Measures of Central Tendency & Dispersion (Mean, Median, Mode, SD)",
    "Probability Theory & Calculations",
    "Statistical Graphs (Histograms, Frequency Polygons, Bar & Pie Charts)"
  ],
  "Reasoning and General Intelligence": [
    "Analogy (Semantic, Symbolic, Numerical & Figural)",
    "Classification (Semantic, Number & Figural)",
    "Series (Number, Semantic & Figural Series)",
    "Visual Reasoning (Embedded Figures, Folding & Unfolding)",
    "Spatial Reasoning & Space Orientation",
    "Logical Reasoning & Syllogism (Venn Diagrams & Critical Thinking)",
    "Problem Solving & Situation-Based Decisions",
    "Coding-Decoding & Word Building",
    "Numerical & Symbolic Operations",
    "Applied Intelligence (Emotional & Social Intelligence)"
  ],
  "English Language and Comprehension": [
    "Language Basics (Grammar, Vocabulary & Sentence Structure)",
    "Vocabulary Testing (Synonyms, Antonyms & Homonyms)",
    "Error Correction & Sentence Improvement",
    "Cloze Passages & Fill in the Blanks",
    "Spelling Detection (Misspelt Words)",
    "Expressions (Idioms, Phrases & One-Word Substitution)",
    "Voice & Narration (Active-Passive & Direct-Indirect Speech)",
    "Para Jumbles & Sentence Shuffling",
    "Reading Comprehension (Story, Book, Editorial & Report Passages)"
  ],
  "General Awareness": [
    "Social Awareness & Environmental Applications",
    "Current Events & Contemporary Developments",
    "Everyday Science & Scientific Observations",
    "History & Culture of India and Neighboring Countries",
    "Physical and Human Geography",
    "Economic Scene & Major Developments",
    "General Policy, Polity & Governance",
    "Scientific Research & Technological Applications"
  ],
  "Computer Knowledge Test": [
    "Computer Basics (CPU, Memory, Ports & Input/Output Devices)",
    "Software & Operating Systems (Windows, System & Application Software)",
    "Working with Internet and E-mails (Browsing, Search & Protocols)",
    "Basics of Networking and Cyber Security (Threats, Antivirus, Firewall)",
    "Office Productivity Tools (MS Word, MS Excel, MS PowerPoint)"
  ],

  // PAPER-II (Specialized: Junior Statistical Officer - JSO)
  "Statistics (Paper-II JSO)": [
    "Data Collection, Tabulation and Presentation",
    "Measures of Central Tendency (Mean, Median, Mode, Quartiles)",
    "Measures of Dispersion (Range, Quartile Deviation, SD)",
    "Moments and Moment Generating Relationships",
    "Skewness and Kurtosis",
    "Correlation & Rank Correlation",
    "Regression Analysis (Simple, Multiple & Partial)",
    "Probability Theory & Bayes' Theorem",
    "Random Variables & Mathematical Expectation",
    "Theoretical Distributions (Binomial, Poisson, Normal, Exponential)",
    "Sampling Theory & Methods",
    "Statistical Inference & Parameter Estimation",
    "Hypothesis Testing (Z, t, Chi-Square & F Tests)",
    "Analysis of Variance (ANOVA - One-Way & Two-Way)",
    "Time Series Analysis & Trend Components",
    "Index Numbers & Cost-of-Living Indices"
  ],

  // PAPER-III (Specialized: Assistant Audit Officer - AAO)
  "Finance and Economics (Paper-III AAO)": [
    "Fundamental Accounting Principles & Financial Accounting",
    "Economics and Governance (CAG Role & Finance Commission)",
    "Microeconomics (Demand, Supply, Production, Costs, Markets)",
    "Indian Economy & Major Structural Sectors",
    "Economic Reforms (LPG Policy & Liberalization)",
    "Money, Banking & Financial Institutions",
    "Governance Technology & Information Systems in Governance"
  ]
};

async function main() {
  console.log("=================================================");
  console.log("⚡ STARTING SSC CGL TIER-II (2026) TAXONOMY SEED");
  console.log("=================================================");

  // 1. Locate or create ExamPhase for SSC CGL (Tier 2)
  let phase = await prisma.examPhase.findFirst({
    where: { name: "SSC CGL (Tier 2)" }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: "SSC CGL (Tier 2)",
        category: "Staff Selection Commission (SSC)"
      }
    });
    console.log("✓ Created ExamPhase: SSC CGL (Tier 2)");
  } else {
    console.log(`✓ Located ExamPhase: ${phase.name} (${phase.id})`);
  }

  // 2. Seed Subjects and Chapters
  let totalChaptersCreated = 0;
  const canonicalSubjectMap = {};
  const chapterLookup = {};

  for (const [subjectName, chapterNames] of Object.entries(SSC_CGL_TIER2_TAXONOMY)) {
    let subj = await prisma.subject.findFirst({
      where: { name: subjectName, examPhaseId: phase.id }
    });

    if (!subj) {
      subj = await prisma.subject.create({
        data: {
          name: subjectName,
          examPhaseId: phase.id
        }
      });
      console.log(`✓ Created Subject: '${subjectName}'`);
    } else {
      console.log(`✓ Located Subject: '${subjectName}'`);
    }
    canonicalSubjectMap[subjectName] = subj;

    const existingChapters = await prisma.chapter.findMany({
      where: { subjectId: subj.id }
    });

    console.log(`📚 ${subjectName} (${chapterNames.length} Official Chapters):`);

    for (const chapName of chapterNames) {
      let chap = existingChapters.find(c => c.name.toLowerCase() === chapName.toLowerCase());
      if (!chap) {
        chap = await prisma.chapter.create({
          data: {
            name: chapName,
            subjectId: subj.id,
            status: "NORMAL"
          }
        });
        totalChaptersCreated++;
        console.log(`  + Chapter: ${chapName}`);
      } else {
        console.log(`  ✓ Verified: ${chapName}`);
      }
      chapterLookup[chapName] = chap;
    }
  }

  console.log(`\n✓ Seeded 69 Total Chapters across 7 Core & Specialized Subjects (New created: ${totalChaptersCreated})`);

  // 3. Seed authentic bilingual sample PYQ questions for Tier-II (+3.00 / -1.00 marking scheme)
  console.log("\n⚡ Ingesting authentic sample PYQ questions for Tier-II (+3.00 / -1.00)...");

  const sampleQuestions = [
    // Paper-I: Mathematical Abilities (Probability & Statistics)
    {
      subjectName: "Mathematical Abilities",
      chapterName: "Probability Theory & Calculations",
      text: "Two dice are thrown simultaneously. What is the probability of getting two numbers whose product is even?",
      text_hi: "दो पासे एक साथ फेंके जाते हैं। ऐसे दो अंक प्राप्त करने की प्रायिकता क्या है जिनका गुणनफल सम (even) हो?",
      optA: "$\\frac{3}{4}$",
      optA_hi: "$\\frac{3}{4}$",
      optB: "$\\frac{1}{2}$",
      optB_hi: "$\\frac{1}{2}$",
      optC: "$\\frac{3}{8}$",
      optC_hi: "$\\frac{3}{8}$",
      optD: "$\\frac{5}{8}$",
      optD_hi: "$\\frac{5}{8}$",
      correctAnswer: "A",
      idealTime: 40,
      year: 2024,
      shift: "Tier 2 Paper 1"
    },
    {
      subjectName: "Mathematical Abilities",
      chapterName: "Measures of Central Tendency & Dispersion (Mean, Median, Mode, SD)",
      text: "The mean and standard deviation of a set of 10 observations are 20 and 2 respectively. If each observation is multiplied by 3 and then 5 is added, what are the new mean and standard deviation?",
      text_hi: "10 प्रेक्षणों के एक समूह का माध्य और मानक विचलन क्रमशः 20 और 2 हैं। यदि प्रत्येक प्रेक्षण को 3 से गुणा किया जाए और फिर 5 जोड़ा जाए, तो नया माध्य और मानक विचलन क्या होगा?",
      optA: "Mean = 65, SD = 6",
      optA_hi: "माध्य = 65, SD = 6",
      optB: "Mean = 60, SD = 6",
      optB_hi: "माध्य = 60, SD = 6",
      optC: "Mean = 65, SD = 11",
      optC_hi: "माध्य = 65, SD = 11",
      optD: "Mean = 60, SD = 11",
      optD_hi: "माध्य = 60, SD = 11",
      correctAnswer: "A",
      idealTime: 45,
      year: 2024,
      shift: "Tier 2 Paper 1"
    },
    // Paper-I: Computer Knowledge Test (Qualifying Module)
    {
      subjectName: "Computer Knowledge Test",
      chapterName: "Basics of Networking and Cyber Security (Threats, Antivirus, Firewall)",
      text: "Which of the following network security devices monitors incoming and outgoing network traffic and decides whether to allow or block specific traffic based on a defined set of security rules?",
      text_hi: "निम्नलिखित में से कौन सा नेटवर्क सुरक्षा उपकरण आने वाले और जाने वाले नेटवर्क ट्रैफ़िक की निगरानी करता है और नियमों के आधार पर ट्रैफ़िक को अनुमति देने या ब्लॉक करने का निर्णय लेता है?",
      optA: "Gateway",
      optA_hi: "गेटवे (Gateway)",
      optB: "Firewall",
      optB_hi: "फ़ायरवॉल (Firewall)",
      optC: "Bridge",
      optC_hi: "ब्रिज (Bridge)",
      optD: "Repeater",
      optD_hi: "रिपीटर (Repeater)",
      correctAnswer: "B",
      idealTime: 20,
      year: 2024,
      shift: "Tier 2 Paper 1"
    },
    {
      subjectName: "Computer Knowledge Test",
      chapterName: "Office Productivity Tools (MS Word, MS Excel, MS PowerPoint)",
      text: "In MS Excel 365, which keyboard shortcut key is used to edit the active cell directly without double-clicking?",
      text_hi: "MS Excel 365 में, सक्रिय सेल को बिना डबल-क्लिक किए सीधे संपादित करने के लिए किस कीबोर्ड शॉर्टकट कुंजी का उपयोग किया जाता है?",
      optA: "F2",
      optA_hi: "F2",
      optB: "F4",
      optB_hi: "F4",
      optC: "F7",
      optC_hi: "F7",
      optD: "Ctrl + E",
      optD_hi: "Ctrl + E",
      correctAnswer: "A",
      idealTime: 15,
      year: 2024,
      shift: "Tier 2 Paper 1"
    },
    // Paper-I: Reasoning
    {
      subjectName: "Reasoning and General Intelligence",
      chapterName: "Logical Reasoning & Syllogism (Venn Diagrams & Critical Thinking)",
      text: "Statement: 'The municipal corporation has decided to clean up all major water canals before the onset of monsoon.'\\nAssumptions:\\nI. The canals may overflow and cause waterlogging during monsoon if not desilted.\\nII. The municipal corporation has sufficient machinery and manpower to complete the task.",
      text_hi: "कथन: 'नगर निगम ने मानसून शुरू होने से पहले सभी प्रमुख जल नहरों की सफाई करने का निर्णय लिया है।'\\nपूर्वधारणाएं:\\nI. यदि गाद नहीं निकाली गई तो मानसून में नहरें उफान पर आ सकती हैं और जलभराव हो सकता है।\\nII. कार्य पूरा करने के लिए नगर निगम के पास पर्याप्त मशीनरी और जनशक्ति है।",
      optA: "Only assumption I is implicit",
      optA_hi: "केवल पूर्वधारणा I अंतर्निहित है",
      optB: "Only assumption II is implicit",
      optB_hi: "केवल पूर्वधारणा II अंतर्निहित है",
      optC: "Both assumptions I and II are implicit",
      optC_hi: "दोनों पूर्वधारणाएं I और II अंतर्निहित हैं",
      optD: "Neither assumption is implicit",
      optD_hi: "कोई भी पूर्वधारणा अंतर्निहित नहीं है",
      correctAnswer: "C",
      idealTime: 35,
      year: 2024,
      shift: "Tier 2 Paper 1"
    }
  ];

  for (const qData of sampleQuestions) {
    const subject = canonicalSubjectMap[qData.subjectName];
    const chapter = chapterLookup[qData.chapterName];
    if (!subject || !chapter) continue;

    const existingQ = await prisma.question.findFirst({
      where: { text: qData.text, chapterId: chapter.id }
    });

    if (!existingQ) {
      await prisma.question.create({
        data: {
          text: qData.text,
          text_hi: qData.text_hi,
          optA: qData.optA,
          optA_hi: qData.optA_hi,
          optB: qData.optB,
          optB_hi: qData.optB_hi,
          optC: qData.optC,
          optC_hi: qData.optC_hi,
          optD: qData.optD,
          optD_hi: qData.optD_hi,
          correctAnswer: qData.correctAnswer,
          idealTime: qData.idealTime,
          year: qData.year,
          shift: qData.shift,
          examPhaseId: phase.id,
          subjectId: subject.id,
          chapterId: chapter.id
        }
      });
      console.log(`  + Seeded Tier-2 Question in '${qData.chapterName}'`);
    }
  }

  // 4. Upsert Programmatic SEO Landing Page for SSC CGL Tier-II 2026
  console.log("\n⚡ Upserting SEO Landing Page for /exams/ssc-cgl-tier-2-2026...");

  const faqs = [
    {
      question: "What is the exam structure and marking scheme of SSC CGL Tier-II 2026?",
      answer: "Tier-II Paper-I is compulsory for all posts and comprises 150 questions for 450 marks conducted over 2 hours 15 minutes. For each correct MCQ, candidates receive +3 marks, while 1 mark is deducted for each incorrect response (-1.00 negative marking)."
    },
    {
      question: "What are the sectional timings in SSC CGL Tier-II Paper-I?",
      answer: "Section-I (Maths 30 Qs + Reasoning 30 Qs) has 60 minutes (30 min per module). Section-II (English 45 Qs + GA 25 Qs) has 60 minutes (40 min English, 20 min GA). Section-III (Computer Knowledge 20 Qs) has 15 minutes. Session-II includes the 15-minute DEST (Data Entry Speed Test) with 2,000 key depressions."
    },
    {
      question: "Is the Computer Knowledge Test and DEST module qualifying or merit-scoring?",
      answer: "Both the Computer Knowledge Test (20 questions, 60 marks) and the Data Entry Speed Test (DEST) are mandatory and qualifying in nature, though higher qualifying cutoffs apply to posts requiring specific computer/data entry proficiency."
    },
    {
      question: "Who needs to take Paper-II (Statistics) and Paper-III (Finance and Economics)?",
      answer: "Paper-II (Statistics) is required only for candidates shortlisted for Junior Statistical Officer (JSO) and Statistical Investigator Grade-II. Paper-III (Finance and Economics) applies to Assistant Audit Officer (AAO) and Assistant Accounts Officer posts."
    },
    {
      question: "Are probability and statistics included in the SSC CGL Tier-II Maths syllabus?",
      answer: "Yes, SSC CGL Tier-II Mathematical Abilities explicitly includes Mean, Median, Mode, Standard Deviation, Calculation of Simple Probability, and Statistical Graphs alongside advanced arithmetic, geometry, and trigonometry."
    }
  ];

  const seoData = {
    title: "SSC CGL Tier-II 2026 Exam Pattern, Syllabus, Paper-I, II, III & CBT Mocks",
    shortTitle: "SSC CGL Tier-II",
    metaDescription: "SSC CGL Tier-II 2026: Official Paper-I (Maths, Reasoning, English, GA, Computer, DEST), Paper-II Statistics, Paper-III Finance & Economics syllabus, +3/-1 marking scheme, and CBT mock tests.",
    about: "Comprehensive syllabus, sectional timing breakdown, computer module rules, and official computer-based mock tests for Staff Selection Commission Combined Graduate Level (CGL) Tier-II 2026 examination.",
    authorityName: "Staff Selection Commission (SSC)",
    officialWebsiteUrl: "https://ssc.gov.in",
    status: "NOTIFICATION_EXPECTED",
    statusBadgeText: "Merit Stage • CBT Pattern Ready",
    notificationDateText: "Expected Post Tier-I",
    applicationStartText: "Qualified Candidates from Tier-I",
    applicationEndText: "As Per SSC Schedule",
    admitCardReleaseDate: "4 Days Prior to Tier-II",
    examDateText: "November – December 2026",
    examPhaseId: phase.id,
    faqs: faqs
  };

  const seoPage = await prisma.seoLandingPage.upsert({
    where: { slug: "ssc-cgl-tier-2-2026" },
    update: seoData,
    create: {
      slug: "ssc-cgl-tier-2-2026",
      ...seoData
    }
  });

  console.log(`✓ Upserted SEO Page: /exams/${seoPage.slug} (ID: ${seoPage.id})`);

  console.log("\n=================================================");
  console.log("🎉 SSC CGL TIER-II (2026) FULLY SEEDED & VERIFIED!");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Error during Tier-II seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
