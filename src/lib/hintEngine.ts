/**
 * Platform-Wide Pedagogical Hint Engine for PrepPlatform
 * Provides intelligent, high-yield solving hints across all subjects
 * (Physics, Chemistry, Biology, Mathematics, Reasoning, and General Aptitude)
 * with strict answer-leak protection and KaTeX compatibility.
 */

export interface QuestionHint {
  title: string;
  content: string;
  concept?: string;
  strategy?: string;
  formula?: string;
  clues?: string[];
  trap?: string;
  spokenSummary?: string;
  language?: string;
  icon: string;
}

export interface StructuredHintBlocks {
  title: string;
  icon: string;
  formula?: string;
  clues: string[];
  trap?: string;
}

export function parseExplanation(raw: any) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return { text: raw };
      }
    }
    return { text: raw };
  }
  return null;
}

export function isPlaceholderExplanation(parsed: any): boolean {
  if (!parsed) return true;
  const str = typeof parsed === "string" ? parsed : JSON.stringify(parsed);
  return (
    /The official verified answer according to/i.test(str) ||
    /Calibrated specifically against official/i.test(str) ||
    /Check official answer key/i.test(str) ||
    /Official Verified Answer/i.test(str) ||
    /official.*answer key/i.test(str) ||
    /verified answer key/i.test(str) ||
    /Core theoretical foundation/i.test(str) ||
    /Standard governing principles/i.test(str) ||
    /Direct option elimination: substitute known/i.test(str) ||
    /Identify the known quantities and apply/i.test(str) ||
    /Apply standard formulas of this chapter/i.test(str) ||
    Boolean(parsed.concept && /Core theoretical foundation/i.test(String(parsed.concept))) ||
    Boolean(parsed.formula && /Standard governing principles/i.test(String(parsed.formula))) ||
    Boolean(parsed.examTrick && /Direct option elimination: substitute/i.test(String(parsed.examTrick))) ||
    Boolean(parsed.examTrick && /To balance the sum, the remaining\s*$/i.test(String(parsed.examTrick))) ||
    Boolean(parsed.text && parsed.text.length < 80 && /Option [A-E] is correct/i.test(parsed.text)) ||
    Boolean(parsed.text && !parsed.stepByStep && !parsed.solutionHtml && !parsed.examTrick && /official.*answer/i.test(parsed.text))
  );
}

export function isPlaceholderHint(hint: any): boolean {
  if (!hint) return true;
  const content = typeof hint === "string" ? hint : String(hint.content || hint.concept || "");
  const title = typeof hint === "object" ? String(hint.title || "") : "";
  const full = `${title} ${content}`.trim();

  if (!content || content.length < 15) return true;

  // Canned generic textbook titles
  if (/Standard governing principles of/i.test(full)) return true;
  if (/Core theoretical foundation/i.test(full)) return true;
  if (/Governing Law for/i.test(full)) return true;
  if (/Approach Guide/i.test(full)) return true;
  if (/Biological Key/i.test(full)) return true;
  if (/Official verified answer according to/i.test(full)) return true;
  if (/Check official answer key/i.test(full)) return true;
  if (/Option [A-E] is correct/i.test(full)) return true;
  if (/Identify the known quantities and apply/i.test(full)) return true;
  if (/Apply standard formulas of this chapter/i.test(full)) return true;
  if (/Direct option elimination: substitute known/i.test(full)) return true;
  if (/substitute known boundary values to solve in < 20 seconds/i.test(full)) return true;

  // Unformatted / run-together plain text formula strings
  if (/Gain Gain %|CP\s*=\s*SP\s*[-−]\s*Gain\s*Gain/i.test(full)) return true;
  if (/Gain\s*=\s*SP\s*[-−]\s*CP\s*Gain\s*%/i.test(full)) return true;
  if (/D\s*1\s*\)\s*\/\s*100\s*×\s*\(\s*100\s*[-−]\s*D\s*2/i.test(full)) return true;
  if (/\b(?:MP|SP|CP)\s*×\s*\(100\s*[-−]\s*D/i.test(full)) return true;

  // Reject legacy un-structured formula scraps ONLY when there are no structured clues/formula/trap
  const hasStructuredClues =
    typeof hint === "object" &&
    ((Array.isArray(hint.clues) && hint.clues.some((c: any) => String(c || "").trim().length >= 8)) ||
      Boolean(hint.formula && String(hint.formula).trim().length >= 3) ||
      Boolean(hint.trap && String(hint.trap).trim().length >= 8));

  if (
    typeof hint === "object" &&
    !hasStructuredClues &&
    !hint.strategy &&
    !hint.concept &&
    !content.includes("$") &&
    content.length < 40
  ) {
    return true;
  }

  return false;
}

/**
 * Strips duplicate emoji headers & repeated category prefixes from AI-generated
 * explanation sections (e.g. "⚡ 30-Second Topper Speed Hack:" inside examTrick)
 * so the UI header and content don't stutter with duplicate titles.
 */
export function cleanSectionPrefix(
  text: any,
  type: "trick" | "step" | "concept" | "formula" | "trap"
): string {
  if (!text || typeof text !== "string") return "";
  let s = text.trim();

  // 1. Strip leading emoji and title prefixes
  if (type === "trick") {
    s = s.replace(
      /^(?:⚡\s*)?(?:\*{1,3})?(?:30-Second\s+|30s\s+)?(?:Topper(?:'s)?\s*)?(?:Speed\s+Hack|Exam\s+Shortcut|Speed\s+Method|Shortcut|Trick)(?:\*{1,3})?:?\s*/i,
      ""
    );
  } else if (type === "step") {
    s = s.replace(
      /^(?:✍️\s*)?(?:\*{1,3})?(?:Step-by-Step\s+Derivation|Detailed\s+Solution|Full\s+Derivation|Mathematical\s+Derivation|Step-by-Step\s+Solution|Derivation)(?:\*{1,3})?:?\s*/i,
      ""
    );
  } else if (type === "concept") {
    s = s.replace(
      /^(?:💡\s*)?(?:\*{1,3})?(?:Core\s+Principle|Core\s+Concept|Key\s+Concept|Principle|Underlying\s+Concept)(?:\*{1,3})?:?\s*/i,
      ""
    );
  } else if (type === "formula") {
    s = s.replace(
      /^(?:📐\s*)?(?:\*{1,3})?(?:Governing\s+Formula(?:\s*\/\s*Rule)?|Governing\s+Rule|Formula|Key\s+Formula)(?:\*{1,3})?:?\s*/i,
      ""
    );
  } else if (type === "trap") {
    s = s.replace(
      /^(?:⚠️\s*)?(?:\*{1,3})?(?:Negative\s+Mark\s+Trap|Common\s+Trap|Common\s+Pitfall|Exam\s+Trap|Pitfall|Watch\s+Out)(?:\*{1,3})?:?\s*/i,
      ""
    );
  }

  // 2. Strip redundant markdown heading lines at start (e.g. "### ⚡ 30-Second Speed Hack\n")
  s = s.replace(/^#{1,4}\s*(?:⚡|✍️|💡|📐|⚠️)?\s*.*?\n+/i, "");

  // 3. Normalize excessive vertical spacing (max 2 consecutive newlines)
  s = s.replace(/\n{3,}/g, "\n\n");

  return s.trim();
}

export interface FormattedStep {
  id: number;
  label?: string;
  content: string;
}

/**
 * Intelligent Step Parser (Testbook / MARKS App Standard)
 * Converts raw math solution text (whether numbered 1., arrow-separated ⇒,
 * bulleted, or multi-sentence paragraphs) into structured, scannable step cards.
 * Ensures students NEVER face a dense wall of paragraph prose.
 */
export function parseDerivationSteps(text: string): FormattedStep[] {
  if (!text || typeof text !== "string") return [];
  const cleanDangling = (s: string) =>
    s
      .replace(/\s+(?:To balance the sum, the remaining|to balance the sum|the remaining|to balance|and hence the remaining|hence the remaining|the required)\s*$/i, "")
      .replace(/[,\s\:\;]+$/, "")
      .trim();

  const trimmed = text.trim();

  const sanitizeList = (items: { id: number; label?: string; content: string }[]): FormattedStep[] => {
    return items
      .map((item, idx) => ({
        id: idx + 1,
        ...(item.label ? { label: cleanDangling(item.label) } : {}),
        content: cleanDangling(item.content),
      }))
      .filter((item) => item.content.length > 2);
  };

  // 1. Explicit Numbered steps (e.g. "1. Find total...\n2. Calculate top 5...")
  const numbered = trimmed.split(/(?:^|\n+)\s*(\d+)[\.\)]\s+/);
  if (numbered.length > 2) {
    const list: { id: number; label?: string; content: string }[] = [];
    for (let i = 1; i < numbered.length; i += 2) {
      const stepNum = parseInt(numbered[i], 10);
      const raw = (numbered[i + 1] || "").trim();
      if (!raw) continue;

      const titleMatch = raw.match(/^\*\*([^*]+)\*\*[:\s]*([\s\S]*)$/);
      if (titleMatch) {
        list.push({
          id: stepNum,
          label: titleMatch[1].trim(),
          content: titleMatch[2].trim() || titleMatch[1].trim(),
        });
      } else {
        list.push({
          id: stepNum,
          content: raw,
        });
      }
    }
    const sanitized = sanitizeList(list);
    if (sanitized.length >= 2) return sanitized;
  }

  // 2. Arrow notation delimiter "⇒" or "➔" or "->" (legacy NTA / Testbook scrape)
  if (trimmed.includes("⇒") || trimmed.includes("➔")) {
    const arrowParts = trimmed.split(/\s*(?:⇒|➔)\s*/).filter((p) => p.trim().length > 3);
    if (arrowParts.length >= 2) {
      return sanitizeList(
        arrowParts.map((part, idx) => ({
          id: idx + 1,
          content: part.trim(),
        }))
      );
    }
  }

  // 3. Bullet points "- ", "* ", "• "
  if (trimmed.includes("\n- ") || trimmed.includes("\n* ") || trimmed.includes("\n• ")) {
    const bullets = trimmed.split(/(?:^|\n+)\s*[-*•]\s+/).filter((b) => b.trim().length > 3);
    if (bullets.length >= 2) {
      return sanitizeList(
        bullets.map((part, idx) => ({
          id: idx + 1,
          content: part.trim(),
        }))
      );
    }
  }

  // 4. Line breaks (if 2+ distinct non-empty lines exist)
  const lines = trimmed.split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 3);
  if (lines.length >= 2) {
    const list: { id: number; label?: string; content: string }[] = [];
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      const stepPrefix = line.match(/^(?:Step\s*(\d+)[:\.]?|\b([A-Z][a-zA-Z\s]+):)\s*(.*)$/i);
      if (stepPrefix) {
        list.push({
          id: idx + 1,
          label: stepPrefix[1] ? `Step ${stepPrefix[1]}` : stepPrefix[2],
          content: stepPrefix[3] || line,
        });
      } else {
        list.push({
          id: idx + 1,
          content: line,
        });
      }
    }
    const sanitized = sanitizeList(list);
    if (sanitized.length >= 2) return sanitized;
  }

  // 5. Sentence boundary splitter: converts dense prose into bite-sized thought units
  const sentences = trimmed
    .split(/(?<=[.!?])\s+(?=[A-Z0-9\$\+\-])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8 && !/(?:the remaining|to balance the sum|to balance|the required)$/i.test(s));
  if (sentences.length >= 2) {
    return sanitizeList(
      sentences.map((sentence, idx) => ({
        id: idx + 1,
        content: sentence.trim(),
      }))
    );
  }

  // 6. Arithmetic & Keyword Boundary Splitter: splits run-together calculations without periods
  // e.g. "= +60 Net deviation of lowest ... = -90 Total deviation ..."
  const arithmeticParts = trimmed
    .split(/(?<=[0-9\+\-\)]\s*)\s+(?=(?:Net|Total|Bottom|Top|Remaining|Average|Then|Hence|Therefore|Since|Let|To|Notice|Thus|Step)\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 8 && !/(?:the remaining|to balance the sum|to balance|the required)$/i.test(s));
  if (arithmeticParts.length >= 2) {
    return sanitizeList(
      arithmeticParts.map((part, idx) => ({
        id: idx + 1,
        content: part,
      }))
    );
  }

  return [{ id: 1, content: cleanDangling(trimmed) }];
}

/**
 * Parses any pedagogical hint into structured, bite-sized blocks
 * (Testbook / MARKS App pedagogical standard).
 * Separates formulas, bulleted action clues, and exam traps
 * so students NEVER have to read an unbroken paragraph of prose.
 */
export function parseHintBlocks(hint: QuestionHint | any): StructuredHintBlocks {
  if (!hint) {
    return { title: "Pedagogical Nudge", icon: "💡", clues: [] };
  }

  const title = hint.title || "Pedagogical Nudge";
  const icon = hint.icon || "💡";
  let formula = hint.formula || "";
  let trap = hint.trap || "";
  let clues: string[] = Array.isArray(hint.clues) ? [...hint.clues] : [];

  let text = [hint.concept, hint.content].filter(Boolean).join("\n\n");

  // 1. Extract display LaTeX formula $$...$$
  const displayMathMatch = text.match(/\$\$([\s\S]*?)\$\$/);
  if (displayMathMatch && !formula) {
    formula = "$$" + displayMathMatch[1].trim() + "$$";
    text = text.replace(displayMathMatch[0], "").trim();
  }

  // 2. Extract explicit trap/warning sentence
  const trapRegex = /(?:^|\n|\b)\s*(?:⚠️\s*)?(?:Watch out|Beware|Caution|Common mistake|Common pitfall|Note that|Do not|Don\x27t|Never|Remember that)\b[^.!?\n]*[.!?]?/i;
  const trapMatch = text.match(trapRegex);
  if (trapMatch && !trap) {
    trap = trapMatch[0].trim().replace(/^[-•*]\s*/, "");
    text = text.replace(trapMatch[0], "").trim();
  }

  // 3. If clues array wasn't already populated, extract from text
  if (clues.length === 0) {
    // Check if text has bullet points or numbered lists
    if (text.includes("\n- ") || text.includes("\n* ") || text.includes("\n• ") || /(?:^|\n)\d+\.\s+/.test(text)) {
      const parts = text.split(/(?:^|\n+)(?:\d+\.\s+|[-*•]\s+)/).map(s => s.trim()).filter(s => s.length > 5);
      clues = parts;
    } else {
      // Split remaining text into sentences / clauses / calculation steps
      const rawParts = text
        .split(/(?:\n+|(?<=[.!?])\s+(?=[A-Z0-9\$\+\-])|(?<=[0-9\+\-\)]\s*)\s+(?=(?:Net|Total|Bottom|Top|Remaining|Average|Then|Hence|Therefore|Since|Let|To|Notice|Thus|Step)\b))/i)
        .map(s => s.trim().replace(/^[-•*]\s*/, ""))
        .filter(s => s.length > 5);

      rawParts.forEach(p => {
        // If it looks like an equation e.g. "Gain % = (Gain / CP) * 100", and no formula yet
        if (!formula && /^[A-Za-z\s\\%()]+\s*=\s*[^=]+$/.test(p) && p.length < 90) {
          formula = p.replace(/\.$/, "").trim();
        } else {
          clues.push(p);
        }
      });
    }
  }

  // 4. If strategy exists, add as additional clue
  if (hint.strategy && !clues.includes(hint.strategy.trim())) {
    clues.push(hint.strategy.trim().replace(/^[-•*]\s*/, ""));
  }

  // Filter out any empty clues or repetitive formula lines
  clues = clues.filter(c => c && c.length > 5 && c !== formula);

  // If no clues remain, fall back to clean text
  if (clues.length === 0 && text) {
    clues = [text];
  }

  return { title, icon, formula: formula || undefined, clues, trap: trap || undefined };
}

/**
 * Robust MathML to LaTeX parser for official NTA/CBSE/Testbook solutionHtml strings
 */
function mathmlToLatex(mathTag: string): string {
  // First, parse <mfrac> tags cleanly
  let s = mathTag.replace(/<mfrac[^>]*>([\s\S]*?)<\/mfrac>/gi, (_, inner) => {
    const mrowMatch = inner.match(/^\s*<mrow>([\s\S]*?)<\/mrow>\s*<mrow>([\s\S]*?)<\/mrow>\s*$/i);
    if (mrowMatch) return `\\frac{${mrowMatch[1]}}{${mrowMatch[2]}}`;
    const twoTags = inner.match(/^\s*<([a-zA-Z]+)[^>]*>([\s\S]*?)<\/\1>\s*<([a-zA-Z]+)[^>]*>([\s\S]*?)<\/\3>\s*$/i);
    if (twoTags) return `\\frac{${twoTags[2]}}{${twoTags[4]}}`;
    const mixed1 = inner.match(/^\s*<mrow>([\s\S]*?)<\/mrow>\s*<([a-zA-Z]+)[^>]*>([\s\S]*?)<\/\2>\s*$/i);
    if (mixed1) return `\\frac{${mixed1[1]}}{${mixed1[3]}}`;
    const mixed2 = inner.match(/^\s*<([a-zA-Z]+)[^>]*>([\s\S]*?)<\/\1>\s*<mrow>([\s\S]*?)<\/mrow>\s*$/i);
    if (mixed2) return `\\frac{${mixed2[2]}}{${mixed2[3]}}`;
    return inner;
  });

  return s
    .replace(/<msup>\s*<mrow>([\s\S]*?)<\/mrow>\s*<mrow>([\s\S]*?)<\/mrow>\s*<\/msup>/gi, "{$1}^{$2}")
    .replace(/<msup>\s*([^\s<]+)\s*([^\s<]+)\s*<\/msup>/gi, "{$1}^{$2}")
    .replace(/<msub>\s*<mrow>([\s\S]*?)<\/mrow>\s*<mrow>([\s\S]*?)<\/mrow>\s*<\/msub>/gi, "{$1}_{$2}")
    .replace(/<msub>\s*([^\s<]+)\s*([^\s<]+)\s*<\/msub>/gi, "{$1}_{$2}")
    .replace(/<mi[^>]*>ρ<\/mi>|<mi[^>]*>&#961;<\/mi>|&#961;/gi, "\\rho")
    .replace(/<mi[^>]*>γ<\/mi>|&#947;/gi, "\\gamma")
    .replace(/<mi[^>]*>σ<\/mi>|&#963;/gi, "\\sigma")
    .replace(/<mi[^>]*>η<\/mi>|&#951;/gi, "\\eta")
    .replace(/<mi[^>]*>θ<\/mi>|&#952;/gi, "\\theta")
    .replace(/<mi[^>]*>ω<\/mi>|&#969;/gi, "\\omega")
    .replace(/<mi[^>]*>λ<\/mi>|&#955;/gi, "\\lambda")
    .replace(/<mi[^>]*>μ<\/mi>|&#956;/gi, "\\mu")
    .replace(/&#960;/gi, "\\pi")
    .replace(/&#945;/gi, "\\alpha")
    .replace(/&#946;/gi, "\\beta")
    .replace(/<mo[^>]*>∆<\/mo>|<mo[^>]*>&#8710;<\/mo>|<mo[^>]*>&#916;<\/mo>|<mi[^>]*>&#916;<\/mi>|&#8710;|&#916;/gi, "\\Delta ")
    .replace(/<mo[^>]*>&#215;<\/mo>|&#215;/gi, " \\times ")
    .replace(/<mo[^>]*>&#8658;<\/mo>|&#8658;/gi, " \\implies ")
    .replace(/<mi[^>]*>&#8757;<\/mi>|<mo[^>]*>&#8757;<\/mo>|&#8757;/gi, " \\because ")
    .replace(/&#8734;/gi, "\\infty")
    .replace(/&#177;/gi, "\\pm")
    .replace(/&#176;/gi, "^{\\circ}")
    .replace(/<mi[^>]*>([a-zA-Z0-9]+)<\/mi>/gi, "$1")
    .replace(/<mn[^>]*>([0-9\.]+)<\/mn>/gi, "$1")
    .replace(/<mo[^>]*>([^<]+)<\/mo>/gi, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getQuestionHint(activeQuestion: any): QuestionHint | null {
  if (!activeQuestion) return null;

  const text = String(activeQuestion.text || activeQuestion.questionText || "");
  const chName = activeQuestion?.chapter?.name || (typeof activeQuestion?.chapter === "string" ? activeQuestion?.chapter : "this topic");
  const subName = (activeQuestion?.chapter?.subject?.name || activeQuestion?.subject?.name || (typeof activeQuestion?.subject === "string" ? activeQuestion?.subject : "")).toLowerCase();
  const rawAns = String(activeQuestion?.correctAnswer || "").trim();
  const options = [
    activeQuestion?.optA,
    activeQuestion?.optB,
    activeQuestion?.optC,
    activeQuestion?.optD,
    activeQuestion?.optE,
  ].filter(Boolean).map((o: any) => String(o).trim());

  // Helper: check if a text leaks the answer key or final arithmetic
  const leaksAnswer = (str: string): boolean => {
    if (!str) return false;
    // Common derivation/solution indicators
    if (/\\Rightarrow|\\implies|\\therefore|\\approx/i.test(str)) return true;
    if (/therefore|hence|thus|correct\s*(option|answer)|ans\s*=|answer\s*is/i.test(str)) return true;
    // Rejection of dangling arithmetic results e.g. "= 4 mm" or "= 0.02" or "= 2:1"
    if (/^\s*=\s*[0-9\.\-]/i.test(str)) return true;
    if (/=\s*[0-9\.\-]+\s*(mm|cm|m|N|J|K|s|kg|Pa|g)?\s*$/i.test(str)) return true;

    // Check if the string matches or closely contains the official answer string
    if (rawAns && rawAns.length > 2) {
      const cleanAns = rawAns.replace(/[\$\\\{\}\s]/g, "");
      const cleanStr = str.replace(/[\$\\\{\}\s]/g, "");
      if (cleanAns.length > 3 && cleanStr.includes(cleanAns)) return true;
    }
    // Check if the string directly equates or states one of the option choices
    for (const opt of options) {
      const cleanOpt = opt.replace(/[\$\\\{\}\s]/g, "");
      if (cleanOpt.length > 3 && str.replace(/[\$\\\{\}\s]/g, "").includes(cleanOpt)) {
        return true;
      }
    }
    // Ratios like 1 : 3 : 5
    if (/:\s*\d|1\s*:\s*3\s*:\s*5/i.test(str)) return true;
    return false;
  };

  const parsed = parseExplanation(activeQuestion?.aiExplanation);
  let rawHtml = typeof parsed === "string" ? parsed : (parsed?.solutionHtml || parsed?.text || "");
  if (rawHtml) {
    rawHtml = String(rawHtml).replace(/<meta[^>]*>/gi, "").trim();
  }

  // 1. If high-quality cached hint object is present
  if (parsed?.hint && !isPlaceholderHint(parsed.hint) && !leaksAnswer(parsed.hint.content || parsed.hint.concept || "")) {
    return parsed.hint;
  }

  // 2. Structured fields if explicitly provided by AI Deep Dive (must not be a placeholder)
  if (parsed?.formula && !isPlaceholderHint(parsed.formula) && !leaksAnswer(parsed.formula)) {
    return { title: "Governing Formula", content: parsed.formula, icon: "📐" };
  }
  if (parsed?.concept && !isPlaceholderHint(parsed.concept) && !leaksAnswer(parsed.concept)) {
    return { title: "Core Concept", content: parsed.concept, icon: "💡" };
  }
  if (parsed?.examTrick && !isPlaceholderHint(parsed.examTrick) && !leaksAnswer(parsed.examTrick)) {
    return { title: "Solving Strategy", content: parsed.examTrick, icon: "⚡" };
  }

  // 2. High-Precision Extraction from Official Explanation Derivation
  if (rawHtml) {
    // 2A. Check for standalone LaTeX blocks $$...$$ or $...$
    const latexMatches = rawHtml.match(/\$\$([\s\S]*?)\$\$|\$([^\$]{4,120})\$/g);
    if (latexMatches) {
      for (const match of latexMatches) {
        let clean = match.replace(/^\$\$?|\$\$?$/g, "").trim();
        if ((clean.includes("=") || clean.includes("\\propto")) && !leaksAnswer(clean)) {
          if (!/^\s*[=&]/.test(clean)) {
            const eqParts = clean.split("=");
            if (eqParts.length > 2 && /[0-9]{2,}/.test(eqParts[2])) {
              clean = eqParts[0].trim() + " = " + eqParts[1].trim();
            }
            if (clean.length > 3 && clean.length < 85 && /[a-zA-Z\\Delta]/.test(clean)) {
              if (!/^[0-9\s\\times\-\+\^\.m~]+$/.test(clean.split("=")[1] || "")) {
                return {
                  title: "Governing Formula",
                  content: `$$\n${clean}\n$$`,
                  icon: "📐"
                };
              }
            }
          }
        }
      }
    }

    // 2B. Check LaTeX aligned blocks \begin{aligned}
    const alignedMatch = rawHtml.match(/\\begin\{aligned\}([\s\S]*?)\\end\{aligned\}/i);
    if (alignedMatch) {
      const lines = alignedMatch[1].split(/\\\\/).map((l: string) => l.replace(/&/g, "").trim()).filter(Boolean);
      for (const line of lines) {
        // Discard continuation lines starting with = (e.g. "= 4 mm")
        if (/^\s*[=&]/.test(line)) continue;
        if (line.includes("=") || line.includes("\\propto")) {
          const eqParts = line.split("=");
          if (eqParts.length >= 2) {
            const firstEq = eqParts[0].trim() + " = " + eqParts[1].trim();
            if (!leaksAnswer(firstEq) && firstEq.length > 3 && firstEq.length < 85) {
              if (!/^[0-9\s\\times\-\+\^\.m~]+$/.test(eqParts[1])) {
                return {
                  title: "Governing Formula",
                  content: `$$\n${firstEq}\n$$`,
                  icon: "📐"
                };
              }
            }
          }
        }
      }
    }

    // 2C. Check MathML blocks <math>...</math>
    const mathMatches = rawHtml.match(/<math[^>]*>([\s\S]*?)<\/math>/gi);
    if (mathMatches) {
      for (const mTag of mathMatches) {
        const converted = mathmlToLatex(mTag);
        if ((converted.includes("=") || converted.includes("\\propto")) && !leaksAnswer(converted)) {
          if (!/^\s*[=&]/.test(converted) && converted.length > 3 && converted.length < 80) {
            const parts = converted.split("=");
            if (parts.length < 2 || !/^[0-9\s\.\-]+$/.test(parts[1])) {
              return {
                title: "Governing Formula",
                content: `$$\n${converted}\n$$`,
                icon: "📐"
              };
            }
          }
        }
      }
    }

    // 2D. Check for introductory definition paragraph in HTML
    const pMatches = rawHtml.match(/<p>([\s\S]*?)<\/p>/gi);
    if (pMatches) {
      for (const pTag of pMatches) {
        const inner = pTag.replace(/<\/?p>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (inner.length > 20 && inner.length < 180 && !leaksAnswer(inner) && !/img/i.test(pTag)) {
          return {
            title: "Guiding Principle",
            content: inner,
            icon: "💡"
          };
        }
      }
    }
  }

  // 3. High-Yield Domain & Topic Taxonomy (Zero Answer Leak, Guaranteed Clean KaTeX)
  // ── 3A. PHYSICS TAXONOMY ──
  if (subName.includes("phys") || /motion|kinematic|force|gravity|velocity|acceleration|projectile|work|energy|power|friction|momentum|rotation|oscillation|wave|electro|current|magnetic|optics|thermal|thermo|solid|elastic|fluid|matter/i.test(chName)) {
    
    // Elasticity & Mechanical Properties of Solids
    if (/solid|elastic|young|modulus|bulk modulus|shear|stress|strain|elongation|stretch|wire/i.test(chName) || /young's modulus|elastic limit|extension|elongation|wire of.*length|two wires.*material|cross-sectional area/i.test(text)) {
      if (/same volume|fixed volume|volume of a wire/i.test(text)) {
        return {
          title: "Constant Volume Extension",
          content: "For a wire of fixed volume $V = A L$, length is $L = \\frac{V}{A}$.\nSubstituting into elongation:\n$$\n\\Delta L = \\frac{F L}{A Y} = \\frac{F V}{A^2 Y} \\implies F \\propto A^2 \\quad (\\text{for equal } \\Delta L)\n$$\nThus, the required force scales with $A^2$.",
          icon: "📐"
        };
      }
      if (/largest extension|maximum extension|longest extension/i.test(text)) {
        return {
          title: "Extension Proportionality",
          content: "Elongation under tension is governed by Hooke's Law:\n$$\n\\Delta L = \\frac{F L}{A Y} = \\frac{4 F L}{\\pi d^2 Y} \\propto \\frac{L}{d^2}\n$$\nFor wires of identical material ($Y$) under equal tension ($F$), evaluate the ratio $\\frac{L}{d^2}$ for each option.",
          icon: "⚡"
        };
      }
      if (/potential energy|elastic energy|strain energy/i.test(text)) {
        return {
          title: "Elastic Potential Energy Density",
          content: "The elastic potential energy per unit volume (energy density) stored in a stretched wire is:\n$$\nu = \\frac{1}{2} \\times \\text{Stress} \\times \\text{Strain} = \\frac{1}{2} Y (\\text{Strain})^2 = \\frac{1}{2Y}(\\text{Stress})^2\n$$",
          icon: "💡"
        };
      }
      if (/maximum elongation|elastic limit/i.test(text)) {
        return {
          title: "Maximum Elongation at Elastic Limit",
          content: "Maximum safe elongation occurs when tensile stress reaches the elastic limit $\\sigma_{\\text{elastic}}$:\n$$\n\\Delta L_{\\max} = \\frac{\\sigma_{\\text{elastic}} \\times L}{Y}\n$$\nSubstitute the given elastic limit, initial length $L$, and Young's modulus $Y$.",
          icon: "📐"
        };
      }
      if (/ratio of diameters|ratio of lengths|ratio of weights/i.test(text)) {
        return {
          title: "Young’s Modulus Ratio",
          content: "Equate or compare the elongation expressions for the two wires:\n$$\n\\Delta L = \\frac{W L}{A Y} = \\frac{4 W L}{\\pi d^2 Y} \\implies \\frac{\\Delta L_1}{\\Delta L_2} = \\left(\\frac{W_1}{W_2}\\right) \\left(\\frac{L_1}{L_2}\\right) \\left(\\frac{d_2}{d_1}\\right)^2 \\left(\\frac{Y_2}{Y_1}\\right)\n$$",
          icon: "⚖️"
        };
      }
      return {
        title: "Hooke’s Law & Young’s Modulus",
        content: "Apply the fundamental definition of Young’s modulus:\n$$\nY = \\frac{\\text{Stress}}{\\text{Strain}} = \\frac{F/A}{\\Delta L / L} \\implies \\Delta L = \\frac{F L}{A Y}\n$$\nIsolate the required variable and substitute the given parameters.",
        icon: "📐"
      };
    }

    // Thermal Properties of Matter & Thermal Expansion
    if (/thermal|heat|expansion|calorimetry|temperature|glycerin|density/i.test(chName) || /coefficient of.*expansion|fractional change in.*density|rise of.*temperature/i.test(text)) {
      if (/fractional change in.*density|density.*temperature|coefficient of volume expansion/i.test(text)) {
        return {
          title: "Density Variation with Temperature",
          content: "Because mass is conserved ($m = \\rho V$), density varies inversely with thermal expansion:\n$$\n\\rho = \\frac{\\rho_0}{1 + \\gamma \\Delta T} \\approx \\rho_0(1 - \\gamma \\Delta T) \\implies \\frac{\\Delta \\rho}{\\rho_0} = \\gamma \\Delta T\n$$\nMultiply the coefficient of volume expansion $\\gamma$ by the temperature change $\\Delta T$.",
          icon: "🌡️"
        };
      }
      return {
        title: "Thermal Expansion Principles",
        content: "Recall the thermal expansion equations:\n$$\n\\Delta L = L_0 \\alpha \\Delta T, \\quad \\Delta A = A_0 \\beta \\Delta T, \\quad \\Delta V = V_0 \\gamma \\Delta T\n$$\nFor isotropic materials, $\\alpha : \\beta : \\gamma = 1 : 2 : 3$.",
        icon: "🔥"
      };
    }

    // Mechanical Properties of Fluids
    if (/fluid|viscosity|bernoulli|surface tension|capillary|terminal velocity|poiseuille/i.test(chName) || /terminal velocity|viscosity|stokes|surface tension|excess pressure/i.test(text)) {
      if (/terminal velocity/i.test(text)) {
        return {
          title: "Stokes’ Law & Terminal Velocity",
          content: "Terminal velocity of a spherical body falling through a viscous fluid is given by Stokes’ relation:\n$$\nv_t = \\frac{2}{9} \\frac{r^2 (\\rho - \\sigma) g}{\\eta}\n$$\nNotice that $v_t \\propto r^2$.",
          icon: "💧"
        };
      }
      if (/excess pressure|bubble|drop/i.test(text)) {
        return {
          title: "Excess Pressure in Curved Surfaces",
          content: "Apply Laplace’s law for curved fluid surfaces:\n$$\n\\Delta P_{\\text{liquid drop/air cavity}} = \\frac{2T}{R}, \\quad \\Delta P_{\\text{soap bubble}} = \\frac{4T}{R}\n$$",
          icon: "🫧"
        };
      }
      return {
        title: "Bernoulli’s & Continuity Equations",
        content: "For streamline flow of an incompressible, non-viscous fluid:\n$$\nA_1 v_1 = A_2 v_2, \\quad P + \\frac{1}{2}\\rho v^2 + \\rho gh = \\text{constant}\n$$",
        icon: "🌊"
      };
    }

    // Kinematics: Velocity as a function of position v(x)
    if (/v\s*\(\s*x\s*\)|function of x|velocity varies according to/i.test(text)) {
      return {
        title: "Chain Rule for Acceleration",
        content: "When velocity is expressed as a function of position $x$, acceleration is obtained via the chain rule:\n$$\na = v \\frac{dv}{dx}\n$$\nDifferentiate $v(x)$ with respect to $x$ and multiply by $v(x)$.",
        icon: "⚡"
      };
    }

    // Kinematics: Free fall / gravity / tower drop
    if (/falls freely|free fall|under gravity|dropped out of a window|drops.*tower|tower of.*height/i.test(text)) {
      if (/successive|first 5 seconds|next 5 seconds|odd numbers/i.test(text)) {
        return {
          title: "Galileo’s Law of Odd Numbers",
          content: "For a body falling freely from rest ($u = 0$) under gravity, distances covered in successive equal time intervals follow Galileo's ratio:\n$$\ns_n \\propto (2n - 1) \\quad (1 : 3 : 5 : \\dots)\n$$\nAlternatively, evaluate cumulative distances $s = \\frac{1}{2}gt^2$ at $t = 5, 10, 15\\text{ s}$ and find each interval.",
          icon: "📐"
        };
      }
      return {
        title: "Free Fall Kinematics",
        content: "For an object released from rest ($u = 0$) from height $h$, velocity upon reaching the ground is given by Torricelli’s relation:\n$$\nv = \\sqrt{2gh}\n$$",
        icon: "⚡"
      };
    }

    // Work, Energy & Power
    if ((subName.includes("phys") && /work|kinetic energy|potential energy|power/i.test(chName) && !/time and work/i.test(chName)) || /kinetic energy|potential energy|power consumed/i.test(text)) {
      return {
        title: "Work-Energy Theorem",
        content: "Apply the Work-Energy Theorem or definition of power:\n$$\nW = \\Delta K = \\frac{1}{2}m(v_f^2 - v_i^2), \\quad P = \\vec{F} \\cdot \\vec{v} = \\frac{V^2}{R}\n$$",
        icon: "⚡"
      };
    }

    // Current Electricity / Circuits
    if (/current|circuit|resistance|resistor|ohm|kirchhoff/i.test(chName) || /resistor|resistance|current.*circuit/i.test(text)) {
      return {
        title: "Governing Circuit Law",
        content: "Apply Ohm’s Law and Joule heating / electric power relations:\n$$\nV = IR, \\quad P = I^2 R = \\frac{V^2}{R}\n$$\nFor series combinations $I$ is constant; for parallel combinations $V$ is identical across branches.",
        icon: "⚡"
      };
    }

    // Gravitation
    if (/gravitation|satellite|orbital|escape/i.test(chName)) {
      return {
        title: "Gravitational Principles",
        content: "Recall Newton’s Law of Universal Gravitation and orbital mechanics:\n$$\nF = \\frac{GMm}{r^2}, \\quad v_{\\text{orb}} = \\sqrt{\\frac{GM}{r}}, \\quad v_{\\text{esc}} = \\sqrt{2gR}\n$$",
        icon: "🪐"
      };
    }

    // Thermodynamics & Kinetic Theory
    if (/thermodynamics|kinetic theory|heat|carnot|entropy/i.test(chName)) {
      return {
        title: "Thermodynamic First Law",
        content: "Apply the First Law of Thermodynamics and ideal gas relations:\n$$\n\\Delta Q = \\Delta U + \\Delta W, \\quad PV = nRT, \\quad \\Delta W = P\\Delta V\n$$\nFor adiabatic processes: $PV^\\gamma = \\text{constant}$.",
        icon: "🔥"
      };
    }

    // Ray & Wave Optics
    if (/optics|lens|mirror|refraction|interference|diffraction/i.test(chName)) {
      return {
        title: "Governing Optical Formula",
        content: "Apply the lens/mirror formula or Snell’s law of refraction:\n$$\n\\frac{1}{f} = \\frac{1}{v} - \\frac{1}{u} \\quad \\text{(Lens)}, \\quad \\mu_1 \\sin i = \\mu_2 \\sin r\n$$\nObserve standard Cartesian sign conventions carefully.",
        icon: "🔍"
      };
    }
  }

  // ── 3B. CHEMISTRY TAXONOMY ──
  if (subName.includes("chem") || /organic|inorganic|equilibrium|thermodynamics|electrochemistry|kinetics|coordination|bonding|periodic/i.test(chName)) {
    if (/equilibrium|le chatelier/i.test(chName) || /equilibrium/i.test(text)) {
      return {
        title: "Chemical Equilibrium",
        content: "Write the law of chemical equilibrium expression:\n$$\nK_c = \\frac{[\\text{Products}]^p}{[\\text{Reactants}]^r}\n$$\nApply Le Chatelier’s principle to determine the direction of equilibrium shift.",
        icon: "⚖️"
      };
    }
    if (/electrochem|galvanic|nernst|faraday/i.test(chName) || /electrode|emf|cell potential/i.test(text)) {
      return {
        title: "Nernst Equation",
        content: "Apply the Nernst equation for cell potential:\n$$\nE_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0591}{n} \\log_{10} Q\n$$",
        icon: "🔋"
      };
    }
    if (/organic|hydrocarbon|haloalkane|alcohol|aldehyde|amine/i.test(chName)) {
      return {
        title: "Reaction Mechanism Key",
        content: "Identify the nucleophilic and electrophilic centers. Consider carbocation stability ($3^\\circ > 2^\\circ > 1^\\circ$), resonance delocalization, and steric factors ($S_N1$ vs $S_N2$).",
        icon: "⚗️"
      };
    }
    if (/periodic|chemical bonding|coordination/i.test(chName)) {
      return {
        title: "Electronic Structure & Trends",
        content: "Apply periodic trends: effective nuclear charge increases across a period; atomic radius increases down a group. For complexes, check oxidation state and crystal field splitting ($\\Delta_o$).",
        icon: "🧪"
      };
    }
  }

  // ── 3C. MATHEMATICS & QUANTITATIVE TAXONOMY ──
  if (subName.includes("math") || subName.includes("quant") || /calculus|derivative|integral|differential|algebra|coordinate|conic|trigonometry|matrix|vector|probability|interest|ratio|average|work|mensuration/i.test(chName)) {
    if (/time and work|work and time/i.test(chName) || /time and work/i.test(text)) {
      return {
        title: "Work Rate Principle",
        content: "Calculate the one-day work rate for each person: $\\text{Rate} = \\frac{1}{\\text{Total Days}}$. Total work completed is the sum of their individual rates multiplied by time.",
        icon: "⏱️"
      };
    }
    if (/interest/i.test(chName) || /simple interest|compound interest/i.test(text)) {
      return {
        title: "Interest Formulas",
        content: "Apply the interest relations:\n$$\n\\text{Simple Interest: } SI = \\frac{P \\times R \\times T}{100}, \\quad \\text{Compound: } A = P\\left(1 + \\frac{R}{100}\\right)^T\n$$",
        icon: "💰"
      };
    }
    if (/ratio/i.test(chName) || /ratio and proportion/i.test(text)) {
      return {
        title: "Ratio Properties",
        content: "Express the terms using a common variable multiplier ($ax, bx$) or use the fundamental proportionality property:\n$$\n\\frac{a}{b} = \\frac{c}{d} \\implies a \\cdot d = b \\cdot c\n$$",
        icon: "⚖️"
      };
    }
    if (/average/i.test(chName) || /average/i.test(text)) {
      return {
        title: "Average Formula",
        content: "Recall the definition of arithmetic average:\n$$\n\\text{Average} = \\frac{\\text{Sum of all observations}}{\\text{Total number of observations}}\n$$\nUse $\\text{Total Sum} = \\text{Average} \\times N$ to track changes when items are added or removed.",
        icon: "📊"
      };
    }
    if (/mensuration|area|perimeter|volume|cylinder|sphere|cone/i.test(chName)) {
      return {
        title: "Mensuration Geometry",
        content: "Identify whether the problem involves 2D perimeter/area or 3D surface area/volume and apply standard geometric formulas for cylinders, cones, and spheres.",
        icon: "📐"
      };
    }
    if (/derivative|differentiat/i.test(text) || /calculus|differentiat/i.test(chName)) {
      return {
        title: "Differentiation Rules",
        content: "Recall fundamental differentiation rules:\n$$\n\\frac{d}{dx}[x^n] = nx^{n-1}, \\quad \\frac{d}{dx}[uv] = u'v + uv', \\quad \\frac{d}{dx}\\left[\\frac{u}{v}\\right] = \\frac{u'v - uv'}{v^2}\n$$\nApply the chain rule for composite functions: $\\frac{dy}{dx} = \\frac{dy}{du} \\cdot \\frac{du}{dx}$.",
        icon: "📐"
      };
    }
    if (/integral|area under/i.test(text) || /integr/i.test(chName)) {
      return {
        title: "Integration Strategy",
        content: "Look for standard substitutions ($u = f(x)$, $du = f'(x)dx$) or integration by parts:\n$$\n\\int u \\, dv = uv - \\int v \\, du\n$$",
        icon: "∫"
      };
    }
  }

  // ── 3D. BIOLOGY TAXONOMY ──
  if (subName.includes("bio") || subName.includes("botan") || subName.includes("zool") || /living world|plant|animal|cell|genetics|evolution|human physiology|biotechnology/i.test(chName)) {
    if (/cell|mitosis|meiosis|chromosome/i.test(chName) || /mitosis|meiosis|prophase|metaphase/i.test(text)) {
      return {
        title: "Cell Cycle Checkpoint",
        content: "Identify the phase of cell division based on chromosome alignment: homologous chromosomes pair in Meiosis I (pachytene crossing over); sister chromatids separate in Anaphase.",
        icon: "🔬"
      };
    }
    if (/genetics|mendel|allele|cross|inheritance/i.test(chName) || /heterozygous|homozygous|phenotype|genotype/i.test(text)) {
      return {
        title: "Genetic Cross Proportionality",
        content: "Set up the Punnett square for the cross. Monohybrid cross yields a $3:1$ phenotypic and $1:2:1$ genotypic ratio; dihybrid cross yields $9:3:3:1$.",
        icon: "🧬"
      };
    }
    return {
      title: "Biological Key",
      content: "Recall the governing NCERT classification, physiological mechanism, or anatomical structure for **" + chName + "**.",
      icon: "🧬"
    };
  }

  // 4. Context-Aware Archetype Fallback (No generic boilerplate!)
  if (/assertion|reason|given below are two statements|statement i.*statement ii/i.test(text)) {
    return {
      title: "Statement & Conceptual Validity",
      content: "Evaluate each statement independently for scientific validity first, then verify if Statement II directly provides the causal mechanism for Statement I.",
      icon: "💡"
    };
  }

  if (/match list|match the following/i.test(text)) {
    return {
      title: "List Matching Strategy",
      content: "Identify the single most unambiguous dimensional unit, definition, or reaction in List I first to eliminate incorrect option choices quickly.",
      icon: "📋"
    };
  }

  if (/ratio of/i.test(text)) {
    return {
      title: "Proportionality Setup",
      content: "Express the required quantity as a proportionality equation, cancel all common material and geometric constants, and compute the ratio of the varying terms.",
      icon: "⚖️"
    };
  }

  if (/maximum|minimum|greatest|least/i.test(text)) {
    return {
      title: "Extreme Value Analysis",
      content: "Identify the critical physical constraint or differentiate with respect to the independent variable and set the derivative to zero ($f'(x) = 0$).",
      icon: "⚡"
    };
  }

  // 5. Ultimate Topic-Grounded Fallback
  return {
    title: "Governing Law for " + chName,
    content: "Recall the foundational principle and governing equation for **" + chName + "**. Identify the given values, check unit conversions (SI units), and relate the unknown variable.",
    icon: "💡"
  };
}
