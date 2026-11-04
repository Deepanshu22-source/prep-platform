// ============================================================================
// SCRIPT: scripts/sanitize_platform_questions.ts
// PURPOSE: Comprehensive platform-wide database sanitizer for CBSE questions:
//          1. Purges instruction header pseudo-questions & OCR fragments
//          2. Strips Krutidev unmapped ASCII font corruptions
//          3. Extracts embedded marking schemes out of question text into answer keys
//          4. Converts pseudo-MCQs without options to 1-mark Subjective questions
//          5. Cleans page numbers and OCR barcode debris from options
//          6. Reclassifies cross-contaminated questions to authoritative NCERT chapters
// ============================================================================

import { prisma } from "../src/lib/prisma";
import { QuestionType, Difficulty } from "@prisma/client";

// Authoritative CBSE Class 12 Biology Chapter IDs
const CHAPTER_ID_MAP: Record<string, string> = {
  "Sexual Reproduction in Flowering Plants": "402afc59-f470-4cd3-9bad-eb3188cc850d",
  "Human Reproduction": "a8f8ad24-105f-4150-9739-768721f37c95",
  "Reproductive Health": "3e6e2346-f6ac-40a4-a21b-74b1ac724a55",
  "Principles of Inheritance and Variation": "2c6b4ba7-1634-4fe2-8baf-731fd7897817",
  "Molecular Basis of Inheritance": "f1d77b4d-7bef-4ead-aed3-19eecb2e3e5e",
  "Evolution": "711c445b-81ae-4fc5-bff3-59cf5adcd1df",
  "Human Health and Disease": "4ff47b86-f087-4b1a-991f-a7372af10b92",
  "Microbes in Human Welfare": "136a2cb5-3796-4ef4-8837-47c49faecc1b",
  "Biotechnology: Principles and Processes": "57de0cc1-555f-4b59-8e47-1dc90dd2b698",
  "Biotechnology and its Applications": "59a779ae-4672-48fe-8ab1-fbf4390b3841",
  "Organisms and Populations": "af1057a2-50c6-4eb5-a202-473b932bbefa",
  "Ecosystem": "77d67235-0379-4a02-94c9-b9e6a01d119f",
  "Biodiversity and Conservation": "449baefd-799b-4639-b060-6c40b9b9a924",
  "General Biology": "53b5162b-7cf3-4d53-ac67-d5b26b87390c",
};

// Reclassification Rules
const RECLASSIFY_RULES: { chapterName: string; keywords: RegExp }[] = [
  {
    chapterName: "Biotechnology and its Applications",
    keywords: /\b(bt cotton|bt toxin|bacillus thuringiensis|cry gene|cry protein|rna interference|rnai|ada deficiency|adenosine deaminase|humulin|pro-insulin|c-peptide|biopiracy|pest-resistant)\b/i
  },
  {
    chapterName: "Biotechnology: Principles and Processes",
    keywords: /\b(restriction enzyme|restriction endonuclease|dna ligase|pbr322|gel electrophoresis|ethidium bromide|taq polymerase|palindromic sequence|bioreactor|downstream processing)\b/i
  },
  {
    chapterName: "Microbes in Human Welfare",
    keywords: /\b(fermentation|penicillin|penicillium|sewage treatment|activated sludge|bod|biochemical oxygen demand|biogas|methanogen|methanobacterium|mycorrhiza|biofertilizer|biocontrol|baculovirus|trichoderma|lactobacillus|curd|swiss cheese|streptokinase|cyclosporin a|statin)\b/i
  },
  {
    chapterName: "Human Health and Disease",
    keywords: /\b(pathogen|aids|hiv|carcinogen|cancer|oncogene|malaria|plasmodium|typhoid|salmonella|pneumonia|streptococcus|amoebiasis|entamoeba|innate immunity|acquired immunity|allergy|interferon|lymphoid|b-lymphocyte|t-lymphocyte|cannabinoid|opioid|morphine|cocaine|hallucinogen)\b/i
  },
  {
    chapterName: "Evolution",
    keywords: /\b(origin of life|darwin|darwinian|natural selection|hardy-weinberg|homologous organs|analogous organs|adaptive radiation|fossil|australopithecus|homo habilis|homo erectus|homo sapiens|big bang|oparin|haldane|miller|urey|speciation|genetic drift|founder effect|industrial melanism)\b/i
  },
  {
    chapterName: "Molecular Basis of Inheritance",
    keywords: /\b(replication fork|transcription|translation|lac operon|human genome project|hgp|dna fingerprinting|okazaki|trna|mrna|rrna|genetic code|codon|anticodon|rna polymerase|reverse transcription|chargaff|meselson|semiconservative|histone|nucleosome)\b/i
  },
  {
    chapterName: "Principles of Inheritance and Variation",
    keywords: /\b(mendel|mendelian|monohybrid|dihybrid|linkage|recombination|haemophilia|colour-blindness|color-blindness|thalassemia|sickle cell|klinefelter|turner's syndrome|turner syndrome|down's syndrome|down syndrome|punnett|pedigree|multiple alleles|codominance|law of segregation|independent assortment|pleiotropy|polygenic)\b/i
  },
  {
    chapterName: "Reproductive Health",
    keywords: /\b(contraceptive|contraception|amniocentesis|IVF|ZIFT|GIFT|ICSI|MTP|Copper-T|vasectomy|tubectomy|sterilisation|lactational amenorrhea|condom|saheli|rch|infertility)\b/i
  },
  {
    chapterName: "Human Reproduction",
    keywords: /\b(spermatogenesis|oogenesis|spermatozoa|sperm|semen|testes|testis|ovary|ovaries|menstrual cycle|blastocyst|parturition|lactation|fallopian|corpus luteum|graafian follicle|leydig|sertoli|vas deferens|rete testis|vasa efferentia|oxytocin|relaxin|myometrium|endometrium|acrosome)\b/i
  },
  {
    chapterName: "Sexual Reproduction in Flowering Plants",
    keywords: /\b(angiosperm|flower|flowers|pollen|pollengrain|pollination|microspore|microsporogenesis|megaspore|megasporogenesis|anther|stamen|pistil|ovule|embryo sac|endosperm|apomixis|perisperm|cleistogamous|chasmogamous|tapetum|filiform apparatus|synergid|sporopollenin)\b/i
  },
  {
    chapterName: "Ecosystem",
    keywords: /\b(gross primary productivity|gpp|net primary productivity|npp|trophic level|ecological pyramid|pyramid of biomass|pyramid of energy|pyramid of numbers|detritus|decomposition|stratification|food web|standing crop)\b/i
  },
  {
    chapterName: "Biodiversity and Conservation",
    keywords: /\b(biodiversity hotspot|iucn|red list|in-situ conservation|ex-situ conservation|national park|sanctuary|biosphere reserve|sacred grove|sacred groves|rivet popper|alexander von humboldt|species-area relationship|endemic species|alien species invasion)\b/i
  },
  {
    chapterName: "Organisms and Populations",
    keywords: /\b(conformer|regulator|diapause|hibernation|aestivation|population density|natality|mortality|carrying capacity|logistic growth|exponential growth|mutualism|commensalism|parasitism|predation|amensalism|allen's rule)\b/i
  }
];

function cleanKrutidevDebris(text: string): string {
  if (!text) return "";
  const lines = text.split("\n");
  const krutiMarkers = /[IÊS>~{}\|`©®§±µ¶¼½¾]+|[A-Za-z0-9]*\$[A-Za-z0-9]*|AWdm|gm_mÝ|{ZX}e|{b{IE|~VmBE|CËnmX|à{Vajm|AmZwd§|namJH$U/;

  const filtered = lines.filter(line => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (/^\d+\.?$/.test(trimmed)) return false; // orphan numbering like "1." or "2."
    if (krutiMarkers.test(trimmed)) {
      const engWords = (trimmed.match(/[a-zA-Z]{3,}/g) || []).filter(w => !["Ans", "OR", "Page", "Marks", "DPSVK"].includes(w));
      return engWords.length >= 4;
    }
    return true;
  }).map(line => {
    return line.replace(/^[IÊS>~{}\|`©®§±µ¶¼½¾\$\s]+/, "").trim();
  });

  return filtered.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function separateMarkingScheme(text: string): { cleanText: string; answerKey?: string } {
  const ansRegex = /\n\s*(?:Out-B-\d+|DPSVK\/\d+|Ans[\s.:\(\[]|Answer[\s.:\(\[]|= ½|= 1\/2|\[\d+\s*Marks\])/i;
  const match = text.match(ansRegex);

  if (!match || match.index === undefined) {
    return { cleanText: text };
  }

  // Handle **OR** questions
  if (text.includes("**OR**") || text.includes("\nOR\n")) {
    const parts = text.split(/\n+\s*(?:\*\*OR\*\*|OR)\s*\n+/);
    if (parts.length === 2) {
      const part1Clean = separateMarkingScheme(parts[0]);
      const part2Clean = separateMarkingScheme(parts[1]);

      const combinedText = `${part1Clean.cleanText.trim()}\n\n**OR**\n\n${part2Clean.cleanText.trim()}`;
      const combinedAns = `[Part 1 Answer]\n${part1Clean.answerKey || ""}\n\n[Part 2 Answer]\n${part2Clean.answerKey || ""}`.trim();

      return {
        cleanText: combinedText,
        answerKey: combinedAns
      };
    }
  }

  const cleanText = text.substring(0, match.index).trim();
  const answerKey = text.substring(match.index).trim();
  return { cleanText, answerKey };
}

function cleanOptionStr(opt: string | null | undefined): string | null {
  if (!opt || typeof opt !== "string") return null;
  let s = opt.trim();
  if (!s || s === "null") return null;

  // Remove barcode OCR garbage e.g. "011111111111111111111111111111112"
  s = s.replace(/\s*[01]{10,}\d*/g, "");
  // Remove page footer debris e.g. "JJJJ Page 5"
  s = s.replace(/\s*(?:JJJJ\s*)?Page\s*\d+.*$/i, "");
  // Remove leading (A), (B), (C), (D) or A., B., C., D.
  s = s.replace(/^\([A-Da-d]\)\s*/, "");
  s = s.replace(/^[A-Da-d]\.\s*/, "");
  s = s.trim();

  return s.length > 0 ? s : null;
}

async function runSanitization() {
  console.log("=================================================================");
  console.log("🧹 EXECUTING COMPREHENSIVE CBSE QUESTIONS SANITIZATION");
  console.log("=================================================================");

  // STEP 1: Purge instruction header pseudo-questions & unanswerable fragments
  console.log("\n--- STEP 1: Purging Instruction Headers & Corrupt Fragments ---");
  const purgeResult = await prisma.question.deleteMany({
    where: {
      OR: [
        { text: { startsWith: "mark each." } },
        { text: { contains: "carrying 2 marks each." } },
        { text: { contains: "carrying 3 marks each." } },
        { text: { contains: "There is no overall choice in the question paper." } },
        { text: { contains: "General Instructions: (i) There are a total of 26 questions" } },
        { text: { startsWith: ">na Adí` {bIo§" } },
        { text: { startsWith: "gm_mÝ` {ZX}e:" } },
        { text: { startsWith: "(a) / Intra Cytoplasmic" } },
        { text: { startsWith: "{dH$ma go J«ñV Wm & (a)" } }
      ]
    }
  });
  console.log(`✅ Purged ${purgeResult.count} pseudo-question / fragment records.`);

  // STEP 2: Fetch all CBSE Biology questions to sanitize
  console.log("\n--- STEP 2: Fetching CBSE Biology Questions for Deep Sanitization ---");
  const questions = await prisma.question.findMany({
    where: {
      id: { startsWith: "cbse_bio_" }
    },
    select: {
      id: true,
      text: true,
      type: true,
      optA: true,
      optB: true,
      optC: true,
      optD: true,
      correctAnswer: true,
      chapterId: true,
      aiExplanation: true
    }
  });
  console.log(`Auditing ${questions.length} CBSE Biology questions...`);

  let textCleanedCount = 0;
  let markingSchemeExtractedCount = 0;
  let pseudoMcqFixedCount = 0;
  let optionsCleanedCount = 0;
  let reclassifiedCount = 0;

  for (const q of questions) {
    let newText = q.text;
    let newOptA = cleanOptionStr(q.optA);
    let newOptB = cleanOptionStr(q.optB);
    let newOptC = cleanOptionStr(q.optC);
    let newOptD = cleanOptionStr(q.optD);
    let newType = q.type;
    let newCorrectAnswer = q.correctAnswer;
    let newChapterId = q.chapterId;
    let updatedExplanation = typeof q.aiExplanation === "object" && q.aiExplanation ? { ...q.aiExplanation } : {};

    // 1. Clean Krutidev Font Debris
    if (/[IÊS>~{}\|`©®§±µ¶¼½¾\$\\]|gm_mÝ|{ZX}e|AWdm/.test(newText)) {
      const deKrutied = cleanKrutidevDebris(newText);
      if (deKrutied && deKrutied !== newText) {
        newText = deKrutied;
        textCleanedCount++;
      }
    }

    // 2. Separate Marking Scheme from Question Text
    if (/(?:Out-B-\d+|DPSVK\/\d+|Ans[\s.:\(\[]|Answer[\s.:\(\[]|= ½|= 1\/2|\[\d+\s*Marks\])/i.test(newText)) {
      const split = separateMarkingScheme(newText);
      if (split.cleanText && split.cleanText !== newText) {
        newText = split.cleanText;
        if (split.answerKey) {
          (updatedExplanation as any).officialMarkingScheme = split.answerKey;
          if (newType === QuestionType.SUBJECTIVE) {
            newCorrectAnswer = JSON.stringify({
              topperModelAnswer: split.answerKey,
              valuePoints: [{ pointNumber: 1, description: split.answerKey.substring(0, 300), marksAllocated: 3 }]
            });
          }
        }
        markingSchemeExtractedCount++;
      }
    }

    // 3. Fix Pseudo-MCQs (MCQs with 0 or 1 option) -> Convert to SUBJECTIVE
    const validOptCount = [newOptA, newOptB, newOptC, newOptD].filter(Boolean).length;
    if (newType === QuestionType.MCQ && validOptCount <= 1) {
      newType = QuestionType.SUBJECTIVE;
      newOptA = null;
      newOptB = null;
      newOptC = null;
      newOptD = null;
      if (newCorrectAnswer === "A" || newCorrectAnswer === "B" || newCorrectAnswer === "C" || newCorrectAnswer === "D") {
        newCorrectAnswer = JSON.stringify({
          topperModelAnswer: (updatedExplanation as any)?.solutionText || "Official CBSE 1-mark answer on file.",
          valuePoints: [{ pointNumber: 1, description: "Accurate scientific term or definition.", marksAllocated: 1.0 }]
        });
      }
      pseudoMcqFixedCount++;
    } else if (
      newOptA !== q.optA ||
      newOptB !== q.optB ||
      newOptC !== q.optC ||
      newOptD !== q.optD
    ) {
      optionsCleanedCount++;
    }

    // 4. Reclassify question to correct chapter if clearly matching another chapter
    for (const rule of RECLASSIFY_RULES) {
      if (rule.keywords.test(newText)) {
        const targetId = CHAPTER_ID_MAP[rule.chapterName];
        if (targetId && targetId !== newChapterId) {
          newChapterId = targetId;
          reclassifiedCount++;
        }
        break;
      }
    }

    // Apply DB update if changed
    const hasChanged =
      newText !== q.text ||
      newType !== q.type ||
      newOptA !== q.optA ||
      newOptB !== q.optB ||
      newOptC !== q.optC ||
      newOptD !== q.optD ||
      newCorrectAnswer !== q.correctAnswer ||
      newChapterId !== q.chapterId;

    if (hasChanged) {
      await prisma.question.update({
        where: { id: q.id },
        data: {
          text: newText,
          type: newType,
          optA: newOptA,
          optB: newOptB,
          optC: newOptC,
          optD: newOptD,
          correctAnswer: newCorrectAnswer,
          chapterId: newChapterId,
          aiExplanation: updatedExplanation
        }
      });
    }
  }

  console.log("\n=================================================================");
  console.log("🎉 SANITIZATION COMPLETE SUMMARY:");
  console.log(`  - Pseudo-Questions Purged: ${purgeResult.count}`);
  console.log(`  - Krutidev Corruptions Cleaned: ${textCleanedCount}`);
  console.log(`  - Embedded Marking Schemes Extracted: ${markingSchemeExtractedCount}`);
  console.log(`  - Pseudo-MCQs Converted to Subjective: ${pseudoMcqFixedCount}`);
  console.log(`  - MCQ Option Footers/Barcodes Cleaned: ${optionsCleanedCount}`);
  console.log(`  - Cross-Chapter Questions Reclassified: ${reclassifiedCount}`);
  console.log("=================================================================");
}

runSanitization().catch(console.error).finally(() => process.exit(0));
