"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Search,
  ArrowRight,
  Code2,
  HelpCircle,
  XCircle,
} from "lucide-react";
import {
  auditQuestionBankIntegrityAction,
  IntegrityAuditResult,
  QuestionIntegrityIssue,
} from "@/actions/admin";

interface QuestionHealthAuditorProps {
  initialExam?: string;
  availableExams?: string[];
}

export default function QuestionHealthAuditor({
  initialExam = "ALL",
  availableExams = [],
}: QuestionHealthAuditorProps) {
  const [selectedExam, setSelectedExam] = useState<string>(initialExam);
  const [auditResult, setAuditResult] = useState<IntegrityAuditResult | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<string>("ALL");
  const [isPending, startTransition] = useTransition();

  const runAudit = (examName?: string) => {
    setIsScanning(true);
    startTransition(async () => {
      try {
        const examFilter = examName && examName !== "ALL" ? examName : undefined;
        const res = await auditQuestionBankIntegrityAction({ examName: examFilter, limit: 1000 });
        if (res.success && res.data) {
          setAuditResult(res.data);
        }
      } catch (err) {
        console.error("Failed to run integrity audit", err);
      } finally {
        setIsScanning(false);
      }
    });
  };

  const filteredIssues = (auditResult?.issues || []).filter((issue) => {
    if (filterType === "ALL") return true;
    return issue.issueType === filterType;
  });

  return (
    <section className="bg-white rounded-2xl shadow-xs border border-gray-200 p-6 sm:p-8 space-y-6">
      
      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
              Quality Assurance Sentinel
            </span>
            <span className="text-gray-300">•</span>
            <span className="text-xs font-mono text-gray-500">
              KaTeX Math & Syntax Auditor
            </span>
          </div>
          <h2 className="text-xl font-black text-gray-900 tracking-tight">
            Question Bank Health & KaTeX Scanner
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Automated sanity scanner for unclosed LaTeX math, broken answer keys, and un-uploaded diagrams across 263k+ questions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="px-3.5 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:ring-2 focus:ring-blue-500 transition-colors"
          >
            <option value="ALL">All 42 Exams (Cross-Platform Sample)</option>
            {availableExams.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
          </select>

          <button
            onClick={() => runAudit(selectedExam)}
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isScanning ? "animate-spin text-amber-400" : "text-emerald-400"}`} />
            <span>{isScanning ? "Scanning Database..." : "Run 1-Click Scan"}</span>
          </button>
        </div>
      </div>

      {/* ── AUDIT SCORE BANNER ────────────────────────────────────────────── */}
      {auditResult ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white border border-gray-200 flex items-center justify-center font-mono font-black text-lg text-gray-900 shadow-xs">
              {auditResult.healthScore}%
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-gray-400 block font-bold">
                INTEGRITY HEALTH SCORE
              </span>
              <span className="text-xs font-bold text-gray-800">
                {auditResult.issuesCount === 0
                  ? "Zero Defects Found"
                  : `${auditResult.issuesCount} Issues Flagged for Fix`}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-indigo-600 font-mono font-black text-lg shadow-xs">
              {auditResult.totalAudited}
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-gray-400 block font-bold">
                QUESTIONS AUDITED
              </span>
              <span className="text-xs font-bold text-gray-800">
                Fresh Production Sample
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center font-mono font-black text-lg shadow-xs ${
              auditResult.issuesCount > 0 ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}>
              {auditResult.issuesCount}
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-gray-400 block font-bold">
                ACTION REQUIRED
              </span>
              <span className="text-xs font-bold text-gray-800">
                {auditResult.issuesCount > 0 ? "Fix via Live Question Editor" : "Production Grade Validated"}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-6 rounded-xl bg-gray-50/70 border border-dashed border-gray-200 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-indigo-500 mx-auto" />
          <h4 className="text-sm font-bold text-gray-800">Ready for Automated Integrity Scan</h4>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Click &quot;Run 1-Click Scan&quot; to audit production questions for unclosed math symbols, missing options, and dead diagrams.
          </p>
        </div>
      )}

      {/* ── FILTER CHIPS ─────────────────────────────────────────────────── */}
      {auditResult && auditResult.issuesCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {[
            { id: "ALL", label: `All Flagged (${auditResult.issuesCount})` },
            { id: "UNCLOSED_LATEX", label: "Unclosed LaTeX Math ($)" },
            { id: "MISSING_ANSWER", label: "Missing Answer Key" },
            { id: "MISSING_DIAGRAM", label: "Missing Diagram Upload" },
            { id: "EMPTY_OPTION", label: "Blank MCQ Options" },
          ].map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFilterType(chip.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === chip.id
                  ? "bg-zinc-800 text-white shadow-xs"
                  : "bg-gray-100 hover:bg-gray-200 text-gray-600 border border-gray-200"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* ── FLAGGED ISSUES LIST ──────────────────────────────────────────── */}
      {auditResult && auditResult.issuesCount > 0 && (
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {filteredIssues.map((issue) => (
            <div
              key={issue.id}
              className="p-4 rounded-xl border border-rose-200 bg-rose-50/20 hover:bg-rose-50/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-rose-100 text-rose-800">
                    {issue.issueType.replace("_", " ")}
                  </span>
                  {issue.examName && (
                    <span className="text-xs font-bold text-gray-800">
                      {issue.examName}
                    </span>
                  )}
                  {issue.shift && (
                    <span className="text-xs text-gray-500 font-mono">
                      • {issue.shift}
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-700 font-mono line-clamp-1 bg-white/70 px-2 py-1 rounded border border-gray-200">
                  {issue.questionText}
                </p>

                <p className="text-[11px] text-rose-700 font-medium">
                  {issue.detail}
                </p>
              </div>

              <Link
                href={`/admin/questions?search=${encodeURIComponent(issue.questionText.slice(0, 30))}`}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 text-indigo-600 text-xs font-bold rounded-xl border border-indigo-200 shadow-xs transition-all active:scale-[0.98]"
              >
                <span>Fix in Live Editor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
