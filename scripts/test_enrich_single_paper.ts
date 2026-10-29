import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const TEST_FILE = "/Users/deepanshugupta/Downloads/pyqs /ssc chsl tier 1 /2025 paper /testbook_SSC CHSL 2025 Tier-1 _Held On_ 12 Nov_ 2_20261019_135454.json";

function cleanMathText(text: string): string {
  if (!text) return "";
  return text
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
}

async function solveBatch(questions: any[], subject: string) {
  const prompt = `You are the master solver and official key verifier for the Staff Selection Commission (SSC CHSL Tier 1).
For each question below in ${subject}, provide:
1. correctAnswer: "A", "B", "C", or "D"
2. chapter: the exact syllabus chapter name (e.g. for Quant: Percentage, Time and Work, Profit and Loss, Algebra, Trigonometry, Geometry, etc. For English: Spotting Errors, Fill in the Blanks, Synonyms and Antonyms, Idioms and Phrases, etc. For Reasoning: Coding-Decoding, Number Series, Analogy, Blood Relation, etc. For GA: History, Geography, Indian Polity, Current Affairs, etc.)
3. explanation:
   - concept: 1 sentence theoretical core
   - formula: relevant formula or governing rule
   - stepByStep: concise step-by-step resolution
   - examTrick: 15-second shortcut / elimination trick

Return ONLY a valid JSON array of objects with schema:
[
  {
    "q_number": number,
    "correctAnswer": "A" | "B" | "C" | "D",
    "chapter": string,
    "explanation": {
      "concept": string,
      "formula": string,
      "stepByStep": string,
      "examTrick": string
    }
  }
]

Questions:
${JSON.stringify(questions.map(q => ({
  q_number: q.q_number,
  question: cleanMathText(q.question),
  optA: cleanMathText(q.option_a || q.all_options?.A),
  optB: cleanMathText(q.option_b || q.all_options?.B),
  optC: cleanMathText(q.option_c || q.all_options?.C),
  optD: cleanMathText(q.option_d || q.all_options?.D)
})), null, 2)}`;

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json"
    }
  });

  return JSON.parse(response.text || "[]");
}

async function testSinglePaper() {
  console.log("=======================================================================");
  console.log("🧪 PILOT ENRICHMENT: TESTING 10 SAMPLE QUESTIONS WITH GEMINI 3.8 FLASH");
  console.log("=======================================================================\n");

  const rawData = JSON.parse(fs.readFileSync(TEST_FILE, "utf-8"));
  console.log(`Loaded test paper: ${rawData[0]?.test_title} (${rawData.length} questions)`);

  // Take 3 from English, 3 from Reasoning, 2 from Quant, 2 from GA
  const sampleSet = [
    rawData[0],  // English Q1
    rawData[1],  // English Q2
    rawData[2],  // English Q3
    rawData[25], // Reasoning Q26
    rawData[26], // Reasoning Q27
    rawData[50], // Quant Q51 (Algebra)
    rawData[51], // Quant Q52 (Partnership)
    rawData[75], // GA Q76 (Bhavani Devi)
    rawData[76], // GA Q77 (Bar Council)
    rawData[77]  // GA Q78 (EmpowHER Biz)
  ];

  console.log("Sending batch of 10 diverse questions to Gemini 3.8 Flash...");
  const t0 = Date.now();
  const results = await solveBatch(sampleSet, "Mixed SSC CHSL Sections");
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);

  console.log(`⚡ Received ${results.length} solved questions in ${elapsed}s!\n`);

  results.forEach((res: any, idx: number) => {
    const orig = sampleSet.find(s => s.q_number === res.q_number);
    console.log(`-----------------------------------------------------------------------`);
    console.log(`[Q${res.q_number}] Section: ${orig?.subject} | Chapter: ${res.chapter}`);
    console.log(`Question: ${cleanMathText(orig?.question)}`);
    console.log(`Options : A: ${cleanMathText(orig?.option_a)} | B: ${cleanMathText(orig?.option_b)} | C: ${cleanMathText(orig?.option_c)} | D: ${cleanMathText(orig?.option_d)}`);
    console.log(`👉 Verified Answer: [${res.correctAnswer}]`);
    console.log(`💡 Concept: ${res.explanation?.concept}`);
    console.log(`📐 Formula: ${res.explanation?.formula}`);
    console.log(`📝 Step-by-Step: ${res.explanation?.stepByStep}`);
    console.log(`⚡ Exam Trick: ${res.explanation?.examTrick}`);
  });
}

testSinglePaper()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
