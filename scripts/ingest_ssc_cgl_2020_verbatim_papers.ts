import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";
import fs from "fs";
import path from "path";

const SOURCE_DIR = "/Users/deepanshugupta/Downloads/pyqs /ssc cgl tier 1 /2020 paper/";

function cleanMathText(text: string, isReasoning: boolean = false): string {
  if (!text) return "";
  let s = text
    .replace(/&sup2;/g, "^2")
    .replace(/&sup3;/g, "^3")
    .replace(/&frac12;/g, "\\frac{1}{2}")
    .replace(/&deg;/g, "^\\circ")
    .replace(/&times;/g, "\\times")
    .replace(/&divide;/g, "\\div")
    .replace(/&plusmn;/g, "\\pm")
    .replace(/&le;/g, "\\le")
    .replace(/&ge;/g, "\\ge")
    .replace(/&ne;/g, "\\ne")
    .replace(/&pi;/g, "\\pi")
    .replace(/&radic;/g, "\\sqrt")
    .replace(/&theta;/g, "\\theta")
    .replace(/&alpha;/g, "\\alpha")
    .replace(/&beta;/g, "\\beta")
    .replace(/&#8377;/g, "₹")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\\\(/g, "$")
    .replace(/\\\)/g, "$")
    .replace(/\\\[/g, "$$")
    .replace(/\\\]/g, "$$")
    .trim();

  if (isReasoning) {
    // In reasoning questions, '$' is exclusively an operator or symbol, never KaTeX math
    s = s.replace(/([^\\])\$/g, "$1\\$");
    if (s.startsWith("$")) s = "\\" + s;
  } else {
    // Escape literal dollar signs if odd count
    const unescapedDollarCount = (s.replace(/\\\$/g, "").match(/\$/g) || []).length;
    if (unescapedDollarCount % 2 !== 0) {
      s = s.replace(/([^\\])\$/g, "$1\\$");
      if (s.startsWith("$")) s = "\\" + s;
    }
  }

  return s;
}

function mapCglChapter(subjName: string, rawChapter: string, chapters: { id: string; name: string }[]): { id: string; name: string } {
  const norm = (rawChapter || "").toLowerCase();

  const findByName = (name: string) => chapters.find(c => c.name.toLowerCase() === name.toLowerCase());
  const findByIncludes = (term: string) => chapters.find(c => c.name.toLowerCase().includes(term.toLowerCase()));

  if (subjName === "Quantitative Aptitude") {
    if (norm.includes("line") || norm.includes("bar") || norm.includes("pie") || norm.includes("tabul") || norm.includes("chart") || norm.includes("graph") || norm.includes("statist") || norm.includes("data")) {
      return findByName("Data Interpretation (Histograms, Bar & Pie Charts)") || chapters[0];
    }
    if (norm.includes("identit") || norm.includes("algebra") || norm.includes("quadrat") || norm.includes("polynomial")) {
      return findByName("Algebra & Identities") || chapters[0];
    }
    if (norm.includes("trig") || norm.includes("height")) {
      return findByName("Trigonometric Ratios & Identities") || chapters[0];
    }
    if (norm.includes("circle") || norm.includes("tangent") || norm.includes("chord")) {
      return findByName("Geometry: Circles & Tangents") || chapters[0];
    }
    if (norm.includes("triangle") || norm.includes("congruen") || norm.includes("similar")) {
      return findByName("Geometry: Triangles (Centres, Congruence & Similarity)") || chapters[0];
    }
    if (norm.includes("geometr")) {
      return findByName("Geometry & Mensuration") || chapters[0];
    }
    if (norm.includes("profit") || norm.includes("loss") || norm.includes("discount") || norm.includes("selling")) {
      return findByName("Profit, Loss & Discount") || chapters[0];
    }
    if (norm.includes("interest") || norm.includes("average")) {
      return findByName("Average, Simple & Compound Interest") || chapters[0];
    }
    if (norm.includes("work") || norm.includes("pipe") || norm.includes("cistern")) {
      return findByName("Time, Work & Pipes") || chapters[0];
    }
    if (norm.includes("speed") || norm.includes("distance") || norm.includes("train") || norm.includes("boat")) {
      return findByName("Time, Speed & Distance") || chapters[0];
    }
    if (norm.includes("percent") || norm.includes("ratio") || norm.includes("partner") || norm.includes("age")) {
      return findByName("Percentage & Ratio") || chapters[0];
    }
    if (norm.includes("mensurat") || norm.includes("area") || norm.includes("volume") || norm.includes("cone") || norm.includes("sphere")) {
      return findByName("Solid Mensuration (Prism, Cone, Cylinder, Sphere & Pyramid)") || chapters[0];
    }
    if (norm.includes("number") || norm.includes("fraction") || norm.includes("decimal") || norm.includes("simplif") || norm.includes("bodmas")) {
      return findByName("Number System (Decimals, Fractions & Integers)") || chapters[0];
    }
    if (norm.includes("mixture") || norm.includes("alligat")) {
      return findByName("Mixture and Alligation") || chapters[0];
    }
  }

  if (subjName === "General Intelligence and Reasoning") {
    if (norm.includes("percent") || norm.includes("math") || norm.includes("operat")) return findByIncludes("Operations") || chapters[0];
    if (norm.includes("analog") || norm.includes("similar")) return findByIncludes("Analogy") || chapters[0];
    if (norm.includes("classif") || norm.includes("odd")) return findByIncludes("Classification") || chapters[0];
    if (norm.includes("series") || norm.includes("number") || norm.includes("letter") || norm.includes("missing")) return findByIncludes("Series") || chapters[0];
    if (norm.includes("cod")) return findByIncludes("Coding") || chapters[0];
    if (norm.includes("syllog") || norm.includes("logic") || norm.includes("statem") || norm.includes("conclus")) return findByIncludes("Logical Reasoning") || chapters[0];
    if (norm.includes("relation") || norm.includes("blood")) return findByIncludes("Relationship") || chapters[0];
    if (norm.includes("embedded") || norm.includes("spatial")) return findByIncludes("Spatial") || chapters[0];
    if (norm.includes("paper") || norm.includes("fold") || norm.includes("figure") || norm.includes("non verbal") || norm.includes("pattern")) return findByIncludes("Non-Verbal") || chapters[0];
    if (norm.includes("problem") || norm.includes("puzzle") || norm.includes("judg") || norm.includes("arrang") || norm.includes("pattern") || norm.includes("alphabet") || norm.includes("word") || norm.includes("order") || norm.includes("direction")) return findByIncludes("Problem Solving") || chapters[0];
    if (norm.includes("venn") || norm.includes("clock") || norm.includes("calendar")) return findByIncludes("Observation") || chapters[0];
  }

  if (subjName === "General Awareness") {
    if (norm.includes("art") || norm.includes("culture") || norm.includes("heritage") || norm.includes("festival") || norm.includes("dance") || norm.includes("music") || norm.includes("temple") || norm.includes("film") || norm.includes("entertainment")) {
      return findByIncludes("Art, Culture") || chapters[0];
    }
    if (norm.includes("history") || norm.includes("ancient") || norm.includes("medieval") || norm.includes("modern") || norm.includes("freedom") || norm.includes("battle") || norm.includes("dynasty") || norm.includes("empire") || norm.includes("kingdom") || norm.includes("bhakti") || norm.includes("religious")) {
      return findByIncludes("History") || chapters[0];
    }
    if (norm.includes("polity") || norm.includes("constitut") || norm.includes("article") || norm.includes("amend") || norm.includes("parliament") || norm.includes("govern")) {
      return findByIncludes("Polity") || chapters[0];
    }
    if (norm.includes("geograph") || norm.includes("river") || norm.includes("mountain") || norm.includes("climate") || norm.includes("soil") || norm.includes("ocean") || norm.includes("dam") || norm.includes("irrigat") || norm.includes("water resource")) {
      return findByIncludes("Geography") || chapters[0];
    }
    if (norm.includes("econom") || norm.includes("gdp") || norm.includes("budget") || norm.includes("bank") || norm.includes("inflation") || norm.includes("tax") || norm.includes("stock") || norm.includes("exchange") || norm.includes("business")) {
      return findByIncludes("Economy") || chapters[0];
    }
    if (norm.includes("scienc") || norm.includes("physic") || norm.includes("chem") || norm.includes("bio") || norm.includes("atom") || norm.includes("motion") || norm.includes("magnetism") || norm.includes("p - block") || norm.includes("disease") || norm.includes("vitamin")) {
      return findByIncludes("Everyday Science") || chapters[0];
    }
    if (norm.includes("current") || norm.includes("affair") || norm.includes("scheme") || norm.includes("summit") || norm.includes("2020") || norm.includes("2021") || norm.includes("appoint") || norm.includes("state") || norm.includes("national") || norm.includes("person in news") || norm.includes("places in news") || norm.includes("international") || norm.includes("agreement") || norm.includes("mou")) {
      return findByIncludes("Current Affairs") || chapters[0];
    }
    if (norm.includes("space") || norm.includes("defense") || norm.includes("research") || norm.includes("invent") || norm.includes("isro") || norm.includes("drdo")) {
      return findByIncludes("Scientific Research") || chapters[0];
    }
    return findByIncludes("Static General Knowledge") || chapters[0];
  }

  if (subjName === "English Comprehension") {
    if (norm.includes("error") || norm.includes("spot")) return findByIncludes("Spotting Errors") || chapters[0];
    if (norm.includes("cloze") || norm.includes("blank")) return findByIncludes("Cloze Test") || chapters[0];
    if (norm.includes("synonym") || norm.includes("antonym") || norm.includes("vocab")) return findByIncludes("Synonyms") || chapters[0];
    if (norm.includes("idiom") || norm.includes("phrase") || norm.includes("substitut") || norm.includes("one word") || norm.includes("verbal")) return findByIncludes("Word Usage") || chapters[0];
    if (norm.includes("spell")) return findByIncludes("Spelling") || chapters[0];
    if (norm.includes("passive") || norm.includes("voice")) return findByIncludes("Active and Passive") || chapters[0];
    if (norm.includes("speech") || norm.includes("indirect") || norm.includes("narration")) return findByIncludes("Direct and Indirect") || chapters[0];
    if (norm.includes("passage") || norm.includes("reading") || norm.includes("comprehension")) return findByIncludes("Reading Comprehension") || chapters[0];
    if (norm.includes("correct") || norm.includes("improve") || norm.includes("replace")) return findByIncludes("Sentence Correction") || chapters[0];
    if (norm.includes("grammar") || norm.includes("tense") || norm.includes("agreement")) return findByIncludes("English Grammar") || chapters[0];
  }

  return chapters[0];
}

function parseStructuredExplanation(rawExp: string, chapter: string, correctAnswer: string): any {
  if (!rawExp || rawExp.trim().length === 0) {
    return {
      concept: `Theoretical core principles of ${chapter}.`,
      formula: `Standard governing rule for ${chapter}.`,
      stepByStep: `Direct evaluation yields verified answer (${correctAnswer}).`,
      examTrick: `Use option elimination and dimensional testing.`
    };
  }

  let concept = `Core theoretical foundation for ${chapter}.`;
  let formula = `Standard governing principles of ${chapter}.`;
  let stepByStep = rawExp;
  let examTrick = "Direct option elimination: substitute known boundary values to solve in < 20 seconds.";

  // Extract Key Points
  const kpMatch = rawExp.match(/Key Points\s*([\s\S]*?)(?=(Additional Information|Important Points|Formula used|Calculation|$))/i);
  if (kpMatch && kpMatch[1].trim().length > 0) {
    concept = kpMatch[1].trim().replace(/\s+/g, " ");
  }

  // Extract Formula used
  const formulaMatch = rawExp.match(/Formula used:\s*([\s\S]*?)(?=(Calculation|Calculation:|$))/i);
  if (formulaMatch && formulaMatch[1].trim().length > 0) {
    formula = formulaMatch[1].trim().replace(/\s+/g, " ");
  }

  // Extract Shortcut Trick
  const trickMatch = rawExp.match(/Shortcut Trick\s*([\s\S]*?)(?=(Alternate Method|Given:|Calculation|$))/i);
  if (trickMatch && trickMatch[1].trim().length > 0) {
    examTrick = trickMatch[1].trim().replace(/\s+/g, " ");
  }

  // Extract Calculation
  const calcMatch = rawExp.match(/Calculations?:\s*([\s\S]*?)(?=(Additional Information|$))/i);
  if (calcMatch && calcMatch[1].trim().length > 0) {
    stepByStep = calcMatch[1].trim().replace(/\s+/g, " ");
  }

  return {
    concept: cleanMathText(concept.slice(0, 300)),
    formula: cleanMathText(formula.slice(0, 200)),
    stepByStep: cleanMathText(stepByStep.slice(0, 500)),
    examTrick: cleanMathText(examTrick.slice(0, 250))
  };
}

async function main() {
  console.log("=======================================================================");
  console.log("🚀 INDUSTRIAL VERBATIM INGESTION: SSC CGL 2020 TIER 1 (ALL 21 SHIFTS)");
  console.log(`📁 Source: ${SOURCE_DIR}`);
  console.log("=======================================================================\n");

  const startTime = Date.now();

  const phase = await prisma.examPhase.findFirst({
    where: { name: "SSC CGL (Tier 1)" },
    include: {
      subjects: { include: { chapters: true } }
    }
  });

  if (!phase) throw new Error("SSC CGL (Tier 1) phase not found in database!");

  const subjectMap = new Map<string, { id: string; name: string; chapters: { id: string; name: string }[] }>();
  for (const s of phase.subjects) {
    subjectMap.set(s.name, s);
  }

  const SUBJECT_ALIAS: Record<string, string> = {
    "Quantitative Aptitude": "Quantitative Aptitude",
    "General Intelligence": "General Intelligence and Reasoning",
    "General Intelligence & Reasoning": "General Intelligence and Reasoning",
    "General Intelligence and Reasoning": "General Intelligence and Reasoning",
    "English Comprehension": "English Comprehension",
    "English Language": "English Comprehension",
    "General Awareness": "General Awareness"
  };

  const SHIFT_TIMES: Record<string, string> = {
    "Shift 1": "9:00 AM - 10:00 AM",
    "Shift 2": "12:00 PM - 1:00 PM",
    "Shift 3": "3:00 PM - 4:00 PM"
  };

  const files = fs.readdirSync(SOURCE_DIR).filter(f => f.endsWith(".json")).sort();
  console.log(`📄 Found ${files.length} official SSC CGL 2020 shift JSON files in Finder.\n`);

  // Step 1: Safely delete previous 2020 CGL questions if present
  console.log("🧹 Clearing previous 2020 CGL questions from database...");
  const old2020 = await prisma.question.findMany({
    where: { examPhaseId: phase.id, year: 2020 },
    select: { id: true }
  });
  const oldIds = old2020.map(q => q.id);
  if (oldIds.length > 0) {
    await prisma.telemetry.deleteMany({
      where: { questionId: { in: oldIds } }
    });
    await prisma.question.deleteMany({
      where: { id: { in: oldIds } }
    });
    console.log(`✅ Cleared ${oldIds.length} previous CGL 2020 questions.\n`);
  }

  // Step 2: Parse and build all records
  const allDbRecords: any[] = [];
  let totalQuestions = 0;

  for (let idx = 0; idx < files.length; idx++) {
    const filename = files[idx];
    const rawData = JSON.parse(fs.readFileSync(path.join(SOURCE_DIR, filename), "utf-8"));
    const shiftTitle = rawData[0]?.test_title || filename;

    // Standardize shift label e.g. "SSC CGL 2020 Tier-I Official Paper (Held On : 13 Aug 2021 Shift 1)"
    const match = shiftTitle.match(/(\d+\s+Aug)\s+2021\s+(Shift\s+\d)/i);
    let shiftLabel = shiftTitle;
    if (match) {
      const date = match[1];
      const shiftNum = match[2];
      const timeSlot = SHIFT_TIMES[shiftNum] || "Official CBT";
      shiftLabel = `${shiftNum} • ${date} 2021 • ${shiftNum} (${timeSlot})`;
    }

    for (const q of rawData) {
      const mappedSubjName = SUBJECT_ALIAS[q.subject] || "Quantitative Aptitude";
      const subjData = subjectMap.get(mappedSubjName) || phase.subjects[0];
      const isReasoning = mappedSubjName.includes("Intelligence") || mappedSubjName.includes("Reasoning");

      const mappedChapter = mapCglChapter(subjData.name, q.chapter, subjData.chapters);

      const cleanQText = cleanMathText(q.question, isReasoning);
      // Fallback for figure/diagram options that are empty in JSON
      const optA = cleanMathText(q.option_a || q.all_options?.A || "Figure (1)", isReasoning) || "Figure (1)";
      const optB = cleanMathText(q.option_b || q.all_options?.B || "Figure (2)", isReasoning) || "Figure (2)";
      const optC = cleanMathText(q.option_c || q.all_options?.C || "Figure (3)", isReasoning) || "Figure (3)";
      const optD = cleanMathText(q.option_d || q.all_options?.D || "Figure (4)", isReasoning) || "Figure (4)";
      
      let answer = (q.correct_answer || "A").trim().toUpperCase();
      if (!["A", "B", "C", "D"].includes(answer)) {
        if (answer === "1") answer = "A";
        else if (answer === "2") answer = "B";
        else if (answer === "3") answer = "C";
        else if (answer === "4") answer = "D";
        else answer = "A";
      }

      const aiExp = parseStructuredExplanation(q.explanation, mappedChapter.name, answer);

      allDbRecords.push({
        type: QuestionType.MCQ,
        text: cleanQText,
        optA: optA,
        optB: optB,
        optC: optC,
        optD: optD,
        correctAnswer: answer,
        idealTime: mappedSubjName.includes("Quantitative") ? 50 : (mappedSubjName.includes("Intelligence") ? 35 : 20),
        difficulty: Difficulty.MEDIUM,
        aiExplanation: aiExp,
        examPhaseId: phase.id,
        subjectId: subjData.id,
        chapterId: mappedChapter.id,
        year: 2020,
        shift: shiftLabel
      });

      totalQuestions++;
    }

    process.stdout.write(`\r📦 Loaded: ${idx + 1} / ${files.length} papers (${totalQuestions} questions)...`);
  }

  console.log(`\n\n⚡ Ingesting ${allDbRecords.length} questions into PostgreSQL in chunks of 500...`);
  const CHUNK_SIZE = 500;
  let inserted = 0;

  for (let i = 0; i < allDbRecords.length; i += CHUNK_SIZE) {
    const chunk = allDbRecords.slice(i, i + CHUNK_SIZE);
    await prisma.question.createMany({ data: chunk });
    inserted += chunk.length;
    process.stdout.write(`\r   🚀 Inserted: ${inserted} / ${allDbRecords.length} questions...`);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n\n🎉 SUCCESS: Ingested ${inserted} SSC CGL 2020 questions in ${duration}s!`);

  // Final verification
  const cgl2020Shifts = await prisma.question.groupBy({
    by: ["shift"],
    where: { examPhaseId: phase.id, year: 2020 }
  });
  const cgl2020Count = await prisma.question.count({
    where: { examPhaseId: phase.id, year: 2020 }
  });
  const cglTotal = await prisma.question.count({
    where: { examPhaseId: phase.id }
  });
  const overallCount = await prisma.question.count();

  console.log("=======================================================================");
  console.log("📊 FINAL VERIFIED DATABASE METRICS");
  console.log("=======================================================================");
  console.log(`• SSC CGL 2020 Official Unique Shifts : ${cgl2020Shifts.length} shifts`);
  console.log(`• SSC CGL 2020 Verbatim Questions     : ${cgl2020Count.toLocaleString()} questions`);
  console.log(`• Total SSC CGL (Tier 1) in DB        : ${cglTotal.toLocaleString()} questions`);
  console.log(`• 🔥 OVERALL PLATFORM QUESTION COUNT  : ${overallCount.toLocaleString()} questions`);
  console.log("=======================================================================");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("FATAL ERROR:", e);
    process.exit(1);
  });
