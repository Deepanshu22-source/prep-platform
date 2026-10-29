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

  // 2. Direct exact or case-insensitive match
  if (sel === ans) return true;
  if (sel.toLowerCase() === ans.toLowerCase()) return true;

  // 3. Option text match against official letter key (A/B/C/D/E)
  const ansUpper = ans.toUpperCase();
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
