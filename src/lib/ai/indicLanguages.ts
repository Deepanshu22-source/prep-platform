export type TutorLanguage =
  | "English"
  | "Hindi"
  | "Hinglish"
  | "Bhojpuri"
  | "Marathi"
  | "Bengali"
  | "Tamil";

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
    listeningLabel: "भोजपुरी / हिंदी में सुनत बानी...",
    llmRule:
      "LANGUAGE RULE: Respond in warm, respectful Purvanchal / Bhojpuri-flavoured Hindi (Devanagari script, using natural conversational cues like 'देखीं', 'समझीं', 'ध्यान दीं', 'एकदम आसान ट्रिक बा') while keeping exam terms, option letters (A/B/C/D), and LaTeX math ($...$) crystal-clear and accurate.",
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
    llmRule:
      "LANGUAGE RULE: Respond in clear, student-friendly Tamil (தமிழ் script) tailored for competitive exam aspirants. Keep standard English exam terms in parentheses when useful, and keep option letters (A/B/C/D) and LaTeX math ($...$) in standard notation.",
  },
];

export const PRIMARY_TUTOR_LANGUAGES = INDIC_LANGUAGES.filter((l) => !l.isDialect);
export const DIALECT_TUTOR_LANGUAGES = INDIC_LANGUAGES.filter((l) => l.isDialect);

export function normalizeTutorLanguage(raw?: string | null): TutorLanguage {
  if (!raw) return "English";
  const cleaned = raw.trim().toLowerCase();
  const match = INDIC_LANGUAGES.find(
    (l) =>
      l.id.toLowerCase() === cleaned ||
      l.shortLabel.toLowerCase() === cleaned ||
      l.sarvamCode.toLowerCase() === cleaned
  );
  return match ? match.id : "English";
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
 * 1. Explicit user command ("tell me in Hindi", "मराठीत सांगा", "in Tamil", etc.) ALWAYS wins.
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

  // Layer 1: Explicit spoken/typed language-switch command ("tell me in hindi", etc.)
  for (const rule of EXPLICIT_LANG_INTENT_RULES) {
    if (rule.regex.test(text)) {
      return {
        language: rule.lang,
        autoSwitched: rule.lang !== current,
        reason: "explicit",
      };
    }
  }

  // Layer 2A: Native Indic Unicode scripts
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return { language: "Tamil", autoSwitched: current !== "Tamil", reason: "script" };
  }
  if (/[\u0980-\u09FF]/.test(text)) {
    return { language: "Bengali", autoSwitched: current !== "Bengali", reason: "script" };
  }
  if (/[\u0900-\u097F]/.test(text)) {
    const stt = (params.sttLanguageCode || "").toLowerCase();
    if (
      stt.startsWith("mr") ||
      /\b(आहे|नाही|मध्ये|कसे|सांगा|कोणता|शेकडेवारी|म्हणजे|असते|करा)\b/.test(text)
    ) {
      return { language: "Marathi", autoSwitched: current !== "Marathi", reason: "script" };
    }
    if (
      current === "Bhojpuri" ||
      /\b(बा|बानी|रउआ|कवन|बुझाईं|नइखे|देखीं|करीं|जाव)\b/.test(text)
    ) {
      return { language: "Bhojpuri", autoSwitched: current !== "Bhojpuri", reason: "script" };
    }
    if (current === "Marathi") {
      return { language: "Marathi", autoSwitched: false, reason: "kept" };
    }
    return { language: "Hindi", autoSwitched: current !== "Hindi", reason: "script" };
  }

  // Layer 2B: Roman-script Hinglish vs English lexical detection
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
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
    if (code.startsWith("hi")) {
      const nextLang = current === "Bhojpuri" ? "Bhojpuri" : "Hindi";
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
        `चलीं आज के तैयारी शुरू कईल जाव!`,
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
