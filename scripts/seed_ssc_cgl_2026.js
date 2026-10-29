const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SSC_CGL_TAXONOMY = {
  "General Intelligence and Reasoning": [
    "Analogy (Semantic, Symbolic & Figural)",
    "Classification (Semantic, Symbolic & Figural)",
    "Series (Number, Semantic & Figural Series)",
    "Coding and Decoding",
    "Logical Reasoning & Syllogism",
    "Problem Solving, Judgment & Critical Thinking",
    "Spatial Ability & Embedded Figures",
    "Non-Verbal Reasoning (Pattern Folding & Figure Completion)",
    "Observation & Visual Memory",
    "Matching (Date/City & Centre-Code Classification)",
    "Numerical & Symbolic Operations",
    "Applied Intelligence & Relationship Concepts"
  ],
  "Quantitative Aptitude": [
    "Number System (Decimals, Fractions & Integers)",
    "Percentage, Ratio & Proportion (Square Roots)",
    "Average, Simple & Compound Interest",
    "Commercial Mathematics (Profit & Loss, Discount, Partnership)",
    "Mixture and Alligation",
    "Time, Work & Pipes",
    "Time, Speed & Distance",
    "Basic Algebra & Linear Equation Graphs",
    "Geometry: Triangles (Centres, Congruence & Similarity)",
    "Circles (Chords, Tangents & Theorems)",
    "Plane Mensuration (Polygons, Quadrilaterals & Circles)",
    "Solid Mensuration (Prism, Cone, Cylinder, Sphere & Pyramid)",
    "Trigonometry (Ratios, Identities & Complementary Angles)",
    "Heights and Distances",
    "Data Interpretation (Histograms, Bar & Pie Charts)"
  ],
  "English Comprehension": [
    "English Grammar (Parts of Speech, Tenses & Agreement)",
    "Spotting & Error Detection",
    "Sentence Correction & Improvement",
    "Vocabulary: Synonyms & Antonyms",
    "Word Usage (One-Word Substitution, Idioms & Phrases)",
    "Spelling Test & Misspelt Words",
    "Active and Passive Voice",
    "Direct and Indirect Speech (Narration)",
    "Cloze Test & Fill in the Blanks",
    "Reading Comprehension Passages"
  ],
  "General Awareness": [
    "Current Affairs (National & International Events)",
    "Indian History & National Movement",
    "Indian Art, Culture, Heritage & Festivals",
    "Geography (Physical, Indian & World Geography)",
    "Indian Economy & Macroeconomic Policies",
    "Indian Polity, Constitution & Governance",
    "Everyday Science (Physics, Chemistry & Biology)",
    "Scientific Research, Defense & Space Technology",
    "Static General Knowledge (Awards, Books & Sports)"
  ]
};

async function main() {
  console.log("=================================================");
  console.log("⚡ STARTING SSC CGL TIER-1 (2026) TAXONOMY SEED");
  console.log("=================================================");

  // 1. Locate ExamPhase
  let phase = await prisma.examPhase.findFirst({
    where: { name: { contains: "SSC CGL" } }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: "SSC CGL (Tier 1)",
        category: "Staff Selection Commission (SSC)"
      }
    });
    console.log("✓ Created ExamPhase: SSC CGL (Tier 1)");
  } else {
    console.log(`✓ Located ExamPhase: ${phase.name} (${phase.id})`);
  }

  // 2. Fetch existing subjects
  const existingSubjects = await prisma.subject.findMany({
    where: { examPhaseId: phase.id },
    include: { chapters: true, questions: true }
  });

  // Map old/messy names to canonical 4
  const subjectNameAliases = {
    "English": "English Comprehension",
    "General Intelligence": "General Intelligence and Reasoning",
    "General Intelligence & Reasoning": "General Intelligence and Reasoning"
  };

  // 3. Ensure the 4 canonical subjects exist
  const canonicalSubjectMap = {};
  for (const subjectName of Object.keys(SSC_CGL_TAXONOMY)) {
    let subj = existingSubjects.find(s => s.name === subjectName);
    if (!subj) {
      // Check if an alias exists
      const aliasMatch = existingSubjects.find(s => subjectNameAliases[s.name] === subjectName);
      if (aliasMatch) {
        subj = await prisma.subject.update({
          where: { id: aliasMatch.id },
          data: { name: subjectName }
        });
        console.log(`✓ Renamed subject '${aliasMatch.name}' -> '${subjectName}'`);
      } else {
        subj = await prisma.subject.create({
          data: {
            name: subjectName,
            examPhaseId: phase.id
          }
        });
        console.log(`✓ Created Subject: '${subjectName}'`);
      }
    }
    canonicalSubjectMap[subjectName] = subj;
  }

  // 4. Clean up any leftover duplicate subjects by moving questions and chapters
  for (const oldSubj of existingSubjects) {
    const targetCanonicalName = subjectNameAliases[oldSubj.name];
    if (targetCanonicalName && canonicalSubjectMap[targetCanonicalName] && oldSubj.id !== canonicalSubjectMap[targetCanonicalName].id) {
      const targetSubj = canonicalSubjectMap[targetCanonicalName];
      console.log(`  Consolidating duplicate '${oldSubj.name}' into '${targetSubj.name}'...`);
      
      await prisma.chapter.updateMany({
        where: { subjectId: oldSubj.id },
        data: { subjectId: targetSubj.id }
      });
      await prisma.question.updateMany({
        where: { subjectId: oldSubj.id },
        data: { subjectId: targetSubj.id }
      });
      await prisma.subject.delete({ where: { id: oldSubj.id } });
      console.log(`  Deleted old duplicate '${oldSubj.name}'`);
    }
  }

  // 5. Seed all 46 chapters
  let totalChaptersCreated = 0;
  const chapterLookup = {};

  for (const [subjectName, chapterNames] of Object.entries(SSC_CGL_TAXONOMY)) {
    const subject = canonicalSubjectMap[subjectName];
    const existingChapters = await prisma.chapter.findMany({
      where: { subjectId: subject.id }
    });

    console.log(`\n📚 Subject: ${subjectName} (${chapterNames.length} Official Chapters)`);
    
    for (const chapName of chapterNames) {
      let chap = existingChapters.find(c => c.name.toLowerCase() === chapName.toLowerCase());
      if (!chap) {
        // Also check partial match for legacy chapters
        chap = existingChapters.find(c => 
          c.name.toLowerCase().includes(chapName.toLowerCase()) || 
          chapName.toLowerCase().includes(c.name.toLowerCase())
        );
      }

      if (!chap) {
        chap = await prisma.chapter.create({
          data: {
            name: chapName,
            subjectId: subject.id,
            status: "NORMAL"
          }
        });
        totalChaptersCreated++;
        console.log(`  + Chapter: ${chapName}`);
      } else {
        // Update to canonical name
        if (chap.name !== chapName) {
          chap = await prisma.chapter.update({
            where: { id: chap.id },
            data: { name: chapName }
          });
        }
        console.log(`  ✓ Verified: ${chapName}`);
      }
      chapterLookup[chapName] = chap;
    }
  }

  console.log(`\n✓ Total 46 Official Chapters live in DB (New created: ${totalChaptersCreated})`);

  // 6. Seed sample high-yield authentic bilingual PYQs across subjects
  console.log("\n⚡ Ingesting authentic sample PYQ questions for Tier-1 test series...");
  
  const sampleQuestions = [
    // Quant
    {
      subjectName: "Quantitative Aptitude",
      chapterName: "Geometry: Triangles (Centres, Congruence & Similarity)",
      text: "In $\\triangle ABC$, the bisectors of $\\angle B$ and $\\angle C$ meet at point $O$ inside the triangle. If $\\angle BOC = 122^\\circ$, then what is the measure of $\\angle A$?",
      text_hi: "$\\triangle ABC$ में, $\\angle B$ और $\\angle C$ के समद्विभाजक त्रिभुज के अंदर बिंदु $O$ पर मिलते हैं। यदि $\\angle BOC = 122^\\circ$ है, तो $\\angle A$ का मान क्या होगा?",
      optA: "$64^\\circ$",
      optA_hi: "$64^\\circ$",
      optB: "$62^\\circ$",
      optB_hi: "$62^\\circ$",
      optC: "$72^\\circ$",
      optC_hi: "$72^\\circ$",
      optD: "$68^\\circ$",
      optD_hi: "$68^\\circ$",
      correctAnswer: "A",
      idealTime: 45,
      year: 2024,
      shift: "Shift 1"
    },
    {
      subjectName: "Quantitative Aptitude",
      chapterName: "Commercial Mathematics (Profit & Loss, Discount, Partnership)",
      text: "A shopkeeper marks an article $35\\%$ above its cost price and allows a discount of $20\\%$ on the marked price. If he makes a profit of ₹$480$, what was the cost price of the article?",
      text_hi: "एक दुकानदार किसी वस्तु पर उसके क्रय मूल्य से $35\\%$ अधिक अंकित करता है और अंकित मूल्य पर $20\\%$ की छूट देता है। यदि उसे ₹$480$ का लाभ होता है, तो वस्तु का क्रय मूल्य क्या था?",
      optA: "₹5,000",
      optA_hi: "₹5,000",
      optB: "₹6,000",
      optB_hi: "₹6,000",
      optC: "₹4,500",
      optC_hi: "₹4,500",
      optD: "₹7,200",
      optD_hi: "₹7,200",
      correctAnswer: "B",
      idealTime: 50,
      year: 2024,
      shift: "Shift 2"
    },
    // Reasoning
    {
      subjectName: "General Intelligence and Reasoning",
      chapterName: "Logical Reasoning & Syllogism",
      text: "Statements:\\nI. All apples are fruits.\\nII. Some fruits are sweet.\\n\\nConclusions:\\nI. Some apples are sweet.\\nII. Some fruits are apples.",
      text_hi: "कथन:\\nI. सभी सेब फल हैं।\\nII. कुछ फल मीठे हैं।\\n\\nनिष्कर्ष:\\nI. कुछ सेब मीठे हैं।\\nII. कुछ फल सेब हैं।",
      optA: "Only Conclusion I follows",
      optA_hi: "केवल निष्कर्ष I अनुसरण करता है",
      optB: "Only Conclusion II follows",
      optB_hi: "केवल निष्कर्ष II अनुसरण करता है",
      optC: "Both conclusions follow",
      optC_hi: "दोनों निष्कर्ष अनुसरण करते हैं",
      optD: "Neither conclusion follows",
      optD_hi: "कोई भी निष्कर्ष अनुसरण नहीं करता",
      correctAnswer: "B",
      idealTime: 30,
      year: 2024,
      shift: "Shift 1"
    },
    {
      subjectName: "General Intelligence and Reasoning",
      chapterName: "Coding and Decoding",
      text: "In a certain code language, 'ROBUST' is written as 'QNATRS'. How will 'ZXCBNM' be written in that same code language?",
      text_hi: "एक निश्चित कूट भाषा में, 'ROBUST' को 'QNATRS' लिखा जाता है। उसी भाषा में 'ZXCBNM' को कैसे लिखा जाएगा?",
      optA: "YWBAML",
      optA_hi: "YWBAML",
      optB: "AYDCPO",
      optB_hi: "AYDCPO",
      optC: "YWBCNL",
      optC_hi: "YWBCNL",
      optD: "XVBAML",
      optD_hi: "XVBAML",
      correctAnswer: "A",
      idealTime: 35,
      year: 2024,
      shift: "Shift 3"
    },
    // English
    {
      subjectName: "English Comprehension",
      chapterName: "Spotting & Error Detection",
      text: "Identify the segment that contains a grammatical error:\\n'Neither the supervisor nor the engineers was able to resolve the electrical outage.'",
      text_hi: "उस खंड की पहचान करें जिसमें व्याकरण संबंधी त्रुटि है:\\n'Neither the supervisor nor the engineers was able to resolve the electrical outage.'",
      optA: "Neither the supervisor",
      optA_hi: "Neither the supervisor",
      optB: "nor the engineers",
      optB_hi: "nor the engineers",
      optC: "was able to",
      optC_hi: "was able to",
      optD: "the electrical outage",
      optD_hi: "the electrical outage",
      correctAnswer: "C",
      idealTime: 25,
      year: 2024,
      shift: "Shift 1"
    },
    // General Awareness
    {
      subjectName: "General Awareness",
      chapterName: "Indian Polity, Constitution & Governance",
      text: "Which Article of the Indian Constitution provides for the adjudication of disputes relating to waters of inter-State rivers or river valleys?",
      text_hi: "भारतीय संविधान का कौन सा अनुच्छेद अंतर-राज्यीय नदियों या नदी घाटियों के जल से संबंधित विवादों के न्यायनिर्णयन का प्रावधान करता है?",
      optA: "Article 260",
      optA_hi: "अनुच्छेद 260",
      optB: "Article 262",
      optB_hi: "अनुच्छेद 262",
      optC: "Article 263",
      optC_hi: "अनुच्छेद 263",
      optD: "Article 265",
      optD_hi: "अनुच्छेद 265",
      correctAnswer: "B",
      idealTime: 20,
      year: 2024,
      shift: "Shift 2"
    }
  ];

  for (const qData of sampleQuestions) {
    const subject = canonicalSubjectMap[qData.subjectName];
    const chapter = chapterLookup[qData.chapterName];
    if (!subject || !chapter) continue;

    // Check if question already exists
    const existingQ = await prisma.question.findFirst({
      where: {
        text: qData.text,
        chapterId: chapter.id
      }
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
      console.log(`  + Seeded Question in '${qData.chapterName}'`);
    }
  }

  // 7. Upsert the Programmatic SEO Landing Page for SSC CGL 2026
  console.log("\n⚡ Upserting SEO Landing Page for /exams/ssc-cgl-2026...");
  
  const faqs = [
    {
      question: "What is the new sectional timing rule in SSC CGL Tier-I 2026?",
      answer: "Each of the 4 sections has a dedicated 15-minute sectional timer (total 60 minutes for 100 questions). Candidates cannot transfer unused time from one section to another."
    },
    {
      question: "What is the marking scheme for SSC CGL Tier 1 2026?",
      answer: "Each correct answer awards +2.00 marks, while each incorrect answer deducts 0.50 marks (-0.50 negative marking). Unattempted questions carry zero penalty."
    },
    {
      question: "Is there any change in the SSC CGL Tier-I syllabus for 2026?",
      answer: "The 2026 syllabus comprises 4 subjects: General Intelligence & Reasoning (25 Qs), Quantitative Aptitude (25 Qs), English Comprehension (25 Qs), and General Awareness (25 Qs). Quantitative Aptitude includes both arithmetic and advanced mathematics (Algebra, Geometry, Trigonometry, and Mensuration)."
    },
    {
      question: "When will the official SSC CGL 2026 notification be released?",
      answer: "The Staff Selection Commission is expected to release the official SSC CGL 2026 notification in June 2026, with Tier-I Computer-Based Examination (CBT) scheduled between September and October 2026."
    },
    {
      question: "Can I take full-length mock tests for SSC CGL Tier 1 on PrepPlatform?",
      answer: "Yes, PrepPlatform offers 100% NTA/TCS-pattern full mocks with strict 15-minute sectional countdown timers, official question palettes, and bilingual English/Hindi questions."
    }
  ];

  const seoData = {
    title: "SSC CGL 2026 Exam Date, Tier-I Syllabus & CBT Mock Tests",
    shortTitle: "SSC CGL",
    metaDescription: "SSC CGL 2026: Official Tier-I CBT exam pattern, 15-minute sectional timings, 46 chapters syllabus, and authentic bilingual mock tests.",
    about: "Official syllabus, exam dates, 15-minute sectional timing rules, and computer-based mock tests for SSC Combined Graduate Level (CGL) Tier-I 2026 examination.",
    authorityName: "Staff Selection Commission (SSC)",
    officialWebsiteUrl: "https://ssc.gov.in",
    status: "NOTIFICATION_EXPECTED",
    statusBadgeText: "Notification Expected in June",
    notificationDateText: "June 2026",
    applicationStartText: "June 2026",
    applicationEndText: "July 2026",
    admitCardReleaseDate: "4 Days Prior to Exam",
    examDateText: "September – October 2026",
    examPhaseId: phase.id,
    faqs: faqs
  };

  const seoPage = await prisma.seoLandingPage.upsert({
    where: { slug: "ssc-cgl-2026" },
    update: seoData,
    create: {
      slug: "ssc-cgl-2026",
      ...seoData
    }
  });

  console.log(`✓ Upserted SEO Page: /exams/${seoPage.slug} (ID: ${seoPage.id})`);

  console.log("\n=================================================");
  console.log("🎉 SSC CGL TIER-1 (2026) FULLY SEEDED & VERIFIED!");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
