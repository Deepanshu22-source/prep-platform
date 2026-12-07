import { normalizeTutorLanguage, type TutorLanguage } from "./indicLanguages";

interface SpokenMathVocab {
  over: string;
  ratio: string;
  squared: string;
  cubed: string;
  power: string;
  sqrt: string;
  times: string;
  dividedBy: string;
  equals: string;
  notEqual: string;
  approx: string;
  percent: string;
  rupees: string;
  therefore: string;
  implies: string;
}

const VOCAB_BY_LANG: Record<TutorLanguage, SpokenMathVocab> = {
  English: {
    over: " over ",
    ratio: " to ",
    squared: " squared",
    cubed: " cubed",
    power: " to the power ",
    sqrt: "square root of ",
    times: " times ",
    dividedBy: " divided by ",
    equals: " equals ",
    notEqual: " is not equal to ",
    approx: " approximately ",
    percent: " percent",
    rupees: "rupees ",
    therefore: "therefore ",
    implies: " gives ",
  },
  Hinglish: {
    over: " batta ",
    ratio: " ratio ",
    squared: " square",
    cubed: " cube",
    power: " ki power ",
    sqrt: "under root ",
    times: " guna ",
    dividedBy: " bhaag ",
    equals: " barabar ",
    notEqual: " barabar nahi ",
    approx: " lagbhag ",
    percent: " percent",
    rupees: "rupaye ",
    therefore: "isliye ",
    implies: " se milta hai ",
  },
  Hindi: {
    over: " बटा ",
    ratio: " अनुपात ",
    squared: " का वर्ग",
    cubed: " का घन",
    power: " की घात ",
    sqrt: "वर्गमूल ",
    times: " गुणा ",
    dividedBy: " भाग ",
    equals: " बराबर ",
    notEqual: " बराबर नहीं ",
    approx: " लगभग ",
    percent: " प्रतिशत",
    rupees: "रुपये ",
    therefore: "इसलिए ",
    implies: " से मिलता है ",
  },
  Bhojpuri: {
    over: " बटा ",
    ratio: " अनुपात ",
    squared: " के स्क्वायर",
    cubed: " के क्यूब",
    power: " के पावर ",
    sqrt: "अंडर रूट ",
    times: " गुणा ",
    dividedBy: " भाग ",
    equals: " बराबर ",
    notEqual: " बराबर नइखे ",
    approx: " लगभग ",
    percent: " प्रतिशत",
    rupees: "रुपया ",
    therefore: "एहसे ",
    implies: " से मिली ",
  },
  Awadhi: {
    over: " बटा ",
    ratio: " अनुपात ",
    squared: " के वर्ग",
    cubed: " के घन",
    power: " के घात ",
    sqrt: "वर्गमूल ",
    times: " गुणा ",
    dividedBy: " भाग ",
    equals: " बराबर ",
    notEqual: " बराबर नाहीं ",
    approx: " लगभग ",
    percent: " प्रतिशत",
    rupees: "रुपया ",
    therefore: "एह बरे ",
    implies: " से मिलत हवै ",
  },
  Urdu: {
    over: " بٹا ",
    ratio: " نسبت ",
    squared: " کا مربع",
    cubed: " کا مکعب",
    power: " کی طاقت ",
    sqrt: "جذر المربع ",
    times: " ضرب ",
    dividedBy: " تقسیم ",
    equals: " برابر ",
    notEqual: " برابر نہیں ",
    approx: " تقریباً ",
    percent: " فیصد",
    rupees: "روپے ",
    therefore: "اس لیے ",
    implies: " سے حاصل ہوتا ہے ",
  },
  Marathi: {
    over: " छेद ",
    ratio: " चे गुणोत्तर ",
    squared: " चा वर्ग",
    cubed: " चा घन",
    power: " चा घात ",
    sqrt: "वर्गमूळ ",
    times: " गुणिले ",
    dividedBy: " भागिले ",
    equals: " बरोबर ",
    notEqual: " बरोबर नाही ",
    approx: " अंदाजे ",
    percent: " टक्के",
    rupees: "रुपये ",
    therefore: "म्हणून ",
    implies: " म्हणजे ",
  },
  Bengali: {
    over: " ভাগ ",
    ratio: " অনুপাত ",
    squared: " বর্গ",
    cubed: " ঘন",
    power: " ঘাত ",
    sqrt: "বর্গমূল ",
    times: " গুণ ",
    dividedBy: " ভাগ ",
    equals: " সমান ",
    notEqual: " অসমান ",
    approx: " প্রায় ",
    percent: " শতাংশ",
    rupees: "টাকা ",
    therefore: "অতএব ",
    implies: " থেকে পাই ",
  },
  Tamil: {
    over: " பை ",
    ratio: " விகிதம் ",
    squared: " வர்க்கம்",
    cubed: " கனம்",
    power: " அடுக்கு ",
    sqrt: "வர்க்கமூலம் ",
    times: " பெருக்கல் ",
    dividedBy: " வகுத்தல் ",
    equals: " சமம் ",
    notEqual: " சமமில்லை ",
    approx: " தோராயமாக ",
    percent: " சதவீதம்",
    rupees: "ரூபாய் ",
    therefore: "எனவே ",
    implies: " தருவது ",
  },
  Telugu: {
    over: " బై ",
    ratio: " నిష్పత్తి ",
    squared: " వర్గం",
    cubed: " ఘనం",
    power: " ఘాతం ",
    sqrt: "వర్గమూలం ",
    times: " గుణకారం ",
    dividedBy: " భాగహారం ",
    equals: " సమానం ",
    notEqual: " సమానం కాదు ",
    approx: " సుమారు ",
    percent: " శాతం",
    rupees: "రూపాయలు ",
    therefore: "కాబట్టి ",
    implies: " ఇస్తుంది ",
  },
  Gujarati: {
    over: " છેદમાં ",
    ratio: " ગુણોત્તર ",
    squared: " નો વર્ગ",
    cubed: " નો ઘન",
    power: " ની ઘાત ",
    sqrt: "વર્ગમૂળ ",
    times: " ગુણ્યા ",
    dividedBy: " ભાગ્યા ",
    equals: " બરાબર ",
    notEqual: " બરાબર નથી ",
    approx: " અંદાજે ",
    percent: " ટકા",
    rupees: "રૂપિયા ",
    therefore: "માટે ",
    implies: " મળે છે ",
  },
  Kannada: {
    over: " ಬೈ ",
    ratio: " ಅನುಪಾತ ",
    squared: " ವರ್ಗ",
    cubed: " ಘನ",
    power: " ಘಾತ ",
    sqrt: "ವರ್ಗಮೂಲ ",
    times: " ಗುಣಿಸು ",
    dividedBy: " ಭಾಗಿಸು ",
    equals: " ಸಮ ",
    notEqual: " ಸಮವಲ್ಲ ",
    approx: " ಸುಮಾರು ",
    percent: " ಶೇಕಡಾ",
    rupees: "ರೂಪಾಯಿ ",
    therefore: "ಆದ್ದರಿಂದ ",
    implies: " ನೀಡುತ್ತದೆ ",
  },
  Malayalam: {
    over: " ബൈ ",
    ratio: " അനുപಾತം ",
    squared: " വർഗ്ഗം",
    cubed: " ഘനം",
    power: " കൃതി ",
    sqrt: "വർഗ്ഗമൂലം ",
    times: " ഗുണിക്കണം ",
    dividedBy: " ഹരിക്കണം ",
    equals: " സമം ",
    notEqual: " സമമല്ല ",
    approx: " ഏകദേശം ",
    percent: " ശതമാനം",
    rupees: "രൂപ ",
    therefore: "അതിനാൽ ",
    implies: " നൽകുന്നു ",
  },
  Odia: {
    over: " ବିଭକ୍ତ ",
    ratio: " ଅନୁପାତ ",
    squared: " ବର୍ଗ",
    cubed: " ଘନ",
    power: " ଘାତ ",
    sqrt: "ବର୍ଗମୂଳ ",
    times: " ଗୁଣନ ",
    dividedBy: " ହରଣ ",
    equals: " ସମାନ ",
    notEqual: " ଅସମାନ ",
    approx: " ପ୍ରାୟ ",
    percent: " ପ୍ରତିଶତ",
    rupees: "ଟଙ୍କା ",
    therefore: "ତେଣୁ ",
    implies: " ମିଳେ ",
  },
  Punjabi: {
    over: " ਬਟਾ ",
    ratio: " ਅਨੁਪਾਤ ",
    squared: " ਦਾ ਵਰਗ",
    cubed: " ਦਾ ਘਣ",
    power: " ਦੀ ਘਾਤ ",
    sqrt: "ਵਰਗਮੂਲ ",
    times: " ਗੁਣਾ ",
    dividedBy: " ਭਾਗ ",
    equals: " ਬਰਾਬਰ ",
    notEqual: " ਬਰਾਬਰ ਨਹੀਂ ",
    approx: " ਲਗਭਗ ",
    percent: " ਪ੍ਰਤੀਸ਼ਤ",
    rupees: "ਰੁਪਏ ",
    therefore: "ਇਸ ਲਈ ",
    implies: " ਤੋਂ ਮਿਲਦਾ ਹੈ ",
  },
};

function convertLatexFragment(expr: string, v: SpokenMathVocab): string {
  let s = expr;

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}
  for (let i = 0; i < 3; i++) {
    s = s.replace(/\\(?:text|mathrm|mathbf|textbf|mathit)\{([^{}]*)\}/g, " $1 ");
  }

  // Nested \frac{a}{b} / \dfrac{a}{b}
  for (let i = 0; i < 3; i++) {
    s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num, den) => {
      return ` ${num.trim()}${v.over}${den.trim()} `;
    });
  }

  // \sqrt{x}
  for (let i = 0; i < 2; i++) {
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner) => ` ${v.sqrt}${inner.trim()} `);
  }

  // Powers x^2, x^3, x^{n} & Subscripts S_1, x_{2}
  s = s.replace(/\^\{2\}|\^2\b/g, v.squared);
  s = s.replace(/\^\{3\}|\^3\b/g, v.cubed);
  s = s.replace(/\^\{([^{}]+)\}/g, (_, p) => `${v.power}${p}`);
  s = s.replace(/\^([0-9a-zA-Z]+)/g, (_, p) => `${v.power}${p}`);
  s = s.replace(/_\{([^{}]+)\}/g, " $1 ");
  s = s.replace(/_([0-9a-zA-Z]+)/g, " $1 ");

  // Ratios (3:4) & inline slash fractions (a/b, 1/2)
  s = s.replace(/\b([0-9a-zA-Z]+)\s*:\s*([0-9a-zA-Z]+)\b/g, (_, a, b) => `${a}${v.ratio}${b}`);
  s = s.replace(/\b([0-9a-zA-Z]+)\s*\/\s*([0-9a-zA-Z]+)\b/g, (_, a, b) => `${a}${v.over}${b}`);

  // Common math operators & Greek letters
  s = s
    .replace(/\\times|\\cdot/g, v.times)
    .replace(/\\div/g, v.dividedBy)
    .replace(/\\neq|\\ne/g, v.notEqual)
    .replace(/\\approx|\\simeq/g, v.approx)
    .replace(/\\therefore/g, v.therefore)
    .replace(/\\Rightarrow|\\rightarrow|\\to/g, v.implies)
    .replace(/\\theta/g, " theta ")
    .replace(/\\alpha/g, " alpha ")
    .replace(/\\beta/g, " beta ")
    .replace(/\\pi/g, " pi ")
    .replace(/\\%/g, v.percent)
    .replace(/=/g, v.equals)
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, " ");

  return s.replace(/\s+/g, " ").trim();
}

/**
 * Deterministic Markdown + KaTeX -> Spoken Indic Speech Preprocessor.
 * Enforces a smart character cap (default 460 chars ~ 18-22s audio) by prioritizing
 * core intuition & 30-second exam shortcut sentences so TTS stays fast & economical.
 */
export function mathToSpeech(
  rawMarkdown: string,
  rawLanguage?: string | null,
  options?: { maxChars?: number }
): string {
  if (!rawMarkdown || typeof rawMarkdown !== "string") return "";

  const lang = normalizeTutorLanguage(rawLanguage);
  const vocab = VOCAB_BY_LANG[lang];
  const maxChars = Math.min(Math.max(options?.maxChars ?? 460, 120), 1200);

  let text = rawMarkdown
    // Remove fenced code blocks
    .replace(/```[\s\S]*?```/g, " ")
    // Convert markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Convert display math $$...$$ and \[...\]
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => ` ${convertLatexFragment(m, vocab)}. `);
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => ` ${convertLatexFragment(m, vocab)}. `);

  // Convert inline math $...$ and \(...\)
  text = text.replace(/\$([^$\n]+)\$/g, (_, m) => ` ${convertLatexFragment(m, vocab)} `);
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => ` ${convertLatexFragment(m, vocab)} `);

  // Strip remaining markdown formatting & symbols
  text = text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/₹\s*([0-9,]+(?:\.[0-9]+)?)/g, (_, amt) => `${vocab.rupees}${amt}`)
    .replace(/([0-9]+(?:\.[0-9]+)?)\s*%/g, (_, n) => `${n}${vocab.percent}`)
    .replace(/\|/g, " ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ". ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= maxChars) {
    return text;
  }

  // Smart sentence-boundary truncation so audio never cuts off mid-word (supports Devanagari । and Urdu ۔ / ؟)
  const sentences = text
    .split(/(?<=[.!?।۔؟])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  let result = "";
  for (const sentence of sentences) {
    const candidate = result ? `${result} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      result = candidate;
    } else if (!result) {
      result = sentence.slice(0, maxChars - 1).trim() + "।";
      break;
    } else {
      break;
    }
  }

  return result || text.slice(0, maxChars).trim();
}
