"use client";
import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { getLibraryData, getUserChapterProgressAction } from "@/actions/library";
import { getOfficialExamDurationMinutes } from "@/lib/analytics/examBenchmarks";
import { isBoardExam } from "@/lib/boardExam";
import { hasClassLevelCurriculum } from "@/lib/ncertTaxonomy";
import { 
  ChevronRight, 
  CheckCircle2, 
  BookOpen, 
  Sparkles, 
  FileDown,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Atom,
  FlaskConical,
  Compass,
  Dna,
  FileText,
  BarChart2,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Bookmark,
  Calendar,
  Clock,
  Play,
  X,
  ChevronDown
} from "lucide-react";
import DownloadPaperModal from "@/components/exam/DownloadPaperModal";
import ChapterSprintModal from "@/components/exam/ChapterSprintModal";
import ChapterQuestionsView from "@/components/exam/ChapterQuestionsView";
import { EXAM_CATEGORIES } from "@/components/SearchableDropdown";
import { triggerHaptic } from "@/lib/haptics";

function getPhaseSiblings(currentExam: string) {
  if (!currentExam) return [];
  for (const exams of Object.values(EXAM_CATEGORIES)) {
    if (exams.includes(currentExam)) {
      const baseName = currentExam
        .replace(/\s*\((Tier|CBT|Paper)\s*([12]|I{1,3})\)/i, "")
        .replace(/\s*\((Prelims|Mains)\)/i, "")
        .trim();

      const siblings = exams.filter(e => {
        const eBase = e
          .replace(/\s*\((Tier|CBT|Paper)\s*([12]|I{1,3})\)/i, "")
          .replace(/\s*\((Prelims|Mains)\)/i, "")
          .trim();
        return eBase === baseName;
      });

      if (siblings.length > 1) {
        return siblings.map(e => {
          let label = e.replace(baseName, "").replace(/[()]/g, "").trim();
          return { name: e, label, active: e === currentExam };
        });
      }
    }
  }
  return [];
}

function getSubjectIcon(name: string) {
  const n = (name || "").toLowerCase();
  if (n.includes("physic")) return Atom;
  if (n.includes("chem")) return FlaskConical;
  if (n.includes("math")) return Compass;
  if (n.includes("bio")) return Dna;
  if (n.includes("full") || n.includes("mock") || n.includes("paper")) return FileText;
  if (n.includes("analysis")) return BarChart2;
  return BookOpen;
}

function getSubjectColor(name: string) {
  const n = (name || "").toLowerCase();
  if (n.includes("physic")) return { text: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20" };
  if (n.includes("chem")) return { text: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-emerald-500/20" };
  if (n.includes("math")) return { text: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-500/20" };
  if (n.includes("bio")) return { text: "text-teal-500", bg: "bg-teal-500/10", border: "border-teal-500/20" };
  if (n.includes("full")) return { text: "text-indigo-500", bg: "bg-indigo-500/10", border: "border-indigo-500/20" };
  return { text: "text-purple-500", bg: "bg-purple-500/10", border: "border-purple-500/20" };
}

function getExamDuration(examName: string, qCount: number): string {
  const mins = getOfficialExamDurationMinutes(examName || "", qCount);
  if (mins === 60) return "60 Mins (1 Hr)";
  if (mins === 90) return "90 Mins (1.5 Hrs)";
  if (mins === 120) return "120 Mins (2 Hrs)";
  if (mins === 180) return "180 Mins (3 Hrs)";
  return `${mins} Mins`;
}

function formatPaperDisplay(paper: { name: string; shift?: string; year?: number; isBoard?: boolean; subjectName?: string }, currentExam: string) {
  if (paper.isBoard) {
    return {
      title: paper.name,
      timeSlot: "",
      year: paper.year
    };
  }

  let raw = paper.shift || paper.name || "";
  if (currentExam && raw.toLowerCase().startsWith(currentExam.toLowerCase())) {
    raw = raw.slice(currentExam.length).trim();
    if (raw.startsWith("•") || raw.startsWith("-") || raw.startsWith(":")) {
      raw = raw.slice(1).trim();
    }
  }

  let timeSlot = "";
  const timeMatch = raw.match(/\((?:[0-9]{1,2}:[0-9]{2}\s*(?:AM|PM)\s*-\s*[0-9]{1,2}:[0-9]{2}\s*(?:AM|PM))\)/i);
  if (timeMatch) {
    timeSlot = timeMatch[0].replace(/[()]/g, "").trim();
    raw = raw.replace(timeMatch[0], "").trim();
  }

  const shiftMatch = raw.match(/Shift\s*([0-9A-Za-z]+)/i);
  const shiftLabel = shiftMatch ? `Shift ${shiftMatch[1]}` : "";
  const dateMatch = raw.match(/([0-9]{1,2}\s+[A-Za-z]+(?:\s+[0-9]{4})?)/);
  const dateLabel = dateMatch ? dateMatch[1] : "";

  let primaryTitle = "";
  if (dateLabel && shiftLabel) {
    if (paper.year && !dateLabel.includes(String(paper.year))) {
      primaryTitle = `${dateLabel} ${paper.year} • ${shiftLabel}`;
    } else {
      primaryTitle = `${dateLabel} • ${shiftLabel}`;
    }
  } else if (raw) {
    primaryTitle = raw.replace(/^(\d{4}\s*[•\s-]*)+/, "").replace(/\s*•\s*$/, "").trim();
    if (!primaryTitle && paper.year) primaryTitle = `${paper.year} Official Shift`;
  } else if (paper.year) {
    primaryTitle = `${paper.year} Official Shift`;
  } else {
    primaryTitle = paper.name;
  }

  return { title: primaryTitle, timeSlot, year: paper.year };
}

// In-memory RAM cache for 0.00ms instantaneous phase switching in the browser
const clientTaxonomyCache = new Map<string, any>();

export default function LibraryPage() {
  const router = useRouter();
  const { user, activeUserId, targetExam, setTargetExam } = useUser();
  const phaseSiblings = useMemo(() => getPhaseSiblings(targetExam), [targetExam]);
  const [activeMode, setActiveMode] = useState<"CHAPTER" | "FULL" | "SECTIONAL">(() => {
    if (typeof window !== "undefined") {
      try {
        const tab = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
        if (tab === "full") return "FULL";
        if (tab === "sectional") return "SECTIONAL";
      } catch {}
    }
    return "CHAPTER";
  });
  const [selectedYearFilter, setSelectedYearFilter] = useState<number | "ALL">("ALL");
  const [selectedFullSubjectFilter, setSelectedFullSubjectFilter] = useState<string | "ALL">("ALL");
  
  const [dbChapters, setDbChapters] = useState<any[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlExam = urlParams.get("exam");
        const currentExam = urlExam ? decodeURIComponent(urlExam).replace(/_/g, " ").trim() : (localStorage.getItem("targetExam") || "CBSE Class 12th Board (Science)");
        const cached = localStorage.getItem(`prepplatform_lib_v10_${currentExam}`) || sessionStorage.getItem(`prepplatform_lib_v10_${currentExam}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.chapters?.length > 0) return parsed.chapters;
        }
      } catch {}
    }
    return [];
  });
  const [examMeta, setExamMeta] = useState<any>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlExam = urlParams.get("exam");
        const currentExam = urlExam ? decodeURIComponent(urlExam).replace(/_/g, " ").trim() : (localStorage.getItem("targetExam") || "CBSE Class 12th Board (Science)");
        const cached = localStorage.getItem(`prepplatform_lib_v10_${currentExam}`) || sessionStorage.getItem(`prepplatform_lib_v10_${currentExam}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.examMeta) return parsed.examMeta;
        }
      } catch {}
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlExam = urlParams.get("exam");
        const currentExam = urlExam ? decodeURIComponent(urlExam).replace(/_/g, " ").trim() : (localStorage.getItem("targetExam") || "CBSE Class 12th Board (Science)");
        const cached = localStorage.getItem(`prepplatform_lib_v10_${currentExam}`) || sessionStorage.getItem(`prepplatform_lib_v10_${currentExam}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.chapters?.length > 0) return false;
        }
      } catch {}
    }
    return true;
  });
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);

  // High-Yield MARKS Filters
  const [classFilter, setClassFilter] = useState<"ALL" | 11 | 12>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "NOT_STARTED" | "IN_PROGRESS" | "MASTERED" | "REDUCED" | "REMOVED">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchExpanded, setSearchExpanded] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<"DEFAULT" | "WEIGHTAGE" | "ALPHA">("DEFAULT");
  const [showWeightage, setShowWeightage] = useState<boolean>(true);

  const isCurrentExamBoard = isBoardExam(targetExam);
  const showClassFilter = examMeta?.hasClassLevels ?? hasClassLevelCurriculum(targetExam);

  // Reset search and filters when switching mode
  useEffect(() => {
    setSearchQuery("");
    setSearchExpanded(false);
  }, [activeMode]);

  // Saved chapter progress loaded from localStorage
  const [savedProgressMap, setSavedProgressMap] = useState<Record<string, { 
    solved: number; 
    total?: number;
    correct?: number;
    incorrect?: number;
    lastOffset?: number;
    lastQuestionIndex?: number;
  }>>({});

  // Dedicated MARKS-style Chapter Questions View state
  const [selectedChapterView, setSelectedChapterView] = useState<{
    id: string;
    name: string;
    subject: string;
    questionCount: number;
  } | null>(null);

  // Progressive Chrome Collapse (Depth 3): collapse left rail on desktop & reclaim mobile header
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("prep:chapter-depth", {
        detail: { active: Boolean(selectedChapterView) },
      })
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent("prep:chapter-depth", { detail: { active: false } })
      );
    };
  }, [selectedChapterView]);

  // Sync targetExam and tab from URL query parameters
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const examParam = params.get("exam");
      if (examParam) {
        const clean = decodeURIComponent(examParam).replace(/_/g, " ").trim();
        if (clean && clean !== targetExam) {
          setTargetExam(clean);
        }
      }
      const tabParam = params.get("tab")?.toLowerCase();
      if (tabParam === "full") setActiveMode("FULL");
      else if (tabParam === "sectional") setActiveMode("SECTIONAL");
      else if (tabParam === "chapter") setActiveMode("CHAPTER");
    }
  }, [targetExam, setTargetExam]);

  // Support direct chapter deep linking via ?chapterId= or ?chapter=
  useEffect(() => {
    if (typeof window === "undefined" || dbChapters.length === 0 || selectedChapterView) return;
    const params = new URLSearchParams(window.location.search);
    const chParam = params.get("chapterId") || params.get("chapter");
    if (chParam) {
      const cleanParam = decodeURIComponent(chParam).toLowerCase().trim();
      const match = dbChapters.find(
        (c) => c.id === chParam || c.name.toLowerCase().trim() === cleanParam
      );
      if (match) {
        setSelectedChapterView({
          id: match.id,
          name: match.name,
          subject: match.subject || "General",
          questionCount: match.questionCount || 0,
        });
      }
    }
  }, [dbChapters, selectedChapterView]);

  // Load progress for chapters from localStorage + sync cross-device Postgres Telemetry
  useEffect(() => {
    if (typeof window === "undefined" || dbChapters.length === 0) return;

    const mergedMap: Record<string, { solved: number; total?: number; correct?: number; incorrect?: number; lastOffset?: number; lastQuestionIndex?: number }> = {};
    try {
      for (const item of dbChapters) {
        if (!item.id || item.id === "full-exam" || item.id.startsWith("section-")) continue;
        const raw = localStorage.getItem(`pp_ch_progress_${item.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.solved === "number") {
            mergedMap[item.id] = parsed;
          }
        }
      }
      setSavedProgressMap(mergedMap);
    } catch {}

    let isCancelled = false;
    if (!activeUserId) return;
    getUserChapterProgressAction(activeUserId, targetExam)
      .then((res) => {
        if (isCancelled || !res?.success || !res.progressMap) return;
        setSavedProgressMap((prev) => {
          const next = { ...prev };
          Object.entries(res.progressMap).forEach(([chId, dbProg]) => {
            const local = next[chId];
            if (!local || dbProg.solved > (local.solved || 0)) {
              next[chId] = {
                ...local,
                solved: dbProg.solved,
                correct: dbProg.correct,
                incorrect: dbProg.incorrect,
              };
            }
          });
          return next;
        });
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [dbChapters, activeUserId, targetExam]);

  // State for paper download modal
  const [downloadModalData, setDownloadModalData] = useState<{
    isOpen: boolean;
    testTitle: string;
    examName: string;
    year?: number | string;
    shift?: string;
    testUrl: string;
    questionCount?: number;
  } | null>(null);

  // State for Chapter Sprint Launcher modal
  const [sprintModalData, setSprintModalData] = useState<{
    isOpen: boolean;
    chapterId: string;
    chapterName: string;
    subjectName: string;
    examName: string;
    totalQuestionCount?: number;
  } | null>(null);

  // Main data fetching & instant RAM hydration
  useEffect(() => {
    if (!targetExam) return;

    let cacheIsFresh = false;
    const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min

    // 1. Instant 0ms RAM / LocalStorage Cache Lookup
    const ram = clientTaxonomyCache.get(targetExam);
    if (ram && ram.chapters && ram.chapters.length > 0) {
      setDbChapters(ram.chapters);
      setExamMeta(ram.examMeta);
      setLoading(false);
      if (ram.timestamp && Date.now() - ram.timestamp < CLIENT_CACHE_TTL_MS) {
        cacheIsFresh = true;
      }
    } else if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`prepplatform_lib_v10_${targetExam}`) || sessionStorage.getItem(`prepplatform_lib_v10_${targetExam}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.chapters && parsed.chapters.length > 0) {
            clientTaxonomyCache.set(targetExam, parsed);
            setDbChapters(parsed.chapters);
            setExamMeta(parsed.examMeta);
            setLoading(false);
            if (parsed.timestamp && Date.now() - parsed.timestamp < CLIENT_CACHE_TTL_MS) {
              cacheIsFresh = true;
            }
          }
        }
      } catch {}
    }

    // Skip network round-trip on tab switch if cached taxonomy is fresh
    if (cacheIsFresh) return;

    // 2. Fresh background fetch (SWR) to keep data live without blocking UI
    let isCancelled = false;
    async function fetchData() {
      try {
        const res = await getLibraryData(targetExam);
        if (!isCancelled && res.chapters) {
          const payload = { chapters: res.chapters, examMeta: res.examMeta, timestamp: Date.now() };
          clientTaxonomyCache.set(targetExam, payload);
          setDbChapters(res.chapters);
          setExamMeta(res.examMeta);
          setLoading(false);
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(`prepplatform_lib_v10_${targetExam}`, JSON.stringify(payload));
              sessionStorage.setItem(`prepplatform_lib_v10_${targetExam}`, JSON.stringify(payload));
            } catch {}
          }
        }
      } catch (err) {
        console.error("Library fetch error:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }
    fetchData();

    return () => {
      isCancelled = true;
    };
  }, [targetExam]);

  // Handle phase switch with instant cache lookup
  function handlePhaseSwitch(p: { name: string; label: string; active: boolean }) {
    if (p.active) return;
    setTargetExam(p.name);
    
    // Check if new phase has cache in RAM or localStorage
    const ram = clientTaxonomyCache.get(p.name);
    if (ram?.chapters?.length > 0) {
      setDbChapters(ram.chapters);
      setExamMeta(ram.examMeta);
      setLoading(false);
    } else if (typeof window !== "undefined") {
      try {
        const local = localStorage.getItem(`prepplatform_lib_v10_${p.name}`);
        if (local) {
          const parsed = JSON.parse(local);
          if (parsed?.chapters?.length > 0) {
            setDbChapters(parsed.chapters);
            setExamMeta(parsed.examMeta);
            setLoading(false);
          } else {
            setLoading(true);
          }
        } else {
          setLoading(true);
        }
      } catch {
        setLoading(true);
      }
    } else {
      setLoading(true);
    }

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("exam", p.name);
      window.history.replaceState({}, "", url.toString());
    }
  }

  // Split datasets
  const fullExams = useMemo(() => dbChapters.filter(c => c.id === "full-exam"), [dbChapters]);
  const sectionalExams = useMemo(() => dbChapters.filter(c => c.id.startsWith("section-") || c.id.startsWith("subject-")), [dbChapters]);
  const chapterExams = useMemo(() => dbChapters.filter(c => c.id !== "full-exam" && !c.id.startsWith("section-") && !c.id.startsWith("subject-")), [dbChapters]);

  // Full Paper Tests Array from Database
  const fullPaperTests = useMemo(() => {
    return (fullExams[0]?.tests || []) as Array<{
      name: string;
      subjectName: string;
      subjectId?: string;
      year: number;
      shift: string;
      questionCount: number;
      status: string;
      score: string;
      isBoard: boolean;
      url: string;
    }>;
  }, [fullExams]);

  // Available Subjects for Full Official Shift Papers (e.g. CBSE 12th Board)
  const availableFullSubjects = useMemo(() => {
    const subs = Array.from(
      new Set(
        fullPaperTests
          .map((t) => t.subjectName)
          .filter((s) => Boolean(s) && s !== "Full Mock")
      )
    );
    return subs;
  }, [fullPaperTests]);

  // Available Years for Full Official Shift Papers
  const availableFullYears = useMemo(() => {
    let tests = fullPaperTests;
    if (selectedFullSubjectFilter !== "ALL") {
      tests = tests.filter((t) => t.subjectName === selectedFullSubjectFilter);
    }
    const yrs = Array.from(new Set(tests.map((t) => t.year).filter(Boolean))) as number[];
    return yrs.sort((a: number, b: number) => b - a);
  }, [fullPaperTests, selectedFullSubjectFilter]);

  // Year paper counts for badges
  const yearCountMap = useMemo(() => {
    const map: Record<number, number> = {};
    for (const t of fullPaperTests) {
      if (t.year) {
        map[t.year] = (map[t.year] || 0) + 1;
      }
    }
    return map;
  }, [fullPaperTests]);

  // Subject paper counts for badges
  const subjectCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of fullPaperTests) {
      const s = t.subjectName || "Full Mock";
      map[s] = (map[s] || 0) + 1;
    }
    return map;
  }, [fullPaperTests]);

  // Filtered & Sorted Full Official Shift Papers
  const filteredFullPapers = useMemo(() => {
    if (activeMode !== "FULL") return [];
    let tests = [...fullPaperTests];

    if (selectedFullSubjectFilter !== "ALL") {
      tests = tests.filter((t) => t.subjectName === selectedFullSubjectFilter);
    }

    if (selectedYearFilter !== "ALL") {
      tests = tests.filter((t) => t.year === selectedYearFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      tests = tests.filter(
        (t) =>
          (t.name || "").toLowerCase().includes(q) ||
          (t.shift || "").toLowerCase().includes(q) ||
          String(t.year).includes(q)
      );
    }

    if (sortBy === "ALPHA") {
      tests.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else {
      // Default: Newest year first, then shift
      tests.sort((a, b) => {
        if (b.year !== a.year) return (b.year || 0) - (a.year || 0);
        return (a.shift || "").localeCompare(b.shift || "");
      });
    }

    return tests;
  }, [activeMode, fullPaperTests, selectedFullSubjectFilter, selectedYearFilter, searchQuery, sortBy]);

  // Current list for Chapter and Sectional modes
  const currentList = useMemo(() => {
    if (activeMode === "SECTIONAL") return sectionalExams;
    return chapterExams;
  }, [activeMode, sectionalExams, chapterExams]);

  // Calculate total questions in current active mode
  const totalQuestionsInMode = useMemo(() => {
    if (activeMode === "FULL") {
      return fullPaperTests.reduce((acc, t) => acc + (t.questionCount || 0), 0);
    }
    let total = 0;
    for (const item of currentList) {
      const match = item.tests?.[0]?.name?.match(/\((\d+)\s*Qs\)/);
      if (match) {
        total += parseInt(match[1], 10);
      } else if (item.questionCount) {
        total += item.questionCount;
      }
    }
    return total;
  }, [activeMode, fullPaperTests, currentList]);

  // Group by Subject
  const groupedData = useMemo(() => {
    return currentList.reduce((acc: Record<string, any[]>, item: any) => {
      const key = item.subject || "General";
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
  }, [currentList]);

  const subjectNames = useMemo(() => Object.keys(groupedData), [groupedData]);

  // Effective active subject: synchronous fallback to first subject so zero race conditions
  const effectiveSubject = useMemo(() => {
    if (expandedSubject && subjectNames.includes(expandedSubject)) return expandedSubject;
    return subjectNames[0] || null;
  }, [expandedSubject, subjectNames]);

  // Clean short subject name for MARKS-style action pills (e.g. "Phy", "Chem", "Math", "Quant")
  const shortSubjectName = useMemo(() => {
    if (!effectiveSubject) return "Subject";
    const map: Record<string, string> = {
      "Physics": "Phy",
      "Chemistry": "Chem",
      "Mathematics": "Math",
      "Maths": "Math",
      "Biology": "Bio",
      "Quantitative Aptitude": "Quant",
      "General Intelligence & Reasoning": "Reasoning",
      "Reasoning": "Reasoning",
      "English Language": "English",
      "English": "English",
      "General Awareness": "GA",
      "General Knowledge": "GK",
    };
    return map[effectiveSubject] || effectiveSubject;
  }, [effectiveSubject]);

  // Automatically sync state when subject list initializes
  useEffect(() => {
    if (subjectNames.length > 0 && (!expandedSubject || !subjectNames.includes(expandedSubject))) {
      setExpandedSubject(subjectNames[0]);
    }
  }, [subjectNames, expandedSubject]);

  // Active Subject Chapters Filtered & Sorted
  const activeSubjectChapters = useMemo(() => {
    if (!effectiveSubject || !groupedData[effectiveSubject]) return [];
    let list = [...groupedData[effectiveSubject]];

    // 1. Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(item => (item.name || "").toLowerCase().includes(q));
    }

    // 2. Class Level Filter (Class 11 vs 12 - only for multi-class entrance exams like JEE/NEET)
    if (showClassFilter && classFilter !== "ALL") {
      list = list.filter(item => item.classLevel === classFilter);
    }

    // 3. Status Filter (Not Started vs In Progress vs Reduced vs Removed)
    if (statusFilter !== "ALL") {
      list = list.filter(item => {
        if (statusFilter === "NOT_STARTED") {
          const p = savedProgressMap[item.id]?.solved || 0;
          return p === 0;
        }
        if (statusFilter === "IN_PROGRESS") {
          const p = savedProgressMap[item.id]?.solved || 0;
          const tot = item.questionCount || 50;
          return p > 0 && p < tot;
        }
        if (statusFilter === "MASTERED") {
          const p = savedProgressMap[item.id]?.solved || 0;
          const tot = item.questionCount || 50;
          return p >= tot && tot > 0;
        }
        if (statusFilter === "REDUCED") {
          return item.status === "REDUCED";
        }
        if (statusFilter === "REMOVED") {
          return item.status === "REMOVED";
        }
        return true;
      });
    }

    // 4. Sorting
    if (sortBy === "WEIGHTAGE") {
      list.sort((a, b) => {
        const wA = (a.weightage?.y2026 || 0) * 2 + (a.weightage?.y2025 || 0);
        const wB = (b.weightage?.y2026 || 0) * 2 + (b.weightage?.y2025 || 0);
        return wB - wA;
      });
    } else if (sortBy === "ALPHA") {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else {
      // Default: Strict NCERT Syllabus Order (Class 11: 101-199, Class 12: 201-299)
      list.sort((a, b) => {
        const ordA = typeof a.orderIndex === "number" ? a.orderIndex : 999;
        const ordB = typeof b.orderIndex === "number" ? b.orderIndex : 999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.name || "").localeCompare(b.name || "");
      });
    }

    return list;
  }, [effectiveSubject, groupedData, searchQuery, classFilter, statusFilter, sortBy, savedProgressMap, showClassFilter]);

  // Quick Resume Chapter (Find first chapter in active subject that has progress)
  const resumeChapter = useMemo(() => {
    if (!effectiveSubject || !groupedData[effectiveSubject]?.length) return null;
    const chapters = groupedData[effectiveSubject];
    const inProgress = chapters.find(c => (savedProgressMap[c.id]?.solved || 0) > 0);
    return inProgress || null;
  }, [effectiveSubject, groupedData, savedProgressMap]);

  const hasReducedChapters = useMemo(() => {
    return (groupedData[effectiveSubject || ""] || []).some((item: any) => item.status === "REDUCED");
  }, [groupedData, effectiveSubject]);

  const hasRemovedChapters = useMemo(() => {
    return (groupedData[effectiveSubject || ""] || []).some((item: any) => item.status === "REMOVED");
  }, [groupedData, effectiveSubject]);

  useEffect(() => {
    if (!showClassFilter && classFilter !== "ALL") {
      setClassFilter("ALL");
    }
  }, [showClassFilter, classFilter]);

  useEffect(() => {
    if (statusFilter === "REDUCED" && !hasReducedChapters) setStatusFilter("ALL");
    if (statusFilter === "REMOVED" && !hasRemovedChapters) setStatusFilter("ALL");
  }, [statusFilter, hasReducedChapters, hasRemovedChapters]);

  // If a chapter is selected, render the exact MARKS-style Chapter Questions Feed
  if (selectedChapterView) {
    return (
      <ChapterQuestionsView
        chapterId={selectedChapterView.id}
        chapterName={selectedChapterView.name}
        subjectName={selectedChapterView.subject}
        examName={targetExam || "Official Examination"}
        totalQuestionCount={selectedChapterView.questionCount}
        onBack={() => {
          setSelectedChapterView(null);
          try {
            const map: Record<string, any> = {};
            for (const item of dbChapters) {
              if (!item.id || item.id === "full-exam" || item.id.startsWith("section-")) continue;
              const raw = localStorage.getItem(`pp_ch_progress_${item.id}`);
              if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.solved === "number") {
                  map[item.id] = parsed;
                }
              }
            }
            setSavedProgressMap(map);
          } catch {}
        }}
      />
    );
  }

  return (
    <div className="min-h-screen pb-20 sm:pb-28 px-3.5 sm:px-6 pt-3 sm:pt-5 max-w-7xl mx-auto font-sans antialiased">
      
      {/* ── 1. TOP HEADER & INSTANT PHASE SWITCHER (CLEAN & UNCLUTTERED) ── */}
      <div className="mb-4 sm:mb-6 flex items-center justify-between gap-2 sm:gap-3 pb-3 sm:pb-4 border-b border-black/[0.06] dark:border-white/[0.06]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white shrink-0">
            <span className="hidden xs:inline">Practice </span>Library
          </h1>
          <span className="hidden md:inline-block text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-black/[0.06] dark:border-white/[0.08]">
            {targetExam || "Exam Prep"}
          </span>

          {/* Instant Phase Switcher for multi-tier exams (Tier 1 <-> Tier 2, CBT 1 <-> CBT 2, etc.) */}
          {phaseSiblings.length > 1 && (
            <div className="inline-flex items-center p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] gap-0.5 shrink-0">
              {phaseSiblings.map((p) => (
                <button
                  key={p.name}
                  onClick={() => handlePhaseSwitch(p)}
                  className={`px-2 sm:px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    p.active
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/practice/custom"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-2.5 sm:px-3 py-1.5 rounded-xl transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span><span className="hidden xs:inline">Custom </span>Builder</span>
          </Link>
        </div>
      </div>

      {/* ── 2. TWO-COLUMN WORKSTATION LAYOUT (MARKS ARCHITECTURE) ───────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] xl:grid-cols-[310px_1fr] gap-4 sm:gap-6 items-start">
        
        {/* ================================================================ */}
        {/* LEFT COLUMN: ACTIVE EXAM CARD & VERTICAL SUBJECT STACK           */}
        {/* ================================================================ */}
        <aside className="space-y-3 sm:space-y-4 lg:sticky lg:top-20">
          
          {/* Active Exam Card (Desktop lg+ only) */}
          <div className="hidden lg:block p-4 rounded-2xl bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] shadow-xs space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-500/10 dark:bg-orange-500/20 border border-orange-500/25 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-orange-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                    {targetExam || "Active Exam"}
                  </h2>
                </div>
                <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                  {examMeta?.yearRange || "2026 - 2012"} • {examMeta?.totalPapers || 39} Papers • {(examMeta?.totalQuestions || totalQuestionsInMode).toLocaleString()} Qs
                </p>
              </div>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-white/[0.04] rounded-xl text-[11px] font-medium border border-zinc-200/60 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setActiveMode("CHAPTER")}
                className={`py-1.5 rounded-lg transition-all cursor-pointer text-center font-semibold ${
                  activeMode === "CHAPTER"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Chapters
              </button>
              <button
                type="button"
                onClick={() => setActiveMode("FULL")}
                className={`py-1.5 rounded-lg transition-all cursor-pointer text-center font-semibold ${
                  activeMode === "FULL"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Full Papers
              </button>
              <button
                type="button"
                onClick={() => setActiveMode("SECTIONAL")}
                className={`py-1.5 rounded-lg transition-all cursor-pointer text-center font-semibold ${
                  activeMode === "SECTIONAL"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                Sectional
              </button>
            </div>
          </div>

          {/* Mobile Cupertino Mode Switcher (< lg screens) */}
          <div className="lg:hidden grid grid-cols-3 gap-1 p-1 bg-zinc-200/60 dark:bg-white/[0.05] rounded-xl text-xs font-medium border border-zinc-200/60 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveMode("CHAPTER")}
              className={`py-1.5 rounded-lg transition-all text-center font-semibold cursor-pointer ${
                activeMode === "CHAPTER"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              Chapters
            </button>
            <button
              type="button"
              onClick={() => setActiveMode("FULL")}
              className={`py-1.5 rounded-lg transition-all text-center font-semibold cursor-pointer ${
                activeMode === "FULL"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              Full Papers
            </button>
            <button
              type="button"
              onClick={() => setActiveMode("SECTIONAL")}
              className={`py-1.5 rounded-lg transition-all text-center font-semibold cursor-pointer ${
                activeMode === "SECTIONAL"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              Sectional
            </button>
          </div>

          {/* ── MOBILE HORIZONTAL PILL CAROUSEL (< lg screens) ── */}
          <div className="lg:hidden">
            {activeMode === "FULL" ? (
              availableFullSubjects.length > 0 ? (
                <div className="-mx-1 px-1 py-1 overflow-x-auto scrollbar-none flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFullSubjectFilter("ALL")}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                      selectedFullSubjectFilter === "ALL"
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent shadow-xs"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>All Papers</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-white/20 dark:bg-black/20 font-bold">
                      {fullPaperTests.length}
                    </span>
                  </button>
                  {availableFullSubjects.map((subj) => {
                    const isSelected = selectedFullSubjectFilter === subj;
                    const Icon = getSubjectIcon(subj);
                    const color = getSubjectColor(subj);
                    const count = subjectCountMap[subj] || 0;
                    return (
                      <button
                        key={`mob-subj-${subj}`}
                        type="button"
                        onClick={() => setSelectedFullSubjectFilter(subj)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                          isSelected
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent shadow-xs"
                            : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08]"
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-inherit" : color.text}`} />
                        <span>{subj}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-zinc-500">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null
            ) : (
              <div className="-mx-1 px-1 py-1 overflow-x-auto scrollbar-none flex items-center gap-2">
                {loading && dbChapters.length === 0 ? (
                  [1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-8 w-28 rounded-xl bg-zinc-200 dark:bg-white/[0.06] animate-pulse shrink-0" />
                  ))
                ) : (
                  subjectNames.map((subj) => {
                    const isSelected = (effectiveSubject || expandedSubject) === subj;
                    const Icon = getSubjectIcon(subj);
                    const color = getSubjectColor(subj);
                    const count = groupedData[subj]?.length || 0;
                    return (
                      <button
                        key={`mob-subjn-${subj}`}
                        type="button"
                        onClick={() => setExpandedSubject(subj)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                          isSelected
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent shadow-xs scale-[1.01]"
                            : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-50"
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-inherit" : color.text}`} />
                        <span>{subj}</span>
                        <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                          isSelected
                            ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                            : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500"
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Vertical Subject / Paper Selector Stack (Desktop lg+ only) */}
          <div className="hidden lg:block space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
              {activeMode === "FULL"
                ? availableFullSubjects.length > 0
                  ? "Subjects"
                  : "Official Archives"
                : "Subjects"}
            </div>

            {activeMode === "FULL" ? (
              // FULL PAPERS SIDEBAR
              availableFullSubjects.length > 0 ? (
                // Board Exam with Subject breakdown (e.g. CBSE 12th)
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedFullSubjectFilter("ALL")}
                    className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                      selectedFullSubjectFilter === "ALL"
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-md scale-[1.01]"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        selectedFullSubjectFilter === "ALL"
                          ? "bg-white/15 dark:bg-black/10 text-white dark:text-zinc-950"
                          : "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                      }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-bold truncate">All Official Papers</span>
                    </div>
                    <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md ${
                      selectedFullSubjectFilter === "ALL"
                        ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                    }`}>
                      {fullPaperTests.length}
                    </span>
                  </button>

                  {availableFullSubjects.map((subj) => {
                    const isSelected = selectedFullSubjectFilter === subj;
                    const Icon = getSubjectIcon(subj);
                    const color = getSubjectColor(subj);
                    const count = subjectCountMap[subj] || 0;

                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setSelectedFullSubjectFilter(subj)}
                        className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                          isSelected
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-md scale-[1.01]"
                            : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-white/15 dark:bg-black/10 text-white dark:text-zinc-950"
                              : `${color.bg} ${color.text} border ${color.border}`
                          }`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-bold truncate">{subj}</span>
                        </div>
                        <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md ${
                          isSelected
                            ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                            : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </>
              ) : (
                // Multi-Subject Competitive Exams (JEE, NEET, RRB NTPC, SSC CGL) - Vertical Year Stack
                <div className="max-h-[calc(100vh-270px)] overflow-y-auto no-scrollbar space-y-1.5 pr-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedYearFilter("ALL")}
                    className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                      selectedYearFilter === "ALL"
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-md scale-[1.01]"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        selectedYearFilter === "ALL"
                          ? "bg-white/15 dark:bg-black/10 text-white dark:text-zinc-950"
                          : "bg-indigo-500/10 text-indigo-500 border border-indigo-500/20"
                      }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-bold truncate">All Shift Papers</span>
                    </div>
                    <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md shrink-0 ${
                      selectedYearFilter === "ALL"
                        ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                    }`}>
                      {fullPaperTests.length}
                    </span>
                  </button>

                  {availableFullYears.map((yr) => {
                    const isSelected = selectedYearFilter === yr;
                    const count = yearCountMap[yr] || 0;

                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSelectedYearFilter(yr)}
                        className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                          isSelected
                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-md scale-[1.01]"
                            : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-white/15 dark:bg-black/10 text-white dark:text-zinc-950"
                              : "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                          }`}>
                            <Calendar className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-bold truncate">{yr} Official Shifts</span>
                        </div>
                        <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md shrink-0 ${
                          isSelected
                            ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                            : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              // CHAPTER & SECTIONAL MODES
              subjectNames.map((subj) => {
                const isSelected = (effectiveSubject || expandedSubject) === subj;
                const Icon = getSubjectIcon(subj);
                const color = getSubjectColor(subj);
                const count = groupedData[subj]?.length || 0;

                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setExpandedSubject(subj)}
                    className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                      isSelected
                        ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-md scale-[1.01]"
                        : "bg-white dark:bg-[#0c0d14] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-white/15 dark:bg-black/10 text-white dark:text-zinc-950"
                          : `${color.bg} ${color.text} border ${color.border}`
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-bold truncate">
                        {subj}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md ${
                        isSelected
                          ? "bg-white/20 dark:bg-black/20 text-inherit font-bold"
                          : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                      }`}>
                        {count}
                      </span>
                      <ChevronRight className={`w-4 h-4 transition-transform ${
                        isSelected ? "translate-x-0.5 text-inherit" : "text-zinc-400 group-hover:translate-x-0.5"
                      }`} />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Test Series & Feature Highlight Widget (Desktop lg+ only) */}
          <div className="hidden lg:block p-4 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent border border-indigo-500/20 text-zinc-900 dark:text-white space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Smart AI Practice Engine</span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Every chapter comes with 2-level progressive hints, real-time formula rendering, and official CBSE/NTA marking keys.
            </p>
          </div>
        </aside>

        {/* ================================================================ */}
        {/* RIGHT COLUMN: FULL PAPERS WORKSTATION OR CHAPTER WORKSTATION      */}
        {/* ================================================================ */}
        <main className="space-y-4 min-w-0 pb-24 sm:pb-20">
          
          {activeMode === "FULL" ? (
            /* ───────────────────────────────────────────────────────────── */
            /* FULL OFFICIAL PAPERS & SHIFTS WORKSTATION                     */
            /* ───────────────────────────────────────────────────────────── */
            <>
              {/* Full Papers Workstation Header & Search/Sort */}
              <div className="-mx-3.5 sm:mx-0 p-3 sm:p-4 bg-white dark:bg-[#060813] sm:dark:bg-[#0c0d14] border-y sm:border border-zinc-200/80 dark:border-white/[0.08] sm:rounded-2xl shadow-xs space-y-2.5">
                {/* Collapsible Search Header Row (Matching MARKS Chapter Header) */}
                <div className="flex items-center justify-between gap-2.5">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2 truncate">
                    <span>
                      {selectedYearFilter !== "ALL"
                        ? `${selectedYearFilter} Official Shifts`
                        : selectedFullSubjectFilter !== "ALL"
                        ? `${selectedFullSubjectFilter} Official Papers`
                        : "Official Full Papers"}
                    </span>
                    <span className="text-xs font-mono font-normal text-zinc-400 dark:text-zinc-500">
                      ({filteredFullPapers.length})
                    </span>
                  </h2>

                  {searchExpanded || searchQuery ? (
                    <div className="relative w-44 sm:w-64 animate-in fade-in duration-150">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search shifts (e.g. Shift 2)..."
                        className="w-full pl-8 pr-8 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSearchExpanded(false);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-zinc-200 dark:bg-white/10 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                        title="Close search"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href="/vault"
                        onClick={() => triggerHaptic("light")}
                        className="w-8 h-8 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        title="Saved Bookmarks Vault"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSearchExpanded(true)}
                        aria-label="Search shift papers"
                        className="w-8 h-8 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Filter Controls Row: Clean Year Dropdown + Board Subject Dropdown + Sort */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-white/[0.05]">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Clean Year Dropdown Picker */}
                    {availableFullYears.length > 0 && (
                      <div className="relative inline-flex items-center">
                        <Calendar className="w-3.5 h-3.5 absolute left-2.5 text-blue-500 pointer-events-none" />
                        <select
                          value={selectedYearFilter}
                          onChange={(e) => setSelectedYearFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value))}
                          className="appearance-none pl-8 pr-7 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500/30 transition-all hover:bg-zinc-200/60 dark:hover:bg-white/[0.1]"
                        >
                          <option value="ALL">All Years ({fullPaperTests.length} Shifts)</option>
                          {availableFullYears.map((yr) => (
                            <option key={yr} value={yr}>
                              Year {yr} ({yearCountMap[yr] || 0} Shifts)
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 absolute right-2 text-zinc-400 pointer-events-none" />
                      </div>
                    )}

                    {/* Clean Board Exam Subject Dropdown (if board exam) */}
                    {availableFullSubjects.length > 0 && (
                      <div className="relative inline-flex items-center">
                        <FileText className="w-3.5 h-3.5 absolute left-2.5 text-indigo-500 pointer-events-none" />
                        <select
                          value={selectedFullSubjectFilter}
                          onChange={(e) => setSelectedFullSubjectFilter(e.target.value)}
                          className="appearance-none pl-8 pr-7 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500/30 transition-all hover:bg-zinc-200/60 dark:hover:bg-white/[0.1]"
                        >
                          <option value="ALL">All Subjects ({fullPaperTests.length})</option>
                          {availableFullSubjects.map((subj) => (
                            <option key={subj} value={subj}>
                              {subj} ({subjectCountMap[subj] || 0})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 absolute right-2 text-zinc-400 pointer-events-none" />
                      </div>
                    )}

                    {/* Quick Reset Year if filtered */}
                    {selectedYearFilter !== "ALL" && (
                      <button
                        type="button"
                        onClick={() => setSelectedYearFilter("ALL")}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <span>Show All</span>
                      </button>
                    )}
                  </div>

                  {/* Sort Toggle */}
                  <button
                    type="button"
                    onClick={() => setSortBy(prev => prev === "ALPHA" ? "DEFAULT" : "ALPHA")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all cursor-pointer shrink-0"
                    title="Change sort order"
                  >
                    <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    <span>{sortBy === "ALPHA" ? "A-Z" : "Latest First"}</span>
                  </button>
                </div>
              </div>

              {/* Featured / Latest Shift Banner (Desktop only to prevent mobile duplication) */}
              {filteredFullPapers.length > 0 && !searchQuery.trim() && selectedYearFilter === "ALL" && (
                <div className="hidden sm:flex p-4 rounded-2xl bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-transparent border border-blue-500/20 items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                          Featured Official Shift
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5">
                        {formatPaperDisplay(filteredFullPapers[0], targetExam || "").title}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Full {filteredFullPapers[0].questionCount} Questions • {getExamDuration(targetExam || "", filteredFullPapers[0].questionCount)} • Instant TCS iON Simulation
                      </p>
                    </div>
                  </div>
                  <Link
                    href={filteredFullPapers[0].url}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm hover:shadow shrink-0 flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <span>Start Simulation</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* Full Official Shift Papers List */}
              {loading && dbChapters.length === 0 ? (
                <div className="space-y-2 animate-pulse">
                  {[1, 2, 3, 4, 5, 6].map(i => (
                    <div key={i} className="h-16 bg-zinc-200 dark:bg-zinc-800/40 rounded-2xl" />
                  ))}
                </div>
              ) : filteredFullPapers.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl space-y-3">
                  <BookOpen className="w-8 h-8 text-zinc-400 mx-auto" />
                  <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">No Shift Papers Found</h3>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    No official papers matched your criteria. Try selecting &ldquo;All Years&rdquo; or clearing your search query.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedYearFilter("ALL");
                      setSelectedFullSubjectFilter("ALL");
                      setSearchQuery("");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Show All Official Shifts
                  </button>
                </div>
              ) : (
                <div className="-mx-3.5 sm:mx-0 border-y sm:border border-zinc-200/80 dark:border-white/[0.08] sm:rounded-2xl bg-white dark:bg-[#060813] sm:dark:bg-[#0c0d14] divide-y divide-zinc-100 dark:divide-white/[0.04] overflow-hidden shadow-xs">
                  {filteredFullPapers.map((paper, idx) => {
                    const qCount = paper.questionCount || 100;
                    const durationText = getExamDuration(targetExam || "", qCount);
                    const formatted = formatPaperDisplay(paper, targetExam || "");
                    const isLatest = idx === 0 && !searchQuery.trim() && selectedYearFilter === "ALL";

                    return (
                      <div
                        key={`${paper.year}-${paper.shift}-${idx}`}
                        onClick={() => router.push(paper.url)}
                        className="px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-center justify-between hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] transition-colors group cursor-pointer gap-2.5 sm:gap-4"
                      >
                        {/* Left: Square Number Badge & Paper Name */}
                        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                            isLatest
                              ? "bg-blue-600 text-white shadow-xs"
                              : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-zinc-200/60 dark:border-white/[0.06]"
                          }`}>
                            {idx + 1}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug line-clamp-2 break-words">
                                {formatted.title}
                              </h3>

                              {isLatest && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold shrink-0">
                                  Latest
                                </span>
                              )}

                              {paper.subjectName && paper.subjectName !== "Full Mock" && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold border border-indigo-500/20 shrink-0">
                                  {paper.subjectName}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 mt-1 text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 flex-wrap">
                              {formatted.timeSlot && (
                                <>
                                  <span className="font-mono text-zinc-600 dark:text-zinc-300 font-medium">{formatted.timeSlot}</span>
                                  <span>•</span>
                                </>
                              )}
                              <span className="font-mono font-medium">{qCount} Qs</span>
                              <span>•</span>
                              <span>{durationText}</span>
                              <span className="hidden xs:inline">•</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium hidden xs:inline">Full CBT</span>
                            </div>
                          </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                          {/* PDF Action - Desktop only to save mobile clutter */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDownloadModalData({
                                isOpen: true,
                                testTitle: paper.name,
                                examName: targetExam || "Official Examination",
                                year: paper.year,
                                shift: paper.shift,
                                testUrl: paper.url,
                                questionCount: qCount,
                              });
                            }}
                            className="hidden sm:flex p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] transition-colors items-center gap-1.5 cursor-pointer"
                            title="Save or Print PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-mono font-semibold hidden md:inline">PDF</span>
                          </button>

                          {/* Launch Simulation Button */}
                          <Link
                            href={paper.url}
                            onClick={(e) => e.stopPropagation()}
                            className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                          >
                            <span>Start<span className="hidden sm:inline"> Test</span></span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* ───────────────────────────────────────────────────────────── */
            /* CHAPTER / SECTIONAL WORKSTATION                               */
            /* ───────────────────────────────────────────────────────────── */
            <>
              {/* Workstation Header & Search (Sleek Apple Unified Toolbar) */}
              <div className="-mx-3.5 sm:mx-0 p-3 sm:p-4 bg-white dark:bg-[#060813] sm:dark:bg-[#0c0d14] border-y sm:border border-zinc-200/80 dark:border-white/[0.08] sm:rounded-2xl shadow-xs space-y-2.5">
                {/* Collapsible MARKS Search Bar Header Row */}
                <div className="flex items-center justify-between gap-2.5">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 truncate">
                    <span>
                      {loading && dbChapters.length === 0
                        ? "Loading Chapters..."
                        : activeMode === "SECTIONAL"
                        ? `${effectiveSubject || "Subject"} Sectional Tests`
                        : `${effectiveSubject || "Subject"} PYQs`}
                    </span>
                    <span className="text-xs font-mono font-normal text-zinc-400 dark:text-zinc-500">
                      {loading && dbChapters.length === 0 ? (
                        <span className="inline-block w-8 h-3.5 bg-zinc-200 dark:bg-white/[0.08] rounded animate-pulse align-middle" />
                      ) : (
                        `(${activeSubjectChapters.length})`
                      )}
                    </span>
                  </h2>

                  {searchExpanded || searchQuery ? (
                    <div className="relative w-44 sm:w-64 animate-in fade-in duration-150">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`Search ${effectiveSubject ? effectiveSubject + " " : ""}chapters...`}
                        className="w-full pl-8 pr-8 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSearchExpanded(false);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-zinc-200 dark:bg-white/10 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                        title="Close search"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href="/vault"
                        onClick={() => triggerHaptic("light")}
                        className="w-8 h-8 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        title="Saved Bookmarks Vault"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSearchExpanded(true)}
                        aria-label="Search chapters"
                        className="w-8 h-8 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Filter Strip */}
                <div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-none pt-2 border-t border-zinc-100 dark:border-white/[0.05]">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setStatusFilter("ALL")}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                        statusFilter === "ALL"
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent font-semibold shadow-xs"
                          : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                      }`}
                    >
                      All ({activeSubjectChapters.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter(prev => prev === "NOT_STARTED" ? "ALL" : "NOT_STARTED")}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                        statusFilter === "NOT_STARTED"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold"
                          : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                      }`}
                    >
                      Not Started
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter(prev => prev === "IN_PROGRESS" ? "ALL" : "IN_PROGRESS")}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                        statusFilter === "IN_PROGRESS"
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold"
                          : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                      }`}
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter(prev => prev === "MASTERED" ? "ALL" : "MASTERED")}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                        statusFilter === "MASTERED"
                          ? "bg-blue-500/12 border-blue-500/35 text-blue-700 dark:text-blue-300 font-semibold"
                          : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                      }`}
                    >
                      Mastered ✓
                    </button>
                    {hasReducedChapters && (
                      <button
                        type="button"
                        onClick={() => setStatusFilter(prev => prev === "REDUCED" ? "ALL" : "REDUCED")}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                          statusFilter === "REDUCED"
                            ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 font-semibold shadow-xs"
                            : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                        }`}
                      >
                        Reduced
                      </button>
                    )}
                    {hasRemovedChapters && (
                      <button
                        type="button"
                        onClick={() => setStatusFilter(prev => prev === "REMOVED" ? "ALL" : "REMOVED")}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                          statusFilter === "REMOVED"
                            ? "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-semibold shadow-xs"
                            : "border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50"
                        }`}
                      >
                        Removed
                      </button>
                    )}
                    {showClassFilter && (
                      <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/60 dark:border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => setClassFilter("ALL")}
                          className={`px-2 py-0.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            classFilter === "ALL"
                              ? "bg-blue-600 text-white shadow-xs"
                              : "text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setClassFilter(11)}
                          className={`px-2 py-0.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            classFilter === 11
                              ? "bg-blue-600 text-white shadow-xs"
                              : "text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          11
                        </button>
                        <button
                          type="button"
                          onClick={() => setClassFilter(12)}
                          className={`px-2 py-0.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            classFilter === 12
                              ? "bg-blue-600 text-white shadow-xs"
                              : "text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          12
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Sort Toggle */}
                  <button
                    type="button"
                    onClick={() => setSortBy(prev => prev === "DEFAULT" ? "WEIGHTAGE" : prev === "WEIGHTAGE" ? "ALPHA" : "DEFAULT")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 shrink-0 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  >
                    <ArrowUpDown className="w-3 h-3 text-zinc-400" />
                    <span>{sortBy === "WEIGHTAGE" ? "Weightage" : sortBy === "ALPHA" ? "A-Z" : "Default"}</span>
                  </button>
                </div>
              </div>

              {/* Quick Resume Card (MARKS "Continue Solving" feature) */}
              {resumeChapter && (
                <div 
                  onClick={() => {
                    setSelectedChapterView({
                      id: resumeChapter.id,
                      name: resumeChapter.name,
                      subject: resumeChapter.subject || effectiveSubject || "",
                      questionCount: resumeChapter.questionCount || 50,
                    });
                  }}
                  className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border border-blue-500/20 hover:border-blue-500/40 transition-all cursor-pointer flex items-center justify-between gap-3 group shadow-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 font-bold group-hover:scale-105 transition-transform">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                          {resumeChapter.name}
                        </span>
                        <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 group-hover:underline flex items-center gap-0.5">
                          <span>
                            {(savedProgressMap[resumeChapter.id]?.solved || 0) > 0
                              ? `Resume from Q#${(savedProgressMap[resumeChapter.id]?.solved || 0) + 1}`
                              : "Continue Solving"}
                          </span>
                          <span>→</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-300">
                      {savedProgressMap[resumeChapter.id]?.solved || 0}/{resumeChapter.questionCount || 50} Qs
                    </span>
                  </div>
                </div>
              )}

              {/* High-Density Chapter / Section List */}
              {loading && dbChapters.length === 0 ? (
                <div className="space-y-2 animate-pulse">
                  {[1, 2, 3, 4, 5, 6, 7].map(i => (
                    <div key={i} className="h-14 bg-zinc-200 dark:bg-zinc-800/40 rounded-2xl" />
                  ))}
                </div>
              ) : activeSubjectChapters.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-[#0c0d14] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl space-y-2">
                  <BookOpen className="w-8 h-8 text-zinc-400 mx-auto" />
                  <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">No Chapters Found</h3>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    No chapters match your search or filter. Try switching between Class 11 and Class 12 or clear your search query.
                  </p>
                </div>
              ) : (
                <div className="-mx-3.5 sm:mx-0 border-y sm:border border-zinc-200/80 dark:border-white/[0.08] sm:rounded-2xl bg-white dark:bg-[#060813] sm:dark:bg-[#0c0d14] divide-y divide-zinc-100 dark:divide-white/[0.04] overflow-hidden shadow-xs">
                  {activeSubjectChapters.map((chap, idx) => {
                    const solvedCount = savedProgressMap[chap.id]?.solved || 0;
                    const totalQ = chap.questionCount || 50;
                    const w = chap.weightage || { y2026: 0, y2025: 0, y2024: 0, trend: "SAME" };
                    const isCompleted = solvedCount >= totalQ && totalQ > 0;

                    return (
                      <div
                        key={chap.id || idx}
                        onClick={() => {
                          if (activeMode === "SECTIONAL") {
                            if (chap.tests?.[0]?.url && chap.tests[0].url !== "#") {
                              router.push(chap.tests[0].url);
                            }
                          } else if (chap.id && !chap.id.startsWith("section-") && !chap.id.startsWith("subject-")) {
                            setSelectedChapterView({
                              id: chap.id,
                              name: chap.name,
                              subject: chap.subject || effectiveSubject || "",
                              questionCount: totalQ,
                            });
                          }
                        }}
                        className="px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-center justify-between hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] transition-colors group cursor-pointer gap-2.5 sm:gap-4"
                      >
                        {/* Left: Square Number Badge & Chapter Name */}
                        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                            isCompleted
                              ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                              : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-zinc-200/60 dark:border-white/[0.06]"
                          }`}>
                            {idx + 1}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug line-clamp-2 break-words">
                                {chap.name}
                              </h3>

                              {showClassFilter && chap.classLevel && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 shrink-0">
                                  Class {chap.classLevel}
                                </span>
                              )}

                              {chap.status === "REDUCED" && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-medium shrink-0">
                                  Reduced
                                </span>
                              )}

                              {chap.status === "REMOVED" && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-medium shrink-0">
                                  Removed
                                </span>
                              )}
                            </div>

                            {/* MARKS-Style Chapter Mastery Bar + Accuracy Pill (Mobile & Desktop) */}
                            {solvedCount > 0 ? (
                              <div className="flex items-center gap-2 mt-1.5 max-w-[230px] sm:max-w-[280px]">
                                <div className="flex-1 h-1.5 rounded-full bg-zinc-200/80 dark:bg-white/[0.08] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      isCompleted ? "bg-emerald-500" : "bg-blue-500"
                                    }`}
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(5, Math.round((solvedCount / Math.max(1, totalQ)) * 100))
                                      )}%`,
                                    }}
                                  />
                                </div>
                                {savedProgressMap[chap.id]?.correct !== undefined && (
                                  <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                                    {Math.round(
                                      ((savedProgressMap[chap.id]?.correct || 0) /
                                        Math.max(1, solvedCount)) *
                                        100
                                    )}
                                    % Acc
                                  </span>
                                )}
                              </div>
                            ) : (
                              showWeightage &&
                              (w.y2026 > 0 || w.y2025 > 0) && (
                                <div className="flex md:hidden items-center gap-2 text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                                  {w.y2026 > 0 && (
                                    <span className="inline-flex items-center gap-0.5 font-semibold text-zinc-600 dark:text-zinc-300">
                                      <span>2026: {w.y2026} Qs</span>
                                      {w.trend === "UP" && (
                                        <TrendingUp className="w-2.5 h-2.5 text-emerald-500" />
                                      )}
                                      {w.trend === "DOWN" && (
                                        <TrendingDown className="w-2.5 h-2.5 text-rose-500" />
                                      )}
                                    </span>
                                  )}
                                  {w.y2025 > 0 && <span>2025: {w.y2025} Qs</span>}
                                </div>
                              )
                            )}
                          </div>
                        </div>

                        {/* Right: Year Weightage Chips + Solved Progress + Action Buttons */}
                        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                          
                          {/* Weightage Trend Chips (MARKS style - desktop only) */}
                          {showWeightage && (w.y2026 > 0 || w.y2025 > 0) && (
                            <div className="hidden md:flex items-center gap-2 text-xs font-mono">
                              {w.y2026 > 0 && (
                                <span className="flex items-center gap-0.5 text-zinc-700 dark:text-zinc-300 font-semibold bg-zinc-100 dark:bg-white/[0.05] px-2 py-0.5 rounded-md border border-zinc-200/60 dark:border-white/[0.06]">
                                  <span>2026: {w.y2026} Qs</span>
                                  {w.trend === "UP" && <TrendingUp className="w-3 h-3 text-emerald-500 inline ml-0.5" />}
                                  {w.trend === "DOWN" && <TrendingDown className="w-3 h-3 text-rose-500 inline ml-0.5" />}
                                </span>
                              )}
                              {w.y2025 > 0 && (
                                <span className="text-zinc-500 dark:text-zinc-400 hidden lg:inline">
                                  2025: {w.y2025} Qs
                                </span>
                              )}
                            </div>
                          )}

                          {/* Solved Progress Counter */}
                          <div className="flex items-center gap-1.5 justify-end text-right">
                            <span className="text-xs font-mono font-semibold text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                              {solvedCount}/{totalQ} Qs
                            </span>
                            {savedProgressMap[chap.id]?.correct !== undefined && savedProgressMap[chap.id]!.correct! > 0 && (
                              <span className="hidden xl:inline-flex text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1 py-0.2 rounded border border-emerald-500/20">
                                {savedProgressMap[chap.id]!.correct}✓
                              </span>
                            )}
                            {savedProgressMap[chap.id]?.incorrect !== undefined && savedProgressMap[chap.id]!.incorrect! > 0 && (
                              <span className="hidden xl:inline-flex text-[10px] font-mono font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-1 py-0.2 rounded border border-rose-500/20">
                                {savedProgressMap[chap.id]!.incorrect}✗
                              </span>
                            )}
                          </div>

                          {/* PDF Action - Desktop only to save mobile clutter */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDownloadModalData({
                                isOpen: true,
                                testTitle: `${chap.name} Practice`,
                                examName: targetExam || "Official Examination",
                                testUrl: `/exam?type=chapter&chapterId=${chap.id}`,
                                questionCount: totalQ,
                              });
                            }}
                            className="hidden sm:flex p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.1] border border-zinc-200 dark:border-white/[0.08] transition-colors items-center gap-1 cursor-pointer"
                            title="Save as PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-mono hidden md:inline">PDF</span>
                          </button>

                          {/* Launch Sprint / Section Action */}
                          {activeMode === "SECTIONAL" ? (
                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5">
                              <span className="hidden sm:inline">Start</span>
                              <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-600" />
                            </span>
                          ) : isCompleted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 group-hover:bg-emerald-500/20 transition-all">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              <span className="hidden sm:inline">Mastered</span>
                            </span>
                          ) : solvedCount > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(
                                  `/exam?type=chapter&chapterId=${encodeURIComponent(
                                    chap.id
                                  )}&exam=${encodeURIComponent(
                                    targetExam || ""
                                  )}&filter=unattempted&count=all`
                                );
                              }}
                              title="Resume Unattempted Questions"
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 shadow-xs group-hover:scale-[1.02] transition-all cursor-pointer"
                            >
                              <span>Resume</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : (
                            <ChevronRight className="w-4 h-4 text-zinc-300 dark:text-zinc-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

        </main>
      </div>

      {/* ── 3. DOWNLOAD PAPER MODAL ───────────────────────────────────── */}
      {downloadModalData && (
        <DownloadPaperModal
          isOpen={downloadModalData.isOpen}
          onClose={() => setDownloadModalData(null)}
          testTitle={downloadModalData.testTitle}
          examName={downloadModalData.examName}
          year={downloadModalData.year}
          shift={downloadModalData.shift}
          testUrl={downloadModalData.testUrl}
          questionCount={downloadModalData.questionCount}
        />
      )}

      {/* ── 4. CHAPTER SPRINT LAUNCHER MODAL ─────────────────────────── */}
      {sprintModalData && (
        <ChapterSprintModal
          isOpen={sprintModalData.isOpen}
          onClose={() => setSprintModalData(null)}
          chapterId={sprintModalData.chapterId}
          chapterName={sprintModalData.chapterName}
          subjectName={sprintModalData.subjectName}
          examName={sprintModalData.examName}
          totalQuestionCount={sprintModalData.totalQuestionCount}
        />
      )}
    </div>
  );
}
