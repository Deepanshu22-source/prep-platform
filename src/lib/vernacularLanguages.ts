export type PracticeLanguageCode =
  | "en"
  | "hi"
  | "hinglish"
  | "ta"
  | "te"
  | "bn"
  | "mr"
  | "gu"
  | "kn"
  | "ml"
  | "pa"
  | "or";

export interface VernacularLanguageMeta {
  code: PracticeLanguageCode;
  englishName: string;
  nativeName: string;
  shortLabel: string;
  speechLocale: string;
  geminiPromptInstruction: string;
}

export const PRACTICE_LANGUAGE_STORAGE_KEY = "pp_practice_lang_v1";

export const VERNACULAR_LANGUAGES: VernacularLanguageMeta[] = [
  {
    code: "en",
    englishName: "English",
    nativeName: "English",
    shortLabel: "EN",
    speechLocale: "en-IN",
    geminiPromptInstruction: "Respond in crisp, clear Indian competitive-exam English.",
  },
  {
    code: "hi",
    englishName: "Hindi",
    nativeName: "हिंदी",
    shortLabel: "हिं",
    speechLocale: "hi-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Hindi using Devanagari script (हिंदी). Keep technical terms understandable and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "hinglish",
    englishName: "Hinglish",
    nativeName: "Hinglish",
    shortLabel: "Hing",
    speechLocale: "en-IN",
    geminiPromptInstruction:
      "Respond in natural conversational Hinglish (Hindi + English written in Roman script, just like top Indian coaching faculty).",
  },
  {
    code: "ta",
    englishName: "Tamil",
    nativeName: "தமிழ்",
    shortLabel: "தமிழ்",
    speechLocale: "ta-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Tamil (தமிழ் script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "te",
    englishName: "Telugu",
    nativeName: "తెలుగు",
    shortLabel: "తెలుగు",
    speechLocale: "te-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Telugu (తెలుగు script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "bn",
    englishName: "Bengali",
    nativeName: "বাংলা",
    shortLabel: "বাংলা",
    speechLocale: "bn-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Bengali (বাংলা script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "mr",
    englishName: "Marathi",
    nativeName: "मराठी",
    shortLabel: "मरा",
    speechLocale: "mr-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Marathi (मराठी Devanagari script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "gu",
    englishName: "Gujarati",
    nativeName: "ગુજરાતી",
    shortLabel: "ગુજ",
    speechLocale: "gu-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Gujarati (ગુજરાતી script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "kn",
    englishName: "Kannada",
    nativeName: "ಕನ್ನಡ",
    shortLabel: "ಕನ್ನ",
    speechLocale: "kn-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Kannada (ಕನ್ನಡ script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "ml",
    englishName: "Malayalam",
    nativeName: "മലയാളം",
    shortLabel: "മല",
    speechLocale: "ml-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Malayalam (മലയാളം script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "pa",
    englishName: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    shortLabel: "ਪੰਜਾ",
    speechLocale: "pa-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Punjabi (Gurmukhi script ਪੰਜਾਬੀ). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
  {
    code: "or",
    englishName: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    shortLabel: "ଓଡ଼ି",
    speechLocale: "or-IN",
    geminiPromptInstruction:
      "Respond in clear, natural, student-friendly Odia (ଓଡ଼ିଆ script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) intact.",
  },
];

export function isValidPracticeLanguage(code?: string | null): code is PracticeLanguageCode {
  if (!code) return false;
  return VERNACULAR_LANGUAGES.some((l) => l.code === code);
}

export function getVernacularLanguageMeta(code?: string | null): VernacularLanguageMeta {
  return VERNACULAR_LANGUAGES.find((l) => l.code === code) || VERNACULAR_LANGUAGES[0];
}
