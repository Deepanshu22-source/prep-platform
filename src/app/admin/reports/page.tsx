"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import MathText from "@/components/MathText";
import {
  getQuestionReportsAction,
  resolveQuestionReportAction
} from "@/actions/questionReport";
import {
  ShieldAlert,
  Coins,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Search,
  Filter,
  ExternalLink,
  Edit3,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Database,
  Flag,
  User,
  Clock,
  ArrowRight
} from "lucide-react";

export default function AdminQuestionReportsPortal() {
  const [reports, setReports] = useState<any[]>([]);
  const [stats, setStats] = useState({
    pendingCount: 0,
    confirmedErrorCount: 0,
    resolvedCount: 0,
    totalCoinsAwarded: 0
  });
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<"ALL" | "CONFIRMED_ERROR" | "PENDING" | "RESOLVED" | "REJECTED">("PENDING");
  const [issueTypeFilter, setIssueTypeFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Edit / Custom Resolution Modal State
  const [chaptersByPhase, setChaptersByPhase] = useState<
    Record<string, Array<{ id: string; name: string; subjectId: string; subjectName: string }>>
  >({});
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [customAnswer, setCustomAnswer] = useState("");
  const [customChapterId, setCustomChapterId] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const showToast = (type: "success" | "error" | "info", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadReports = async (targetPage = page, status = activeFilter) => {
    setLoading(true);
    try {
      const apiStatus = status === "CONFIRMED_ERROR" ? "PENDING" : status;
      const res = await getQuestionReportsAction({
        status: apiStatus,
        issueType: issueTypeFilter !== "ALL" ? issueTypeFilter : undefined,
        page: targetPage,
        limit: 15
      });

      if (res.success && res.data) {
        let filteredData = res.data;
        if (status === "CONFIRMED_ERROR") {
          filteredData = filteredData.filter((r: any) => r.aiVerdict === "CONFIRMED_ERROR");
        }
        setReports(filteredData);
        if (res.chaptersByPhase) {
          setChaptersByPhase(res.chaptersByPhase);
        }
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages);
          setTotalCount(res.pagination.totalCount);
        }
        if (res.stats) {
          setStats(res.stats);
        }
      } else {
        showToast("error", res.error || "Failed to load reports queue");
      }
    } catch (err: any) {
      showToast("error", err?.message || "Error loading reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(page, activeFilter);
  }, [page, activeFilter, issueTypeFilter]);

  const resolveSuggestedChapterId = (report: any): string => {
    const options = chaptersByPhase[report?.question?.examPhaseId] || [];
    const targetName = (report?.suggestedAnswer || "").trim().toLowerCase();
    if (!targetName) return "";
    const exact = options.find((c) => c.name.toLowerCase() === targetName);
    return exact?.id || "";
  };

  const handle1ClickFix = async (report: any) => {
    if (report.issueType === "WRONG_CHAPTER") {
      const targetChapterId = resolveSuggestedChapterId(report);
      if (!targetChapterId) {
        setSelectedReport(report);
        setCustomChapterId(report.question?.chapterId || "");
        return;
      }

      setIsProcessing(true);
      try {
        const res = await resolveQuestionReportAction({
          reportId: report.id,
          decision: "RESOLVE_AND_REWARD",
          updatedChapterId: targetChapterId,
          adminNotes: "1-Click auto-reclassified via AI-verified Wrong Chapter report."
        });
        if (res.success) {
          showToast("success", res.message || "Chapter updated & coins awarded!");
          loadReports(page, activeFilter);
        } else {
          showToast("error", res.error || "Failed to update chapter");
        }
      } catch (err: any) {
        showToast("error", err?.message || "Failed to process chapter fix");
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    const suggestedKey = report.suggestedAnswer || (report.aiVerdict === "CONFIRMED_ERROR" ? report.suggestedAnswer : null);
    if (!suggestedKey) {
      // Prompt user with modal to specify the correct key
      setSelectedReport(report);
      setCustomAnswer(report.question.correctAnswer);
      return;
    }

    setIsProcessing(true);
    try {
      const res = await resolveQuestionReportAction({
        reportId: report.id,
        decision: "RESOLVE_AND_REWARD",
        updatedCorrectAnswer: suggestedKey,
        adminNotes: "1-Click auto-resolved via AI-verified report."
      });

      if (res.success) {
        showToast("success", res.message || "Hotfix applied & coins awarded!");
        loadReports(page, activeFilter);
      } else {
        showToast("error", res.error || "Failed to apply hotfix");
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to process resolution");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectReport = async (reportId: string) => {
    if (!confirm("Are you sure you want to reject this report? The question's answer key will remain unchanged.")) {
      return;
    }
    setIsProcessing(true);
    try {
      const res = await resolveQuestionReportAction({
        reportId,
        decision: "REJECT",
        adminNotes: "Official answer key verified as mathematically/factually valid."
      });

      if (res.success) {
        showToast("info", "Report marked as rejected.");
        loadReports(page, activeFilter);
      } else {
        showToast("error", res.error || "Failed to reject report");
      }
    } catch (err: any) {
      showToast("error", err?.message || "Failed to process rejection");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCustomResolveSubmit = async () => {
    if (!selectedReport) return;
    setIsProcessing(true);
    try {
      const isChapterReport = selectedReport.issueType === "WRONG_CHAPTER";
      const res = await resolveQuestionReportAction({
        reportId: selectedReport.id,
        decision: "RESOLVE_AND_REWARD",
        updatedCorrectAnswer: isChapterReport ? undefined : customAnswer.trim() || undefined,
        updatedChapterId: isChapterReport ? customChapterId || undefined : undefined,
        adminNotes: adminNote.trim() || undefined
      });

      if (res.success) {
        showToast("success", res.message || "Resolved successfully!");
        setSelectedReport(null);
        setCustomAnswer("");
        setCustomChapterId("");
        setAdminNote("");
        loadReports(page, activeFilter);
      } else {
        showToast("error", res.error || "Failed to resolve report");
      }
    } catch (err: any) {
      showToast("error", err?.message || "Error processing custom resolution");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-zinc-100 font-sans selection:bg-rose-500/30">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-center gap-3 transition-all animate-in slide-in-from-bottom-5 ${
            toast.type === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-300"
              : toast.type === "error"
              ? "bg-rose-950/90 border-rose-500/40 text-rose-300"
              : "bg-indigo-950/90 border-indigo-500/40 text-indigo-300"
          }`}
        >
          {toast.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
          {toast.type === "error" && <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />}
          {toast.type === "info" && <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />}
          <span className="text-sm font-medium">{toast.text}</span>
          <button onClick={() => setToast(null)} className="ml-2 text-zinc-400 hover:text-white text-xs font-mono">
            ✕
          </button>
        </div>
      )}

      {/* TOP HEADER */}
      <header className="sticky top-0 z-40 bg-[#07090E]/90 backdrop-blur-md border-b border-white/[0.08] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-rose-600/30">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">Content QA & Bug Bounty Desk</h1>
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  Live Key Hotfixes
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Crowdsourced error flagging, Gemini AI consistency audit, and 1-click answer key hotfixes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => loadReports(page, activeFilter)}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-semibold border border-white/[0.08] transition-all flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <Link
              href="/admin/questions"
              className="px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs font-semibold border border-indigo-500/30 transition-all flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Live Question Editor</span>
            </Link>

            <Link
              href="/admin"
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-semibold border border-white/[0.08] transition-all"
            >
              Control Room
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* STATS OVERVIEW CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#0D111E] border border-white/[0.08] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
                Pending Queue
              </span>
              <Flag className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black mt-2 text-white">
              {stats.pendingCount}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Reports awaiting admin verdict</p>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-950/40 to-[#0D111E] border border-rose-500/25 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-rose-400" />
                AI-Confirmed Errors
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
            </div>
            <div className="text-2xl sm:text-3xl font-black mt-2 text-rose-200">
              {stats.confirmedErrorCount}
            </div>
            <p className="text-[11px] text-rose-300/80 mt-1">High-confidence keys to hotfix</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#0D111E] border border-white/[0.08] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                Resolved Hotfixes
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black mt-2 text-white">
              {stats.resolvedCount}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Answer keys updated in live DB</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#0D111E] border border-white/[0.08] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Bounties Credited
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black mt-2 text-amber-300">
              {stats.totalCoinsAwarded.toLocaleString()}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Student crowdsource rewards</p>
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-2 rounded-2xl bg-[#0D111E] border border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/[0.05]">
            <button
              onClick={() => {
                setActiveFilter("PENDING");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeFilter === "PENDING"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Pending ({stats.pendingCount})
            </button>

            <button
              onClick={() => {
                setActiveFilter("CONFIRMED_ERROR");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeFilter === "CONFIRMED_ERROR"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm"
                  : "text-rose-400/80 hover:text-rose-300"
              }`}
            >
              <Sparkles className="w-3 h-3 text-rose-400" />
              <span>AI-Confirmed ({stats.confirmedErrorCount})</span>
            </button>

            <button
              onClick={() => {
                setActiveFilter("RESOLVED");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeFilter === "RESOLVED"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Resolved ({stats.resolvedCount})
            </button>

            <button
              onClick={() => {
                setActiveFilter("ALL");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeFilter === "ALL"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              All
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400 hidden sm:inline">Category:</span>
            <select
              value={issueTypeFilter}
              onChange={(e) => {
                setIssueTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-xl bg-black/40 border border-white/10 text-zinc-300 focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">All Categories</option>
              <option value="WRONG_ANSWER_KEY">Wrong Answer Key</option>
              <option value="WRONG_CHAPTER">Wrong Chapter</option>
              <option value="TYPO_FORMATTING">Typo / LaTeX Error</option>
              <option value="DIAGRAM_ISSUE">Diagram / Image Issue</option>
              <option value="OUT_OF_SYLLABUS">Out of Syllabus</option>
              <option value="OTHER">Other Issue</option>
            </select>
          </div>
        </div>

        {/* REPORTS LIST */}
        {loading ? (
          <div className="p-16 text-center text-zinc-500 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="w-6 h-6 animate-spin text-rose-400" />
            <p className="text-xs font-mono">Loading moderation queue...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="p-16 text-center rounded-2xl bg-[#0D111E] border border-white/[0.08] space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">Queue is Clear!</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              No question reports match this filter. When examinees flag disputed keys or typos, they will surface here with Gemini AI consistency checks.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => {
              const q = report.question;
              const isConfirmedError = report.aiVerdict === "CONFIRMED_ERROR";
              const isLikelyValid = report.aiVerdict === "LIKELY_VALID";
              const isPending = report.status === "PENDING";
              const isResolved = report.status === "RESOLVED";

              return (
                <div
                  key={report.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    isConfirmedError && isPending
                      ? "bg-gradient-to-r from-rose-950/30 via-[#0D111E] to-[#0D111E] border-rose-500/40 shadow-lg shadow-rose-950/20"
                      : isResolved
                      ? "bg-[#0D111E]/60 border-emerald-500/20 opacity-80"
                      : "bg-[#0D111E] border-white/[0.08]"
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-zinc-400 font-semibold">
                        {q?.examPhase?.name || "Exam"}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-300">{q?.subject?.name || "Subject"}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-400">{q?.chapter?.name || "Chapter"}</span>
                      {q?.year && (
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-mono text-zinc-400">
                          {q.year} {q.shift ? `(${q.shift})` : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Issue Category Pill */}
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/[0.05] text-zinc-300 border border-white/10">
                        {report.issueType === "WRONG_ANSWER_KEY" && "🎯 Wrong Answer Key"}
                        {report.issueType === "WRONG_CHAPTER" && "🏷️ Wrong Chapter"}
                        {report.issueType === "TYPO_FORMATTING" && "📐 Typo / LaTeX"}
                        {report.issueType === "DIAGRAM_ISSUE" && "🖼️ Diagram Issue"}
                        {report.issueType === "OUT_OF_SYLLABUS" && "📚 Out of Syllabus"}
                        {report.issueType === "OTHER" && "💬 Other"}
                      </span>

                      {/* Status Pill */}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                          report.status === "PENDING"
                            ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            : report.status === "RESOLVED"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                        }`}
                      >
                        {report.status}
                      </span>
                    </div>
                  </div>

                  {/* Question & Discrepancy Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 py-4">
                    {/* Left: Question Content (7 cols) */}
                    <div className="lg:col-span-7 space-y-3">
                      <div className="text-xs text-zinc-200 leading-relaxed font-sans bg-black/30 p-3.5 rounded-xl border border-white/[0.04]">
                        <MathText content={q?.text || "No question text"} />
                      </div>

                      {/* Options Preview */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {[
                          { label: "A", val: q?.optA },
                          { label: "B", val: q?.optB },
                          { label: "C", val: q?.optC },
                          { label: "D", val: q?.optD },
                          ...(q?.optE ? [{ label: "E", val: q.optE }] : [])
                        ].map((opt) => {
                          const isOfficial = q?.correctAnswer === opt.label || q?.correctAnswer === opt.val;
                          const isSuggested = report.suggestedAnswer === opt.label || report.suggestedAnswer === opt.val;

                          return (
                            <div
                              key={opt.label}
                              className={`p-2 rounded-lg border flex items-start gap-2 ${
                                isSuggested && !isOfficial
                                  ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                                  : isOfficial
                                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200 font-semibold"
                                  : "bg-white/[0.02] border-white/[0.04] text-zinc-400"
                              }`}
                            >
                              <span className="font-mono font-bold text-[11px] opacity-75">{opt.label}.</span>
                              <div className="flex-1 truncate">
                                <MathText content={opt.val || "—"} />
                              </div>
                              {isOfficial && (
                                <span className="text-[9px] uppercase font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                                  Official
                                </span>
                              )}
                              {isSuggested && !isOfficial && (
                                <span className="text-[9px] uppercase font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                                  Student Suggested
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right: Audit & Student Report Details (5 cols) */}
                    <div className="lg:col-span-5 space-y-3">
                      {/* Current Key/Chapter vs Student Claim */}
                      <div className="p-3.5 rounded-xl bg-black/40 border border-white/[0.06] space-y-2 text-xs">
                        {report.issueType === "WRONG_CHAPTER" ? (
                          <>
                            <div className="flex items-center justify-between pb-2 border-b border-white/[0.04]">
                              <span className="text-zinc-400">Stored Chapter:</span>
                              <span className="font-mono font-bold text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                {q?.chapter?.name || "Unknown"}
                              </span>
                            </div>
                            {report.suggestedAnswer && (
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-400">Suggested Chapter:</span>
                                <span className="font-mono font-bold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                  {report.suggestedAnswer}
                                </span>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="flex items-center justify-between pb-2 border-b border-white/[0.04]">
                              <span className="text-zinc-400">Stored Official Key:</span>
                              <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                {q?.correctAnswer}
                              </span>
                            </div>
                            {report.suggestedAnswer && (
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-400">Student Claimed Key:</span>
                                <span className="font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                                  {report.suggestedAnswer}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        {report.description && (
                          <div className="pt-2 border-t border-white/[0.04] text-zinc-300 text-[11px]">
                            <span className="text-zinc-500 block text-[10px] uppercase font-semibold">
                              Student's Explanation:
                            </span>
                            <p className="mt-0.5 italic text-zinc-300">"{report.description}"</p>
                          </div>
                        )}
                        <div className="pt-2 text-[10px] text-zinc-500 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3 text-zinc-400" />
                            {report.user?.name || report.user?.email || "Anonymous Student"}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-zinc-400" />
                            {new Date(report.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Gemini Academic AI Consistency Audit Badge */}
                      <div
                        className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                          isConfirmedError
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-200"
                            : isLikelyValid
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                            : "bg-purple-500/10 border-purple-500/20 text-purple-200"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {report.issueType === "WRONG_CHAPTER"
                              ? isConfirmedError
                                ? "🏷️ Gemini Audit: Chapter Placement Mismatch!"
                                : isLikelyValid
                                ? "✅ Gemini Audit: Stored Chapter Appears Valid"
                                : "⚠️ Gemini Audit: Queued for Human Verification"
                              : isConfirmedError
                              ? "🎯 Gemini Audit: Stored Answer Key is Erroneous!"
                              : isLikelyValid
                              ? "✅ Gemini Audit: Stored Key Appears Factually Valid"
                              : "⚠️ Gemini Audit: Queued for Human Verification"}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-zinc-300">
                          {report.aiReasoning || "Consistency reasoning pending."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  {isPending && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-1 border-t border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/questions?search=${q?.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Inspect in Question Editor</span>
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRejectReport(report.id)}
                          disabled={isProcessing}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 transition-colors disabled:opacity-50"
                        >
                          Reject Claim
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReport(report);
                            if (report.issueType === "WRONG_CHAPTER") {
                              setCustomChapterId(resolveSuggestedChapterId(report) || q?.chapterId || "");
                            } else {
                              setCustomAnswer(report.suggestedAnswer || q?.correctAnswer || "");
                            }
                            setAdminNote("");
                          }}
                          disabled={isProcessing}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-300 hover:text-white bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition-all flex items-center gap-1 disabled:opacity-50"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Custom Edit & Resolve</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handle1ClickFix(report)}
                          disabled={isProcessing}
                          className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-md shadow-emerald-900/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>1-Click Fix & Credit 50 Coins</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {isResolved && (
                    <div className="flex items-center justify-between text-xs text-zinc-400 pt-2 border-t border-white/[0.04]">
                      <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolved & Hotfix published to live database
                      </span>
                      {report.rewardCoins > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          <Coins className="w-3 h-3 text-amber-400" />
                          +{report.rewardCoins} Coins Bounty Paid
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 rounded-2xl bg-[#0D111E] border border-white/[0.08] text-xs">
            <span className="text-zinc-400">
              Page {page} of {totalPages} ({totalCount} reports total)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-zinc-300 disabled:opacity-40 transition-colors flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-zinc-300 disabled:opacity-40 transition-colors flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* CUSTOM RESOLUTION MODAL */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md bg-[#0D111E] border border-white/10 rounded-2xl p-5 sm:p-6 text-zinc-100 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-emerald-400" />
                Resolve & Apply Hotfix
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              {selectedReport.issueType === "WRONG_CHAPTER"
                ? "Moving this question to the verified chapter will immediately fix library practice & analytics grouping and award +50 coins to the reporting student."
                : "Updating this answer key will immediately fix live test scoring, update future telemetry, clear the cached explanation, and award +50 coins to the reporting student."}
            </p>

            <div className="space-y-3">
              {selectedReport.issueType === "WRONG_CHAPTER" ? (
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Destination Subject & Chapter
                  </label>
                  <select
                    value={customChapterId}
                    onChange={(e) => setCustomChapterId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white/[0.04] border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select target chapter...</option>
                    {(chaptersByPhase[selectedReport.question?.examPhaseId] || []).map((ch) => (
                      <option key={ch.id} value={ch.id} className="bg-[#0D111E] text-white">
                        {ch.subjectName} → {ch.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    New Official Answer Key
                  </label>
                  <input
                    type="text"
                    required
                    value={customAnswer}
                    onChange={(e) => setCustomAnswer(e.target.value)}
                    placeholder="e.g. A, B, C, D or exact numerical"
                    className="w-full px-3 py-2 text-xs bg-white/[0.04] border border-white/10 rounded-xl text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Admin Note / Resolution Memo
                </label>
                <textarea
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Explanation for audit trail..."
                  className="w-full px-3 py-2 text-xs bg-white/[0.04] border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-3 py-2 text-xs font-medium text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCustomResolveSubmit}
                disabled={
                  isProcessing ||
                  (selectedReport.issueType === "WRONG_CHAPTER" ? !customChapterId : !customAnswer.trim())
                }
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-900/40 transition-all disabled:opacity-50"
              >
                {isProcessing ? "Applying Hotfix..." : "Apply Hotfix & Award 50 Coins"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
