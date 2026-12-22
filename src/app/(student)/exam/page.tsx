"use client";

import React, { useState, useEffect, useRef } from "react";
import { useUser } from "@/context/UserContext";
import { getExamQuestions, submitExamAttempt, getReattemptQuestionsAction } from "@/actions/exam";
import { generateCustomExamAction } from "@/actions/customTest";
import { generateRevisionSessionAction } from "@/actions/bookmarks";
import { buildQuickDrillKey } from "@/components/ai/BharatVaaniAiTour";
import { useRouter, useSearchParams } from "next/navigation";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { evaluateAnswerCorrectness, cleanShiftLabel, formatExamShiftMetadata, getShortSectionName } from "@/lib/examUtils";
import { getExamBenchmark, getOfficialExamDurationMinutes, getQuestionMarkingScheme } from "@/lib/analytics/examBenchmarks";
import { isBoardExam } from "@/lib/boardExam";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
import BoardBulkSubmissionModal from "@/components/exam/BoardBulkSubmissionModal";
import ApplePracticeWorkspace from "@/components/exam/ApplePracticeWorkspace";
import { triggerHaptic } from "@/lib/haptics";
import { readOfflinePack, writeOfflinePack } from "@/lib/offlineCache";
import { ChevronLeft, ChevronRight, Sun, Moon, BookOpen, Clock, AlertCircle, Printer, Loader2, Grid3X3, X, Globe } from "lucide-react";
import { INDIC_LANGUAGES, type TutorLanguage } from "@/lib/ai/indicLanguages";
import { useBilingualPaper } from "@/lib/ai/useBilingualPaper";


// Define the shape of our Telemetry tracking object
interface QuestionTelemetry {
  questionId: string;
  timeSpent: number; // in seconds
  swaps: number;
  visits: number;
  selectedOption: string | null;
  isCorrect: boolean;
  isMarkedReview: boolean;
  status: "UNATTEMPTED" | "ATTEMPTED" | "REVIEW" | "NOT_VISITED";
}

function ExamEngineContent() {
  const { targetExam, setTargetExam, user, activeUserId } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode"); // "reattempt", "revision", "custom"
  const submode = searchParams.get("submode") || "exam"; // "drill" | "exam"
  const attemptId = searchParams.get("attemptId");
  const filter = (searchParams.get("filter") || "incorrect") as "incorrect" | "unattempted" | "all_failed";
  const type = searchParams.get("type") || "chapter"; // "full", "subject", "chapter", "section"
  const chapterId = searchParams.get("chapterId");
  const subjectId = searchParams.get("subjectId") || searchParams.get("subject");
  const sectionId = searchParams.get("sectionId");
  const year = searchParams.get("year") ? parseInt(searchParams.get("year")!) : undefined;
  const shift = searchParams.get("shift") || undefined;
  const rawExamParam = searchParams.get("exam");
  const effectiveExam = rawExamParam
    ? decodeURIComponent(rawExamParam).replace(/_/g, " ")
    : targetExam;
  const planTaskIdParam = searchParams.get("planTaskId") || "";
  const targetCountParam = Math.max(
    3,
    parseInt(searchParams.get("targetCount") || "10", 10) || 10
  );
  const isTimedSprint = searchParams.get("timed") === "1";
  const customDurationParam = searchParams.get("duration")
    ? parseInt(searchParams.get("duration")!, 10)
    : null;
  const planTaskAutoMarkedRef = useRef(false);
  const sessionAnsweredIdsRef = useRef<Set<string>>(new Set());
  const timeAutoSubmittedRef = useRef(false);

  // Distinguish authentic TCS iON simulation (Full Mocks, Custom CBT, Chapter Test & Timed Sprints) vs Apple Focus Mode
  const isTcsIonSimulation =
    (type === "full" && submode !== "drill") ||
    (mode === "custom" && submode === "exam") ||
    mode === "test" ||
    ((mode === "reattempt" || mode === "revision") && isTimedSprint);

  // Sync user context targetExam if explicitly passed in URL
  useEffect(() => {
    if (rawExamParam && effectiveExam && effectiveExam !== targetExam) {
      setTargetExam(effectiveExam);
    }
  }, [rawExamParam, effectiveExam, targetExam, setTargetExam]);
  
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<any[]>([]);
  const [totalAvailableQuestions, setTotalAvailableQuestions] = useState<number>(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [examTitleOverride, setExamTitleOverride] = useState<string | null>(null);
  const [drillExplanations, setDrillExplanations] = useState<Record<string, boolean>>({});

  const toggleDrillExplanation = (qId: string) => {
    setDrillExplanations(prev => ({ ...prev, [qId]: !prev[qId] }));
  };
  
  // Instruction Screen State (Chapter & Drill practice starts immediately; only Full Simulation asks for agreement)
  const [hasAgreedToRules, setHasAgreedToRules] = useState(!isTcsIonSimulation);
  const [rulesCheckboxChecked, setRulesCheckboxChecked] = useState(false);
  
  // Language Toggle State + 13-Language TCS iON Bilingual Paper Engine (Silent in CBT Mocks!)
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const {
    paperLang,
    setPaperLang,
    translating: translatingCbtPaper,
    activeTranslation: activeCbtTranslation,
  } = useBilingualPaper({
    questions,
    currentIndex,
    guestId: activeUserId,
  });

  useEffect(() => {
    setLanguage(paperLang === "Hindi" ? "hi" : "en");
  }, [paperLang]);
  
  // Paper Canvas / Eye Comfort Mode (Warm off-white for zero eye-strain)
  const [paperMode, setPaperMode] = useState<boolean>(false);

  // Board Exam Hybrid Subjective Engine state
  const isBoardExamActive = isBoardExam(examTitleOverride || targetExam);
  const [sessionToken] = useState<string>(() => "bsess_" + Math.random().toString(36).substring(2, 10));
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [paletteSectionKey, setPaletteSectionKey] = useState<string>("ALL");

  // Contiguous subject sections computed deterministically from sorted questions
  const examSections = React.useMemo(() => {
    if (!questions || questions.length === 0) return [];
    const groups: Array<{
      key: string;
      name: string;
      shortName: string;
      startIndex: number;
      endIndex: number;
      count: number;
    }> = [];
    questions.forEach((q, idx) => {
      const subjName = q?.subject?.name || q?.chapter?.subject?.name || "General Section";
      const last = groups[groups.length - 1];
      if (last && last.name === subjName) {
        last.endIndex = idx;
        last.count += 1;
      } else {
        groups.push({
          key: `${subjName}-${idx}`,
          name: subjName,
          shortName: getShortSectionName(subjName),
          startIndex: idx,
          endIndex: idx,
          count: 1,
        });
      }
    });
    return groups;
  }, [questions]);

  const activeSection = React.useMemo(() => {
    return (
      examSections.find(
        (sec) => currentIndex >= sec.startIndex && currentIndex <= sec.endIndex
      ) || examSections[0] || null
    );
  }, [examSections, currentIndex]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedLang = localStorage.getItem("pp_question_lang");
      if (savedLang === "hi" || savedLang === "Hindi") {
        setLanguage("hi");
      } else if (savedLang === "en" || savedLang === "English") {
        setLanguage("en");
      }
      const savedMode = localStorage.getItem("exam_paper_mode");
      if (savedMode !== null) {
        setPaperMode(savedMode === "true");
      } else {
        const isDark = document.documentElement.classList.contains("dark");
        setPaperMode(!isDark);
      }
    }
  }, []);

  const togglePaperMode = () => {
    setPaperMode(prev => {
      const nextVal = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("exam_paper_mode", String(nextVal));
      }
      return nextVal;
    });
  };
  
  // The God-Object tracking all behavioral metrics
  const [telemetry, setTelemetry] = useState<Record<string, QuestionTelemetry>>({});
  
  // Global Test Timer
  const [totalSeconds, setTotalSeconds] = useState(0);
  
  // Active Question Timer Reference (for tracking time specifically on the current question)
  const questionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const customFetchKeyRef = useRef<string>("");

  const markPlanTaskDoneIfNeeded = (actorId?: string | null) => {
    if (!planTaskIdParam || !actorId || planTaskAutoMarkedRef.current) return;
    planTaskAutoMarkedRef.current = true;
    fetch("/api/ai/study-plan", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-guest-uid": actorId,
      },
      body: JSON.stringify({
        taskId: planTaskIdParam,
        completed: true,
        guestId: actorId,
      }),
    }).catch(() => {});
  };

  // 1. Fetch Questions on Load
  useEffect(() => {
    async function fetchQuestions() {
      const resolvedUserId =
        user?.id ||
        activeUserId ||
        (typeof window !== "undefined" ? localStorage.getItem("pp_guest_uid") || "" : "");

      // Re-Attempt Mode: Fetch only failed/skipped questions from the specified attempt or error log
      if (mode === "reattempt") {
        if (!attemptId && !resolvedUserId) return;
        const reattemptRes = await getReattemptQuestionsAction({
          attemptId: attemptId || undefined,
          userId: resolvedUserId || undefined,
          targetExam: effectiveExam,
          subject: searchParams.get("subject") || undefined,
          chapter: searchParams.get("chapter") || undefined,
          chapterId: chapterId || undefined,
          scope: (searchParams.get("scope") as "current" | "all") || "current",
          filter: filter || "incorrect"
        });
        if (reattemptRes.success && reattemptRes.questions && reattemptRes.questions.length > 0) {
          setQuestions(reattemptRes.questions);
          if (reattemptRes.examName) setExamTitleOverride(reattemptRes.examName);

          const initialTelemetry: Record<string, QuestionTelemetry> = {};
          reattemptRes.questions.forEach((q: any, idx: number) => {
            initialTelemetry[q.id] = {
              questionId: q.id,
              timeSpent: 0,
              swaps: 0,
              visits: idx === 0 ? 1 : 0,
              selectedOption: null,
              isCorrect: false,
              isMarkedReview: false,
              status: idx === 0 ? "UNATTEMPTED" : "NOT_VISITED",
            };
          });
          setTelemetry(initialTelemetry);
          setLoading(false);
          return;
        } else {
          setQuestions([]);
          setLoading(false);
          return;
        }
      }

      // Smart Revision Vault Mode: Fetch questions bookmarked by the user (guest or signed-in)
      if (mode === "revision") {
        if (!resolvedUserId) return;
        const tag = (searchParams.get("tag") || "ALL") as any;
        const revRes = await generateRevisionSessionAction({
          userId: resolvedUserId,
          tagFilter: tag,
          chapterId: chapterId || undefined,
          chapterName: searchParams.get("chapter") || undefined,
          targetExam: effectiveExam || undefined,
        });
        if (revRes.success && revRes.questions && revRes.questions.length > 0) {
          setQuestions(revRes.questions);
          if (revRes.examName) setExamTitleOverride(revRes.examName);

          const initialTelemetry: Record<string, QuestionTelemetry> = {};
          revRes.questions.forEach((q: any, idx: number) => {
            initialTelemetry[q.id] = {
              questionId: q.id,
              timeSpent: 0,
              swaps: 0,
              visits: idx === 0 ? 1 : 0,
              selectedOption: null,
              isCorrect: false,
              isMarkedReview: false,
              status: idx === 0 ? "UNATTEMPTED" : "NOT_VISITED",
            };
          });
          setTelemetry(initialTelemetry);
          setLoading(false);
          return;
        } else {
          setQuestions([]);
          setLoading(false);
          return;
        }
      }

      // Custom Test Builder Mode (Phase 5 Killer Feature — 0ms RAM prewarm + parallel HTTP JSON route outside Server Action queue!)
      if (mode === "custom") {
        const examName = searchParams.get("exam") || targetExam || "SSC CGL (Tier 1)";
        const chaptersParam = searchParams.get("chapters") || "";
        const chapterIds = chaptersParam ? chaptersParam.split(",").filter(Boolean) : undefined;
        const yearsParam = searchParams.get("years") || "";
        const years = yearsParam ? yearsParam.split(",").map(Number).filter(Boolean) : undefined;
        const difficulty = (searchParams.get("difficulty") || "ALL") as any;
        const count = parseInt(searchParams.get("count") || "25", 10);

        const hydrateCustomQuestions = (qs: any[], title?: string) => {
          setQuestions(qs);
          if (title) setExamTitleOverride(title);
          const initialTelemetry: Record<string, QuestionTelemetry> = {};
          qs.forEach((q: any, idx: number) => {
            initialTelemetry[q.id] = {
              questionId: q.id,
              timeSpent: 0,
              swaps: 0,
              visits: idx === 0 ? 1 : 0,
              selectedOption: null,
              isCorrect: false,
              isMarkedReview: false,
              status: idx === 0 ? "UNATTEMPTED" : "NOT_VISITED",
            };
          });
          setTelemetry(initialTelemetry);
          setLoading(false);
        };

        // Deduplicate mount re-runs caused by guest activeUserId hydration
        const customKey = buildQuickDrillKey(
          examName,
          count,
          submode,
          chaptersParam,
          yearsParam,
          difficulty
        );
        if (customFetchKeyRef.current === customKey && questions.length > 0) {
          setLoading(false);
          return;
        }
        customFetchKeyRef.current = customKey;

        // 0ms Instant Prewarm Hit (populated when AI Tour opens!)
        if (typeof window !== "undefined") {
          const prewarmed = window.__ppPrewarmedCustomDrill;
          if (
            prewarmed &&
            prewarmed.key === customKey &&
            prewarmed.questions.length > 0 &&
            Date.now() - prewarmed.ts < 10 * 60_000
          ) {
            hydrateCustomQuestions(prewarmed.questions, prewarmed.examName);
            return;
          }
        }

        // Primary: non-blocking HTTP GET /api/exam/quick-drill (bypasses Next.js sequential Server Action queue & hash mismatches!)
        try {
          const qs = new URLSearchParams({
            exam: examName,
            count: String(count),
            submode,
            difficulty,
          });
          if (chaptersParam) qs.set("chapters", chaptersParam);
          if (yearsParam) qs.set("years", yearsParam);

          const apiRes = await fetch(`/api/exam/quick-drill?${qs.toString()}`);
          if (apiRes.ok) {
            const apiJson = await apiRes.json();
            if (
              apiJson?.success &&
              Array.isArray(apiJson.questions) &&
              apiJson.questions.length > 0
            ) {
              hydrateCustomQuestions(apiJson.questions, apiJson.examName);
              return;
            }
          }
        } catch (apiErr) {
          console.warn("Quick-drill API fallback to Server Action:", apiErr);
        }

        try {
          const customRes = await generateCustomExamAction({
            examPhaseName: examName,
            chapterIds,
            years,
            difficulty,
            questionCount: count,
            mode: submode as any,
          });

          if (customRes.success && customRes.questions && customRes.questions.length > 0) {
            hydrateCustomQuestions(customRes.questions, customRes.examName);
            return;
          }
        } catch (customErr) {
          console.warn("Custom drill action failed, falling back to cached chapter PYQs:", customErr);
        }

        // Resilient fallback: load cached chapter PYQs so /exam NEVER gets stuck on skeleton!
        try {
          const fallbackRes = await getExamQuestions(
            examName,
            "chapter",
            chapterIds?.[0],
            undefined,
            undefined,
            undefined,
            undefined,
            count
          );
          if (fallbackRes?.questions?.length) {
            setQuestions(fallbackRes.questions);
            setExamTitleOverride(`${examName} • Practice Drill (${fallbackRes.questions.length} Qs)`);
            const initialTelemetry: Record<string, QuestionTelemetry> = {};
            fallbackRes.questions.forEach((q: any, idx: number) => {
              initialTelemetry[q.id] = {
                questionId: q.id,
                timeSpent: 0,
                swaps: 0,
                visits: idx === 0 ? 1 : 0,
                selectedOption: null,
                isCorrect: false,
                isMarkedReview: false,
                status: idx === 0 ? "UNATTEMPTED" : "NOT_VISITED",
              };
            });
            setTelemetry(initialTelemetry);
            setLoading(false);
            return;
          }
        } catch (fallbackErr) {
          console.error("Fallback chapter fetch also failed:", fallbackErr);
        }

        setQuestions([]);
        setLoading(false);
        return;
      }

      const modeParam = searchParams.get("mode");
      const isChapterTest = modeParam === "test";
      sessionAnsweredIdsRef.current.clear();
      timeAutoSubmittedRef.current = false;

      const rawCount =
        searchParams.get("count") ||
        (planTaskIdParam && searchParams.get("targetCount")
          ? searchParams.get("targetCount")
          : null);
      // Respect explicit count (e.g. count=15 or targetCount=20 sprint).
      const isCountAll =
        rawCount === "all" ||
        (type === "chapter" && Boolean(chapterId) && !isChapterTest && !rawCount);
      const countParam: number | "all" | undefined = isCountAll
        ? "all"
        : rawCount && !isNaN(parseInt(rawCount, 10))
        ? parseInt(rawCount, 10)
        : undefined;

      const startIndexParam = searchParams.get("startIndex")
        ? parseInt(searchParams.get("startIndex")!, 10)
        : undefined;
      const offsetParam = searchParams.get("offset")
        ? parseInt(searchParams.get("offset")!, 10)
        : undefined;
      const filterParam = searchParams.get("filter") || undefined;

      const hydrateChapterPayload = (
        payloadQuestions: any[],
        payloadTotalCount: number,
        preserveExistingTelemetry: boolean
      ) => {
        setQuestions(payloadQuestions);
        setTotalAvailableQuestions(payloadTotalCount || payloadQuestions.length);

        const initialIdx =
          startIndexParam !== undefined
            ? startIndexParam
            : isCountAll && offsetParam !== undefined
            ? offsetParam
            : 0;
        if (
          !preserveExistingTelemetry &&
          !isNaN(initialIdx) &&
          initialIdx >= 0 &&
          initialIdx < payloadQuestions.length
        ) {
          setCurrentIndex(initialIdx);
        }

        const firstQ = payloadQuestions[0];
        const resolvedPhaseName = firstQ?.chapter?.subject?.examPhase?.name || firstQ?.subject?.examPhase?.name || effectiveExam;

        if (type === "full") {
          const actualYear = year || firstQ?.year;
          const actualShift = shift && shift !== "null" ? shift : firstQ?.shift;
          const subjName = firstQ?.subject?.name;
          const cleanedShift = cleanShiftLabel(actualShift, actualYear);

          if (actualYear && cleanedShift) {
            setExamTitleOverride(formatExamShiftMetadata(resolvedPhaseName, actualYear, actualShift));
          } else if (actualYear && subjName) {
            setExamTitleOverride(`${resolvedPhaseName} ${actualYear} • ${subjName}`);
          } else if (actualYear) {
            setExamTitleOverride(`${resolvedPhaseName} ${actualYear} Official Paper`);
          } else {
            setExamTitleOverride(`${resolvedPhaseName} Full Mock Test`);
          }
        } else if (type === "chapter") {
          const chName = payloadQuestions[0]?.chapter?.name;
          const labelSuffix = isChapterTest ? "Chapter Test" : "Chapter Drill";
          setExamTitleOverride(
            chName
              ? `${resolvedPhaseName} • ${chName} (${labelSuffix})`
              : `${resolvedPhaseName} ${labelSuffix}`
          );
        } else if (type === "subject") {
          const subjName = payloadQuestions[0]?.subject?.name;
          setExamTitleOverride(subjName ? `${resolvedPhaseName} • ${subjName} Subject Drill` : `${resolvedPhaseName} Subject Drill`);
        } else if (type === "section") {
          const secName = payloadQuestions[0]?.section?.name;
          setExamTitleOverride(secName ? `${resolvedPhaseName} • ${secName} Sectional Drill` : `${resolvedPhaseName} Sectional Drill`);
        }

        let savedQStatus: Record<string, { isCorrect: boolean; selectedOption: any; timeSpent?: number }> = {};
        // Never pre-fill previous answers during a timed test / CBT simulation!
        if (chapterId && !isChapterTest && !isTcsIonSimulation && typeof window !== "undefined") {
          try {
            const raw = localStorage.getItem(`pp_q_status_${chapterId}`);
            if (raw) savedQStatus = JSON.parse(raw);
          } catch {}
        }

        setTelemetry((prevTelemetry) => {
          const nextMap: Record<string, QuestionTelemetry> = {};
          payloadQuestions.forEach((q: any, idx: number) => {
            const existing = preserveExistingTelemetry ? prevTelemetry[q.id] : undefined;
            if (existing) {
              nextMap[q.id] = existing;
              return;
            }
            const prevSolved = savedQStatus[q.id];
            const isInitialTarget = idx === (initialIdx >= 0 ? initialIdx : 0);
            nextMap[q.id] = {
              questionId: q.id,
              timeSpent: prevSolved?.timeSpent || 0,
              swaps: 0,
              visits: isInitialTarget ? 1 : prevSolved ? 1 : 0,
              selectedOption: prevSolved ? prevSolved.selectedOption : null,
              isCorrect: prevSolved ? prevSolved.isCorrect : false,
              isMarkedReview: false,
              status: prevSolved ? "ATTEMPTED" : isInitialTarget ? "UNATTEMPTED" : "NOT_VISITED",
            };
          });
          return nextMap;
        });
      };

      // Instant 0ms IndexedDB hydration ONLY for full-chapter practice (never overwrite full cache with count=15 sprints!)
      const offlineKey =
        type === "chapter" && chapterId && isCountAll && !isChapterTest && !filterParam
          ? `ch::${effectiveExam}::${chapterId}`
          : null;
      let cachedPackQuestions: any[] | null = null;

      if (offlineKey) {
        const cached = await readOfflinePack<{ questions: any[]; totalCount: number }>(offlineKey);
        if (cached?.questions?.length) {
          cachedPackQuestions = cached.questions;
          hydrateChapterPayload(cached.questions, cached.totalCount || cached.questions.length, false);
          setLoading(false);
        }
      }

      try {
        const res = await getExamQuestions(
          effectiveExam,
          type,
          chapterId || undefined,
          subjectId || undefined,
          sectionId || undefined,
          year,
          shift,
          countParam,
          isCountAll ? undefined : offsetParam,
          filterParam,
          resolvedUserId || undefined
        );
        if (res.questions && res.questions.length > 0) {
          // Seamlessly hydrate fresh server questions so typo fixes, answer key corrections,
          // and diagram updates are immediately visible without requiring a manual page refresh,
          // while preserving active student telemetry (timer, selected options).
          hydrateChapterPayload(
            res.questions,
            res.totalCount || res.questions.length,
            cachedPackQuestions !== null
          );

          if (offlineKey) {
            writeOfflinePack(offlineKey, {
              questions: res.questions,
              totalCount: res.totalCount || res.questions.length,
            }).catch(() => {});
          }
        }
      } catch (err) {
        if (!cachedPackQuestions) {
          console.error("Failed to fetch questions:", err);
        }
      }
      setLoading(false);
    }
    fetchQuestions();
  }, [
    effectiveExam,
    targetExam,
    type,
    chapterId,
    subjectId,
    sectionId,
    year,
    shift,
    mode,
    submode,
    attemptId,
    filter,
    searchParams.get("count"),
    searchParams.get("chapters"),
    searchParams.get("years"),
    searchParams.get("difficulty"),
    searchParams.get("timed"),
    searchParams.get("tag"),
    user?.id,
    activeUserId,
  ]);


  const activeExamName = examTitleOverride || effectiveExam;
  const examBenchmark = getExamBenchmark(activeExamName);
  const officialDurationMinutes =
    customDurationParam && customDurationParam > 0
      ? customDurationParam
      : getOfficialExamDurationMinutes(activeExamName, questions.length);
  const remainingSeconds = Math.max(0, officialDurationMinutes * 60 - totalSeconds);
  const isTimeLow = remainingSeconds > 0 && remainingSeconds <= 300;
  const isTimeExpired = remainingSeconds === 0;

  // 2A. Global Test Timer (ticks strictly once user has agreed to rules)
  useEffect(() => {
    if (loading || questions.length === 0 || !hasAgreedToRules) return;

    const globalInterval = setInterval(() => {
      setTotalSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(globalInterval);
  }, [loading, questions.length, hasAgreedToRules]);

  // 2A-bis. Automatic CBT Submission when Countdown Hits 00:00
  useEffect(() => {
    if (
      !isTcsIonSimulation ||
      loading ||
      !hasAgreedToRules ||
      questions.length === 0 ||
      remainingSeconds > 0 ||
      timeAutoSubmittedRef.current
    ) {
      return;
    }
    timeAutoSubmittedRef.current = true;
    executeFinalSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTcsIonSimulation, loading, hasAgreedToRules, questions.length, remainingSeconds]);

  // 2B. Question-Level Timer Tracker
  useEffect(() => {
    if (loading || questions.length === 0 || !hasAgreedToRules) return;

    questionTimerRef.current = setInterval(() => {
      const activeQ = questions[currentIndex];
      if (!activeQ) return;
      setTelemetry((prev) => {
        const existing = prev[activeQ.id];
        if (!existing) return prev;
        return {
          ...prev,
          [activeQ.id]: {
            ...existing,
            timeSpent: (existing.timeSpent || 0) + 1,
          },
        };
      });
    }, 1000);

    return () => {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [loading, currentIndex, questions, hasAgreedToRules]);

  // Handle Option Selection
  const handleSelectOption = (option: string) => {
    const activeQ = questions[currentIndex];
    if (!activeQ) return;
    const isInstantPractice =
      (type === "chapter" && searchParams.get("mode") !== "test") ||
      mode === "reattempt" ||
      mode === "revision";
    const resolvedCorrect =
      option === "__SELF_CORRECT__"
        ? true
        : option === "__SELF_WRONG__"
        ? false
        : evaluateAnswerCorrectness(activeQ, option);
    sessionAnsweredIdsRef.current.add(activeQ.id);
    triggerHaptic(
      isInstantPractice ? (resolvedCorrect ? "success" : "medium") : "light"
    );
    
    setTelemetry((prev) => {
      const currentStats = prev[activeQ.id];
      const isSwap = currentStats.selectedOption !== null && currentStats.selectedOption !== option;
      const isCorrect = resolvedCorrect;
      
      const nextTelemetry = {
        ...prev,
        [activeQ.id]: {
          ...currentStats,
          selectedOption: option,
          isCorrect,
          swaps: isSwap ? currentStats.swaps + 1 : currentStats.swaps,
          status: "ATTEMPTED" as const
        }
      };

      // Auto-save continuous chapter progress ledger to localStorage for 0ms instant resume
      if (chapterId && typeof window !== "undefined") {
        try {
          const offset = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : 0;
          
          // 1. Save individual question status to persistent question ledger
          const rawQ = localStorage.getItem(`pp_q_status_${chapterId}`);
          const qMap: Record<string, { isCorrect: boolean; selectedOption: any; timestamp: number }> = rawQ ? JSON.parse(rawQ) : {};
          qMap[activeQ.id] = {
            isCorrect,
            selectedOption: option,
            timestamp: Date.now()
          };
          localStorage.setItem(`pp_q_status_${chapterId}`, JSON.stringify(qMap));

          // 2. Compute aggregate chapter progress
          const totalSolved = Object.keys(qMap).length;
          const correctCount = Object.values(qMap).filter(v => v.isCorrect).length;
          const incorrectCount = totalSolved - correctCount;

          localStorage.setItem(`pp_ch_progress_${chapterId}`, JSON.stringify({
            solved: totalSolved,
            correct: correctCount,
            incorrect: incorrectCount,
            lastOffset: offset,
            lastQuestionIndex: currentIndex + offset + 1,
            timestamp: Date.now()
          }));

          localStorage.setItem("pp_last_practiced", JSON.stringify({
            chapterId,
            chapterName: activeQ?.chapter?.name || "Chapter Practice",
            subjectName: activeQ?.subject?.name || "Quantitative Aptitude",
            examName: effectiveExam,
            totalCount: totalAvailableQuestions || questions.length,
            solved: totalSolved,
            lastQuestionIndex: currentIndex + offset + 1,
            timestamp: Date.now()
          }));
        } catch {}
      }

      // Auto-complete Study Plan block once the student solves the scheduled target in THIS session
      if (planTaskIdParam && !planTaskAutoMarkedRef.current) {
        const requiredNow = Math.min(targetCountParam, Math.max(1, questions.length));
        if (sessionAnsweredIdsRef.current.size >= requiredNow) {
          markPlanTaskDoneIfNeeded(user?.id || activeUserId);
        }
      }

      return nextTelemetry;
    });
  };

  // Handle Navigation (Save & Next / Mark for Review)
  const navigateTo = (index: number) => {
    if (index < 0 || index >= questions.length) return;
    
    const nextQ = questions[index];
    setTelemetry((prev) => {
      const currentStats = prev[nextQ.id];
      return {
        ...prev,
        [nextQ.id]: {
          ...currentStats,
          visits: currentStats.visits + 1,
          status: currentStats.status === "NOT_VISITED" ? "UNATTEMPTED" : currentStats.status
        }
      }
    });
    
    setCurrentIndex(index);
  };

  const toggleReview = () => {
    const activeQ = questions[currentIndex];
    if (!activeQ) return;
    setTelemetry((prev) => ({
      ...prev,
      [activeQ.id]: {
        ...prev[activeQ.id],
        isMarkedReview: !prev[activeQ.id].isMarkedReview,
        status: prev[activeQ.id].selectedOption ? "ATTEMPTED" : "UNATTEMPTED"
      }
    }));
  };

  const onInitiateSubmit = () => {
    // If board exam and has subjective questions, trigger the board review modal
    const hasSubjective = questions.some(
      (q) => q.type === "SUBJECTIVE" || (isBoardExamActive && (!q.optA || !q.optB))
    );

    if (isBoardExamActive && hasSubjective) {
      setIsBulkModalOpen(true);
      return;
    }

    if (isTcsIonSimulation) {
      setShowSubmitModal(true);
      return;
    }

    if (!confirm("Are you sure you want to submit the test?")) return;
    executeFinalSubmit();
  };

  const executeFinalSubmit = async (bulkImages?: string[]) => {
    const activeExamName = examTitleOverride || effectiveExam;
    const isBoard = isBoardExam(activeExamName);

    // Calculate final metrics using verified per-question official marking rules
    const questionsMap = new Map(questions.map(q => [q.id, q]));
    let score = 0;
    const payload = Object.values(telemetry).map(t => {
      const q = questionsMap.get(t.questionId);
      const isSubj = q?.type === "SUBJECTIVE" || (isBoard && q && (!q.optA || !q.optB));

      // For subjective board questions: default marked for Gemini review (not counted as wrong)
      if (isSubj) {
        return {
          ...t,
          isCorrect: Boolean(t.selectedOption),
          studentAnswer: t.selectedOption
        };
      }

      const verifiedCorrect = q ? evaluateAnswerCorrectness(q, t.selectedOption) : t.isCorrect;
      const { posMarks: qPosMarks, negMarks: qNegMarks } = getQuestionMarkingScheme(
        activeExamName,
        q
      );

      if (verifiedCorrect) {
        score += qPosMarks;
      } else if (t.selectedOption !== null && t.selectedOption !== "") {
        score -= qNegMarks;
      }
      return {
        ...t,
        isCorrect: verifiedCorrect
      };
    });

    // Save to database using authenticated user ID or isolated per-device guest ID
    const submitUserId = user?.id || activeUserId;
    if (!submitUserId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    markPlanTaskDoneIfNeeded(submitUserId);

    // Clear stale localStorage Error Log cache so newly conquered mistakes immediately vanish
    if (typeof window !== "undefined") {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("prepplatform_errlog_v1_")) {
            localStorage.removeItem(k);
          }
        });
      } catch {}
    }

    const submitRes = await submitExamAttempt(
      submitUserId,
      examTitleOverride || targetExam,
      payload,
      totalSeconds,
      score
    );

    const planSuffix = planTaskIdParam ? "&planTaskCompleted=1" : "";
    // Redirect to results with explicit attemptId so both guests and signed-in users see results immediately
    if (submitRes?.attemptId) {
      router.push(`/results?attemptId=${submitRes.attemptId}${planSuffix}`);
    } else {
      router.push(`/results${planSuffix ? `?${planSuffix.slice(1)}` : ""}`);
    }
  };

  // Clear the selected response and synchronize continuous chapter ledger
  const handleClearResponse = () => {
    const activeQuestion = questions[currentIndex];
    if (!activeQuestion) return;
    sessionAnsweredIdsRef.current.delete(activeQuestion.id);

    setTelemetry(prev => ({
      ...prev,
      [activeQuestion.id]: {
        ...prev[activeQuestion.id],
        selectedOption: null,
        isCorrect: false,
        swaps: (prev[activeQuestion.id]?.swaps || 0) + 1
      }
    }));

    if (chapterId && typeof window !== "undefined") {
      try {
        const offset = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : 0;
        const rawQ = localStorage.getItem(`pp_q_status_${chapterId}`);
        if (rawQ) {
          const qMap: Record<string, any> = JSON.parse(rawQ);
          if (qMap[activeQuestion.id]) {
            delete qMap[activeQuestion.id];
            localStorage.setItem(`pp_q_status_${chapterId}`, JSON.stringify(qMap));

            // Synchronize aggregate chapter progress ledger
            const totalSolved = Object.keys(qMap).length;
            const correctCount = Object.values(qMap).filter((v: any) => v.isCorrect).length;
            const incorrectCount = totalSolved - correctCount;
            const accuracy = totalSolved > 0 ? Math.round((correctCount / totalSolved) * 100) : 0;

            localStorage.setItem(
              `pp_ch_progress_${chapterId}`,
              JSON.stringify({
                solved: totalSolved,
                correct: correctCount,
                incorrect: incorrectCount,
                lastOffset: offset,
                lastQuestionIndex: currentIndex + offset + 1,
                timestamp: Date.now()
              })
            );
            localStorage.setItem(
              `pp_chapter_progress_${chapterId}`,
              JSON.stringify({
                solvedCount: totalSolved,
                correctCount,
                incorrectCount,
                accuracy,
                lastUpdated: Date.now()
              })
            );
          }
        }
      } catch (err) {
        console.warn("Failed to clear chapter progress from localStorage:", err);
      }
    }
  };

  // Mark for review AND go next
  const handleMarkAndNext = () => {
    toggleReview();
    navigateTo(currentIndex + 1);
  };

  // --- Rendering ---
  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-150">
        {/* Top Minimal Header Skeleton */}
        <div className="h-14 border-b border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between bg-white/80 dark:bg-[#060813]/80 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-16 h-7 rounded-full bg-zinc-100 dark:bg-white/[0.06] animate-pulse" />
            <div className="w-36 h-4 rounded-full bg-zinc-100 dark:bg-white/[0.06] animate-pulse hidden sm:block" />
          </div>
          <div className="w-28 h-7 rounded-full bg-zinc-100 dark:bg-white/[0.06] animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-white/[0.06] animate-pulse" />
            <div className="w-16 h-7 rounded-full bg-zinc-100 dark:bg-white/[0.06] animate-pulse" />
          </div>
        </div>

        {/* Center Question Reading Skeleton */}
        <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 animate-pulse">
          {/* Question Tag / Pill Skeleton */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-24 h-5 rounded-full bg-zinc-200 dark:bg-white/[0.08]" />
              <div className="w-32 h-5 rounded-full bg-zinc-100 dark:bg-white/[0.04]" />
            </div>
            <div className="w-12 h-5 rounded-full bg-zinc-100 dark:bg-white/[0.04]" />
          </div>

          {/* Question Body Lines */}
          <div className="space-y-3.5">
            <div className="w-full h-5 rounded-lg bg-zinc-200 dark:bg-white/[0.08]" />
            <div className="w-11/12 h-5 rounded-lg bg-zinc-200 dark:bg-white/[0.08]" />
            <div className="w-3/5 h-5 rounded-lg bg-zinc-200 dark:bg-white/[0.08]" />
          </div>

          {/* 4 Options Shimmer Cards */}
          <div className="space-y-3 pt-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-14 rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] flex items-center px-4 gap-3.5"
              >
                <div className="w-7 h-7 rounded-xl bg-zinc-200 dark:bg-white/[0.08] shrink-0" />
                <div
                  className="h-4 rounded-lg bg-zinc-200 dark:bg-white/[0.06]"
                  style={{ width: `${40 + i * 15}%` }}
                />
              </div>
            ))}
          </div>

          {/* Calibrating Status */}
          <div className="flex items-center justify-center gap-2 pt-6 text-xs text-zinc-500 font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            <span>Calibrating authentic practice questions...</span>
          </div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="p-8 rounded-3xl max-w-md shadow-sm border border-black/[0.08] dark:border-white/[0.08] bg-[#F9FAFB] dark:bg-[#12131A]">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-500 text-xl">
            🎉
          </div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">
            {mode === "reattempt" ? "Zero Mistakes to Re-attempt!" : mode === "revision" ? "No Bookmarks in this Vault Category" : "No Questions Available"}
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
            {mode === "reattempt" 
              ? "All questions in this test were solved correctly or no failed attempts were recorded."
              : mode === "revision"
              ? "You haven't bookmarked any questions with this tag yet. Star tricky questions during tests to populate your vault."
              : "No questions found for this exam module."}
          </p>
          <button
            onClick={() => router.push(mode === "reattempt" ? "/results" : mode === "revision" ? "/revision?tab=saved" : "/library")}
            className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            {mode === "reattempt" ? "Back to Results" : mode === "revision" ? "Go to Revision Hub" : "Go to Library"}
          </button>
        </div>
      </div>
    );
  }

  const flushPracticeSessionToDb = async () => {
    const newlyAnsweredIds = Array.from(sessionAnsweredIdsRef.current);
    if (newlyAnsweredIds.length === 0) return;
    sessionAnsweredIdsRef.current.clear();

    const answeredTelemetry = newlyAnsweredIds
      .map((qId) => {
        const t = telemetry[qId];
        if (
          !t ||
          t.selectedOption === null ||
          t.selectedOption === undefined ||
          t.selectedOption === ""
        ) {
          return null;
        }
        return {
          questionId: qId,
          selectedOption: t.selectedOption,
          timeSpent: Math.max(1, t.timeSpent || 1),
          isCorrect: Boolean(t.isCorrect),
          visits: t.visits || 1,
          swaps: t.swaps || 0,
          isMarkedReview: Boolean(t.isMarkedReview),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const exitUserId = user?.id || activeUserId;
    if (!exitUserId || answeredTelemetry.length === 0) return;

    const requiredNow = Math.min(targetCountParam, Math.max(1, questions.length));
    if (answeredTelemetry.length >= requiredNow) {
      markPlanTaskDoneIfNeeded(exitUserId);
    }

    if (typeof window !== "undefined") {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("prepplatform_errlog_v1_")) {
            localStorage.removeItem(k);
          }
        });
      } catch {}
    }

    const baseTitle = examTitleOverride || effectiveExam || targetExam;
    const drillTitle = /drill|practice|re-attempt|revision/i.test(baseTitle)
      ? baseTitle
      : `${baseTitle} • Chapter Drill`;

    try {
      await submitExamAttempt(
        exitUserId,
        drillTitle,
        answeredTelemetry,
        totalSeconds,
        0
      );
    } catch (e) {
      console.error("Auto-save practice telemetry error:", e);
    }
  };

  // Apple Focus Canvas for Chapter-wise, Sectional, & Drill Practice
  if (!isTcsIonSimulation) {
    const modeParam = searchParams.get("mode");
    const isChapterTest = modeParam === "test";
    const rawCount =
      searchParams.get("count") ||
      (planTaskIdParam && searchParams.get("targetCount")
        ? searchParams.get("targetCount")
        : null);
    const isCountAll =
      rawCount === "all" ||
      (type === "chapter" && Boolean(chapterId) && !isChapterTest && !rawCount);
    const countParam: number | "all" | undefined = isCountAll
      ? "all"
      : rawCount && !isNaN(parseInt(rawCount, 10))
      ? parseInt(rawCount, 10)
      : undefined;
    const offsetParam = searchParams.get("offset")
      ? parseInt(searchParams.get("offset")!, 10)
      : 0;

    return (
      <>
        <ApplePracticeWorkspace
          questions={questions}
          currentIndex={currentIndex}
          telemetry={telemetry}
          onSelectOption={handleSelectOption}
          onNavigate={navigateTo}
          onClearResponse={handleClearResponse}
          onSubmit={onInitiateSubmit}
          onFlushProgress={flushPracticeSessionToDb}
          onExit={async () => {
            if (
              confirm(
                "Are you sure you want to exit? Your practice progress will be saved."
              )
            ) {
              await flushPracticeSessionToDb();
              router.push(
                planTaskIdParam
                  ? "/study-plan"
                  : mode === "reattempt"
                  ? "/revision?tab=mistakes"
                  : mode === "revision"
                  ? "/revision?tab=saved"
                  : "/library"
              );
            }
          }}
          examTitle={examTitleOverride || effectiveExam || targetExam}
          targetExam={effectiveExam || targetExam}
          totalSeconds={totalSeconds}
          language={language}
          setLanguage={setLanguage}
          paperMode={paperMode}
          togglePaperMode={togglePaperMode}
          drillExplanations={drillExplanations}
          toggleDrillExplanation={toggleDrillExplanation}
          isBoardExamActive={isBoardExamActive}
          sessionToken={sessionToken}
          totalAvailableQuestions={totalAvailableQuestions}
          currentOffset={isCountAll ? 0 : offsetParam}
          sprintSize={
            isCountAll
              ? questions.length
              : typeof countParam === "number"
              ? countParam
              : questions.length
          }
          chapterId={chapterId || undefined}
        />
        {isBoardExamActive && (
          <BoardBulkSubmissionModal
            isOpen={isBulkModalOpen}
            onClose={() => setIsBulkModalOpen(false)}
            onConfirmSubmit={(bulkImages) => {
              setIsBulkModalOpen(false);
              executeFinalSubmit(bulkImages);
            }}
            examTitle={activeExamName}
            totalQuestions={questions.length}
            subjectiveCount={
              questions.filter(
                (q) =>
                  q.type === "SUBJECTIVE" ||
                  (isBoardExamActive && (!q.optA || !q.optB))
              ).length
            }
            attachedCount={
              Object.values(telemetry).filter(
                (t) =>
                  t.selectedOption &&
                  (t.selectedOption.includes("imageUrl") ||
                    t.selectedOption.includes("data:image"))
              ).length
            }
          />
        )}
      </>
    );
  }

  const hasAnyHindi = questions.some((q) => Boolean(q?.text_hi));

  const formatCountdown = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  if (!hasAgreedToRules) {
    const posMarksDisplay = isBoardExamActive ? "1–5" : `+${examBenchmark.posMarks.toFixed(1)}`;
    const negMarksDisplay = isBoardExamActive
      ? "0"
      : `-${Number.isInteger(examBenchmark.negMarks) ? examBenchmark.negMarks.toFixed(1) : examBenchmark.negMarks.toFixed(2)}`;

    return (
      <div
        className={`min-h-[100dvh] flex flex-col items-center justify-center p-3.5 sm:p-6 font-sans transition-colors ${
          paperMode
            ? "bg-[#F4F1EA] text-zinc-900"
            : "dark bg-[#060813] text-zinc-100"
        }`}
      >
        <div
          className={`max-w-3xl w-full rounded-3xl shadow-2xl border overflow-hidden ${
            paperMode
              ? "bg-white border-zinc-200/90 text-zinc-900"
              : "bg-[#11131D] border-white/[0.1] text-zinc-100"
          }`}
        >
          {/* Header */}
          <div
            className={`px-5 sm:px-8 py-5 border-b flex items-start justify-between gap-3 ${
              paperMode
                ? "bg-zinc-50/90 border-zinc-200/80"
                : "bg-white/[0.03] border-white/[0.08]"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/library?exam=${encodeURIComponent(effectiveExam)}${
                        type === "full" ? "&tab=full" : type === "subject" ? "&tab=sectional" : ""
                      }`
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    paperMode
                      ? "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                      : "bg-white/[0.06] border-white/[0.1] text-zinc-300 hover:text-white"
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{type === "full" ? "All PYQ Papers" : "Back"}</span>
                </button>
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono font-semibold ${
                    paperMode
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Official CBT Examination Mode</span>
                </div>
              </div>
              <h2
                className={`text-xl sm:text-2xl font-bold tracking-tight ${
                  paperMode ? "text-zinc-950" : "text-white"
                }`}
              >
                Examination Guidelines &amp; Rules
              </h2>
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
                    paperMode
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-amber-500/10 border-amber-500/25 text-amber-300"
                  }`}
                >
                  Selected Set: {activeExamName}
                </span>
                {type === "full" && (
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/library?exam=${encodeURIComponent(effectiveExam)}&tab=full`)
                    }
                    className={`text-[11px] font-semibold underline underline-offset-2 cursor-pointer ${
                      paperMode
                        ? "text-blue-700 hover:text-blue-900"
                        : "text-blue-400 hover:text-blue-300"
                    }`}
                  >
                    Switch Year / Shift →
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={togglePaperMode}
              title={paperMode ? "Switch to Dark Mode" : "Switch to Paper Canvas"}
              className={`p-2 rounded-full border shrink-0 transition-colors cursor-pointer ${
                paperMode
                  ? "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
                  : "bg-white/[0.06] border-white/[0.1] text-amber-300 hover:bg-white/[0.12]"
              }`}
            >
              {paperMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          {/* 3-Stat Official Exam Strip */}
          <div
            className={`grid grid-cols-3 divide-x border-b text-center py-3 px-2 ${
              paperMode
                ? "bg-white border-zinc-200/80 divide-zinc-200"
                : "bg-[#0D0F18] border-white/[0.08] divide-white/[0.08]"
            }`}
          >
            <div>
              <p className={`text-[10px] font-mono uppercase tracking-wider ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                Duration
              </p>
              <p className={`text-sm sm:text-base font-bold font-mono mt-0.5 ${paperMode ? "text-zinc-900" : "text-white"}`}>
                {officialDurationMinutes} Mins
              </p>
            </div>
            <div>
              <p className={`text-[10px] font-mono uppercase tracking-wider ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                Questions
              </p>
              <p className={`text-sm sm:text-base font-bold font-mono mt-0.5 ${paperMode ? "text-zinc-900" : "text-white"}`}>
                {questions.length} Qs
              </p>
            </div>
            <div>
              <p className={`text-[10px] font-mono uppercase tracking-wider ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                Marking
              </p>
              <p className="text-sm sm:text-base font-bold font-mono mt-0.5">
                <span className={paperMode ? "text-emerald-700" : "text-emerald-400"}>{posMarksDisplay}</span>
                <span className="mx-1 text-zinc-400">/</span>
                <span className={paperMode ? "text-rose-600" : "text-rose-400"}>{negMarksDisplay}</span>
              </p>
            </div>
          </div>

          {/* Instructions Body */}
          <div
            className={`p-5 sm:p-8 max-h-[52vh] overflow-y-auto space-y-4 text-xs sm:text-sm leading-relaxed custom-scrollbar ${
              paperMode ? "text-zinc-700" : "text-zinc-300"
            }`}
          >
            {examSections.length > 1 && (
              <div
                className={`rounded-2xl border overflow-hidden ${
                  paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.08]"
                }`}
              >
                <div
                  className={`px-3.5 py-2 border-b text-[10px] font-mono font-bold uppercase tracking-wider flex items-center justify-between ${
                    paperMode
                      ? "bg-zinc-100 border-zinc-200 text-zinc-600"
                      : "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                  }`}
                >
                  <span>Official Section Order</span>
                  <span>Range</span>
                </div>
                <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {examSections.map((sec, idx) => (
                    <div
                      key={sec.key}
                      className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span
                        className={`font-semibold truncate ${
                          paperMode ? "text-zinc-900" : "text-zinc-100"
                        }`}
                      >
                        {idx + 1}. {sec.name}
                      </span>
                      <span
                        className={`font-mono text-[11px] shrink-0 ${
                          paperMode ? "text-zinc-600" : "text-zinc-400"
                        }`}
                      >
                        Q{sec.startIndex + 1}–Q{sec.endIndex + 1} ({sec.count} Qs)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p>
              1. Total duration of this examination is{" "}
              <strong className={`font-mono ${paperMode ? "text-zinc-950" : "text-white"}`}>
                {officialDurationMinutes} Minutes
              </strong>{" "}
              for{" "}
              <strong className={`font-mono ${paperMode ? "text-zinc-950" : "text-white"}`}>
                {questions.length} Questions
              </strong>.
            </p>
            <p>
              2. The countdown timer in the top header tracks the remaining time available for you to complete the paper.
            </p>
            <p>
              3. The Question Palette tracks your progress using standardized CBT status indicators:
            </p>
            <ul className="space-y-2.5 pl-2 sm:pl-4">
              <li className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-full border shrink-0 ${
                    paperMode ? "bg-zinc-100 border-zinc-300" : "bg-white/[0.06] border-white/25"
                  }`}
                />
                <span>You have not visited the question yet.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-rose-500/85 shrink-0" />
                <span>You have visited but not answered the question.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-emerald-500 shrink-0" />
                <span>You have answered the question.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-amber-500 shrink-0" />
                <span>You have marked the question for review.</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-amber-500 shrink-0 relative">
                  <span className="w-2 h-2 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5" />
                </span>
                <span>Answered &amp; Marked for Review (will be evaluated).</span>
              </li>
            </ul>
            <p>
              4. Use{" "}
              <strong className={paperMode ? "text-zinc-950" : "text-white"}>
                Save &amp; Next
              </strong>{" "}
              or open the{" "}
              <strong className={paperMode ? "text-zinc-950" : "text-white"}>
                Question Palette
              </strong>{" "}
              at the top to jump between any questions anytime.
            </p>
          </div>

          {/* Agreement & Launch Footer */}
          <div
            className={`p-5 sm:px-8 border-t ${
              paperMode
                ? "bg-zinc-50 border-zinc-200/80"
                : "bg-black/40 border-white/[0.08]"
            }`}
          >
            <label className="flex items-start space-x-3 cursor-pointer group mb-5">
              <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  checked={rulesCheckboxChecked}
                  onChange={(e) => setRulesCheckboxChecked(e.target.checked)}
                  className={`peer appearance-none w-5 h-5 border-2 rounded-lg focus:ring-2 focus:ring-emerald-500 checked:bg-emerald-500 checked:border-emerald-500 transition-all cursor-pointer ${
                    paperMode ? "border-zinc-400 bg-white" : "border-white/25 bg-white/[0.04]"
                  }`}
                />
                <svg
                  className="absolute w-3.5 h-3.5 pointer-events-none opacity-0 peer-checked:opacity-100 text-black stroke-[3]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span
                className={`text-xs sm:text-sm font-medium select-none leading-relaxed ${
                  paperMode ? "text-zinc-700" : "text-zinc-300"
                }`}
              >
                I have read and understood the instructions. I declare that I am ready to begin my timed CBT examination simulation.
              </span>
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (rulesCheckboxChecked) {
                    setHasAgreedToRules(true);
                  } else {
                    alert("Please tick the declaration checkbox before starting.");
                  }
                }}
                className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-8 py-3 rounded-xl shadow-lg shadow-emerald-500/20 transition-all text-sm w-full sm:w-auto cursor-pointer active:scale-[0.99]"
              >
                I am ready to begin →
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeQuestion = questions[currentIndex];
  const activeStats = telemetry[activeQuestion.id];
  const options = [activeQuestion.optA, activeQuestion.optB, activeQuestion.optC, activeQuestion.optD, activeQuestion.optE].filter(Boolean);
  const cleanedActiveShift = cleanShiftLabel(activeQuestion.shift, activeQuestion.year);
  const activeUserName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Guest Aspirant";

  // Status counts for the legend
  const counts = {
    answered: Object.values(telemetry).filter(t => t.status === "ATTEMPTED" && !t.isMarkedReview).length,
    notAnswered: Object.values(telemetry).filter(t => t.status === "UNATTEMPTED" && !t.isMarkedReview).length,
    notVisited: Object.values(telemetry).filter(t => t.status === "NOT_VISITED").length,
    review: Object.values(telemetry).filter(t => t.isMarkedReview && t.status !== "ATTEMPTED").length,
    answeredReview: Object.values(telemetry).filter(t => t.isMarkedReview && t.status === "ATTEMPTED").length,
  };

  return (
    <div
      className={`h-[100dvh] flex flex-col font-sans select-none overflow-hidden transition-colors ${
        paperMode ? "bg-[#F4F1EA] text-zinc-900" : "dark bg-[#060813] text-zinc-100"
      }`}
    >
      {/* 1. COMPACT SINGLE-LINE CBT HEADER */}
      <header
        className={`px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2 z-20 shrink-0 border-b backdrop-blur-xl ${
          paperMode
            ? "bg-white/95 border-zinc-200/90 text-zinc-900"
            : "bg-[#0B0E1A]/95 border-white/[0.08] text-zinc-100"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (confirm("Exit this mock test and return to paper library?")) {
                router.push(
                  `/library?exam=${encodeURIComponent(effectiveExam)}${
                    type === "full" ? "&tab=full" : type === "subject" ? "&tab=sectional" : ""
                  }`
                );
              }
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              paperMode
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200"
                : "bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/[0.1]"
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>

          <h1
            title={activeExamName}
            className={`text-xs sm:text-sm font-bold tracking-tight truncate min-w-0 ${
              paperMode ? "text-zinc-900" : "text-white"
            }`}
          >
            {activeExamName}
          </h1>

          {mode === "reattempt" && (
            <span className="hidden md:inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-500 border border-rose-500/25 shrink-0">
              Re-Attempt
            </span>
          )}
          {mode === "custom" && (
            <span className="hidden md:inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/25 shrink-0">
              Custom CBT
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* PRINT / DOWNLOAD PAPER BUTTON (Desktop) */}
          <button
            type="button"
            onClick={() => {
              const printUrl = `/exam/print?exam=${encodeURIComponent(effectiveExam)}&title=${encodeURIComponent(activeExamName)}&type=${type}${chapterId ? `&chapterId=${chapterId}` : ""}${subjectId ? `&subjectId=${subjectId}` : ""}${year ? `&year=${year}` : ""}${shift ? `&shift=${encodeURIComponent(shift)}` : ""}&solutions=0`;
              window.open(printUrl, "_blank");
            }}
            title="Download / Print Clean Question Paper PDF"
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              paperMode
                ? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border-zinc-200"
                : "bg-white/[0.05] text-zinc-300 hover:text-white border-white/[0.08]"
            }`}
          >
            <Printer className="w-3.5 h-3.5 text-emerald-500" />
            <span>Print</span>
          </button>

          {/* EYE COMFORT / THEME TOGGLE */}
          <button
            type="button"
            onClick={togglePaperMode}
            title={paperMode ? "Switch to Dark Obsidian" : "Switch to Paper Canvas"}
            className={`p-1.5 rounded-full border transition-all cursor-pointer shrink-0 ${
              paperMode
                ? "bg-amber-100 text-amber-900 border-amber-300"
                : "bg-white/[0.06] text-amber-300 border-white/[0.1] hover:bg-white/[0.12]"
            }`}
          >
            {paperMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          {/* TCS iON 13-LANGUAGE BILINGUAL PAPER SELECTOR (Silent inside Timed CBT Hall) */}
          <label
            title="View exam paper in any of 13 Indian languages"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold border transition-all shrink-0 ${
              paperMode
                ? "bg-zinc-100 text-zinc-800 border-zinc-200"
                : "bg-white/[0.06] text-zinc-200 border-white/[0.1]"
            }`}
          >
            {translatingCbtPaper ? (
              <Loader2 className="w-3 h-3 animate-spin text-emerald-400 shrink-0" />
            ) : (
              <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
            )}
            <select
              aria-label="View CBT paper in Indian language"
              value={paperLang}
              onChange={(e) => {
                const next = e.target.value as TutorLanguage;
                setPaperLang(next);
                setLanguage(next === "Hindi" ? "hi" : "en");
              }}
              className="bg-transparent focus:outline-none cursor-pointer text-[11px] font-bold"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option
                  key={l.id}
                  value={l.id}
                  className="bg-zinc-900 text-white"
                >
                  {l.shortLabel}
                </option>
              ))}
            </select>
          </label>

          {/* COUNTDOWN TIMER */}
          <div
            className={`flex items-center gap-1 px-2 sm:px-3 py-1 rounded-full border font-mono text-xs sm:text-sm font-bold shrink-0 ${
              isTimeExpired || isTimeLow
                ? paperMode
                  ? "bg-rose-50 border-rose-300 text-rose-700"
                  : "bg-rose-500/15 border-rose-500/35 text-rose-300"
                : paperMode
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
            }`}
            title={`Time left (${officialDurationMinutes} min total)`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{formatCountdown(remainingSeconds)}</span>
          </div>

          {/* MOBILE QUESTION PALETTE BUTTON */}
          <button
            type="button"
            onClick={() => setIsMobilePaletteOpen(true)}
            className={`lg:hidden flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-mono font-bold border active:scale-95 transition-all cursor-pointer shrink-0 ${
              paperMode
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border-zinc-300"
                : "bg-white/[0.08] hover:bg-white/[0.14] text-white border-white/[0.15]"
            }`}
            title="Open Question Palette"
          >
            <Grid3X3 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>{currentIndex + 1}/{questions.length}</span>
          </button>

          {/* HEADER SUBMIT BUTTON (Mobile + Desktop) */}
          <button
            type="button"
            onClick={onInitiateSubmit}
            className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-[11px] sm:text-xs transition-all cursor-pointer active:scale-95 shrink-0 shadow-xs"
          >
            Submit
          </button>
        </div>
      </header>

      {/* 1B. AUTHENTIC EXAM HALL SECTION SWITCHER BAR */}
      {examSections.length > 1 && (
        <div
          className={`shrink-0 border-b px-3 sm:px-6 h-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar ${
            paperMode
              ? "bg-[#F8F6F0] border-zinc-200/90 text-zinc-800"
              : "bg-[#090C17] border-white/[0.08] text-zinc-200"
          }`}
        >
          <span
            className={`hidden sm:inline text-[10px] font-mono uppercase tracking-wider font-bold mr-1 shrink-0 ${
              paperMode ? "text-zinc-500" : "text-zinc-400"
            }`}
          >
            Sections:
          </span>
          {examSections.map((sec) => {
            const isActiveSec = activeSection?.key === sec.key;
            const answeredInSec = questions
              .slice(sec.startIndex, sec.endIndex + 1)
              .filter((q) => telemetry[q.id]?.status === "ATTEMPTED").length;
            return (
              <button
                key={sec.key}
                type="button"
                title={`${sec.name} (Q${sec.startIndex + 1}–Q${sec.endIndex + 1})`}
                onClick={() => navigateTo(sec.startIndex)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer shrink-0 ${
                  isActiveSec
                    ? paperMode
                      ? "bg-zinc-900 text-white border-zinc-900 shadow-xs"
                      : "bg-emerald-500 text-zinc-950 border-emerald-400 font-bold shadow-xs"
                    : paperMode
                    ? "bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200"
                    : "bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border-white/[0.08]"
                }`}
              >
                <span>{sec.shortName}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActiveSec
                      ? paperMode
                        ? "bg-white/20 text-white"
                        : "bg-black/20 text-zinc-950"
                      : paperMode
                      ? "bg-zinc-100 text-zinc-500"
                      : "bg-white/[0.06] text-zinc-400"
                  }`}
                >
                  {answeredInSec}/{sec.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 2. LEFT MAIN SCREEN */}
        <div
          className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ${
            paperMode ? "bg-[#F4F1EA]" : "bg-[#060813]"
          }`}
        >
          {/* Question Sub-Header */}
          <div
            className={`px-3.5 sm:px-8 py-2.5 border-b shrink-0 space-y-1.5 ${
              paperMode
                ? "bg-[#FAF8F3] border-zinc-200/80 text-zinc-900"
                : "bg-[#0C0F1C] border-white/[0.07] text-zinc-100"
            }`}
          >
            {/* Row 1: Q#, Shift Pill & Quick Actions */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                <span
                  className={`text-sm sm:text-base font-black font-mono shrink-0 ${
                    paperMode ? "text-zinc-950" : "text-white"
                  }`}
                >
                  Q{currentIndex + 1}
                </span>

                {activeQuestion.year && (
                  <span
                    title={`${activeQuestion.year}${cleanedActiveShift ? ` • ${cleanedActiveShift}` : ""}`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] sm:text-[11px] font-bold border min-w-0 max-w-[200px] sm:max-w-sm ${
                      paperMode
                        ? "bg-amber-100/90 text-amber-950 border-amber-300"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    }`}
                  >
                    <span className="truncate">
                      {activeQuestion.year}
                      {cleanedActiveShift ? ` • ${cleanedActiveShift}` : ""}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <BookmarkButton questionId={activeQuestion.id} variant="compact" />
                <ReportQuestionModal
                  questionId={activeQuestion.id}
                  questionText={activeQuestion.text}
                  currentAnswer={activeQuestion.correctAnswer}
                  variant="compact"
                />
              </div>
            </div>

            {/* Row 2: Chapter, Type Badge & Marking Scheme */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold border truncate max-w-[190px] sm:max-w-md ${
                      paperMode
                        ? "bg-indigo-50 text-indigo-900 border-indigo-200"
                        : "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                    }`}
                  >
                    <span className="truncate">
                      {activeQuestion.chapter?.name ||
                        (typeof activeQuestion.chapter === "string"
                          ? activeQuestion.chapter
                          : "Chapter Practice")}
                    </span>
                  </span>
                )}

                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase shrink-0 border ${
                    activeQuestion.type === "NUMERICAL"
                      ? paperMode
                        ? "bg-teal-50 text-teal-800 border-teal-200"
                        : "bg-teal-500/15 text-teal-300 border-teal-500/30"
                      : paperMode
                      ? "bg-zinc-100 text-zinc-700 border-zinc-200"
                      : "bg-white/[0.05] text-zinc-300 border-white/[0.1]"
                  }`}
                >
                  {activeQuestion.type === "NUMERICAL"
                    ? "Numerical"
                    : isBoardExamActive && (activeQuestion.type === "SUBJECTIVE" || !options.length)
                    ? "Subjective"
                    : "MCQ"}
                </span>
              </div>

              {(() => {
                const sectionScheme = getQuestionMarkingScheme(activeExamName, activeQuestion);
                const activeMarks = Number(
                  activeQuestion.marks ??
                    (activeQuestion.aiExplanation as any)?.marks ??
                    (isBoardExamActive
                      ? currentIndex < 16
                        ? 1
                        : currentIndex < 21
                        ? 2
                        : currentIndex < 28
                        ? 3
                        : currentIndex < 30
                        ? 4
                        : 5
                      : sectionScheme.posMarks)
                );
                const negVal = isBoardExamActive ? 0 : sectionScheme.negMarks;
                const negStr = Number.isInteger(negVal) ? negVal.toFixed(1) : negVal.toFixed(2);
                return (
                  <span
                    className={`text-[10px] sm:text-xs font-mono font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                      paperMode
                        ? "bg-white text-zinc-600 border-zinc-200"
                        : "bg-white/[0.04] text-zinc-400 border-white/[0.08]"
                    }`}
                  >
                    <span className={paperMode ? "text-emerald-700 font-bold" : "text-emerald-400 font-bold"}>
                      +{activeMarks.toFixed(1)}
                    </span>{" "}
                    <span className={paperMode ? "text-rose-600 font-bold" : "text-rose-400 font-bold"}>
                      -{negStr}
                    </span>
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Question Body */}
          <div
            className={`flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 lg:px-10 custom-scrollbar transition-colors ${
              paperMode ? "bg-[#F4F1EA]" : "bg-[#060813]"
            }`}
          >
            <div
              className={`max-w-4xl mx-auto rounded-3xl p-4 sm:p-8 transition-all ${
                paperMode
                  ? "bg-white border border-zinc-200/90 shadow-sm text-zinc-900"
                  : "bg-[#12131A] border border-white/[0.08] text-zinc-100 shadow-xl"
              }`}
            >
              {/* Reading Comprehension Passage */}
              {(activeQuestion.passage || activeQuestion.passage_hi) && (
                <div
                  className={`mb-5 p-4 sm:p-5 rounded-2xl border shadow-inner ${
                    paperMode
                      ? "bg-amber-50/80 border-amber-200/80 text-zinc-800"
                      : "bg-blue-500/5 border-blue-500/20 text-zinc-200"
                  }`}
                >
                  <div
                    className={`text-[10px] font-mono font-bold uppercase mb-2 tracking-wider ${
                      paperMode ? "text-amber-800" : "text-blue-400"
                    }`}
                  >
                    Reading Comprehension Passage
                  </div>
                  <div
                    className={`text-[14px] sm:text-[15px] italic leading-relaxed whitespace-pre-wrap ${
                      language === "hi" ? "font-hindi" : "font-serif"
                    }`}
                  >
                    <MathText
                      content={
                        language === "hi" && activeQuestion.passage_hi
                          ? activeQuestion.passage_hi
                          : activeQuestion.passage || ""
                      }
                      imageUrls={[]}
                      className={paperMode ? "text-zinc-800" : "text-zinc-200"}
                    />
                  </div>
                </div>
              )}

              <div>
                {activeCbtTranslation ? (
                  <div className="mb-5 max-w-4xl space-y-2">
                    <MathText
                      content={activeCbtTranslation.questionText}
                      imageUrls={activeQuestion.imageUrls}
                      className={`text-[15.5px] sm:text-[17.5px] leading-relaxed ${
                        paperMode ? "text-zinc-900 font-medium" : "text-zinc-100 font-medium"
                      }`}
                    />
                    <div
                      className={`text-[13px] sm:text-[14px] leading-relaxed border-l-2 border-emerald-500/35 pl-3 ${
                        paperMode ? "text-zinc-600" : "text-zinc-400"
                      }`}
                    >
                      <MathText content={activeQuestion.text} imageUrls={[]} />
                    </div>
                  </div>
                ) : (
                  <MathText
                    content={
                      language === "hi" && activeQuestion.text_hi
                        ? activeQuestion.text_hi
                        : activeQuestion.text
                    }
                    imageUrls={activeQuestion.imageUrls}
                    className={`text-[15.5px] sm:text-[17.5px] mb-5 leading-relaxed max-w-4xl ${
                      paperMode ? "text-zinc-900 font-medium" : "text-zinc-100 font-normal"
                    }`}
                  />
                )}
              </div>

              {activeQuestion.imageUrls && activeQuestion.imageUrls.length > 0 && (
                <div className="mb-6 max-w-2xl flex flex-col gap-4">
                  {activeQuestion.imageUrls
                    .filter(
                      (u: unknown) =>
                        typeof u === "string" &&
                        u.trim() !== "" &&
                        !/^\/(?:static\/)?diagrams\//i.test(u.trim())
                    )
                    .map((url: string, idx: number) => {
                      const text =
                        language === "hi" && activeQuestion.text_hi
                          ? activeQuestion.text_hi
                          : activeQuestion.text;
                      if (text && (text.includes(`[IMAGE_${idx + 1}]`) || text.includes(url))) return null;

                      return (
                        <img
                          key={idx}
                          src={url}
                          alt={`Question Diagram ${idx + 1}`}
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = "none";
                          }}
                          className={`w-full h-auto rounded-2xl border shadow-md bg-white p-2 ${
                            paperMode ? "border-zinc-200" : "border-white/[0.08]"
                          }`}
                        />
                      );
                    })}
                </div>
              )}

              {/* Options, Numerical, or Board Subjective Workspace */}
              {isBoardExamActive && (activeQuestion.type === "SUBJECTIVE" || !options.length) ? (
                <BoardSubjectiveWorkspace
                  questionId={activeQuestion.id}
                  questionNumber={currentIndex + 1}
                  examTitle={activeExamName}
                  marks={Number(
                    activeQuestion.marks ??
                      (activeQuestion.aiExplanation as any)?.marks ??
                      (currentIndex < 21 ? 2 : currentIndex < 28 ? 3 : currentIndex < 30 ? 4 : 5)
                  )}
                  correctAnswerText={activeQuestion.correctAnswer}
                  savedAnswer={activeStats.selectedOption || null}
                  onAnswerChange={(payload) => handleSelectOption(payload)}
                  sessionToken={sessionToken}
                />
              ) : activeQuestion.type === "NUMERICAL" ? (
                <div className="max-w-sm mt-4">
                  <label
                    className={`block text-xs font-mono uppercase tracking-wider mb-2 font-bold ${
                      paperMode ? "text-zinc-800" : "text-zinc-200"
                    }`}
                  >
                    Enter Numerical Value
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={`w-full rounded-xl p-4 text-lg font-mono font-bold outline-none border-2 transition-all shadow-xs ${
                      paperMode
                        ? "bg-amber-50/70 border-amber-300 text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                        : "bg-[#0B0D16] border-white/[0.18] text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-zinc-500"
                    }`}
                    placeholder="e.g. 14, 0.5, 28"
                    value={activeStats.selectedOption || ""}
                    onChange={(e) => handleSelectOption(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-2.5 sm:space-y-3 max-w-4xl">
                  {options.map((opt, i) => {
                    if (!opt) return null;
                    const isSelected = activeStats.selectedOption === opt;
                    const isNumericKey =
                      activeQuestion.correctAnswer &&
                      ["1", "2", "3", "4", "5"].includes(String(activeQuestion.correctAnswer).trim());
                    const letter = isNumericKey
                      ? String(i + 1)
                      : ["A", "B", "C", "D", "E"][i] || String(i + 1);

                    let displayOpt = opt;
                    if (activeCbtTranslation?.options) {
                      const foundTranslated = activeCbtTranslation.options.find(
                        (to) =>
                          to.label === (["A", "B", "C", "D", "E"][i] || String(i + 1))
                      );
                      if (foundTranslated?.text) {
                        displayOpt = foundTranslated.text;
                      }
                    } else if (language === "hi") {
                      if (i === 0 && activeQuestion.optA_hi) displayOpt = activeQuestion.optA_hi;
                      if (i === 1 && activeQuestion.optB_hi) displayOpt = activeQuestion.optB_hi;
                      if (i === 2 && activeQuestion.optC_hi) displayOpt = activeQuestion.optC_hi;
                      if (i === 3 && activeQuestion.optD_hi) displayOpt = activeQuestion.optD_hi;
                      if (i === 4 && activeQuestion.optE_hi) displayOpt = activeQuestion.optE_hi;
                    }

                    return (
                      <div
                        key={i}
                        onClick={() => handleSelectOption(opt)}
                        className={`flex items-center p-3 sm:p-4 rounded-2xl border cursor-pointer transition-all duration-100 min-h-[50px] active:scale-[0.98] ui-chrome ${
                          isSelected
                            ? paperMode
                              ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-500/35 shadow-sm"
                              : "border-emerald-500/60 bg-emerald-500/15 ring-1 ring-emerald-500/40 text-white shadow-lg shadow-emerald-950/20 font-medium"
                            : paperMode
                            ? "border-zinc-200 bg-zinc-50/70 hover:bg-white hover:border-zinc-300 text-zinc-900"
                            : "border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.16] text-zinc-200"
                        }`}
                      >
                        <div
                          className={`shrink-0 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl font-bold font-mono text-xs sm:text-sm mr-3 sm:mr-3.5 border transition-colors ${
                            isSelected
                              ? "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm"
                              : paperMode
                              ? "bg-zinc-200/80 border-zinc-300 text-zinc-800"
                              : "bg-white/[0.06] border-white/[0.1] text-zinc-300"
                          }`}
                        >
                          {letter}
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <MathText
                            content={
                              displayOpt &&
                              (displayOpt.includes("\\") ||
                                displayOpt.includes("^") ||
                                displayOpt.includes("_")) &&
                              !displayOpt.includes("$") &&
                              !displayOpt.includes("![") &&
                              !displayOpt.includes("<img")
                                ? `$${displayOpt.trim()}$`
                                : (displayOpt || "").replace(/\$\$/g, "$")
                            }
                            className={`option-math text-left text-[14.5px] sm:text-[16px] leading-snug ${
                              isSelected
                                ? paperMode
                                  ? "text-emerald-950 font-bold"
                                  : "text-white font-semibold"
                                : paperMode
                                ? "text-zinc-900"
                                : "text-zinc-200"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DRILL MODE INSTANT FEEDBACK BANNER */}
              {submode === "drill" && activeStats.selectedOption !== null && (
                <div
                  className={`mt-6 p-5 rounded-2xl border animate-in fade-in slide-in-from-top-2 duration-200 space-y-3 ${
                    activeStats.isCorrect
                      ? paperMode
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : paperMode
                      ? "bg-rose-50 border-rose-300 text-rose-900"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold">
                        {activeStats.isCorrect ? "✓ Correct Answer!" : "✗ Incorrect Answer"}
                      </span>
                      <span
                        className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${
                          paperMode
                            ? "bg-white text-zinc-900 border-zinc-300"
                            : "bg-black/40 text-white border-white/10"
                        }`}
                      >
                        Official Key:{" "}
                        {(() => {
                          const raw = String(activeQuestion.correctAnswer || "").trim();
                          if (/^[A-E]$/i.test(raw)) return `Option ${raw.toUpperCase()}`;
                          if (/^[1-5]$/.test(raw))
                            return `Option ${["A", "B", "C", "D", "E"][parseInt(raw, 10) - 1]}`;
                          const cleanRaw = raw.replace(/<[^>]*>/g, "").replace(/[\$\\ ]/g, "").trim();
                          for (let i = 0; i < options.length; i++) {
                            const opt = options[i] || "";
                            const cleanOpt = opt.replace(/<[^>]*>/g, "").replace(/[\$\\ ]/g, "").trim();
                            if (opt === raw || (cleanOpt && cleanOpt === cleanRaw)) {
                              return `Option ${["A", "B", "C", "D", "E"][i]}`;
                            }
                          }
                          return raw.replace(/<[^>]*>/g, "").replace(/[\$]/g, "").trim() || raw;
                        })()}
                      </span>
                    </div>

                    <button
                      onClick={() => toggleDrillExplanation(activeQuestion.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        paperMode
                          ? "bg-white hover:bg-zinc-100 text-zinc-900 border-zinc-300"
                          : "bg-white/[0.08] hover:bg-white/[0.15] text-white border-white/20"
                      }`}
                    >
                      <span>{drillExplanations[activeQuestion.id] ? "Hide Solution" : "Explain Solution"}</span>
                    </button>
                  </div>

                  {drillExplanations[activeQuestion.id] && (
                    <div
                      className={`pt-2 text-xs border-t leading-relaxed font-sans space-y-2 ${
                        paperMode ? "text-zinc-800 border-zinc-200" : "text-zinc-300 border-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-semibold ${paperMode ? "text-emerald-700" : "text-emerald-400"}`}>
                          Step-by-Step Explanation
                        </span>
                      </div>
                      {(() => {
                        const parsed =
                          typeof activeQuestion.aiExplanation === "object" ? activeQuestion.aiExplanation : null;
                        const sol =
                          parsed?.solutionHtml || parsed?.stepByStep || parsed?.text || activeQuestion.explanation;
                        if (sol) {
                          return (
                            <div className="mt-2">
                              <MathText content={sol} className={paperMode ? "text-zinc-800" : "text-zinc-200"} />
                            </div>
                          );
                        }
                        return (
                          <p>
                            The official correct answer for this question is calibrated against{" "}
                            <strong>{activeExamName}</strong>.
                          </p>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* High-Contrast Single-Row CBT Action Footer */}
          <footer
            className={`shrink-0 border-t px-3 sm:px-6 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-xl ${
              paperMode
                ? "bg-white/95 border-zinc-200/90 text-zinc-900"
                : "bg-[#0B0E1A]/95 border-white/[0.08] text-zinc-100"
            }`}
          >
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => navigateTo(currentIndex - 1)}
                  className={`px-2.5 sm:px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-35 disabled:cursor-not-allowed ${
                    paperMode
                      ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300"
                      : "bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/[0.12]"
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xs:inline sm:inline">Prev</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearResponse}
                  disabled={!activeStats.selectedOption}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    paperMode
                      ? "bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-300"
                      : "bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 border-white/[0.1]"
                  }`}
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={handleMarkAndNext}
                  className={`px-2.5 sm:px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    activeStats.isMarkedReview
                      ? "bg-amber-500 text-zinc-950 border-amber-500 font-bold"
                      : paperMode
                      ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                      : "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35"
                  }`}
                >
                  <span className="sm:hidden">Review</span>
                  <span className="hidden sm:inline">Mark &amp; Next</span>
                </button>
              </div>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => navigateTo(currentIndex + 1)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-3.5 sm:px-7 py-2 rounded-xl shadow-md shadow-emerald-500/20 text-xs sm:text-sm tracking-tight transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98] shrink-0"
                >
                  <span>Save &amp; Next</span>
                  <ChevronRight className="w-4 h-4 text-zinc-950 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onInitiateSubmit}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold px-4 sm:px-7 py-2 rounded-xl shadow-md shadow-emerald-500/20 text-xs sm:text-sm tracking-tight transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98] shrink-0"
                >
                  <span>Submit Test</span>
                  <ChevronRight className="w-4 h-4 text-zinc-950 shrink-0" />
                </button>
              )}
            </div>
          </footer>
        </div>

        {/* 3. RIGHT SIDEBAR (Desktop CBT Question Palette) */}
        <aside
          className={`w-80 border-l flex-col overflow-hidden shrink-0 hidden lg:flex ${
            paperMode
              ? "bg-white border-zinc-200 text-zinc-900"
              : "bg-[#0B0E1A] border-white/[0.08] text-zinc-100"
          }`}
        >
          {/* User Profile */}
          <div
            className={`p-4 flex items-center space-x-3 shrink-0 border-b ${
              paperMode
                ? "bg-zinc-50 border-zinc-200"
                : "bg-white/[0.02] border-white/[0.06]"
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center font-bold text-emerald-600 dark:text-emerald-400 font-mono text-sm shrink-0">
              {activeUserName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-bold truncate ${paperMode ? "text-zinc-900" : "text-white"}`}>
                {activeUserName}
              </p>
              <p className={`text-[10px] font-mono truncate ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                {effectiveExam}
              </p>
            </div>
          </div>

          {/* Section Filter Tabs inside Desktop Palette */}
          {examSections.length > 1 && (
            <div
              className={`px-3 py-2 border-b flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
              }`}
            >
              <button
                type="button"
                onClick={() => setPaletteSectionKey("ALL")}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold shrink-0 cursor-pointer ${
                  paletteSectionKey === "ALL"
                    ? paperMode
                      ? "bg-zinc-900 text-white"
                      : "bg-white text-zinc-950"
                    : paperMode
                    ? "text-zinc-600 hover:bg-zinc-200/60"
                    : "text-zinc-400 hover:bg-white/[0.06]"
                }`}
              >
                All ({questions.length})
              </button>
              {examSections.map((sec) => (
                <button
                  key={`desk-tab-${sec.key}`}
                  type="button"
                  onClick={() => setPaletteSectionKey(sec.key)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold shrink-0 cursor-pointer ${
                    paletteSectionKey === sec.key
                      ? paperMode
                        ? "bg-zinc-900 text-white"
                        : "bg-white text-zinc-950 font-bold"
                      : paperMode
                      ? "text-zinc-600 hover:bg-zinc-200/60"
                      : "text-zinc-400 hover:bg-white/[0.06]"
                  }`}
                >
                  {sec.shortName}
                </button>
              ))}
            </div>
          )}

          {/* Section-Grouped Question Grid */}
          <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-4">
            {(paletteSectionKey === "ALL"
              ? examSections
              : examSections.filter((s) => s.key === paletteSectionKey)
            ).map((sec) => {
              const secQuestions = questions.slice(sec.startIndex, sec.endIndex + 1);
              const answeredInSec = secQuestions.filter(
                (q) => telemetry[q.id]?.status === "ATTEMPTED"
              ).length;
              return (
                <div key={`desk-grp-${sec.key}`} className="space-y-2">
                  {examSections.length > 1 && (
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                      <span
                        className={`font-bold truncate ${
                          paperMode ? "text-zinc-700" : "text-zinc-300"
                        }`}
                      >
                        {sec.shortName} (Q{sec.startIndex + 1}–{sec.endIndex + 1})
                      </span>
                      <span className={paperMode ? "text-zinc-500" : "text-zinc-400"}>
                        {answeredInSec}/{sec.count}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-5 gap-2">
                    {secQuestions.map((q, localIdx) => {
                      const idx = sec.startIndex + localIdx;
                      const stat = telemetry[q.id];

                      let colorClass = paperMode
                        ? "bg-zinc-100 border-zinc-300 text-zinc-700 hover:border-zinc-400"
                        : "bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:border-white/20";
                      let indicator = null;

                      if (stat?.status === "ATTEMPTED") {
                        colorClass = "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm";
                      } else if (stat?.status === "UNATTEMPTED") {
                        colorClass = paperMode
                          ? "bg-rose-100 border-rose-300 text-rose-800 font-bold"
                          : "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold";
                      }

                      if (stat?.isMarkedReview) {
                        colorClass = paperMode
                          ? "bg-amber-100 border-amber-400 text-amber-900 font-bold"
                          : "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold";
                        if (stat?.status === "ATTEMPTED") {
                          indicator = (
                            <div className="w-2.5 h-2.5 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5" />
                          );
                        }
                      }

                      const isCurrent = idx === currentIndex;

                      return (
                        <button
                          key={q.id}
                          onClick={() => navigateTo(idx)}
                          className={`relative w-10 h-10 flex items-center justify-center rounded-xl font-bold font-mono text-xs transition-all cursor-pointer border ${colorClass} ${
                            isCurrent
                              ? `ring-2 ring-emerald-400 ring-offset-2 scale-105 z-10 ${
                                  paperMode ? "ring-offset-white" : "ring-offset-[#0B0E1A]"
                                }`
                              : "hover:scale-105"
                          }`}
                        >
                          {idx + 1}
                          {indicator}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div
            className={`p-4 border-t shrink-0 ${
              paperMode
                ? "bg-zinc-50 border-zinc-200 text-zinc-700"
                : "bg-white/[0.02] border-white/[0.06] text-zinc-400"
            }`}
          >
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 text-[11px] font-semibold">
              <div className="flex items-center">
                <div className="w-3.5 h-3.5 rounded-md bg-emerald-500 mr-2 shrink-0" /> Answered ({counts.answered})
              </div>
              <div className="flex items-center">
                <div className="w-3.5 h-3.5 rounded-md bg-rose-500/50 border border-rose-500/60 mr-2 shrink-0" /> Unanswered ({counts.notAnswered})
              </div>
              <div className="flex items-center">
                <div
                  className={`w-3.5 h-3.5 rounded-md border mr-2 shrink-0 ${
                    paperMode ? "bg-zinc-200 border-zinc-400" : "bg-white/[0.08] border-white/25"
                  }`}
                />{" "}
                Not Visited ({counts.notVisited})
              </div>
              <div className="flex items-center">
                <div className="w-3.5 h-3.5 rounded-md bg-amber-500/50 border border-amber-500/60 mr-2 shrink-0" /> Review ({counts.review + counts.answeredReview})
              </div>
            </div>
          </div>

          {/* Submit Block */}
          <div
            className={`p-4 border-t shrink-0 ${
              paperMode ? "bg-white border-zinc-200" : "bg-black/40 border-white/[0.08]"
            }`}
          >
            <button
              onClick={onInitiateSubmit}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold py-3 rounded-xl shadow-md shadow-emerald-500/20 transition-all text-xs tracking-wider uppercase cursor-pointer"
            >
              Submit Test
            </button>
          </div>
        </aside>
      </div>

      {/* 4. BOARD EXAM BULK FINAL SUBMISSION MODAL */}
      {isBoardExamActive && (
        <BoardBulkSubmissionModal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          onConfirmSubmit={(bulkImages) => {
            setIsBulkModalOpen(false);
            executeFinalSubmit(bulkImages);
          }}
          examTitle={activeExamName}
          totalQuestions={questions.length}
          subjectiveCount={
            questions.filter((q) => q.type === "SUBJECTIVE" || (isBoardExamActive && (!q.optA || !q.optB))).length
          }
          attachedCount={
            Object.values(telemetry).filter(
              (t) =>
                t.selectedOption &&
                (t.selectedOption.includes("imageUrl") || t.selectedOption.includes("data:image"))
            ).length
          }
        />
      )}

      {/* 5. MOBILE CBT QUESTION PALETTE & SUBMISSION DRAWER */}
      {isMobilePaletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => setIsMobilePaletteOpen(false)} />
          <div
            className={`relative z-10 border-t rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))] ${
              paperMode
                ? "bg-white border-zinc-200 text-zinc-900"
                : "bg-[#0e101a] border-white/[0.12] text-white"
            }`}
          >
            {/* Drawer Header */}
            <div
              className={`p-4 border-b flex items-center justify-between shrink-0 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.02] border-white/[0.08]"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-bold text-sm">Question Palette ({questions.length} Qs)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className={`p-1.5 rounded-full ${
                  paperMode ? "text-zinc-500 hover:text-zinc-900 bg-zinc-200/70" : "text-zinc-400 hover:text-white bg-white/[0.05]"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Status Counts Pill Bar */}
            <div
              className={`p-3 border-b shrink-0 grid grid-cols-2 xs:grid-cols-4 gap-2 text-[11px] font-semibold ${
                paperMode ? "bg-zinc-50 border-zinc-200 text-zinc-700" : "bg-white/[0.02] border-white/[0.06] text-zinc-300"
              }`}
            >
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-emerald-500 mr-1.5 shrink-0" /> Answered ({counts.answered + counts.answeredReview})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-rose-500/50 border border-rose-500/60 mr-1.5 shrink-0" /> Unanswered ({counts.notAnswered})
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 rounded-md bg-amber-500/50 border border-amber-500/60 mr-1.5 shrink-0" /> Review ({counts.review + counts.answeredReview})
              </div>
              <div className="flex items-center">
                <div
                  className={`w-3 h-3 rounded-md border mr-1.5 shrink-0 ${
                    paperMode ? "bg-zinc-200 border-zinc-400" : "bg-white/[0.08] border-white/25"
                  }`}
                />{" "}
                Not Visited ({counts.notVisited})
              </div>
            </div>

            {/* Section Filter Strip inside Mobile Palette */}
            {examSections.length > 1 && (
              <div
                className={`px-3 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${
                  paperMode ? "bg-white border-zinc-200" : "bg-white/[0.02] border-white/[0.06]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPaletteSectionKey("ALL")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold shrink-0 cursor-pointer ${
                    paletteSectionKey === "ALL"
                      ? paperMode
                        ? "bg-zinc-900 text-white"
                        : "bg-white text-zinc-950"
                      : paperMode
                      ? "bg-zinc-100 text-zinc-600"
                      : "bg-white/[0.05] text-zinc-400"
                  }`}
                >
                  All ({questions.length})
                </button>
                {examSections.map((sec) => (
                  <button
                    key={`mob-tab-${sec.key}`}
                    type="button"
                    onClick={() => setPaletteSectionKey(sec.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                      paletteSectionKey === sec.key
                        ? paperMode
                          ? "bg-zinc-900 text-white"
                          : "bg-white text-zinc-950 font-bold"
                        : paperMode
                        ? "bg-zinc-100 text-zinc-600"
                        : "bg-white/[0.05] text-zinc-400"
                    }`}
                  >
                    {sec.shortName}
                  </button>
                ))}
              </div>
            )}

            {/* Question Buttons Grid (Section-Grouped) */}
            <div className="p-4 overflow-y-auto max-h-[45vh] flex-1 space-y-4">
              {(paletteSectionKey === "ALL"
                ? examSections
                : examSections.filter((s) => s.key === paletteSectionKey)
              ).map((sec) => {
                const secQuestions = questions.slice(sec.startIndex, sec.endIndex + 1);
                const answeredInSec = secQuestions.filter(
                  (q) => telemetry[q.id]?.status === "ATTEMPTED"
                ).length;
                return (
                  <div key={`mob-grp-${sec.key}`} className="space-y-2">
                    {examSections.length > 1 && (
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                        <span
                          className={`font-bold truncate ${
                            paperMode ? "text-zinc-700" : "text-zinc-300"
                          }`}
                        >
                          {sec.name} (Q{sec.startIndex + 1}–{sec.endIndex + 1})
                        </span>
                        <span className={paperMode ? "text-zinc-500" : "text-zinc-400"}>
                          {answeredInSec}/{sec.count}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-5 xs:grid-cols-6 sm:grid-cols-8 gap-2.5">
                      {secQuestions.map((q, localIdx) => {
                        const idx = sec.startIndex + localIdx;
                        const stat = telemetry[q.id];
                        let colorClass = paperMode
                          ? "bg-zinc-100 border-zinc-300 text-zinc-700"
                          : "bg-white/[0.04] border-white/[0.08] text-zinc-400";
                        let indicator = null;

                        if (stat?.status === "ATTEMPTED") {
                          colorClass = "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm";
                        } else if (stat?.status === "UNATTEMPTED") {
                          colorClass = paperMode
                            ? "bg-rose-100 border-rose-300 text-rose-800 font-bold"
                            : "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold";
                        }

                        if (stat?.isMarkedReview) {
                          colorClass = paperMode
                            ? "bg-amber-100 border-amber-400 text-amber-900 font-bold"
                            : "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold";
                          if (stat?.status === "ATTEMPTED") {
                            indicator = (
                              <div className="w-2 h-2 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5" />
                            );
                          }
                        }

                        const isCurrent = idx === currentIndex;

                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => {
                              navigateTo(idx);
                              setIsMobilePaletteOpen(false);
                            }}
                            className={`relative h-11 flex items-center justify-center rounded-xl font-bold font-mono text-xs transition-all border ${colorClass} ${
                              isCurrent
                                ? `ring-2 ring-emerald-400 ring-offset-2 scale-105 ${
                                    paperMode ? "ring-offset-white" : "ring-offset-[#0e101a]"
                                  }`
                                : ""
                            }`}
                          >
                            {idx + 1}
                            {indicator}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Submit Action */}
            <div
              className={`p-4 border-t shrink-0 flex items-center gap-3 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-black/60 border-white/[0.08]"
              }`}
            >
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className={`flex-1 py-3 rounded-xl border text-xs font-semibold ${
                  paperMode
                    ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/15 text-zinc-300 hover:text-white"
                }`}
              >
                Resume Test
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobilePaletteOpen(false);
                  onInitiateSubmit();
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold py-3 rounded-xl shadow-lg shadow-emerald-500/20 text-xs tracking-wider uppercase transition-all"
              >
                Submit Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. OFFICIAL CBT PRE-SUBMIT SECTION SUMMARY MODAL */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
          <div
            className={`max-w-lg w-full rounded-3xl border shadow-2xl overflow-hidden ${
              paperMode
                ? "bg-white border-zinc-200 text-zinc-900"
                : "bg-[#11131D] border-white/[0.12] text-zinc-100"
            }`}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-white/[0.03] border-white/[0.08]"
              }`}
            >
              <div>
                <h3 className={`text-base font-bold ${paperMode ? "text-zinc-950" : "text-white"}`}>
                  Exam Submission Summary
                </h3>
                <p className={`text-[11px] font-mono ${paperMode ? "text-zinc-500" : "text-zinc-400"}`}>
                  Time Remaining: {formatCountdown(remainingSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className={`p-1.5 rounded-full cursor-pointer ${
                  paperMode ? "text-zinc-500 hover:bg-zinc-200" : "text-zinc-400 hover:bg-white/[0.08]"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
              <div
                className={`rounded-2xl border overflow-hidden ${
                  paperMode ? "border-zinc-200" : "border-white/[0.08]"
                }`}
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr
                      className={`text-[10px] font-mono uppercase border-b ${
                        paperMode
                          ? "bg-zinc-100 border-zinc-200 text-zinc-600"
                          : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
                      }`}
                    >
                      <th className="py-2 px-3">Section</th>
                      <th className="py-2 px-2 text-center">Qs</th>
                      <th className="py-2 px-2 text-center text-emerald-500">Ans</th>
                      <th className="py-2 px-2 text-center text-rose-500">Skip</th>
                      <th className="py-2 px-2 text-center text-amber-500">Rev</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                    {examSections.map((sec) => {
                      const secQs = questions.slice(sec.startIndex, sec.endIndex + 1);
                      const ans = secQs.filter((q) => telemetry[q.id]?.status === "ATTEMPTED").length;
                      const rev = secQs.filter((q) => telemetry[q.id]?.isMarkedReview).length;
                      const unans = sec.count - ans;
                      return (
                        <tr key={`sum-${sec.key}`}>
                          <td className="py-2.5 px-3 font-semibold truncate max-w-[150px]">
                            {sec.shortName}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono">{sec.count}</td>
                          <td className="py-2.5 px-2 text-center font-mono font-bold text-emerald-500">
                            {ans}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-zinc-400">
                            {unans}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-amber-500">
                            {rev}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className={`text-xs leading-relaxed ${paperMode ? "text-zinc-600" : "text-zinc-400"}`}>
                Once submitted, your responses will be locked and evaluated with official negative marking and All-India pacing diagnostics.
              </p>
            </div>

            <div
              className={`px-5 py-4 border-t flex items-center gap-3 ${
                paperMode ? "bg-zinc-50 border-zinc-200" : "bg-black/40 border-white/[0.08]"
              }`}
            >
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  paperMode
                    ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    : "border-white/15 text-zinc-300 hover:text-white"
                }`}
              >
                Back to Exam
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSubmitModal(false);
                  executeFinalSubmit();
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 text-xs uppercase tracking-wider cursor-pointer"
              >
                Confirm Submit →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamEnginePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-white dark:bg-[#060813] flex flex-col items-center justify-center p-6 text-zinc-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-500 mb-3" />
          <span className="text-xs font-medium">Preparing practice session...</span>
        </div>
      }
    >
      <ExamEngineContent />
    </React.Suspense>
  );
}
