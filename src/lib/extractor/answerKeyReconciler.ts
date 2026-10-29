import { ExtractedQuestionItem } from "./tcsIonParser";

export interface MasterAnswerKeyMapping {
  series?: "A" | "B" | "C" | "D" | string;
  answers: Record<string, string>; // Maps "1" -> "A", "2" -> "C", "25" -> "42" (for numerical)
}

/**
 * Parses raw text from an official Commission Answer Key PDF or text dump
 * Handles patterns:
 * 1. "1. (A)  2. (C)  3. (B)"
 * 2. "1-A, 2-B, 3-C"
 * 3. Tabular: "Q.No | Answer"
 * 4. Multi-series columns: "QNo | Ser A | Ser B | Ser C | Ser D"
 */
export function parseOfficialAnswerKeyText(rawText: string, targetSeries?: string): MasterAnswerKeyMapping {
  const answers: Record<string, string> = {};

  if (!rawText || !rawText.trim()) {
    return { series: targetSeries || "A", answers };
  }

  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.toLowerCase().startsWith("q.no") || trimmed.toLowerCase().startsWith("question")) {
      continue;
    }

    // Pattern 1: Multi-column series table: e.g. "1   A   C   B   D"
    const seriesColMatch = trimmed.match(/^(\d{1,3})\s+([A-D0-9\.\-]+)\s+([A-D0-9\.\-]+)\s+([A-D0-9\.\-]+)\s+([A-D0-9\.\-]+)$/i);
    if (seriesColMatch) {
      const qNum = seriesColMatch[1];
      const seriesIndex = targetSeries === "B" ? 3 : targetSeries === "C" ? 4 : targetSeries === "D" ? 5 : 2;
      answers[qNum] = seriesColMatch[seriesIndex].toUpperCase();
      continue;
    }

    // Pattern 2: Inline pairs like "1. A", "1(B)", "1 - C", "1: D", "25: 42.5"
    const pairMatches = trimmed.matchAll(/(\d{1,3})[\s\.\:\-\)\(]+([A-D0-9\.\-]+)/gi);
    for (const match of pairMatches) {
      const qNum = match[1];
      const ans = match[2].trim().toUpperCase();
      if (ans) {
        answers[qNum] = ans;
      }
    }
  }

  return {
    series: targetSeries || "A",
    answers
  };
}

/**
 * Reconciles parsed questions with official commission answer keys.
 * Enforces the rule: Zero hallucinated / guessed answers.
 */
export function reconcileQuestionsWithOfficialKey(
  questions: ExtractedQuestionItem[],
  answerKeyOrText: MasterAnswerKeyMapping | string,
  targetSeries?: string
): {
  reconciledCount: number;
  unresolvedCount: number;
  questions: ExtractedQuestionItem[];
} {
  const answerKey: MasterAnswerKeyMapping =
    typeof answerKeyOrText === "string"
      ? parseOfficialAnswerKeyText(answerKeyOrText, targetSeries)
      : answerKeyOrText;

  let reconciledCount = 0;
  let unresolvedCount = 0;

  const updatedQuestions = questions.map((q, idx) => {
    const qNum = String(q.questionNumber || idx + 1);
    const officialAnswer =
      answerKey?.answers?.[qNum] ||
      (q.questionId ? answerKey?.answers?.[q.questionId] : undefined);

    if (officialAnswer) {
      reconciledCount++;
      return {
        ...q,
        correctAnswer: officialAnswer,
        isFlagged: false,
        flagReason: undefined,
        metadata: {
          ...(q.metadata || {}),
          officialKeyApplied: true,
          officialKeySeries: answerKey.series
        }
      };
    } else if (!q.correctAnswer || q.correctAnswer === "UNRESOLVED") {
      unresolvedCount++;
      return {
        ...q,
        correctAnswer: "UNRESOLVED",
        isFlagged: true,
        flagReason: "Official answer key entry missing for this question number"
      };
    }

    return q;
  });

  return {
    reconciledCount,
    unresolvedCount,
    questions: updatedQuestions
  };
}
