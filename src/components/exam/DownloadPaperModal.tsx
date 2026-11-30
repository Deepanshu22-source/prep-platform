"use client";

import React, { useState } from "react";
import { FileDown, Printer, CheckCircle2, BookOpen, Sparkles, X, ExternalLink, ArrowRight } from "lucide-react";
import { AppleModal } from "@/components/ui";

interface DownloadPaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  testTitle: string;
  examName: string;
  year?: number | string;
  shift?: string;
  testUrl: string;
  questionCount?: number;
}

export default function DownloadPaperModal({
  isOpen,
  onClose,
  testTitle,
  examName,
  year,
  shift,
  testUrl,
  questionCount,
}: DownloadPaperModalProps) {
  const [selectedCount, setSelectedCount] = useState<string>("all");
  const [selectedScope, setSelectedScope] = useState<"all" | "unique">("all");

  // Clean chapter name from testTitle
  const cleanChapterName = (testTitle || examName || "CBSE Examination")
    .replace(/\s+Practice$/i, "")
    .replace(/^CBSE\s+Class\s+12\s+Biology\s*[-–:]\s*/i, "")
    .replace(/\s*\(\d{4}[-–]\d{4}\)$/i, "")
    .trim();

  const safeFilePrefix = cleanChapterName
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  const scopeLabel = selectedScope === "unique" ? "Unique_Questions" : "All_Questions";
  const downloadFileName = `${safeFilePrefix}_${scopeLabel}_CBSE_Class12_PYQs.pdf`;
  const precompiledDownloadUrl = `/downloads/${downloadFileName}`;

  if (!isOpen) return null;

  // Extract query parameters from testUrl to construct print link
  const getPrintUrl = (withSolutions: boolean) => {
    let printUrl = "/exam/print";
    const qIndex = testUrl.indexOf("?");
    const queryString = qIndex !== -1 ? testUrl.slice(qIndex + 1) : "";
    const params = new URLSearchParams(queryString);
    
    params.set("exam", examName);
    params.set("title", cleanChapterName);
    if (year) params.set("year", String(year));
    if (shift) params.set("shift", shift);
    params.set("solutions", withSolutions ? "1" : "0");
    params.set("count", selectedCount);
    params.set("scope", selectedScope);
    
    return `${printUrl}?${params.toString()}`;
  };

  const handleOpenPrint = (withSolutions: boolean) => {
    const url = getPrintUrl(withSolutions);
    window.open(url, "_blank");
    onClose();
  };

  return (
    <AppleModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      surfaceClassName="bg-[#0c0e17] border border-white/[0.12] text-white"
      className="overflow-hidden"
    >
      {/* Glow Ambient background */}
      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-48 h-48 rounded-full bg-purple-500/15 blur-3xl pointer-events-none" />

      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close download modal"
        className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
            <FileDown className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold block">
              Official Examination Export
            </span>
            <h2 className="text-lg font-bold text-white tracking-tight">Download PYQ Paper (PDF)</h2>
          </div>
        </div>

        {/* Test details pill */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] mb-4">
          <p className="text-xs font-semibold text-zinc-200 line-clamp-1">{testTitle}</p>
          <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-zinc-400">
            <span>{examName}</span>
            {year && <span>• 📅 {year}</span>}
            {shift && <span>• ⚡ {shift}</span>}
            {questionCount && <span>• 📝 {questionCount} Questions</span>}
          </div>
        </div>

        {/* Question Collection: All Questions vs Unique Questions */}
        <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-300">
              PDF Question Scope:
            </span>
            <span className="text-[11px] font-mono text-emerald-400 font-semibold">
              {selectedScope === "all" ? "All Questions (All Sets)" : "Unique Questions (Deduplicated)"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSelectedScope("all")}
              className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                selectedScope === "all"
                  ? "bg-blue-500/20 border-blue-500 text-white shadow-sm"
                  : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-white">All Questions</span>
                {selectedScope === "all" && <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />}
              </div>
              <p className="text-[10px] text-zinc-400 leading-tight">Every question including all CBSE sets</p>
            </button>
            <button
              type="button"
              onClick={() => setSelectedScope("unique")}
              className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                selectedScope === "unique"
                  ? "bg-emerald-500/20 border-emerald-500 text-white shadow-sm"
                  : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-white">Unique Questions</span>
                {selectedScope === "unique" && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </div>
              <p className="text-[10px] text-zinc-400 leading-tight">Curated master bank • Zero repeated set questions</p>
            </button>
          </div>
        </div>

        {/* Question Scope Picker (for large chapters / subjects) */}
        {questionCount && questionCount > 25 && (
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-300">
                Questions to Include:
              </span>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                {selectedCount === "all" ? `All ${questionCount} Questions` : `${selectedCount} Questions`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSelectedCount("all")}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold font-mono text-center transition-all cursor-pointer border ${
                  selectedCount === "all"
                    ? "bg-emerald-500 text-black font-bold border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]"
                    : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]"
                }`}
              >
                All ({questionCount})
              </button>
              <button
                type="button"
                onClick={() => setSelectedCount("25")}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold font-mono text-center transition-all cursor-pointer border ${
                  selectedCount === "25"
                    ? "bg-emerald-500 text-black font-bold border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]"
                    : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]"
                }`}
              >
                Sprint (25 Qs)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCount(questionCount >= 50 ? "50" : String(questionCount))}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold font-mono text-center transition-all cursor-pointer border ${
                  selectedCount === "50"
                    ? "bg-emerald-500 text-black font-bold border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]"
                    : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]"
                }`}
              >
                {questionCount >= 50 ? "Half (50 Qs)" : `${questionCount} Qs`}
              </button>
            </div>
          </div>
        )}

        {/* Direct Instant PDF Download Banner with Fallback */}
        <button
          type="button"
          onClick={async () => {
            try {
              const check = await fetch(precompiledDownloadUrl, { method: "HEAD" });
              if (check.ok) {
                const link = document.createElement("a");
                link.href = precompiledDownloadUrl;
                link.download = downloadFileName;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                onClose();
              } else {
                handleOpenPrint(false);
              }
            } catch {
              handleOpenPrint(false);
            }
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-black text-sm tracking-wide flex items-center justify-between shadow-[0_0_25px_rgba(16,185,129,0.3)] transition-all cursor-pointer active:scale-[0.99] mb-4 text-center group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-black/15 flex items-center justify-center">
              <FileDown className="w-5 h-5 text-black" />
            </div>
            <div className="text-left">
              <div className="font-extrabold text-black text-sm">
                Download {selectedScope === "unique" ? "Unique Questions" : "All Questions"} (.PDF)
              </div>
              <div className="text-[11px] font-mono text-black/80 font-bold">
                {selectedScope === "unique"
                  ? `${cleanChapterName} • Deduplicated Master Bank`
                  : `${cleanChapterName} • Complete Official Sets Archive`}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-1 transition-transform" />
        </button>

        <div className="relative flex py-2 items-center mb-2">
          <div className="flex-grow border-t border-white/[0.08]"></div>
          <span className="flex-shrink mx-3 text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold">
            Or Open Interactive Print View
          </span>
          <div className="flex-grow border-t border-white/[0.08]"></div>
        </div>

        <p className="text-xs font-medium text-zinc-400 mb-4">
          Choose how you would like to format your printable question paper:
        </p>

        {/* Option 1: Question Paper Only (No Spoilers) */}
        <div className="space-y-3">
          <button
            onClick={() => handleOpenPrint(false)}
            className="w-full text-left p-4 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/10 border border-white/[0.08] hover:border-emerald-500/40 transition-all group cursor-pointer shadow-sm relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                    📄 Question Paper Only (Printable Mock)
                  </span>
                  <span className="text-[9px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Recommended for Practice
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Authentic 2-column examination layout without answers or spoilers. Perfect for setting a 3-hour timer on your study table.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Option 2: Paper + Verified Solution Key */}
          <button
            onClick={() => handleOpenPrint(true)}
            className="w-full text-left p-4 rounded-2xl bg-white/[0.04] hover:bg-purple-500/10 border border-white/[0.08] hover:border-purple-500/40 transition-all group cursor-pointer shadow-sm relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors">
                    📘 Paper + Verified Solution Key
                  </span>
                  <span className="text-[9px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    With Answers
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Includes complete verified answer keys, model answers, and official marks after every question.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-purple-400 shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>

        {/* Footer info */}
        <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-zinc-400" />
            <span>Opens print-ready A4 PDF view in 1 click</span>
          </span>
          <span className="font-mono text-zinc-400">Zero Watermarks</span>
        </div>
    </AppleModal>
  );
}
