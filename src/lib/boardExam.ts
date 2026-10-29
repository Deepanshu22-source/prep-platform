/**
 * Helper to check if the target exam is a Board Examination (CBSE, ICSE, ISC, State Boards).
 * Board exams have a hybrid format with both Objective (MCQs) and Subjective (VSA/SA/LA) questions,
 * requiring physical pen-and-paper notebook practice and step-by-step marking rubrics.
 */
export function isBoardExam(examName: string = ""): boolean {
  if (!examName) return false;
  const upper = examName.toUpperCase();
  return (
    upper.includes("BOARD") ||
    upper.includes("CLASS 10") ||
    upper.includes("CLASS 12") ||
    upper.includes("CBSE") ||
    upper.includes("ICSE") ||
    upper.includes("ISC") ||
    upper.includes("10TH") ||
    upper.includes("12TH") ||
    upper.includes("MATRIC") ||
    upper.includes("INTERMEDIATE")
  );
}

export interface BoardRubricStep {
  stepNumber: number;
  description: string;
  marks: number;
  keywords?: string[];
}

export interface BoardValuePointsData {
  totalMarks: number;
  questionType: "VSA" | "SA" | "LA" | "CASE";
  valuePoints: BoardRubricStep[];
  topperModelAnswer?: string;
  topperCopyUrl?: string;
  commonMistakes?: string;
}

/**
 * Parses or generates structured CBSE Value Points from question.correctAnswer
 */
export function parseBoardRubric(correctAnswer: string, marks: number = 3): BoardValuePointsData {
  try {
    if (correctAnswer && correctAnswer.startsWith("{") && correctAnswer.includes("valuePoints")) {
      return JSON.parse(correctAnswer);
    }
  } catch {
    // Fall back to structured generation
  }

  // Fallback default rubric representation based on marks
  const stepCount = marks === 2 ? 2 : marks === 5 ? 4 : 3;
  const marksPerStep = Math.round((marks / stepCount) * 10) / 10;

  return {
    totalMarks: marks,
    questionType: marks <= 2 ? "VSA" : marks <= 3 ? "SA" : "LA",
    valuePoints: [
      {
        stepNumber: 1,
        description: "Principle, definition, or primary formula stated with appropriate variables defined.",
        marks: marksPerStep,
        keywords: ["formula", "principle", "law"]
      },
      {
        stepNumber: 2,
        description: "Accurate substitution of given parameters with mathematically sound intermediate steps.",
        marks: marksPerStep,
        keywords: ["substitution", "working", "derivation"]
      },
      {
        stepNumber: 3,
        description: "Final computed result highlighted with appropriate SI unit and significant figures.",
        marks: marks - (marksPerStep * 2),
        keywords: ["final answer", "unit", "conclusion"]
      }
    ],
    topperModelAnswer: correctAnswer || "Refer to NCERT standard solution and official CBSE Marking Scheme.",
    commonMistakes: "Omitting standard SI units or skipping the intermediate calculation steps."
  };
}
