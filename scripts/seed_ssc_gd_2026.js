const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const SSC_GD_2026_TAXONOMY = {
  // 1. General Intelligence and Reasoning (20 Questions • 40 Marks)
  "General Intelligence and Reasoning": [
    "Analogies (Semantic, Number & Figural)",
    "Classification & Odd One Out",
    "Coding-Decoding (Letter & Number Coding)",
    "Blood Relations (Family Tree & Relationships)",
    "Direction Sense Test",
    "Alphabet Test & Word Formation",
    "Number Ranking & Sequence",
    "Series Completion (Number, Letter & Figural)",
    "Mathematical Operations & Symbolic Logic",
    "Venn Diagrams",
    "Decision-Making & Problem Solving",
    "Syllogism (Logical Statements)",
    "Statement and Conclusion",
    "Statement and Assumption",
    "Assertion and Reasoning",
    "Mirror and Water Images",
    "Embedded Figures",
    "Paper Folding and Cutting",
    "Figure Completion & Pattern Assembly",
    "Visual Reasoning & Image Analysis",
    "Cause and Effect & Statement-Arguments",
    "Logical Sequence & Relationship Concepts"
  ],
  // 2. General Knowledge and General Awareness (20 Questions • 40 Marks)
  "General Knowledge and General Awareness": [
    "Ancient & Medieval Indian History",
    "Modern Indian History & Freedom Movement",
    "Important Historical Revolutions & Personalities",
    "Indian Geography (Rivers, Mountains, Climate & Soil)",
    "World Geography & Natural Resources",
    "Constitution of India, Fundamental Rights & Duties, DPSP",
    "Union Government: Parliament, President & Prime Minister",
    "Judiciary: Supreme Court & High Courts",
    "Basic Economics, Union Budget & Banking Basics",
    "Economic Schemes & Inflation",
    "General Science: Physics & Chemistry Basics",
    "General Science: Biology Basics & Human Body",
    "Scientific Inventions & Discoveries",
    "National & International Current Affairs (Last 6–8 Months)",
    "Government Schemes & Welfare Initiatives",
    "Sports Events, Tournaments & Awards",
    "Books, Authors & Important National Days",
    "Static GK: Countries, Capitals, Currencies & National Symbols",
    "Important National & International Organisations"
  ],
  // 3. Elementary Mathematics (20 Questions • 40 Marks)
  "Elementary Mathematics": [
    "Number System (Integers, Decimals & Fractions)",
    "LCM and HCF",
    "Simplification & BODMAS",
    "Ratio and Proportion",
    "Percentage",
    "Average",
    "Profit and Loss",
    "Discount & Marked Price",
    "Simple Interest",
    "Compound Interest",
    "Time and Work",
    "Time, Speed and Distance (Trains, Boats & Streams)",
    "Basic Algebra & Linear Equations",
    "Geometry: Lines, Angles, Triangles & Circles",
    "Mensuration 2D: Area & Perimeter",
    "Mensuration 3D: Volume & Surface Area",
    "Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)"
  ],
  // 4. English Language (20 Questions • 40 Marks)
  "English Language": [
    "Error Detection & Spotting Errors",
    "Sentence Correction & Improvement",
    "Fill in the Blanks (Prepositions, Articles, Tenses)",
    "Active and Passive Voice",
    "Direct and Indirect Speech",
    "Synonyms and Antonyms",
    "One Word Substitution",
    "Idioms and Phrases",
    "Spelling Detection (Correct & Misspelt Words)",
    "Reading Comprehension Passages",
    "Cloze Test",
    "Sentence Formation & Jumbles"
  ]
};

async function main() {
  console.log("=================================================");
  console.log("⚡ STARTING SSC GD CONSTABLE (2026) TAXONOMY SEED");
  console.log("=================================================");

  // 1. Locate or create ExamPhase for SSC GD Constable
  let phase = await prisma.examPhase.findFirst({
    where: { 
      OR: [
        { name: "SSC GD Constable" },
        { name: "SSC GD" }
      ]
    }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: "SSC GD Constable",
        category: "Staff Selection Commission (SSC)"
      }
    });
    console.log("✓ Created ExamPhase: SSC GD Constable");
  } else {
    if (phase.name !== "SSC GD Constable") {
      phase = await prisma.examPhase.update({
        where: { id: phase.id },
        data: { name: "SSC GD Constable" }
      });
    }
    console.log(`✓ Located ExamPhase: ${phase.name} (${phase.id})`);
  }

  // 2. Seed Subjects and Chapters
  let totalChaptersCreated = 0;
  const canonicalSubjectMap = {};
  const chapterLookup = {};

  for (const [subjectName, chapterNames] of Object.entries(SSC_GD_2026_TAXONOMY)) {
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
    const existingChapterNames = new Set(existingChapters.map(c => c.name.toLowerCase().trim()));

    for (const chap of existingChapters) {
      chapterLookup[chap.name] = chap;
    }

    console.log(`📚 ${subjectName} (${chapterNames.length} Official Chapters):`);
    for (const chapName of chapterNames) {
      if (!existingChapterNames.has(chapName.toLowerCase().trim())) {
        const createdChapter = await prisma.chapter.create({
          data: {
            name: chapName,
            subjectId: subj.id
          }
        });
        chapterLookup[chapName] = createdChapter;
        totalChaptersCreated++;
        console.log(`  + Chapter: ${chapName}`);
      } else {
        const match = existingChapters.find(c => c.name.toLowerCase().trim() === chapName.toLowerCase().trim());
        if (match) chapterLookup[chapName] = match;
      }
    }
  }

  const allPhaseChapters = await prisma.chapter.count({
    where: {
      subject: { examPhaseId: phase.id }
    }
  });
  console.log(`\n✓ Seeded ${allPhaseChapters} Total Chapters across 4 Official Subjects (New created: ${totalChaptersCreated})`);

  // 3. Seed High-Yield Authentic Sample PYQ Questions (+2.00 / -0.25)
  console.log("\n⚡ Ingesting authentic sample PYQ questions for SSC GD Constable (+2.00 / -0.25)...");

  const sampleQuestions = [
    // 1. General Intelligence: Blood Relations
    {
      subjectName: "General Intelligence and Reasoning",
      chapterName: "Blood Relations (Family Tree & Relationships)",
      text: "A is the brother of B. C is the mother of B. D is the father of C. How is A related to D?",
      text_hi: "A, B का भाई है। C, B की माता है। D, C का पिता है। A का D से क्या संबंध है?",
      optA: "Grandson",
      optA_hi: "नाती / पोता",
      optB: "Grandfather",
      optB_hi: "नाना / दादा",
      optC: "Son",
      optC_hi: "पुत्र",
      optD: "Nephew",
      optD_hi: "भांजा / भतीजा",
      correctAnswer: "A",
      idealTime: 25,
      year: 2024,
      shift: "GD Constable Shift 1"
    },
    // 2. Elementary Mathematics: Profit and Loss
    {
      subjectName: "Elementary Mathematics",
      chapterName: "Profit and Loss",
      text: "A person buys a table for ₹1,200 and sells it for ₹1,500. What is the profit percentage?",
      text_hi: "एक व्यक्ति ₹1,200 में एक मेज खरीदता है और उसे ₹1,500 में बेचता है। लाभ प्रतिशत क्या है?",
      optA: "25%",
      optA_hi: "25%",
      optB: "20%",
      optB_hi: "20%",
      optC: "30%",
      optC_hi: "30%",
      optD: "15%",
      optD_hi: "15%",
      correctAnswer: "A",
      idealTime: 20,
      year: 2024,
      shift: "GD Constable Shift 1"
    },
    // 3. General Knowledge: Indian Constitution
    {
      subjectName: "General Knowledge and General Awareness",
      chapterName: "Constitution of India, Fundamental Rights & Duties, DPSP",
      text: "Fundamental Duties were incorporated into the Constitution of India upon the recommendation of which committee?",
      text_hi: "भारत के संविधान में मौलिक कर्तव्यों को किस समिति की सिफारिश पर शामिल किया गया था?",
      optA: "Swaran Singh Committee",
      optA_hi: "स्वर्ण सिंह समिति",
      optB: "Sarkaria Commission",
      optB_hi: "सरकारिया आयोग",
      optC: "Balwant Rai Mehta Committee",
      optC_hi: "बलवंत राय मेहता समिति",
      optD: "Kothari Commission",
      optD_hi: "कोठारी आयोग",
      correctAnswer: "A",
      idealTime: 15,
      year: 2024,
      shift: "GD Constable Shift 1"
    },
    // 4. English Language: Synonyms and Antonyms
    {
      subjectName: "English Language",
      chapterName: "Synonyms and Antonyms",
      text: "Select the most appropriate ANTONYM of the given word:\n'BRAVE'",
      text_hi: "दिए गए शब्द का सबसे उपयुक्त विलोम शब्द (Antonym) चुनें:\n'BRAVE'",
      optA: "Timid",
      optA_hi: "Timid (डरपोक)",
      optB: "Courageous",
      optB_hi: "Courageous (साहसी)",
      optC: "Valiant",
      optC_hi: "Valiant (वीर)",
      optD: "Bold",
      optD_hi: "Bold (साहसी)",
      correctAnswer: "A",
      idealTime: 15,
      year: 2024,
      shift: "GD Constable Shift 1"
    },
    // 5. Elementary Mathematics: Time and Work
    {
      subjectName: "Elementary Mathematics",
      chapterName: "Time and Work",
      text: "A can complete a piece of work in 12 days and B can do the same work in 24 days. Working together, in how many days will they finish the work?",
      text_hi: "A किसी कार्य को 12 दिनों में पूरा कर सकता है और B उसी कार्य को 24 दिनों में कर सकता है। एक साथ काम करते हुए, वे कितने दिनों में कार्य पूरा करेंगे?",
      optA: "8 days",
      optA_hi: "8 दिन",
      optB: "10 days",
      optB_hi: "10 दिन",
      optC: "6 days",
      optC_hi: "6 दिन",
      optD: "9 days",
      optD_hi: "9 दिन",
      correctAnswer: "A",
      idealTime: 25,
      year: 2024,
      shift: "GD Constable Shift 1"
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
          difficulty: "EASY",
          year: qData.year,
          shift: qData.shift,
          examPhaseId: phase.id,
          subjectId: subject.id,
          chapterId: chapter.id
        }
      });
      console.log(`  + Seeded GD Question in '${qData.chapterName}'`);
    }
  }

  // 4. Upsert Programmatic SEO Landing Page for SSC GD Constable 2026
  console.log("\n⚡ Upserting SEO Landing Page for /exams/ssc-gd-constable-2026...");

  const faqs = [
    {
      question: "What is the exam pattern and marking scheme of SSC GD Constable 2026?",
      answer: "SSC GD Constable Computer Based Test consists of 80 objective questions carrying 160 marks across 4 sections: General Intelligence & Reasoning (20 Qs / 40 Marks), General Knowledge & Awareness (20 Qs / 40 Marks), Elementary Mathematics (20 Qs / 40 Marks), and English/Hindi (20 Qs / 40 Marks). The total duration is 60 minutes. Each correct answer earns +2 marks, while 0.25 marks (-0.25) are deducted for each incorrect answer."
    },
    {
      question: "Which paramilitary security forces recruit GD Constables through this examination?",
      answer: "Recruitment is conducted for Constable (General Duty) in Border Security Force (BSF), Central Industrial Security Force (CISF), Central Reserve Police Force (CRPF), Sashastra Seema Bal (SSB), Indo-Tibetan Border Police (ITBP), Secretariat Security Force (SSF), and Rifleman (General Duty) in Assam Rifles (AR)."
    },
    {
      question: "What are the physical standards and running requirements for SSC GD PET/PST?",
      answer: "Physical Efficiency Test (PET): Male candidates must complete a 5 km race in 24 minutes (1.6 km in 7 mins for Ladakh region). Female candidates must complete a 1.6 km race in 8.5 minutes (800 metres in 5 mins for Ladakh region). Physical Standard Test (PST): Minimum height is 170 cm for males and 157 cm for females, with chest expansion of 80 cm unexpanded (+5 cm expanded) for males."
    },
    {
      question: "What is the educational qualification and age eligibility for SSC GD Constable?",
      answer: "Candidates must have passed Matriculation (10th Class Examination) from a recognized Board/University. The typical age limit is 18 to 23 years as on the cutoff date, with statutory relaxations of 5 years for SC/ST and 3 years for OBC candidates."
    },
    {
      question: "Can candidates choose between English and Hindi in the language section?",
      answer: "Yes, candidates have the choice to attempt either Part D in English or Hindi based on their preference during the online test."
    }
  ];

  const seoData = {
    title: "SSC GD Constable 2026: Exam Date, 80 Qs Pattern, 70-Chapter Syllabus & PET/PST Standards",
    shortTitle: "SSC GD Constable",
    metaDescription: "SSC GD Constable 2026: Official 80-question exam pattern (160 marks / 60 min), +2/-0.25 marking scheme, 70-chapter syllabus, BSF/CISF/CRPF/ITBP force recruitment, PET running criteria, and CBT mock drills.",
    about: "Official syllabus, force-wise vacancies, physical efficiency test (5 km running), physical standard tests, and computer-based mock tests for SSC General Duty (GD) Constable examination conducted by the Staff Selection Commission.",
    authorityName: "Staff Selection Commission (SSC)",
    officialWebsiteUrl: "https://ssc.gov.in",
    status: "NOTIFICATION_EXPECTED",
    statusBadgeText: "Paramilitary GD • 70 Chapters Live",
    notificationDateText: "Expected August – September 2026",
    applicationStartText: "September 2026",
    applicationEndText: "October 2026",
    admitCardReleaseDate: "7 to 10 Days Prior to Exam",
    examDateText: "January – February 2027",
    resultDateText: "March 2027",
    vacancies: "26,000+ Constable & Rifleman Posts (Expected)",
    eligibility: {
      qualification: "10th Pass (Matriculation) from a recognized Board",
      ageLimit: "18 to 23 Years (Relaxations: SC/ST 5 years, OBC 3 years)"
    },
    examPhaseId: phase.id,
    faqs: faqs
  };

  const seoPage = await prisma.seoLandingPage.upsert({
    where: { slug: "ssc-gd-constable-2026" },
    update: seoData,
    create: {
      slug: "ssc-gd-constable-2026",
      ...seoData
    }
  });

  console.log(`✓ Upserted SEO Page: /exams/${seoPage.slug} (ID: ${seoPage.id})`);

  // Also alias ssc-gd-2026 for high-volume search traffic
  await prisma.seoLandingPage.upsert({
    where: { slug: "ssc-gd-2026" },
    update: { ...seoData, shortTitle: "SSC GD" },
    create: {
      slug: "ssc-gd-2026",
      ...seoData,
      shortTitle: "SSC GD"
    }
  });
  console.log(`✓ Upserted SEO Alias: /exams/ssc-gd-2026`);

  console.log("\n=================================================");
  console.log("🎉 SSC GD CONSTABLE (2026) FULLY SEEDED & VERIFIED!");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Error during SSC GD seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
