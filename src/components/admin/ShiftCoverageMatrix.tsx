"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  Layers,
  ArrowRight,
  ShieldCheck,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import {
  getExamShiftCoverageAction,
  ExamShiftCoverageData,
  ShiftCoverageItem,
} from "@/actions/admin";

interface ShiftCoverageMatrixProps {
  initialExam?: string;
  initialYear?: number;
  availableExams?: string[];
  onSelectShiftForIngest?: (exam: string, year: number, shiftName: string) => void;
}

export default function ShiftCoverageMatrix({
  initialExam = "SSC CGL (Tier 1)",
  initialYear,
  availableExams = [],
  onSelectShiftForIngest,
}: ShiftCoverageMatrixProps) {
  const [selectedExam, setSelectedExam] = useState<string>(initialExam);
  const [selectedYear, setSelectedYear] = useState<number | undefined>(initialYear);
  const [coverageData, setCoverageData] = useState<ExamShiftCoverageData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LIVE" | "INCOMPLETE" | "STAGED">("ALL");
  const [isPending, startTransition] = useTransition();

  const loadCoverage = (exam: string, year?: number) => {
    setLoading(true);
    startTransition(async () => {
      try {
        const res = await getExamShiftCoverageAction(exam, year);
        if (res.success && res.data) {
          setCoverageData(res.data);
          setSelectedYear(res.data.year);
        } else {
          setCoverageData(null);
        }
      } catch (err) {
        console.error("Failed to load shift coverage", err);
        setCoverageData(null);
      } finally {
        setLoading(false);
      }
    });
  };

  useEffect(() => {
    loadCoverage(selectedExam, selectedYear);
  }, [selectedExam]);

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    loadCoverage(selectedExam, year);
  };

  // Filtered shifts
  const filteredShifts = (coverageData?.shifts || []).filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return s.shiftName.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <section className="bg-white rounded-2xl shadow-xs border border-gray-200 p-6 sm:p-8 space-y-6">
      
      {/* ── HEADER & CONTROLS ────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Shift Coverage Radar
            </span>
            <span className="text-gray-300">•</span>
            <span className="text-xs font-mono text-gray-500">
              Official Shift Inventory & Gaps
            </span>
          </div>
          <h2 className="text-xl font-black text-gray-900 tracking-tight">
            Official Shift Coverage Matrix
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Identify ingested CBT shifts, detect missing papers, and verify question counts across years.
          </p>
        </div>

        {/* Exam Selector */}
        <div className="flex items-center gap-2">
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="px-3.5 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:ring-2 focus:ring-blue-500 transition-colors"
          >
            {availableExams.length > 0 ? (
              availableExams.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))
            ) : (
              <>
                <option value="SSC CGL (Tier 1)">SSC CGL (Tier 1)</option>
                <option value="JEE Main">JEE Main</option>
                <option value="RRB NTPC Graduate (CBT 1)">RRB NTPC Graduate (CBT 1)</option>
                <option value="SSC CHSL (Tier 1)">SSC CHSL (Tier 1)</option>
                <option value="SSC GD Constable">SSC GD Constable</option>
                <option value="RRB Group D">RRB Group D</option>
                <option value="NEET (UG)">NEET (UG)</option>
              </>
            )}
          </select>

          <button
            onClick={() => loadCoverage(selectedExam, selectedYear)}
            disabled={loading}
            className="p-2 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-600 transition-colors"
            title="Refresh shift inventory"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* ── YEAR SELECTOR PILLS ──────────────────────────────────────────── */}
      {coverageData?.availableYears && coverageData.availableYears.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-xs font-mono text-gray-400 font-semibold shrink-0 mr-1">
            EXAM YEAR:
          </span>
          {coverageData.availableYears.map((yr) => {
            const isSelected = yr === selectedYear;
            return (
              <button
                key={yr}
                onClick={() => handleYearChange(yr)}
                className={`px-3 py-1 rounded-xl text-xs font-mono font-bold transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? "bg-zinc-900 text-white shadow-xs"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200"
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      )}

      {/* ── COVERAGE TELEMETRY CARDS ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
          <span className="text-[10px] font-mono uppercase text-gray-400 block">
            TOTAL SHIFTS
          </span>
          <span className="text-lg font-black text-gray-900">
            {coverageData?.shifts?.length || 0}
          </span>
          <span className="text-[10px] text-gray-500 block mt-0.5">
            Shift Slots Ingested
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
          <span className="text-[10px] font-mono uppercase text-emerald-600 block font-bold">
            LIVE COMPLETE
          </span>
          <span className="text-lg font-black text-emerald-800">
            {coverageData?.liveShiftsCount || 0}
          </span>
          <span className="text-[10px] text-emerald-700 block mt-0.5">
            Full Official Pattern
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
          <span className="text-[10px] font-mono uppercase text-amber-600 block font-bold">
            IN REVIEW / STAGED
          </span>
          <span className="text-lg font-black text-amber-800">
            {coverageData?.stagedShiftsCount || 0}
          </span>
          <span className="text-[10px] text-amber-700 block mt-0.5">
            Waiting in Staging
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-purple-50/60 border border-purple-200">
          <span className="text-[10px] font-mono uppercase text-purple-600 block font-bold">
            YEAR Q-POOL
          </span>
          <span className="text-lg font-black text-purple-900">
            {coverageData?.totalLiveQuestions?.toLocaleString() || 0}
          </span>
          <span className="text-[10px] text-purple-700 block mt-0.5">
            Questions in {selectedYear}
          </span>
        </div>
      </div>

      {/* ── FILTER & SEARCH BAR ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search shifts (e.g. 'Jan 27', 'Shift 1')..."
            className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {(["ALL", "LIVE", "STAGED", "INCOMPLETE"] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                statusFilter === filter
                  ? "bg-zinc-800 text-white"
                  : "bg-gray-100 hover:bg-gray-200 text-gray-600"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* ── SHIFT MATRIX CARDS GRID ──────────────────────────────────────── */}
      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-2">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          <span>Auditing shift coverage for {selectedExam}...</span>
        </div>
      ) : filteredShifts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {filteredShifts.map((shift, idx) => {
            const isLive = shift.status === "LIVE";
            const isStaged = shift.status === "STAGED";
            const isIncomplete = shift.status === "INCOMPLETE";

            return (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                  isLive
                    ? "bg-white border-gray-200 hover:border-emerald-400 hover:shadow-xs"
                    : isStaged
                    ? "bg-amber-50/50 border-amber-300 hover:border-amber-400"
                    : "bg-rose-50/40 border-rose-200 hover:border-rose-400"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full ${
                        isLive
                          ? "bg-emerald-100 text-emerald-700"
                          : isStaged
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {shift.status}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-gray-700">
                      {shift.questionsCount} Qs
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-gray-900 leading-snug line-clamp-2">
                    {shift.shiftName}
                  </h4>
                </div>

                <div className="pt-3 mt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                  {isStaged ? (
                    <Link
                      href="/admin/review"
                      className="text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1"
                    >
                      <span>Review Staging</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ) : (
                    <Link
                      href={`/admin/questions?search=${encodeURIComponent(shift.shiftName)}`}
                      className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                    >
                      <span>Inspect Qs</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}

                  {isIncomplete && onSelectShiftForIngest && (
                    <button
                      onClick={() => onSelectShiftForIngest(selectedExam, selectedYear || 2024, shift.shiftName)}
                      className="text-rose-600 hover:text-rose-800 font-bold text-[10px]"
                    >
                      + Re-upload
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-10 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-200">
          No shifts match your search query or filter.
        </div>
      )}
    </section>
  );
}
