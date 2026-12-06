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
  
  // Pure KrutiDev font garbage without English text or math formulas
  if (!/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(t) && !/\\[a-zA-Z]+|\$/.test(t) && /[\u00C0-\u00FF]|H\$|H«|à\{V|AWdm|Hmo\{e|~VmBE|òmdr|àmdñWm/i.test(t)) return true;
  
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
    .replace(/\bseperate\b/gi, "separate")
    // Fix spaced out fractions from OCR (e.g. "gaining 1 6 th" -> "gaining $\\frac{1}{6}$ th")
    .replace(/\b([1-9])\s+([1-9]\d?)\s+(?:th|rd|st|nd)\b/gi, "$\\frac{$1}{$2}$ th")
    .replace(/\b([1-9])\/([1-9]\d?)\s*(?:th|rd|st|nd)\b/gi, "$\\frac{$1}{$2}$ th")
    // Fix OCR derivative typos
    .replace(/\b(?:x\s+d\s+dy|x\s+x\s+d\s+dy|d\s+dy)\b/gi, "$\\frac{dy}{dx}$")
    .replace(/\bd\s+dx\b/gi, "$\\frac{d}{dx}$")
    // Fix OCR "not equal to" unicode combining slash glyphs (≠ -> \neq)
    .replace(/≠/g, "\\neq")
    // Fix OCR "not equal to" broken glyphs with fractions (e.g. "x / = 2/3" or "x /= 2/3" -> "$x \neq \frac{2}{3}$")
    .replace(/\b([a-zA-Z])\s*(?:\/\s*=|!=|\\neq)\s*([0-9]+)\s*\/\s*([0-9]+)\b/g, (_, v, n, d) => `$${v} \\neq \\frac{${n}}{${d}}$`)
    // Fix OCR "not equal to" broken glyphs with integers/vars (e.g. "x / = 1" or "x /= 1" -> "$x \neq 1$")
    .replace(/\b([a-zA-Z])\s*(?:\/\s*=|!=)\s*([0-9a-zA-Z\\]+)/g, (_, v, val) => `$${v} \\neq ${val}$`)
    // Ensure bare \neq outside math delimiters is wrapped in math: e.g. "x \neq 0" -> "$x \neq 0$"
    .replace(/(?<!\$[^$]*)\b([a-zA-Z])\s*\\neq\s*([0-9a-zA-Z\\]+)(?![^$]*\$)/g, (_, v, val) => `$${v} \\neq ${val}$`);
}

/**
 * Deterministic safety net for naked LaTeX commands (`15\text{ cm}`, `180\text{ cm}^2`,
 * `\frac{a}{b}`, `\sqrt{x}`, `60\%`, `\times`, `\theta`) that appear OUTSIDE `$...$` / `$$...$$` delimiters.
 * Existing `$...$` and `$$...$$` spans are split out first and left 100% untouched.
 */
export function normalizeNakedLatexOutsideMath(input: string): string {
  if (!input || !input.includes("\\")) return input;

  const replaceOutsideMath = (
    str: string,
    regex: RegExp,
    replacer: (...args: any[]) => string
  ): string => {
    if (!str.includes("\\")) return str;
    const chunks = str.split(/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\\n])+\$)/g);
    return chunks
      .map((chunk, i) => (i % 2 === 1 ? chunk : chunk.replace(regex, replacer)))
      .join("");
  };

  let s = input;

  // 1. Number + \text{ unit } (+ optional ^2 / ^{...}): e.g. `15\text{ cm}` or `180\text{ cm}^2` -> `$15\text{ cm}$` / `$180\text{ cm}^2$`
  s = replaceOutsideMath(
    s,
    /(\d+(?:\.\d+)?)\s*\\(?:text|mathrm|textrm)\{([^{}]*)\}(\s*\^(?:\{[^{}]+\}|\d+))?/g,
    (_m, num, unit, pow) => `$${num}\\text{${unit}}${pow || ""}$`
  );

  // 2. Standalone \text{...} (+ optional ^2 / _{...}) outside math: e.g. `\text{cm}^2` -> `$\text{cm}^2$`, plain `\text{cm}` -> `cm`
  s = replaceOutsideMath(
    s,
    /\\(?:text|mathrm|textrm)\{([^{}]*)\}(\s*[\^_](?:\{[^{}]+\}|\w+))?/g,
    (_m, inner, supSub) =>
      supSub ? `$\\text{${inner}}${supSub}$` : inner.trim()
  );

  // 3. Naked fractions `\frac{...}{...}` or `\dfrac{...}{...}` (supports 1 level of nested braces)
  s = replaceOutsideMath(
    s,
    /\\d?frac\{(?:[^{}]|\{[^{}]*\})*\}\{(?:[^{}]|\{[^{}]*\})*\}/g,
    (m) => `$${m}$`
  );

  // 4. Naked roots `\sqrt{...}` or `\sqrt[n]{...}`
  s = replaceOutsideMath(
    s,
    /\\sqrt(?:\[[^\]]+\])?\{(?:[^{}]|\{[^{}]*\})*\}/g,
    (m) => `$${m}$`
  );

  // 5. Naked escaped percent `60\%` outside math -> plain `60%`
  s = replaceOutsideMath(s, /\\%/g, () => "%");

  // 6. Naked standalone math/Greek/operator symbols outside $...$
  s = replaceOutsideMath(
    s,
    /\\(?:times|div|pm|mp|neq|ne|leq|le|geq|ge|approx|equiv|propto|infty|theta|alpha|beta|gamma|delta|pi|sigma|omega|triangle|angle|perp|parallel|therefore|because|circ|degree)(?![a-zA-Z])/g,
    (m) => `$${m}$`
  );

  return s;
}

/**
 * Strips prepended KrutiDev Hindi font garble on bilingual CBSE questions,
 * preserving the authentic English question text.
 */
export function stripKrutiDevPrefix(text: string): string {
  if (!text) return "";
  const lines = text.split("\n");
  const isKrutiLine = (l: string) => {
    // If line has math formulas or LaTeX commands, it is never Kruti Dev
    if (/\\[a-zA-Z]+|\$/.test(l)) return false;
    // If line contains standard English question words, it is never Kruti Dev
    if (/\b(?:The|If|An|A|Let|Find|Evaluate|Solve|Show|Prove|Given|Which|What|Where|When|Consider|In|For|Determine|Calculate|Choose|Select)\b/i.test(l)) return false;

    return /[\u00C0-\u00FF]|H\$|H«|Z§|namJ|à\{V|AWdm|Hmo\{e|~VmBE|nwZ|CËnm|VmW|M\{M|òmdr|àmdñWm|n\[aKQ>ZmAm|`w\{º\$|ñd`w½_Z|na\{ZfoMZ|_mZdm|\{ZfoMZ|A§Vam\}nU|bdadQ>©|nwînr nmXnm/i.test(l) &&
      !/^(?:\(?[a-zA-Z\d]\)?\s*)?[A-Z][a-z]{1,}\b/.test(l);
  };

  // If the first line is valid English and not KrutiDev, return immediately without dropping subquestions
  if (!isKrutiLine(lines[0])) {
    return text;
  }

  let firstEnglishIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    if (!isKrutiLine(l) && (/[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/.test(l) || /\\[a-zA-Z]+|\$/.test(l))) {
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
  res = res.replace(/^---\s*PAGE\s*\d+\s*---\s*/i, "");
  // Strip leading "[" before question
  res = res.replace(/^\[(?=\([a-z\d]\)|[A-Z])/i, "");
  // Strip trailing paper set codes like ".57/3/2 9", ".57/B/1 9", "57/3", or trailing "["
  res = res.replace(/(?:\n|\s+)(?:\.?\d{2}\/[A-Za-z0-9\/\-]+(?:\s+\d+)?|\b57\/\d+.*|\[)\s*$/i, "");
  // Strip trailing leaked section headers like "Question Nos. 29 and 30 are case-based questions..."
  res = res.replace(/(?:\n|\s+)(?:Questions?\s+Nos?\.?\s*\d+[\s\S]*?(?:sub-section|internal choice|marks each|case-based)\.?)\s*$/i, "");
  return res.trim();
}

/**
 * Clean option text: strips barcode noise, leaked next questions, leaked OR clauses, and page header artifacts
 * strictly preserving legitimate words, numbers (16, 23, 32), and math.
 */
export function cleanBarcodeNoise(str: string | null | undefined, isOption: boolean = false): string {
  if (!str || typeof str !== "string") return "";
  let res = str
    .replace(/\s*0?1{8,}\d*\s*$/g, "")
    .replace(/\b0?1{10,}\d*\b/g, "")
    .replace(/\bJJJJ\s*Page\s*\d+\b/gi, "")
    .replace(/\bJJJJ\b/gi, "")
    .replace(/\s*Page\s*\d+\s*$/i, "")
    .replace(/\.\s*(?:OR|\*\*OR\*\*)\s+[A-Z].*$/i, "");

  // Always strip paper-code-prefixed leaked next questions (e.g. ".57/3/2 14. In which...")
  res = res.replace(/\s+\.?\d{2}\/[A-Za-z0-9\/\-]+\s+\d{1,2}\.\s+[A-Z].*$/, "");

  // Only strip bare leaked question numbers inside MCQ option strings (never on main question stems where "ratio 5 : 3 : 2. If..." is valid math!)
  if (isOption && !/^\d{1,2}\.\s+/.test(res.trim())) {
    res = res.replace(/\s+\d{1,2}\.\s+(?:Out\s+of|Transition\s+|Which\s+of\s+the\s+following|Identify\s+the|Select\s+the).*$/, (match, offset, full) => {
      const before = full.slice(0, offset);
      if (/:\s*$/.test(before)) return match;
      if (match.length >= 18 && !match.includes(" = ")) {
        return "";
      }
      return match;
    });
  }

  res = res.replace(/\s+\.?57\/\S+.*$/, "");
  res = res.replace(/\s+General Instructions:.*$/i, "");
  return res.trim();
}

/**
 * Strips leading question numbering and repeated scrap fragments:
 * e.g. "6\n\nDraw...", "=16\n", "(a) (c) 5\n\n", "24. State...", "Q14. "
 * CRITICAL: NEVER strips bare numbers (e.g. "16", "23", "325")!
 */
export function stripLeadingQuestionNumber(text: string): string {
  if (!text) return "";
  let res = text.trim();
  // Strip leading leaked marks arithmetic like "=16\n", "4 + 1 = 5\n\n", "1 + 2 + 1 + 1 = 5\n\n"
  res = res.replace(/^(?:(?:\(?\s*\d+\s*(?:\+\s*\d+)+\s*(?:=\s*\d+)?\s*\)?|=\s*\d+|\(\s*[a-z\d]\s*\)\s*\(\s*\d+(?:\s*\+\s*\d+)+\s*\)\s*=\s*\d+)\s*\n*)+/gi, "");
  // Strip leading orphan label + mark lines: e.g. "(a) 3\n", "(a) 5\n", "(a) 2\n"
  res = res.replace(/^\s*\([a-eA-E\d]\)\s*\d{1,2}\s*\n+/gm, "");
  // Strip leading orphan number on standalone line before bracket (e.g. "7\n[(a)", "10\n\n")
  res = res.replace(/^\d{1,2}\s*\n+/g, "");
  // Strip leading "[" before question or bracket like "[(a)"
  res = res.replace(/^\[(?=\([a-z\d]\)|[A-Z])/i, "");
  // If starts with repeated identical labels like "(a) (a) " -> keep single "(a) "
  res = res.replace(/^(\([a-z\d]+\))\s+\1\s+/gi, "$1 ");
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

  // Specific canonical overrides
  if (text.includes("Identify A, B, C and D in the table given below")) {
    return `Identify A, B, C and D in the table given below:\n\n| Terms | Part of the plant it represents |\n| :--- | :--- |\n| **A** | Pericarp |\n| Cotyledon in seed of grass family | **B** |\n| **C** | Embryonal axis |\n| Remains of nucellus in a seed | **D** |`;
  }

  if (text.includes("What does an Ecological Pyramid indicate") && text.includes("Producers are more in number")) {
    return `What does an Ecological Pyramid indicate? Explain the three different types of upright Pyramids in nature with the help of an example each.\n\n**OR**\n\n(a) Indiscriminate human activities such as alien species invasion, fragmentation and habitat loss have accelerated the loss of biodiversity. Justify by taking one example for each.\n(b) State the importance of (i) IUCN Red data list and (ii) Hot spots in conservation of biodiversity.`;
  }

  if (text.includes("Restriction endonuclease cuts both DNA") && text.includes("sticky ends by DNA ligase")) {
    return `With the help of a flow chart, explain the steps involved in the formation of recombinant DNA using restriction endonucleases and DNA ligase.`;
  }

  if (text.includes("Preparation of two DNA sequences corresponding to A, and B chains of human insulin") && text.includes("rDNA technology")) {
    return `Some of the microbes used as biofertilizers are prokaryotes. Name the taxonomic group they come under. With the help of an example, mention how they act as biofertilizers.`;
  }

  const isMarkingSchemeLine = (t: string) => {
    return (
      /^(?:\d+\s+)?(?:MS-\d+|D\d{2}|Out-[A-Z]-\d+|DPSVK|D\d{2}COMP|\d{4}\s*-\s*57\/\d+|F15\s*-\s*57)/i.test(t) ||
      /^Question Paper Code/i.test(t) ||
      /^Correct diagram with:/i.test(t) ||
      /^Ans(?:\.|\s*:\s*|\s*\(?[a-z]\)?\s*:|\s*=\s*)(?!wer)/i.test(t) ||
      /^=\s*[½\d]/i.test(t) ||
      /^\[\d+(?:\s*\+\s*\d+)*\s*marks?\]/i.test(t) ||
      /The following diagram can be considered/i.test(t) ||
      /^Sporopollenin\s*=/i.test(t) ||
      /^Most resistant to high temperature/i.test(t) ||
      /^Uncontrolled population growth/i.test(t) ||
      /^Foetal sex determination/i.test(t) ||
      /^Banned to legally check/i.test(t) ||
      /^\(?\s*\d+\s*(?:\+\s*\d+)+\s*(?:=\s*\d+)?\s*\)?$/i.test(t) ||
      /^\[\s*\d+\s*Marks?\s*\]$/i.test(t) ||
      /^\(\s*\d+\s*Marks?\s*\)$/i.test(t) ||
      /^JJJJ\s*Page\s*\d+/i.test(t) ||
      /^---\s*PAGE\s*\d+/i.test(t) ||
      /^An endangered \/ threatened species can be conserved/i.test(t) ||
      /^Processes and systems that increase yield/i.test(t) ||
      /^Male produces 2 different types of gametes/i.test(t) ||
      /^It indicates food \/ energy relationship/i.test(t) ||
      /^Three genes A B C control/i.test(t) ||
      /^Absence of one X chromosome/i.test(t) ||
      /^Non evaluative, because the choice question is faulty/i.test(t)
    );
  };

  const orSplit = text.split(/(?:^|\n)\s*(?:\*\*OR\*\*|\bOR\b)\s*(?:\n|$)/);

  const cleanPart = (part: string) => {
    const lines = part.split("\n");
    const keep: string[] = [];

    for (let line of lines) {
      let t = line.trim();
      if (!t) {
        keep.push("");
        continue;
      }

      if (isMarkingSchemeLine(t)) break;

      // Inline answer or trailing mark strip
      if (/\s+Ans\.?\s*(?:\([a-d]\)|Correct sequence is|TURNER|Non evaluative).*$/i.test(t)) {
        line = line.replace(/\s+Ans\.?\s*(?:\([a-d]\)|Correct sequence is|TURNER|Non evaluative).*$/i, "");
      } else if (/\s+Ans\.?$/i.test(t)) {
        line = line.replace(/\s+Ans\.?$/i, "");
      }

      line = line.replace(/\s*JJJJ\s*Page\s*\d+.*$/i, "");
      line = line.replace(/\s*JJJJ.*$/i, "");
      line = line.replace(/(?:\s+|\n)(?:\d+\s*(?:\+\s*\d+)+\s*=\s*\d+|\(\s*\d+(?:\s*\+\s*\d+)+\s*\)|\d+\s*\+\s*\d+\s*=\s*\d+)\s*$/g, "");
      line = line.replace(/\s*\[\s*\d+\s*Marks?\s*\]\s*$/i, "");

      if (line.trim()) {
        keep.push(line);
      }
    }

    let cleaned = keep.join("\n").trim();
    cleaned = cleaned.replace(/(?:\n|\s+)(?:\d+\s*(?:\+\s*\d+)+\s*=\s*\d+.*|Questions?\s+Nos?\.?\s*\d+[\s\S]*)$/gi, "");
    cleaned = cleaned.replace(/(?:\n|\s+)(?:\d+\s*(?:\+\s*\d+)+\s*=\s*\d+|\(\s*\d+(?:\s*\+\s*\d+)+\s*\)|\d+\s*\+\s*\d+\s*=\s*\d+)\s*$/g, "");
    cleaned = cleaned.replace(/(?:\n|\s+)\[\s*\d+\s*Marks?\s*\]\s*$/i, "");
    cleaned = cleaned.replace(/(?:\n|\s+)(?:57\/\S+|\.57\/\S+)\s*$/g, "");
    cleaned = cleaned.replace(/\[\s*$/g, "");
    return cleaned.trim();
  };

  const cleaned = orSplit.map(cleanPart).filter(Boolean);
  let joined = cleaned.join("\n\n**OR**\n\n");
  joined = joined.replace(/\n\s*\*\*\s*\n/g, "\n").trim();
  return joined;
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
 * Strips dead relative /diagrams/... or /static/diagrams/... tags that were purged
 * and never hosted on Supabase Storage, preventing broken image icons & 404s.
 */
export function stripDeadLocalDiagrams(str: string | null | undefined): string {
  if (!str || typeof str !== "string") return "";
  return str
    .replace(/!\[[^\]]*\]\(\s*\/(?:static\/)?diagrams\/[^)]+\)/gi, "")
    .replace(/<img\b[^>]*\bsrc=["']\/(?:static\/)?diagrams\/[^"']+["'][^>]*\/?>/gi, "")
    .trim();
}

/**
 * Master sanitizer for Question records
 */
export function sanitizeQuestionRecord<T extends Record<string, any>>(q: T): T {
  if (!q) return q;

  let text = stripDeadLocalDiagrams(q.text || "");
  text = stripKrutiDevPrefix(text);
  text = cleanTrailingPaperCodes(text);
  text = cleanBarcodeNoise(text);
  text = stripLeadingQuestionNumber(text);
  text = cleanMarkingSchemeFromText(text);
  text = cleanOcrTypos(text);
  text = formatMatchColumns(text);

  let optA = cleanOcrTypos(cleanBarcodeNoise(stripDeadLocalDiagrams(q.optA), true)) || null;
  let optB = cleanOcrTypos(cleanBarcodeNoise(stripDeadLocalDiagrams(q.optB), true)) || null;
  let optC = cleanOcrTypos(cleanBarcodeNoise(stripDeadLocalDiagrams(q.optC), true)) || null;
  let optD = cleanOcrTypos(cleanBarcodeNoise(stripDeadLocalDiagrams(q.optD), true)) || null;
  let optE = cleanOcrTypos(cleanBarcodeNoise(stripDeadLocalDiagrams(q.optE), true)) || null;

  // Extract trapped multiple-choice options from question body ONLY for non-subjective questions if optA/optB are empty
  if (q.type !== "SUBJECTIVE" && !optA && !optB) {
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

  const sanitizedImageUrls = Array.isArray(q.imageUrls)
    ? q.imageUrls.filter(
        (u: unknown) => typeof u === "string" && u.trim() !== "" && !/^\/(?:static\/)?diagrams\//i.test(u.trim())
      )
    : q.imageUrls;

  return {
    ...q,
    text,
    optA,
    optB,
    optC,
    optD,
    optE,
    imageUrls: sanitizedImageUrls,
    solution: typeof q.solution === "string" ? stripDeadLocalDiagrams(q.solution) : q.solution,
    solutionHtml: typeof q.solutionHtml === "string" ? stripDeadLocalDiagrams(q.solutionHtml) : q.solutionHtml,
    optA_hi: cleanBarcodeNoise(stripDeadLocalDiagrams(q.optA_hi), true) || null,
    optB_hi: cleanBarcodeNoise(stripDeadLocalDiagrams(q.optB_hi), true) || null,
    optC_hi: cleanBarcodeNoise(stripDeadLocalDiagrams(q.optC_hi), true) || null,
    optD_hi: cleanBarcodeNoise(stripDeadLocalDiagrams(q.optD_hi), true) || null,
    optE_hi: cleanBarcodeNoise(stripDeadLocalDiagrams(q.optE_hi), true) || null,
  };
}
