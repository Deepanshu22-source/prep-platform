"use client";

import React, { useState, useEffect, useTransition, useMemo, useCallback } from "react";
import Link from "next/link";
import MathText from "@/components/MathText";
import { createClient } from "@/utils/supabase/client";
import {
  getAdminTaxonomyAction,
  getExamHierarchyAction,
  searchQuestionsAction,
  getQuestionDetailAction,
  updateLiveQuestionAction,
  deleteQuestionAction,
  createNewQuestionAction,
  detectQuestionTaxonomyAction,
  AdminQuestionItem,
  AdminQuestionFilterParams
} from "@/actions/adminQuestions";
import { QuestionType, Difficulty } from "@prisma/client";
import {
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BookOpen,
  Edit3,
  Trash2,
  Copy,
  Plus,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Image as ImageIcon,
  Check,
  X,
  FileText,
  Layers,
  Sparkles,
  HelpCircle,
  Database,
  ShieldCheck,
  ShieldAlert,
  Eye,
  SlidersHorizontal,
  ChevronDown
} from "lucide-react";

export default function AdminLiveQuestionsPortal() {
  // Mode: LIVE database vs STAGED shifts
  const [mode, setMode] = useState<"LIVE" | "STAGED">("LIVE");

  // Taxonomy & Filters
  const [taxonomy, setTaxonomy] = useState<{
    liveExams: { id: string; name: string; category: string; questionCount: number }[];
    years: number[];
    stagedShifts: any[];
    stats: { liveTotal: number; stagedTotal: number };
  }>({
    liveExams: [],
    years: [],
    stagedShifts: [],
    stats: { liveTotal: 0, stagedTotal: 0 }
  });

  const [availableSubjects, setAvailableSubjects] = useState<any[]>([]);

  // Filter States
  const [selectedExam, setSelectedExam] = useState<string>("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedChapter, setSelectedChapter] = useState<string>("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedShift, setSelectedShift] = useState<string>("");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pagination
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Questions Data
  const [questions, setQuestions] = useState<AdminQuestionItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Question Editing State
  const [editingQuestion, setEditingQuestion] = useState<AdminQuestionItem | null>(null);
  const [editDraft, setEditDraft] = useState<any | null>(null);
  const [activeEditTab, setActiveEditTab] = useState<"content" | "options" | "taxonomy" | "media" | "solution">("content");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [availableEditTaxonomy, setAvailableEditTaxonomy] = useState<any[]>([]);

  // Question Creation State
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [createDraft, setCreateDraft] = useState<any>({
    examPhaseId: "",
    subjectId: "",
    chapterId: "",
    year: new Date().getFullYear(),
    shift: "",
    type: QuestionType.MCQ,
    text: "",
    text_hi: "",
    passage: "",
    passage_hi: "",
    optA: "",
    optB: "",
    optC: "",
    optD: "",
    optE: "",
    optA_hi: "",
    optB_hi: "",
    optC_hi: "",
    optD_hi: "",
    optE_hi: "",
    correctAnswer: "A",
    idealTime: 60,
    difficulty: Difficulty.MEDIUM,
    imageUrls: []
  });
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [isDetectingTaxonomy, setIsDetectingTaxonomy] = useState<boolean>(false);

  // Image upload in modal
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Show notification with auto-dismiss
  const showToast = (type: "success" | "error" | "info", text: string) => {
    setNotification({ type, text });
    setTimeout(() => {
      setNotification((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  // 1. Initial Load of Taxonomy
  useEffect(() => {
    async function loadTaxonomy() {
      const res = await getAdminTaxonomyAction();
      if (res.success) {
        setTaxonomy({
          liveExams: res.liveExams || [],
          years: res.years || [],
          stagedShifts: res.stagedShifts || [],
          stats: res.stats || { liveTotal: 0, stagedTotal: 0 }
        });
      } else {
        showToast("error", res.error || "Failed to load taxonomy metadata.");
      }
    }
    loadTaxonomy();
  }, []);

  // 2. Cascading Subject / Chapter fetch when selectedExam changes
  useEffect(() => {
    async function loadExamHierarchy() {
      if (!selectedExam || selectedExam === "ALL") {
        setAvailableSubjects([]);
        setSelectedSubject("ALL");
        setSelectedChapter("ALL");
        return;
      }

      const res = await getExamHierarchyAction(selectedExam);
      if (res.success) {
        setAvailableSubjects(res.subjects || []);
        setSelectedSubject("ALL");
        setSelectedChapter("ALL");
      }
    }
    loadExamHierarchy();
  }, [selectedExam]);

  // Derived chapters based on selectedSubject
  const availableChapters = useMemo(() => {
    if (!selectedSubject || selectedSubject === "ALL") {
      // Flatten all chapters for selected exam
      return availableSubjects.flatMap((s) => s.chapters || []);
    }
    const subj = availableSubjects.find((s) => s.id === selectedSubject);
    return subj ? subj.chapters || [] : [];
  }, [availableSubjects, selectedSubject]);

  // 3. Search & Fetch Questions
  const executeSearch = useCallback(
    async (targetPage = 1) => {
      setIsLoading(true);
      try {
        const params: AdminQuestionFilterParams = {
          mode,
          page: targetPage,
          pageSize,
          search: searchQuery.trim() || undefined,
          examPhaseId: selectedExam !== "ALL" ? selectedExam : undefined,
          subjectId: selectedSubject !== "ALL" ? selectedSubject : undefined,
          chapterId: selectedChapter !== "ALL" ? selectedChapter : undefined,
          year: selectedYear !== "ALL" ? Number(selectedYear) : undefined,
          shift: selectedShift.trim() || undefined,
          type: selectedType !== "ALL" ? selectedType : undefined,
          difficulty: selectedDifficulty !== "ALL" ? selectedDifficulty : undefined
        };

        const res = await searchQuestionsAction(params);
        if (res.success) {
          setQuestions(res.questions);
          setTotalCount(res.totalCount);
          setTotalPages(res.totalPages || 1);
          setPage(res.currentPage);
        } else {
          showToast("error", res.error || "Failed to fetch questions.");
          setQuestions([]);
          setTotalCount(0);
          setTotalPages(1);
        }
      } catch (err: any) {
        showToast("error", err.message || "Search failed.");
      } finally {
        setIsLoading(false);
      }
    },
    [
      mode,
      pageSize,
      searchQuery,
      selectedExam,
      selectedSubject,
      selectedChapter,
      selectedYear,
      selectedShift,
      selectedType,
      selectedDifficulty
    ]
  );

  // Trigger search whenever mode or main filters change
  useEffect(() => {
    executeSearch(1);
  }, [
    mode,
    selectedExam,
    selectedSubject,
    selectedChapter,
    selectedYear,
    selectedType,
    selectedDifficulty,
    pageSize
  ]);

  // Copy ID to clipboard
  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast("info", `Copied Question UUID to clipboard.`);
  };

  // Open Question Editor
  const handleOpenEditor = async (q: AdminQuestionItem) => {
    setIsLoading(true);
    const detail = await getQuestionDetailAction(q.id, mode);
    setIsLoading(false);

    if (detail.success && detail.question) {
      setEditingQuestion(detail.question);
      setEditDraft({
        ...detail.question,
        imageUrls: detail.question.imageUrls || []
      });
      setAvailableEditTaxonomy(detail.availableTaxonomy || []);
      setActiveEditTab("content");
    } else {
      // Fallback to item from list
      setEditingQuestion(q);
      setEditDraft({
        ...q,
        imageUrls: q.imageUrls || []
      });
      setActiveEditTab("content");
    }
  };

  // Handle Save Question Changes
  const handleSaveEditor = async () => {
    if (!editDraft) return;
    setIsSaving(true);

    try {
      if (mode === "LIVE") {
        const res = await updateLiveQuestionAction(editDraft.id, {
          text: editDraft.text,
          text_hi: editDraft.text_hi,
          passage: editDraft.passage,
          passage_hi: editDraft.passage_hi,
          type: editDraft.type,
          optA: editDraft.optA,
          optB: editDraft.optB,
          optC: editDraft.optC,
          optD: editDraft.optD,
          optE: editDraft.optE,
          optA_hi: editDraft.optA_hi,
          optB_hi: editDraft.optB_hi,
          optC_hi: editDraft.optC_hi,
          optD_hi: editDraft.optD_hi,
          optE_hi: editDraft.optE_hi,
          correctAnswer: editDraft.correctAnswer,
          idealTime: Number(editDraft.idealTime) || 60,
          difficulty: editDraft.difficulty,
          imageUrls: editDraft.imageUrls || [],
          aiExplanation: editDraft.aiExplanation,
          year: Number(editDraft.year),
          shift: editDraft.shift,
          examPhaseId: editDraft.examPhaseId,
          subjectId: editDraft.subjectId,
          chapterId: editDraft.chapterId,
          sectionId: editDraft.sectionId
        });

        if (res.success && res.question) {
          // Update in local state
          setQuestions((prev) =>
            prev.map((item) => (item.id === editDraft.id ? { ...item, ...res.question } : item))
          );
          setEditingQuestion(null);
          setEditDraft(null);
          showToast("success", `Question #${editDraft.id.slice(0, 8)} successfully updated in Live PostgreSQL!`);
        } else {
          alert("Failed to save changes: " + res.error);
        }
      } else {
        // Staged question update
        const { updateStagedQuestionAction } = await import("@/actions/adminReview");
        const res = await updateStagedQuestionAction(editDraft.id, {
          text: editDraft.text,
          text_hi: editDraft.text_hi,
          passage: editDraft.passage,
          passage_hi: editDraft.passage_hi,
          optA: editDraft.optA,
          optB: editDraft.optB,
          optC: editDraft.optC,
          optD: editDraft.optD,
          optA_hi: editDraft.optA_hi,
          optB_hi: editDraft.optB_hi,
          optC_hi: editDraft.optC_hi,
          optD_hi: editDraft.optD_hi,
          correctAnswer: editDraft.correctAnswer,
          type: editDraft.type,
          subject: editDraft.subjectName || editDraft.subject,
          chapter: editDraft.chapterName || editDraft.chapter,
          section: editDraft.sectionName || editDraft.section,
          idealTime: Number(editDraft.idealTime) || 60,
          difficulty: editDraft.difficulty,
          isFlagged: false,
          flagReason: null
        });

        if (res.success) {
          setQuestions((prev) =>
            prev.map((item) => (item.id === editDraft.id ? { ...item, ...editDraft, isFlagged: false } : item))
          );
          setEditingQuestion(null);
          setEditDraft(null);
          showToast("success", `Staged Question updated successfully.`);
        } else {
          alert("Failed to save staged question: " + res.error);
        }
      }
    } catch (err: any) {
      alert("Error saving: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Question
  const handleDeleteQuestion = async (q: AdminQuestionItem) => {
    const confirmPrompt = confirm(
      `Are you sure you want to PERMANENTLY delete question ${q.id}?\n\nThis will remove it from the ${
        mode === "LIVE" ? "LIVE Production Database" : "Staged Shift"
      }.`
    );
    if (!confirmPrompt) return;

    const res = await deleteQuestionAction(q.id, mode);
    if (res.success) {
      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      showToast("success", `Question ${q.id.slice(0, 8)} deleted.`);
    } else {
      showToast("error", res.error || "Failed to delete question.");
    }
  };

  // Image Upload handler for Edit Draft
  const handleUploadImageForDraft = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingImage(true);
    try {
      const supabase = createClient();
      const newUrls: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.split(".").pop();
        const fileName = `question_${Date.now()}_${i}.${ext}`;

        const { error } = await supabase.storage.from("diagrams").upload(fileName, file);
        if (error) throw error;

        const { data: publicData } = supabase.storage.from("diagrams").getPublicUrl(fileName);
        newUrls.push(publicData.publicUrl);
      }

      setEditDraft((prev: any) => ({
        ...prev,
        imageUrls: [...(prev.imageUrls || []), ...newUrls]
      }));
      showToast("success", `Attached ${newUrls.length} diagram(s).`);
    } catch (err: any) {
      showToast("error", "Image upload failed: " + err.message);
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Create Question Submission
  const handleCreateQuestionSubmit = async () => {
    if (!createDraft.text.trim()) {
      alert("Please provide the question text.");
      return;
    }
    if (!createDraft.correctAnswer.trim()) {
      alert("Please specify the correct answer.");
      return;
    }
    if (!createDraft.examPhaseId) {
      alert("Please select a target Exam.");
      return;
    }
    if (!createDraft.subjectId) {
      alert("Please select a Subject.");
      return;
    }
    if (!createDraft.chapterId) {
      alert("Please select a Chapter.");
      return;
    }

    setIsCreating(true);
    const res = await createNewQuestionAction("LIVE", {
      ...createDraft,
      idealTime: Number(createDraft.idealTime) || 60,
      year: Number(createDraft.year) || new Date().getFullYear()
    });

    if (res.success) {
      showToast("success", `New Live Question created successfully!`);
      setShowCreateModal(false);
      // Reset draft
      setCreateDraft({
        examPhaseId: selectedExam !== "ALL" ? selectedExam : "",
        subjectId: selectedSubject !== "ALL" ? selectedSubject : "",
        chapterId: selectedChapter !== "ALL" ? selectedChapter : "",
        year: new Date().getFullYear(),
        shift: "",
        type: QuestionType.MCQ,
        text: "",
        text_hi: "",
        passage: "",
        passage_hi: "",
        optA: "",
        optB: "",
        optC: "",
        optD: "",
        optE: "",
        optA_hi: "",
        optB_hi: "",
        optC_hi: "",
        optD_hi: "",
        optE_hi: "",
        correctAnswer: "A",
        idealTime: 60,
        difficulty: Difficulty.MEDIUM,
        imageUrls: []
      });
      executeSearch(1);
    } else {
      alert("Failed to create question: " + res.error);
    }
    setIsCreating(false);
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* NOTIFICATION TOAST */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-center gap-3 transition-all animate-in slide-in-from-bottom-5 ${
            notification.type === "success"
              ? "bg-emerald-950/80 border-emerald-500/40 text-emerald-300"
              : notification.type === "error"
              ? "bg-rose-950/80 border-rose-500/40 text-rose-300"
              : "bg-indigo-950/80 border-indigo-500/40 text-indigo-300"
          }`}
        >
          {notification.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
          {notification.type === "error" && <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />}
          {notification.type === "info" && <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />}
          <span className="text-sm font-medium">{notification.text}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-2 text-zinc-400 hover:text-white text-xs font-mono"
          >
            ✕
          </button>
        </div>
      )}

      {/* TOPBAR / NAVIGATION */}
      <header className="sticky top-0 z-40 bg-[#07090E]/90 backdrop-blur-md border-b border-white/[0.08] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">Live Question Bank Editor</h1>
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Full CRUD Access
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Search, inspect, and modify any live ingested or staged question across all 263,617 records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Quick stats pills */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-zinc-400">Live Ingested:</span>
              <strong className="text-emerald-400">{taxonomy.stats.liveTotal.toLocaleString()} Qs</strong>
            </div>

            <button
              onClick={() => {
                setCreateDraft((prev: any) => ({
                  ...prev,
                  examPhaseId: selectedExam !== "ALL" ? selectedExam : taxonomy.liveExams[0]?.id || "",
                  year: selectedYear !== "ALL" ? Number(selectedYear) : new Date().getFullYear()
                }));
                setShowCreateModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>New Question</span>
            </button>

            <Link
              href="/admin/reports"
              className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-white text-xs font-semibold border border-rose-500/30 transition-all flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>QA Reports</span>
            </Link>

            <Link
              href="/admin"
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-semibold border border-white/[0.08] transition-all"
            >
              Control Room
            </Link>

            <Link
              href="/admin/review"
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-semibold border border-white/[0.08] transition-all flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Shift Staging</span>
            </Link>

            <Link
              href="/admin/syllabus"
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-semibold border border-white/[0.08] transition-all"
            >
              Syllabus
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* MODE TOGGLE & OVERVIEW BAR */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-2 rounded-2xl bg-[#0D111E] border border-white/[0.08]">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/[0.05]">
            <button
              onClick={() => {
                setMode("LIVE");
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                mode === "LIVE"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/40"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Live Production DB</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/30 font-mono">
                {taxonomy.stats.liveTotal.toLocaleString()}
              </span>
            </button>

            <button
              onClick={() => {
                setMode("STAGED");
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                mode === "STAGED"
                  ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md shadow-amber-950/40"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Staged Shift Questions</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/30 font-mono">
                {taxonomy.stats.stagedTotal.toLocaleString()}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 px-3 text-xs text-zinc-400">
            <span>Showing:</span>
            <strong className="text-white font-mono">{totalCount.toLocaleString()}</strong>
            <span>matching questions</span>
          </div>
        </div>

        {/* SEARCH & CASSCADING FILTERS TOOLBAR */}
        <div className="p-5 rounded-2xl bg-[#0D111E] border border-white/[0.08] space-y-4 shadow-xl">
          {/* Main Search Input */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") executeSearch(1);
                }}
                placeholder="Search by keywords, formula LaTeX, chapter name, or exact UUID (e.g. 'Newton' or '7c5e-...' )..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-black/50 border border-white/[0.1] text-xs text-white placeholder-zinc-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    executeSearch(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={() => executeSearch(1)}
              disabled={isLoading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Search Database</span>
            </button>
          </div>

          {/* Cascading Filter Selectors */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-2 border-t border-white/[0.05]">
            {/* Target Exam */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Target Exam
              </label>
              <select
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500"
              >
                <option value="ALL">All Exams ({taxonomy.liveExams.length})</option>
                {taxonomy.liveExams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name} ({exam.questionCount.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Subject
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                disabled={selectedExam === "ALL" && availableSubjects.length === 0}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500 disabled:opacity-40"
              >
                <option value="ALL">All Subjects</option>
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s._count?.questions || 0})
                  </option>
                ))}
              </select>
            </div>

            {/* Chapter */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Chapter
              </label>
              <select
                value={selectedChapter}
                onChange={(e) => setSelectedChapter(e.target.value)}
                disabled={availableChapters.length === 0}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500 disabled:opacity-40"
              >
                <option value="ALL">All Chapters ({availableChapters.length})</option>
                {availableChapters.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Year */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Exam Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500"
              >
                <option value="ALL">All Years</option>
                {taxonomy.years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Question Type */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Type
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500"
              >
                <option value="ALL">All Types</option>
                <option value={QuestionType.MCQ}>MCQ (Single Choice)</option>
                <option value={QuestionType.NUMERICAL}>Numerical / Integer</option>
                <option value={QuestionType.SUBJECTIVE}>Subjective / Rubric</option>
              </select>
            </div>

            {/* Difficulty */}
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Difficulty
              </label>
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-200 outline-none focus:border-indigo-500"
              >
                <option value="ALL">All Levels</option>
                <option value={Difficulty.EASY}>Easy</option>
                <option value={Difficulty.MEDIUM}>Medium</option>
                <option value={Difficulty.HARD}>Hard</option>
              </select>
            </div>
          </div>

          {/* Active Filter Pills & Reset */}
          {(selectedExam !== "ALL" ||
            selectedSubject !== "ALL" ||
            selectedChapter !== "ALL" ||
            selectedYear !== "ALL" ||
            selectedType !== "ALL" ||
            selectedDifficulty !== "ALL" ||
            searchQuery.trim()) && (
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
              <span className="text-zinc-500 text-[11px]">Active Filters:</span>
              {selectedExam !== "ALL" && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center gap-1">
                  Exam: {taxonomy.liveExams.find((e) => e.id === selectedExam)?.name}
                  <button onClick={() => setSelectedExam("ALL")}>✕</button>
                </span>
              )}
              {selectedSubject !== "ALL" && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center gap-1">
                  Subject: {availableSubjects.find((s) => s.id === selectedSubject)?.name}
                  <button onClick={() => setSelectedSubject("ALL")}>✕</button>
                </span>
              )}
              {selectedYear !== "ALL" && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center gap-1">
                  Year: {selectedYear}
                  <button onClick={() => setSelectedYear("ALL")}>✕</button>
                </span>
              )}
              {searchQuery.trim() && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center gap-1">
                  Query: "{searchQuery}"
                  <button onClick={() => setSearchQuery("")}>✕</button>
                </span>
              )}
              <button
                onClick={() => {
                  setSelectedExam("ALL");
                  setSelectedSubject("ALL");
                  setSelectedChapter("ALL");
                  setSelectedYear("ALL");
                  setSelectedShift("");
                  setSelectedType("ALL");
                  setSelectedDifficulty("ALL");
                  setSearchQuery("");
                }}
                className="text-xs text-rose-400 hover:text-rose-300 underline font-medium ml-2"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* QUESTIONS LIST */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="p-12 text-center rounded-2xl bg-[#0D111E] border border-white/[0.08] space-y-3">
              <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
              <p className="text-sm text-zinc-400">Querying live questions in PostgreSQL...</p>
            </div>
          ) : questions.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-[#0D111E] border border-white/[0.08] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto text-xl">
                🔍
              </div>
              <h3 className="text-base font-bold text-white">No questions matched your query</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Try widening your search terms or selecting "All Exams" to explore the full question archive.
              </p>
            </div>
          ) : (
            questions.map((q, idx) => (
              <div
                key={q.id}
                className="p-5 md:p-6 rounded-2xl bg-[#0D111E] border border-white/[0.08] hover:border-white/[0.15] transition-all space-y-4 group relative"
              >
                {/* Card Header & Badges */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.05]">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                      {q.examName}
                    </span>
                    <span className="font-mono text-zinc-400 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/[0.06]">
                      {q.year} {q.shift ? `• ${q.shift}` : ""}
                    </span>
                    <span className="font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      {q.subjectName}
                    </span>
                    <span className="text-zinc-400 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/[0.06]">
                      {q.chapterName}
                    </span>

                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md uppercase ${
                        q.type === QuestionType.NUMERICAL
                          ? "bg-teal-500/20 text-teal-300 border border-teal-500/30"
                          : q.type === QuestionType.SUBJECTIVE
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      }`}
                    >
                      {q.type}
                    </span>

                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md uppercase ${
                        q.difficulty === Difficulty.HARD
                          ? "bg-rose-500/20 text-rose-300"
                          : q.difficulty === Difficulty.EASY
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {q.difficulty}
                    </span>

                    <span className="text-[11px] text-zinc-500 font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {q.idealTime}s
                    </span>

                    {q.imageUrls && q.imageUrls.length > 0 && (
                      <span className="text-[11px] text-amber-300 font-mono bg-amber-500/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" />
                        {q.imageUrls.length} Diagram(s)
                      </span>
                    )}
                  </div>

                  {/* Actions Toolbar */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopyId(q.id)}
                      title="Copy Question ID (UUID)"
                      className="px-2 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 hover:text-white text-xs font-mono flex items-center gap-1 border border-white/[0.06] transition-all"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedId === q.id ? "Copied!" : q.id.slice(0, 8)}</span>
                    </button>

                    <button
                      onClick={() => handleOpenEditor(q)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/30 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Question</span>
                    </button>

                    <button
                      onClick={() => handleDeleteQuestion(q)}
                      className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all"
                      title="Delete question permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Question Body */}
                <div className="space-y-3">
                  {/* Passage if present */}
                  {q.passage && (
                    <div className="p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-500/20 text-zinc-300 text-xs italic space-y-1">
                      <div className="text-[10px] uppercase font-mono font-bold text-indigo-400">
                        Context Passage
                      </div>
                      <MathText content={q.passage} imageUrls={[]} />
                      {q.passage_hi && (
                        <div className="pt-2 mt-2 border-t border-indigo-500/10 font-hindi text-zinc-400">
                          <MathText content={q.passage_hi} imageUrls={[]} />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Question Text (EN) */}
                  <div className="text-zinc-100 text-sm md:text-base leading-relaxed">
                    <MathText content={q.text} imageUrls={q.imageUrls} />
                  </div>

                  {/* Question Text (HI) */}
                  {q.text_hi && (
                    <div className="pt-2 border-t border-white/[0.05] text-zinc-300 text-sm font-hindi leading-relaxed">
                      <MathText content={q.text_hi} imageUrls={[]} />
                    </div>
                  )}

                  {/* Diagram Previews */}
                  {q.imageUrls && q.imageUrls.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-2">
                      {q.imageUrls.map((url, i) => (
                        <div
                          key={i}
                          onClick={() => setPreviewImage(url)}
                          className="relative group/img cursor-pointer rounded-xl overflow-hidden border border-white/[0.1] bg-white max-h-32 p-1"
                        >
                          <img src={url} alt={`Diagram ${i + 1}`} className="max-h-28 object-contain" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold">
                            <Eye className="w-4 h-4 mr-1" /> Expand
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Options Display */}
                  {q.type === QuestionType.NUMERICAL ? (
                    <div className="p-3.5 rounded-xl bg-teal-950/20 border border-teal-500/30 flex items-center justify-between text-xs">
                      <span className="font-mono text-teal-300 uppercase tracking-wider font-semibold">
                        Official Numerical Integer Value:
                      </span>
                      <span className="font-mono font-bold text-base text-teal-400 bg-teal-500/10 px-3 py-1 rounded-lg border border-teal-500/30">
                        {q.correctAnswer}
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {[
                        { label: "A", val: q.optA, valHi: q.optA_hi },
                        { label: "B", val: q.optB, valHi: q.optB_hi },
                        { label: "C", val: q.optC, valHi: q.optC_hi },
                        { label: "D", val: q.optD, valHi: q.optD_hi },
                        ...(q.optE ? [{ label: "E", val: q.optE, valHi: q.optE_hi }] : [])
                      ].map((opt) => {
                        const isCorrect =
                          q.correctAnswer === opt.label ||
                          (q.correctAnswer && opt.val && q.correctAnswer.trim() === opt.val.trim());

                        return (
                          <div
                            key={opt.label}
                            className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 transition-all ${
                              isCorrect
                                ? "bg-emerald-950/30 border-emerald-500/50 text-emerald-200 shadow-sm shadow-emerald-950/30"
                                : "bg-black/30 border-white/[0.06] text-zinc-300"
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center font-mono font-bold text-[11px] shrink-0 ${
                                isCorrect
                                  ? "bg-emerald-500 text-black"
                                  : "bg-white/[0.08] text-zinc-400"
                              }`}
                            >
                              {opt.label}
                            </span>
                            <div className="flex-1 min-w-0">
                              <MathText content={opt.val || "(Empty)"} imageUrls={[]} />
                              {opt.valHi && (
                                <div className="mt-1 font-hindi text-zinc-400 text-[11px]">
                                  <MathText content={opt.valHi} imageUrls={[]} />
                                </div>
                              )}
                            </div>
                            {isCorrect && (
                              <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest shrink-0">
                                ✓ Correct
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* PAGINATION TOOLBAR */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[#0D111E] border border-white/[0.08]">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="py-1 px-2 rounded-lg bg-black/60 border border-white/[0.1] text-xs text-white outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
            <span className="ml-3">
              Page <strong className="text-white">{page}</strong> of{" "}
              <strong className="text-white">{totalPages}</strong> ({totalCount.toLocaleString()} items)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => executeSearch(1)}
              disabled={page <= 1 || isLoading}
              className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 disabled:hover:bg-white/[0.04] border border-white/[0.06] transition-all"
              title="First Page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => executeSearch(page - 1)}
              disabled={page <= 1 || isLoading}
              className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 disabled:hover:bg-white/[0.04] border border-white/[0.06] text-xs font-semibold transition-all flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="px-3 py-1.5 text-xs font-mono font-bold bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 rounded-xl">
              {page}
            </span>

            <button
              onClick={() => executeSearch(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 disabled:hover:bg-white/[0.04] border border-white/[0.06] text-xs font-semibold transition-all flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => executeSearch(totalPages)}
              disabled={page >= totalPages || isLoading}
              className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 disabled:hover:bg-white/[0.04] border border-white/[0.06] transition-all"
              title="Last Page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* ========================================================
          FULL EDITING MODAL / DRAWER
      ======================================================== */}
      {editingQuestion && editDraft && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0D111E] border border-white/[0.15] rounded-3xl w-full max-w-5xl p-6 md:p-8 space-y-6 shadow-2xl my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <span>Edit Question</span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/[0.08] text-zinc-300">
                      {editDraft.id}
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Modifying {mode === "LIVE" ? "Production Live Record" : "Staged Question"} •{" "}
                    {editDraft.examName} ({editDraft.year})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingQuestion(null);
                    setEditDraft(null);
                  }}
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white flex items-center justify-center text-sm"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2 shrink-0 overflow-x-auto">
              {[
                { id: "content", label: "Question & Passage", icon: FileText },
                { id: "options", label: "Options & Answer", icon: CheckCircle2 },
                { id: "taxonomy", label: "Exam & Taxonomy", icon: Layers },
                { id: "media", label: `Diagrams (${editDraft.imageUrls?.length || 0})`, icon: ImageIcon },
                { id: "solution", label: "AI Explanation", icon: Sparkles }
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeEditTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveEditTab(tab.id as any)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 ${
                      isActive
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Body / Tab Content */}
            <div className="flex-1 overflow-y-auto space-y-6 pr-2">
              {/* TAB 1: QUESTION & PASSAGE */}
              {activeEditTab === "content" && (
                <div className="space-y-5">
                  {/* Question Text (EN) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-mono uppercase tracking-wider text-zinc-300 font-bold">
                        Question Text (English) * <span className="text-zinc-500 font-normal">(LaTeX formulas wrap in $...$)</span>
                      </label>
                    </div>
                    <textarea
                      rows={4}
                      value={editDraft.text || ""}
                      onChange={(e) => setEditDraft({ ...editDraft, text: e.target.value })}
                      placeholder="Enter question text with LaTeX formulas, e.g. An object travels with $v = u + at$..."
                      className="w-full p-3.5 rounded-xl bg-black/60 border border-white/[0.12] text-sm text-white font-mono outline-none focus:border-indigo-500 leading-relaxed"
                    />
                  </div>

                  {/* Live Render Preview */}
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      Live KaTeX Preview (English)
                    </div>
                    <div className="text-white text-base">
                      <MathText content={editDraft.text || ""} imageUrls={editDraft.imageUrls || []} />
                    </div>
                  </div>

                  {/* Question Text (Hindi) */}
                  <div className="space-y-2">
                    <label className="text-xs font-mono uppercase tracking-wider text-zinc-300 font-bold">
                      Question Text (Hindi) <span className="text-zinc-500 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={editDraft.text_hi || ""}
                      onChange={(e) => setEditDraft({ ...editDraft, text_hi: e.target.value })}
                      placeholder="हिंदी प्रश्न सामग्री..."
                      className="w-full p-3.5 rounded-xl bg-black/60 border border-white/[0.12] text-sm text-white font-hindi outline-none focus:border-indigo-500 leading-relaxed"
                    />
                  </div>

                  {/* Passage / Reading Comprehension */}
                  <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-500/20 space-y-4">
                    <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                      Passage / Comprehension Context (Optional)
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Passage (English)</label>
                      <textarea
                        rows={3}
                        value={editDraft.passage || ""}
                        onChange={(e) => setEditDraft({ ...editDraft, passage: e.target.value })}
                        placeholder="Context passage text (for RC, Case Study, or Comprehension)..."
                        className="w-full p-3 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white outline-none focus:border-indigo-500 font-serif"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Passage (Hindi)</label>
                      <textarea
                        rows={2}
                        value={editDraft.passage_hi || ""}
                        onChange={(e) => setEditDraft({ ...editDraft, passage_hi: e.target.value })}
                        placeholder="हिंदी गद्यांश..."
                        className="w-full p-3 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white outline-none focus:border-indigo-500 font-hindi"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: OPTIONS & ANSWER */}
              {activeEditTab === "options" && (
                <div className="space-y-6">
                  {/* Type Selector */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        Question Format
                      </label>
                      <select
                        value={editDraft.type}
                        onChange={(e) => setEditDraft({ ...editDraft, type: e.target.value as QuestionType })}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white font-semibold outline-none focus:border-indigo-500"
                      >
                        <option value={QuestionType.MCQ}>Standard MCQ (Options A, B, C, D)</option>
                        <option value={QuestionType.NUMERICAL}>Numerical / Integer (Candidate Enters Number)</option>
                        <option value={QuestionType.SUBJECTIVE}>Subjective / Descriptive Rubric</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        Official Correct Answer Key *
                      </label>
                      <input
                        type="text"
                        value={editDraft.correctAnswer || ""}
                        onChange={(e) => setEditDraft({ ...editDraft, correctAnswer: e.target.value })}
                        placeholder="e.g. A, B, C, D or exact numerical number"
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs font-mono font-bold text-emerald-400 outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {/* NUMERICAL FORMAT */}
                  {editDraft.type === QuestionType.NUMERICAL ? (
                    <div className="p-5 rounded-2xl bg-teal-950/20 border border-teal-500/30 space-y-3">
                      <div className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                        🔢 Numerical Value Setting
                      </div>
                      <p className="text-xs text-zinc-400">
                        Numerical questions do not present multiple-choice bubbles to the student. Enter the official value (e.g. 24, 3.14, or -5).
                      </p>
                      <div className="max-w-xs">
                        <label className="block text-[11px] font-mono text-zinc-400 mb-1">Expected Value</label>
                        <input
                          type="text"
                          value={editDraft.correctAnswer || ""}
                          onChange={(e) => setEditDraft({ ...editDraft, correctAnswer: e.target.value })}
                          className="w-full p-3 rounded-xl bg-black/70 border border-teal-500/50 text-xl font-mono font-bold text-teal-300 outline-none"
                          placeholder="24"
                        />
                      </div>
                    </div>
                  ) : (
                    /* MCQ OPTIONS FORMAT */
                    <div className="space-y-4">
                      <div className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                        <span>Options A, B, C, D, E</span>
                        <span className="text-zinc-500">Select the radio button to set correct answer</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {["A", "B", "C", "D", "E"].map((opt) => {
                          const isCorrect =
                            editDraft.correctAnswer === opt ||
                            (editDraft.correctAnswer &&
                              editDraft[`opt${opt}`] &&
                              editDraft.correctAnswer.trim() === editDraft[`opt${opt}`].trim());

                          return (
                            <div
                              key={opt}
                              className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                                isCorrect
                                  ? "bg-emerald-950/20 border-emerald-500/50"
                                  : "bg-black/40 border-white/[0.08]"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-bold text-xs text-zinc-300">
                                  Option {opt}
                                </span>
                                <label className="flex items-center gap-1.5 text-xs text-emerald-400 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="correctOptionSelect"
                                    checked={isCorrect}
                                    onChange={() => setEditDraft({ ...editDraft, correctAnswer: opt })}
                                    className="accent-emerald-500"
                                  />
                                  <span>Mark Correct</span>
                                </label>
                              </div>

                              <input
                                type="text"
                                value={editDraft[`opt${opt}`] || ""}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, [`opt${opt}`]: e.target.value })
                                }
                                placeholder={`English Option ${opt} text or formula...`}
                                className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white outline-none focus:border-indigo-500"
                              />

                              <input
                                type="text"
                                value={editDraft[`opt${opt}_hi`] || ""}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, [`opt${opt}_hi`]: e.target.value })
                                }
                                placeholder={`Hindi Option ${opt} (Optional)...`}
                                className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-zinc-300 font-hindi outline-none focus:border-indigo-500"
                              />

                              {/* Mini math preview for option */}
                              {editDraft[`opt${opt}`] && (
                                <div className="text-[11px] text-zinc-400 pt-1 border-t border-white/[0.04]">
                                  <MathText content={editDraft[`opt${opt}`]} imageUrls={[]} />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: TAXONOMY & METADATA */}
              {activeEditTab === "taxonomy" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Target Exam */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Exam Phase
                      </label>
                      <select
                        value={editDraft.examPhaseId || ""}
                        onChange={async (e) => {
                          const newExamId = e.target.value;
                          setEditDraft({ ...editDraft, examPhaseId: newExamId });
                          const res = await getExamHierarchyAction(newExamId);
                          if (res.success) {
                            setAvailableEditTaxonomy(res.subjects || []);
                          }
                        }}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500 font-medium"
                      >
                        {taxonomy.liveExams.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Subject */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Subject
                      </label>
                      {availableEditTaxonomy.length > 0 ? (
                        <select
                          value={editDraft.subjectId || ""}
                          onChange={(e) => setEditDraft({ ...editDraft, subjectId: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                        >
                          <option value="">Select Subject</option>
                          {availableEditTaxonomy.map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={editDraft.subjectName || editDraft.subject || ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, subjectName: e.target.value, subject: e.target.value })
                          }
                          className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                          placeholder="e.g. Physics"
                        />
                      )}
                    </div>

                    {/* Chapter */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Chapter
                      </label>
                      {availableEditTaxonomy.length > 0 ? (
                        <select
                          value={editDraft.chapterId || ""}
                          onChange={(e) => setEditDraft({ ...editDraft, chapterId: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                        >
                          <option value="">Select Chapter</option>
                          {availableEditTaxonomy
                            .flatMap((s: any) => s.chapters || [])
                            .map((c: any) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={editDraft.chapterName || editDraft.chapter || ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, chapterName: e.target.value, chapter: e.target.value })
                          }
                          className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                          placeholder="e.g. Work, Energy & Power"
                        />
                      )}
                    </div>

                    {/* Exam Year */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Exam Year
                      </label>
                      <input
                        type="number"
                        value={editDraft.year || ""}
                        onChange={(e) => setEditDraft({ ...editDraft, year: Number(e.target.value) })}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white font-mono outline-none focus:border-indigo-500"
                      />
                    </div>

                    {/* Shift */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Shift / Sitting
                      </label>
                      <input
                        type="text"
                        value={editDraft.shift || ""}
                        onChange={(e) => setEditDraft({ ...editDraft, shift: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                        placeholder="e.g. Shift 1, Jan 27 Evening"
                      />
                    </div>

                    {/* Ideal Time (Seconds) */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Ideal Time (Seconds)
                      </label>
                      <input
                        type="number"
                        value={editDraft.idealTime || 60}
                        onChange={(e) => setEditDraft({ ...editDraft, idealTime: Number(e.target.value) })}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white font-mono outline-none focus:border-indigo-500"
                      />
                    </div>

                    {/* Difficulty */}
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
                        Difficulty Level
                      </label>
                      <select
                        value={editDraft.difficulty || Difficulty.MEDIUM}
                        onChange={(e) => setEditDraft({ ...editDraft, difficulty: e.target.value as Difficulty })}
                        className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.12] text-xs text-white outline-none focus:border-indigo-500"
                      >
                        <option value={Difficulty.EASY}>EASY</option>
                        <option value={Difficulty.MEDIUM}>MEDIUM</option>
                        <option value={Difficulty.HARD}>HARD</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: DIAGRAMS & MEDIA */}
              {activeEditTab === "media" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white">Attached Question Diagrams</h4>
                      <p className="text-xs text-zinc-400">
                        Include diagrams for geometry, circuit schematics, physics experiments, and graphs.
                      </p>
                    </div>

                    <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{isUploadingImage ? "Uploading..." : "Upload Diagram"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleUploadImageForDraft}
                        disabled={isUploadingImage}
                      />
                    </label>
                  </div>

                  {/* Add URL Manually */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/[0.08] flex gap-2">
                    <input
                      type="text"
                      id="manualImageUrlInput"
                      placeholder="Or paste external diagram image URL (https://...)"
                      className="flex-1 p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white outline-none focus:border-indigo-500 font-mono"
                    />
                    <button
                      onClick={() => {
                        const input = document.getElementById("manualImageUrlInput") as HTMLInputElement;
                        if (input && input.value.trim()) {
                          setEditDraft({
                            ...editDraft,
                            imageUrls: [...(editDraft.imageUrls || []), input.value.trim()]
                          });
                          input.value = "";
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs font-bold"
                    >
                      Add URL
                    </button>
                  </div>

                  {/* Grid of Attached Images */}
                  {editDraft.imageUrls && editDraft.imageUrls.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {editDraft.imageUrls.map((url: string, i: number) => (
                        <div
                          key={i}
                          className="relative rounded-2xl bg-white p-2 border border-white/[0.1] shadow-lg group/img"
                        >
                          <img
                            src={url}
                            alt={`Diagram ${i + 1}`}
                            className="max-h-40 w-full object-contain mx-auto"
                          />
                          <div className="mt-2 text-[11px] font-mono text-zinc-600 truncate px-1">
                            Placeholder: <code className="bg-zinc-200 px-1 rounded">[IMAGE_{i + 1}]</code>
                          </div>
                          <button
                            onClick={() => {
                              const filtered = editDraft.imageUrls.filter((_: any, idx: number) => idx !== i);
                              setEditDraft({ ...editDraft, imageUrls: filtered });
                            }}
                            className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-xs shadow-md hover:bg-rose-500"
                            title="Remove diagram"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-zinc-500 text-xs font-mono border-2 border-dashed border-white/[0.08] rounded-2xl">
                      No diagrams currently attached to this question.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: AI EXPLANATION */}
              {activeEditTab === "solution" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-zinc-300 font-bold mb-1">
                      Official Step-by-Step AI Explanation & Solution
                    </label>
                    <p className="text-xs text-zinc-400 mb-2">
                      Rendered to students after submission or when reviewing their errors.
                    </p>
                    <textarea
                      rows={8}
                      value={
                        typeof editDraft.aiExplanation === "string"
                          ? editDraft.aiExplanation
                          : editDraft.aiExplanation
                          ? JSON.stringify(editDraft.aiExplanation, null, 2)
                          : ""
                      }
                      onChange={(e) => setEditDraft({ ...editDraft, aiExplanation: e.target.value })}
                      placeholder="Step 1: Identify given quantities... Step 2: Apply conservation of momentum..."
                      className="w-full p-3.5 rounded-xl bg-black/60 border border-white/[0.12] text-sm text-white font-mono outline-none focus:border-indigo-500 leading-relaxed"
                    />
                  </div>

                  {editDraft.aiExplanation && (
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                        Explanation Preview
                      </div>
                      <div className="text-zinc-200 text-sm">
                        <MathText
                          content={
                            typeof editDraft.aiExplanation === "string"
                              ? editDraft.aiExplanation
                              : JSON.stringify(editDraft.aiExplanation)
                          }
                          imageUrls={[]}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer / Save Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-white/[0.08] shrink-0">
              <span className="text-xs text-zinc-500 font-mono">
                Changes will immediately reflect in CBT Simulator & Chapter Drill
              </span>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setEditingQuestion(null);
                    setEditDraft(null);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>

                <button
                  onClick={handleSaveEditor}
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSaving ? "Persisting Changes..." : "Save & Push Live"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          CREATE NEW QUESTION MODAL
      ======================================================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0D111E] border border-white/[0.15] rounded-3xl w-full max-w-3xl p-6 md:p-8 space-y-6 shadow-2xl my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Create New Live Question</h3>
                  <p className="text-xs text-zinc-400">Insert directly into PostgreSQL production bank</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Target Exam *</label>
                  <select
                    value={createDraft.examPhaseId}
                    onChange={async (e) => {
                      const id = e.target.value;
                      setCreateDraft({ ...createDraft, examPhaseId: id });
                      const res = await getExamHierarchyAction(id);
                      if (res.success && res.subjects.length > 0) {
                        setAvailableSubjects(res.subjects);
                        setCreateDraft((prev: any) => ({
                          ...prev,
                          examPhaseId: id,
                          subjectId: res.subjects[0]?.id || "",
                          chapterId: res.subjects[0]?.chapters[0]?.id || ""
                        }));
                      }
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white"
                  >
                    <option value="">Select Exam</option>
                    {taxonomy.liveExams.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Subject *</label>
                  <select
                    value={createDraft.subjectId}
                    onChange={(e) => {
                      const subjId = e.target.value;
                      const subj = availableSubjects.find((s) => s.id === subjId);
                      setCreateDraft({
                        ...createDraft,
                        subjectId: subjId,
                        chapterId: subj?.chapters[0]?.id || ""
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white"
                  >
                    <option value="">Select Subject</option>
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-mono uppercase text-zinc-400">Chapter *</label>
                    <button
                      type="button"
                      disabled={isDetectingTaxonomy || !createDraft.examPhaseId || !createDraft.text?.trim()}
                      onClick={async () => {
                        setIsDetectingTaxonomy(true);
                        const res = await detectQuestionTaxonomyAction({
                          examPhaseId: createDraft.examPhaseId,
                          text: createDraft.text,
                          passage: createDraft.passage,
                          optA: createDraft.optA,
                          optB: createDraft.optB,
                          optC: createDraft.optC,
                          optD: createDraft.optD,
                        });
                        setIsDetectingTaxonomy(false);
                        if (res.success && res.subjectId && res.chapterId) {
                          setCreateDraft((prev: any) => ({
                            ...prev,
                            subjectId: res.subjectId,
                            chapterId: res.chapterId,
                          }));
                          showToast("success", `Auto-detected: ${res.subjectName} → ${res.chapterName}`);
                        } else {
                          showToast("error", res.error || "Could not auto-detect chapter");
                        }
                      }}
                      className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 disabled:opacity-40 transition-opacity"
                    >
                      {isDetectingTaxonomy ? "Detecting..." : "✨ Auto-Detect (AI)"}
                    </button>
                  </div>
                  <select
                    value={createDraft.chapterId}
                    onChange={(e) => setCreateDraft({ ...createDraft, chapterId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-black/60 border border-white/[0.1] text-xs text-white"
                  >
                    <option value="">Select Chapter</option>
                    {availableChapters.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Question Text (LaTeX formulas with $...$) *</label>
                <textarea
                  rows={3}
                  value={createDraft.text}
                  onChange={(e) => setCreateDraft({ ...createDraft, text: e.target.value })}
                  placeholder="Enter question text..."
                  className="w-full p-3 rounded-xl bg-black/60 border border-white/[0.1] text-sm text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {["A", "B", "C", "D"].map((opt) => (
                  <div key={opt} className="p-3 rounded-xl bg-black/40 border border-white/[0.08] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-zinc-400">Option {opt}</span>
                      <label className="text-xs text-emerald-400 flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="createCorrectAnswerRadio"
                          checked={createDraft.correctAnswer === opt}
                          onChange={() => setCreateDraft({ ...createDraft, correctAnswer: opt })}
                        />
                        <span>Correct</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={createDraft[`opt${opt}`]}
                      onChange={(e) => setCreateDraft({ ...createDraft, [`opt${opt}`]: e.target.value })}
                      className="w-full p-2 rounded-lg bg-black/60 border border-white/[0.1] text-xs text-white"
                      placeholder={`Option ${opt} text`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateQuestionSubmit}
                disabled={isCreating}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg transition-all flex items-center gap-2"
              >
                <span>{isCreating ? "Saving to DB..." : "Create Live Question"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          IMAGE EXPAND LIGHTBOX
      ======================================================== */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-white p-4 rounded-3xl shadow-2xl">
            <img src={previewImage} alt="Diagram preview" className="max-h-[80vh] object-contain mx-auto" />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center font-bold text-sm hover:bg-black"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
