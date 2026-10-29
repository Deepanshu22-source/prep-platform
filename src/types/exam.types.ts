/**
 * ============================================================================
 * FILE: src/types/exam.types.ts
 * PURPOSE: This file defines the exact structure of our Data. 
 * By defining these "Types" clearly, any future developer will know exactly 
 * what a "Question" looks like in our database and how the Jev.ai tags work.
 * ============================================================================
 */

// We define the allowed difficulties so a developer cannot accidentally type "SuperHard"
export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export interface QuestionOption {
  id: string; // e.g., "A", "B", "C", "D"
  text: string; // The actual text of the option (e.g., "Velocity")
  isCorrect: boolean; // Tells the system if this is the right answer
}

export interface Question {
  // Database ID for tracking
  id: string; 
  
  // The actual question text, allowing LaTeX math formatting
  rawQuestionText: string; 
  
  // Array of 4 options
  options: QuestionOption[]; 
  
  // AI-Generated Tags from Jev.ai (Used for Analytics)
  subjectTag: string; // e.g., "Physics"
  chapterTag: string; // e.g., "Thermodynamics"
  difficultyTag: DifficultyLevel; 
  
  // Step-by-step solution shown after the student submits
  detailedExplanationText: string; 
}

export interface StudentTestAttempt {
  studentId: string;
  testStartTime: Date;
  totalScore: number;
  // We track exactly which questions they skipped or got wrong for deep analytics
  questionResponses: {
    questionId: string;
    selectedOptionId: string | null; // null if they skipped it
    timeSpentInSeconds: number; // For speed analytics
  }[];
}
