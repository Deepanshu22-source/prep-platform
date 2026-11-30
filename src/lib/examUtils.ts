export interface QuestionGradingData {
  type?: string;
  correctAnswer: string;
  optA?: string | null;
  optB?: string | null;
  optC?: string | null;
  optD?: string | null;
  optE?: string | null;
  optA_hi?: string | null;
  optB_hi?: string | null;
  optC_hi?: string | null;
  optD_hi?: string | null;
  optE_hi?: string | null;
}

export interface NormalizedKeyResult {
  label: string;
  letter: "A" | "B" | "C" | "D" | "E" | null;
  index: number | null;
  detail: string | null;
}

/**
 * Universal official key normalizer.
 * Properly maps letter keys ("A", "Option A", "(A)"), numeric keys ("1", "Option 1", "(1)"),
 * and raw option texts into canonical { label: "Option A", letter: "A", index: 0, detail: ... }.
 */
export function normalizeOfficialKey(
  rawAnswer: string | null | undefined,
  options: (string | null | undefined)[] = []
): NormalizedKeyResult {
  if (!rawAnswer || String(rawAnswer).trim() === "") {
    return { label: "", letter: null, index: null, detail: null };
  }

  const raw = String(rawAnswer).trim();

  // 1. Tagged or isolated letter/number (e.g. "A", "Option A", "(A)", "1", "Option 1", "(1)", "1.")
  const tagMatch = raw.match(/^(?:option|choice)?\s*[\(\[]?([A-E1-5])[\)\]\.]?$/i);
  if (tagMatch) {
    const char = tagMatch[1].toUpperCase();
    let idx = -1;
    let letter: "A" | "B" | "C" | "D" | "E" | null = null;
    if (["1", "2", "3", "4", "5"].includes(char)) {
      idx = parseInt(char, 10) - 1;
      letter = (["A", "B", "C", "D", "E"][idx] as any) || null;
    } else if (["A", "B", "C", "D", "E"].includes(char)) {
      letter = char as any;
      idx = ["A", "B", "C", "D", "E"].indexOf(char);
    }

    if (letter && idx >= 0) {
      const detail = options[idx] ? String(options[idx]).trim() : null;
      return {
        label: `Option ${letter}`,
        letter,
        index: idx,
        detail
      };
    }
  }

  // 2. Direct match against options array
  const strip = (s: string) =>
    s
      .replace(/<[^>]*>/g, "")
      .replace(/[\$\\ ]/g, "")
      .trim()
      .toLowerCase();

  const cleanRaw = strip(raw);
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    if (!opt) continue;
    const cleanOpt = strip(opt);
    if (opt.trim() === raw || (cleanOpt && cleanOpt === cleanRaw)) {
      const letter = (["A", "B", "C", "D", "E"][i] as any) || null;
      return {
        label: letter ? `Option ${letter}` : `Option ${i + 1}`,
        letter,
        index: i,
        detail: opt
      };
    }
  }

  // 3. Clean fallback for numerical or other raw answers
  const cleanFallback = raw.replace(/<[^>]*>/g, "").replace(/[\$]/g, "").trim();
  return {
    label: cleanFallback || raw,
    letter: null,
    index: null,
    detail: null
  };
}

/**
 * Robust Answer Correctness Evaluator
 * Supports:
 * - Numerical equality (floating/integer)
 * - Exact string match
 * - Case-insensitive match
 * - Letter keys ("A", "B", "C", "D", "E")
 * - NTA Official Numeric keys ("1", "2", "3", "4")
 * - Reversed comparisons (letter selected vs option text in answer key)
 * - Hindi translated options
 * - Formatted LaTeX / MathML / HTML-stripped equivalence
 */
export function evaluateAnswerCorrectness(
  question: QuestionGradingData,
  selectedOption: string | null | undefined
): boolean {
  if (!selectedOption || !question.correctAnswer) return false;

  const sel = String(selectedOption).trim();
  const ans = String(question.correctAnswer).trim();

  // 1. Numerical Comparison
  if (question.type === "NUMERICAL") {
    if (sel === ans) return true;
    const nSel = Number(sel);
    const nAns = Number(ans);
    return !isNaN(nSel) && !isNaN(nAns) && Math.abs(nSel - nAns) < 0.0001;
  }

  // Normalize potential prefixes (e.g. "Option A" -> "A", "Option 1" -> "A")
  const normAns = normalizeOfficialKey(ans);
  const normSel = normalizeOfficialKey(sel);
  if (normAns.letter && normSel.letter && normAns.letter === normSel.letter) {
    return true;
  }

  // 2. Direct exact or case-insensitive match
  if (sel === ans) return true;
  if (sel.toLowerCase() === ans.toLowerCase()) return true;

  // 3. Option text match against official letter key (A/B/C/D/E)
  const ansUpper = normAns.letter || ans.toUpperCase();
  const optA = (question.optA || "").trim();
  const optB = (question.optB || "").trim();
  const optC = (question.optC || "").trim();
  const optD = (question.optD || "").trim();
  const optE = (question.optE || "").trim();

  if (ansUpper === "A" && (sel === optA || sel.toLowerCase() === optA.toLowerCase())) return true;
  if (ansUpper === "B" && (sel === optB || sel.toLowerCase() === optB.toLowerCase())) return true;
  if (ansUpper === "C" && (sel === optC || sel.toLowerCase() === optC.toLowerCase())) return true;
  if (ansUpper === "D" && (sel === optD || sel.toLowerCase() === optD.toLowerCase())) return true;
  if (ansUpper === "E" && (sel === optE || sel.toLowerCase() === optE.toLowerCase())) return true;

  // 4. Option text match against official numeric key (1/2/3/4 - NTA standard format)
  if (ans === "1" && (sel === optA || sel.toLowerCase() === optA.toLowerCase())) return true;
  if (ans === "2" && (sel === optB || sel.toLowerCase() === optB.toLowerCase())) return true;
  if (ans === "3" && (sel === optC || sel.toLowerCase() === optC.toLowerCase())) return true;
  if (ans === "4" && (sel === optD || sel.toLowerCase() === optD.toLowerCase())) return true;

  // 5. Reverse: Selected option is a Letter ("A"/"B"/"C"/"D") and ans is the option text
  const selUpper = sel.toUpperCase();
  if (selUpper === "A" && (ans === optA || ans.toLowerCase() === optA.toLowerCase())) return true;
  if (selUpper === "B" && (ans === optB || ans.toLowerCase() === optB.toLowerCase())) return true;
  if (selUpper === "C" && (ans === optC || ans.toLowerCase() === optC.toLowerCase())) return true;
  if (selUpper === "D" && (ans === optD || ans.toLowerCase() === optD.toLowerCase())) return true;
  if (selUpper === "E" && (ans === optE || ans.toLowerCase() === optE.toLowerCase())) return true;

  // 6. Reverse: Selected option is a Number ("1"/"2"/"3"/"4") and ans is the option text
  if (sel === "1" && (ans === optA || ans.toLowerCase() === optA.toLowerCase())) return true;
  if (sel === "2" && (ans === optB || ans.toLowerCase() === optB.toLowerCase())) return true;
  if (sel === "3" && (ans === optC || ans.toLowerCase() === optC.toLowerCase())) return true;
  if (sel === "4" && (ans === optD || ans.toLowerCase() === optD.toLowerCase())) return true;

  // 7. Hindi option variants
  const optA_hi = (question.optA_hi || "").trim();
  const optB_hi = (question.optB_hi || "").trim();
  const optC_hi = (question.optC_hi || "").trim();
  const optD_hi = (question.optD_hi || "").trim();
  const optE_hi = (question.optE_hi || "").trim();

  if (optA_hi && (sel === optA_hi || ans === optA_hi)) {
    if (ansUpper === "A" || ans === "1" || sel === optA || sel === optA_hi) return true;
  }
  if (optB_hi && (sel === optB_hi || ans === optB_hi)) {
    if (ansUpper === "B" || ans === "2" || sel === optB || sel === optB_hi) return true;
  }
  if (optC_hi && (sel === optC_hi || ans === optC_hi)) {
    if (ansUpper === "C" || ans === "3" || sel === optC || sel === optC_hi) return true;
  }
  if (optD_hi && (sel === optD_hi || ans === optD_hi)) {
    if (ansUpper === "D" || ans === "4" || sel === optD || sel === optD_hi) return true;
  }
  if (optE_hi && (sel === optE_hi || ans === optE_hi)) {
    if (ansUpper === "E" || sel === optE || sel === optE_hi) return true;
  }

  // 8. Normalized text comparison (stripping HTML tags, MathML, and LaTeX formatting)
  const stripFormatting = (str: string) =>
    str
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\$/g, "")
      .replace(/\\mathrm\{([^}]*)\}/g, "$1")
      .replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\mathbf\{([^}]*)\}/g, "$1")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const cleanSel = stripFormatting(sel);
  const cleanAns = stripFormatting(ans);

  if (cleanSel && cleanAns && cleanSel === cleanAns) return true;

  if (ansUpper === "A" && cleanSel === stripFormatting(optA)) return true;
  if (ansUpper === "B" && cleanSel === stripFormatting(optB)) return true;
  if (ansUpper === "C" && cleanSel === stripFormatting(optC)) return true;
  if (ansUpper === "D" && cleanSel === stripFormatting(optD)) return true;
  if (ansUpper === "E" && cleanSel === stripFormatting(optE)) return true;

  if (ans === "1" && cleanSel === stripFormatting(optA)) return true;
  if (ans === "2" && cleanSel === stripFormatting(optB)) return true;
  if (ans === "3" && cleanSel === stripFormatting(optC)) return true;
  if (ans === "4" && cleanSel === stripFormatting(optD)) return true;

  return false;
}

/**
 * Cleans official raw shift strings:
 * - Removes timing like (5:00 PM - 6:00 PM) or (09:00 AM - 10:00 AM)
 * - Eliminates duplicate shift words like "Shift 3 • 14 Sept 2025 • Shift 3"
 * - Returns clean, standard format e.g. "14 Sept Shift 3" or "21 January Shift 1"
 */
export function cleanShiftLabel(rawShift?: string | null, year?: number | string): string {
  if (!rawShift || rawShift === "null" || rawShift.trim() === "") return "";

  // 1. Strip time ranges like (5:00 PM - 6:00 PM), (09:00 AM - 10:00 AM), (11:45 AM - 12:45 PM)
  let s = rawShift
    .replace(/\s*\([0-9]{1,2}(?::[0-9]{2})?\s*(?:AM|PM|am|pm)\s*-\s*[0-9]{1,2}(?::[0-9]{2})?\s*(?:AM|PM|am|pm)\)/gi, "")
    .replace(/\s*\([0-9]{1,2}(?::[0-9]{2})?\s*(?:to|-)\s*[0-9]{1,2}(?::[0-9]{2})?\s*(?:AM|PM|am|pm)\)/gi, "")
    .trim();

  // For CBSE / Board paper codes like "65-1-1 (Set 1, Subset 1)" or "65/1/1"
  if (/^\d{2}[-/]/.test(s) || /\bSet\s*\d+\b/i.test(s)) {
    return s.replace(/(\d{2})-(\d+)-(\d+)/g, "$1/$2/$3");
  }

  // 2. Split bullet separated parts
  const parts = s.split(/•|·|-/).map((p) => p.trim()).filter(Boolean);

  let shiftName = "";
  let dateStr = "";

  for (const part of parts) {
    if (/^Shift\s*\d+/i.test(part)) {
      if (!shiftName) shiftName = part;
    } else if (/[0-9]{1,2}\s+[A-Za-z]+(?:\s+[0-9]{4})?/.test(part) || /[A-Za-z]+\s+[0-9]{1,2}/.test(part)) {
      dateStr = part;
    } else if (!shiftName && /Shift/i.test(part)) {
      shiftName = part;
    }
  }

  // Remove redundant year from dateStr if year is already provided separately
  if (year && dateStr) {
    dateStr = dateStr.replace(new RegExp(`\\b${year}\\b`, "g"), "").trim();
  }

  let finalShift = "";
  if (dateStr && shiftName) {
    finalShift = `${dateStr} ${shiftName}`;
  } else {
    finalShift = dateStr || shiftName || s;
  }

  // Deduplicate any repeated "Shift X" if still present
  finalShift = finalShift.replace(/Shift\s*(\d+).*Shift\s*\1/i, "Shift $1");
  return finalShift.replace(/\s+/g, " ").trim();
}

/**
 * Formats full exam metadata line matching MARKS App:
 * e.g. "SSC CGL (Tier 1) 2025 (14 Sept Shift 3)"
 * or "JEE Main 2026 (21 January Shift 1)"
 */
export function formatExamShiftMetadata(
  examName?: string,
  year?: number | string,
  rawShift?: string | null
): string {
  const cleanShift = cleanShiftLabel(rawShift, year);
  const exam = examName || "";
  const y = year ? String(year) : "";

  if (cleanShift) {
    if (y && exam) return `${exam} ${y} (${cleanShift})`;
    if (exam) return `${exam} (${cleanShift})`;
    return cleanShift;
  }

  if (y && exam) return `${exam} ${y}`;
  return exam || y || "";
}
