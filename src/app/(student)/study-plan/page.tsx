"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Sparkles,
  CheckCircle2,
  Circle,
  BookOpen,
  Target,
  RotateCcw,
  ArrowRight,
  ArrowUp,
  Layers,
  Loader2,
  MessageSquare,
  X,
  Check,
  Globe,
  ChevronDown,
  Mic,
  Volume2,
  Square,
  Plus,
  AudioLines,
  Zap,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import AiMarkdown from "@/components/ai/AiMarkdown";
import LiveVoiceOrbOverlay from "@/components/ai/LiveVoiceOrbOverlay";
import { useVoiceDictation } from "@/lib/ai/useVoiceDictation";
import type {
  MentorPlanActionType,
  StudyPlannerIntake,
} from "@/lib/ai/studyPlannerEngine";
import type { MentorDraftSlots } from "@/app/api/ai/study-plan/chat/route";
import type { MentorPulsePayload } from "@/app/api/ai/study-plan/route";
import {
  getExamTopicMasterySummary,
  type ExamTopicMasterySummary,
} from "@/lib/learningEngine";
import {
  DIALECT_TUTOR_LANGUAGES,
  PRIMARY_TUTOR_LANGUAGES,
  detectTargetLanguageFromUtterance,
  getLanguageConfig,
  getSavedTutorLanguage,
  normalizeTutorLanguage,
  setSavedTutorLanguage,
  type TutorLanguage,
} from "@/lib/ai/indicLanguages";
import {
  speakVernacularText,
  stopActiveSpeech,
  type SpeechProviderType,
} from "@/lib/ai/speechClient";
import { useWakeWordStandby } from "@/lib/ai/useWakeWordStandby";
import {
  createInitialMentorDraft,
  finalizeDraftToIntake,
  processStudentTurn,
} from "@/lib/ai/conversationalMentorFlow";

interface StudyPlanTaskItem {
  id: string;
  dayOffset: number;
  subjectName: string;
  chapterId: string | null;
  chapterName: string;
  taskType: "LEARN" | "PRACTICE" | "REVISION" | "MOCK" | string;
  title: string;
  reason: string | null;
  priorityScore: number;
  allocatedMinutes: number;
  questionCount: number;
  actionUrl: string;
  completed: boolean;
}

interface StudyPlanRecord {
  id: string;
  targetExam: string;
  dailyMinutes: number;
  examDate: string | null;
  language: string;
  aiSummary: string | null;
  createdAt: string;
  tasks: StudyPlanTaskItem[];
}

interface TelemetrySnapshot {
  attemptCount: number;
  avgAccuracy: number | null;
  weakChapters: Array<{
    chapterName: string;
    subjectName: string;
    accuracy: number;
  }>;
  latestNoticeTitle: string | null;
}

interface MentorChatMessage {
  id: string;
  role: "mentor" | "user";
  markdown: string;
  isPlanReveal?: boolean;
  actionSummary?: string | null;
}

type MentorCheckInMode =
  | "POST_TEST_DEBRIEF"
  | "ABSENCE_ACCOUNTABILITY"
  | "DAILY_MOMENTUM";

const CHECKIN_STORAGE_PREFIX = "pp_mentor_checkin_v1_";

function buildPersonalMentorCheckIn(params: {
  examName: string;
  language: TutorLanguage;
  pulse: MentorPulsePayload | null;
  mastery: ExamTopicMasterySummary | null;
  todayTasks: StudyPlanTaskItem[];
  lastDebriefedAttemptId?: string | null;
}): {
  mode: MentorCheckInMode;
  badgeLabel: string;
  greeting: string;
  chips: string[];
} {
  const {
    examName,
    language,
    pulse,
    mastery,
    todayTasks,
    lastDebriefedAttemptId,
  } = params;

  const la = pulse?.latestAttempt || null;
  const isFreshAttempt = Boolean(
    la &&
      (la.id !== lastDebriefedAttemptId ||
        Date.now() - new Date(la.createdAt).getTime() < 4 * 3600 * 1000)
  );

  const overdueCount = pulse?.overdueCount || 0;
  const daysAbsent = pulse?.daysSinceLastActive || 0;
  const isAbsentOrBehind = overdueCount > 0 || daysAbsent >= 1;

  // 1. POST-TEST RESULT DEBRIEF (Student solved a test/drill!)
  if (isFreshAttempt && la) {
    const worstChap = la.worstChapter?.chapterName || mastery?.weakestTopics?.[0]?.chapterName || null;
    const swapNoteEn =
      la.panicSwaps > 0
        ? ` You changed options on **${la.panicSwaps} question${la.panicSwaps > 1 ? "s" : ""}** that turned wrong`
        : "";
    const slowNoteEn =
      la.slowCount > 0
        ? `${swapNoteEn ? " and" : " You"} spent **>90s on ${la.slowCount} question${la.slowCount > 1 ? "s" : ""}**`
        : "";
    const leakSentenceEn =
      swapNoteEn || slowNoteEn
        ? `${swapNoteEn}${slowNoteEn}.`
        : la.rushGuesses >= 2
        ? ` Watch out for fast **<7s guesses (${la.rushGuesses} wrong)** hurting negative marking.`
        : "";

    if (language === "Hindi") {
      return {
        mode: "POST_TEST_DEBRIEF",
        badgeLabel: "🎯 टेस्ट रिज़ल्ट रिव्यू",
        greeting: `मैंने अभी आपका हालिया टेस्ट **${la.examName}** देखा — आपने **${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%)** सही किए।${
          la.panicSwaps > 0
            ? ` आपने **${la.panicSwaps} सवालों** में विकल्प बदलकर गलती की।`
            : la.slowCount > 0
            ? ` **${la.slowCount} सवालों** में 90 सेकंड से ज़्यादा समय लगा।`
            : ""
        }${
          worstChap
            ? ` सबसे ज़्यादा ध्यान **${worstChap}** पर देने की ज़रूरत है — क्या मैं आज के प्लान में इसका 20-मिनट सुधार सेशन जोड़ दूँ?`
            : " बताइए, आज किस हिस्से को पहले मज़बूत करें?"
        }`,
        chips: [
          worstChap
            ? `हाँ, ${worstChap} का 20m सेशन आज जोड़ें`
            : "कमज़ोर चैप्टर का 20m सेशन जोड़ें",
          "गलत सवालों और नेगेटिव मार्किंग को कैसे रोकूँ?",
          "आज समय कम है — सिर्फ़ 25 मिनट का प्लान करें",
        ],
      };
    }

    if (language === "Bhojpuri") {
      return {
        mode: "POST_TEST_DEBRIEF",
        badgeLabel: "🎯 टेस्ट रिज़ल्ट चर्चा",
        greeting: `रउआ के हाल के टेस्ट **${la.examName}** हम देखनी हँ — **${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%)** सवाल सही भइल बा।${
          worstChap
            ? ` **${worstChap}** में सबसे जादा गलती भइल बा। का हम आज के प्लान में 20 मिनट के ट्रिक क्लास जोड़ दीं?`
            : " बताईं आज कइसे सुधार कइल जाव?"
        }`,
        chips: [
          worstChap
            ? `हाँ, ${worstChap} के 20m क्लास आज जोड़ीं`
            : "कमजोर चैप्टर आज प्लान में जोड़ीं",
          "निगेटिव मार्किंग कइसे कम करीं?",
          "आज खाली 25 मिनट टाइम बा",
        ],
      };
    }

    if (language === "Awadhi") {
      return {
        mode: "POST_TEST_DEBRIEF",
        badgeLabel: "🎯 टेस्ट रिज़ल्ट समीक्षा",
        greeting: `भइया हम आप के ताज़ा टेस्ट **${la.examName}** देखेन — **${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%)** सही भा हवै।${
          worstChap
            ? ` **${worstChap}** मा सुधार के जरूरत हवै — का आज के प्लान मा 20 मिनट के शॉर्टकट सेशन जोड़ि देईं?`
            : " बतावा आज कउन भाग पहिले सुधारा जाय?"
        }`,
        chips: [
          worstChap
            ? `हाँ, ${worstChap} के 20m सेशन जोड़ा`
            : "कमजोर टॉपिक आज के प्लान मा जोड़ा",
          "निगेटिव मार्किंग से कइसे बचीं?",
          "आज खाली 25 मिनट समय हवै",
        ],
      };
    }

    if (language === "Urdu") {
      return {
        mode: "POST_TEST_DEBRIEF",
        badgeLabel: "🎯 ٹیسٹ رزلٹ تجزیہ",
        greeting: `میں نے ابھی آپ کا حالیہ ٹیسٹ **${la.examName}** دیکھا — آپ نے **${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%)** سوالات درست حل کیے۔${
          worstChap
            ? ` سب سے زیادہ توجہ **${worstChap}** پر دینے کی ضرورت ہے — کیا میں آج کے پلان میں اس کا 20 منٹ کا شارٹ کٹ سیشن شامل کر دوں؟`
            : " بتائیے آج کس حصے پر پہلے کام کریں؟"
        }`,
        chips: [
          worstChap
            ? `جی ہاں، ${worstChap} کا 20m سیشن شامل کریں`
            : "کمزोर باب آج کے پلان میں شامل کریں",
          "نیگیٹو مارکنگ کیسے کم کروں؟",
          "آج صرف 25 منٹ کا وقت ہے",
        ],
      };
    }

    if (language === "Hinglish") {
      return {
        mode: "POST_TEST_DEBRIEF",
        badgeLabel: "🎯 Post-Test Debrief",
        greeting: `Maine abhi aapka recent **${la.examName}** attempt check kiya — **${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%)** correct hue.${leakSentenceEn}${
          worstChap
            ? ` Sabse zyada marks **${worstChap}** mein kate hain — kya main aaj ke plan ke top par iska 20-min concept + shortcut fix add kar doon?`
            : " Batayein aaj pehle kis weak area ko fix karein?"
        }`,
        chips: [
          worstChap
            ? `Haan, ${worstChap} ka 20m fix aaj add karo`
            : "Weak chapter ka 20m fix add karo",
          "Option swaps aur negative marking kaise rokein?",
          "Aaj sirf 25 mins hain — crunch today",
        ],
      };
    }

    return {
      mode: "POST_TEST_DEBRIEF",
      badgeLabel: "🎯 Post-Test Debrief",
      greeting: `I just reviewed your **${la.examName}** session (**${la.correctCount}/${la.answeredCount}** correct, **${la.accuracyPct}%**).${leakSentenceEn}${
        worstChap
          ? ` **${worstChap}** cost you the most marks — want me to slot a 20-minute shortcut & concept fix at the top of Today's plan?`
          : " How did the paper feel — speed issue or concept traps?"
      }`,
      chips: [
        worstChap
          ? `Add 20m ${worstChap} fix to Today`
          : "Add 20m remedial block to Today",
        "Why am I losing marks to swaps & speed?",
        "Only 25 mins today — compress schedule",
      ],
    };
  }

  // 2. ABSENCE / MISSED-DAY ACCOUNTABILITY CHECK-IN
  if (isAbsentOrBehind) {
    const gapLabel =
      daysAbsent >= 2 ? `${daysAbsent} days` : "yesterday";
    const overdueNote =
      overdueCount > 0
        ? `**${overdueCount} study block${overdueCount > 1 ? "s" : ""}** (${pulse?.overdueChapters.slice(0, 2).join(", ")})`
        : "your scheduled blocks";

    if (language === "Hindi") {
      return {
        mode: "ABSENCE_ACCOUNTABILITY",
        badgeLabel: "👋 अनुपस्थिति चेक-इन",
        greeting: `कल आपकी पढ़ाई छूट गई और ${
          overdueCount > 0 ? `**${overdueCount} स्टडी ब्लॉक्स** बाकी हैं` : "पिछला लक्ष्य अधूरा रह गया"
        }। सच-सच बताइए, क्यों अनुपस्थित रहे — कॉलेज/काम की व्यस्तता थी, तबीयत ठीक नहीं थी, या कोई चैप्टर बहुत कठिन लग रहा था? कारण बताइए ताकि मैं आज का प्लान उसी हिसाब से सेट करूँ।`,
        chips: [
          "कॉलेज/काम में व्यस्त था — बैकलॉग एडजस्ट करें",
          "टॉपिक बहुत कठिन लगा — बेसिक से समझाएं",
          "तबीयत ठीक नहीं थी — आज हल्का रखें",
          "ध्यान भटक गया था — आज 25m से वापसी",
        ],
      };
    }

    if (language === "Bhojpuri") {
      return {
        mode: "ABSENCE_ACCOUNTABILITY",
        badgeLabel: "👋 गैरहाजिरी चेक-इन",
        greeting: `काल्ह रउआ पढ़ाई ना कइनी हँ अउर पिछला ब्लॉक बाचल बा। साफ-साफ बताईं काहे छूट गइल — कॉलेज/काम रहे, तबीयत खराब रहे, कि कवनो चैप्टर बहुत भारी लगत रहे? बताईं त हम आज के शेड्यूल ठीक कर दीं।`,
        chips: [
          "कॉलेज/काम में व्यस्त रहनी — शेड्यूल बाँट दीं",
          "चैप्टर कठिन लगत रहे — बेसिक से सिखाईं",
          "तबीयत ठीक ना रहे — आज हल्का रखीं",
          "ध्यान भटक गइल रहे — 25m से शुरू करीं",
        ],
      };
    }

    if (language === "Awadhi") {
      return {
        mode: "ABSENCE_ACCOUNTABILITY",
        badgeLabel: "👋 गैरहाजिरी चेक-इन",
        greeting: `काल्हि आप पढ़ाई मा नाहीं रहे अउर पिछला ब्लॉक बाकी हवै। बतावा भइया काहे छूटि गवा — कॉलेज/काम रहा, तबीयत नरम रही, या कउनो टॉपिक कठिन लागिस? बतावा तौ आज के प्लान ठीक करि देईं।`,
        chips: [
          "कॉलेज/काम मा व्यस्त रहेन — बैकलॉग बाँटि देईं",
          "टॉपिक कठिन लागिस — बेसिक से सिखावा",
          "तबीयत ठीक नाहीं रही — आज हल्का रखा",
          "मन भटकि गवा रहा — 25m से सुरुआत करा",
        ],
      };
    }

    if (language === "Urdu") {
      return {
        mode: "ABSENCE_ACCOUNTABILITY",
        badgeLabel: "👋 غیر حاضری چیک اِن",
        greeting: `کل آپ کی پڑھائی چھوٹ گئی اور پچھلے اسٹڈی بلاکس باقی ہیں۔ ایمانداری سے بتائیے غیر حاضری کی وجہ کیا تھی — کالج یا کام کی مصروفیت، طبیعت ناساز، یا کوئی باب بہت مشکل لگا؟ وجہ بتائیں تاکہ میں آج کا پلان اسی حساب سے ترتیب دوں۔`,
        chips: [
          "کالج/کام کی مصروفیت تھی — بیک لاگ تقسیم کریں",
          "موضوع بہت مشکل لگا — بنیاد سے سکھائیں",
          "طبیعت ٹھیک نہیں تھی — آج ہلکا رکھیں",
          "توجہ بھٹک گئی تھی — 25 منٹ سے واپسی",
        ],
      };
    }

    if (language === "Hinglish") {
      return {
        mode: "ABSENCE_ACCOUNTABILITY",
        badgeLabel: "👋 Missed-Day Check-In",
        greeting: `Hey, aap ${gapLabel} absent the aur ${overdueNote} pending hain. Honestly batayein — kyun miss hua? College/work busy tha, health down thi, ya koi chapter bahut tough lag raha tha? Reason batayein taaki main bina overload kiye aaj ka plan rebalance kar doon.`,
        chips: [
          "College / work busy tha — backlog rebalance karo",
          "Topic bahut hard laga — basics se padhao",
          "Health / tired tha — aaj light rakho",
          "Distract ho gaya tha — 25m quick restart do",
        ],
      };
    }

    return {
      mode: "ABSENCE_ACCOUNTABILITY",
      badgeLabel: "👋 Missed-Day Check-In",
      greeting: `I noticed you were away ${gapLabel} and ${overdueNote} are still pending. No guilt — just tell me honestly why you missed it (busy with college/work, health, or stuck on a tough chapter) so I can adjust today's plan the right way.`,
      chips: [
        "Busy with college/work — rebalance backlog",
        "Topic felt too hard — switch to basics first",
        "Wasn't feeling well — lighten today's load",
        "Got distracted — give me a 25m quick win",
      ],
    };
  }

  // 3. DAILY MOMENTUM / MASTERY & PLATEAU CHECK-IN
  const doneToday = todayTasks.filter((t) => t.completed).length;
  const pendingToday = todayTasks.filter((t) => !t.completed);
  const nextTask = pendingToday[0];
  const weakMastery = mastery?.weakestTopics?.[0];

  const masteryLineEn = weakMastery
    ? ` Your tracked mastery in **${weakMastery.chapterName}** is **${weakMastery.masteryPct}%**, so keep focus sharp there.`
    : pulse?.isPlateau
    ? ` Your last 3 test accuracies (**${pulse.lastThreeAccuracies.join("% → ")}%**) have plateaued — clear your error vault before taking another mock.`
    : "";

  if (language === "Hindi") {
    return {
      mode: "DAILY_MOMENTUM",
      badgeLabel: "🔥 पर्सनल मेंटर लाइव",
      greeting:
        doneToday > 0 && pendingToday.length === 0
          ? `शानदार! आपने आज के सभी **${doneToday} स्टडी ब्लॉक्स** पूरे कर लिए हैं। अगर कोई डाउट है या कल का लोड बदलना है तो मुझसे पूछें।`
          : `आज के **${todayTasks.length}** ब्लॉक्स में से **${doneToday}** पूरे हुए हैं।${
              nextTask
                ? ` अभी सबसे ज़रूरी ब्लॉक **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)** है।`
                : ""
            }${
              weakMastery
                ? ` **${weakMastery.chapterName}** में आपकी मास्टरी अभी **${weakMastery.masteryPct}%** है।`
                : ""
            }`,
      chips: [
        "मेरे पिछले टेस्ट रिज़ल्ट का विश्लेषण करें",
        "कल मैं अनुपस्थित था — बैकलॉग एडजस्ट करें",
        "आज सिर्फ़ 25 मिनट का समय है",
        "मॉक स्कोर अटक गया है — क्या बदलूँ?",
      ],
    };
  }

  if (language === "Bhojpuri") {
    return {
      mode: "DAILY_MOMENTUM",
      badgeLabel: "🔥 पर्सनल मेंटर लाइव",
      greeting: `आज के **${todayTasks.length}** ब्लॉक में से **${doneToday}** पूरा भइल बा।${
        nextTask
          ? ` अबहीं सबसे पहिले **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)** निपटाईं।`
          : ""
      } कवनो दिक्कत या टेस्ट के सवाल बा त सीधा हमसे पूछीं!`,
      chips: [
        "हमरा पिछला टेस्ट रिज़ल्ट के हिसाब से बताईं",
        "काल्ह पढ़ाई छूट गइल रहे — शेड्यूल बाँट दीं",
        "आज खाली 25 मिनट टाइम बा",
        "मॉक में नंबर नइखे बढ़त — का करीं?",
      ],
    };
  }

  if (language === "Awadhi") {
    return {
      mode: "DAILY_MOMENTUM",
      badgeLabel: "🔥 पर्सनल मेंटर लाइव",
      greeting: `आज के **${todayTasks.length}** ब्लॉक मा से **${doneToday}** पूरा भा हवै।${
        nextTask
          ? ` अबहीं सबसे पहिले **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)** पूरा करा।`
          : ""
      } कउनो सवाल या शेड्यूल मा बदलाव चाही तौ हमसे बतावा!`,
      chips: [
        "पिछले टेस्ट रिज़ल्ट के हिसाब से सलाह देईं",
        "काल्हि हम नाहीं पढ़ि पायेन — प्लान बाँटि देईं",
        "आज खाली 25 मिनट समय हवै",
        "मॉक मा नंबर अटक गवा हवै — का करीं?",
      ],
    };
  }

  if (language === "Urdu") {
    return {
      mode: "DAILY_MOMENTUM",
      badgeLabel: "🔥 پرسنل مینٹر لائیو",
      greeting: `آج کے **${todayTasks.length}** بلاکس میں سے **${doneToday}** مکمل ہو چکے ہیں۔${
        nextTask
          ? ` اس وقت آپ کا سب سے اہم ہدف **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)** ہے۔`
          : ""
      } ٹیسٹ کے نتائج، غیر حاضری یا شیڈول کی تبدیلی کے لیے مجھ سے پوچھیں۔`,
      chips: [
        "میرے پچھلے ٹیسٹ کے نتیجے کا تجزیہ کریں",
        "کل میں غیر حاضر تھا — بیک لاگ ترتیب دیں",
        "آج صرف 25 منٹ کا وقت ہے",
        "ماک اسکور رک گیا ہے — کیا تبدیل کروں؟",
      ],
    };
  }

  if (language === "Hinglish") {
    return {
      mode: "DAILY_MOMENTUM",
      badgeLabel: "🔥 Personal Mentor Live",
      greeting:
        doneToday > 0 && pendingToday.length === 0
          ? `Superb discipline! Aapne aaj ke saare **${doneToday} blocks** complete kar liye hain. Next mock strategy ya revision par baat karni ho toh poochein.`
          : `Aaj **${doneToday}/${todayTasks.length}** blocks done hain.${
              nextTask
                ? ` Abhi aapka #1 focus **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)** hai.`
                : ""
            }${masteryLineEn}`,
      chips: [
        "Analyze my last test result",
        "Kal absent tha — backlog rebalance karo",
        "Aaj sirf 25 mins hain (Crunch Today)",
        "Mock score stuck hai — kya change karoon?",
      ],
    };
  }

  return {
    mode: "DAILY_MOMENTUM",
    badgeLabel: "🔥 Personal Mentor Live",
    greeting:
      doneToday > 0 && pendingToday.length === 0
        ? `Great consistency — you finished all **${doneToday} study blocks** for **${examName}** today! Ask me anything about your mock strategy or tomorrow's focus.`
        : `You've completed **${doneToday}/${todayTasks.length}** blocks today.${
            nextTask
              ? ` Your #1 priority right now is **${nextTask.chapterName} (${nextTask.allocatedMinutes}m)**.`
              : ""
          }${masteryLineEn}`,
    chips: [
      "Analyze my last test result",
      "I missed yesterday — rebalance my plan",
      "Only 25 mins today (Crunch Mode)",
      "My mock score is stuck — what should I change?",
    ],
  };
}

type VoiceState = "idle" | "recording" | "transcribing";

const INTAKE_STORAGE_PREFIX = "pp_planner_intake_v2_";

function parsePlanSummaryAndIntake(rawSummary: string | null | undefined): {
  cleanSummary: string | null;
  embeddedIntake: Partial<StudyPlannerIntake> | null;
} {
  if (!rawSummary) return { cleanSummary: null, embeddedIntake: null };
  const match = rawSummary.match(/<!--INTAKE:([\s\S]*?)-->/);
  let embeddedIntake: Partial<StudyPlannerIntake> | null = null;
  if (match && match[1]) {
    try {
      embeddedIntake = JSON.parse(match[1]);
    } catch {}
  }
  const cleanSummary = rawSummary
    .replace(/\s*<!--INTAKE:[\s\S]*?-->\s*/g, "")
    .trim();
  return { cleanSummary: cleanSummary || null, embeddedIntake };
}

function getTodayOffsetFromCreatedAt(createdAt?: string | null): number {
  if (!createdAt) return 0;
  const ms = new Date(createdAt).getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.min(6, Math.max(0, Math.floor((Date.now() - ms) / 86_400_000)));
}

const STAGE_LABELS: Record<string, string> = {
  BEGINNER: "Starting Basics",
  BUILDING: "Building Base",
  INTERMEDIATE: "Mid-Prep",
  REVISION: "Final Revision",
};

const TIMELINE_LABELS: Record<string, string> = {
  UNDER_30_DAYS: "< 30 Days",
  "1_TO_3_MONTHS": "1–3 Months",
  "3_TO_6_MONTHS": "3–6 Months",
  OVER_6_MONTHS: "6+ Months",
};

const BLOCKER_LABELS: Record<string, string> = {
  CONCEPTS: "Concept Clarity",
  SPEED: "Speed (<40s/Q)",
  ACCURACY_TRAPS: "Anti-Negative Traps",
  RETENTION: "Spaced Retention",
};

function buildAutonomousOpeningTurn(params: {
  examName: string;
  language: TutorLanguage;
  telemetry: TelemetrySnapshot | null;
  workflowCountdown: boolean;
  subjects: string[];
}): { greeting: string; suggestions: string[] } {
  const { examName, language, telemetry, workflowCountdown, subjects } = params;
  const weakChap = telemetry?.weakChapters?.[0];

  if (workflowCountdown) {
    const subjPills =
      subjects.length > 0
        ? subjects.slice(0, 3)
        : ["Quantitative Aptitude", "Reasoning", "General Awareness"];
    if (language === "Hindi") {
      return {
        greeting: `मैंने **${examName}** की आधिकारिक अपडेट को ध्यान में रखते हुए आपका प्लान **अंतिम रिवीजन (< 30 दिन)** मोड पर सेट कर लिया है। अगले 7 दिनों में आप किस विषय पर सबसे ज़्यादा फोकस रखना चाहते हैं और रोज़ कितने घंटे दे सकते हैं?`,
        suggestions: subjPills.map((s) => `${s}, रोज़ 3 घंटे`),
      };
    }
    if (language === "Bhojpuri") {
      return {
        greeting: `प्रणाम! **${examName}** के सरकारी अपडेट देख के हम अंतिम रिवीजन (< 30 दिन) मोड लगा देले बानी। रउआ बताईं कवन विषय सबसे कमजोर लगत बा अउर रोज केतना घंटा पढ़ाई हो पाई?`,
        suggestions: subjPills.map((s) => `${s}, रोज 3 घंटा`),
      };
    }
    if (language === "Awadhi") {
      return {
        greeting: `राम-राम! **${examName}** के सरकारी अपडेट देख के हम अंतिम रिवीजन (< 30 दिन) मोड लगाइ दिहे हन। बतावा भइया कउन विषय मा जादा मेहनत के जरूरत हवै अउर रोज केतना घंटा पढ़ि सकत हौ?`,
        suggestions: subjPills.map((s) => `${s}, रोज 3 घंटा`),
      };
    }
    if (language === "Urdu") {
      return {
        greeting: `آداب! **${examName}** کی سرکاری اپڈیٹ کے مطابق میں نے آپ کا پلان **آخری ریویژن (30 دن سے کم)** موڈ پر سیٹ کر دیا ہے۔ بتائیے آپ کس مضمون پر سب سے زیادہ توجہ دینا چاہتے ہیں اور روزانہ کتنے گھنٹے پڑھ سکتے ہیں؟`,
        suggestions: subjPills.map((s) => `${s}، روزانہ 3 گھنٹے`),
      };
    }
    if (language === "Hinglish") {
      return {
        greeting: `Maine **${examName}** ke official update ke hisaab se **Final Revision (< 30 days)** mode set kar liya hai. Agle 7 days mein aap kis subject par sabse zyada focus chahte hain aur roz kitne ghante de sakte hain?`,
        suggestions: subjPills.map((s) => `${s}, 3 hrs daily`),
      };
    }
    return {
      greeting: `I've aligned this session with the latest **${examName}** schedule in **Final Revision (< 30 days)** mode. Which subject feels toughest right now, and how many hours can you realistically put in each day?`,
      suggestions: subjPills.map((s) => `${s}, 3 hours a day`),
    };
  }

  const telemetryLineEn = weakChap
    ? `From your recent practice, **${weakChap.chapterName}** (${weakChap.accuracy}% accuracy) stands out as an easy score boost this week. `
    : "";
  const telemetryLineHi = weakChap
    ? `आपकी हाल की प्रैक्टिस में **${weakChap.chapterName}** (${weakChap.accuracy}% सटीकता) पर काम करके हम तेज़ी से स्कोर बढ़ा सकते हैं। `
    : "";
  const telemetryLineBho = weakChap
    ? `रउआ के हाल के प्रैक्टिस में **${weakChap.chapterName}** (${weakChap.accuracy}% सटीकता) के ठीक कइला से नंबर खूब बढ़ी। `
    : "";
  const telemetryLineAwa = weakChap
    ? `हाल के प्रैक्टिस मा **${weakChap.chapterName}** (${weakChap.accuracy}% सटीकता) सुधारि लेब तौ नंबर झट से बढ़ि जाई। `
    : "";
  const telemetryLineUr = weakChap
    ? `آپ کی حالیہ مشق میں **${weakChap.chapterName}** (${weakChap.accuracy}% درستگی) پر توجہ دے کر ہم تیزی سے نمبر بڑھا سکتے ہیں۔ `
    : "";
  const telemetryLineHing = weakChap
    ? `Aapki recent practice mein **${weakChap.chapterName}** (${weakChap.accuracy}% accuracy) ko fix karke hum fast marks badha sakte hain. `
    : "";

  switch (language) {
    case "Hindi":
      return {
        greeting: `नमस्ते! मैं **${examName}** के लिए आपका पर्सनल AI मेंटर हूँ। ${telemetryLineHi}शुरुआत करने के लिए बताइए — आपकी परीक्षा में अभी कितना समय बाकी है और सिलेबस कितना पूरा हुआ है?`,
        suggestions: [
          "लगभग 2 महीने बाकी हैं, आधा सिलेबस हुआ है",
          "30 दिन से कम बचे हैं, रिवीजन करना है",
          "अभी बिल्कुल शुरुआत से कर रहा हूँ",
        ],
      };
    case "Bhojpuri":
      return {
        greeting: `प्रणाम! हम **${examName}** खातिर रउआ के पर्सनल AI मेंटर बानी। ${telemetryLineBho}सबसे पहिले बताईं — परीक्षा में अबहीं केतना समय बाचल बा अउर सिलेबस केतना भइल बा?`,
        suggestions: [
          "2 महीना बाचल बा, आधा सिलेबस भइल बा",
          "30 दिन से कम बा, रिवीजन करे के बा",
          "अभी एकदम जीरो से शुरू करत बानी",
        ],
      };
    case "Awadhi":
      return {
        greeting: `राम-राम! हम **${examName}** बरे आप के पर्सनल AI मेंटर अही। ${telemetryLineAwa}सबसे पहिले बतावा — परीक्षा मा अबहीं केतना समय बाकी हवै अउर सिलेबस केतना पूरा भा हवै?`,
        suggestions: [
          "2 महीना बाकी हवै, आधा सिलेबस भा हवै",
          "30 दिन से कम बचे हवैं, रिवीजन करै का हवै",
          "अबहीं एकदम सुरुआत से तैयारी करत हन",
        ],
      };
    case "Urdu":
      return {
        greeting: `آداب! میں **${examName}** کے لیے آپ کا ذاتی AI اسٹڈی مینٹر ہوں۔ ${telemetryLineUr}شروعات کرنے کے لیے بتائیے — آپ کے امتحان میں ابھی کتنا وقت باقی ہے اور نصاب کتنا مکمل ہوا ہے؟`,
        suggestions: [
          "تقریباً 2 ماہ باقی ہیں، آدھا نصاب مکمل ہے",
          "30 دن سے کم باقی ہیں، ریویژن کرنا ہے",
          "ابھی بالکل شروعات سے تیاری کر رہا ہوں",
        ],
      };
    case "Hinglish":
      return {
        greeting: `Hey! Main **${examName}** ke liye aapka personal AI Study Mentor hoon. ${telemetryLineHing}Sabse pehle batayein — aapke exam mein abhi kitna time bacha hai aur syllabus kitna cover hua hai?`,
        suggestions: [
          "Around 2 months left, 50% syllabus done",
          "30 days se kam hain, final revision",
          "Abhi bilkul basics se start kar raha hoon",
        ],
      };
    case "Marathi":
      return {
        greeting: `नमस्कार! मी **${examName}** साठी तुमचा वैयक्तिक AI अभ्यास मार्गदर्शक आहे. सुरुवात करण्यासाठी सांगा — तुमच्या परीक्षेला किती वेळ उरला आहे आणि अभ्यासक्रम किती पूर्ण झाला आहे?`,
        suggestions: [
          "सुमारे २ महिने उरलेत, अर्धा अभ्यासक्रम पूर्ण",
          "३० दिवसांपेक्षा कमी वेळ, उजळणी करायची आहे",
          "मी अगदी सुरुवातीपासून तयारी करत आहे",
        ],
      };
    case "Bengali":
      return {
        greeting: `নমস্কার! আমি **${examName}**-এর জন্য আপনার ব্যক্তিগত AI মেন্টর। প্রথমে বলুন — আপনার পরীক্ষার আর কতদিন বাকি আছে এবং সিলেবাস কতটা শেষ হয়েছে?`,
        suggestions: [
          "প্রায় ২ মাস বাকি, অর্ধেক সিলেবাস শেষ",
          "৩০ দিনের কম বাকি, রিভিশন দরকার",
          "একেবারে শুরু থেকে প্রস্তুতি নিচ্ছি",
        ],
      };
    case "Tamil":
      return {
        greeting: `வணக்கம்! நான் **${examName}** தேர்வுக்கான உங்கள் தனிப்பட்ட AI வழிகாட்டி. முதலில் சொல்லுங்கள் — உங்கள் தேர்வுக்கு இன்னும் எவ்வளவு காலம் உள்ளது, பாடத்திட்டம் எவ்வளவு முடிந்துள்ளது?`,
        suggestions: [
          "சுமார் 2 மாதங்கள் உள்ளன, பாதி முடிந்தது",
          "30 நாட்களுக்கும் குறைவு, திருப்புதல்",
          "இப்போதுதான் அடிப்படையிலிருந்து தொடங்குகிறேன்",
        ],
      };
    case "Telugu":
      return {
        greeting: `నమస్కారం! నేను **${examName}** కోసం మీ వ్యక్తిగత AI స్టడీ మెంటార్‌ని. ముందుగా చెప్పండి — మీ పరీక్షకు ఇంకా ఎంత సమయం ఉంది మరియు సిలబస్ ఎంత పూర్తయింది?`,
        suggestions: [
          "సుమారు 2 నెలలు ఉంది, సగం సిలబస్ పూర్తయింది",
          "30 రోజుల కంటే తక్కువ, రివిజన్ కావాలి",
          "ఇప్పుడే బేసిక్స్ నుండి ప్రారంభిస్తున్నాను",
        ],
      };
    default:
      return {
        greeting: `Hi! I'm your personal AI mentor for **${examName}**. ${telemetryLineEn}To get started, how much time do you have until your exam, and roughly where are you in the syllabus right now?`,
        suggestions: [
          "About 2 months left, halfway through",
          "Under 30 days left — final revision",
          "Just starting from the basics",
        ],
      };
  }
}

export default function StudyPlanPage() {
  const { targetExam, activeUserId } = useUser();

  const [plan, setPlan] = useState<StudyPlanRecord | null>(null);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [telemetrySnapshot, setTelemetrySnapshot] =
    useState<TelemetrySnapshot | null>(null);
  const [mentorPulse, setMentorPulse] = useState<MentorPulsePayload | null>(
    null
  );
  const [masterySummary, setMasterySummary] =
    useState<ExamTopicMasterySummary | null>(null);
  const [lastDebriefedAttemptId, setLastDebriefedAttemptId] = useState<
    string | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [chatMode, setChatMode] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [savedIntake, setSavedIntake] = useState<Partial<StudyPlannerIntake>>({});

  // Persistent Active-Plan Personal Mentor Console State (VIEW B)
  const [coachMessages, setCoachMessages] = useState<MentorChatMessage[]>([]);
  const [coachChips, setCoachChips] = useState<string[]>([]);
  const [coachCheckInMode, setCoachCheckInMode] =
    useState<MentorCheckInMode>("DAILY_MOMENTUM");
  const [coachBadgeLabel, setCoachBadgeLabel] = useState<string>(
    "🔥 Personal Mentor Live"
  );
  const [coachInput, setCoachInput] = useState("");
  const [coachThinking, setCoachThinking] = useState(false);
  const [mutatingAction, setMutatingAction] = useState<string | null>(null);
  const [mutationBanner, setMutationBanner] = useState<string | null>(null);

  // Conversational AI Mentor State (13 Languages + Streaming + Voice)
  const [language, setLanguage] = useState<TutorLanguage>("English");
  const languageRef = useRef<TutorLanguage>("English");
  const [dialectMenuOpen, setDialectMenuOpen] = useState(false);

  const [draftSlots, setDraftSlots] = useState<MentorDraftSlots>({});
  const [messages, setMessages] = useState<MentorChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState("");

  const [inputText, setInputText] = useState("");
  const [mentorThinking, setMentorThinking] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planReadyInChat, setPlanReadyInChat] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice Input / Output State (Dictation + Live Voice Orb + Wake Standby)
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [twoWayLoop, setTwoWayLoop] = useState(false);
  const twoWayLoopRef = useRef(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [vadBars, setVadBars] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2]);
  const [liveVoicePreview, setLiveVoicePreview] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speakingProvider, setSpeakingProvider] =
    useState<SpeechProviderType | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const dialectMenuRef = useRef<HTMLDivElement | null>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRecRef = useRef<any>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordingRef = useRef(false);
  const audioChunksRef = useRef<Blob[]>([]);

  const activeLangConfig = getLanguageConfig(language);
  const isDialectActive = activeLangConfig.isDialect;

  const syncLanguage = (nextLang: TutorLanguage) => {
    languageRef.current = nextLang;
    setLanguage(nextLang);
    setSavedTutorLanguage(nextLang);
  };

  useEffect(() => {
    const saved = getSavedTutorLanguage();
    languageRef.current = saved;
    setLanguage(saved);

    return () => {
      stopActiveSpeech();
      cleanupRecording();
      if (streamTimerRef.current) clearInterval(streamTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (
        dialectMenuRef.current &&
        !dialectMenuRef.current.contains(e.target as Node)
      ) {
        setDialectMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${INTAKE_STORAGE_PREFIX}${targetExam}`);
      if (raw) {
        setSavedIntake(JSON.parse(raw));
      } else {
        setSavedIntake({});
      }
    } catch {
      setSavedIntake({});
    }
  }, [targetExam]);

  const animateMentorMessage = (msgId: string, fullMarkdown: string) => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    const words = fullMarkdown.split(/(\s+)/);
    if (words.length <= 4) {
      setStreamingMsgId(null);
      setStreamedText("");
      return;
    }
    let idx = 0;
    setStreamingMsgId(msgId);
    setStreamedText("");
    const stepSize = Math.max(2, Math.ceil(words.length / 26));

    streamTimerRef.current = setInterval(() => {
      idx += stepSize;
      if (idx >= words.length) {
        if (streamTimerRef.current) {
          clearInterval(streamTimerRef.current);
          streamTimerRef.current = null;
        }
        setStreamingMsgId(null);
        setStreamedText("");
      } else {
        setStreamedText(words.slice(0, idx).join(""));
      }
    }, 22);
  };

  const startNewMentorSession = (params: {
    lang?: TutorLanguage;
    telemetry?: TelemetrySnapshot | null;
    subjects?: string[];
    workflowCountdown?: boolean;
  }) => {
    const useLang = params.lang || languageRef.current;
    const useTelemetry =
      params.telemetry !== undefined ? params.telemetry : telemetrySnapshot;
    const useSubjects = params.subjects || examSubjects;
    const isCountdown = Boolean(params.workflowCountdown);

    stopActiveSpeech();
    setSpeakingMsgId(null);
    setErrorMsg(null);
    setInputText("");
    setPlanReadyInChat(false);

    const initialSlots: MentorDraftSlots = isCountdown
      ? { prepStage: "REVISION", examTimeline: "UNDER_30_DAYS" }
      : {};
    setDraftSlots(initialSlots);

    const opening = buildAutonomousOpeningTurn({
      examName: targetExam,
      language: useLang,
      telemetry: useTelemetry,
      workflowCountdown: isCountdown,
      subjects: useSubjects,
    });

    const msgId = `m-open-${Date.now()}`;
    setMessages([
      {
        id: msgId,
        role: "mentor",
        markdown: opening.greeting,
      },
    ]);
    setSuggestions(opening.suggestions);
    animateMentorMessage(msgId, opening.greeting);
  };

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    setLoading(true);
    setCoachMessages([]);
    setMutationBanner(null);

    fetch(
      `/api/ai/study-plan?targetExam=${encodeURIComponent(
        targetExam
      )}&guestId=${encodeURIComponent(activeUserId)}`,
      { headers: { "x-guest-uid": activeUserId } }
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const subjs = Array.isArray(data.examSubjects) ? data.examSubjects : [];
        const telem: TelemetrySnapshot | null = data.telemetrySnapshot || null;
        const pulse: MentorPulsePayload | null = data.mentorPulse || null;
        const localMastery = getExamTopicMasterySummary(targetExam);
        setExamSubjects(subjs);
        setTelemetrySnapshot(telem);
        setMentorPulse(pulse);
        setMasterySummary(localMastery);

        let storedDebriefId: string | null = null;
        try {
          const rawCheckin = localStorage.getItem(
            `${CHECKIN_STORAGE_PREFIX}${targetExam}`
          );
          if (rawCheckin) {
            const parsed = JSON.parse(rawCheckin);
            storedDebriefId = parsed?.lastDebriefedAttemptId || null;
            setLastDebriefedAttemptId(storedDebriefId);
          }
        } catch {}

        const urlParams =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search)
            : null;
        const isReplanRequested = urlParams?.get("replan") === "1";
        const isWorkflowCountdown = urlParams?.get("workflow") === "1";

        if (data.success && data.plan) {
          const { cleanSummary, embeddedIntake } = parsePlanSummaryAndIntake(
            data.plan.aiSummary
          );
          const cleanPlan = { ...data.plan, aiSummary: cleanSummary };
          setPlan(cleanPlan);
          setSelectedDay(getTodayOffsetFromCreatedAt(cleanPlan.createdAt));

          if (embeddedIntake) {
            setSavedIntake(embeddedIntake);
          }

          if (isReplanRequested || isWorkflowCountdown) {
            setChatMode(true);
            startNewMentorSession({
              lang: languageRef.current,
              telemetry: telem,
              subjects: subjs,
              workflowCountdown: isWorkflowCountdown,
            });
          } else {
            setChatMode(false);
          }
        } else {
          setPlan(null);
          setChatMode(true);
          startNewMentorSession({
            lang: languageRef.current,
            telemetry: telem,
            subjects: subjs,
            workflowCountdown: isWorkflowCountdown,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChatMode(true);
          startNewMentorSession({ lang: languageRef.current });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserId, targetExam]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, mentorThinking, generatingPlan, streamedText]);

  const buildAndPersistPlan = async (
    finalSlots: MentorDraftSlots,
    useLang: TutorLanguage,
    speakReveal = false
  ) => {
    if (!activeUserId) return;
    setGeneratingPlan(true);
    setSuggestions([]);
    setErrorMsg(null);

    const payloadIntake: StudyPlannerIntake = {
      prepStage: finalSlots.prepStage || "INTERMEDIATE",
      examTimeline: finalSlots.examTimeline || "1_TO_3_MONTHS",
      weakSubjects: finalSlots.weakSubjects || [],
      strongSubjects: finalSlots.strongSubjects || [],
      primaryBlocker: finalSlots.primaryBlocker || "CONCEPTS",
      dailyMinutes: finalSlots.dailyMinutes || 120,
      mockPreference: finalSlots.mockPreference || "AUTO",
      language: useLang,
    };

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          targetExam,
          guestId: activeUserId,
          ...payloadIntake,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.plan) {
        throw new Error(data.error || "Could not generate 7-day plan.");
      }

      const { cleanSummary } = parsePlanSummaryAndIntake(data.plan.aiSummary);
      const cleanPlan: StudyPlanRecord = {
        ...data.plan,
        aiSummary: cleanSummary,
      };
      setPlan(cleanPlan);
      setSelectedDay(0);
      setSavedIntake(payloadIntake);
      setCoachMessages([]);
      setMutationBanner(null);
      setPlanReadyInChat(true);

      try {
        localStorage.setItem(
          `${INTAKE_STORAGE_PREFIX}${targetExam}`,
          JSON.stringify(payloadIntake)
        );
      } catch {}

      const revealText =
        cleanSummary ||
        `Your personalized 7-day **${targetExam}** plan (${cleanPlan.dailyMinutes} mins/day) is ready!`;
      const revealId = `m-reveal-${Date.now()}`;

      setMessages((prev) => [
        ...prev,
        {
          id: revealId,
          role: "mentor",
          markdown: revealText,
          isPlanReveal: true,
        },
      ]);
      animateMentorMessage(revealId, revealText);

      if (speakReveal) {
        handleSpeakTurn(revealId, revealText, useLang);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to generate study plan.");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const sendUserTurn = async (rawText: string, fromVoice = false) => {
    const clean = rawText.trim();
    if (!clean || mentorThinking || generatingPlan) return;

    stopActiveSpeech();
    setSpeakingMsgId(null);
    setErrorMsg(null);
    setInputText("");
    setSuggestions([]);

    const userMsg: MentorChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      markdown: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setMentorThinking(true);

    try {
      const res = await fetch("/api/ai/study-plan/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          targetExam,
          examSubjects,
          language: languageRef.current,
          message: clean,
          draftSlots,
          telemetrySnapshot,
          guestId: activeUserId,
          history: messages.slice(-8).map((m) => ({
            role: m.role === "mentor" ? "model" : "user",
            text: m.markdown,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Fallback to local mentor");
      }

      const resolvedLang = normalizeTutorLanguage(data.language);
      if (resolvedLang !== languageRef.current) {
        syncLanguage(resolvedLang);
      }

      const mergedSlots: MentorDraftSlots = data.updatedSlots || draftSlots;
      setDraftSlots(mergedSlots);

      const replyId = `m-${Date.now()}`;
      const replyText = String(data.replyMarkdown || "").trim();
      setMessages((prev) => [
        ...prev,
        { id: replyId, role: "mentor", markdown: replyText },
      ]);
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      setMentorThinking(false);
      animateMentorMessage(replyId, replyText);

      if (data.readyToGenerate) {
        await buildAndPersistPlan(mergedSlots, resolvedLang, fromVoice);
      } else if (fromVoice && replyText) {
        handleSpeakTurn(replyId, replyText, resolvedLang, true);
      }
    } catch {
      // Resilient offline/quota fallback so Mentor never breaks mid-conversation
      const fallbackLang =
        languageRef.current === "Hindi" ||
        languageRef.current === "Bhojpuri" ||
        languageRef.current === "Awadhi"
          ? "Hindi"
          : languageRef.current === "Hinglish"
          ? "Hinglish"
          : "English";
      const compatDraft = {
        ...createInitialMentorDraft(fallbackLang, true),
        prepStage: draftSlots.prepStage || undefined,
        examTimeline: draftSlots.examTimeline || undefined,
        weakSubjects: draftSlots.weakSubjects ?? undefined,
        strongSubjects: draftSlots.strongSubjects ?? undefined,
        primaryBlocker: draftSlots.primaryBlocker || undefined,
        dailyMinutes: draftSlots.dailyMinutes || undefined,
        mockPreference: draftSlots.mockPreference || undefined,
      };
      const localTurn = processStudentTurn({
        currentStep: !compatDraft.examTimeline
          ? "EXAM_TIMELINE"
          : !compatDraft.prepStage
          ? "PREP_STAGE"
          : !compatDraft.dailyMinutes
          ? "DAILY_HOURS"
          : "READY_TO_BUILD",
        draft: compatDraft,
        examName: targetExam,
        examSubjects,
        rawInput: clean,
      });

      const nextLocalSlots: MentorDraftSlots = {
        prepStage: localTurn.updatedDraft.prepStage || draftSlots.prepStage,
        examTimeline:
          localTurn.updatedDraft.examTimeline || draftSlots.examTimeline,
        weakSubjects:
          localTurn.updatedDraft.weakSubjects ?? draftSlots.weakSubjects,
        dailyMinutes:
          localTurn.updatedDraft.dailyMinutes || draftSlots.dailyMinutes,
        primaryBlocker:
          localTurn.updatedDraft.primaryBlocker || draftSlots.primaryBlocker,
      };
      setDraftSlots(nextLocalSlots);
      setMentorThinking(false);

      const fallbackReply =
        localTurn.nextStep === "READY_TO_BUILD"
          ? "Perfect — I have everything needed to craft your personalized 7-day schedule!"
          : !nextLocalSlots.dailyMinutes
          ? "Got it! How many hours can you realistically dedicate to studying each day?"
          : "Makes sense! Which subject feels toughest for you right now?";

      const fId = `m-fb-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { id: fId, role: "mentor", markdown: fallbackReply },
      ]);
      animateMentorMessage(fId, fallbackReply);

      if (localTurn.nextStep === "READY_TO_BUILD") {
        const finalIntake = finalizeDraftToIntake(localTurn.updatedDraft);
        await buildAndPersistPlan(finalIntake, languageRef.current, fromVoice);
      }
    }
  };

  const handleSpeakTurn = async (
    msgId: string,
    text: string,
    overrideLang?: TutorLanguage,
    continueLoopAfter = false
  ) => {
    if (speakingMsgId === msgId) {
      stopActiveSpeech();
      setSpeakingMsgId(null);
      setSpeakingProvider(null);
      return;
    }
    setSpeakingMsgId(msgId);
    await speakVernacularText({
      text,
      language: overrideLang || languageRef.current,
      guestId: activeUserId,
      onStart: (prov) => setSpeakingProvider(prov),
      onEnd: () => {
        setSpeakingMsgId((c) => (c === msgId ? null : c));
        setSpeakingProvider(null);
        if (continueLoopAfter && twoWayLoopRef.current) {
          setTimeout(() => {
            if (twoWayLoopRef.current) {
              handleStartVoice();
            }
          }, 420);
        }
      },
    });
  };

  const cleanupRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    if (previewRecRef.current) {
      try {
        previewRecRef.current.abort();
      } catch {}
      previewRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const t of mediaStreamRef.current.getTracks()) {
        try {
          t.stop();
        } catch {}
      }
      mediaStreamRef.current = null;
    }
  };

  const handleStartVoice = async () => {
    if (mentorThinking || generatingPlan || voiceState !== "idle") return;
    stopActiveSpeech();
    setSpeakingMsgId(null);
    setErrorMsg(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMsg("Microphone recording is not supported on this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(
        (m) => {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch {
            return false;
          }
        }
      );
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        if (vadTimerRef.current) {
          clearInterval(vadTimerRef.current);
          vadTimerRef.current = null;
        }
        if (audioCtxRef.current) {
          try {
            audioCtxRef.current.close();
          } catch {}
          audioCtxRef.current = null;
        }
        if (previewRecRef.current) {
          try {
            previewRecRef.current.abort();
          } catch {}
          previewRecRef.current = null;
        }
        if (mediaStreamRef.current) {
          for (const t of mediaStreamRef.current.getTracks()) {
            try {
              t.stop();
            } catch {}
          }
          mediaStreamRef.current = null;
        }

        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          audioChunksRef.current = [];
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        const finalMime = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        audioChunksRef.current = [];

        if (blob.size < 200) {
          setLiveVoicePreview("");
          setVoiceState("idle");
          return;
        }

        setVoiceState("transcribing");
        try {
          const fd = new FormData();
          fd.append(
            "audio",
            blob,
            `mentor.${finalMime.includes("mp4") ? "m4a" : "webm"}`
          );
          fd.append("language", languageRef.current);
          if (activeUserId) fd.append("guestId", activeUserId);

          const sttRes = await fetch("/api/ai/speech/stt", {
            method: "POST",
            headers: activeUserId ? { "x-guest-uid": activeUserId } : undefined,
            body: fd,
          });
          const sttData = await sttRes.json();
          setLiveVoicePreview("");
          setVoiceState("idle");

          if (!sttRes.ok || !sttData?.success || !sttData.transcript) {
            setErrorMsg(
              sttData?.error || "Could not catch speech clearly. Please try again."
            );
            return;
          }

          const cleanTranscript = String(sttData.transcript).trim();
          const detectedLang = sttData.detectedLanguage
            ? normalizeTutorLanguage(sttData.detectedLanguage)
            : detectTargetLanguageFromUtterance({
                text: cleanTranscript,
                currentLanguage: languageRef.current,
              }).language;

          if (detectedLang !== languageRef.current) {
            syncLanguage(detectedLang);
          }

          sendUserTurn(cleanTranscript, true);
        } catch {
          setLiveVoicePreview("");
          setVoiceState("idle");
          setErrorMsg("Voice upload failed. Please type or try again.");
        }
      };

      setLiveVoicePreview("");
      setRecordingSeconds(0);
      setVoiceState("recording");
      recorder.start();

      // Attach Web Audio VAD: 1.35s silence auto-send + 5.0s idle auto-sleep guardrail
      try {
        const AudioCtx =
          typeof window !== "undefined"
            ? window.AudioContext || (window as any).webkitAudioContext
            : null;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let heardAt: number | null = null;
          let silenceAt: number | null = null;

          vadTimerRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let sq = 0;
            for (let i = 0; i < buf.length; i++) {
              const n = (buf[i] - 128) / 128;
              sq += n * n;
            }
            const rms = Math.sqrt(sq / buf.length);
            const amp = Math.min(1, Math.max(0.18, rms * 8));
            setVadBars([
              Math.max(0.18, amp * 0.55),
              Math.max(0.22, amp * 0.85),
              amp,
              Math.max(0.22, amp * 0.8),
              Math.max(0.18, amp * 0.5),
            ]);

            const now = Date.now();
            if (rms >= 0.023) {
              if (!heardAt) heardAt = now;
              silenceAt = null;
            } else if (heardAt && rms < 0.015) {
              if (!silenceAt) silenceAt = now;
              else if (now - silenceAt >= 1350) {
                if (vadTimerRef.current) {
                  clearInterval(vadTimerRef.current);
                  vadTimerRef.current = null;
                }
                if (
                  mediaRecorderRef.current &&
                  mediaRecorderRef.current.state === "recording"
                ) {
                  try {
                    mediaRecorderRef.current.stop();
                  } catch {}
                }
              }
            } else if (!heardAt && now - startedAt >= 5000) {
              cancelRecordingRef.current = true;
              cleanupRecording();
              setLiveVoicePreview("");
              setVoiceState("idle");
            }
          }, 80);
        }
      } catch {}

      const SpeechRec =
        typeof window !== "undefined"
          ? (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition
          : null;
      if (SpeechRec) {
        try {
          const preview = new SpeechRec();
          previewRecRef.current = preview;
          preview.lang = getLanguageConfig(languageRef.current).webSpeechLang;
          preview.continuous = true;
          preview.interimResults = true;
          preview.onresult = (ev: any) => {
            let txt = "";
            for (let i = 0; i < ev.results.length; i++) {
              txt += ev.results[i][0].transcript + " ";
            }
            if (txt.trim()) setLiveVoicePreview(txt.trim());
          };
          preview.onerror = () => {};
          preview.start();
        } catch {}
      }

      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
          if (s >= 24) {
            if (
              mediaRecorderRef.current &&
              mediaRecorderRef.current.state === "recording"
            ) {
              try {
                mediaRecorderRef.current.stop();
              } catch {}
            }
            return 25;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      cleanupRecording();
      setVoiceState("idle");
      setErrorMsg("Allow microphone permission in browser settings to speak.");
    }
  };

  const dictation = useVoiceDictation({
    language,
    guestId: activeUserId,
    onDictatedText: (text, det) => {
      if (det && det !== languageRef.current) {
        syncLanguage(det);
      }
      if (!chatMode && plan) {
        setCoachInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      } else {
        setInputText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      }
    },
    onError: (msg) => setErrorMsg(msg),
  });

  const wakeStandby = useWakeWordStandby({
    enabled: wakeWordEnabled,
    suspended:
      mentorThinking ||
      generatingPlan ||
      dictation.state !== "idle" ||
      liveVoiceOpen ||
      Boolean(speakingMsgId),
    language,
    onWakeOpenMic: () => {
      setLiveVoiceOpen(true);
    },
    onWakeWithDirectQuery: () => {
      setLiveVoiceOpen(true);
    },
    onUnsupported: () => {
      setWakeWordEnabled(false);
    },
  });

  const handleSelectLanguage = (nextLang: TutorLanguage) => {
    setDialectMenuOpen(false);
    const prevLang = languageRef.current;
    syncLanguage(nextLang);
    // Refresh initial greeting when user hasn't replied yet
    if (
      (chatMode || !plan) &&
      messages.length === 1 &&
      messages[0].role === "mentor" &&
      prevLang !== nextLang
    ) {
      startNewMentorSession({ lang: nextLang });
    }
    if (
      !chatMode &&
      plan &&
      coachMessages.length <= 1 &&
      prevLang !== nextLang
    ) {
      const tOffset = getTodayOffsetFromCreatedAt(plan.createdAt);
      const tTasks = plan.tasks.filter((t) => t.dayOffset === tOffset);
      const checkIn = buildPersonalMentorCheckIn({
        examName: targetExam,
        language: nextLang,
        pulse: mentorPulse,
        mastery: masterySummary,
        todayTasks: tTasks,
        lastDebriefedAttemptId,
      });
      setCoachCheckInMode(checkIn.mode);
      setCoachBadgeLabel(checkIn.badgeLabel);
      setCoachMessages([
        {
          id: `c-open-${Date.now()}`,
          role: "mentor",
          markdown: checkIn.greeting,
        },
      ]);
      setCoachChips(checkIn.chips);
    }
  };

  // Initialize / refresh Personal Mentor Check-In whenever an active plan is loaded
  useEffect(() => {
    if (!plan || chatMode) return;
    if (coachMessages.length > 0) return;

    const tOffset = getTodayOffsetFromCreatedAt(plan.createdAt);
    const tTasks = plan.tasks.filter((t) => t.dayOffset === tOffset);
    const checkIn = buildPersonalMentorCheckIn({
      examName: targetExam,
      language: languageRef.current,
      pulse: mentorPulse,
      mastery: masterySummary,
      todayTasks: tTasks,
      lastDebriefedAttemptId,
    });
    setCoachCheckInMode(checkIn.mode);
    setCoachBadgeLabel(checkIn.badgeLabel);
    setCoachMessages([
      {
        id: `c-open-${Date.now()}`,
        role: "mentor",
        markdown: checkIn.greeting,
      },
    ]);
    setCoachChips(checkIn.chips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.id, chatMode, mentorPulse]);

  const markLatestAttemptDebriefed = () => {
    const attId = mentorPulse?.latestAttempt?.id;
    if (!attId) return;
    setLastDebriefedAttemptId(attId);
    try {
      localStorage.setItem(
        `${CHECKIN_STORAGE_PREFIX}${targetExam}`,
        JSON.stringify({
          lastDebriefedAttemptId: attId,
          lastSeenDate: new Date().toISOString().slice(0, 10),
        })
      );
    } catch {}
  };

  const applyDirectPlanAction = async (
    action: Exclude<MentorPlanActionType, "NONE">,
    remedialChapterName?: string | null
  ) => {
    if (!plan || !activeUserId || mutatingAction) return;
    setMutatingAction(action);
    setMutationBanner(null);

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          planId: plan.id,
          targetExam,
          guestId: activeUserId,
          action,
          todayOffset: getTodayOffsetFromCreatedAt(plan.createdAt),
          remedialChapterName:
            remedialChapterName ||
            mentorPulse?.latestAttempt?.worstChapter?.chapterName ||
            telemetrySnapshot?.weakChapters?.[0]?.chapterName ||
            masterySummary?.weakestTopics?.[0]?.chapterName ||
            null,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success && data?.plan) {
        const { cleanSummary } = parsePlanSummaryAndIntake(data.plan.aiSummary);
        setPlan({ ...data.plan, aiSummary: cleanSummary });
        setSelectedDay(getTodayOffsetFromCreatedAt(data.plan.createdAt));
        setMutationBanner(data.actionSummary || "Schedule updated by Mentor.");
        markLatestAttemptDebriefed();
      }
    } catch {
      setErrorMsg("Could not adjust schedule right now — please try again.");
    } finally {
      setMutatingAction(null);
    }
  };

  const sendCoachTurn = async (rawText: string, fromVoice = false) => {
    const clean = rawText.trim();
    if (!clean || !plan || coachThinking) return;

    stopActiveSpeech();
    setSpeakingMsgId(null);
    setCoachInput("");
    setMutationBanner(null);

    const userTurn: MentorChatMessage = {
      id: `cu-${Date.now()}`,
      role: "user",
      markdown: clean,
    };
    const prevThread = [...coachMessages, userTurn];
    setCoachMessages(prevThread);
    setCoachThinking(true);

    const tOffset = getTodayOffsetFromCreatedAt(plan.createdAt);
    const todayBlocks = plan.tasks.filter((t) => t.dayOffset === tOffset);

    try {
      const res = await fetch("/api/ai/study-plan/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeUserId ? { "x-guest-uid": activeUserId } : {}),
        },
        body: JSON.stringify({
          mode: "COACH",
          planId: plan.id,
          todayOffset: tOffset,
          targetExam,
          examSubjects,
          language: languageRef.current,
          message: clean,
          guestId: activeUserId,
          telemetrySnapshot,
          mentorPulse,
          masterySummary,
          activePlanSummary: {
            dailyMinutes: plan.dailyMinutes,
            completedTotal: plan.tasks.filter((t) => t.completed).length,
            totalBlocks: plan.tasks.length,
            todayCompleted: todayBlocks.filter((t) => t.completed).map((t) => t.title),
            todayPending: todayBlocks
              .filter((t) => !t.completed)
              .map((t) => `${t.taskType}: ${t.chapterName} (${t.allocatedMinutes}m)`),
          },
          history: coachMessages.slice(-6).map((m) => ({
            role: m.role === "mentor" ? "model" : "user",
            text: m.markdown,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Coach unavailable");
      }

      const resolvedLang = normalizeTutorLanguage(data.language);
      if (resolvedLang !== languageRef.current) {
        syncLanguage(resolvedLang);
      }

      if (data.updatedPlan) {
        const { cleanSummary } = parsePlanSummaryAndIntake(
          data.updatedPlan.aiSummary
        );
        setPlan({ ...data.updatedPlan, aiSummary: cleanSummary });
        setSelectedDay(getTodayOffsetFromCreatedAt(data.updatedPlan.createdAt));
      }

      if (data.actionSummary) {
        setMutationBanner(data.actionSummary);
      }
      markLatestAttemptDebriefed();

      const replyId = `cm-${Date.now()}`;
      const replyText = String(data.replyMarkdown || "").trim();
      setCoachMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: "mentor",
          markdown: replyText,
          actionSummary: data.actionSummary || null,
        },
      ]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setCoachChips(data.suggestions);
      }
      setCoachThinking(false);

      if (fromVoice && replyText) {
        handleSpeakTurn(replyId, replyText, resolvedLang, false);
      }
    } catch {
      setCoachThinking(false);
      setCoachMessages((prev) => [
        ...prev,
        {
          id: `cm-fb-${Date.now()}`,
          role: "mentor",
          markdown:
            "I checked your progress — start with your #1 priority block today, or tap one of the quick schedule adjustment buttons right below.",
        },
      ]);
    }
  };

  const handleToggleTask = async (taskId: string, nextCompleted: boolean) => {
    if (!plan || !activeUserId) return;

    setPlan((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, completed: nextCompleted } : t
            ),
          }
        : prev
    );

    try {
      const res = await fetch("/api/ai/study-plan", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-guest-uid": activeUserId,
        },
        body: JSON.stringify({
          taskId,
          completed: nextCompleted,
          guestId: activeUserId,
        }),
      });
      if (!res.ok) throw new Error("Update failed");
    } catch {
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === taskId ? { ...t, completed: !nextCompleted } : t
              ),
            }
          : prev
      );
    }
  };

  const progressStats = useMemo(() => {
    if (!plan?.tasks?.length) return { completed: 0, total: 0, pct: 0 };
    const total = plan.tasks.length;
    const completed = plan.tasks.filter((t) => t.completed).length;
    return {
      completed,
      total,
      pct: Math.round((completed / total) * 100),
    };
  }, [plan]);

  const activeDayTasks = useMemo(() => {
    if (!plan?.tasks) return [];
    return plan.tasks.filter((t) => t.dayOffset === selectedDay);
  }, [plan, selectedDay]);

  const todayDayOffset = useMemo(
    () => getTodayOffsetFromCreatedAt(plan?.createdAt),
    [plan?.createdAt]
  );

  const todayPreviewTasks = useMemo(() => {
    if (!plan?.tasks) return [];
    return plan.tasks.filter((t) => t.dayOffset === todayDayOffset);
  }, [plan, todayDayOffset]);

  const activeDayMinutes = useMemo(
    () => activeDayTasks.reduce((acc, t) => acc + t.allocatedMinutes, 0),
    [activeDayTasks]
  );

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-4 px-2 sm:px-4 space-y-4 animate-pulse">
        <div className="h-10 w-64 bg-zinc-200 dark:bg-white/10 rounded-xl" />
        <div className="h-80 w-full bg-white dark:bg-[#12131A] rounded-2xl border border-zinc-200/80 dark:border-white/[0.08]" />
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // VIEW A: BORDERLESS CONVERSATIONAL AI STUDY MENTOR (LIKE MODERN AI ASSISTANTS)
  // ═══════════════════════════════════════════════════════════════════════════
  if (chatMode || !plan) {
    return (
      <div className="max-w-3xl mx-auto h-[calc(100dvh-9rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-7.5rem)] flex flex-col rounded-2xl bg-white dark:bg-[#0B0D14] border border-zinc-200/80 dark:border-white/[0.07] shadow-2xs overflow-hidden font-sans">
        {/* ── Minimalist Top Assistant Bar (Zero Step Counters) ── */}
        <div className="shrink-0 px-3 sm:px-5 h-12 border-b border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
              Study Mentor
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* 13-Language Bharat Selector */}
            <div
              ref={dialectMenuRef}
              className="relative flex items-center bg-zinc-100 dark:bg-white/[0.06] p-0.5 rounded-lg border border-black/[0.05] dark:border-white/[0.08]"
            >
              {PRIMARY_TUTOR_LANGUAGES.map((l) => {
                const active = language === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleSelectLanguage(l.id)}
                    className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-white dark:bg-emerald-500 text-zinc-950 font-bold shadow-2xs"
                        : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                    }`}
                  >
                    <span className="sm:hidden">
                      {l.id === "Hinglish" ? "Hing" : l.shortLabel}
                    </span>
                    <span className="hidden sm:inline">{l.fullLabel}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setDialectMenuOpen((p) => !p)}
                aria-label="Choose regional Indian language"
                className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                  isDialectActive
                    ? "bg-white dark:bg-emerald-500 text-zinc-950 font-bold shadow-2xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                }`}
              >
                <Globe className="w-3 h-3 shrink-0" />
                {isDialectActive ? (
                  <span>{activeLangConfig.shortLabel}</span>
                ) : (
                  <span className="hidden sm:inline">भाषा</span>
                )}
                <ChevronDown className="w-2.5 h-2.5 opacity-70 shrink-0" />
              </button>

              {dialectMenuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-1.5 w-[min(16.5rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#141726] border border-zinc-200 dark:border-white/12 shadow-xl p-2.5 z-50 space-y-1.5">
                  <div className="px-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                    <span>Regional Languages</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Auto-Detect
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto">
                    {DIALECT_TUTOR_LANGUAGES.map((d) => {
                      const active = language === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => handleSelectLanguage(d.id)}
                          className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl text-[11.5px] transition-colors cursor-pointer text-left ${
                            active
                              ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/30"
                              : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-transparent"
                          }`}
                        >
                          <span className="truncate">{d.shortLabel}</span>
                          {active && (
                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Fresh Chat Button */}
            <button
              type="button"
              onClick={() => startNewMentorSession({ lang: languageRef.current })}
              title="Start fresh conversation"
              aria-label="Start fresh conversation"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            {plan && (
              <button
                type="button"
                onClick={() => setChatMode(false)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[10.5px] sm:text-[11px] font-bold cursor-pointer shrink-0"
              >
                <span className="hidden sm:inline">Schedule</span>
                <span className="sm:hidden">Plan</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* ── Clean Borderless AI Message Stream ── */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 py-5 space-y-6">
          <div className="max-w-2xl mx-auto space-y-6">
            {messages.map((m) => {
              if (m.role === "user") {
                return (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[82%] px-4 py-2.5 rounded-3xl bg-zinc-100 dark:bg-[#1A1E2E] text-zinc-900 dark:text-zinc-100 text-[14px] sm:text-[14.5px] leading-relaxed">
                      {m.markdown}
                    </div>
                  </div>
                );
              }

              const displayedMarkdown =
                streamingMsgId === m.id && streamedText ? streamedText : m.markdown;
              const isSpeakingThis = speakingMsgId === m.id;

              return (
                <div key={m.id} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    {/* Borderless Assistant Text Stream */}
                    <div className="text-[14px] sm:text-[15px] text-zinc-800 dark:text-zinc-100 leading-relaxed pt-0.5">
                      <AiMarkdown content={displayedMarkdown} />
                    </div>

                    {/* Subtle Voice Listen Action */}
                    {streamingMsgId !== m.id && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSpeakTurn(m.id, m.markdown)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                            isSpeakingThis
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                          }`}
                        >
                          {isSpeakingThis ? (
                            <>
                              <Square className="w-2.5 h-2.5 fill-current" />
                              <span>Stop</span>
                              {(speakingProvider === "sarvam" ||
                                speakingProvider === "gemini_neural") && (
                                <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20">
                                  HD
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Interactive Schedule Card Revealed Inside Stream */}
                    {m.isPlanReveal && plan && (
                      <div className="rounded-2xl bg-zinc-50 dark:bg-[#121624] border border-emerald-500/30 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-bold text-zinc-900 dark:text-white">
                            Today&apos;s Personalized Blocks ({plan.dailyMinutes}m)
                          </span>
                          <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                            {todayPreviewTasks.length} blocks ready
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {todayPreviewTasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#171B2B] border border-zinc-200/80 dark:border-white/[0.07]"
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleTask(t.id, !t.completed)}
                                className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                              >
                                {t.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                ) : (
                                  <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
                                )}
                                <span
                                  className={`text-xs font-semibold line-clamp-1 ${
                                    t.completed
                                      ? "line-through text-zinc-400"
                                      : "text-zinc-800 dark:text-zinc-100"
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </button>
                              <span className="text-[11px] font-mono font-bold text-zinc-500 shrink-0">
                                {t.allocatedMinutes}m
                              </span>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setChatMode(false)}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <span>Open Full 7-Day Interactive Schedule</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {(mentorThinking || generatingPlan) && (
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                </div>
                <span className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  {generatingPlan
                    ? `Designing your 7-day ${targetExam} schedule...`
                    : "Thinking..."}
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                {errorMsg}
              </div>
            )}

            {/* 1-Tap Instant Diagnostic Plan + UP Heartland Vernacular Trial Pills */}
            {messages.length === 1 &&
              !mentorThinking &&
              !generatingPlan &&
              !planReadyInChat && (
                <div className="pt-1 pl-10 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        buildAndPersistPlan(
                          {
                            prepStage:
                              (telemetrySnapshot?.attemptCount || 0) >= 3
                                ? "INTERMEDIATE"
                                : "BUILDING",
                            examTimeline: "1_TO_3_MONTHS",
                            weakSubjects: telemetrySnapshot?.weakChapters?.length
                              ? Array.from(
                                  new Set(
                                    telemetrySnapshot.weakChapters.map(
                                      (w) => w.subjectName
                                    )
                                  )
                                )
                              : examSubjects.slice(0, 1),
                            primaryBlocker: "ACCURACY_TRAPS",
                            dailyMinutes: 120,
                            mockPreference: "AUTO",
                          },
                          languageRef.current,
                          false
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-zinc-900 hover:bg-zinc-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 shadow-2xs transition-all cursor-pointer active:scale-95"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Instant 7-Day Plan from My Telemetry</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 mr-1">
                      Talk in:
                    </span>
                    {(
                      [
                        { label: "हिंदी", lang: "Hindi" as TutorLanguage },
                        { label: "भोजपुरी", lang: "Bhojpuri" as TutorLanguage },
                        { label: "अवधी", lang: "Awadhi" as TutorLanguage },
                        { label: "اردو", lang: "Urdu" as TutorLanguage },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleSelectLanguage(item.lang)}
                        className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                          language === item.lang
                            ? "bg-emerald-500 text-zinc-950 border-emerald-500"
                            : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            <div ref={chatEndRef} />
          </div>
        </div>

        {/* ── Clean Floating Bottom Composer + Optional Natural Suggestion Chips ── */}
        <div className="shrink-0 px-3 sm:px-5 pb-3 pt-1.5 bg-white dark:bg-[#0B0D14]">
          <div className="max-w-2xl mx-auto space-y-2">
            {/* Subtle Single-Row Natural Suggestions + Optional Wake Pill */}
            {(suggestions.length > 0 || wakeStandby.supported) && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0">
                  {!mentorThinking &&
                    !generatingPlan &&
                    !planReadyInChat &&
                    suggestions.map((sug, idx) => (
                      <button
                        key={`${idx}-${sug}`}
                        type="button"
                        onClick={() => sendUserTurn(sug, false)}
                        className="shrink-0 px-3 py-1 rounded-full text-xs font-medium bg-zinc-100/90 hover:bg-zinc-200/70 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                </div>

                {wakeStandby.supported && (
                  <button
                    type="button"
                    onClick={() => setWakeWordEnabled((p) => !p)}
                    title='Hands-free wake phrase ("Hello Teacher" / "Hey Mentor") — opens Live Voice'
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer shrink-0 ${
                      wakeWordEnabled
                        ? "bg-amber-500/15 border-amber-500/45 text-amber-700 dark:text-amber-300"
                        : "bg-zinc-100 dark:bg-white/[0.04] border-zinc-200 dark:border-white/10 text-zinc-500"
                    }`}
                  >
                    {wakeStandby.standbyListening && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping shrink-0" />
                    )}
                    <span>Wake {wakeWordEnabled ? "ON" : "OFF"}</span>
                  </button>
                )}
              </div>
            )}

            {dictation.state === "recording" ? (
              <div className="rounded-[24px] bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border border-emerald-500/40 pl-4 pr-1.5 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                    {dictation.bars.map((lvl, bIdx) => (
                      <span
                        key={bIdx}
                        style={{ height: `${Math.round(lvl * 16)}px` }}
                        className="w-1 rounded-full bg-emerald-500 transition-all duration-75"
                      />
                    ))}
                  </div>
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                    0:{String(dictation.seconds).padStart(2, "0")}
                  </span>
                  <span className="text-xs text-zinc-700 dark:text-zinc-200 truncate">
                    {dictation.interimText
                      ? dictation.interimText
                      : "Dictating to text..."}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={dictation.cancelDictation}
                    aria-label="Cancel dictation"
                    className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={dictation.finishDictation}
                    aria-label="Insert dictated text"
                    className="w-8 h-8 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            ) : dictation.state === "transcribing" ? (
              <div className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-emerald-500/35 px-4 py-2.5 flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
                <span className="truncate">Transcribing to text box...</span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (inputText.trim()) sendUserTurn(inputText, false);
                }}
                className="rounded-[24px] bg-zinc-100/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.1] focus-within:border-zinc-400 dark:focus-within:border-emerald-500/50 pl-4 pr-1.5 py-1.5 flex items-end gap-1.5 transition-colors"
              >
                <textarea
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (inputText.trim()) sendUserTurn(inputText, false);
                    }
                  }}
                  disabled={mentorThinking || generatingPlan}
                  dir="auto"
                  placeholder={
                    language === "Hindi"
                      ? "अपनी तैयारी या समय के बारे में लिखें..."
                      : language === "Bhojpuri"
                      ? "आपन तैयारी अउर समय लिखीं..."
                      : language === "Awadhi"
                      ? "आपन तैयारी अउर समय के बारे मा लिखीं..."
                      : language === "Urdu"
                      ? "اپنی تیاری، کمزور مضمون یا مطالعے کے اوقات لکھیں..."
                      : language === "Hinglish"
                      ? "Apni prep, weak subject ya study hours likhein..."
                      : "Reply naturally or ask any planning question..."
                  }
                  className="flex-1 min-w-0 bg-transparent resize-none max-h-28 py-1 text-[14px] sm:text-[14.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none leading-snug"
                />

                {/* 1. Mic = Voice-to-Text Dictation ONLY */}
                <button
                  type="button"
                  onClick={dictation.startDictation}
                  disabled={mentorThinking || generatingPlan}
                  aria-label="Dictate voice to text"
                  title="Dictate voice into text box"
                  className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                >
                  <Mic className="w-4 h-4" />
                </button>

                {/* 2. Send Text OR Live Voice Orb (exact ChatGPT / Gemini UX) */}
                {inputText.trim() ? (
                  <button
                    type="submit"
                    disabled={mentorThinking || generatingPlan}
                    aria-label="Send message"
                    className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLiveVoiceOpen(true)}
                    disabled={mentorThinking || generatingPlan}
                    aria-label="Open Live Voice Mode"
                    title="Live Voice Mode — talk back & forth naturally"
                    className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-emerald-500 hover:opacity-90 text-white dark:text-zinc-950 disabled:opacity-40 flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95"
                  >
                    <AudioLines className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}
          </div>
        </div>

        {/* ── FULL-SCREEN LIVE VOICE ORB ── */}
        <LiveVoiceOrbOverlay
          isOpen={liveVoiceOpen}
          onClose={() => setLiveVoiceOpen(false)}
          domain="STUDY_MENTOR"
          title="Study Mentor Live"
          targetExam={targetExam}
          guestId={activeUserId}
          language={language}
          onLanguageChange={(nextLang) => syncLanguage(nextLang)}
          onTurnCompleted={({ userText }) => {
            // Also pass spoken turn through planner slot extractor silently so 7-day plan slots fill automatically!
            sendUserTurn(userText, false);
          }}
        />
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // VIEW B: ACTIVE 7-DAY PERSONALIZED SCHEDULE + PERSISTENT PERSONAL MENTOR
  // ═══════════════════════════════════════════════════════════════════════════
  const la = mentorPulse?.latestAttempt || null;
  const worstChapForAction =
    la?.worstChapter?.chapterName ||
    telemetrySnapshot?.weakChapters?.[0]?.chapterName ||
    masterySummary?.weakestTopics?.[0]?.chapterName ||
    null;

  const coachVoiceContext = [
    `Active Exam: ${targetExam} (${plan.dailyMinutes}m/day, ${progressStats.completed}/${progressStats.total} blocks completed)`,
    la
      ? `Latest Test (${la.examName}): ${la.correctCount}/${la.answeredCount} (${la.accuracyPct}%), Panic Option Swaps: ${la.panicSwaps}, Slow >90s Qs: ${la.slowCount}, Weakest Chapter: ${
          la.worstChapter?.chapterName || "N/A"
        }`
      : "No recent test recorded yet",
    `Days Since Last Active: ${mentorPulse?.daysSinceLastActive ?? 0}, Overdue Blocks: ${
      mentorPulse?.overdueCount ?? 0
    }`,
    masterySummary?.weakestTopics?.length
      ? `Bayesian Topic Mastery: ${masterySummary.weakestTopics
          .map((w) => `${w.chapterName} (${w.masteryPct}%)`)
          .join(", ")}`
      : "",
    `Today's Pending Blocks: ${
      todayPreviewTasks
        .filter((t) => !t.completed)
        .map((t) => `${t.chapterName} (${t.allocatedMinutes}m)`)
        .join(", ") || "All done today"
    }`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="max-w-4xl mx-auto py-2 sm:py-4 space-y-5 font-sans">
      {/* ── 1. HEADER WITH LIVE VOICE & REBUILD PLAN CTAS ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white truncate">
              Personal Mentor &amp; 7-Day Plan
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLiveVoiceOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>Call Mentor</span>
          </button>

          <button
            type="button"
            onClick={() => {
              startNewMentorSession({ lang: languageRef.current });
              setChatMode(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rebuild Plan</span>
          </button>
        </div>
      </div>

      {/* ── 1B. PERSISTENT PERSONAL MENTOR CONSOLE (NEVER DISAPPEARS!) ── */}
      <div className="rounded-2xl bg-white dark:bg-[#0E111B] border border-emerald-500/30 shadow-2xs overflow-hidden">
        {/* Top Mentor Status & 15-Language Bar */}
        <div className="px-4 py-2.5 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] border-b border-emerald-500/20 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                coachCheckInMode === "POST_TEST_DEBRIEF"
                  ? "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30"
                  : coachCheckInMode === "ABSENCE_ACCOUNTABILITY"
                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35"
                  : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30"
              }`}
            >
              {coachBadgeLabel}
            </span>

            {la && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/80 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-zinc-200/70 dark:border-white/[0.08]">
                Last Test: {la.correctCount}/{la.answeredCount} ({la.accuracyPct}%)
              </span>
            )}
            {(mentorPulse?.overdueCount || 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25">
                <AlertCircle className="w-3 h-3" />
                {mentorPulse?.overdueCount} overdue
              </span>
            )}
            {masterySummary?.avgMasteryPct !== null &&
              masterySummary?.avgMasteryPct !== undefined && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-800 dark:text-purple-300 border border-purple-500/25">
                  Mastery: {masterySummary.avgMasteryPct}%
                </span>
              )}
          </div>

          {/* 15-Language Switcher inside Mentor Console */}
          <div
            ref={dialectMenuRef}
            className="relative flex items-center bg-white/90 dark:bg-white/[0.06] p-0.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08]"
          >
            {PRIMARY_TUTOR_LANGUAGES.map((l) => {
              const active = language === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSelectLanguage(l.id)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 font-bold"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                  }`}
                >
                  {l.id === "Hinglish" ? "Hing" : l.shortLabel}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setDialectMenuOpen((p) => !p)}
              aria-label="Choose regional Indian language"
              className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                isDialectActive
                  ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 font-bold"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
              }`}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span>
                {isDialectActive ? activeLangConfig.shortLabel : "भाषा"}
              </span>
              <ChevronDown className="w-2.5 h-2.5 opacity-70 shrink-0" />
            </button>

            {dialectMenuOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-1.5 w-[min(16.5rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#141726] border border-zinc-200 dark:border-white/12 shadow-xl p-2.5 z-50 space-y-1.5">
                <div className="px-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                  <span>15 Bharat Languages</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Auto-Detect
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto">
                  {DIALECT_TUTOR_LANGUAGES.map((d) => {
                    const active = language === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleSelectLanguage(d.id)}
                        className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl text-[11.5px] transition-colors cursor-pointer text-left ${
                          active
                            ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-500/30"
                            : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] border border-transparent"
                        }`}
                      >
                        <span className="truncate">{d.shortLabel}</span>
                        {active && (
                          <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Coaching Conversation Thread */}
        <div className="p-4 space-y-3.5 max-h-72 overflow-y-auto">
          {coachMessages.map((cm) => {
            if (cm.role === "user") {
              return (
                <div key={cm.id} className="flex justify-end">
                  <div
                    dir="auto"
                    className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-br-xs bg-zinc-900 dark:bg-emerald-600 text-white text-xs sm:text-[13.5px] leading-relaxed"
                  >
                    {cm.markdown}
                  </div>
                </div>
              );
            }

            const speakingThis = speakingMsgId === cm.id;
            return (
              <div key={cm.id} className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div
                    dir="auto"
                    className="text-xs sm:text-[14px] text-zinc-800 dark:text-zinc-100 leading-relaxed"
                  >
                    <AiMarkdown content={cm.markdown} />
                  </div>

                  {cm.actionSummary && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{cm.actionSummary}</span>
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => handleSpeakTurn(cm.id, cm.markdown)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        speakingThis
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                      }`}
                    >
                      {speakingThis ? (
                        <>
                          <Square className="w-2.5 h-2.5 fill-current" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {coachThinking && (
            <div className="flex items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
              <span>Mentor is checking your telemetry &amp; schedule...</span>
            </div>
          )}
        </div>

        {/* Mutation Confirmation Banner (for 1-tap instant mutations) */}
        {mutationBanner && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{mutationBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setMutationBanner(null)}
              className="text-emerald-700 dark:text-emerald-300 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 1-Tap Direct Schedule Adaptation Buttons + Contextual Mentor Chips */}
        <div className="px-4 pb-3 pt-1 space-y-2.5 border-t border-zinc-100 dark:border-white/[0.05]">
          {/* Direct 0ms Atomic DB Actions */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            <button
              type="button"
              disabled={Boolean(mutatingAction)}
              onClick={() => applyDirectPlanAction("CRUNCH_TODAY")}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/25 transition-colors cursor-pointer disabled:opacity-50"
            >
              {mutatingAction === "CRUNCH_TODAY" ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Zap className="w-3 h-3" />
              )}
              <span>Busy Today (25m Quick Win)</span>
            </button>

            <button
              type="button"
              disabled={Boolean(mutatingAction)}
              onClick={() => applyDirectPlanAction("REBALANCE_BACKLOG")}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 dark:text-sky-300 border border-sky-500/25 transition-colors cursor-pointer disabled:opacity-50"
            >
              {mutatingAction === "REBALANCE_BACKLOG" ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>Rebalance Missed Blocks</span>
            </button>

            {worstChapForAction && (
              <button
                type="button"
                disabled={Boolean(mutatingAction)}
                onClick={() =>
                  applyDirectPlanAction("INJECT_REMEDIAL", worstChapForAction)
                }
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer disabled:opacity-50"
              >
                {mutatingAction === "INJECT_REMEDIAL" ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Target className="w-3 h-3" />
                )}
                <span>+20m Fix: {worstChapForAction}</span>
              </button>
            )}
          </div>

          {/* Contextual Conversational Reply Chips */}
          {coachChips.length > 0 && !coachThinking && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {coachChips.map((chip, cIdx) => (
                <button
                  key={`${cIdx}-${chip}`}
                  type="button"
                  onClick={() => sendCoachTurn(chip, false)}
                  dir="auto"
                  className="shrink-0 px-3 py-1 rounded-full text-[11.5px] font-medium bg-zinc-100 hover:bg-zinc-200/80 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Inline Mentor Reply / Ask Anything Bar */}
          {dictation.state === "recording" ? (
            <div className="rounded-2xl bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border border-emerald-500/40 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                Listening 0:{String(dictation.seconds).padStart(2, "0")}...{" "}
                {dictation.interimText}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={dictation.cancelDictation}
                  aria-label="Cancel dictation"
                  className="w-7 h-7 rounded-full bg-white/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={dictation.finishDictation}
                  aria-label="Finish dictation"
                  className="w-7 h-7 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (coachInput.trim()) sendCoachTurn(coachInput, false);
              }}
              className="rounded-2xl bg-zinc-100/90 dark:bg-[#151826] border border-zinc-200/90 dark:border-white/[0.1] focus-within:border-emerald-500/50 pl-3.5 pr-1.5 py-1 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={coachInput}
                onChange={(e) => setCoachInput(e.target.value)}
                disabled={coachThinking}
                dir="auto"
                placeholder={
                  language === "Hindi"
                    ? "मेंटर से पूछें (पिछला टेस्ट रिज़ल्ट, कल क्यों छूटा, आज कम समय है...)"
                    : language === "Bhojpuri"
                    ? "मेंटर से पूछीं (टेस्ट रिज़ल्ट, काल्ह काहे छूटल, आज के टाइम...)"
                    : language === "Awadhi"
                    ? "मेंटर से पूछीं (पिछला टेस्ट, काल्हि काहे छूटा, आज के समय...)"
                    : language === "Urdu"
                    ? "مینٹر سے پوچھیں (پچھلا ٹیسٹ رزلٹ، کل غیر حاضری کی وجہ، آج کا وقت...)"
                    : "Reply to your mentor (why you missed yesterday, last test doubts, busy today...)"
                }
                className="flex-1 min-w-0 bg-transparent py-1 text-xs sm:text-[13.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={dictation.startDictation}
                disabled={coachThinking}
                aria-label="Dictate to mentor"
                className="w-7 h-7 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              <button
                type="submit"
                disabled={coachThinking || !coachInput.trim()}
                aria-label="Send to mentor"
                className="w-7 h-7 rounded-full bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </form>
          )}
        </div>
      </div>

      {/* ── 2. PROFILE SUMMARY CHIPS + PROGRESS CARD ── */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#12131A] border border-emerald-500/25 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex flex-wrap gap-1.5">
            {savedIntake.prepStage && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {STAGE_LABELS[savedIntake.prepStage] || savedIntake.prepStage}
              </span>
            )}
            {savedIntake.examTimeline && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {TIMELINE_LABELS[savedIntake.examTimeline] ||
                  savedIntake.examTimeline}
              </span>
            )}
            {savedIntake.primaryBlocker && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200">
                {BLOCKER_LABELS[savedIntake.primaryBlocker] ||
                  savedIntake.primaryBlocker}
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
              {plan.dailyMinutes}m/day
            </span>
            {Array.isArray(savedIntake.weakSubjects) &&
              savedIntake.weakSubjects.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300">
                  {savedIntake.weakSubjects.join(", ")}
                </span>
              )}
          </div>
          <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-200 shrink-0">
            {progressStats.completed}/{progressStats.total} ({progressStats.pct}%)
          </span>
        </div>

        {plan.aiSummary && (
          <div className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
            <AiMarkdown content={plan.aiSummary} />
          </div>
        )}

        <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
            style={{ width: `${Math.max(3, progressStats.pct)}%` }}
          />
        </div>
      </div>

      {/* ── 3. 7-DAY SELECTOR STRIP ── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {Array.from({ length: 7 }, (_, dayIdx) => {
          const dayTasks = plan.tasks.filter((t) => t.dayOffset === dayIdx);
          const doneCount = dayTasks.filter((t) => t.completed).length;
          const allDone = dayTasks.length > 0 && doneCount === dayTasks.length;
          const active = selectedDay === dayIdx;

          return (
            <button
              key={dayIdx}
              type="button"
              onClick={() => setSelectedDay(dayIdx)}
              className={`px-3.5 py-2 rounded-xl border text-left shrink-0 transition-all cursor-pointer min-w-[100px] ${
                active
                  ? "bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 border-zinc-900 dark:border-emerald-500 font-bold shadow-xs"
                  : "bg-white dark:bg-[#12131A] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08] hover:border-emerald-500/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  {dayIdx === todayDayOffset ? "Today" : `Day ${dayIdx + 1}`}
                </span>
                {allDone && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      active
                        ? "text-emerald-300 dark:text-zinc-950"
                        : "text-emerald-500"
                    }`}
                  />
                )}
              </div>
              <span
                className={`text-[10px] font-mono block mt-0.5 ${
                  active
                    ? "text-zinc-300 dark:text-zinc-900"
                    : "text-zinc-400 dark:text-zinc-500"
                }`}
              >
                {doneCount}/{dayTasks.length} blocks
              </span>
            </button>
          );
        })}
      </div>

      {/* ── 4. SELECTED DAY TASK CARDS ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            {selectedDay === todayDayOffset
              ? "Today's Personalized Study Blocks"
              : `Day ${selectedDay + 1} Study Blocks`}
          </h2>
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            Total: <strong>{activeDayMinutes} mins</strong>
          </span>
        </div>

        {activeDayTasks.map((task) => {
          const badgeStyle =
            task.taskType === "LEARN"
              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
              : task.taskType === "MOCK"
              ? "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25"
              : task.taskType === "REVISION"
              ? "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25"
              : "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25";

          const TaskIcon =
            task.taskType === "LEARN"
              ? BookOpen
              : task.taskType === "MOCK"
              ? Layers
              : task.taskType === "REVISION"
              ? RotateCcw
              : Target;

          return (
            <div
              key={task.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                task.completed
                  ? "bg-zinc-50/80 dark:bg-white/[0.02] border-emerald-500/30 opacity-80"
                  : "bg-white dark:bg-[#12131A] border-zinc-200/80 dark:border-white/[0.08] shadow-2xs"
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggleTask(task.id, !task.completed)}
                  aria-label={
                    task.completed ? "Mark task incomplete" : "Mark task completed"
                  }
                  className="mt-0.5 text-zinc-400 hover:text-emerald-500 transition-colors cursor-pointer shrink-0"
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${badgeStyle}`}
                    >
                      <TaskIcon className="w-3 h-3" />
                      {task.taskType}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      {task.subjectName}
                    </span>
                    <span className="text-zinc-300 dark:text-zinc-700">•</span>
                    <span className="text-[11px] font-mono font-bold text-zinc-700 dark:text-zinc-300">
                      {task.allocatedMinutes}m
                    </span>
                  </div>

                  <h3
                    className={`text-sm sm:text-[15px] font-bold leading-snug ${
                      task.completed
                        ? "line-through text-zinc-500 dark:text-zinc-400"
                        : "text-zinc-900 dark:text-white"
                    }`}
                  >
                    {task.title}
                  </h3>

                  {task.reason && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {task.reason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 shrink-0 pl-8 sm:pl-0">
                <Link
                  href={`${task.actionUrl}${
                    task.actionUrl.includes("?") ? "&" : "?"
                  }planTaskId=${encodeURIComponent(task.id)}&targetCount=${
                    task.questionCount || 10
                  }`}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                >
                  <span>
                    {task.taskType === "LEARN"
                      ? "Open AI Tutor"
                      : task.taskType === "MOCK"
                      ? "Pick Shift"
                      : "Start Practice"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── FULL-SCREEN LIVE VOICE ORB ON ACTIVE PLAN (WITH TELEMETRY + TEST + ABSENCE CONTEXT) ── */}
      <LiveVoiceOrbOverlay
        isOpen={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        domain="STUDY_MENTOR"
        title="Personal Mentor Call"
        targetExam={targetExam}
        contextData={coachVoiceContext}
        guestId={activeUserId}
        language={language}
        onLanguageChange={(nextLang) => syncLanguage(nextLang)}
        onTurnCompleted={({ userText }) => {
          sendCoachTurn(userText, false);
        }}
      />
    </div>
  );
}
