import type {
  ExamTimeline,
  MockPreference,
  PrepStage,
  ScoreBlocker,
  StudyPlannerIntake,
} from "./studyPlannerEngine";

export type MentorLanguage = "English" | "Hindi" | "Hinglish";

export type MentorStepId =
  | "IDLE_GREETING"
  | "PREP_STAGE"
  | "EXAM_TIMELINE"
  | "WEAK_SUBJECTS"
  | "STRONG_SUBJECTS"
  | "SCORE_BLOCKER"
  | "DAILY_HOURS"
  | "MOCK_PREFERENCE"
  | "READY_TO_BUILD";

export interface MentorQuickChip {
  id: string;
  label: string;
  sublabel?: string;
  value: string;
  tone?: "default" | "rose" | "emerald" | "primary";
}

export interface MentorSessionDraft {
  started: boolean;
  prepStage?: PrepStage;
  examTimeline?: ExamTimeline;
  weakSubjects?: string[];
  strongSubjects?: string[];
  primaryBlocker?: ScoreBlocker;
  dailyMinutes?: number;
  mockPreference?: MockPreference;
  language: MentorLanguage;
}

export interface MentorPromptSpec {
  stepId: MentorStepId;
  stepNumber: number;
  totalSteps: number;
  questionMarkdown: string;
  chips: MentorQuickChip[];
  multiSelect?: boolean;
  inputPlaceholder: string;
}

const SUBJECT_SYNONYMS: Record<string, string[]> = {
  quant: ["quantitative", "maths", "mathematics", "arithmetic", "quants", "ganit"],
  reasoning: ["intelligence", "reasoning", "logical", "gi", "tarkshakti"],
  english: ["english", "comprehension", "vocab", "grammar"],
  gk: ["general awareness", "general knowledge", "gk", "gs", "current affairs", "samanya"],
  physics: ["physics", "bhautik"],
  chemistry: ["chemistry", "rasayan"],
  biology: ["biology", "botany", "zoology", "jeev"],
  computer: ["computer"],
  hindi: ["general hindi", "hindi language"],
  pedagogy: ["child development", "pedagogy", "cdp"],
};

export function createInitialMentorDraft(
  language: MentorLanguage = "English",
  started = false
): MentorSessionDraft {
  return {
    started,
    language,
  };
}

export function getTotalDiagnosticSteps(examSubjects: string[]): number {
  return examSubjects.length > 1 ? 7 : 6;
}

export function getNextMentorStep(
  draft: MentorSessionDraft,
  examSubjects: string[]
): MentorStepId {
  if (!draft.started) return "IDLE_GREETING";
  if (!draft.prepStage) return "PREP_STAGE";
  if (!draft.examTimeline) return "EXAM_TIMELINE";
  if (draft.weakSubjects === undefined) {
    if (examSubjects.length <= 1) {
      draft.weakSubjects = examSubjects.slice(0, 1);
    } else {
      return "WEAK_SUBJECTS";
    }
  }
  if (draft.strongSubjects === undefined) {
    const remaining = examSubjects.filter(
      (s) => !(draft.weakSubjects || []).includes(s)
    );
    if (examSubjects.length <= 1 || remaining.length === 0) {
      draft.strongSubjects = [];
    } else {
      return "STRONG_SUBJECTS";
    }
  }
  if (!draft.primaryBlocker) return "SCORE_BLOCKER";
  if (!draft.dailyMinutes) return "DAILY_HOURS";
  if (!draft.mockPreference) return "MOCK_PREFERENCE";
  return "READY_TO_BUILD";
}

export function getWelcomeMentorPrompt(
  examName: string,
  language: MentorLanguage,
  hasExistingPlan = false
): MentorPromptSpec {
  const questionMarkdown =
    language === "Hindi"
      ? hasExistingPlan
        ? `नमस्ते! 👋 मैं **${examName}** के लिए आपका **AI पर्सनल स्टडी मेंटर** हूँ।\n\nजब भी आप अपना 7-दिन का स्टडी प्लान नया बनाना या बदलना चाहें, नीचे टैप करें या लिखकर बताएं — मैं आपसे **एक-एक करके छोटे सवाल** पूछूँगा और आपके हिसाब से परफेक्ट प्लान तैयार करूँगा।`
        : `नमस्ते! 👋 मैं **${examName}** के लिए आपका **AI पर्सनल स्टडी मेंटर** हूँ।\n\nबिना आपकी तैयारी जाने कोई भी जेनेरिक टाइमटेबल काम नहीं करता। शुरू करने के लिए नीचे टैप करें या लिखें *"मेरा स्टडी प्लान बनाओ"* — मैं आपसे **एक-एक करके ज़रूरी सवाल** पूछूँगा!`
      : language === "Hinglish"
      ? hasExistingPlan
        ? `Hey! 👋 Main **${examName}** ke liye aapka **AI Personal Study Mentor** hoon.\n\nJab bhi aapko apna 7-day study plan rebuild ya update karna ho, neeche tap karein ya type karke batayein — main aapse **1-by-1 quick questions** puchkar exact plan banaunga!`
        : `Hey! 👋 Main **${examName}** ke liye aapka **AI Personal Study Mentor** hoon.\n\nBina aapki exact prep samjhe blind timetable banana galat hota hai. Shuru karne ke liye neeche tap karein ya likhein *"Make my study plan"* — main **1-by-1 saare zaroori questions** puchunga!`
      : hasExistingPlan
      ? `Hi! 👋 I'm your **AI Personal Study Mentor** for **${examName}**.\n\nTell me how you'd like to rebuild your 7-day study plan (or tap below), and I'll ask you **one question at a time** to tailor every daily block to your current level.`
      : `Hi! 👋 I'm your **AI Personal Study Mentor** for **${examName}**.\n\nA real mentor never hands out a blind, one-size-fits-all timetable. Ask me to build your study plan below (or share whatever you already know about your prep), and I'll ask **one question at a time** to craft your personalized 7-day schedule!`;

  const chips: MentorQuickChip[] =
    language === "Hindi"
      ? [
          {
            id: "start-plan",
            label: "🎯 मेरा पर्सनलाइज्ड 7-डे प्लान बनाओ",
            value: "मेरा पर्सनलाइज्ड 7-डे स्टडी प्लान बनाओ",
            tone: "primary",
          },
          {
            id: "start-beginner",
            label: "🌱 मैं बिल्कुल शुरुआत (Beginner) से कर रहा हूँ",
            value: "मैं Beginner हूँ, मेरा स्टडी प्लान बनाओ",
          },
          {
            id: "start-crash",
            label: "⚡ 30 दिन से कम बचे हैं (Crash Plan)",
            value: "मेरे पास 30 दिन से कम हैं, क्रैश स्टडी प्लान बनाओ",
          },
        ]
      : language === "Hinglish"
      ? [
          {
            id: "start-plan",
            label: "🎯 Build my personalized 7-day plan",
            value: "Mera personalized 7-day study plan banao",
            tone: "primary",
          },
          {
            id: "start-beginner",
            label: "🌱 Main Beginner hoon — zero se plan banao",
            value: "Main beginner hoon, zero se study plan banao",
          },
          {
            id: "start-crash",
            label: "⚡ Exam < 30 days mein hai (Crash Plan)",
            value: "Exam 30 days ke andar hai, crash plan banao",
          },
        ]
      : [
          {
            id: "start-plan",
            label: "🎯 Build my personalized 7-day plan",
            value: "Build my personalized 7-day study plan",
            tone: "primary",
          },
          {
            id: "start-beginner",
            label: "🌱 I'm a beginner — plan from basics",
            value: "I am starting from basics, build my study plan",
          },
          {
            id: "start-crash",
            label: "⚡ < 30 days left — build a crash plan",
            value: "I have less than 30 days left, build a crash study plan",
          },
        ];

  return {
    stepId: "IDLE_GREETING",
    stepNumber: 0,
    totalSteps: 6,
    questionMarkdown,
    chips,
    inputPlaceholder:
      language === "Hindi"
        ? "लिखें: 'मेरा स्टडी प्लान बनाओ'..."
        : language === "Hinglish"
        ? "Type karein: 'Mera study plan banao'..."
        : "Ask e.g. 'Make a study plan for me'...",
  };
}

export function getMentorPromptForStep(
  stepId: MentorStepId,
  examName: string,
  examSubjects: string[],
  draft: MentorSessionDraft
): MentorPromptSpec {
  const lang = draft.language;
  const totalSteps = getTotalDiagnosticSteps(examSubjects);
  const subjects =
    examSubjects.length > 0
      ? examSubjects
      : [
          "Quantitative Aptitude",
          "General Intelligence and Reasoning",
          "English Comprehension",
          "General Awareness",
        ];

  if (stepId === "IDLE_GREETING") {
    return getWelcomeMentorPrompt(examName, lang, false);
  }

  if (stepId === "PREP_STAGE") {
    return {
      stepId,
      stepNumber: 1,
      totalSteps,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल 1/${totalSteps}** — अभी आपकी **${examName}** सिलेबस की तैयारी किस स्तर पर है?`
          : lang === "Hinglish"
          ? `**Question 1/${totalSteps}** — Abhi aapki **${examName}** syllabus preparation kis stage par hai?`
          : `**Question 1 of ${totalSteps}** — Where are you in your **${examName}** syllabus right now?`,
      chips: [
        {
          id: "BEGINNER",
          label: lang === "Hindi" ? "🌱 शुरुआत (<20% पूरा)" : "🌱 Starting Basics (<20%)",
          value: "Starting Basics (<20% syllabus done)",
        },
        {
          id: "BUILDING",
          label: lang === "Hindi" ? "🧱 बेस बन रहा है (20–50%)" : "🧱 Building Base (20–50%)",
          value: "Building Base (20–50% syllabus done)",
        },
        {
          id: "INTERMEDIATE",
          label: lang === "Hindi" ? "⚡ मिड-प्रेप (50–80%)" : "⚡ Mid-Prep (50–80%)",
          value: "Mid-Prep (50–80% done, need speed)",
        },
        {
          id: "REVISION",
          label: lang === "Hindi" ? "🔥 फाइनल रिवीजन (80%+)" : "🔥 Final Revision (80%+)",
          value: "Final Revision (80%+ done, mock phase)",
        },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "चुनें या लिखें (जैसे: शुरुआत / रिवीजन)..."
          : "Tap an option or type your current prep stage...",
    };
  }

  if (stepId === "EXAM_TIMELINE") {
    return {
      stepId,
      stepNumber: 2,
      totalSteps,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल 2/${totalSteps}** — आपकी **${examName}** परीक्षा में लगभग कितना समय बाकी है?`
          : lang === "Hinglish"
          ? `**Question 2/${totalSteps}** — Aapke **${examName}** exam mein kitna time bacha hai?`
          : `**Question 2 of ${totalSteps}** — How much time is left until your **${examName}** exam?`,
      chips: [
        {
          id: "UNDER_30_DAYS",
          label: lang === "Hindi" ? "🚨 30 दिन से कम" : "🚨 < 30 Days (Crash)",
          value: "Less than 30 days left",
        },
        {
          id: "1_TO_3_MONTHS",
          label: lang === "Hindi" ? "📅 1 – 3 महीने" : "📅 1 – 3 Months",
          value: "1 to 3 months left",
        },
        {
          id: "3_TO_6_MONTHS",
          label: lang === "Hindi" ? "🗓️ 3 – 6 महीने" : "🗓️ 3 – 6 Months",
          value: "3 to 6 months left",
        },
        {
          id: "OVER_6_MONTHS",
          label: lang === "Hindi" ? "🧭 6+ महीने" : "🧭 6+ Months",
          value: "More than 6 months left",
        },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "चुनें या दिन/महीने लिखें (जैसे: 45 दिन)..."
          : "Tap an option or type days/months left (e.g. '45 days')...",
    };
  }

  if (stepId === "WEAK_SUBJECTS") {
    return {
      stepId,
      stepNumber: 3,
      totalSteps,
      multiSelect: true,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल 3/${totalSteps}** — कौन-सा विषय (Subject) आपको सबसे कठिन लगता है? *(1 या अधिक चुनें — इसे **60% प्राथमिकता** मिलेगी)*`
          : lang === "Hinglish"
          ? `**Question 3/${totalSteps}** — Kaunsa subject aapko sabse tough lagta hai? *(1 ya zyada tap karein — isko **60% priority** milegi)*`
          : `**Question 3 of ${totalSteps}** — Which subject(s) feel toughest right now? *(Tap 1 or more — gets **60% schedule priority**)*`,
      chips: [
        ...subjects.map((s) => ({
          id: s,
          label: s,
          value: s,
          tone: "rose" as const,
        })),
        {
          id: "__BALANCED__",
          label:
            lang === "Hindi"
              ? "⚖️ सभी बराबर (Balanced)"
              : "⚖️ All Equal / Balanced",
          value: "All subjects equally balanced",
        },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "विषय चुनें या नाम लिखें..."
          : "Tap tough subject(s) above or type e.g. 'Quant and English'...",
    };
  }

  if (stepId === "STRONG_SUBJECTS") {
    const remaining = subjects.filter(
      (s) => !(draft.weakSubjects || []).includes(s)
    );
    return {
      stepId,
      stepNumber: 4,
      totalSteps,
      multiSelect: true,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल 4/${totalSteps}** — क्या कोई ऐसा मजबूत (Strong) विषय है जिसमें आपकी पकड़ अच्छी है, ताकि उस पर हल्का रिवीजन रखा जाए?`
          : lang === "Hinglish"
          ? `**Question 4/${totalSteps}** — Koi aisa strong subject jisme aap confident hain, taaki uspe sirf light maintenance rakhein?`
          : `**Question 4 of ${totalSteps}** — Any strong subject you're already confident in, so I keep it on lighter maintenance?`,
      chips: [
        ...remaining.map((s) => ({
          id: s,
          label: s,
          value: s,
          tone: "emerald" as const,
        })),
        {
          id: "__NONE__",
          label:
            lang === "Hindi"
              ? "⏭️ कोई नहीं / आगे बढ़ें"
              : "⏭️ None — Keep Normal Weight",
          value: "None, keep normal weight",
        },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "मजबूत विषय चुनें या 'Skip' टैप करें..."
          : "Tap strong subject(s) or tap 'None — Keep Normal Weight'...",
    };
  }

  const stepOffset = examSubjects.length > 1 ? 0 : -1;

  if (stepId === "SCORE_BLOCKER") {
    const n = 5 + stepOffset;
    return {
      stepId,
      stepNumber: n,
      totalSteps,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल ${n}/${totalSteps}** — अभी आपके नंबर (Score) बढ़ने में सबसे बड़ी रुकावट क्या है?`
          : lang === "Hinglish"
          ? `**Question ${n}/${totalSteps}** — Abhi aapka score badhne mein sabse bada blocker kya hai?`
          : `**Question ${n} of ${totalSteps}** — What hurts your score the most right now?`,
      chips: [
        {
          id: "CONCEPTS",
          label:
            lang === "Hindi"
              ? "📘 बेसिक कॉन्सेप्ट व फॉर्मूले"
              : "📘 Weak Concepts / Unsure How to Start",
          value: "Weak concepts and formulas",
        },
        {
          id: "SPEED",
          label:
            lang === "Hindi"
              ? "⏱️ समय कम पड़ जाता है (Speed)"
              : "⏱️ Time Runs Out (Need <40s Shortcuts)",
          value: "Time runs out, need speed shortcuts",
        },
        {
          id: "ACCURACY_TRAPS",
          label:
            lang === "Hindi"
              ? "⚠️ नेगेटिव मार्किंग / सिली मिस्टेक्स"
              : "⚠️ Negative Marks & Silly Traps",
          value: "Negative marks and silly option traps",
        },
        {
          id: "RETENTION",
          label:
            lang === "Hindi"
              ? "🧠 पुराने टॉपिक्स भूल जाते हैं"
              : "🧠 Forgetting Old Topics & Formulas",
          value: "Forgetting old topics and formulas",
        },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "चुनें या अपनी समस्या लिखें..."
          : "Tap your biggest score blocker or type it...",
    };
  }

  if (stepId === "DAILY_HOURS") {
    const n = 6 + stepOffset;
    return {
      stepId,
      stepNumber: n,
      totalSteps,
      questionMarkdown:
        lang === "Hindi"
          ? `**सवाल ${n}/${totalSteps}** — आप बिना थके रोज़ाना कितने घंटे पढ़ाई को दे सकते हैं?`
          : lang === "Hinglish"
          ? `**Question ${n}/${totalSteps}** — Aap daily realistically kitne hours study kar sakte hain?`
          : `**Question ${n} of ${totalSteps}** — How many realistic hours can you dedicate daily?`,
      chips: [
        { id: "60", label: "1 hr / day", value: "1 hour daily" },
        { id: "90", label: "1.5 hrs / day", value: "1.5 hours daily" },
        { id: "120", label: "2 hrs / day", value: "2 hours daily" },
        { id: "180", label: "3 hrs / day", value: "3 hours daily" },
        { id: "240", label: "4 hrs / day", value: "4 hours daily" },
        { id: "360", label: "6 hrs / day", value: "6 hours daily" },
      ],
      inputPlaceholder:
        lang === "Hindi"
          ? "घंटे चुनें या लिखें (जैसे: 2.5 घंटे)..."
          : "Tap daily hours or type e.g. '2.5 hours' or '90 mins'...",
    };
  }

  const n = 7 + stepOffset;
  return {
    stepId: "MOCK_PREFERENCE",
    stepNumber: n,
    totalSteps,
    questionMarkdown:
      lang === "Hindi"
        ? `**आखिरी सवाल (${n}/${totalSteps})** — साप्ताहिक फुल-लेंथ मॉक टेस्ट (Full Shift Mock) के लिए आपकी प्राथमिकता क्या है?`
        : lang === "Hinglish"
        ? `**Final Question (${n}/${totalSteps})** — Weekly full-length shift mocks ke liye aapki preference kya hai?`
        : `**Final Question (${n} of ${totalSteps})** — What's your preference for weekly full-length shift mocks?`,
    chips: [
      {
        id: "AUTO",
        label:
          lang === "Hindi"
            ? "✨ मेंटर ऑटो (तैयारी के अनुसार)"
            : "✨ Mentor Auto (Recommended)",
        value: "Mentor Auto recommendation",
        tone: "primary",
      },
      {
        id: "YES",
        label: lang === "Hindi" ? "📝 1 मॉक / सप्ताह" : "📝 1 Full Mock / Week",
        value: "1 full mock per week",
      },
      {
        id: "TWO_PER_WEEK",
        label: lang === "Hindi" ? "🔥 2 मॉक / सप्ताह" : "🔥 2 Full Mocks / Week",
        value: "2 full mocks per week",
      },
      {
        id: "NO",
        label:
          lang === "Hindi"
            ? "🛡️ अभी मॉक नहीं (केवल टॉपिक प्रैक्टिस)"
            : "🛡️ Skip Mocks Now (Topics Only)",
        value: "Skip full mocks for now",
      },
    ],
    inputPlaceholder:
      lang === "Hindi"
        ? "मॉक विकल्प चुनें..."
        : "Tap mock preference (e.g. Mentor Auto or Skip Mocks)...",
  };
}

function matchExamSubjectsFromText(
  text: string,
  examSubjects: string[]
): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();

  for (const subj of examSubjects) {
    const sLow = subj.toLowerCase();
    if (lower.includes(sLow)) {
      matched.add(subj);
      continue;
    }
    const words = sLow
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && w !== "general" && w !== "paper");
    if (words.some((w) => lower.includes(w))) {
      matched.add(subj);
      continue;
    }
    for (const [, syns] of Object.entries(SUBJECT_SYNONYMS)) {
      const subjMatchesGroup = syns.some((syn) => sLow.includes(syn));
      const textMatchesGroup = syns.some((syn) =>
        new RegExp(`\\b${syn}\\b`, "i").test(lower)
      );
      if (subjMatchesGroup && textMatchesGroup) {
        matched.add(subj);
      }
    }
  }

  return Array.from(matched);
}

export function processStudentTurn(params: {
  rawInput: string;
  chipId?: string;
  currentStep: MentorStepId;
  draft: MentorSessionDraft;
  examName: string;
  examSubjects: string[];
}): {
  updatedDraft: MentorSessionDraft;
  nextStep: MentorStepId;
  ackLine: string;
  understood: boolean;
} {
  const { rawInput, chipId, currentStep, examName, examSubjects } = params;
  const nextDraft: MentorSessionDraft = {
    ...params.draft,
    weakSubjects: params.draft.weakSubjects
      ? [...params.draft.weakSubjects]
      : undefined,
    strongSubjects: params.draft.strongSubjects
      ? [...params.draft.strongSubjects]
      : undefined,
  };

  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const capturedNotes: string[] = [];
  let understoodSomething = false;

  // Detect explicit language switch inside text
  if (/\bhindi\s+mein\b|\bin\s+hindi\b|हिंदी\s*में/i.test(text)) {
    nextDraft.language = "Hindi";
  } else if (/\bhinglish\b/i.test(text)) {
    nextDraft.language = "Hinglish";
  }

  // ── 1. Handle direct chip selection for the active step ──
  if (chipId) {
    understoodSomething = true;
    if (currentStep === "IDLE_GREETING") {
      nextDraft.started = true;
      if (chipId === "start-beginner") {
        nextDraft.prepStage = "BEGINNER";
        capturedNotes.push("starting from basics");
      } else if (chipId === "start-crash") {
        nextDraft.examTimeline = "UNDER_30_DAYS";
        capturedNotes.push("<30 days crash window");
      }
    } else if (currentStep === "PREP_STAGE") {
      nextDraft.prepStage = chipId as PrepStage;
    } else if (currentStep === "EXAM_TIMELINE") {
      nextDraft.examTimeline = chipId as ExamTimeline;
    } else if (currentStep === "WEAK_SUBJECTS") {
      nextDraft.weakSubjects =
        chipId === "__BALANCED__"
          ? []
          : chipId.split("||").map((s) => s.trim()).filter(Boolean);
    } else if (currentStep === "STRONG_SUBJECTS") {
      nextDraft.strongSubjects =
        chipId === "__NONE__"
          ? []
          : chipId.split("||").map((s) => s.trim()).filter(Boolean);
    } else if (currentStep === "SCORE_BLOCKER") {
      nextDraft.primaryBlocker = chipId as ScoreBlocker;
    } else if (currentStep === "DAILY_HOURS") {
      nextDraft.dailyMinutes = Number(chipId) || 120;
    } else if (currentStep === "MOCK_PREFERENCE") {
      nextDraft.mockPreference = chipId as MockPreference;
    }
  } else {
    // ── 2. Smart Free-Text Multi-Slot Parser (₹0 cost!) ──
    if (currentStep === "IDLE_GREETING") {
      nextDraft.started = true;
      understoodSomething = true;
    }

    // Parse Stage from free text
    if (!nextDraft.prepStage || currentStep === "PREP_STAGE") {
      if (
        /\b(beginner|basics?|zero|scratch|fresh|just\s+start|new|0%|10%|शुरुआत|जीरो)\b/i.test(
          text
        )
      ) {
        nextDraft.prepStage = "BEGINNER";
        capturedNotes.push("Beginner stage");
        understoodSomething = true;
      } else if (/\b(building|base|30%|40%|20-50|बेस)\b/i.test(text)) {
        nextDraft.prepStage = "BUILDING";
        capturedNotes.push("Building Base (20–50%)");
        understoodSomething = true;
      } else if (
        /\b(intermediate|mid|half|50%|60%|70%|average|मिड)\b/i.test(text)
      ) {
        nextDraft.prepStage = "INTERMEDIATE";
        capturedNotes.push("Mid-Prep stage");
        understoodSomething = true;
      } else if (
        /\b(revision|revise|final|80%|90%|completed|done\s+syllabus|रिवीजन)\b/i.test(
          text
        )
      ) {
        nextDraft.prepStage = "REVISION";
        capturedNotes.push("Final Revision mode");
        understoodSomething = true;
      }
    }

    // Parse Exam Timeline from free text
    if (!nextDraft.examTimeline || currentStep === "EXAM_TIMELINE") {
      const daysMatch = lower.match(/(\d+)\s*(day|days|दिन)/i);
      const weeksMatch = lower.match(/(\d+)\s*(week|weeks|हफ्ते|सप्ताह)/i);
      const monthsMatch = lower.match(/(\d+(\.\d+)?)\s*(month|months|महीने|महीना)/i);

      if (daysMatch) {
        const d = Number(daysMatch[1]);
        nextDraft.examTimeline =
          d <= 30
            ? "UNDER_30_DAYS"
            : d <= 95
            ? "1_TO_3_MONTHS"
            : d <= 185
            ? "3_TO_6_MONTHS"
            : "OVER_6_MONTHS";
        capturedNotes.push(`${d} days left`);
        understoodSomething = true;
      } else if (weeksMatch) {
        const w = Number(weeksMatch[1]);
        nextDraft.examTimeline = w <= 4 ? "UNDER_30_DAYS" : "1_TO_3_MONTHS";
        capturedNotes.push(`${w} weeks left`);
        understoodSomething = true;
      } else if (monthsMatch) {
        const m = Number(monthsMatch[1]);
        nextDraft.examTimeline =
          m < 1
            ? "UNDER_30_DAYS"
            : m <= 3
            ? "1_TO_3_MONTHS"
            : m <= 6
            ? "3_TO_6_MONTHS"
            : "OVER_6_MONTHS";
        capturedNotes.push(`${m} months left`);
        understoodSomething = true;
      } else if (/\b(crash|next\s+month|this\s+month|urgent|soon)\b/i.test(lower)) {
        nextDraft.examTimeline = "UNDER_30_DAYS";
        capturedNotes.push("<30 days crash mode");
        understoodSomething = true;
      } else if (/\b(next\s+year|long\s+term)\b/i.test(lower)) {
        nextDraft.examTimeline = "OVER_6_MONTHS";
        capturedNotes.push("6+ months window");
        understoodSomething = true;
      }
    }

    // Parse Daily Hours / Minutes from free text
    if (!nextDraft.dailyMinutes || currentStep === "DAILY_HOURS") {
      const hrMatch = lower.match(
        /(\d+(\.\d+)?)\s*(hr|hrs|hour|hours|h\/day|ghante|घंटे|घंटा)/i
      );
      const minMatch = lower.match(
        /(\d+)\s*(min|mins|minute|minutes|m\/day|मिनट)/i
      );
      const bareNum =
        currentStep === "DAILY_HOURS" ? lower.match(/^\s*(\d+(\.\d+)?)\s*$/) : null;

      if (hrMatch) {
        const hrs = Number(hrMatch[1]);
        nextDraft.dailyMinutes = Math.min(Math.max(Math.round(hrs * 60), 60), 360);
        capturedNotes.push(`${nextDraft.dailyMinutes} mins/day`);
        understoodSomething = true;
      } else if (minMatch) {
        const mins = Number(minMatch[1]);
        nextDraft.dailyMinutes = Math.min(Math.max(mins, 60), 360);
        capturedNotes.push(`${nextDraft.dailyMinutes} mins/day`);
        understoodSomething = true;
      } else if (bareNum) {
        const val = Number(bareNum[1]);
        const mins = val <= 12 ? Math.round(val * 60) : Math.round(val);
        nextDraft.dailyMinutes = Math.min(Math.max(mins, 60), 360);
        understoodSomething = true;
      }
    }

    // Parse Primary Score Blocker from free text
    if (!nextDraft.primaryBlocker || currentStep === "SCORE_BLOCKER") {
      if (/\b(speed|slow|time\s+runs?\s+out|time\s+management|समय|स्पीड)\b/i.test(text)) {
        nextDraft.primaryBlocker = "SPEED";
        capturedNotes.push("speed & pacing focus");
        understoodSomething = true;
      } else if (
        /\b(negative|silly|trap|accuracy|careless|guess|नेगेटिव|गलती)\b/i.test(text)
      ) {
        nextDraft.primaryBlocker = "ACCURACY_TRAPS";
        capturedNotes.push("negative-mark trap control");
        understoodSomething = true;
      } else if (
        /\b(forget|forgetting|retention|memory|remember|recall|भूल)\b/i.test(text)
      ) {
        nextDraft.primaryBlocker = "RETENTION";
        capturedNotes.push("formula retention");
        understoodSomething = true;
      } else if (
        currentStep === "SCORE_BLOCKER" &&
        /\b(concept|concepts|basic|basics|formula|formulas|doubt|understand|कॉन्सेप्ट)\b/i.test(
          text
        )
      ) {
        nextDraft.primaryBlocker = "CONCEPTS";
        understoodSomething = true;
      }
    }

    // Parse Subjects for WEAK_SUBJECTS / STRONG_SUBJECTS or explicit "weak in X"
    const matchedSubjs = matchExamSubjectsFromText(text, examSubjects);
    if (currentStep === "WEAK_SUBJECTS") {
      if (/\b(all|equal|balanced|none|skip|sab|बराबर)\b/i.test(text)) {
        nextDraft.weakSubjects = [];
        understoodSomething = true;
      } else if (matchedSubjs.length > 0) {
        nextDraft.weakSubjects = matchedSubjs;
        understoodSomething = true;
      }
    } else if (currentStep === "STRONG_SUBJECTS") {
      if (/\b(none|no|nothing|skip|normal|कोई\s*नहीं)\b/i.test(text)) {
        nextDraft.strongSubjects = [];
        understoodSomething = true;
      } else if (matchedSubjs.length > 0) {
        nextDraft.strongSubjects = matchedSubjs.filter(
          (s) => !(nextDraft.weakSubjects || []).includes(s)
        );
        understoodSomething = true;
      }
    } else if (
      nextDraft.weakSubjects === undefined &&
      matchedSubjs.length > 0 &&
      /\b(weak|tough|hard|struggle|problem\s+in|कमजोर|कठिन)\b/i.test(text)
    ) {
      nextDraft.weakSubjects = matchedSubjs;
      capturedNotes.push(`priority on ${matchedSubjs.join(", ")}`);
      understoodSomething = true;
    }

    // Parse Mock Preference
    if (!nextDraft.mockPreference || currentStep === "MOCK_PREFERENCE") {
      if (/\b(skip\s*mock|no\s*mock|without\s*mock|topics?\s+only|नहीं)\b/i.test(text)) {
        nextDraft.mockPreference = "NO";
        capturedNotes.push("skipping mocks this week");
        understoodSomething = true;
      } else if (/\b(2\s*mock|two\s*mock|twice)\b/i.test(text)) {
        nextDraft.mockPreference = "TWO_PER_WEEK";
        understoodSomething = true;
      } else if (/\b(1\s*mock|one\s*mock|weekly\s*mock|weekend\s*mock)\b/i.test(text)) {
        nextDraft.mockPreference = "YES";
        understoodSomething = true;
      } else if (
        currentStep === "MOCK_PREFERENCE" &&
        /\b(auto|smart|mentor|yes|ok|recommend)\b/i.test(text)
      ) {
        nextDraft.mockPreference = "AUTO";
        understoodSomething = true;
      }
    }
  }

  const nextStep = getNextMentorStep(nextDraft, examSubjects);
  const lang = nextDraft.language;

  if (!understoodSomething && currentStep !== "IDLE_GREETING") {
    const clarify =
      lang === "Hindi"
        ? "मैं यह विकल्प ठीक से समझ नहीं पाया — कृपया नीचे दिए गए बटन में से एक चुनें ताकि आपका प्लान एकदम सटीक बने!"
        : lang === "Hinglish"
        ? "Main yeh choice exact catch nahi kar paya — neeche diye gaye quick chips mein se ek tap karein taaki aapka plan 100% accurate bane!"
        : "I didn't quite catch that option — tap one of the quick choices below (or type a keyword like *Beginner* or *2 hours*) so I tailor your plan accurately!";
    return {
      updatedDraft: nextDraft,
      nextStep: currentStep,
      ackLine: clarify,
      understood: false,
    };
  }

  // Build crisp, context-aware Mentor Reaction before asking the next question
  let ackLine = "";
  if (currentStep === "IDLE_GREETING") {
    const extra =
      capturedNotes.length > 0 ? ` (already noted: **${capturedNotes.join(", ")}**)` : "";
    ackLine =
      lang === "Hindi"
        ? `बहुत बढ़िया! चलिए **${examName}** के लिए आपका प्लान तैयार करते हैं${extra}। 🎯`
        : lang === "Hinglish"
        ? `Awesome! Chaliye **${examName}** ke liye aapka tailored plan banate hain${extra}. 🎯`
        : `Awesome — let's build your tailored **${examName}** plan${extra}! 🎯`;
  } else if (currentStep === "PREP_STAGE") {
    ackLine =
      nextDraft.prepStage === "BEGINNER"
        ? lang === "Hindi"
          ? "समझ गया — बिल्कुल शुरुआत से! हम रोज़ाना ~50% समय बेसिक कॉन्सेप्ट और फॉर्मूलों को देंगे।"
          : "Got it — starting from basics! I'll allocate ~50% of your daily time to zero-to-basics concept lessons before PYQ drills."
        : nextDraft.prepStage === "BUILDING"
        ? "Great — building your core base! We'll pair concept shortcut sheets with chapter-wise official PYQs."
        : nextDraft.prepStage === "REVISION"
        ? "Final revision mode locked in — we'll maximize high-density PYQ sprints and exam-hall shift benchmarks!"
        : "Solid mid-prep stage! We'll focus on 30-second shortcuts and accuracy-boosting PYQ drills.";
  } else if (currentStep === "EXAM_TIMELINE") {
    ackLine =
      nextDraft.examTimeline === "UNDER_30_DAYS"
        ? "Under 30 days left — crash-priority mode activated! High-weightage chapters go straight to the top."
        : nextDraft.examTimeline === "1_TO_3_MONTHS"
        ? "1–3 months is the ideal window to eliminate weak chapters and sharpen section speed."
        : "Great timeline — we have room for systematic chapter coverage plus spaced revision.";
  } else if (currentStep === "WEAK_SUBJECTS") {
    ackLine =
      nextDraft.weakSubjects && nextDraft.weakSubjects.length > 0
        ? `Noted — **${nextDraft.weakSubjects.join(", ")}** will get **~60% priority weight** in your 7-day rotation!`
        : "Got it — I'll keep an even, weightage-balanced schedule across all syllabus subjects.";
  } else if (currentStep === "STRONG_SUBJECTS") {
    ackLine =
      nextDraft.strongSubjects && nextDraft.strongSubjects.length > 0
        ? `Smart move — I'll keep **${nextDraft.strongSubjects.join(", ")}** on lighter maintenance so more energy goes to your priority topics.`
        : "All set — keeping normal syllabus weight on the remaining subjects.";
  } else if (currentStep === "SCORE_BLOCKER") {
    ackLine =
      nextDraft.primaryBlocker === "SPEED"
        ? "Speed locked in — I'm switching your practice blocks to **<40s/Q Timed Speed Sprints**!"
        : nextDraft.primaryBlocker === "ACCURACY_TRAPS"
        ? "Got it — I'll schedule **Negative-Mark Trap & Mistake Log Cleanups** on alternating days."
        : nextDraft.primaryBlocker === "RETENTION"
        ? "Makes sense — I'll weave **Spaced Revision & Vault Flashcard Drills** directly into your week."
        : "Concept clarity comes first — every chapter will open with a **Guided AI Tutor Lesson** before PYQs.";
  } else if (currentStep === "DAILY_HOURS") {
    ackLine = `Perfect — **${nextDraft.dailyMinutes} minutes/day** locked in without burnout.`;
  } else if (currentStep === "MOCK_PREFERENCE") {
    ackLine = "All diagnostic inputs complete! Designing your personalized 7-day schedule now...";
  }

  return {
    updatedDraft: nextDraft,
    nextStep,
    ackLine,
    understood: true,
  };
}

export function finalizeDraftToIntake(
  draft: MentorSessionDraft
): StudyPlannerIntake {
  return {
    prepStage: draft.prepStage || "INTERMEDIATE",
    examTimeline: draft.examTimeline || "1_TO_3_MONTHS",
    weakSubjects: draft.weakSubjects || [],
    strongSubjects: draft.strongSubjects || [],
    primaryBlocker: draft.primaryBlocker || "CONCEPTS",
    dailyMinutes: draft.dailyMinutes || 120,
    mockPreference: draft.mockPreference || "AUTO",
    language: draft.language || "English",
  };
}
