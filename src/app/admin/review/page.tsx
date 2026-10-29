"use client";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import Link from "next/link";
import MathText from "@/components/MathText";
import {
  getStagedShiftsAction,
  getStagedShiftDetailsAction,
  updateStagedQuestionAction,
  toggleFlagStagedQuestionAction,
  deleteStagedQuestionAction,
  publishStagedShiftAction,
  deleteStagedShiftAction,
  getDetectedShiftFilesAction,
  ingestShiftBatchAction,
  StagedShiftSummary,
} from "@/actions/adminReview";
import { QuestionType, Difficulty } from "@prisma/client";

export default function AdminShiftReviewPortal() {
  const [shifts, setShifts] = useState<StagedShiftSummary[]>([]);
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [activeShift, setActiveShift] = useState<any | null>(null);
  const [isLoadingShifts, setIsLoadingShifts] = useState(true);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Filters
  const [filterType, setFilterType] = useState<"ALL" | "FLAGGED" | "NUMERICAL" | "MCQ">("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Editing state
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [editDraft, setEditDraft] = useState<any | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Publishing state
  const [isPublishing, setIsPublishing] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishResult, setPublishResult] = useState<{ examName: string; shiftName: string; count: number } | null>(null);

  // Local JSON Shift Batch Ingestion Modal State
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [detectedYearGroups, setDetectedYearGroups] = useState<any[]>([]);
  const [totalDetectedFiles, setTotalDetectedFiles] = useState(0);
  const [isLoadingDetected, setIsLoadingDetected] = useState(false);
  const [selectedIngestYear, setSelectedIngestYear] = useState<number | null>(null);
  const [isBatchIngesting, setIsBatchIngesting] = useState(false);
  const [batchProgressMsg, setBatchProgressMsg] = useState<string>("");
  const [batchResult, setBatchResult] = useState<any | null>(null);

  const [isPending, startTransition] = useTransition();

  // Load shifts on mount
  useEffect(() => {
    loadShifts();
  }, []);

  const loadShifts = async () => {
    setIsLoadingShifts(true);
    const res = await getStagedShiftsAction();
    if (res.success && res.shifts.length > 0) {
      setShifts(res.shifts);
      // Auto select first shift or maintain selection
      const targetId = selectedShiftId && res.shifts.some((s) => s.id === selectedShiftId)
        ? selectedShiftId
        : res.shifts[0].id;
      setSelectedShiftId(targetId);
      loadShiftDetails(targetId);
    } else {
      setShifts([]);
      setActiveShift(null);
    }
    setIsLoadingShifts(false);
  };

  const loadShiftDetails = async (shiftId: string) => {
    setIsLoadingDetails(true);
    const res = await getStagedShiftDetailsAction(shiftId);
    if (res.success && res.shift) {
      setActiveShift(res.shift);
    } else {
      setStatusMsg({ type: "error", text: res.error || "Failed to load shift details." });
    }
    setIsLoadingDetails(false);
  };

  const handleSelectShift = (id: string) => {
    setSelectedShiftId(id);
    loadShiftDetails(id);
    setFilterType("ALL");
    setSelectedSubject("ALL");
    setSearchQuery("");
  };

  // Subjects in active shift
  const availableSubjects = useMemo(() => {
    if (!activeShift?.questions) return [];
    const set = new Set<string>();
    activeShift.questions.forEach((q: any) => {
      if (q.subject) set.add(q.subject);
    });
    return Array.from(set).sort();
  }, [activeShift]);

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    if (!activeShift?.questions) return [];
    return activeShift.questions.filter((q: any) => {
      // Type / Flag filter
      if (filterType === "FLAGGED" && !q.isFlagged) return false;
      if (filterType === "NUMERICAL" && q.type !== QuestionType.NUMERICAL) return false;
      if (filterType === "MCQ" && q.type !== QuestionType.MCQ) return false;

      // Subject filter
      if (selectedSubject !== "ALL" && q.subject !== selectedSubject) return false;

      // Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesText = q.text?.toLowerCase().includes(query);
        const matchesChapter = q.chapter?.toLowerCase().includes(query);
        const matchesNumber = q.questionNumber?.toString().includes(query);
        if (!matchesText && !matchesChapter && !matchesNumber) return false;
      }

      return true;
    });
  }, [activeShift, filterType, selectedSubject, searchQuery]);

  // Handle Flag Toggle
  const handleToggleFlag = async (q: any) => {
    const nextFlag = !q.isFlagged;
    const reason = nextFlag ? prompt("Reason for flagging this question:", q.flagReason || "Verify LaTeX / Options") : undefined;
    if (nextFlag && reason === null) return; // User cancelled prompt

    const res = await toggleFlagStagedQuestionAction(q.id, nextFlag, reason || undefined);
    if (res.success) {
      setActiveShift((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          questions: prev.questions.map((item: any) =>
            item.id === q.id ? { ...item, isFlagged: nextFlag, flagReason: reason || null } : item
          ),
        };
      });
      // Update badge in shifts list
      setShifts((prev) =>
        prev.map((s) =>
          s.id === activeShift.id
            ? { ...s, flaggedCount: s.flaggedCount + (nextFlag ? 1 : -1) }
            : s
        )
      );
    }
  };

  // Handle Delete Question
  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm("Are you sure you want to permanently delete this question from the staged shift?")) return;
    const res = await deleteStagedQuestionAction(questionId);
    if (res.success) {
      setActiveShift((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          questions: prev.questions.filter((item: any) => item.id !== questionId),
        };
      });
      setStatusMsg({ type: "success", text: "Question removed from staging." });
    }
  };

  // Open Edit Modal
  const openEditor = (q: any) => {
    setEditingQuestion(q);
    setEditDraft({ ...q });
  };

  // Save Edit
  const saveEditorChanges = async () => {
    if (!editDraft) return;
    setIsSavingEdit(true);

    const res = await updateStagedQuestionAction(editDraft.id, {
      text: editDraft.text,
      text_hi: editDraft.text_hi,
      passage: editDraft.passage,
      passage_hi: editDraft.passage_hi,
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
      type: editDraft.type,
      subject: editDraft.subject,
      chapter: editDraft.chapter,
      section: editDraft.section,
      idealTime: parseInt(editDraft.idealTime) || 60,
      difficulty: editDraft.difficulty,
      isFlagged: false, // Clear flag upon manual correction
      flagReason: null,
    });

    if (res.success) {
      setActiveShift((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          questions: prev.questions.map((item: any) =>
            item.id === editDraft.id ? { ...editDraft, isFlagged: false, flagReason: null } : item
          ),
        };
      });
      setEditingQuestion(null);
      setEditDraft(null);
      setStatusMsg({ type: "success", text: "Question updated successfully!" });
    } else {
      alert("Failed to save changes: " + res.error);
    }
    setIsSavingEdit(false);
  };

  // Handle Publish
  const handleConfirmPublish = async () => {
    if (!activeShift) return;
    setIsPublishing(true);

    const res = await publishStagedShiftAction(activeShift.id);
    if (res.success) {
      setPublishResult({
        examName: res.examName || activeShift.examName,
        shiftName: res.shiftName || activeShift.shiftName,
        count: res.publishedCount || activeShift.questions.length,
      });
      setShowPublishModal(false);
      // Reload shift info to show PUBLISHED status
      await loadShifts();
    } else {
      alert("Failed to publish shift: " + res.error);
    }
    setIsPublishing(false);
  };

  // Handle Delete Shift
  const handleDeleteShift = async () => {
    if (!activeShift) return;
    if (!confirm(`Are you sure you want to delete "${activeShift.examName} - ${activeShift.shiftName}" and all ${activeShift.questions.length} questions? This cannot be undone.`)) return;

    const res = await deleteStagedShiftAction(activeShift.id);
    if (res.success) {
      setStatusMsg({ type: "success", text: "Staged shift deleted." });
      await loadShifts();
    }
  };

  // Local Shift Batch Ingestion
  const openBatchModal = async () => {
    setShowBatchModal(true);
    setIsLoadingDetected(true);
    setBatchResult(null);
    setBatchProgressMsg("");
    const res = await getDetectedShiftFilesAction();
    if (res.success) {
      setDetectedYearGroups(res.yearGroups);
      setTotalDetectedFiles(res.totalFiles);
      if (res.yearGroups.length > 0) {
        setSelectedIngestYear(res.yearGroups[0].year);
      }
    } else {
      alert("Failed to scan shift files: " + res.error);
    }
    setIsLoadingDetected(false);
  };

  const handleTriggerBatchIngestion = async (dryRun = false) => {
    if (!selectedIngestYear) return;
    setIsBatchIngesting(true);
    setBatchProgressMsg(dryRun ? `Testing dry-run validation for ${selectedIngestYear}...` : `Ingesting ${selectedIngestYear} shifts into live database...`);
    const res = await ingestShiftBatchAction({ year: selectedIngestYear, dryRun });
    if (res.success) {
      setBatchResult(res);
      await loadShifts();
      setStatusMsg({
        type: "success",
        text: dryRun
          ? `Dry-run completed: Verified ${res.totalShifts} shifts (${res.totalQuestions} Qs) with 0 errors!`
          : `Successfully ingested ${res.totalShifts} shifts (${res.totalQuestions} questions) for ${selectedIngestYear}!`,
      });
    } else {
      alert("Batch Ingestion error: " + res.error);
    }
    setIsBatchIngesting(false);
  };

  const currentSummary = shifts.find((s) => s.id === selectedShiftId);

  return (
    <div className="min-h-screen bg-[#06080F] text-zinc-100 p-4 md:p-8 font-sans selection:bg-indigo-500/30">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* TOP BREADCRUMB & HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 uppercase tracking-widest mb-1.5">
              <Link href="/admin" className="hover:text-white transition-colors">CEO Control Room</Link>
              <span>/</span>
              <span className="text-emerald-400">Human-In-The-Loop Staging</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <span>🛡️</span> Official Shift Staging & Review Portal
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Deterministic verification gate: Inspect official options, integer numerical inputs, and LaTeX math before pushing to live students.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/questions"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-xs font-bold text-white transition-all flex items-center gap-1.5 shadow-md shadow-indigo-950/30 ring-2 ring-indigo-400/30"
            >
              <span>📝 Live Qs Editor (244k)</span>
            </Link>
            <button
              onClick={openBatchModal}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/40 text-xs font-bold text-amber-300 transition-all flex items-center gap-1.5 shadow-md shadow-amber-950/20"
            >
              <span>⚡</span> Ingest Past Shifts (201 Shifts)
            </button>
            <Link
              href="/admin"
              className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-zinc-300 transition-all"
            >
              ← Back to Uploads
            </Link>
            <Link
              href="/library"
              className="px-4 py-2 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-xs font-semibold text-indigo-200 transition-all flex items-center gap-1.5"
            >
              <span>🏛️ Student Library</span>
            </Link>
            <Link
              href="/practice/custom"
              className="px-4 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-xs font-semibold text-purple-200 transition-all flex items-center gap-1.5"
            >
              <span>⚡ PYQ Builder</span>
            </Link>
          </div>
        </div>

        {/* STATUS ALERT NOTIFICATION */}
        {statusMsg && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between text-sm transition-all ${
              statusMsg.type === "success"
                ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                : statusMsg.type === "error"
                ? "bg-red-950/40 border-red-500/40 text-red-300"
                : "bg-blue-950/40 border-blue-500/40 text-blue-300"
            }`}
          >
            <span>{statusMsg.text}</span>
            <button onClick={() => setStatusMsg(null)} className="text-xs opacity-75 hover:opacity-100">✕</button>
          </div>
        )}

        {/* SUCCESSFUL PUBLISH BANNER */}
        {publishResult && (
          <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-950/70 to-teal-950/50 border border-emerald-500/40 shadow-xl space-y-3">
            <div className="flex items-center gap-3 text-emerald-400 font-bold text-lg">
              <span>🚀</span>
              <span>Official Shift Published to Live Production!</span>
            </div>
            <p className="text-sm text-zinc-300">
              Successfully ingested <strong className="text-white font-mono">{publishResult.count} authentic questions</strong> from{" "}
              <strong className="text-white">{publishResult.examName}</strong> ({publishResult.shiftName}). All options, numerical values, and chapters are live in student tests.
            </p>
            <div className="flex gap-3 pt-2">
              <Link
                href={`/exam?type=full&year=2024&shift=${encodeURIComponent(publishResult.shiftName)}`}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                <span>Launch CBT Exam Simulation</span> →
              </Link>
              <button
                onClick={() => setPublishResult(null)}
                className="px-4 py-2 bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold rounded-xl"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* SHIFT SELECTION DOCK */}
        <div className="bg-white/[0.02] border border-white/[0.08] rounded-2xl p-4 md:p-6 backdrop-blur-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider font-semibold">Select Staged Shift:</span>
              {isLoadingShifts ? (
                <div className="text-xs text-zinc-500 animate-pulse">Loading staged papers...</div>
              ) : shifts.length === 0 ? (
                <div className="text-xs text-amber-400">No shifts currently staged. Upload a shift HTML/PDF or seed pilot data.</div>
              ) : (
                <select
                  value={selectedShiftId || ""}
                  onChange={(e) => handleSelectShift(e.target.value)}
                  className="bg-black/60 border border-white/[0.15] text-white text-sm font-semibold rounded-xl px-4 py-2 outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.examName} ({s.year} • {s.shiftName}) — {s.totalQuestions} Qs [{s.status}]
                    </option>
                  ))}
                </select>
              )}
            </div>

            {currentSummary && (
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  currentSummary.status === "PUBLISHED"
                    ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
                    : currentSummary.status === "APPROVED"
                    ? "bg-blue-950/60 border-blue-500/40 text-blue-300"
                    : "bg-amber-950/60 border-amber-500/40 text-amber-300"
                }`}>
                  {currentSummary.status === "PUBLISHED" ? "🟢 LIVE IN PRODUCTION" : "🟡 PENDING REVIEW"}
                </span>

                <button
                  onClick={() => setShowPublishModal(true)}
                  disabled={isPublishing || currentSummary.totalQuestions === 0}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-900/30 transition-all flex items-center gap-2"
                >
                  <span>🚀</span>
                  <span>{currentSummary.status === "PUBLISHED" ? "Re-Publish to Live DB" : "Publish Official Shift to Live DB"}</span>
                </button>

                <button
                  onClick={handleDeleteShift}
                  className="px-3 py-2 bg-red-950/30 hover:bg-red-950/60 border border-red-500/30 text-red-300 text-xs rounded-xl transition-all"
                  title="Delete Shift"
                >
                  🗑️
                </button>
              </div>
            )}
          </div>

          {/* SHIFT STATS TILES */}
          {currentSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-white/[0.06]">
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
                <div className="text-[11px] font-mono uppercase text-zinc-400">Total Questions</div>
                <div className="text-xl font-bold font-mono text-white mt-0.5">{currentSummary.totalQuestions}</div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
                <div className="text-[11px] font-mono uppercase text-indigo-400">Real MCQs (4 Opts)</div>
                <div className="text-xl font-bold font-mono text-indigo-300 mt-0.5">{currentSummary.mcqCount}</div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
                <div className="text-[11px] font-mono uppercase text-teal-400">Numerical / Integer</div>
                <div className="text-xl font-bold font-mono text-teal-300 mt-0.5">{currentSummary.numericalCount}</div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
                <div className="text-[11px] font-mono uppercase text-amber-400">Flagged For Review</div>
                <div className="text-xl font-bold font-mono text-amber-300 mt-0.5">{currentSummary.flaggedCount}</div>
              </div>
            </div>
          )}
        </div>

        {/* FILTER BAR & SEARCH */}
        {activeShift && (
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              <button
                onClick={() => setFilterType("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filterType === "ALL"
                    ? "bg-white text-black font-bold shadow-sm"
                    : "text-zinc-400 hover:text-white bg-white/[0.03]"
                }`}
              >
                All ({activeShift.questions?.length || 0})
              </button>
              <button
                onClick={() => setFilterType("FLAGGED")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                  filterType === "FLAGGED"
                    ? "bg-amber-500 text-black font-bold shadow-sm"
                    : "text-amber-400 hover:text-amber-300 bg-amber-950/20"
                }`}
              >
                <span>⚠️ Flagged</span>
                <span>({activeShift.questions?.filter((q: any) => q.isFlagged).length || 0})</span>
              </button>
              <button
                onClick={() => setFilterType("NUMERICAL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                  filterType === "NUMERICAL"
                    ? "bg-teal-500 text-black font-bold shadow-sm"
                    : "text-teal-400 hover:text-teal-300 bg-teal-950/20"
                }`}
              >
                <span>🔢 Numerical</span>
                <span>({activeShift.questions?.filter((q: any) => q.type === QuestionType.NUMERICAL).length || 0})</span>
              </button>
              <button
                onClick={() => setFilterType("MCQ")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                  filterType === "MCQ"
                    ? "bg-indigo-500 text-white font-bold shadow-sm"
                    : "text-indigo-400 hover:text-indigo-300 bg-indigo-950/20"
                }`}
              >
                <span>📝 MCQs</span>
                <span>({activeShift.questions?.filter((q: any) => q.type === QuestionType.MCQ).length || 0})</span>
              </button>
            </div>

            {/* Subject Selector & Search Box */}
            <div className="flex items-center gap-3 w-full md:w-auto">
              {availableSubjects.length > 0 && (
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="bg-black/60 border border-white/[0.12] text-xs font-semibold text-zinc-300 rounded-lg px-3 py-1.5 outline-none"
                >
                  <option value="ALL">All Subjects</option>
                  {availableSubjects.map((sub) => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              )}

              <div className="relative flex-1 md:w-56">
                <input
                  type="text"
                  placeholder="Search question text or chapter..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-black/50 border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 outline-none focus:border-indigo-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* QUESTIONS LIST */}
        {isLoadingDetails ? (
          <div className="p-12 text-center text-zinc-500 animate-pulse bg-white/[0.01] rounded-2xl border border-white/[0.05]">
            <div className="text-lg font-bold text-zinc-400 mb-2">Loading shift questions...</div>
            <p className="text-xs">Parsing LaTeX math and option structures</p>
          </div>
        ) : !activeShift || filteredQuestions.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 bg-white/[0.01] rounded-2xl border border-white/[0.05]">
            <div className="text-4xl mb-3">🔍</div>
            <div className="text-base font-bold text-zinc-300 mb-1">No questions match the current filter.</div>
            <p className="text-xs text-zinc-500">Try switching filters or clearing your search term.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-mono text-zinc-400 flex items-center justify-between px-1">
              <span>Showing {filteredQuestions.length} of {activeShift.questions.length} questions</span>
              <span>Human verification mode: Verified official answers marked with green checkmark</span>
            </div>

            {filteredQuestions.map((q: any, idx: number) => {
              const isNumerical = q.type === QuestionType.NUMERICAL;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border transition-all p-5 md:p-6 ${
                    q.isFlagged
                      ? "bg-amber-950/15 border-amber-500/40 shadow-lg shadow-amber-950/20"
                      : "bg-white/[0.02] border-white/[0.08] hover:border-white/[0.15]"
                  }`}
                >
                  {/* QUESTION CARD HEADER */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.1] text-xs font-mono font-bold flex items-center justify-center text-white">
                        {q.questionNumber || idx + 1}
                      </span>

                      <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold uppercase tracking-wider ${
                        isNumerical
                          ? "bg-teal-950/60 text-teal-300 border border-teal-500/30"
                          : "bg-indigo-950/60 text-indigo-300 border border-indigo-500/30"
                      }`}>
                        {isNumerical ? "🔢 Numerical (Open Input)" : "📝 MCQ (4 Options)"}
                      </span>

                      <span className="text-xs text-zinc-400 font-medium">
                        {q.subject} • <span className="text-zinc-300">{q.chapter || "Uncategorized"}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleFlag(q)}
                        className={`px-3 py-1 text-xs rounded-lg border font-semibold transition-all ${
                          q.isFlagged
                            ? "bg-amber-500 text-black border-amber-400 font-bold"
                            : "bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.1] text-zinc-400 hover:text-white"
                        }`}
                      >
                        {q.isFlagged ? "⚠️ Flagged" : "🚩 Flag"}
                      </button>

                      <button
                        onClick={() => openEditor(q)}
                        className="px-3 py-1 text-xs rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-semibold transition-all"
                      >
                        ✏️ Edit
                      </button>

                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-red-950/30 hover:bg-red-950/60 border border-red-500/30 text-red-400 transition-all"
                        title="Delete Question"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  {/* FLAGGED REASON ALERT */}
                  {q.isFlagged && q.flagReason && (
                    <div className="mt-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                      <span>⚠️ Note:</span>
                      <span>{q.flagReason}</span>
                    </div>
                  )}

                  {/* PASSAGE IF PRESENT */}
                  {q.passage && (
                    <div className="mt-4 p-4 rounded-xl bg-blue-950/20 border border-blue-500/20 text-blue-200 text-sm">
                      <div className="text-[10px] font-mono uppercase tracking-widest text-blue-400 mb-1">Passage / Context:</div>
                      <MathText content={q.passage} imageUrls={[]} />
                    </div>
                  )}

                  {/* QUESTION TEXT */}
                  <div className="mt-4 text-white text-base leading-relaxed">
                    <MathText content={q.text} imageUrls={q.imageUrls || []} />
                  </div>

                  {/* HINDI QUESTION TEXT IF AVAILABLE */}
                  {q.text_hi && (
                    <div className="mt-2 pt-2 border-t border-white/[0.04] text-zinc-400 text-sm font-hindi">
                      <MathText content={q.text_hi} imageUrls={[]} />
                    </div>
                  )}

                  {/* OPTIONS OR NUMERICAL DISPLAY */}
                  <div className="mt-5">
                    {isNumerical ? (
                      <div className="p-4 rounded-xl bg-teal-950/30 border border-teal-500/40 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-mono uppercase tracking-wider text-teal-400 font-bold">
                            Official Numerical / Integer Answer:
                          </div>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Real exam format: Candidate inputs value directly. No artificial dummy options created.
                          </p>
                        </div>
                        <div className="text-2xl font-mono font-black text-teal-300 bg-teal-950/80 px-4 py-1.5 rounded-xl border border-teal-500/50">
                          {q.correctAnswer}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {[
                          { key: "A", text: q.optA, textHi: q.optA_hi },
                          { key: "B", text: q.optB, textHi: q.optB_hi },
                          { key: "C", text: q.optC, textHi: q.optC_hi },
                          { key: "D", text: q.optD, textHi: q.optD_hi },
                          ...(q.optE ? [{ key: "E", text: q.optE, textHi: q.optE_hi }] : []),
                        ].map((opt) => {
                          const isCorrect =
                            q.correctAnswer === opt.key ||
                            q.correctAnswer === opt.text;
                          return (
                            <div
                              key={opt.key}
                              className={`p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                                isCorrect
                                  ? "bg-emerald-950/40 border-emerald-500/50 shadow-md shadow-emerald-950/20"
                                  : "bg-black/30 border-white/[0.06]"
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-md text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                                  isCorrect
                                    ? "bg-emerald-500 text-black"
                                    : "bg-white/[0.06] text-zinc-400 border border-white/[0.1]"
                                }`}
                              >
                                {opt.key}
                              </span>

                              <div className="flex-1 min-w-0 text-sm">
                                <div className={isCorrect ? "text-emerald-200 font-medium" : "text-zinc-300"}>
                                  <MathText content={opt.text || ""} imageUrls={[]} />
                                </div>
                                {opt.textHi && (
                                  <div className="text-xs text-zinc-500 font-hindi mt-1">
                                    <MathText content={opt.textHi} imageUrls={[]} />
                                  </div>
                                )}
                              </div>

                              {isCorrect && (
                                <span className="text-emerald-400 text-sm font-bold shrink-0">✓ Correct</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* INLINE QUESTION EDITOR MODAL */}
        {editingQuestion && editDraft && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-[#0D111E] border border-white/[0.15] rounded-3xl w-full max-w-4xl p-6 md:p-8 space-y-6 shadow-2xl my-8">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <span>✏️</span> Edit Question #{editDraft.questionNumber || ""}
                </h3>
                <button
                  onClick={() => setEditingQuestion(null)}
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Question Type</label>
                  <select
                    value={editDraft.type}
                    onChange={(e) => setEditDraft({ ...editDraft, type: e.target.value as QuestionType })}
                    className="w-full bg-black/60 border border-white/[0.12] rounded-xl p-2.5 text-sm text-white font-semibold outline-none focus:border-indigo-500"
                  >
                    <option value={QuestionType.MCQ}>Standard MCQ (4 Real Options)</option>
                    <option value={QuestionType.NUMERICAL}>Numerical / Integer (Open Input)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Subject</label>
                  <input
                    type="text"
                    value={editDraft.subject || ""}
                    onChange={(e) => setEditDraft({ ...editDraft, subject: e.target.value })}
                    className="w-full bg-black/60 border border-white/[0.12] rounded-xl p-2.5 text-sm text-white outline-none focus:border-indigo-500"
                    placeholder="e.g. Physics, Quantitative Aptitude"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Chapter / Topic</label>
                  <input
                    type="text"
                    value={editDraft.chapter || ""}
                    onChange={(e) => setEditDraft({ ...editDraft, chapter: e.target.value })}
                    className="w-full bg-black/60 border border-white/[0.12] rounded-xl p-2.5 text-sm text-white outline-none focus:border-indigo-500"
                    placeholder="e.g. Circles & Chords, Rotational Dynamics"
                  />
                </div>
              </div>

              {/* QUESTION TEXT */}
              <div>
                <label className="block text-xs font-mono uppercase text-zinc-400 mb-1">Question Text (LaTeX with $...$)</label>
                <textarea
                  rows={3}
                  value={editDraft.text || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, text: e.target.value })}
                  className="w-full bg-black/60 border border-white/[0.12] rounded-xl p-3 text-sm text-white outline-none focus:border-indigo-500 font-mono"
                  placeholder="Enter question text with LaTeX formulas..."
                />
              </div>

              {/* LIVE LATEX PREVIEW */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.08]">
                <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-2">Live Preview</div>
                <div className="text-white text-base">
                  <MathText content={editDraft.text || ""} imageUrls={editDraft.imageUrls || []} />
                </div>
              </div>

              {/* OPTIONS OR NUMERICAL INPUT */}
              {editDraft.type === QuestionType.NUMERICAL ? (
                <div className="p-4 rounded-xl bg-teal-950/30 border border-teal-500/40 space-y-2">
                  <label className="block text-xs font-mono uppercase text-teal-300 font-bold">
                    Official Correct Numerical Value
                  </label>
                  <input
                    type="text"
                    value={editDraft.correctAnswer || ""}
                    onChange={(e) => setEditDraft({ ...editDraft, correctAnswer: e.target.value })}
                    className="w-full max-w-xs bg-black/80 border border-teal-500/50 rounded-xl p-3 text-lg font-mono font-bold text-teal-300 outline-none"
                    placeholder="e.g. 24 or 3.14"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {["A", "B", "C", "D"].map((opt) => (
                      <div key={opt} className="bg-black/40 border border-white/[0.08] rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-zinc-400">Option {opt}</span>
                          <label className="flex items-center gap-1.5 text-xs text-emerald-400 cursor-pointer">
                            <input
                              type="radio"
                              name="correctAnswerSelect"
                              checked={editDraft.correctAnswer === opt || editDraft.correctAnswer === editDraft[`opt${opt}`]}
                              onChange={() => setEditDraft({ ...editDraft, correctAnswer: opt })}
                            />
                            <span>Correct Answer</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          value={editDraft[`opt${opt}`] || ""}
                          onChange={(e) => setEditDraft({ ...editDraft, [`opt${opt}`]: e.target.value })}
                          className="w-full bg-black/60 border border-white/[0.1] rounded-lg p-2 text-xs text-white outline-none focus:border-indigo-500"
                          placeholder={`Option ${opt} text`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ACTION BUTTONS */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  onClick={() => setEditingQuestion(null)}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={saveEditorChanges}
                  disabled={isSavingEdit}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-900/30 transition-all flex items-center gap-2"
                >
                  <span>{isSavingEdit ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CONFIRM PUBLISH MODAL */}
        {showPublishModal && activeShift && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#0D111E] border border-white/[0.15] rounded-3xl w-full max-w-lg p-6 md:p-8 space-y-5 shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-2xl flex items-center justify-center">
                🚀
              </div>

              <div>
                <h3 className="text-xl font-bold text-white">Publish Shift to Production</h3>
                <p className="text-zinc-400 text-sm mt-1">
                  You are about to publish <strong className="text-white">{activeShift.questions.length} verified questions</strong> from{" "}
                  <strong className="text-white">{activeShift.examName} ({activeShift.year} • {activeShift.shiftName})</strong> to the live student database.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2 text-xs text-zinc-300">
                <div className="flex justify-between">
                  <span>Target Exam:</span>
                  <span className="font-semibold text-white">{activeShift.examName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shift Name:</span>
                  <span className="font-semibold text-white">{activeShift.shiftName}</span>
                </div>
                <div className="flex justify-between">
                  <span>MCQs (4 Options):</span>
                  <span className="font-semibold text-indigo-300">{activeShift.questions.filter((q: any) => q.type === QuestionType.MCQ).length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Numerical Inputs:</span>
                  <span className="font-semibold text-teal-300">{activeShift.questions.filter((q: any) => q.type === QuestionType.NUMERICAL).length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Flagged Questions:</span>
                  <span className="font-semibold text-amber-300">{activeShift.questions.filter((q: any) => q.isFlagged).length}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowPublishModal(false)}
                  disabled={isPublishing}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmPublish}
                  disabled={isPublishing}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/40 transition-all flex items-center gap-2"
                >
                  <span>{isPublishing ? "Ingesting & Publishing..." : "Confirm & Publish Live"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BATCH INGESTION MODAL */}
        {showBatchModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-[#0D111E] border border-white/[0.15] rounded-3xl w-full max-w-3xl p-6 md:p-8 space-y-6 shadow-2xl my-8">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">⚡</span>
                  <div>
                    <h3 className="text-xl font-bold text-white">Batch Shift Ingestor</h3>
                    <p className="text-xs text-zinc-400">
                      Scanned local Downloads directory: <strong className="text-amber-400 font-mono">{totalDetectedFiles} official JEE Main shift files</strong> detected.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBatchModal(false)}
                  disabled={isBatchIngesting}
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white flex items-center justify-center disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              {isLoadingDetected ? (
                <div className="py-12 text-center text-zinc-400 animate-pulse text-sm">
                  Scanning Downloads directory for shift files...
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-mono uppercase text-zinc-400 mb-2">Select Exam Year to Ingest:</label>
                    <div className="flex flex-wrap gap-2">
                      {detectedYearGroups.map((g) => (
                        <button
                          key={g.year}
                          onClick={() => setSelectedIngestYear(g.year)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all border ${
                            selectedIngestYear === g.year
                              ? "bg-amber-500 text-black border-amber-400 font-bold shadow-lg shadow-amber-950/40"
                              : "bg-black/50 text-zinc-300 border-white/[0.08] hover:border-white/[0.2]"
                          }`}
                        >
                          <span className="font-bold">{g.year}</span>
                          <span className="text-[10px] ml-1.5 opacity-80">({g.shifts.length} shifts • {g.totalQuestions} Qs)</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedIngestYear && (
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-zinc-400">Shifts in {selectedIngestYear}:</span>
                        <span className="text-amber-300 font-bold font-mono">
                          {detectedYearGroups.find((g) => g.year === selectedIngestYear)?.shifts.length} shift papers
                        </span>
                      </div>

                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {detectedYearGroups
                          .find((g) => g.year === selectedIngestYear)
                          ?.shifts.map((s: any, i: number) => (
                            <div
                              key={s.fileName}
                              className="text-xs p-2 rounded-lg bg-black/40 border border-white/[0.04] flex items-center justify-between text-zinc-300"
                            >
                              <span>{i + 1}. {s.shiftName}</span>
                              <span className="text-zinc-500 font-mono text-[11px]">{s.questionCount} Questions</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {isBatchIngesting && (
                    <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-amber-300 text-xs flex items-center gap-3 animate-pulse">
                      <span className="text-lg">⏳</span>
                      <span className="font-semibold">{batchProgressMsg || "Ingesting shift questions..."}</span>
                    </div>
                  )}

                  {batchResult && (
                    <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 text-emerald-300 text-xs space-y-1">
                      <div className="font-bold flex items-center gap-2">
                        <span>✅</span> Batch Processing Succeeded!
                      </div>
                      <div>
                        Processed <strong className="text-white font-mono">{batchResult.totalShifts} shifts</strong> containing{" "}
                        <strong className="text-white font-mono">{batchResult.totalQuestions} questions</strong> into the live system.
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
                    <button
                      onClick={() => setShowBatchModal(false)}
                      disabled={isBatchIngesting}
                      className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold disabled:opacity-50"
                    >
                      Close
                    </button>

                    <button
                      onClick={() => handleTriggerBatchIngestion(true)}
                      disabled={isBatchIngesting || !selectedIngestYear}
                      className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.15] text-zinc-200 text-xs font-bold transition-all disabled:opacity-50"
                    >
                      🔍 Dry-Run Validation (0 DB Changes)
                    </button>

                    <button
                      onClick={() => handleTriggerBatchIngestion(false)}
                      disabled={isBatchIngesting || !selectedIngestYear}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black text-xs font-black shadow-lg shadow-amber-950/40 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      <span>🚀</span>
                      <span>{isBatchIngesting ? "Ingesting..." : `Ingest All ${selectedIngestYear} Shifts`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
