const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ============================================================================
// CBSE CLASS 10TH BOARD (2025–2026) OFFICIAL RATIONALISED NCERT TAXONOMY
// ============================================================================

const CBSE_CLASS_10 = {
  name: "CBSE Class 10th Board",
  category: "School Boards",
  subjects: {
    "Mathematics": [
      "Real Numbers",
      "Polynomials",
      "Pair of Linear Equations in Two Variables",
      "Quadratic Equations",
      "Arithmetic Progressions",
      "Triangles",
      "Coordinate Geometry",
      "Introduction to Trigonometry",
      "Some Applications of Trigonometry",
      "Circles",
      "Areas Related to Circles",
      "Surface Areas and Volumes",
      "Statistics",
      "Probability"
    ],
    "Science": [
      // Chemistry
      "Chemical Reactions and Equations",
      "Acids, Bases and Salts",
      "Metals and Non-metals",
      "Carbon and its Compounds",
      // Biology
      "Life Processes",
      "Control and Coordination",
      "How do Organisms Reproduce?",
      "Heredity",
      // Physics
      "Light – Reflection and Refraction",
      "The Human Eye and the Colourful World",
      "Electricity",
      "Magnetic Effects of Electric Current",
      // Natural Resources
      "Our Environment"
    ],
    "Social Science": [
      // History (India and the Contemporary World – II)
      "The Rise of Nationalism in Europe",
      "Nationalism in India",
      "The Making of a Global World",
      "The Age of Industrialisation",
      "Print Culture and the Modern World",
      // Geography (Contemporary India – II)
      "Resources and Development",
      "Forest and Wildlife Resources",
      "Water Resources",
      "Agriculture",
      "Minerals and Energy Resources",
      "Manufacturing Industries",
      "Lifelines of National Economy",
      // Political Science (Democratic Politics – II)
      "Power Sharing",
      "Federalism",
      "Gender, Religion and Caste",
      "Political Parties",
      "Outcomes of Democracy",
      // Economics (Understanding Economic Development)
      "Development",
      "Sectors of the Indian Economy",
      "Money and Credit",
      "Globalisation and the Indian Economy"
    ],
    "English (Language & Literature)": [
      // First Flight - Prose
      "A Letter to God",
      "Nelson Mandela: Long Walk to Freedom",
      "Two Stories About Flying",
      "From the Diary of Anne Frank",
      "Glimpses of India",
      "Mijbil the Otter",
      "Madam Rides the Bus",
      "The Sermon at Benares",
      "The Proposal",
      // First Flight - Poetry
      "Dust of Snow",
      "Fire and Ice",
      "A Tiger in the Zoo",
      "How to Tell Wild Animals",
      "The Ball Poem",
      "Amanda!",
      "The Trees",
      "Fog",
      "The Tale of Custard the Dragon",
      "For Anne Gregory",
      // Footprints without Feet - Supplementary Reader
      "A Triumph of Surgery",
      "The Thief’s Story",
      "The Midnight Visitor",
      "A Question of Trust",
      "Footprints without Feet",
      "The Making of a Scientist",
      "The Necklace",
      "Bholi",
      "The Book That Saved the Earth"
    ],
    "Hindi (Course A)": [
      // Kshitij Bhag-2 (Kavya Khand)
      "सूरदास – पद",
      "तुलसीदास – राम-लक्ष्मण-परशुराम संवाद",
      "जयशंकर प्रसाद – आत्मकथ्य",
      "सूर्यकांत त्रिपाठी 'निराला' – उत्साह, अट नहीं रही है",
      "नागार्जुन – यह दंतुरित मुस्कान, फसल",
      "मंगलेश डबराल – संगतकार",
      // Kshitij Bhag-2 (Gadya Khand)
      "नेताजी का चश्मा",
      "बालगोबिन भगत",
      "लखनवी अंदाज़",
      "एक कहानी यह भी",
      "नौबतखाने में इबादत",
      "संस्कृति",
      // Kritika Bhag-2 (Supplementary)
      "माता का अँचल",
      "साना-साना हाथ जोड़ि…",
      "मैं क्यों लिखता हूँ?",
      // Vyakaran
      "रचना के आधार पर वाक्य भेद",
      "वाच्य",
      "पद परिचय",
      "अलंकार"
    ]
  }
};

// Authentic Board-style Sample Questions
function getSampleQuestionsForSubject(subjectName) {
  const sLower = subjectName.toLowerCase();
  const qList = [];

  if (sLower.includes("math")) {
    qList.push({
      chapterName: "Real Numbers",
      text: "If two positive integers a and b are written as a = x³y² and b = xy³, where x and y are prime numbers, then HCF(a, b) is:",
      text_hi: "यदि दो धनात्मक पूर्णांकों a और b को a = x³y² और b = xy³ के रूप में लिखा जाता है, जहाँ x और y अभाज्य संख्याएँ हैं, तो HCF(a, b) क्या होगा?",
      optA: "xy",
      optA_hi: "xy",
      optB: "xy²",
      optB_hi: "xy²",
      optC: "x³y³",
      optC_hi: "x³y³",
      optD: "x²y²",
      optD_hi: "x²y²",
      correctAnswer: "B",
      idealTime: 45,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "HCF is the product of the smallest power of each common prime factor involved. The common prime factors are x and y. Smallest power of x is x¹; smallest power of y is y². Thus, HCF(a, b) = xy².",
        explanation_hi: "HCF प्रत्येक उभयनिष्ठ अभाज्य गुणनखंड की सबसे छोटी घात का गुणनफल होता है। x की न्यूनतम घात 1 तथा y की न्यूनतम घात 2 है। अतः HCF(a, b) = xy²।"
      }
    });
    qList.push({
      chapterName: "Quadratic Equations",
      text: "The discriminant of the quadratic equation 2x² - 4x + 3 = 0 is:",
      text_hi: "द्विघात समीकरण 2x² - 4x + 3 = 0 का विविक्तकर (Discriminant) क्या है?",
      optA: "-8",
      optA_hi: "-8",
      optB: "10",
      optB_hi: "10",
      optC: "-16",
      optC_hi: "-16",
      optD: "8",
      optD_hi: "8",
      correctAnswer: "A",
      idealTime: 30,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Discriminant D = b² - 4ac. Here a = 2, b = -4, c = 3. D = (-4)² - 4(2)(3) = 16 - 24 = -8. Since D < 0, roots are non-real (imaginary).",
        explanation_hi: "विविक्तकर D = b² - 4ac। यहाँ a = 2, b = -4, c = 3। D = 16 - 24 = -8। D < 0 होने के कारण मूल वास्तविक नहीं हैं।"
      }
    });
  } else if (sLower.includes("science")) {
    qList.push({
      chapterName: "Chemical Reactions and Equations",
      text: "When aqueous solutions of potassium iodide and lead nitrate are mixed, an insoluble precipitate is formed. What is the color of the precipitate and the chemical formula of the compound?",
      text_hi: "जब पोटेशियम आयोडाइड और लेड नाइट्रेट के जलीय घोल को मिलाया जाता है, तो एक अविलेय अवक्षेप बनता है। उस अवक्षेप का रंग और रासायनिक सूत्र क्या है?",
      optA: "Yellow, PbI₂",
      optA_hi: "पीला, PbI₂",
      optB: "White, KNO₃",
      optB_hi: "सफेद, KNO₃",
      optC: "Brown, Pb(NO₃)₂",
      optC_hi: "भूरा, Pb(NO₃)₂",
      optD: "Red, KI",
      optD_hi: "लाल, KI",
      correctAnswer: "A",
      idealTime: 30,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Reaction: 2KI + Pb(NO₃)₂ -> PbI₂ (yellow precipitate) + 2KNO₃. This is a double displacement and precipitation reaction.",
        explanation_hi: "अभिक्रिया: 2KI + Pb(NO₃)₂ -> PbI₂ (पीला अवक्षेप) + 2KNO₃। यह एक द्विविस्थापन एवं अवक्षेपण अभिक्रिया है।"
      }
    });
    qList.push({
      chapterName: "Life Processes",
      text: "Which of the following events does NOT occur during photosynthesis in plants?",
      text_hi: "पादपों में प्रकाश संश्लेषण के दौरान निम्नलिखित में से कौन सी घटना नहीं होती है?",
      optA: "Absorption of light energy by chlorophyll",
      optA_hi: "क्लोरोफिल द्वारा प्रकाश ऊर्जा का अवशोषण",
      optB: "Conversion of light energy to chemical energy",
      optB_hi: "प्रकाश ऊर्जा का रासायनिक ऊर्जा में रूपांतरण",
      optC: "Oxidation of carbon dioxide to carbohydrates",
      optC_hi: "कार्बन डाइऑक्साइड का कार्बोहाइड्रेट में ऑक्सीकरण",
      optD: "Splitting of water molecules into hydrogen and oxygen",
      optD_hi: "जल के अणुओं का हाइड्रोजन और ऑक्सीजन में अपघटन",
      correctAnswer: "C",
      idealTime: 35,
      difficulty: "MEDIUM",
      aiExplanation: {
        explanation: "During photosynthesis, carbon dioxide is REDUCED to carbohydrates (not oxidized). Hence, option C is the incorrect statement.",
        explanation_hi: "प्रकाश संश्लेषण के दौरान कार्बन डाइऑक्साइड कार्बोहाइड्रेट में अपचयित (Reduced) होती है, न कि ऑक्सीकृत।"
      }
    });
  } else if (sLower.includes("social")) {
    qList.push({
      chapterName: "The Rise of Nationalism in Europe",
      text: "Who among the following formed the secret society named 'Young Italy'?",
      text_hi: "निम्नलिखित में से किसने 'यंग इटली' नामक गुप्त संगठन की स्थापना की थी?",
      optA: "Giuseppe Mazzini",
      optA_hi: "ज्युसेपे मेत्सिनी",
      optB: "Count Camillo de Cavour",
      optB_hi: "काउंट कैमिलो दे कावूर",
      optC: "Giuseppe Garibaldi",
      optC_hi: "ज्युसेपे गैरीबाल्डी",
      optD: "Otto von Bismarck",
      optD_hi: "ओटो वॉन बिस्मार्क",
      correctAnswer: "A",
      idealTime: 25,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Giuseppe Mazzini founded two underground societies: 'Young Italy' in Marseilles and 'Young Europe' in Berne to promote Italian unification.",
        explanation_hi: "ज्युसेपे मेत्सिनी ने इटली के एकीकरण के लिए मार्सेई में 'यंग इटली' और बर्न में 'यंग यूरोप' नामक दो गुप्त संगठनों की स्थापना की थी।"
      }
    });
    qList.push({
      chapterName: "Power Sharing",
      text: "Which of the following is an example of horizontal sharing of power in a democracy?",
      text_hi: "निम्नलिखित में से कौन सा लोकतंत्र में सत्ता के क्षैतिज वितरण (Horizontal sharing) का उदाहरण है?",
      optA: "Power shared among Legislature, Executive and Judiciary",
      optA_hi: "विधायिका, कार्यपालिका और न्यायपालिका के बीच सत्ता का बँटवारा",
      optB: "Power shared between Central and State governments",
      optB_hi: "केंद्र और राज्य सरकारों के बीच सत्ता का बँटवारा",
      optC: "Power shared among different social groups",
      optC_hi: "विभिन्न सामाजिक समूहों के बीच सत्ता का बँटवारा",
      optD: "Power shared among political parties and pressure groups",
      optD_hi: "राजनीतिक दलों और दबाव समूहों के बीच सत्ता का बँटवारा",
      correctAnswer: "A",
      idealTime: 30,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Horizontal distribution places different organs of government (Legislature, Executive, Judiciary) at the same level to exercise different powers, creating a system of checks and balances.",
        explanation_hi: "शासन के विभिन्न अंगों (विधायिका, कार्यपालिका और न्यायपालिका) के बीच एक ही स्तर पर सत्ता के बँटवारे को क्षैतिज वितरण कहा जाता है।"
      }
    });
  } else if (sLower.includes("english")) {
    qList.push({
      chapterName: "A Letter to God",
      text: "Why did Lencho describe the raindrops as 'new coins' in the story 'A Letter to God'?",
      text_hi: "'A Letter to God' कहानी में लेंचो ने बारिश की बूंदों को 'नए सिक्के' क्यों कहा?",
      optA: "Because they were shiny like silver",
      optA_hi: "क्योंकि वे चाँदी की तरह चमकदार थीं",
      optB: "Because rain promised a rich harvest that would bring prosperity",
      optB_hi: "क्योंकि बारिश अच्छी फसल का वादा करती थी जिससे समृद्धि आती",
      optC: "Because coins were actually falling from the sky",
      optC_hi: "क्योंकि वास्तव में आसमान से सिक्के गिर रहे थे",
      optD: "Because he wanted to buy new clothes",
      optD_hi: "क्योंकि वह नए कपड़े खरीदना चाहता था",
      correctAnswer: "B",
      idealTime: 25,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "Lencho was a farmer eagerly waiting for rain for his ripe corn crop. A good shower guaranteed a prosperous yield, which would bring money and food for his family.",
        explanation_hi: "लेंचो किसान था और उसकी पकी मक्के की फसल को बारिश की सख्त जरूरत थी। बारिश का मतलब था बंपर फसल और अच्छा मुनाफा।"
      }
    });
  } else if (sLower.includes("hindi")) {
    qList.push({
      chapterName: "नेताजी का चश्मा",
      text: "'नेताजी का चश्मा' पाठ के आधार पर बताइए कि कैप्टन कौन था?",
      text_hi: "'नेताजी का चश्मा' पाठ के आधार पर बताइए कि कैप्टन कौन था?",
      optA: "सेना का एक सेवानिवृत्त सूबेदार",
      optA_hi: "सेना का एक सेवानिवृत्त सूबेदार",
      optB: "चश्मे बेचने वाला एक देशभक्त लंगड़ा व्यक्ति",
      optB_hi: "चश्मे बेचने वाला एक देशभक्त लंगड़ा व्यक्ति",
      optC: "नगरपालिका का एक कर्मचारी",
      optC_hi: "नगरपालिका का एक कर्मचारी",
      optD: "पान वाला",
      optD_hi: "पान वाला",
      correctAnswer: "B",
      idealTime: 20,
      difficulty: "EASY",
      aiExplanation: {
        explanation: "स्वयं प्रकाश द्वारा रचित 'नेताजी का चश्मा' में कैप्टन एक लंगड़ा गरीब फेरीवाला था, जो चश्मे बेचता था और देशभक्ति की भावना से नेताजी की बिना चश्मे वाली मूर्ति पर फ्रेम लगा देता था।",
        explanation_hi: "कैप्टन एक गरीब चश्मा बेचने वाला था, जिसके मन में स्वतंत्रता सेनानियों के प्रति अगाध श्रद्धा थी।"
      }
    });
  }

  return qList;
}

async function main() {
  console.log("==================================================================");
  console.log("⚡ STARTING CBSE CLASS 10TH BOARD (2025–2026) SEEDING");
  console.log("==================================================================");

  let phase = await prisma.examPhase.findFirst({
    where: {
      OR: [
        { name: CBSE_CLASS_10.name },
        { name: "CBSE Class 10" },
        { name: "Class 10th Board" }
      ]
    },
    include: {
      subjects: {
        include: { chapters: true }
      }
    }
  });

  if (!phase) {
    phase = await prisma.examPhase.create({
      data: {
        name: CBSE_CLASS_10.name,
        category: CBSE_CLASS_10.category
      },
      include: {
        subjects: {
          include: { chapters: true }
        }
      }
    });
    console.log(`✓ Created new ExamPhase: '${CBSE_CLASS_10.name}'`);
  } else {
    if (phase.name !== CBSE_CLASS_10.name) {
      await prisma.examPhase.update({
        where: { id: phase.id },
        data: { name: CBSE_CLASS_10.name, category: CBSE_CLASS_10.category }
      });
      console.log(`✓ Standardized ExamPhase name to '${CBSE_CLASS_10.name}'`);
    } else {
      console.log(`✓ Found existing ExamPhase: '${CBSE_CLASS_10.name}'`);
    }
  }

  let totalSubjects = 0;
  let totalChapters = 0;
  let totalQuestions = 0;

  for (const [subjName, chapList] of Object.entries(CBSE_CLASS_10.subjects)) {
    console.log(`\n-------------------------------------------------------------`);
    console.log(`📚 Processing Subject: '${subjName}' (${chapList.length} Chapters)`);
    console.log(`-------------------------------------------------------------`);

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
    const chaptersCreated = [];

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
      chaptersCreated.push(chap);
      totalChapters++;
    }

    console.log(`    ↳ Total Chapters in '${subjName}': ${chapList.length} (${newChapCount} newly inserted).`);

    // Ingest board-style sample questions
    const sampleQs = getSampleQuestionsForSubject(subjName);
    for (const sq of sampleQs) {
      const targetChap = chaptersCreated.find(c => c.name.toLowerCase().trim() === sq.chapterName.toLowerCase().trim()) || chaptersCreated[0];
      if (!targetChap) continue;

      const existingQ = await prisma.question.findFirst({
        where: { text: sq.text, chapterId: targetChap.id }
      });

      if (!existingQ) {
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
            chapterId: targetChap.id,
            year: 2024,
            shift: "Main Board Exam"
          }
        });
        totalQuestions++;
      }
    }
    console.log(`    ✓ Seeded ${sampleQs.length} board-format sample questions for '${subjName}'`);
  }

  console.log("\n==================================================================");
  console.log("🎉 CBSE CLASS 10TH BOARD (2025–2026) SUCCESSFULLY SEEDED IN DB!");
  console.log(`Summary:`);
  console.log(`- Exam Phase:    ${phase.name}`);
  console.log(`- Total Subjects: ${totalSubjects}`);
  console.log(`- Total Chapters: ${totalChapters}`);
  console.log(`- Questions:      ${totalQuestions}`);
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
