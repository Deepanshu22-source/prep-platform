export type TutorLanguage =
  | "English"
  | "Hindi"
  | "Hinglish"
  | "Bhojpuri"
  | "Awadhi"
  | "Urdu"
  | "Marathi"
  | "Bengali"
  | "Tamil"
  | "Telugu"
  | "Gujarati"
  | "Kannada"
  | "Malayalam"
  | "Odia"
  | "Punjabi";

export interface IndicLanguageConfig {
  id: TutorLanguage;
  shortLabel: string;
  fullLabel: string;
  nativeName: string;
  sarvamCode: string;
  webSpeechLang: string;
  sttMode: "transcribe" | "codemix";
  isDialect: boolean;
  placeholder: string;
  listeningLabel: string;
  transcribingLabel: string;
  llmRule: string;
}

export const INDIC_LANGUAGES: IndicLanguageConfig[] = [
  {
    id: "English",
    shortLabel: "EN",
    fullLabel: "English",
    nativeName: "English",
    sarvamCode: "en-IN",
    webSpeechLang: "en-IN",
    sttMode: "transcribe",
    isDialect: false,
    placeholder: "Ask any topic, PYQ doubt, or tap mic...",
    listeningLabel: "Listening in Indian English...",
    transcribingLabel: "Solving your exam doubt...",
    llmRule:
      "LANGUAGE RULE: Respond in crisp, clear, encouraging Indian competitive-exam English. Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) clean.",
  },
  {
    id: "Hindi",
    shortLabel: "हिं",
    fullLabel: "हिंदी",
    nativeName: "हिंदी",
    sarvamCode: "hi-IN",
    webSpeechLang: "hi-IN",
    sttMode: "transcribe",
    isDialect: false,
    placeholder: "कोई भी टॉपिक या PYQ डाउट पूछें...",
    listeningLabel: "हिंदी में सुन रहे हैं...",
    transcribingLabel: "आपका सवाल समझकर हल कर रहे हैं...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Hindi (Devanagari script). Keep option letters (A/B/C/D) and LaTeX math ($...$ / $$...$$) in standard notation.",
  },
  {
    id: "Hinglish",
    shortLabel: "Hinglish",
    fullLabel: "Hinglish",
    nativeName: "Hinglish",
    sarvamCode: "hi-IN",
    webSpeechLang: "en-IN",
    sttMode: "codemix",
    isDialect: false,
    placeholder: "Koi bhi topic ya PYQ doubt pucho...",
    listeningLabel: "Hinglish mein sun rahe hain...",
    transcribingLabel: "Doubt samajh kar solve kar rahe hain...",
    llmRule:
      "LANGUAGE RULE: Respond in natural Hinglish (Hindi + English in Roman script, like top Indian exam faculty). Keep math in clean LaTeX.",
  },
  {
    id: "Bhojpuri",
    shortLabel: "भोजपुरी",
    fullLabel: "भोजपुरी (Purvanchal)",
    nativeName: "भोजपुरी",
    sarvamCode: "hi-IN",
    webSpeechLang: "hi-IN",
    sttMode: "codemix",
    isDialect: true,
    placeholder: "कवनो टॉपिक बा या PYQ सवाल पूछीं...",
    listeningLabel: "भोजपुरी में सुनत बानी...",
    transcribingLabel: "रउआ के सवाल बुझ के हल करत बानी...",
    llmRule:
      "LANGUAGE RULE: Respond in authentic, warm, respectful Purvanchal Bhojpuri (Devanagari script — e.g., 'रउआ देखीं ई सवाल में का कहल गइल बा', 'सबसे पहिले समझीं', 'एहसे सीधा उत्तर मिली', 'एकदम आसान ट्रिक बा', 'ध्यान दीं निगेटिव मार्किंग से बचे के बा'). Do NOT revert to standard Khari Boli Hindi sentences like 'हमें दिया गया है' or 'इसलिए उत्तर है'; consistently use natural Bhojpuri verb endings ('बा', 'बानी', 'गइल', 'कइल जाव', 'मिली', 'हो जाला') while keeping standard English exam terms in parentheses where helpful, option letters (A/B/C/D), and LaTeX math ($...$ / $$...$$) 100% accurate.",
  },
  {
    id: "Awadhi",
    shortLabel: "अवधी",
    fullLabel: "अवधी (Awadh)",
    nativeName: "अवधी",
    sarvamCode: "hi-IN",
    webSpeechLang: "hi-IN",
    sttMode: "codemix",
    isDialect: true,
    placeholder: "कउनो टॉपिक या PYQ सवाल पूछ लेईं...",
    listeningLabel: "अवधी मा सुनत हन...",
    transcribingLabel: "तोहार सवाल समुझ के हल करत हन...",
    llmRule:
      "LANGUAGE RULE: Respond in authentic, warm, respectful Central Uttar Pradesh Awadhi (Devanagari script — Lucknow/Ayodhya/Fatehpur/Pratapgarh Awadhi, e.g., 'देखीं भइया एह सवाल मा का कहिस हवै', 'सबसे पहिले समुझ लेईं', 'एह बरे सीधा उत्तर निकरि आई', 'एकदम सरल ट्रिक हवै', 'निगेटिव मार्किंग से बचै का हवै'). Do NOT revert to standard Khari Boli Hindi ('हमें दिया गया है') or Bhojpuri ('बा/बानी'); consistently use natural Awadhi markers and verb endings ('हवै', 'अहइ', 'बाटे', 'मा', 'कहिस', 'पूछिस', 'लेईं', 'कउनो', 'एह बरे') while keeping standard English exam terms in parentheses where helpful, option letters (A/B/C/D), and LaTeX math ($...$ / $$...$$) 100% accurate.",
  },
  {
    id: "Urdu",
    shortLabel: "اردو",
    fullLabel: "اردو (Urdu)",
    nativeName: "اردو",
    sarvamCode: "ur-IN",
    webSpeechLang: "ur-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "کوئی بھی ٹاپک یا PYQ سوال پوچھیں...",
    listeningLabel: "اردو میں سن رہے ہیں...",
    transcribingLabel: "آپ کا سوال سمجھ کر حل کر رہے ہیں...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, natural, student-friendly Indian Urdu written in Perso-Arabic script (اردو — e.g., 'آئیے اس سوال کو قدم بہ قدم سمجھتے ہیں', 'سب سے آسان شارٹ کٹ یہ ہے', 'اس لیے صحیح جواب آپشن B ہے'). Keep standard Western numerals (0-9), option letters (A, B, C, D), helpful English exam acronyms in parentheses, and LaTeX math ($...$ / $$...$$) 100% intact.",
  },
  {
    id: "Marathi",
    shortLabel: "मराठी",
    fullLabel: "मराठी (Marathi)",
    nativeName: "मराठी",
    sarvamCode: "mr-IN",
    webSpeechLang: "mr-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "कोणताही विषय किंवा PYQ शंका विचारा...",
    listeningLabel: "मराठीत ऐकत आहे...",
    transcribingLabel: "तुमचा प्रश्न समजून सोडवत आहे...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, natural student-friendly Marathi (Devanagari script). Keep standard English competitive-exam acronyms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Bengali",
    shortLabel: "বাংলা",
    fullLabel: "বাংলা (Bengali)",
    nativeName: "বাংলা",
    sarvamCode: "bn-IN",
    webSpeechLang: "bn-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "যেকোনো টপিক বা PYQ প্রশ্ন জিজ্ঞাসা করুন...",
    listeningLabel: "বাংলায় শুনছি...",
    transcribingLabel: "আপনার প্রশ্নটি সমাধান করা হচ্ছে...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, encouraging Bengali (বাংলা script) tailored for competitive exam aspirants. Keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Tamil",
    shortLabel: "தமிழ்",
    fullLabel: "தமிழ் (Tamil)",
    nativeName: "தமிழ்",
    sarvamCode: "ta-IN",
    webSpeechLang: "ta-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "எந்தவொரு பாட சந்தேகத்தையும் PYQ கேள்வியையும் கேளுங்கள்...",
    listeningLabel: "தமிழில் கேட்கிறது...",
    transcribingLabel: "உங்கள் கேள்விக்குத் தீர்வு காணப்படுகிறது...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Tamil (தமிழ் script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses when useful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Telugu",
    shortLabel: "తెలుగు",
    fullLabel: "తెలుగు (Telugu)",
    nativeName: "తెలుగు",
    sarvamCode: "te-IN",
    webSpeechLang: "te-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "ఏదైనా టాపిక్ లేదా PYQ సందేహాన్ని అడగండి...",
    listeningLabel: "తెలుగులో వింటున్నాను...",
    transcribingLabel: "మీ ప్రశ్నను విశ్లేషించి పరిష్కరిస్తున్నాము...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Telugu (తెలుగు script) tailored for AP/Telangana & central competitive exam aspirants. Keep standard English exam terms in parentheses when useful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Gujarati",
    shortLabel: "ગુજરાતી",
    fullLabel: "ગુજરાતી (Gujarati)",
    nativeName: "ગુજરાતી",
    sarvamCode: "gu-IN",
    webSpeechLang: "gu-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "કોઈપણ ટોપિક કે PYQ પ્રશ્ન પૂછો...",
    listeningLabel: "ગુજરાતીમાં સાંભળી રહ્યા છીએ...",
    transcribingLabel: "તમારા પ્રશ્નનો ઉકેલ તૈયાર થઈ રહ્યો છે...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, encouraging Gujarati (ગુજરાતી script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Kannada",
    shortLabel: "ಕನ್ನಡ",
    fullLabel: "ಕನ್ನಡ (Kannada)",
    nativeName: "ಕನ್ನಡ",
    sarvamCode: "kn-IN",
    webSpeechLang: "kn-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "ಯಾವುದೇ ವಿಷಯ ಅಥವಾ PYQ ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಿ...",
    listeningLabel: "ಕನ್ನಡದಲ್ಲಿ ಆಲಿಸಲಾಗುತ್ತಿದೆ...",
    transcribingLabel: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಪರಿಹರಿಸಲಾಗುತ್ತಿದೆ...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Kannada (ಕನ್ನಡ script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Malayalam",
    shortLabel: "മലയാളം",
    fullLabel: "മലയാളം (Malayalam)",
    nativeName: "മലയാളം",
    sarvamCode: "ml-IN",
    webSpeechLang: "ml-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "ഏത് വിഷയവും അല്ലെങ്കിൽ PYQ സംശയവും ചോദിക്കൂ...",
    listeningLabel: "മലയാളത്തിൽ കേൾക്കുന്നു...",
    transcribingLabel: "നിങ്ങളുടെ ചോദ്യം പരിഹരിക്കുന്നു...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Malayalam (മലയാളം script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Odia",
    shortLabel: "ଓଡ଼ିଆ",
    fullLabel: "ଓଡ଼ିଆ (Odia)",
    nativeName: "ଓଡ଼ିଆ",
    sarvamCode: "od-IN",
    webSpeechLang: "or-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "ଯେକୌଣସି ବିଷୟ ବା PYQ ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ...",
    listeningLabel: "ଓଡ଼ିଆରେ ଶୁଣୁଛୁ...",
    transcribingLabel: "ଆପଣଙ୍କ ପ୍ରଶ୍ନର ସମାଧାନ କରାଯାଉଛି...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, encouraging Odia (ଓଡ଼ିଆ script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
  {
    id: "Punjabi",
    shortLabel: "ਪੰਜਾਬੀ",
    fullLabel: "ਪੰਜਾਬੀ (Punjabi)",
    nativeName: "ਪੰਜਾਬੀ",
    sarvamCode: "pa-IN",
    webSpeechLang: "pa-IN",
    sttMode: "transcribe",
    isDialect: true,
    placeholder: "ਕੋਈ ਵੀ ਵਿਸ਼ਾ ਜਾਂ PYQ ਸਵਾਲ ਪੁੱਛੋ...",
    listeningLabel: "ਪੰਜਾਬੀ ਵਿੱਚ ਸੁਣ ਰਹੇ ਹਾਂ...",
    transcribingLabel: "ਤੁਹਾਡੇ ਸਵਾਲ ਦਾ ਹੱਲ ਕੀਤਾ ਜਾ ਰਿਹਾ ਹੈ...",
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Punjabi (Gurmukhi ਪੰਜਾਬੀ script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses where helpful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
];

export const PRIMARY_TUTOR_LANGUAGES = INDIC_LANGUAGES.filter((l) => !l.isDialect);
export const DIALECT_TUTOR_LANGUAGES = INDIC_LANGUAGES.filter((l) => l.isDialect);

export function getSavedTutorLanguage(): TutorLanguage {
  if (typeof window === "undefined") return "English";
  try {
    return normalizeTutorLanguage(localStorage.getItem("pp_ai_lang"));
  } catch {
    return "English";
  }
}

export function setSavedTutorLanguage(lang: TutorLanguage): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("pp_ai_lang", lang);
  } catch {}
}

const SHORT_LANG_CODE_ALIASES: Record<string, TutorLanguage> = {
  en: "English",
  eng: "English",
  hi: "Hindi",
  hin: "Hindi",
  hinglish: "Hinglish",
  bho: "Bhojpuri",
  awa: "Awadhi",
  ur: "Urdu",
  urd: "Urdu",
  mr: "Marathi",
  mar: "Marathi",
  bn: "Bengali",
  ben: "Bengali",
  ta: "Tamil",
  tam: "Tamil",
  te: "Telugu",
  tel: "Telugu",
  gu: "Gujarati",
  guj: "Gujarati",
  kn: "Kannada",
  kan: "Kannada",
  ml: "Malayalam",
  mal: "Malayalam",
  or: "Odia",
  od: "Odia",
  ori: "Odia",
  pa: "Punjabi",
  pan: "Punjabi",
};

export function normalizeTutorLanguage(raw?: string | null): TutorLanguage {
  if (!raw) return "English";
  const cleaned = raw.trim().toLowerCase();
  if (SHORT_LANG_CODE_ALIASES[cleaned]) {
    return SHORT_LANG_CODE_ALIASES[cleaned];
  }
  const basePrefix = cleaned.split(/[-_]/)[0];
  const match = INDIC_LANGUAGES.find(
    (l) =>
      l.id.toLowerCase() === cleaned ||
      l.shortLabel.toLowerCase() === cleaned ||
      l.nativeName.toLowerCase() === cleaned ||
      l.sarvamCode.toLowerCase() === cleaned ||
      l.webSpeechLang.toLowerCase() === cleaned
  );
  if (match) return match.id;
  if (basePrefix && SHORT_LANG_CODE_ALIASES[basePrefix]) {
    return SHORT_LANG_CODE_ALIASES[basePrefix];
  }
  return "English";
}

export function getLanguageConfig(lang?: string | null): IndicLanguageConfig {
  const normalized = normalizeTutorLanguage(lang);
  return INDIC_LANGUAGES.find((l) => l.id === normalized) || INDIC_LANGUAGES[0];
}

export function buildLanguageRule(lang?: string | null): string {
  return getLanguageConfig(lang).llmRule;
}

const EXPLICIT_LANG_INTENT_RULES: Array<{
  lang: TutorLanguage;
  regex: RegExp;
}> = [
  {
    lang: "Bhojpuri",
    regex:
      /\b(in\s+bhojpuri|bhojpuri\s+mein|bhojpuri\s+me|speak\s+bhojpuri)\b|भोजपुरी\s*में|भोजपुरी\s*मे/i,
  },
  {
    lang: "Awadhi",
    regex:
      /\b(in\s+awadhi|in\s+avadhi|awadhi\s+mein|awadhi\s+me|awadhi\s+ma|speak\s+awadhi)\b|अवधी\s*में|अवधी\s*मा|अवधी\s*मे/i,
  },
  {
    lang: "Urdu",
    regex:
      /\b(in\s+urdu|urdu\s+mein|urdu\s+me|speak\s+urdu|speak\s+in\s+urdu)\b|उर्दू\s*में|اردو\s*میں/i,
  },
  {
    lang: "Marathi",
    regex:
      /\b(in\s+marathi|marathi\s+madhe|marathi\s+mein|marathit|speak\s+marathi)\b|मराठीत|मराठी\s*मध्ये|मराठी\s*में/i,
  },
  {
    lang: "Bengali",
    regex:
      /\b(in\s+bengali|in\s+bangla|bangla\s+te|banglay|bengali\s+mein|speak\s+bengali)\b|বাংলায়|বাংলাতে/i,
  },
  {
    lang: "Tamil",
    regex:
      /\b(in\s+tamil|tamil\s+la|tamil\s+mein|speak\s+tamil)\b|தமிழில்|தமிழ்ல/i,
  },
  {
    lang: "Telugu",
    regex:
      /\b(in\s+telugu|telugu\s+lo|telugu\s+mein|speak\s+telugu)\b|తెలుగులో/i,
  },
  {
    lang: "Gujarati",
    regex:
      /\b(in\s+gujarati|gujarati\s+ma|gujarati\s+mein|speak\s+gujarati)\b|ગુજરાતીમાં/i,
  },
  {
    lang: "Kannada",
    regex:
      /\b(in\s+kannada|kannada\s+dalli|kannada\s+mein|speak\s+kannada)\b|ಕನ್ನಡದಲ್ಲಿ/i,
  },
  {
    lang: "Malayalam",
    regex:
      /\b(in\s+malayalam|malayalathil|malayalam\s+mein|speak\s+malayalam)\b|മലയാളത്തിൽ/i,
  },
  {
    lang: "Odia",
    regex:
      /\b(in\s+odia|in\s+oriya|odia\s+re|odia\s+mein|speak\s+odia)\b|ଓଡ଼ିଆରେ/i,
  },
  {
    lang: "Punjabi",
    regex:
      /\b(in\s+punjabi|punjabi\s+vich|punjabi\s+ch|punjabi\s+mein|speak\s+punjabi)\b|ਪੰਜਾਬੀ\s*ਵਿੱਚ/i,
  },
  {
    lang: "Hinglish",
    regex: /\b(in\s+hinglish|hinglish\s+mein|hinglish\s+me)\b/i,
  },
  {
    lang: "Hindi",
    regex:
      /\b(in\s+hindi|hindi\s+mein|hindi\s+me|speak\s+in\s+hindi|tell\s+me\s+in\s+hindi|explain\s+in\s+hindi|answer\s+in\s+hindi)\b|हिंदी\s*में|हिन्दी\s*में/i,
  },
  {
    lang: "English",
    regex:
      /\b(in\s+english|english\s+mein|english\s+me|speak\s+in\s+english|tell\s+me\s+in\s+english|explain\s+in\s+english|answer\s+in\s+english)\b|अंग्रेजी\s*में|इंग्लिश\s*में/i,
  },
];

const BHOJPURI_ROMAN_MARKERS = new Set([
  "raua",
  "bani",
  "bujhail",
  "naikhe",
  "kahe",
  "kawan",
  "gail",
  "hamni",
  "bujhai",
]);

const AWADHI_ROMAN_MARKERS = new Set([
  "hawai",
  "ahai",
  "kahis",
  "puchhis",
  "baate",
  "kuno",
  "kauno",
  "samujh",
]);

const HINGLISH_MARKERS = new Set([
  "kya",
  "kaise",
  "samjhao",
  "samjha",
  "batao",
  "bataiye",
  "mujhe",
  "mera",
  "meri",
  "mere",
  "aur",
  "nahi",
  "hota",
  "hoti",
  "wala",
  "wale",
  "sawal",
  "karo",
  "karein",
  "kyun",
  "kab",
  "kaun",
  "mein",
  "seekhna",
  "padhna",
  "asani",
]);

/**
 * 2-Layer Top-Company Automatic Language Detector:
 * 1. Explicit user command ("tell me in Hindi", "मराठीत सांगा", "in Telugu", etc.) ALWAYS wins.
 * 2. Unicode script + dialect lexical markers + STT acoustic language code auto-switch seamlessly.
 */
export function detectTargetLanguageFromUtterance(params: {
  text: string;
  sttLanguageCode?: string | null;
  currentLanguage?: TutorLanguage;
}): { language: TutorLanguage; autoSwitched: boolean; reason: "explicit" | "script" | "stt" | "kept" } {
  const current = params.currentLanguage || "English";
  const text = (params.text || "").trim();
  if (!text) {
    return { language: current, autoSwitched: false, reason: "kept" };
  }

  // Layer 1: Explicit spoken/typed language-switch command
  for (const rule of EXPLICIT_LANG_INTENT_RULES) {
    if (rule.regex.test(text)) {
      return {
        language: rule.lang,
        autoSwitched: rule.lang !== current,
        reason: "explicit",
      };
    }
  }

  // Layer 2A: Native Indic & Perso-Arabic Unicode scripts
  if (/[\u0600-\u06FF]/.test(text)) {
    return { language: "Urdu", autoSwitched: current !== "Urdu", reason: "script" };
  }
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return { language: "Tamil", autoSwitched: current !== "Tamil", reason: "script" };
  }
  if (/[\u0980-\u09FF]/.test(text)) {
    return { language: "Bengali", autoSwitched: current !== "Bengali", reason: "script" };
  }
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return { language: "Telugu", autoSwitched: current !== "Telugu", reason: "script" };
  }
  if (/[\u0A80-\u0AFF]/.test(text)) {
    return { language: "Gujarati", autoSwitched: current !== "Gujarati", reason: "script" };
  }
  if (/[\u0C80-\u0CFF]/.test(text)) {
    return { language: "Kannada", autoSwitched: current !== "Kannada", reason: "script" };
  }
  if (/[\u0D00-\u0D7F]/.test(text)) {
    return { language: "Malayalam", autoSwitched: current !== "Malayalam", reason: "script" };
  }
  if (/[\u0B00-\u0B7F]/.test(text)) {
    return { language: "Odia", autoSwitched: current !== "Odia", reason: "script" };
  }
  if (/[\u0A00-\u0A7F]/.test(text)) {
    return { language: "Punjabi", autoSwitched: current !== "Punjabi", reason: "script" };
  }
  if (/[\u0900-\u097F]/.test(text)) {
    const stt = (params.sttLanguageCode || "").toLowerCase();
    if (
      stt.startsWith("mr") ||
      /(?:^|[\s।,.!?])(आहे|नाही|मध्ये|कसे|सांगा|कोणता|शेकडेवारी|म्हणजे|असते|करा)(?=$|[\s।,.!?])/.test(
        text
      )
    ) {
      return { language: "Marathi", autoSwitched: current !== "Marathi", reason: "script" };
    }
    if (
      current === "Awadhi" ||
      /(?:^|[\s।,.!?])(हवै|अहइ|अहै|बाटे|कहिस|पूछिस|समुझ|समुझाय|देईं|लेईं|कउनो|कउन|निकरि|बतावा)(?=$|[\s।,.!?])/.test(
        text
      )
    ) {
      return { language: "Awadhi", autoSwitched: current !== "Awadhi", reason: "script" };
    }
    if (
      current === "Bhojpuri" ||
      /(?:^|[\s।,.!?])(बा|बानी|रउआ|कवन|कइसे|काहे|बुझाईं|बुझाइल|नइखे|देखीं|करीं|जाव|गइल|मिली|हमनी|सवालवा)(?=$|[\s।,.!?])/.test(
        text
      )
    ) {
      return { language: "Bhojpuri", autoSwitched: current !== "Bhojpuri", reason: "script" };
    }
    if (current === "Marathi") {
      return { language: "Marathi", autoSwitched: false, reason: "kept" };
    }
    return { language: "Hindi", autoSwitched: current !== "Hindi", reason: "script" };
  }

  // Layer 2B: Roman-script Bhojpuri / Hinglish vs English lexical detection
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const awadhiHits = words.filter((w) => AWADHI_ROMAN_MARKERS.has(w)).length;
  if (awadhiHits >= 1) {
    return {
      language: "Awadhi",
      autoSwitched: current !== "Awadhi",
      reason: "script",
    };
  }

  const bhojpuriHits = words.filter((w) => BHOJPURI_ROMAN_MARKERS.has(w)).length;
  if (bhojpuriHits >= 1) {
    return {
      language: "Bhojpuri",
      autoSwitched: current !== "Bhojpuri",
      reason: "script",
    };
  }

  const hinglishHits = words.filter((w) => HINGLISH_MARKERS.has(w)).length;
  if (hinglishHits >= 2 || (hinglishHits >= 1 && words.length <= 5)) {
    return {
      language: "Hinglish",
      autoSwitched: current !== "Hinglish",
      reason: "script",
    };
  }

  // Layer 2C: Acoustic STT language_code returned by Sarvam Saaras / Gemini STT
  if (params.sttLanguageCode) {
    const code = params.sttLanguageCode.trim().toLowerCase();
    if (code.startsWith("ta")) {
      return { language: "Tamil", autoSwitched: current !== "Tamil", reason: "stt" };
    }
    if (code.startsWith("bn")) {
      return { language: "Bengali", autoSwitched: current !== "Bengali", reason: "stt" };
    }
    if (code.startsWith("mr")) {
      return { language: "Marathi", autoSwitched: current !== "Marathi", reason: "stt" };
    }
    if (code.startsWith("te")) {
      return { language: "Telugu", autoSwitched: current !== "Telugu", reason: "stt" };
    }
    if (code.startsWith("gu")) {
      return { language: "Gujarati", autoSwitched: current !== "Gujarati", reason: "stt" };
    }
    if (code.startsWith("kn")) {
      return { language: "Kannada", autoSwitched: current !== "Kannada", reason: "stt" };
    }
    if (code.startsWith("ml")) {
      return { language: "Malayalam", autoSwitched: current !== "Malayalam", reason: "stt" };
    }
    if (code.startsWith("od") || code.startsWith("or")) {
      return { language: "Odia", autoSwitched: current !== "Odia", reason: "stt" };
    }
    if (code.startsWith("pa")) {
      return { language: "Punjabi", autoSwitched: current !== "Punjabi", reason: "stt" };
    }
    if (code.startsWith("ur")) {
      return { language: "Urdu", autoSwitched: current !== "Urdu", reason: "stt" };
    }
    if (code.startsWith("hi")) {
      const nextLang =
        current === "Bhojpuri"
          ? "Bhojpuri"
          : current === "Awadhi"
          ? "Awadhi"
          : "Hindi";
      return { language: nextLang, autoSwitched: current !== nextLang, reason: "stt" };
    }
    if (code.startsWith("en") && words.length >= 3 && hinglishHits === 0) {
      return { language: "English", autoSwitched: current !== "English", reason: "stt" };
    }
  }

  return { language: current, autoSwitched: false, reason: "kept" };
}

/**
 * Deterministic ₹0-LLM Daily Vernacular Coach Briefing for Dashboard.
 */
export function buildDailyBriefScript(params: {
  language: TutorLanguage;
  targetExam: string;
  nextTaskTitle?: string | null;
  allocatedMinutes?: number | null;
  completedCount?: number;
  totalToday?: number;
  urgentNoticeTitle?: string | null;
}): string {
  const exam = params.targetExam || "SSC CGL (Tier 1)";
  const task = params.nextTaskTitle?.trim();
  const mins = params.allocatedMinutes || 25;
  const urgent = params.urgentNoticeTitle?.trim();

  switch (params.language) {
    case "Hindi":
      return [
        `नमस्ते! आपकी लक्ष्य परीक्षा ${exam} है।`,
        urgent ? `महत्वपूर्ण आधिकारिक सूचना: ${urgent}।` : "",
        task
          ? `आज का मुख्य अध्ययन लक्ष्य है: ${task}, जिसके लिए ${mins} मिनट निर्धारित हैं।`
          : `आज के 30 PYQ लक्ष्य को पूरा करें और अपनी गति व सटीकता बढ़ाएं।`,
        `चलिए अभ्यास शुरू करते हैं!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Bhojpuri":
      return [
        `प्रणाम! रउआ के टारगेट परीक्षा ${exam} बा।`,
        urgent ? `जरूरी सरकारी अपडेट बा: ${urgent}।` : "",
        task
          ? `आज के सबसे जरूरी पढ़ाई बा: ${task}, बस ${mins} मिनट मन लगा के प्रैक्टिस करीं।`
          : `आज के 30 PYQ टारगेट पूरा करीं अउर निगेटिव मार्किंग से बचीं।`,
        `चलीं आज के तैयारी शुरू कइल जाव!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Awadhi":
      return [
        `राम राम! तोहार लक्ष्य परीक्षा ${exam} हवै।`,
        urgent ? `जरूरी सरकारी सूचना आय हवै: ${urgent}।` : "",
        task
          ? `आज कय मुख्य पढ़ाई बाटे: ${task}, बस ${mins} मिनट ध्यान से अभ्यास कर लेईं।`
          : `आज कय 30 PYQ लक्ष्य पूरा कर लेईं अउर सटीकता बढ़ाईं।`,
        `चलीं आज कय तैयारी शुरू करित हन!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Urdu":
      return [
        `آداب! آپ کا ہدف امتحان ${exam} ہے۔`,
        urgent ? `اہم سرکاری اپڈیٹ: ${urgent}۔` : "",
        task
          ? `آج کا سب سے اہم مطالعہ ہدف ${task} ہے، صرف ${mins} منٹ توجہ سے مشق کریں۔`
          : `آج کا 30 PYQ ہدف مکمل کریں اور اپنی رفتار و درستگی بہتر بنائیں۔`,
        `آئیے آج کی تیاری شروع کرتے ہیں!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Hinglish":
      return [
        `Namaste! Aapka target exam ${exam} hai.`,
        urgent ? `Important official update aaya hai: ${urgent}.` : "",
        task
          ? `Aaj ka number one study block hai: ${task}, sirf ${mins} minutes ka focused drill.`
          : `Aaj apna 30 PYQ daily target complete karein aur weak chapters clear karein.`,
        `Chaliye practice shuru karte hain!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Marathi":
      return [
        `नमस्कार! तुमची लक्ष्य परीक्षा ${exam} आहे.`,
        urgent ? `महत्त्वाची अधिकृत सूचना: ${urgent}.` : "",
        task
          ? `आजचा मुख्य अभ्यास घटक आहे: ${task}, वेळ ${mins} मिनिटे.`
          : `आजचे ३० PYQ उद्दिष्ट पूर्ण करा आणि अचूकता वाढवा.`,
        `चला सराव सुरू करूया!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Bengali":
      return [
        `নমস্কার! আপনার লক্ষ্য পরীক্ষা হলো ${exam}।`,
        urgent ? `গুরুত্বপূর্ণ সরকারি বিজ্ঞপ্তি: ${urgent}।` : "",
        task
          ? `আজকের প্রধান অধ্যয়নের বিষয় হলো: ${task}, সময় ${mins} মিনিট।`
          : `আজকের ৩০টি PYQ অনুশীলনের লক্ষ্য পূরণ করুন।`,
        `চলুন অনুশীলন শুরু করি!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Tamil":
      return [
        `வணக்கம்! உங்கள் இலக்குத் தேர்வு ${exam}.`,
        urgent ? `முக்கிய அரசு அறிவிப்பு: ${urgent}.` : "",
        task
          ? `இன்றைய முக்கியப் பயிற்சி: ${task}, நேரம் ${mins} நிமிடங்கள்.`
          : `இன்றைய 30 முந்தைய ஆண்டு வினாக்கள் இலக்கை நிறைவு செய்யுங்கள்.`,
        `வாருங்கள் பயிற்சியைத் தொடங்குவோம்!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Telugu":
      return [
        `నమస్కారం! మీ లక్ష్య పరీక్ష ${exam}.`,
        urgent ? `ముఖ్యమైన ప్రభుత్వ ప్రకటన: ${urgent}.` : "",
        task
          ? `ఈరోజు ముఖ్యమైన అభ్యాస అంశం: ${task}, సమయం ${mins} నిమిషాలు.`
          : `ఈరోజు 30 PYQ లక్ష్యాన్ని పూర్తి చేసి వేగం పెంచుకోండి.`,
        `రండి అభ్యాసం ప్రారంభిద్దాం!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Gujarati":
      return [
        `નમસ્તે! તમારી લક્ષ્ય પરીક્ષા ${exam} છે.`,
        urgent ? `મહત્વપૂર્ણ સરકારી સૂચના: ${urgent}.` : "",
        task
          ? `આજનો મુખ્ય અભ્યાસ વિષય છે: ${task}, સમય ${mins} મિનિટ.`
          : `આજના 30 PYQ પ્રેક્ટિસ લક્ષ્યને પૂર્ણ કરો.`,
        `ચાલો પ્રેક્ટિસ શરૂ કરીએ!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Kannada":
      return [
        `ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಗುರಿ ಪರೀಕ್ಷೆ ${exam}.`,
        urgent ? `ಪ್ರಮುಖ ಸರ್ಕಾರಿ ಪ್ರಕಟಣೆ: ${urgent}.` : "",
        task
          ? `ಇಂದಿನ ಪ್ರಮುಖ ಅಭ್ಯಾಸ ವಿಷಯ: ${task}, ಸಮಯ ${mins} ನಿಮಿಷಗಳು.`
          : `ಇಂದಿನ 30 PYQ ಗುರಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.`,
        `ಬನ್ನಿ ಅಭ್ಯಾಸ ಪ್ರಾರಂಭಿಸೋಣ!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Malayalam":
      return [
        `നമസ്കാരം! നിങ്ങളുടെ ലക്ഷ്യ പരീക്ഷ ${exam} ആണ്.`,
        urgent ? `പ്രധാന സർക്കാർ അറിയിപ്പ്: ${urgent}.` : "",
        task
          ? `ഇന്നത്തെ പ്രധാന പഠന വിഷയം: ${task}, സമയം ${mins} മിനിറ്റ്.`
          : `ഇന്നത്തെ 30 PYQ ലക്ഷ്യം പൂർത്തിയാക്കുക.`,
        `നമുക്ക് പരിശീലനം തുടങ്ങാം!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Odia":
      return [
        `ନମସ୍କାର! ଆପଣଙ୍କ ଲକ୍ଷ୍ୟ ପରୀକ୍ଷା ହେଉଛି ${exam}।`,
        urgent ? `ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ ସରକାରୀ ସୂଚନା: ${urgent}।` : "",
        task
          ? `ଆଜିର ମୁଖ୍ୟ ଅଭ୍ୟାସ ବିଷୟ: ${task}, ସମୟ ${mins} ମିନିଟ୍।`
          : `ଆଜିର 30 PYQ ଲକ୍ଷ୍ୟ ପୂରଣ କରନ୍ତୁ।`,
        `ଚାଲନ୍ତୁ ଅଭ୍ୟାସ ଆରମ୍ଭ କରିବା!`,
      ]
        .filter(Boolean)
        .join(" ");

    case "Punjabi":
      return [
        `ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੀ ਟੀਚਾ ਪ੍ਰੀਖਿਆ ${exam} ਹੈ।`,
        urgent ? `ਮਹੱਤਵਪੂਰਨ ਸਰਕਾਰੀ ਸੂਚਨਾ: ${urgent}।` : "",
        task
          ? `ਅੱਜ ਦਾ ਮੁੱਖ ਅਭਿਆਸ ਵਿਸ਼ਾ ਹੈ: ${task}, ਸਮਾਂ ${mins} ਮਿੰਟ।`
          : `ਅੱਜ ਦੇ 30 PYQ ਅਭਿਆਸ ਟੀਚੇ ਨੂੰ ਪੂਰਾ ਕਰੋ।`,
        `ਚਲੋ ਅਭਿਆਸ ਸ਼ੁਰੂ ਕਰੀਏ!`,
      ]
        .filter(Boolean)
        .join(" ");

    default:
      return [
        `Welcome back! You are targeting ${exam}.`,
        urgent ? `Important official exam alert: ${urgent}.` : "",
        task
          ? `Your top priority block today is ${task} for ${mins} minutes.`
          : `Complete your daily 30 PYQ target today to boost speed and accuracy.`,
        `Let's dive in!`,
      ]
        .filter(Boolean)
        .join(" ");
  }
}
