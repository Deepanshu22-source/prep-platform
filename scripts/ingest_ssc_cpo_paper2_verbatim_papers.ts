import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";
import fs from "fs";
import path from "path";

const PAPERS_DIR = "/Users/deepanshugupta/Desktop/PrepPlatform/03_Official_PYQ_Archive/SSC/SSC_CPO_Paper_2";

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
  return s;
}

function classifyEnglishChapter(qText: string, passageText: string, exportChapter: string, chaptersMap: Record<string, string>): string {
  const lowQ = (qText || "").toLowerCase();
  const lowPass = (passageText || "").toLowerCase();

  if (lowQ.includes("passive voice") || lowQ.includes("active voice") || lowQ.includes("passive form") || lowQ.includes("active form")) {
    if (chaptersMap["Active and Passive Voice"]) return chaptersMap["Active and Passive Voice"];
  }

  if (lowQ.includes("indirect speech") || lowQ.includes("direct speech") || lowQ.includes("narration") || lowQ.includes("reported speech")) {
    if (chaptersMap["Direct and Indirect Speech (Narration)"]) return chaptersMap["Direct and Indirect Speech (Narration)"];
  }

  if (lowQ.includes("idiom") || lowQ.includes("proverb") || exportChapter === "Idioms & Phrases") {
    if (chaptersMap["Idioms & Idiomatic Expressions"]) return chaptersMap["Idioms & Idiomatic Expressions"];
  }

  if (lowQ.includes("one-word substitute") || lowQ.includes("one word substitute") || lowQ.includes("single word")) {
    if (chaptersMap["Phrases & One-Word Substitution"]) return chaptersMap["Phrases & One-Word Substitution"];
  }

  if (lowQ.includes("antonym") || lowQ.includes("opposite in meaning") || lowQ.includes("synonym") || lowQ.includes("similar in meaning")) {
    if (chaptersMap["Synonyms & Antonyms"]) return chaptersMap["Synonyms & Antonyms"];
  }

  if (lowQ.includes("spelt") || lowQ.includes("spelling") || lowQ.includes("misspelt")) {
    if (chaptersMap["Spelling Detection (Correct & Incorrect Spellings)"]) return chaptersMap["Spelling Detection (Correct & Incorrect Spellings)"];
  }

  if (lowQ.includes("grammatical error") || lowQ.includes("spot the error") || lowQ.includes("contains an error")) {
    if (chaptersMap["Error Recognition & Spotting the Errors"]) return chaptersMap["Error Recognition & Spotting the Errors"];
  }

  if (lowQ.includes("substitute the underlined") || lowQ.includes("sentence improvement") || lowQ.includes("no substitution")) {
    if (chaptersMap["Sentence Improvement & Correction"]) return chaptersMap["Sentence Improvement & Correction"];
  }

  if (lowQ.includes("jumbled") || lowQ.includes("para jumble") || lowQ.includes("rearrange the following") || lowQ.includes("sentences of a paragraph")) {
    if (chaptersMap["Para Jumbles & Sentence Shuffling"]) return chaptersMap["Para Jumbles & Sentence Shuffling"];
  }

  if (lowQ.includes("blank no.") || exportChapter === "Cloze Test" || lowPass.includes("deleted") || lowPass.includes("blanks")) {
    if (chaptersMap["Cloze Test & Contextual English"]) return chaptersMap["Cloze Test & Contextual English"];
  }

  if (lowPass.length > 100 || lowQ.includes("passage") || lowQ.includes("author") || exportChapter === "Verbal Ability") {
    if (chaptersMap["Reading Comprehension Passages"]) return chaptersMap["Reading Comprehension Passages"];
  }

  if (lowQ.includes("fill in the blank") || lowQ.includes("most appropriate option to fill")) {
    if (chaptersMap["Fill in the Blanks & Sentence Completion"]) return chaptersMap["Fill in the Blanks & Sentence Completion"];
  }

  if (exportChapter === "Vocabulary") {
    if (chaptersMap["Vocabulary & Contextual Word Usage"]) return chaptersMap["Vocabulary & Contextual Word Usage"];
  }

  // Fallback
  return chaptersMap["Fundamental & Applied Grammar"] || Object.values(chaptersMap)[0];
}

async function main() {
  console.log("=======================================================================");
  console.log("🚀 INGESTING SSC CPO PAPER 2 (TIER-II) OFFICIAL CBT PAPERS");
  console.log("=======================================================================\n");

  const phase = await prisma.examPhase.findUnique({
    where: { name: "SSC CPO (Paper 2)" },
    include: {
      subjects: {
        include: {
          chapters: true
        }
      }
    }
  });

  if (!phase) {
    throw new Error("ExamPhase 'SSC CPO (Paper 2)' not found in database!");
  }

  const subject = phase.subjects[0];
  if (!subject) {
    throw new Error("Subject for SSC CPO (Paper 2) not found!");
  }

  console.log(`📌 Target Phase:   ${phase.name} (${phase.id})`);
  console.log(`📚 Target Subject: ${subject.name} (${subject.id})`);

  const chaptersMap: Record<string, string> = {};
  for (const ch of subject.chapters) {
    chaptersMap[ch.name] = ch.id;
  }
  console.log(`📖 Indexed ${Object.keys(chaptersMap).length} chapters for taxonomy.`);

  // Clean out the 6 seed questions
  const deletedSeeds = await prisma.question.deleteMany({
    where: {
      examPhaseId: phase.id,
      shift: "CPO SI Paper 2"
    }
  });
  if (deletedSeeds.count > 0) {
    console.log(`🧹 Cleaned out ${deletedSeeds.count} placeholder seed questions.`);
  }

  // Find all JSON files in the organized directory
  const files: string[] = [];
  const walkSync = (dir: string) => {
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      if (fs.statSync(full).isDirectory()) {
        walkSync(full);
      } else if (item.endsWith(".json")) {
        files.push(full);
      }
    }
  };
  walkSync(PAPERS_DIR);

  console.log(`\n📁 Found ${files.length} official CBT test papers to ingest.\n`);

  let grandTotalIngested = 0;

  for (const file of files.sort()) {
    const rawData = fs.readFileSync(file, "utf-8");
    const questions: any[] = JSON.parse(rawData);

    if (!questions || questions.length === 0) continue;

    const sampleQ = questions[0];
    const testTitle = sampleQ.test_title || path.basename(file);
    const yearVal = parseInt(sampleQ.year, 10) || 2024;

    // Build authentic shift string
    let shiftName = testTitle;
    const dateMatch = testTitle.match(/Held On:?\s*([0-9]{1,2}[a-z]*\s+[A-Za-z]+,?\s*[0-9]{4})/i);
    const shiftMatch = testTitle.match(/Shift\s*([0-9])/i);

    if (dateMatch) {
      const cleanDate = dateMatch[1].replace(/,/g, "").trim();
      const sNum = shiftMatch ? `Shift ${shiftMatch[1]}` : "Single Shift";
      shiftName = `${sNum} • ${cleanDate} • Paper 2`;
    } else {
      shiftName = `${testTitle} • Paper 2`;
    }

    console.log(`📄 Ingesting: "${testTitle}"`);
    console.log(`   Year: ${yearVal} | Shift: ${shiftName} | Questions: ${questions.length}`);

    // Check if shift already ingested
    const existingCount = await prisma.question.count({
      where: {
        examPhaseId: phase.id,
        year: yearVal,
        shift: shiftName
      }
    });

    if (existingCount >= questions.length) {
      console.log(`   ⏭️  Already ingested (${existingCount} Qs). Skipping.\n`);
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

      const chapterId = classifyEnglishChapter(q.question, q.passage, q.chapter, chaptersMap);

      recordsToCreate.push({
        type: QuestionType.MCQ,
        passage: cleanPassage,
        text: cleanText,
        imageUrls: [],
        optA,
        optB,
        optC,
        optD,
        correctAnswer: corr,
        idealTime: 45,
        difficulty: Difficulty.MEDIUM,
        examPhaseId: phase.id,
        subjectId: subject.id,
        chapterId: chapterId,
        year: yearVal,
        shift: shiftName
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
    console.log(`   ✅ Successfully inserted ${recordsToCreate.length} questions.\n`);
  }

  console.log("=======================================================================");
  console.log(`🎉 INGESTION COMPLETE!`);
  console.log(`   Total Questions in SSC CPO (Paper 2): ${grandTotalIngested}`);
  console.log("=======================================================================");
}

main().catch(console.error).finally(() => prisma.$disconnect());
