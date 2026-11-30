"use client";

import React, { useState, useEffect, useRef } from "react";
import { useUser } from "@/context/UserContext";
import { getExamQuestions, submitExamAttempt, getReattemptQuestionsAction } from "@/actions/exam";
import { generateRevisionSessionAction } from "@/actions/bookmarks";
import { useRouter, useSearchParams } from "next/navigation";
import MathText from "@/components/MathText";
import BookmarkButton from "@/components/BookmarkButton";
import ReportQuestionModal from "@/components/ReportQuestionModal";
import { evaluateAnswerCorrectness } from "@/lib/examUtils";
import { isBoardExam } from "@/lib/boardExam";
import BoardSubjectiveWorkspace from "@/components/exam/BoardSubjectiveWorkspace";
import BoardBulkSubmissionModal from "@/components/exam/BoardBulkSubmissionModal";
import ApplePracticeWorkspace from "@/components/exam/ApplePracticeWorkspace";
import { triggerHaptic } from "@/lib/haptics";
import { readOfflinePack, writeOfflinePack } from "@/lib/offlineCache";
import { ChevronLeft, ChevronRight, Sun, Moon, BookOpen, Clock, AlertCircle, Printer, Loader2, Grid3X3, X } from "lucide-react";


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

  // Distinguish authentic TCS iON simulation (Full Mocks / Shifts) vs Apple Focus Mode (Chapter & Section Practice)
  const isTcsIonSimulation = type === "full" && submode !== "drill";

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
  
  // Language Toggle State
  const [language, setLanguage] = useState<"en" | "hi">("en");
  
  // Paper Canvas / Eye Comfort Mode (Warm off-white for zero eye-strain)
  const [paperMode, setPaperMode] = useState<boolean>(false);

  // Board Exam Hybrid Subjective Engine state
  const isBoardExamActive = isBoardExam(examTitleOverride || targetExam);
  const [sessionToken] = useState<string>(() => "bsess_" + Math.random().toString(36).substring(2, 10));
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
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

  // 1. Fetch Questions on Load
  useEffect(() => {
    async function fetchQuestions() {
      // Re-Attempt Mode: Fetch only failed/skipped questions from the specified attempt or error log
      if (mode === "reattempt") {
        const reattemptRes = await getReattemptQuestionsAction({
          attemptId: attemptId || undefined,
          userId: user?.id,
          targetExam: effectiveExam,
          subject: searchParams.get("subject") || undefined,
          chapter: searchParams.get("chapter") || undefined,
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

      // Smart Revision Vault Mode: Fetch questions bookmarked by the user
      if (mode === "revision" && user?.id) {
        const tag = (searchParams.get("tag") || "ALL") as any;
        const revRes = await generateRevisionSessionAction({
          userId: user.id,
          tagFilter: tag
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

      // Custom Test Builder Mode (Phase 5 Killer Feature)
      if (mode === "custom") {
        const examName = searchParams.get("exam") || targetExam;
        const chaptersParam = searchParams.get("chapters");
        const chapterIds = chaptersParam ? chaptersParam.split(",").filter(Boolean) : undefined;
        const yearsParam = searchParams.get("years");
        const years = yearsParam ? yearsParam.split(",").map(Number).filter(Boolean) : undefined;
        const difficulty = (searchParams.get("difficulty") || "ALL") as any;
        const count = parseInt(searchParams.get("count") || "25", 10);

        const { generateCustomExamAction } = await import("@/actions/customTest");
        const customRes = await generateCustomExamAction({
          examPhaseName: examName,
          chapterIds,
          years,
          difficulty,
          questionCount: count,
          mode: submode as any
        });

        if (customRes.success && customRes.questions && customRes.questions.length > 0) {
          setQuestions(customRes.questions);
          if (customRes.examName) setExamTitleOverride(customRes.examName);

          const initialTelemetry: Record<string, QuestionTelemetry> = {};
          customRes.questions.forEach((q: any, idx: number) => {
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

      const modeParam = searchParams.get("mode");
      const isChapterTest = modeParam === "test";

      const rawCount = searchParams.get("count");
      // CRITICAL: Respect explicit count (e.g. count=15 or count=25 sprint).
      // Only default to "all" when explicitly requested or when practicing a specific chapter without an explicit count.
      const isCountAll = rawCount === "all" || (type === "chapter" && Boolean(chapterId) && !isChapterTest && !rawCount);
      const countParam: number | "all" | undefined = isCountAll
        ? "all"
        : rawCount && !isNaN(parseInt(rawCount, 10))
        ? parseInt(rawCount, 10)
        : undefined;

      const startIndexParam = searchParams.get("startIndex") ? parseInt(searchParams.get("startIndex")!, 10) : undefined;
      const offsetParam = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : undefined;
      const filterParam = searchParams.get("filter") || undefined;

      // Clean browser URL history if stale count parameter (e.g. count=15) was loaded
      if (typeof window !== "undefined" && type === "chapter" && !isChapterTest && (rawCount === "15" || rawCount === "25")) {
        try {
          const cleanParams = new URLSearchParams(window.location.search);
          cleanParams.set("count", "all");
          window.history.replaceState(null, "", `/exam?${cleanParams.toString()}`);
        } catch {}
      }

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

          if (actualYear && actualShift) {
            setExamTitleOverride(`${resolvedPhaseName} ${actualYear} (${actualShift})`);
          } else if (actualYear && subjName) {
            setExamTitleOverride(`${resolvedPhaseName} ${actualYear} • ${subjName}`);
          } else if (actualYear) {
            setExamTitleOverride(`${resolvedPhaseName} ${actualYear} Official Paper`);
          } else {
            setExamTitleOverride(`${resolvedPhaseName} Full Mock Test`);
          }
        } else if (type === "chapter") {
          const chName = payloadQuestions[0]?.chapter?.name;
          setExamTitleOverride(chName ? `${resolvedPhaseName} • ${chName}` : `${resolvedPhaseName} Chapter Practice`);
        } else if (type === "subject") {
          const subjName = payloadQuestions[0]?.subject?.name;
          setExamTitleOverride(subjName ? `${resolvedPhaseName} • ${subjName}` : `${resolvedPhaseName} Subject Drill`);
        } else if (type === "section") {
          const secName = payloadQuestions[0]?.section?.name;
          setExamTitleOverride(secName ? `${resolvedPhaseName} • ${secName}` : `${resolvedPhaseName} Sectional Mock`);
        }

        let savedQStatus: Record<string, { isCorrect: boolean; selectedOption: any; timeSpent?: number }> = {};
        if (chapterId && typeof window !== "undefined") {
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

      // Instant 0ms IndexedDB hydration for chapter practice (Stale-While-Revalidate)
      const offlineKey =
        type === "chapter" && chapterId && !isChapterTest && !filterParam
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
          filterParam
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
  }, [effectiveExam, targetExam, type, chapterId, subjectId, sectionId, year, shift, mode, attemptId, filter, user?.id]);


  // 2. Global Test Timer & Question Level Timer
  useEffect(() => {
    if (loading || questions.length === 0 || !hasAgreedToRules) return;

    // Global Timer
    const globalInterval = setInterval(() => {
      setTotalSeconds((prev) => prev + 1);
    }, 1000);

    // Question Level Timer Tracker
    questionTimerRef.current = setInterval(() => {
      const activeQ = questions[currentIndex];
      setTelemetry((prev) => ({
        ...prev,
        [activeQ.id]: {
          ...prev[activeQ.id],
          timeSpent: prev[activeQ.id].timeSpent + 1,
        }
      }));
    }, 1000);

    return () => {
      clearInterval(globalInterval);
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [loading, currentIndex, questions]);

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
    setTelemetry((prev) => ({
      ...prev,
      [activeQ.id]: {
        ...prev[activeQ.id],
        isMarkedReview: !prev[activeQ.id].isMarkedReview,
        status: prev[activeQ.id].selectedOption ? "REVIEW" : "REVIEW" // You can mark blank questions for review too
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

    if (!confirm("Are you sure you want to submit the test?")) return;
    executeFinalSubmit();
  };

  const executeFinalSubmit = async (bulkImages?: string[]) => {
    const isBoard = isBoardExam(examTitleOverride || targetExam);
    const isFourMinusOne = targetExam.toUpperCase().includes("JEE") || 
                           targetExam.toUpperCase().includes("BITSAT") ||
                           targetExam.toUpperCase().includes("NEET");
    const isTier2OrMTS = targetExam.toUpperCase().includes("TIER 2") ||
                         targetExam.toUpperCase().includes("MTS");
    const isBanking = targetExam.toUpperCase().includes("IBPS") ||
                      targetExam.toUpperCase().includes("SBI") ||
                      targetExam.toUpperCase().includes("RBI") ||
                      targetExam.toUpperCase().includes("CLERK") ||
                      targetExam.toUpperCase().includes("PO");
    const isRailway = targetExam.toUpperCase().includes("RAILWAY") ||
                      targetExam.toUpperCase().includes("NTPC") ||
                      targetExam.toUpperCase().includes("GROUP D") ||
                      targetExam.toUpperCase().includes("ALP");
    
    let posMarks = 2.0;
    let negMarks = 0.5;

    if (isBoard) {
      posMarks = 1.0;
      negMarks = 0.0;
    } else if (isFourMinusOne) {
      posMarks = 4.0;
      negMarks = 1.0;
    } else if (isTier2OrMTS) {
      posMarks = 3.0;
      negMarks = 1.0;
    } else if (isBanking) {
      posMarks = 1.0;
      negMarks = 0.25;
    } else if (isRailway) {
      posMarks = 1.0;
      negMarks = 1.0 / 3.0;
    }

    // Calculate final metrics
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

      const qPosMarks = Number(
        q?.marks ??
        (q?.aiExplanation as any)?.marks ??
        posMarks
      );

      if (verifiedCorrect) {
        score += qPosMarks;
      } else if (t.selectedOption !== null && t.selectedOption !== "") {
        score -= (isBoard ? 0.0 : negMarks);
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
    const submitRes = await submitExamAttempt(
      submitUserId,
      examTitleOverride || targetExam,
      payload,
      totalSeconds,
      score
    );

    // Redirect to results with explicit attemptId so both guests and signed-in users see results immediately
    if (submitRes?.attemptId) {
      router.push(`/results?attemptId=${submitRes.attemptId}`);
    } else {
      router.push("/results");
    }
  };

  // Clear the selected response and synchronize continuous chapter ledger
  const handleClearResponse = () => {
    const activeQuestion = questions[currentIndex];
    if (!activeQuestion) return;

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
            onClick={() => router.push(mode === "reattempt" ? "/results" : mode === "revision" ? "/vault" : "/library")}
            className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            {mode === "reattempt" ? "Back to Results" : mode === "revision" ? "Go to Revision Vault" : "Go to Library"}
          </button>
        </div>
      </div>
    );
  }

  // Apple Focus Canvas for Chapter-wise, Sectional, & Drill Practice
  if (!isTcsIonSimulation) {
    const modeParam = searchParams.get("mode");
    const isChapterTest = modeParam === "test";
    const rawCount = searchParams.get("count");
    const isCountAll = rawCount === "all" || (type === "chapter" && Boolean(chapterId) && !isChapterTest && !rawCount);
    const countParam: number | "all" | undefined = isCountAll
      ? "all"
      : rawCount && !isNaN(parseInt(rawCount, 10))
      ? parseInt(rawCount, 10)
      : undefined;
    const offsetParam = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : 0;

    return (
      <ApplePracticeWorkspace
        questions={questions}
        currentIndex={currentIndex}
        telemetry={telemetry}
        onSelectOption={handleSelectOption}
        onNavigate={navigateTo}
        onClearResponse={handleClearResponse}
        onSubmit={onInitiateSubmit}
        onExit={async () => {
          if (confirm("Are you sure you want to exit? Your practice progress will be saved.")) {
            // Persist any answered questions to database for real-time analytics synchronization
            const answeredTelemetry = Object.entries(telemetry)
              .filter(([_, t]) => t.selectedOption !== null && t.selectedOption !== undefined && t.selectedOption !== "")
              .map(([qId, t]) => ({
                questionId: qId,
                selectedOption: t.selectedOption,
                timeSpent: Math.max(1, t.timeSpent || 1),
                isCorrect: Boolean(t.isCorrect),
                visits: t.visits || 1,
                swaps: t.swaps || 0,
                markedReview: Boolean(t.isMarkedReview)
              }));

            const exitUserId = user?.id || activeUserId;
            if (exitUserId && answeredTelemetry.length > 0) {
              try {
                await submitExamAttempt(
                  exitUserId,
                  examTitleOverride || targetExam,
                  answeredTelemetry,
                  totalSeconds,
                  0
                );
              } catch (e) {
                console.error("Auto-save practice telemetry on exit error:", e);
              }
            }
            router.push(mode === "reattempt" ? "/results" : mode === "revision" ? "/vault" : "/library");
          }
        }}
        examTitle={examTitleOverride || targetExam}
        targetExam={targetExam}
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
        sprintSize={isCountAll ? questions.length : (typeof countParam === "number" ? countParam : questions.length)}
        chapterId={chapterId || undefined}
      />
    );
  }

  if (!hasAgreedToRules) {
    return (
      <div className="min-h-screen bg-[#060813] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="glass-panel max-w-3xl w-full rounded-3xl shadow-2xl border border-white/[0.08] overflow-hidden">
          <div className="bg-white/[0.03] border-b border-white/[0.08] px-8 py-6 flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono text-emerald-400 mb-2 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Official CBT Examination Mode
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">Examination Guidelines & Rules</h2>
              <p className="text-zinc-400 text-xs mt-1">General Instructions for {examTitleOverride || targetExam}</p>
            </div>
          </div>
          <div className="p-8 max-h-[60vh] overflow-y-auto space-y-5 text-zinc-300 text-sm leading-relaxed custom-scrollbar">
            <p>1. Total duration of this test is <strong className="text-white font-mono">{questions.length * 60 / 60} Minutes</strong>.</p>
            <p>2. The clock will be synchronized with the testing engine. The countdown timer in the top header will display the remaining time available for you to complete the examination.</p>
            <p>3. The Question Palette displayed on the right sidebar will track your status using standardized CBT color codes:</p>
            <ul className="space-y-3 pl-4">
              <li className="flex items-center"><div className="w-5 h-5 rounded-full bg-white/[0.05] border border-white/20 mr-3 shrink-0"></div> You have not visited the question yet.</li>
              <li className="flex items-center"><div className="w-5 h-5 rounded-full bg-rose-500/80 mr-3 shrink-0"></div> You have not answered the question.</li>
              <li className="flex items-center"><div className="w-5 h-5 rounded-full bg-emerald-500 mr-3 shrink-0"></div> You have answered the question.</li>
              <li className="flex items-center"><div className="w-5 h-5 rounded-full bg-amber-500 mr-3 shrink-0"></div> You have marked the question for review.</li>
              <li className="flex items-center">
                <div className="w-5 h-5 rounded-full bg-amber-500 mr-3 shrink-0 relative">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full absolute -bottom-0.5 -right-0.5"></div>
                </div> 
                Answered & Marked for Review (Will be submitted for evaluation).
              </li>
            </ul>
            <p>4. You can navigate between questions sequentially using <strong className="text-white">Save & Next</strong> or jump directly using the Question Palette.</p>
          </div>
          <div className="bg-black/40 border-t border-white/[0.08] p-6 sm:px-8">
            <label className="flex items-start space-x-3 cursor-pointer group mb-6">
              <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                <input 
                  type="checkbox" 
                  id="agreeCheckbox"
                  className="peer appearance-none w-5 h-5 border-2 border-white/20 rounded-lg focus:ring-2 focus:ring-emerald-500 checked:bg-emerald-500 checked:border-emerald-500 transition-all cursor-pointer"
                />
                <svg className="absolute w-3.5 h-3.5 pointer-events-none opacity-0 peer-checked:opacity-100 text-black stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <span className="text-xs sm:text-sm font-medium text-zinc-400 select-none group-hover:text-zinc-200 transition-colors">
                I have read and understood the instructions. All computer hardware allotted to me are in proper working condition. I declare that I am ready to begin my timed CBT simulation.
              </span>
            </label>
            <div className="flex justify-end">
              <button 
                onClick={() => {
                  const checkbox = document.getElementById('agreeCheckbox') as HTMLInputElement;
                  if (checkbox && checkbox.checked) {
                    setHasAgreedToRules(true);
                  } else {
                    alert("Please accept the terms and conditions before proceeding.");
                  }
                }}
                className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-8 py-3 rounded-xl shadow-lg shadow-emerald-950/40 transition-all text-sm w-full sm:w-auto cursor-pointer"
              >
                I am ready to begin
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

  // Format Timer
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Status counts for the legend
  const counts = {
    answered: Object.values(telemetry).filter(t => t.status === "ATTEMPTED" && !t.isMarkedReview).length,
    notAnswered: Object.values(telemetry).filter(t => t.status === "UNATTEMPTED" && !t.isMarkedReview).length,
    notVisited: Object.values(telemetry).filter(t => t.status === "NOT_VISITED").length,
    review: Object.values(telemetry).filter(t => t.isMarkedReview && t.status !== "ATTEMPTED").length,
    answeredReview: Object.values(telemetry).filter(t => t.isMarkedReview && t.status === "ATTEMPTED").length,
  };

  return (
    <div className="h-screen bg-[#060813] flex flex-col font-sans select-none text-zinc-100 overflow-hidden">
      
      {/* 1. TOP HEADER */}
      <header className="glass-panel px-6 py-3 flex justify-between items-center z-10 shrink-0 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">{examTitleOverride || targetExam}</h1>
          {type === "full" && year && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              📅 {year}{shift && shift !== "null" ? ` • ${shift}` : ""}
            </span>
          )}
          {mode === "reattempt" && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
              ⚡ Weak-Area Re-Attempt
            </span>
          )}
          {mode === "revision" && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
              📌 Smart Vault Revision
            </span>
          )}
          {mode === "custom" && submode === "drill" && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              🏋️ Practice Drill (Instant Solutions)
            </span>
          )}
          {mode === "custom" && submode !== "drill" && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
              🎯 Custom CBT Exam Simulation
            </span>
          )}
        </div>
        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* PRINT / DOWNLOAD PAPER BUTTON */}
          <button
            type="button"
            onClick={() => {
              const printUrl = `/exam/print?exam=${encodeURIComponent(targetExam)}&title=${encodeURIComponent(examTitleOverride || targetExam)}&type=${type}${chapterId ? `&chapterId=${chapterId}` : ''}${subjectId ? `&subjectId=${subjectId}` : ''}${year ? `&year=${year}` : ''}${shift ? `&shift=${encodeURIComponent(shift)}` : ''}&solutions=0`;
              window.open(printUrl, "_blank");
            }}
            title="Download / Print Clean Question Paper PDF"
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.04] text-zinc-300 hover:text-white border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-400" />
            <span>Print Paper</span>
          </button>

          {/* EYE COMFORT / PAPER CANVAS TOGGLE */}
          <button
            type="button"
            onClick={togglePaperMode}
            title={paperMode ? "Switch to Dark Canvas" : "Switch to Paper Canvas (Easy on Eyes)"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              paperMode
                ? "bg-amber-100 text-amber-950 border-amber-300 shadow-sm"
                : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:text-white"
            }`}
          >
            {paperMode ? (
              <>
                <Moon className="w-3.5 h-3.5 text-amber-900" />
                <span className="hidden sm:inline">Dark Canvas</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Paper Canvas</span>
              </>
            )}
          </button>

          {/* LANGUAGE TOGGLE */}
          <div className="hidden sm:flex items-center space-x-2 bg-white/[0.04] border border-white/[0.08] px-3 py-1.5 rounded-xl">
            <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase">View In:</span>
            <select 
              value={language}
              onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
              className="bg-transparent text-xs text-white font-semibold outline-none cursor-pointer"
            >
              <option value="en" className="bg-[#060813] text-white">English</option>
              <option value="hi" className="bg-[#060813] text-white">हिंदी</option>
            </select>
          </div>

          {/* TIMER */}
          <div className="flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-1.5 rounded-xl">
            <span className="text-[10px] uppercase font-mono tracking-wider text-emerald-400 font-bold">Time Left:</span>
            <span className="text-base sm:text-lg font-mono font-bold text-emerald-300">{formatTime(totalSeconds)}</span>
          </div>

          {/* MOBILE QUESTION PALETTE & SUBMIT TRIGGER */}
          <button
            type="button"
            onClick={() => setIsMobilePaletteOpen(true)}
            className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/20 active:scale-95 transition-all shadow-xs"
            title="Open Question Palette & Submit Test"
          >
            <Grid3X3 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{currentIndex + 1}/{questions.length}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        {/* 2. LEFT MAIN SCREEN */}
        <div className="flex-1 flex flex-col bg-[#060813] overflow-hidden">
          
          {/* Question Header with Authentic MARKS App Tags */}
          <div className="bg-white/[0.02] border-b border-white/[0.06] px-6 sm:px-8 py-3 flex flex-wrap justify-between items-center gap-3 shrink-0">
            <div className="flex items-center flex-wrap gap-2.5">
              <span className="text-base sm:text-lg font-black text-white font-mono shrink-0">
                Question {currentIndex + 1}
              </span>

              {/* MARKS App Style Year & Shift Tag */}
              {activeQuestion.year && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300 font-mono text-xs font-bold shadow-xs">
                  <span>📅 {activeQuestion.year}</span>
                  {activeQuestion.shift && activeQuestion.shift !== "null" && (
                    <span className="text-amber-800 dark:text-amber-200">• {activeQuestion.shift}</span>
                  )}
                </span>
              )}

              {/* Chapter & Subject Pill */}
              {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-100 text-indigo-950 border border-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300 font-sans text-xs font-bold max-w-[280px] sm:max-w-none truncate shadow-xs">
                  <span>📖 {activeQuestion.chapter?.name || (typeof activeQuestion.chapter === 'string' ? activeQuestion.chapter : 'Chapter Practice')}</span>
                </span>
              )}

              {/* Question Type Badge */}
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold tracking-wide uppercase ${
                activeQuestion.type === "NUMERICAL" 
                  ? "bg-teal-500/15 text-teal-300 border border-teal-500/30" 
                  : (isBoardExamActive && (activeQuestion.type === "SUBJECTIVE" || !options.length))
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold"
                  : "bg-white/[0.05] text-zinc-300 border border-white/[0.08]"
              }`}>
                {activeQuestion.type === "NUMERICAL" 
                  ? "🔢 Numerical" 
                  : (isBoardExamActive && (activeQuestion.type === "SUBJECTIVE" || !options.length))
                  ? "✍️ Subjective (Pen & Paper)"
                  : "📝 MCQ"}
              </span>

              <BookmarkButton questionId={activeQuestion.id} variant="compact" />
              <ReportQuestionModal
                questionId={activeQuestion.id}
                questionText={activeQuestion.text}
                currentAnswer={activeQuestion.correctAnswer}
                variant="compact"
              />
            </div>
            
            <div className="flex items-center space-x-3 sm:space-x-4">
              {/* Show language fallback warning if hindi requested but missing */}
              {language === 'hi' && !activeQuestion.text_hi && (
                <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                  Hindi not available for this question.
                </span>
              )}
              {(() => {
                const activeMarks = Number(
                  activeQuestion.marks ??
                  (activeQuestion.aiExplanation as any)?.marks ??
                  (isBoardExamActive
                    ? (currentIndex < 16 ? 1 : currentIndex < 21 ? 2 : currentIndex < 28 ? 3 : currentIndex < 30 ? 4 : 5)
                    : (targetExam.toUpperCase().includes("JEE") || targetExam.toUpperCase().includes("BITSAT") || targetExam.toUpperCase().includes("NEET") ? 4 :
                       targetExam.toUpperCase().includes("TIER 2") || targetExam.toUpperCase().includes("MTS") ? 3 :
                       targetExam.toUpperCase().includes("IBPS") || targetExam.toUpperCase().includes("SBI") || targetExam.toUpperCase().includes("RBI") || targetExam.toUpperCase().includes("CLERK") || targetExam.toUpperCase().includes("PO") ? 1 :
                       targetExam.toUpperCase().includes("RAILWAY") || targetExam.toUpperCase().includes("NTPC") || targetExam.toUpperCase().includes("GROUP D") || targetExam.toUpperCase().includes("ALP") ? 1 : 2))
                );
                return (
                  <span className="text-xs font-mono font-semibold text-zinc-400 bg-white/[0.04] px-3 py-1 rounded-lg border border-white/[0.08]">
                    Marks: <span className="text-emerald-400 font-bold">+{activeMarks.toFixed(1)}</span> <span className="text-rose-400 font-bold">-{
                      isBoardExamActive ? "0.00" :
                      targetExam.toUpperCase().includes("JEE") || targetExam.toUpperCase().includes("BITSAT") || targetExam.toUpperCase().includes("NEET") ? "1.0" :
                      targetExam.toUpperCase().includes("TIER 2") || targetExam.toUpperCase().includes("MTS") ? "1.0" :
                      targetExam.toUpperCase().includes("IBPS") || targetExam.toUpperCase().includes("SBI") || targetExam.toUpperCase().includes("RBI") || targetExam.toUpperCase().includes("CLERK") || targetExam.toUpperCase().includes("PO") ? "0.25" :
                      targetExam.toUpperCase().includes("RAILWAY") || targetExam.toUpperCase().includes("NTPC") || targetExam.toUpperCase().includes("GROUP D") || targetExam.toUpperCase().includes("ALP") ? "0.33" : "0.50"
                    }</span>
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Question Body */}
          <div className={`flex-1 overflow-y-auto p-4 sm:p-6 lg:px-10 custom-scrollbar transition-colors ${
            paperMode ? "bg-[#f4f1eb]" : "bg-[#060813]"
          }`}>
            <div className={`max-w-4xl mx-auto rounded-3xl p-5 sm:p-8 transition-all ${
              paperMode 
                ? "bg-white border border-zinc-200/80 shadow-md text-zinc-900" 
                : "bg-[#12131A] border border-white/[0.08] text-zinc-100 shadow-xl"
            }`}>
              {/* Reading Comprehension Passage */}
              {(activeQuestion.passage || activeQuestion.passage_hi) && (
                <div className={`mb-6 p-5 rounded-2xl border shadow-inner ${
                  paperMode 
                    ? "bg-amber-50/80 border-amber-200/80 text-zinc-800" 
                    : "bg-blue-500/5 border-blue-500/20 text-zinc-200"
                }`}>
                  <div className={`text-[10px] font-mono font-bold uppercase mb-2 tracking-wider ${
                    paperMode ? "text-amber-800" : "text-blue-400"
                  }`}>
                    Reading Comprehension Passage
                  </div>
                  <div className={`text-[15px] italic leading-relaxed whitespace-pre-wrap ${language === 'hi' ? 'font-hindi' : 'font-serif'}`}>
                    <MathText content={(language === 'hi' && activeQuestion.passage_hi) ? activeQuestion.passage_hi : (activeQuestion.passage || "")} imageUrls={[]} />
                  </div>
                </div>
              )}
              
              <div className={paperMode ? "text-zinc-900 font-medium" : "text-zinc-100 font-medium"}>
                <MathText 
                  content={(language === 'hi' && activeQuestion.text_hi) ? activeQuestion.text_hi : activeQuestion.text} 
                  imageUrls={activeQuestion.imageUrls}
                  className={`text-[16px] sm:text-[18px] mb-6 leading-relaxed max-w-4xl ${
                    paperMode ? "text-zinc-900 font-semibold" : "text-zinc-100 font-medium"
                  }`} 
                />
              </div>

              {activeQuestion.imageUrls && activeQuestion.imageUrls.length > 0 && (
                <div className="mb-8 max-w-2xl flex flex-col gap-6">
                  {activeQuestion.imageUrls.map((url: string, idx: number) => {
                    const text = (language === 'hi' && activeQuestion.text_hi) ? activeQuestion.text_hi : activeQuestion.text;
                    if (text && (text.includes(`[IMAGE_${idx+1}]`) || text.includes(url))) return null;

                    return (
                      <img 
                        key={idx}
                        src={url} 
                        alt={`Question Diagram ${idx+1}`} 
                        className={`w-full h-auto rounded-2xl border shadow-md ${
                          paperMode ? "border-zinc-200 bg-white" : "border-white/[0.08] bg-black/40"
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
                  examTitle={examTitleOverride || targetExam}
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
              ) : activeQuestion.type === 'NUMERICAL' ? (
                <div className="max-w-sm mt-4">
                  <label className="block text-xs font-mono uppercase tracking-wider mb-2 font-bold text-zinc-800 dark:text-zinc-200">
                    Enter Numerical Value
                  </label>
                  <input 
                    type="text" 
                    inputMode="decimal"
                    className={`w-full rounded-xl p-4 text-lg font-mono font-bold outline-none border-2 transition-all shadow-xs ${
                      paperMode
                        ? "bg-amber-50/70 border-amber-300 text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                        : "bg-white dark:bg-[#12131A] border-zinc-300 dark:border-white/[0.18] text-zinc-950 dark:text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                    }`}
                    placeholder="e.g. 14, 0.5, 28"
                    value={activeStats.selectedOption || ""}
                    onChange={(e) => handleSelectOption(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-3 max-w-4xl">
                  {options.map((opt, i) => {
                    if (!opt) return null;
                    const isSelected = activeStats.selectedOption === opt;
                    const isNumericKey = activeQuestion.correctAnswer && ["1", "2", "3", "4", "5"].includes(String(activeQuestion.correctAnswer).trim());
                    const letter = isNumericKey ? String(i + 1) : (["A", "B", "C", "D", "E"][i] || String(i + 1));
                    
                    // Try fetching Hindi option if toggled
                    let displayOpt = opt;
                    if (language === 'hi') {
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
                        className={`
                          flex items-center p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all duration-100 min-h-[52px] active:scale-[0.98] ui-chrome
                          ${isSelected 
                            ? (paperMode 
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-500/40 shadow-sm'
                                : 'border-emerald-500/60 bg-emerald-500/15 ring-1 ring-emerald-500/40 text-white shadow-lg shadow-emerald-950/20 font-medium'
                              )
                            : (paperMode 
                                ? 'border-zinc-200 bg-zinc-50/60 hover:bg-white hover:border-zinc-300 text-zinc-800'
                                : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.16] text-zinc-300'
                              )
                          }
                        `}
                      >
                        <div className={`
                          shrink-0 w-8 h-8 flex items-center justify-center rounded-xl font-bold font-mono text-xs sm:text-sm mr-3.5 border transition-colors
                          ${isSelected 
                            ? 'bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm' 
                            : (paperMode ? 'bg-zinc-200 border-zinc-300 text-zinc-700' : 'bg-white/[0.05] border-white/[0.08] text-zinc-400')
                          }
                        `}>
                          {letter}
                        </div>
                        <div className="flex-1 text-left">
                          <MathText 
                            content={
                              (displayOpt && (displayOpt.includes('\\') || displayOpt.includes('^') || displayOpt.includes('_')) && !displayOpt.includes('$') && !displayOpt.includes('![') && !displayOpt.includes('<img')) 
                              ? `$${displayOpt.trim()}$` 
                              : (displayOpt || "").replace(/\$\$/g, "$")
                            } 
                            className={`option-math text-left text-[15px] sm:text-[16px] leading-snug ${
                              isSelected 
                                ? (paperMode ? 'text-emerald-950 font-bold' : 'text-white font-semibold')
                                : (paperMode ? 'text-zinc-800' : 'text-zinc-200')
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
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" 
                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold">
                        {activeStats.isCorrect ? "✓ Correct Answer!" : "✗ Incorrect Answer"}
                      </span>
                      <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-black/40 text-white border border-white/10">
                        Official Key: {(() => {
                          const raw = String(activeQuestion.correctAnswer || "").trim();
                          if (/^[A-E]$/i.test(raw)) return `Option ${raw.toUpperCase()}`;
                          if (/^[1-5]$/.test(raw)) return `Option ${["A", "B", "C", "D", "E"][parseInt(raw, 10) - 1]}`;
                          const cleanRaw = raw.replace(/<[^>]*>/g, '').replace(/[\$\\ ]/g, '').trim();
                          for (let i = 0; i < options.length; i++) {
                            const opt = options[i] || "";
                            const cleanOpt = opt.replace(/<[^>]*>/g, '').replace(/[\$\\ ]/g, '').trim();
                            if (opt === raw || (cleanOpt && cleanOpt === cleanRaw)) {
                              return `Option ${["A", "B", "C", "D", "E"][i]}`;
                            }
                          }
                          return raw.replace(/<[^>]*>/g, '').replace(/[\$]/g, '').trim() || raw;
                        })()}
                      </span>
                    </div>

                    <button
                      onClick={() => toggleDrillExplanation(activeQuestion.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/20 transition-colors cursor-pointer"
                    >
                      <span>{drillExplanations[activeQuestion.id] ? "Hide Solution" : "Explain Solution"}</span>
                    </button>
                  </div>

                  {drillExplanations[activeQuestion.id] && (
                    <div className="pt-2 text-xs text-zinc-300 border-t border-white/10 leading-relaxed font-sans space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-emerald-400">Step-by-Step Explanation</span>
                        {activeQuestion.year && (
                          <span className="font-mono text-[10px] text-amber-950 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/20 px-2 py-0.5 rounded-md font-bold">
                            📅 {activeQuestion.year}{activeQuestion.shift && activeQuestion.shift !== "null" ? ` • ${activeQuestion.shift}` : ""}
                          </span>
                        )}
                        {(activeQuestion.chapter?.name || activeQuestion.chapter) && (
                          <span className="font-mono text-[10px] text-indigo-950 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-500/10 border border-indigo-300 dark:border-indigo-500/20 px-2 py-0.5 rounded-md font-bold">
                            📖 {activeQuestion.chapter?.name || (typeof activeQuestion.chapter === 'string' ? activeQuestion.chapter : 'Chapter Practice')}
                          </span>
                        )}
                      </div>
                      {(() => {
                        const parsed = typeof activeQuestion.aiExplanation === "object" ? activeQuestion.aiExplanation : null;
                        const sol = parsed?.solutionHtml || parsed?.stepByStep || parsed?.text || activeQuestion.explanation;
                        if (sol) {
                          return (
                            <div className="text-zinc-200 mt-2">
                              <MathText content={sol} className="text-zinc-200" />
                            </div>
                          );
                        }
                        return (
                          <p className="text-zinc-300">
                            The official correct answer for this question is calibrated specifically against the syllabus for <strong>{targetExam}</strong>. Ideal solve time: {activeQuestion.idealTime || 60} seconds.
                          </p>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action Footer */}
          <div className="glass-panel border-t border-white/[0.08] px-4 sm:px-8 py-3 shrink-0 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center space-x-2">
              <button 
                disabled={currentIndex === 0}
                onClick={() => navigateTo(currentIndex - 1)}
                className="bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed text-zinc-300 border border-white/[0.08] font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Previous</span>
              </button>
              <button 
                onClick={handleClearResponse}
                className="bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white border border-white/[0.06] font-semibold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Clear
              </button>
              <button 
                onClick={handleMarkAndNext}
                className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Mark Review
              </button>
            </div>

            <div className="flex items-center space-x-2">
              {/* Mobile Palette Trigger Button */}
              <button 
                type="button"
                onClick={() => setIsMobilePaletteOpen(true)}
                className="lg:hidden bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/20 font-bold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
              >
                <Grid3X3 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Palette</span>
              </button>

              <button 
                onClick={() => navigateTo(currentIndex + 1)}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold px-5 sm:px-8 py-2.5 rounded-xl shadow-lg shadow-emerald-950/40 text-xs sm:text-sm tracking-wide transition-all cursor-pointer flex items-center gap-1.5 active:scale-[0.98]"
              >
                <span>Save & Next</span>
                <ChevronRight className="w-4 h-4 text-black" />
              </button>
            </div>
          </div>

        </div>

        {/* 3. RIGHT SIDEBAR (CBT Question Palette) */}
        <div className="w-80 glass-panel border-l border-white/[0.08] flex flex-col overflow-hidden shrink-0 hidden lg:flex">
          
          {/* User Profile */}
          <div className="p-4 flex items-center space-x-3 shrink-0 bg-white/[0.02] border-b border-white/[0.06]">
            <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 font-mono text-sm">
              {(user?.user_metadata?.name?.[0] || user?.email?.[0] || "S").toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-bold text-white">{user?.user_metadata?.name || user?.email || "Student"}</p>
              <p className="text-[10px] font-mono text-zinc-400">Target: {targetExam}</p>
            </div>
          </div>

          {/* Grid */}
          <div className="p-5 flex-1 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-5 gap-2.5">
              {questions.map((q, idx) => {
                const stat = telemetry[q.id];
                
                let colorClass = "bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:border-white/20"; // NOT_VISITED
                let indicator = null;

                if (stat?.status === "ATTEMPTED") {
                  colorClass = "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm shadow-emerald-950/40"; // Green
                } else if (stat?.status === "UNATTEMPTED") {
                  colorClass = "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold"; // Red
                }
                
                // Review overrides color
                if (stat?.isMarkedReview) {
                  colorClass = "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold"; // Amber
                  if (stat?.status === "ATTEMPTED") {
                    indicator = <div className="w-2.5 h-2.5 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5"></div>;
                  }
                }

                const isCurrent = idx === currentIndex;

                return (
                  <button
                    key={q.id}
                    onClick={() => navigateTo(idx)}
                    className={`
                      relative w-10 h-10 flex items-center justify-center rounded-xl font-bold font-mono text-xs transition-all cursor-pointer border
                      ${colorClass}
                      ${isCurrent ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#060813] scale-105 z-10' : 'hover:scale-105'}
                    `}
                  >
                    {idx + 1}
                    {indicator}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="p-4 bg-white/[0.02] border-t border-white/[0.06] shrink-0">
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 text-[11px] font-semibold text-zinc-400">
              <div className="flex items-center"><div className="w-3.5 h-3.5 rounded-md bg-emerald-500 mr-2"></div> Answered</div>
              <div className="flex items-center"><div className="w-3.5 h-3.5 rounded-md bg-rose-500/40 border border-rose-500/50 mr-2"></div> Unanswered</div>
              <div className="flex items-center"><div className="w-3.5 h-3.5 rounded-md bg-white/[0.05] border border-white/20 mr-2"></div> Not Visited</div>
              <div className="flex items-center"><div className="w-3.5 h-3.5 rounded-md bg-amber-500/40 border border-amber-500/50 mr-2"></div> Marked Review</div>
            </div>
          </div>

          {/* Submit Block */}
          <div className="p-4 border-t border-white/[0.08] bg-black/40 shrink-0">
            <button 
              onClick={onInitiateSubmit}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-950/40 transition-all text-xs tracking-wider uppercase cursor-pointer"
            >
              Submit Test
            </button>
          </div>

        </div>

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
          examTitle={examTitleOverride || targetExam}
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
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div 
            className="fixed inset-0" 
            onClick={() => setIsMobilePaletteOpen(false)} 
          />
          <div className="relative z-10 bg-[#0e101a] border-t border-white/[0.12] rounded-t-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* Drawer Header */}
            <div className="p-4 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-bold text-sm text-white">Question Palette ({questions.length} Qs)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/[0.05]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Status Counts Pill Bar */}
            <div className="p-3 bg-white/[0.02] border-b border-white/[0.06] shrink-0 grid grid-cols-2 xs:grid-cols-4 gap-2 text-[11px] font-semibold text-zinc-300">
              <div className="flex items-center"><div className="w-3 h-3 rounded-md bg-emerald-500 mr-1.5 shrink-0" /> Answered ({Object.values(telemetry).filter(t => t.status === "ATTEMPTED").length})</div>
              <div className="flex items-center"><div className="w-3 h-3 rounded-md bg-rose-500/40 border border-rose-500/50 mr-1.5 shrink-0" /> Unanswered</div>
              <div className="flex items-center"><div className="w-3 h-3 rounded-md bg-amber-500/40 border border-amber-500/50 mr-1.5 shrink-0" /> Review ({Object.values(telemetry).filter(t => t.isMarkedReview).length})</div>
              <div className="flex items-center"><div className="w-3 h-3 rounded-md bg-white/[0.05] border border-white/20 mr-1.5 shrink-0" /> Not Visited</div>
            </div>

            {/* Question Buttons Grid */}
            <div className="p-4 overflow-y-auto max-h-[45vh] flex-1">
              <div className="grid grid-cols-5 xs:grid-cols-6 sm:grid-cols-8 gap-2.5">
                {questions.map((q, idx) => {
                  const stat = telemetry[q.id];
                  let colorClass = "bg-white/[0.04] border border-white/[0.08] text-zinc-400";
                  let indicator = null;

                  if (stat?.status === "ATTEMPTED") {
                    colorClass = "bg-emerald-500 border-emerald-400 text-black font-extrabold shadow-sm";
                  } else if (stat?.status === "UNATTEMPTED") {
                    colorClass = "bg-rose-500/20 border-rose-500/40 text-rose-300 font-bold";
                  }

                  if (stat?.isMarkedReview) {
                    colorClass = "bg-amber-500/20 border-amber-500/40 text-amber-300 font-bold";
                    if (stat?.status === "ATTEMPTED") {
                      indicator = <div className="w-2 h-2 bg-emerald-400 border border-black rounded-full absolute -bottom-0.5 -right-0.5" />;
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
                        isCurrent ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0e101a] scale-105" : ""
                      }`}
                    >
                      {idx + 1}
                      {indicator}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit Action */}
            <div className="p-4 border-t border-white/[0.08] bg-black/60 shrink-0 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsMobilePaletteOpen(false)}
                className="flex-1 py-3 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                Resume Test
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobilePaletteOpen(false);
                  onInitiateSubmit();
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold py-3 rounded-xl shadow-lg shadow-emerald-950/40 text-xs tracking-wider uppercase transition-all"
              >
                Submit Test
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
