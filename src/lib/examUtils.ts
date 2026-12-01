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

/**
 * Returns the authentic section sequence index for a subject in a given exam
 * so Full Mock questions are always grouped continuously subject-by-subject in official order.
 */
export function getOfficialSubjectOrderRank(
  examName: string = "",
  subjectName: string = ""
): number {
  const e = examName.toLowerCase();
  const s = subjectName.toLowerCase();

  // 1. JEE Main: Physics -> Chemistry -> Mathematics
  if (e.includes("jee")) {
    if (s.includes("phys")) return 1;
    if (s.includes("chem")) return 2;
    if (s.includes("math")) return 3;
    return 99;
  }

  // 2. NEET UG: Physics -> Chemistry -> Botany -> Zoology (or Biology)
  if (e.includes("neet")) {
    if (s.includes("phys")) return 1;
    if (s.includes("chem")) return 2;
    if (s.includes("botan")) return 3;
    if (s.includes("zool")) return 4;
    if (s.includes("bio")) return 5;
    return 99;
  }

  // 3. BITSAT: Physics -> Chemistry -> English -> Logical Reasoning -> Mathematics
  if (e.includes("bitsat")) {
    if (s.includes("phys")) return 1;
    if (s.includes("chem")) return 2;
    if (s.includes("eng")) return 3;
    if (s.includes("reason") || s.includes("logic")) return 4;
    if (s.includes("math")) return 5;
    return 99;
  }

  // 4. SSC Tier 2: Maths -> Reasoning -> English -> General Awareness -> Computer -> Stats/Finance
  if (e.includes("ssc") && (e.includes("tier 2") || e.includes("tier-2"))) {
    if (s.includes("math") || s.includes("quant")) return 1;
    if (s.includes("reason") || s.includes("intelligence")) return 2;
    if (s.includes("eng")) return 3;
    if (s.includes("aware") || s.includes("general knowledge")) return 4;
    if (s.includes("computer")) return 5;
    if (s.includes("stat")) return 6;
    if (s.includes("financ") || s.includes("econ")) return 7;
    return 99;
  }

  // 5. SSC Tier 1 / CPO / MTS / GD / Stenographer: Reasoning -> General Awareness -> Quant -> English -> Hindi
  if (
    e.includes("ssc") ||
    e.includes("mts") ||
    e.includes("gd") ||
    e.includes("chsl") ||
    e.includes("cpo") ||
    e.includes("stenographer")
  ) {
    if (s.includes("reason") || s.includes("intelligence")) return 1;
    if (s.includes("aware") || s.includes("knowledge") || s.includes("gs")) return 2;
    if (s.includes("quant") || s.includes("math") || s.includes("numerical") || s.includes("arith")) return 3;
    if (s.includes("eng")) return 4;
    if (s.includes("hindi") || s.includes("हिंदी")) return 5;
    return 99;
  }

  // 6. RRB PO / RRB Clerk Prelims: Reasoning -> Numerical/Quant
  if ((e.includes("rrb po") || e.includes("rrb clerk")) && e.includes("prelim")) {
    if (s.includes("reason")) return 1;
    if (s.includes("quant") || s.includes("numerical")) return 2;
    if (s.includes("eng")) return 3;
    return 99;
  }

  // 7. Banking Mains (IBPS/SBI/RBI/RRB PO/Clerk): Reasoning -> Quant/DI -> General/Banking Awareness -> English -> Computer
  if (
    (e.includes("ibps") || e.includes("sbi") || e.includes("rbi") || e.includes("rrb po") || e.includes("rrb clerk")) &&
    e.includes("main")
  ) {
    if (s.includes("reason")) return 1;
    if (s.includes("quant") || s.includes("numerical") || s.includes("data analysis")) return 2;
    if (s.includes("aware") || s.includes("economy") || s.includes("banking") || s.includes("knowledge")) return 3;
    if (s.includes("eng")) return 4;
    if (s.includes("computer")) return 5;
    return 99;
  }

  // 8. Banking Prelims (IBPS/SBI/RBI): English -> Quant/Numerical -> Reasoning
  if (
    e.includes("ibps") ||
    e.includes("sbi") ||
    e.includes("rbi") ||
    e.includes("clerk") ||
    /\bpo\b/.test(e)
  ) {
    if (s.includes("eng")) return 1;
    if (s.includes("quant") || s.includes("numerical")) return 2;
    if (s.includes("reason")) return 3;
    return 99;
  }

  // 9. Railway (RRB NTPC / Group D / ALP): Mathematics -> Reasoning -> General Science -> General Awareness
  if (e.includes("rrb") || e.includes("railway") || e.includes("ntpc") || e.includes("group d") || e.includes("alp")) {
    if (s.includes("math") || s.includes("quant") || s.includes("arith")) return 1;
    if (s.includes("reason") || s.includes("intelligence")) return 2;
    if (s.includes("science")) return 3;
    if (s.includes("aware") || s.includes("current")) return 4;
    return 99;
  }

  // 10. NDA GAT
  if (e.includes("nda")) {
    if (s.includes("eng")) return 1;
    if (s.includes("phys")) return 2;
    if (s.includes("chem")) return 3;
    if (s.includes("science")) return 4;
    if (s.includes("hist")) return 5;
    if (s.includes("geo")) return 6;
    if (s.includes("current")) return 7;
    return 99;
  }

  return 50;
}

/**
 * Compact mobile-friendly display label for official exam section tabs.
 */
export function getShortSectionName(subjectName: string = ""): string {
  const s = subjectName.trim();
  const l = s.toLowerCase();
  if (!s) return "Section";
  if (l.includes("intelligence") || l.includes("reasoning")) return "Reasoning";
  if (l.includes("quantitative") || l.includes("mathematical") || l.includes("numerical") || l.includes("data analysis")) return "Quant";
  if (l.includes("general science") || l === "science") return "Science";
  if (l.includes("financial") || l.includes("banking") || l.includes("aware") || l.includes("knowledge") || l.includes("current")) return "GK / GA";
  if (l.includes("english")) return "English";
  if (l.includes("hindi") || l.includes("हिंदी")) return "Hindi";
  if (l.includes("computer")) return "Computer";
  if (l.includes("statistic")) return "Statistics";
  if (l.includes("financ") || l.includes("econ")) return "Finance & Eco";
  return s.length > 18 ? `${s.slice(0, 16)}…` : s;
}

/**
 * Groups and sorts Full Mock / Custom Mock questions strictly into contiguous official subject sections:
 * 1) Official subject sequence per exam (e.g. Reasoning -> GA -> Quant -> English for SSC CGL; Physics -> Chem -> Maths for JEE)
 * 2) Section A MCQ before Section B Numerical / Subjective (or marks ascending for CBSE Boards)
 * 3) Shared reading comprehension / DI passages kept together sequentially
 * 4) Question number (if available) -> chapter -> deterministic id
 */
export function sortFullPaperQuestions<T extends Record<string, any>>(
  questions: T[],
  examName: string,
  isBoard: boolean = false
): T[] {
  if (!questions || questions.length <= 1) return questions;

  // Map each unique non-empty passage within a subject to its first-seen index so RC sets stay contiguous
  const passageGroupKey = (q: T) => {
    const subj = q.subject?.name || q.chapter?.subject?.name || "General";
    const p = typeof q.passage === "string" ? q.passage.trim().slice(0, 120) : "";
    return p ? `${subj}::${p}` : "";
  };

  return [...questions].sort((a, b) => {
    const subjA = a.subject?.name || a.chapter?.subject?.name || "General";
    const subjB = b.subject?.name || b.chapter?.subject?.name || "General";

    const rankA = getOfficialSubjectOrderRank(examName, subjA);
    const rankB = getOfficialSubjectOrderRank(examName, subjB);
    if (rankA !== rankB) return rankA - rankB;

    if (subjA !== subjB) return subjA.localeCompare(subjB);

    // Within same subject: keep board sections (1m -> 2m -> 3m -> 4m -> 5m) or JEE/Exam MCQ -> NUMERICAL
    const typeRank = (q: T) => (q.type === "MCQ" ? 0 : q.type === "NUMERICAL" ? 1 : 2);
    const tA = typeRank(a);
    const tB = typeRank(b);
    if (tA !== tB) return tA - tB;

    if (isBoard) {
      const mA = Number((a.aiExplanation as any)?.marks ?? a.marks ?? 99);
      const mB = Number((b.aiExplanation as any)?.marks ?? b.marks ?? 99);
      if (mA !== mB) return mA - mB;
    }

    const qNumA = (a.aiExplanation as any)?.qNum ?? (a.id?.match?.(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 99999);
    const qNumB = (b.aiExplanation as any)?.qNum ?? (b.id?.match?.(/_q(\d+)/i)?.[1] ? parseInt(RegExp.$1, 10) : 99999);
    if (qNumA !== qNumB) return qNumA - qNumB;

    // Keep passage-based questions adjacent inside the subject
    const pKeyA = passageGroupKey(a);
    const pKeyB = passageGroupKey(b);
    if (pKeyA !== pKeyB) {
      if (!pKeyA) return -1;
      if (!pKeyB) return 1;
      return pKeyA.localeCompare(pKeyB);
    }

    // Group neatly by chapter within subject so topics stay coherent, fallback deterministic id
    const chA = a.chapter?.name || "";
    const chB = b.chapter?.name || "";
    if (chA !== chB) return chA.localeCompare(chB);

    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}
