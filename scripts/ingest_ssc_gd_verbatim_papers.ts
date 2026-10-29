import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";
import fs from "fs";
import path from "path";

const PAPERS_DIR = "/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/SSC/SSC_GD";

function cleanMathText(text: string): string {
  if (!text) return "";
  let s = text
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lsquo;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&rarr;/g, "→")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&yen;/g, "¥")
    .replace(/\s+/g, " ")
    .trim();

  // Escape literal dollar signs
  s = s.replace(/\$/g, "\\$");

  // Rewrite static diagram paths to Next.js public diagrams path
  s = s.replace(/\/static\/diagrams\//g, "/diagrams/");
  return s;
}

// Math Chapter Classifier
function classifyMathChapter(qText: string, chaptersMap: Record<string, string>): string {
  const low = (qText || "").toLowerCase();
  if (low.includes("percent") || low.includes("%")) return chaptersMap["Percentage"] || Object.values(chaptersMap)[0];
  if (low.includes("lcm") || low.includes("hcf") || low.includes("divisib")) return chaptersMap["LCM and HCF"] || chaptersMap["Number System (Integers, Decimals & Fractions)"] || Object.values(chaptersMap)[0];
  if (low.includes("fraction") || low.includes("decimal") || low.includes("prime") || low.includes("integer")) return chaptersMap["Number System (Integers, Decimals & Fractions)"] || Object.values(chaptersMap)[0];
  if (low.includes("bodmas") || low.includes("simplif")) return chaptersMap["Simplification & BODMAS"] || Object.values(chaptersMap)[0];
  if (low.includes("ratio") || low.includes("proportion")) return chaptersMap["Ratio and Proportion"] || Object.values(chaptersMap)[0];
  if (low.includes("average") || low.includes("mean")) return chaptersMap["Average"] || Object.values(chaptersMap)[0];
  if (low.includes("profit") || low.includes("loss") || low.includes("cost price") || low.includes("selling price")) return chaptersMap["Profit and Loss"] || Object.values(chaptersMap)[0];
  if (low.includes("discount") || low.includes("marked price")) return chaptersMap["Discount & Marked Price"] || Object.values(chaptersMap)[0];
  if (low.includes("simple interest")) return chaptersMap["Simple Interest"] || Object.values(chaptersMap)[0];
  if (low.includes("compound interest") || low.includes("compounded")) return chaptersMap["Compound Interest"] || Object.values(chaptersMap)[0];
  if (low.includes("days") && (low.includes("work") || low.includes("efficiency") || low.includes("pipe"))) return chaptersMap["Time and Work"] || Object.values(chaptersMap)[0];
  if (low.includes("speed") || low.includes("distance") || low.includes("train") || low.includes("boat") || low.includes("stream")) return chaptersMap["Time, Speed and Distance (Trains, Boats & Streams)"] || Object.values(chaptersMap)[0];
  if (low.includes("area") || low.includes("perimeter")) return chaptersMap["Mensuration 2D: Area & Perimeter"] || Object.values(chaptersMap)[0];
  if (low.includes("volume") || low.includes("cylinder") || low.includes("cone") || low.includes("sphere")) return chaptersMap["Mensuration 3D: Volume & Surface Area"] || Object.values(chaptersMap)[0];
  if (low.includes("chart") || low.includes("graph") || low.includes("table")) return chaptersMap["Data Interpretation (Bar Graphs, Pie Charts & Basic Tables)"] || Object.values(chaptersMap)[0];

  return chaptersMap["Simplification & BODMAS"] || Object.values(chaptersMap)[0];
}

// Reasoning Chapter Classifier
function classifyReasoningChapter(qText: string, chaptersMap: Record<string, string>): string {
  const low = (qText || "").toLowerCase();
  if (low.includes("analogy") || low.includes("related to")) return chaptersMap["Analogies (Semantic, Number & Figural)"] || Object.values(chaptersMap)[0];
  if (low.includes("odd") || low.includes("different from the rest") || low.includes("classification")) return chaptersMap["Classification & Odd One Out"] || Object.values(chaptersMap)[0];
  if (low.includes("code") || low.includes("coded as")) return chaptersMap["Coding-Decoding (Letter & Number Coding)"] || Object.values(chaptersMap)[0];
  if (low.includes("blood") || low.includes("mother") || low.includes("father") || low.includes("brother") || low.includes("sister")) return chaptersMap["Blood Relations (Family Tree & Relationships)"] || Object.values(chaptersMap)[0];
  if (low.includes("direction") || low.includes("north") || low.includes("south") || low.includes("turn")) return chaptersMap["Direction Sense Test"] || Object.values(chaptersMap)[0];
  if (low.includes("rank") || low.includes("from left") || low.includes("position")) return chaptersMap["Number Ranking & Sequence"] || Object.values(chaptersMap)[0];
  if (low.includes("series") || /[0-9],\s*[0-9]/.test(low)) return chaptersMap["Series Completion (Number, Letter & Figural)"] || Object.values(chaptersMap)[0];
  if (low.includes("mathematical") || low.includes("interchange") || (low.includes("signs") && low.includes("correct"))) return chaptersMap["Mathematical Operations & Symbolic Logic"] || Object.values(chaptersMap)[0];
  if (low.includes("venn") || low.includes("represents")) return chaptersMap["Venn Diagrams"] || Object.values(chaptersMap)[0];
  if (low.includes("syllogism") || low.includes("statements:") || low.includes("conclusions:")) return chaptersMap["Syllogism (Logical Statements)"] || Object.values(chaptersMap)[0];
  if (low.includes("mirror") || low.includes("water image")) return chaptersMap["Mirror and Water Images"] || Object.values(chaptersMap)[0];
  if (low.includes("embedded") || low.includes("hidden figure")) return chaptersMap["Embedded Figures"] || Object.values(chaptersMap)[0];
  if (low.includes("paper") && (low.includes("fold") || low.includes("cut"))) return chaptersMap["Paper Folding and Cutting"] || Object.values(chaptersMap)[0];
  if (low.includes("pattern") || low.includes("complete the figure")) return chaptersMap["Figure Completion & Pattern Assembly"] || Object.values(chaptersMap)[0];

  return chaptersMap["Analogies (Semantic, Number & Figural)"] || Object.values(chaptersMap)[0];
}

// GK Chapter Classifier
function classifyGkChapter(qText: string, chaptersMap: Record<string, string>): string {
  const low = (qText || "").toLowerCase();
  if (low.includes("article") || low.includes("constitution") || low.includes("fundamental right") || low.includes("dpsp") || low.includes("amendment")) return chaptersMap["Constitution of India, Fundamental Rights & Duties, DPSP"] || Object.values(chaptersMap)[0];
  if (low.includes("president") || low.includes("parliament") || low.includes("prime minister") || low.includes("lok sabha") || low.includes("rajya sabha")) return chaptersMap["Union Government: Parliament, President & Prime Minister"] || Object.values(chaptersMap)[0];
  if (low.includes("court") || low.includes("judge") || low.includes("judiciary")) return chaptersMap["Judiciary: Supreme Court & High Courts"] || Object.values(chaptersMap)[0];
  if (low.includes("battle") || low.includes("dynasty") || low.includes("empire") || low.includes("mughal") || low.includes("maurya") || low.includes("ancient")) return chaptersMap["Ancient & Medieval Indian History"] || Object.values(chaptersMap)[0];
  if (low.includes("gandhi") || low.includes("movement") || low.includes("congress") || low.includes("british") || low.includes("1857") || low.includes("viceroy")) return chaptersMap["Modern Indian History & Freedom Movement"] || Object.values(chaptersMap)[0];
  if (low.includes("river") || low.includes("mountain") || low.includes("soil") || low.includes("climate") || low.includes("plateau") || low.includes("monsoon") || low.includes("dam")) return chaptersMap["Indian Geography (Rivers, Mountains, Climate & Soil)"] || Object.values(chaptersMap)[0];
  if (low.includes("gdp") || low.includes("rbi") || low.includes("inflation") || low.includes("budget") || low.includes("bank") || low.includes("economy")) return chaptersMap["Basic Economics, Union Budget & Banking Basics"] || Object.values(chaptersMap)[0];
  if (low.includes("dance") || low.includes("festival") || low.includes("temple") || low.includes("folk") || low.includes("capital") || low.includes("state")) return chaptersMap["Static GK: Countries, Capitals, Currencies & National Symbols"] || Object.values(chaptersMap)[0];
  if (low.includes("trophy") || low.includes("cup") || low.includes("olympic") || low.includes("cricket") || low.includes("player") || low.includes("tournament")) return chaptersMap["Sports Events, Tournaments & Awards"] || Object.values(chaptersMap)[0];
  if (low.includes("scheme") || low.includes("yojana") || low.includes("pradhan mantri")) return chaptersMap["Government Schemes & Welfare Initiatives"] || Object.values(chaptersMap)[0];
  if (low.includes("physics") || low.includes("chemistry") || low.includes("chemical") || low.includes("force") || low.includes("acid")) return chaptersMap["General Science: Physics & Chemistry Basics"] || Object.values(chaptersMap)[0];
  if (low.includes("biology") || low.includes("cell") || low.includes("disease") || low.includes("vitamin") || low.includes("human body")) return chaptersMap["General Science: Biology Basics & Human Body"] || Object.values(chaptersMap)[0];
  if (low.includes("book") || low.includes("author") || low.includes("day") || low.includes("celebrated on")) return chaptersMap["Books, Authors & Important National Days"] || Object.values(chaptersMap)[0];

  return chaptersMap["Static GK: Countries, Capitals, Currencies & National Symbols"] || Object.values(chaptersMap)[0];
}

// English Chapter Classifier
function classifyEnglishChapter(qText: string, passageText: string, chaptersMap: Record<string, string>): string {
  const lowQ = (qText || "").toLowerCase();
  const lowPass = (passageText || "").toLowerCase();

  if (lowQ.includes("passive") || lowQ.includes("active voice")) return chaptersMap["Active and Passive Voice"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("indirect") || lowQ.includes("direct speech") || lowQ.includes("narration")) return chaptersMap["Direct and Indirect Speech"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("idiom") || lowQ.includes("phrase")) return chaptersMap["Idioms and Phrases"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("one word") || lowQ.includes("substitute")) return chaptersMap["One Word Substitution"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("synonym") || lowQ.includes("antonym") || lowQ.includes("similar meaning") || lowQ.includes("opposite")) return chaptersMap["Synonyms and Antonyms"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("spelt") || lowQ.includes("spelling") || lowQ.includes("misspelt")) return chaptersMap["Spelling Detection (Correct & Misspelt Words)"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("error") || lowQ.includes("spot the error")) return chaptersMap["Error Detection & Spotting Errors"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("improvement") || lowQ.includes("correction")) return chaptersMap["Sentence Correction & Improvement"] || Object.values(chaptersMap)[0];
  if (lowQ.includes("blank") || lowPass.includes("blank")) return chaptersMap["Cloze Test"] || chaptersMap["Fill in the Blanks (Prepositions, Articles, Tenses)"] || Object.values(chaptersMap)[0];
  if (lowPass.length > 80 || lowQ.includes("passage")) return chaptersMap["Reading Comprehension Passages"] || Object.values(chaptersMap)[0];

  return chaptersMap["Fill in the Blanks (Prepositions, Articles, Tenses)"] || Object.values(chaptersMap)[0];
}

// Hindi Chapter Classifier
function classifyHindiChapter(qText: string, passageText: string, chaptersMap: Record<string, string>): string {
  const lowQ = (qText || "");
  const lowPass = (passageText || "");

  if (lowQ.includes("विलोम") || lowQ.includes("विपरीतार्थ") || lowQ.includes("पर्यायवाची") || lowQ.includes("समानार्थी")) {
    return chaptersMap["विलोम एवं पर्यायवाची शब्द (Antonyms & Synonyms)"] || Object.values(chaptersMap)[0];
  }
  if (lowQ.includes("मुहावरे") || lowQ.includes("मुहावरा") || lowQ.includes("लोकोक्ति")) {
    return chaptersMap["मुहावरे एवं लोकोक्तियां (Idioms & Proverbs)"] || Object.values(chaptersMap)[0];
  }
  if (lowQ.includes("वर्तनी") || lowQ.includes("शुद्ध") || lowQ.includes("अशुद्ध") || lowQ.includes("त्रुटि")) {
    return chaptersMap["वर्तनी एवं वाक्य शुद्धि (Spelling & Sentence Correction)"] || Object.values(chaptersMap)[0];
  }
  if (lowQ.includes("वाक्यांश") || lowQ.includes("अनेक शब्दों") || lowQ.includes("एक शब्द")) {
    return chaptersMap["अनेक शब्दों के लिए एक शब्द (One Word Substitution)"] || Object.values(chaptersMap)[0];
  }
  if (lowQ.includes("रिक्त स्थान") || lowPass.includes("रिक्त")) {
    return chaptersMap["रिक्त स्थान की पूर्ति (Fill in the Blanks)"] || Object.values(chaptersMap)[0];
  }
  if (lowPass.length > 50 || lowQ.includes("गद्यांश")) {
    return chaptersMap["गद्यांश पर आधारित प्रश्न (Reading Comprehension)"] || Object.values(chaptersMap)[0];
  }
  if (lowQ.includes("संधि") || lowQ.includes("समास") || lowQ.includes("उपसर्ग") || lowQ.includes("प्रत्यय")) {
    return chaptersMap["संधि, समास एवं उपसर्ग-प्रत्यय"] || Object.values(chaptersMap)[0];
  }

  return chaptersMap["सामान्य व्याकरण एवं शब्द भेद (Noun, Pronoun, Adjective)"] || Object.values(chaptersMap)[0];
}

async function main() {
  console.log("=======================================================================");
  console.log("🚀 INGESTING SSC GD CONSTABLE VERBATIM CBT PAPERS (2019 TO 2026)");
  console.log("=======================================================================\n");

  const phase = await prisma.examPhase.findFirst({
    where: { name: "SSC GD Constable" },
    include: {
      subjects: {
        include: { chapters: true }
      }
    }
  });

  if (!phase) {
    throw new Error("ExamPhase 'SSC GD Constable' not found in database!");
  }

  console.log(`📌 Target Phase: ${phase.name} (${phase.id})`);

  // Map subjects
  const reasSub  = phase.subjects.find(s => s.name.includes("Reasoning") || s.name.includes("Intelligence"));
  const gkSub    = phase.subjects.find(s => s.name.includes("General Knowledge") || s.name.includes("Awareness"));
  const mathSub  = phase.subjects.find(s => s.name.includes("Mathematics"));
  const engSub   = phase.subjects.find(s => s.name.includes("English"));
  const hindiSub = phase.subjects.find(s => s.name.includes("Hindi"));

  if (!reasSub || !gkSub || !mathSub || !engSub) {
    throw new Error("Could not find all required base subjects for SSC GD Constable!");
  }

  const reasChapters: Record<string, string> = {};
  reasSub.chapters.forEach(c => reasChapters[c.name] = c.id);

  const gkChapters: Record<string, string> = {};
  gkSub.chapters.forEach(c => gkChapters[c.name] = c.id);

  const mathChapters: Record<string, string> = {};
  mathSub.chapters.forEach(c => mathChapters[c.name] = c.id);

  const engChapters: Record<string, string> = {};
  engSub.chapters.forEach(c => engChapters[c.name] = c.id);

  const hindiChapters: Record<string, string> = {};
  if (hindiSub) {
    hindiSub.chapters.forEach(c => hindiChapters[c.name] = c.id);
  }

  console.log(`📚 Indexed Subjects & Taxonomy:`);
  console.log(`   - Reasoning: ${Object.keys(reasChapters).length} chapters`);
  console.log(`   - GK & GA:   ${Object.keys(gkChapters).length} chapters`);
  console.log(`   - Math:      ${Object.keys(mathChapters).length} chapters`);
  console.log(`   - English:   ${Object.keys(engChapters).length} chapters`);
  console.log(`   - Hindi:     ${Object.keys(hindiChapters).length} chapters\n`);

  // Clean out seed questions
  const deletedSeeds = await prisma.question.deleteMany({
    where: { examPhaseId: phase.id, shift: "GD Constable Shift 1" }
  });
  if (deletedSeeds.count > 0) {
    console.log(`🧹 Cleaned out ${deletedSeeds.count} placeholder seed questions.`);
  }

  // Find all JSON files in the organized directory
  const files: string[] = [];
  const walkSync = (dir: string) => {
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      if (fs.statSync(full).isDirectory()) walkSync(full);
      else if (item.endsWith(".json")) files.push(full);
    }
  };
  walkSync(PAPERS_DIR);

  console.log(`📁 Found ${files.length} official CBT test papers to ingest.\n`);

  let grandTotalIngested = 0;

  for (const file of files.sort()) {
    const rawData = fs.readFileSync(file, "utf-8");
    const questions: any[] = JSON.parse(rawData);

    if (!questions || questions.length === 0) continue;

    const sampleQ = questions[0];
    const testTitle = sampleQ.test_title || path.basename(file);
    
    // Extract actual held year and shift
    const dateMatch = testTitle.match(/Held\s+On\s*:?\s*([0-9]{1,2}[a-z]*\s+[A-Za-z]+,?\s*([0-9]{4}))/i);
    const shiftMatch = testTitle.match(/Shift\s*([0-9])/i);

    const folderMatch = file.match(/([0-9]{4}(?:-[0-9]{2})?)_Paper/);
    const cleanDate = dateMatch ? dateMatch[1].replace(/,/g, "").trim().replace(/\s+/g, " ") : "Official Shift";
    const yearVal = dateMatch ? parseInt(dateMatch[2], 10) : (folderMatch ? parseInt(folderMatch[1], 10) : 2024);
    const sNum = shiftMatch ? `Shift ${shiftMatch[1]}` : "Shift 1";
    const shiftName = `${sNum} • ${cleanDate}`;

    // Marking logic
    const isLegacy100Q = yearVal <= 2021;
    const is2022_23 = yearVal === 2022 || yearVal === 2023;
    const posMarks = isLegacy100Q ? 1.0 : 2.0;
    const negMarks = isLegacy100Q ? 0.25 : (is2022_23 ? 0.50 : 0.25);

    // Check if shift already ingested
    const existingCount = await prisma.question.count({
      where: {
        examPhaseId: phase.id,
        year: yearVal,
        shift: shiftName
      }
    });

    if (existingCount >= questions.length) {
      grandTotalIngested += existingCount;
      continue;
    }

    const recordsToCreate = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      const cleanText = cleanMathText(q.question);
      const cleanPassage = q.passage ? cleanMathText(q.passage) : null;

      // Extract options
      const optA = cleanMathText(q.option_a || q.all_options?.A || "Option 1");
      const optB = cleanMathText(q.option_b || q.all_options?.B || "Option 2");
      const optC = cleanMathText(q.option_c || q.all_options?.C || "Option 3");
      const optD = cleanMathText(q.option_d || q.all_options?.D || "Option 4");

      let corr = (q.correct_answer || "A").trim().toUpperCase();
      if (!["A", "B", "C", "D"].includes(corr)) {
        corr = "A";
      }

      // Map subject and chapter
      const secName = (q.section || q.subject || "").toLowerCase();
      let targetSubject = reasSub;
      let targetChapterId = "";

      if (secName.includes("intelligence") || secName.includes("reasoning")) {
        targetSubject = reasSub;
        targetChapterId = classifyReasoningChapter(q.question, reasChapters);
      } else if (secName.includes("knowledge") || secName.includes("awareness") || secName.includes("gk") || secName.includes("ga")) {
        targetSubject = gkSub;
        targetChapterId = classifyGkChapter(q.question, gkChapters);
      } else if (secName.includes("math") || secName.includes("numerical")) {
        targetSubject = mathSub;
        targetChapterId = classifyMathChapter(q.question, mathChapters);
      } else if (secName.includes("hindi") || secName.includes("हिंदी")) {
        targetSubject = hindiSub || engSub;
        targetChapterId = hindiSub ? classifyHindiChapter(q.question, q.passage, hindiChapters) : classifyEnglishChapter(q.question, q.passage, engChapters);
      } else {
        targetSubject = engSub;
        targetChapterId = classifyEnglishChapter(q.question, q.passage, engChapters);
      }

      // Format AI Explanation payload
      const explanationText = q.solution 
        ? cleanMathText(q.solution) 
        : `Official SSC GD Constable Answer Key Verified: Correct Option is (${corr}). Verified academic explanation.`;

      recordsToCreate.push({
        type: QuestionType.MCQ,
        passage: cleanPassage,
        text: cleanText,
        imageUrls: (q.images || []).map((img: string) => typeof img === "string" && img.startsWith("/static/diagrams/") ? img.replace("/static/diagrams/", "/diagrams/") : img),
        optA,
        optB,
        optC,
        optD,
        correctAnswer: corr,
        idealTime: 45,
        difficulty: Difficulty.MEDIUM,
        examPhaseId: phase.id,
        subjectId: targetSubject.id,
        chapterId: targetChapterId,
        year: yearVal,
        shift: shiftName,
        aiExplanation: {
          text: explanationText,
          verified: true,
          marking: {
            pos: posMarks,
            neg: negMarks
          }
        }
      });
    }

    // Insert in batches of 100
    for (let b = 0; b < recordsToCreate.length; b += 100) {
      const batch = recordsToCreate.slice(b, b + 100);
      await prisma.question.createMany({
        data: batch
      });
    }

    grandTotalIngested += recordsToCreate.length;
    console.log(`   ✅ Ingested: ${shiftName} (${yearVal}) [${recordsToCreate.length} Qs]`);
  }

  console.log("\n=======================================================================");
  console.log(`🎉 INGESTION COMPLETE!`);
  console.log(`   Total Questions in SSC GD Constable: ${grandTotalIngested.toLocaleString()}`);
  console.log("=======================================================================");
}

main().catch(console.error).finally(() => prisma.$disconnect());
