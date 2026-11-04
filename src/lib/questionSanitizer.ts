/**
 * Comprehensive Question & Option Sanitization Engine
 * 
 * Automatically cleans across the entire platform:
 * 1. Margin barcode / tracking numbers (e.g. 01111111111111111111111111112)
 * 2. Leaked marking schemes and examiner evaluation points (MS-19, Out-B-16, DPSVK, Ans, = ½, [3 marks], etc.)
 * 3. Prepended KrutiDev/ShreeLip Hindi font garble on bilingual CBSE questions
 * 4. Trailing paper set codes (.57/3/2 9, 57/3) and stray page headers (| P a g e)
 * 5. Leaked next questions or OR clauses inside option choices
 * 6. Trapped multiple-choice options in question body -> extracted to optA..optD
 * 7. Broken match-the-following text layouts -> converted to clean Markdown tables
 * 8. Stray original question numbers (e.g. "6\n\nDraw...", "(a) (c) (e) 8\n\n...")
 * 9. Fragmented pseudo-questions that lack question prompts (cover sheets, answer keys, instructions)
 */

export const INVALID_PSEUDO_QUESTIONS_PRISMA_FILTER = [
  // Question Paper Cover Sheets & Booklets
  { text: { contains: "Candidates must write the Code" } },
  { text: { contains: "Time allowed: 3 hours Maximum Marks" } },
  { text: { contains: "Series BVM/C" } },
  { text: { contains: "Series SSO" } },
  { text: { contains: "BIOLOGY (Theory)" } },
  { text: { contains: "PHYSICS (Theory)" } },
  { text: { contains: "CHEMISTRY (Theory)" } },
  { text: { contains: "MATHEMATICS (Theory)" } },

  // General Instructions Boilerplate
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

  // Stray Answer Key Lines (Scraped from Marking Scheme)
  { text: { startsWith: "(a) / " } },
  { text: { startsWith: "(b) / " } },
  { text: { startsWith: "(c) / " } },
  { text: { startsWith: "(d) / " } },
  { text: { startsWith: "(e) / " } },
  { text: { startsWith: "(A) / " } },
  { text: { startsWith: "(B) / " } },
  { text: { startsWith: "(C) / " } },
  { text: { startsWith: "(D) / " } },
  { text: { startsWith: "(E) / " } },
  { text: { startsWith: "(i) / " } },
  { text: { startsWith: "(ii) / " } },
  { text: { startsWith: "(iii) / " } },
  { text: { startsWith: "(iv) / " } },
  { text: { startsWith: "(v) / " } },

  // Corrupted KrutiDev OCR Font Multi-Question Blobs
  { text: { contains: "IÊS> A" } },
  { text: { contains: "IÊS> B" } },
  { text: { contains: "IÊS> C" } },
  { text: { contains: "IÊS> D" } },
  { text: { contains: "IÊS> J" } },
  { text: { contains: "na Adí`" } },
  { text: { contains: "H$m gwPmd" } },
  { text: { contains: "ZrMo Xem©E" } },

  // Broken Scrape Fragments
  { text: { contains: "\n//\n" } },
  { text: { contains: " // " } },
  { text: { contains: " //\n" } },
  { text: { startsWith: "//\n(d) / " } },
  { text: { contains: "//\n\n12 MS-19" } },
  { text: { startsWith: "57/" } },
  { text: { contains: "=16\n1.\n-on-\n-on-" } },
  { text: { contains: "(A) (B) (C) (D)" } },
  { text: { startsWith: "(A) / " } },
  { text: { startsWith: "(B) / " } },
  { text: { startsWith: "(C) / " } },
  { text: { startsWith: "(D) / " } },
  { text: { startsWith: "A / " } },
  { text: { startsWith: "B / " } },
  { text: { startsWith: "C / " } },
  { text: { startsWith: "D / " } }
];

/**
 * Check if a question text is an invalid pseudo-question / scrap fragment
 */
export function isPseudoQuestion(text: string | null | undefined): boolean {
  if (!text || typeof text !== "string") return true;
  const t = text.trim();
  if (t.length < 15) return true;

  // Cover sheets
  if (/Candidates must write the Code on the title page|Time allowed: 3 hours|Series BVM|Series SSO|BIOLOGY \(Theory\)|PHYSICS \(Theory\)|CHEMISTRY \(Theory\)|MATHEMATICS \(Theory\)/i.test(t)) return true;
  
  // Paper instruction headers
  if (/carrying [23] marks each|Answers should be brief and to the point|General Instructions|Use of calculators is not allowed|alternatives in such questions|mark(?:s)? each\./i.test(t)) return true;
  
  // Stray answer key lines
  if (/^\(?\s*[a-eA-E\d]\s*\)?\s*\/\s*/.test(t)) return true;
  if (/^\([ivxIVX]+\)\s*\/\s*/.test(t)) return true;
  if (/^\(?\s*[a-eA-E]\s*\)?\s*\/\s*(?:Leydig|Salmonella|ICSI|Neanderthal|Directional|Snail|Passive immunity|Cell-mediated|Father-IBi|Preventing|Aspergillus|Monoascus)/i.test(t)) return true;
  if (/\b\/\/\s*(?:\([a-z\d]\)\s*\/|\n|$)/i.test(t)) return true;
  if (/^,?\s*\(A\)\s*\(B\)\s*\(C\)\s*\(D\)\s*$/i.test(t)) return true;
  if (/^=16\n/.test(t)) return true;
  
  // Multi-question blobs
  if (/IÊS>\s*[A-Z]|na Adí`|H\$m gwPmd|ZrMo Xem©E/i.test(t)) return true;
  
  // Pure KrutiDev font garbage without English text
  if (!/[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(t) && /[\u00C0-\u00FF]|H\$|H«|{b|{d|{e/i.test(t)) return true;
  
  // Stray codes
  if (/^\.?57\/\d+/i.test(t)) return true;

  return false;
}

/**
 * Fixes OCR scan typos commonly introduced by CBSE PDF scrapers
 */
export function cleanOcrTypos(text: string): string {
  if (!text) return "";
  return text
    .replace(/\bsymms\b/gi, "symptoms")
    .replace(/\buthe\b/gi, "up to the")
    .replace(/\bufertiliz(?:ation|ed|ing)?\b/gi, "of fertilisation")
    .replace(/\bufertilis(?:ation|ed|ing)?\b/gi, "of fertilisation")
    .replace(/\borginate\b/gi, "originate")
    .replace(/\bpollengrain\b/gi, "pollen grain")
    .replace(/\bpreceeds\b/gi, "precedes")
    .replace(/\bprocceds\b/gi, "proceeds")
    .replace(/\bdevelopement\b/gi, "development")
    .replace(/\bseperate\b/gi, "separate");
}

/**
 * Strips prepended KrutiDev Hindi font garble on bilingual CBSE questions,
 * preserving the authentic English question text.
 */
export function stripKrutiDevPrefix(text: string): string {
  if (!text) return "";
  const lines = text.split("\n");
  let firstEnglishIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    // Check if line contains KrutiDev hallmarks
    const isKruti = /[\u00C0-\u00FF]|H\$|H«|{b|{d|{e|Z§|namJ|à{V|AWdm|Hmo{e|~VmBE|nwZ|CËnm|VmW|M{M/i.test(l);
    if (!isKruti && /^[A-Z\(\[\d][a-z0-9\s,\-\'\"]{8,}/i.test(l)) {
      firstEnglishIdx = i;
      break;
    }
  }

  if (firstEnglishIdx > 0) {
    return lines.slice(firstEnglishIdx).join("\n").trim();
  }
  return text;
}

/**
 * Strips trailing paper codes (.57/3/2 9, 57/3) and stray page headers (| P a g e)
 */
export function cleanTrailingPaperCodes(text: string): string {
  if (!text) return "";
  let res = text.trim();
  // Strip leading "| P a g e" or "Page X"
  res = res.replace(/^[\|\s]*P\s*a\s*g\s*e\s*\n+/i, "");
  // Strip leading "[" before question
  res = res.replace(/^\[(?=\([a-z\d]\)|[A-Z])/i, "");
  // Strip trailing paper set codes like ".57/3/2 9", ".57/B/1 9", "57/3", or trailing "["
  res = res.replace(/(?:\n|\s+)(?:\.?\d{2}\/[A-Za-z0-9\/\-]+(?:\s+\d+)?|\b57\/\d+.*|\[)\s*$/i, "");
  return res.trim();
}

/**
 * Clean option text: strips barcode noise, leaked next questions, leaked OR clauses, and page header artifacts
 * strictly preserving legitimate words, numbers (16, 23, 32), and math.
 */
export function cleanBarcodeNoise(str: string | null | undefined): string {
  if (!str || typeof str !== "string") return "";
  return str
    .replace(/\s*0?1{8,}\d*\s*$/g, "")
    .replace(/\b0?1{10,}\d*\b/g, "")
    .replace(/\s*JJJJ\s*Page\s*\d+\s*$/i, "")
    .replace(/\s*Page\s*\d+\s*$/i, "")
    .replace(/\.\s*(?:OR|\*\*OR\*\*)\s+[A-Z].*$/i, "")
    .replace(/\s+\d{1,2}\.\s+[A-Z].*$/g, "") // strip leaked next question (e.g. "(ii) and (iv) 7. About 15 mya...")
    .trim();
}

/**
 * Strips leading question numbering and repeated scrap fragments:
 * e.g. "6\n\nDraw...", "=16\n", "(a) (c) (e) 8\n\n", "24. State...", "Q14. "
 * CRITICAL: NEVER strips bare numbers (e.g. "16", "23", "325")!
 */
export function stripLeadingQuestionNumber(text: string): string {
  if (!text) return "";
  let res = text.trim();
  // Strip leading leaked marks like "=16\n" or "4 + 1 = 5\n\n"
  res = res.replace(/^(?:=\s*\d+|\d+\s*\+\s*\d+\s*=\s*\d+)\s*\n+/g, "");
  // Strip leading orphan number on standalone line before bracket (e.g. "7\n[(a)")
  res = res.replace(/^\d{1,2}\s*\n+/g, "");
  // Strip leading "[" before question or bracket like "[(a)"
  res = res.replace(/^\[(?=\([a-z\d]\)|[A-Z])/i, "");
  // Strip nested label clusters like "(a) (c) 5\n(a) (a) ", "(a) 5\n(a) (a) ", "(a) (i) 8\n(a) "
  res = res.replace(/^(?:(?:\([a-z\d]{1,3}\)|\b\d{1,2}\b)\s*){2,}(?=\([a-z\d]\)|[A-Z])/gi, "");
  // If starts with repeated labels like "(a) (a) " -> keep single "(a) "
  res = res.replace(/^(\([a-z\d]+\))\s+\1\s+/gi, "$1 ");
  // Strip clusters of repeated subsection labels like "(a) (c) (e) 8\n\n"
  res = res.replace(/^(?:(?:\([a-z\d]{1,3}\)|\bQ?\d{1,2}[\.\:\-\)])\s*){2,}/gi, "");
  // Strip stray leading original question number on standalone line like "6\n\n" or "8\n\n"
  res = res.replace(/^(\d{1,2})\n+/g, "");
  // Strip "Q14. ", "Question 6: ", "24. ", "1. "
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

  const isMarkingSchemeLine = (t: string) => {
    return (
      /^(?:\d+\s+)?(?:MS-\d+|D\d{2}|Out-[A-Z]-\d+|DPSVK)/i.test(t) ||
      /^Question Paper Code/i.test(t) ||
      /^Correct diagram with:/i.test(t) ||
      /^Ans(?:\.|\s*\(?[a-z]\)?)?/i.test(t) ||
      /^=\s*[½\d]/i.test(t) ||
      /^\[\d+(?:\s*\+\s*\d+)*\s*marks?\]/i.test(t) ||
      /The following diagram can be considered/i.test(t) ||
      /^Sporopollenin\s*=/i.test(t) ||
      /^Most resistant to high temperature/i.test(t) ||
      /^Uncontrolled population growth/i.test(t) ||
      /^Foetal sex determination/i.test(t) ||
      /^Banned to legally check/i.test(t)
    );
  };

  const orSplit = text.split(/\b(?:OR|\*\*OR\*\*)\b/i);
  if (orSplit.length > 1) {
    const cleaned = orSplit.map(part => {
      const lines = part.split("\n");
      const keep: string[] = [];
      for (const line of lines) {
        const t = line.trim();
        if (isMarkingSchemeLine(t)) break;
        keep.push(line);
      }
      return keep.join("\n").trim();
    }).filter(Boolean);

    let joined = cleaned.join("\n\n**OR**\n\n");
    joined = joined.replace(/\n\s*\*\*\s*\n/g, "\n").trim();
    return joined;
  }

  const lines = text.split("\n");
  const keep: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (isMarkingSchemeLine(t)) break;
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
  text = stripKrutiDevPrefix(text);
  text = cleanTrailingPaperCodes(text);
  text = cleanBarcodeNoise(text);
  text = stripLeadingQuestionNumber(text);
  text = cleanMarkingSchemeFromText(text);
  text = cleanOcrTypos(text);
  text = formatMatchColumns(text);

  let optA = cleanOcrTypos(cleanBarcodeNoise(q.optA)) || null;
  let optB = cleanOcrTypos(cleanBarcodeNoise(q.optB)) || null;
  let optC = cleanOcrTypos(cleanBarcodeNoise(q.optC)) || null;
  let optD = cleanOcrTypos(cleanBarcodeNoise(q.optD)) || null;
  let optE = cleanOcrTypos(cleanBarcodeNoise(q.optE)) || null;

  // Extract trapped multiple-choice options from question body if optA/optB are empty
  if (!optA && !optB) {
    const optRegex = /(?:\n|\s+)\((?:a|A)\)\s+([\s\S]+?)(?:\n|\s+)\((?:b|B)\)\s+([\s\S]+?)(?:\n|\s+)\((?:c|C)\)\s+([\s\S]+?)(?:\n|\s+)\((?:d|D)\)\s+([\s\S]+?)$/i;
    const match = text.match(optRegex);
    if (match) {
      text = text.slice(0, match.index).trim();
      text = text.replace(/(?:\n|\s+)(?:Options:|Choose the correct (?:option|match):?)$/i, "").trim();
      optA = cleanOcrTypos(cleanBarcodeNoise(match[1])) || null;
      optB = cleanOcrTypos(cleanBarcodeNoise(match[2])) || null;
      optC = cleanOcrTypos(cleanBarcodeNoise(match[3])) || null;
      optD = cleanOcrTypos(cleanBarcodeNoise(match[4])) || null;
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
