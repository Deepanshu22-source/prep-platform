/**
 * Comprehensive Question & Option Sanitization Engine
 * 
 * Automatically cleans across the entire platform:
 * 1. Margin barcode / tracking numbers (e.g. 01111111111111111111111111112)
 * 2. Leaked marking schemes and examiner evaluation points (MS-19, = ½, [3 marks], etc.)
 * 3. Trapped multiple-choice options in question body -> extracted to optA..optD
 * 4. Broken match-the-following text layouts -> converted to clean Markdown tables
 * 5. Stray original question numbers (e.g. "6\n\nDraw...", "(a) (c) 5 (a) (a) How does...")
 * 6. Fragmented pseudo-questions that lack question prompts
 */

export const INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER = [
  { text: { contains: "carrying 2 marks each" } },
  { text: { contains: "carrying 3 marks each" } },
  { text: { contains: "carry 3 marks each" } },
  { text: { contains: "Answers should be brief and to the point" } },
  { text: { contains: "General Instructions" } },
  { text: { contains: "{ZX}e:" } },
  { text: { contains: "Use of calculators is not allowed" } },
  { text: { contains: "alternatives in such questions" } },
  { text: { startsWith: "mark each.\n" } },
  { text: { startsWith: "marks each.\n" } },
  { text: { equals: "mark each.\n(iii)" } },
  { text: { contains: "Questions number 6 to 10 are short answer questions" } },
  { text: { startsWith: "(a) / " } },
  { text: { startsWith: "(b) / " } },
  { text: { startsWith: "(c) / " } },
  { text: { startsWith: "(d) / " } },
  { text: { startsWith: "(i) / " } },
  { text: { contains: "\n//\n" } },
  { text: { startsWith: "//\n(d) / " } },
  { text: { contains: "//\n\n12 MS-19" } }
];

/**
 * Remove page-margin barcode noise (e.g. 01111111111111111111111111112)
 */
export function cleanBarcodeNoise(str: string | null | undefined): string {
  if (!str || typeof str !== "string") return "";
  return str
    .replace(/\s*0?1{8,}\d*\s*$/g, "")
    .replace(/\b0?1{10,}\d*\b/g, "")
    .trim();
}

/**
 * Strips leading question numbering, repeated scrap fragments, and question labels:
 * e.g. "6\n\nDraw...", "(a) (c) 5 (a) (a) How does...", "24. State...", "Q14. "
 */
export function stripLeadingQuestionNumber(text: string): string {
  if (!text) return "";
  let res = text.trim();
  // Strip clusters of repeated subsection labels like "(a) (c) 5 (a) (a) "
  res = res.replace(/^(?:(?:\([a-z\d]{1,3}\)|\d{1,2})\s*){2,}/gi, "");
  // Strip stray leading original question number on standalone line like "6\n\n"
  res = res.replace(/^(\d{1,2})\n+/g, "");
  // Strip "Q14. ", "Question 6: ", "24. "
  res = res.replace(/^(?:Q\.?|Question)?\s*\d{1,2}(?:\([a-z]\))?[\.\:\-\)]\s+/gi, "");
  res = res.replace(/^Q\d{1,2}\s+/gi, "");
  res = res.replace(/^mark(?:s)?\s+each\.\s*(?:\d+\.\s*)?/i, "");
  return res.trim();
}

/**
 * Cleans leaked marking scheme text, step marks, and examiner value points from question text
 */
export function cleanMarkingSchemeFromText(text: string): string {
  if (!text) return "";

  // Check if text contains marking scheme tags
  if (!/MS-\d+|D\d{2}(?:COMP)?\s*-|Correct diagram with:|Ans\.\s*=|\[\d+\s*marks?\]|=\s*½|Question Paper Code/i.test(text)) {
    return text;
  }

  // Handle questions with an OR alternative
  const orSplit = text.split(/\b(?:OR|\*\*OR\*\*)\b/i);
  if (orSplit.length > 1) {
    const cleaned = orSplit.map(part => {
      const lines = part.split("\n");
      const keep: string[] = [];
      for (const line of lines) {
        const t = line.trim();
        if (/^(?:\d+\s+)?MS-\d+/i.test(t)) break;
        if (/^D\d{2}(?:COMP)?\s*-\s*[\d\/\-]+/i.test(t)) break;
        if (/^Question Paper Code/i.test(t)) break;
        if (/^Correct diagram with:/i.test(t)) break;
        if (/^Ans\./i.test(t)) break;
        if (/^=\s*½/i.test(t)) break;
        if (/^\[\d+\s*marks?\]/i.test(t)) break;
        if (/The following diagram can be considered/i.test(t)) break;
        keep.push(line);
      }
      return keep.join("\n").trim();
    }).filter(Boolean);

    return cleaned.join("\n\n**OR**\n\n");
  }

  // Single question with marking scheme appended
  const lines = text.split("\n");
  const keep: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (/^(?:\d+\s+)?MS-\d+/i.test(t)) break;
    if (/^D\d{2}(?:COMP)?\s*-\s*[\d\/\-]+/i.test(t)) break;
    if (/^Question Paper Code/i.test(t)) break;
    if (/^Correct diagram with:/i.test(t)) break;
    if (/^Ans\./i.test(t)) break;
    if (/^=\s*½/i.test(t)) break;
    if (/^\[\d+\s*marks?\]/i.test(t)) break;
    if (/The following diagram can be considered/i.test(t)) break;
    keep.push(line);
  }
  return keep.join("\n").trim();
}

/**
 * Transforms broken/interleaved match column questions into formatted Markdown tables
 */
export function formatMatchColumns(text: string): string {
  if (!text) return "";

  // Pattern: P. <item> i. <item> Q. <item> ii. <item> ...
  const pMatch = text.match(/P\.\s*\n*([A-Za-z\s]+?)\s*\n*i\.\s*\n*([A-Za-z\s]+?)\s*\n*Q\.\s*\n*([A-Za-z\s]+?)\s*\n*ii\.\s*\n*([A-Za-z\s]+?)\s*\n*R\.\s*\n*([A-Za-z\s]+?)\s*\n*iii\.\s*\n*([A-Za-z\s]+?)\s*\n*S\.\s*\n*([A-Za-z\s]+?)\s*\n*iv\.\s*\n*([A-Za-z\s]+?)(?=(?:\(a\)|\n\(a\)|Options:|$))/i);

  if (pMatch) {
    const table = `\n\n| Column I | Column II |\n| :--- | :--- |\n| **P.** ${pMatch[1].trim()} | **i.** ${pMatch[2].trim()} |\n| **Q.** ${pMatch[3].trim()} | **ii.** ${pMatch[4].trim()} |\n| **R.** ${pMatch[5].trim()} | **iii.** ${pMatch[6].trim()} |\n| **S.** ${pMatch[7].trim()} | **iv.** ${pMatch[8].trim()} |\n\n`;

    let before = text.slice(0, pMatch.index).trim();
    // Only strip the column title headers immediately preceding the table, preserving prompt sentences
    before = before.replace(/(?:\n|^)(?:Name of the (?:Hormone|Compound|Substance|Structure|Organism)[\s\S]*?Site of Production|Column\s*I[\s\S]*?Column\s*II|List\s*I[\s\S]*?List\s*II)\s*$/i, "").trim();
    const after = text.slice((pMatch.index || 0) + pMatch[0].length).trim();

    return `${before}${table}${after}`.trim();
  }

  return text;
}

/**
 * Master sanitizer for Question records
 */
export function sanitizeQuestionRecord<T extends Record<string, any>>(q: T): T {
  if (!q) return q;

  let text = q.text || "";
  text = cleanBarcodeNoise(text);
  text = stripLeadingQuestionNumber(text);
  text = cleanMarkingSchemeFromText(text);
  text = formatMatchColumns(text);

  let optA = cleanBarcodeNoise(q.optA) || null;
  let optB = cleanBarcodeNoise(q.optB) || null;
  let optC = cleanBarcodeNoise(q.optC) || null;
  let optD = cleanBarcodeNoise(q.optD) || null;
  let optE = cleanBarcodeNoise(q.optE) || null;

  // Extract trapped multiple-choice options from question body if optA/optB are empty
  if (!optA && !optB) {
    const optRegex = /(?:\n|\s+)\((?:a|A)\)\s+([\s\S]+?)(?:\n|\s+)\((?:b|B)\)\s+([\s\S]+?)(?:\n|\s+)\((?:c|C)\)\s+([\s\S]+?)(?:\n|\s+)\((?:d|D)\)\s+([\s\S]+?)$/i;
    const match = text.match(optRegex);
    if (match) {
      text = text.slice(0, match.index).trim();
      text = text.replace(/(?:\n|\s+)(?:Options:|Choose the correct (?:option|match):?)$/i, "").trim();
      optA = cleanBarcodeNoise(match[1]) || null;
      optB = cleanBarcodeNoise(match[2]) || null;
      optC = cleanBarcodeNoise(match[3]) || null;
      optD = cleanBarcodeNoise(match[4]) || null;
    }
  }

  return {
    ...q,
    text,
    optA,
    optB,
    optC,
    optD,
    optE,
    optA_hi: cleanBarcodeNoise(q.optA_hi) || null,
    optB_hi: cleanBarcodeNoise(q.optB_hi) || null,
    optC_hi: cleanBarcodeNoise(q.optC_hi) || null,
    optD_hi: cleanBarcodeNoise(q.optD_hi) || null,
    optE_hi: cleanBarcodeNoise(q.optE_hi) || null,
  };
}
