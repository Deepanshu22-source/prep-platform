"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getExamQuestions } from "@/actions/exam";
import MathText from "@/components/MathText";
import { 
  Printer, 
  ArrowLeft, 
  CheckCircle2, 
  Sparkles, 
  FileText, 
  Eye, 
  EyeOff, 
  Maximize2, 
  Minimize2,
  BookOpen,
  Award,
  Download
} from "lucide-react";
import QRCode from "qrcode";
import { isBoardExam, parseBoardRubric } from "@/lib/boardExam";
import { getExamBenchmark } from "@/lib/analytics/examBenchmarks";
import { normalizeOfficialKey } from "@/lib/examUtils";
import { parseExplanation } from "@/lib/hintEngine";

function getConductingBodyFullTitle(conductingBody: string, isBoard: boolean): string {
  const b = (conductingBody || "").toUpperCase();
  if (isBoard || b === "CBSE") return "CENTRAL BOARD OF SECONDARY EDUCATION (CBSE)";
  if (b === "CISCE") return "COUNCIL FOR THE INDIAN SCHOOL CERTIFICATE EXAMINATIONS (CISCE)";
  if (b === "SSC") return "STAFF SELECTION COMMISSION (SSC)";
  if (b === "RRB") return "RAILWAY RECRUITMENT BOARD (RRB)";
  if (b === "IBPS") return "INSTITUTE OF BANKING PERSONNEL SELECTION (IBPS)";
  if (b === "SBI") return "STATE BANK OF INDIA — CENTRAL RECRUITMENT (SBI)";
  if (b === "RBI") return "RESERVE BANK OF INDIA SERVICES BOARD (RBI)";
  if (b === "UPSC") return "UNION PUBLIC SERVICE COMMISSION (UPSC)";
  if (b.includes("IIT")) return "INDIAN INSTITUTES OF TECHNOLOGY — JEE (ADVANCED)";
  if (b.includes("BITS")) return "BIRLA INSTITUTE OF TECHNOLOGY & SCIENCE (BITS PILANI)";
  return "NATIONAL TESTING AGENCY (NTA)";
}

function formatSubjectiveAnswer(ans: string = ""): string {
  if (!ans) return "Official Model Answer on file.";
  return ans
    .replace(/\[Part 1 Answer\]/gi, "**Part 1 Solution:**\n")
    .replace(/\[Part 2 Answer\]/gi, "\n\n**OR (Alternative Option Solution):**\n")
    .replace(/^Ans\.?\s*/i, "")
    .trim();
}

function PrintPaperContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const exam = searchParams.get("exam") || "Official Examination";
  const title = searchParams.get("title") || exam;
  const rawType = searchParams.get("type");
  const chapterId = searchParams.get("chapterId") || undefined;
  const subjectId = searchParams.get("subjectId") || undefined;
  const sectionId = searchParams.get("sectionId") || undefined;
  const type = rawType || (chapterId ? "chapter" : (sectionId ? "section" : (subjectId ? "subject" : "full")));
  const yearParam = searchParams.get("year");
  const year = yearParam && yearParam !== "null" ? parseInt(yearParam, 10) : undefined;
  const shift = searchParams.get("shift") || undefined;
  const solutionsParam = searchParams.get("solutions");
  const initialCountParam = searchParams.get("count");
  const scopeParam = searchParams.get("scope") || "all";
  const [selectedScope, setSelectedScope] = useState<string>(scopeParam);

  const cleanChapterName = (title || exam || "Official Examination")
    .replace(/\s+Practice$/i, "")
    .replace(/^CBSE\s+Class\s+12\s+Biology\s*[-–:]\s*/i, "")
    .replace(/\s*\(\d{4}[-–]\d{4}\)$/i, "")
    .trim();

  const safeExamPrefix = exam
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");
  const safeFilePrefix = cleanChapterName
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  const scopeLabel = selectedScope === "unique" ? "Unique_Questions" : "All_Questions";
  const isLegacyCbse12 = /cbse.*12/i.test(exam);
  const pdfDownloadName = isLegacyCbse12
    ? `${safeFilePrefix}_${scopeLabel}_CBSE_Class12_PYQs.pdf`
    : `${safeExamPrefix}_${safeFilePrefix}_${scopeLabel}_PYQs.pdf`;

  // Dynamically set document.title so browser's native Print / Save as PDF suggests the exact exam & chapter name
  useEffect(() => {
    const docTitle = pdfDownloadName.replace(/\.pdf$/i, "");
    document.title = docTitle;
    return () => {
      document.title = "PrepPlatform — Exam Prep & Mock Tests";
    };
  }, [pdfDownloadName]);

  const handlePrint = () => {
    const docTitle = pdfDownloadName.replace(/\.pdf$/i, "");
    document.title = docTitle;
    window.print();
  };

  // In print view: if not explicitly specified, default to "all" for chapters/sections/subjects so the full bank prints!
  const defaultCount = (type === "chapter" || chapterId || type === "section" || type === "subject") ? "all" : (initialCountParam || "all");
  const [selectedCount, setSelectedCount] = useState<string>(initialCountParam || defaultCount);

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<any[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [showSolutions, setShowSolutions] = useState(solutionsParam === "1");
  const [isCompact, setIsCompact] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  // Generate QR code pointing to the exact online paper/chapter
  useEffect(() => {
    async function makeQr() {
      try {
        const origin = typeof window !== "undefined" ? window.location.origin : "https://prep-platform-gray.vercel.app";
        const qrParams = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
        qrParams.delete("solutions");
        qrParams.delete("title");
        const qs = qrParams.toString();
        const qr = await QRCode.toDataURL(`${origin}/exam${qs ? `?${qs}` : ""}`, {
          margin: 1,
          width: 80,
          color: { dark: "#111827", light: "#ffffff" }
        });
        setQrDataUrl(qr);
      } catch {
        // Fallback
      }
    }
    makeQr();
  }, [exam, type, chapterId, subjectId, sectionId, year, shift]);

  // Fetch Questions
  useEffect(() => {
    async function fetchPaper() {
      setLoading(true);
      try {
        const countArg = selectedCount === "all" ? "all" : (parseInt(selectedCount, 10) || "all");
        const filterArg = selectedScope === "unique" ? "unique" : undefined;
        const res = await getExamQuestions(
          exam, 
          type, 
          chapterId, 
          subjectId, 
          sectionId, 
          year, 
          shift && shift !== "null" ? shift : undefined,
          countArg,
          undefined,
          filterArg
        );
        if (res.questions) {
          setQuestions(res.questions);
          setTotalAvailable(res.totalCount || res.questions.length);
        }
      } catch (err) {
        console.error("Print fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchPaper();
  }, [exam, type, chapterId, subjectId, sectionId, year, shift, selectedCount, selectedScope]);

  const isBoard = isBoardExam(exam);
  const examBenchmark = getExamBenchmark(exam);
  const totalMarks = questions.reduce((acc, q, idx) => {
    const qm = Number(
      (q.aiExplanation as any)?.marks ??
      (isBoard && type === "full"
        ? idx < 16
          ? 1
          : idx < 21
          ? 2
          : idx < 28
          ? 3
          : idx < 30
          ? 4
          : 5
        : isBoard
        ? 1
        : examBenchmark.posMarks)
    );
    return acc + qm;
  }, 0);

  return (
    <div className="min-h-screen print:min-h-0 print:h-auto print:overflow-visible bg-[#070913] text-zinc-900 font-sans print:bg-white print:text-black">
      
      {/* ============================================================== */}
      {/* FLOATING ACTION BAR (HIDDEN IN PRINT)                          */}
      {/* ============================================================== */}
      <header className="sticky top-0 z-50 print:hidden bg-[#0c0e1a]/90 backdrop-blur-md border-b border-white/[0.08] px-4 py-3 text-white shadow-xl">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-300 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="text-sm font-bold text-white line-clamp-1">{title}</h1>
              <p className="text-[11px] font-mono text-zinc-400">
                {questions.length} {totalAvailable > 0 && totalAvailable !== questions.length ? `of ${totalAvailable} Questions` : "Questions"} • {totalMarks} Total Marks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Scope Switcher: All Questions vs Unique Questions */}
            {(type === "chapter" || type === "subject") && (
              <div className="flex items-center gap-1 bg-white/[0.06] p-1 rounded-xl border border-white/[0.08]">
                <button
                  onClick={() => setSelectedScope("all")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer ${
                    selectedScope === "all"
                      ? "bg-blue-600 text-white font-bold shadow-sm"
                      : "text-zinc-300 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  All Questions
                </button>
                <button
                  onClick={() => setSelectedScope("unique")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer ${
                    selectedScope === "unique"
                      ? "bg-emerald-500 text-black font-bold shadow-sm"
                      : "text-zinc-300 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  Unique Questions
                </button>
              </div>
            )}

            {/* Quick Question Count Switcher (For large sets like chapters) */}
            {totalAvailable > 25 && (
              <div className="flex items-center gap-1 bg-white/[0.06] p-1 rounded-xl border border-white/[0.08]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 px-2 font-bold hidden md:inline">
                  Export:
                </span>
                {[
                  { label: `All (${totalAvailable})`, value: "all" },
                  { label: "25 Qs", value: "25" },
                  ...(totalAvailable >= 50 ? [{ label: "50 Qs", value: "50" }] : []),
                  ...(totalAvailable >= 100 ? [{ label: "100 Qs", value: "100" }] : []),
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSelectedCount(opt.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer ${
                      selectedCount === opt.value
                        ? "bg-emerald-500 text-black font-bold shadow-sm"
                        : "text-zinc-300 hover:text-white hover:bg-white/[0.08]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Toggle Solutions */}
            <button
              onClick={() => setShowSolutions(prev => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                showSolutions 
                  ? "bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.25)]" 
                  : "bg-white/[0.06] text-zinc-400 border-white/[0.08] hover:text-white"
              }`}
            >
              {showSolutions ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showSolutions ? "Solutions: ON" : "Solutions: OFF"}</span>
            </button>

            {/* Toggle Compact Spacing */}
            <button
              onClick={() => setIsCompact(prev => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                isCompact
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-white/[0.06] text-zinc-400 border-white/[0.08] hover:text-white"
              }`}
              title="Compact spacing saves paper sheets when printing"
            >
              {isCompact ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isCompact ? "Compact (Eco)" : "Standard"}</span>
            </button>

            {/* Direct High-Res PDF Download with Graceful Fallback */}
            <button
              onClick={async () => {
                try {
                  const check = await fetch(`/downloads/${pdfDownloadName}`, { method: "HEAD" });
                  if (check.ok) {
                    const link = document.createElement("a");
                    link.href = `/downloads/${pdfDownloadName}`;
                    link.download = pdfDownloadName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  } else {
                    handlePrint();
                  }
                } catch {
                  handlePrint();
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs tracking-wide flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
              title={`Download ${cleanChapterName} (${selectedScope === "unique" ? "Unique Questions" : "All Questions"}) PDF directly`}
            >
              <Download className="w-4 h-4" />
              <span>Download {selectedScope === "unique" ? "Unique Qs" : "All Qs"} (.PDF)</span>
            </button>

            {/* Print Trigger */}
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black text-xs font-black tracking-wide flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.35)] transition-all cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
          </div>

        </div>
      </header>

      {/* ============================================================== */}
      {/* PRINTABLE PAPER BODY (A4 OPTIMIZED)                           */}
      {/* ============================================================== */}
      <main className="max-w-[210mm] print:max-w-none print:w-full mx-auto p-4 sm:p-8 print:p-0 bg-white shadow-2xl print:shadow-none min-h-[297mm] print:min-h-0 print:h-auto print:overflow-visible">
        
        {loading ? (
          <div className="text-center py-32 space-y-3">
            <div className="w-8 h-8 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-mono text-zinc-500">Preparing publication-grade examination paper...</p>
          </div>
        ) : questions.length === 0 ? (
          <div className="text-center py-24 space-y-3">
            <BookOpen className="w-10 h-10 text-zinc-400 mx-auto" />
            <h2 className="text-base font-bold text-zinc-900">No Questions Found for this Selection</h2>
            <p className="text-xs text-zinc-600 max-w-sm mx-auto">
              Please choose another examination set or check your filters in the library.
            </p>
          </div>
        ) : (
          <div className={`space-y-6 ${isCompact ? "text-xs" : "text-sm"} text-zinc-900`}>
            
            {/* OFFICIAL EXAMINATION HEADER */}
            <div className="border-b-2 border-black pb-4 text-center space-y-1.5 font-sans">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 uppercase tracking-widest border-b border-zinc-300 pb-1.5">
                <span>Roll No: _________________________</span>
                <span>Code No: {shift ? shift.replace(/[^0-9A-Za-z/-]/g, "").slice(0, 14) || "SET-01" : "SET-01"}</span>
                <span>Series: {isBoard ? `${examBenchmark.conductingBody}/2026` : `${examBenchmark.conductingBody}/CBT`}</span>
              </div>

              <h1 className="text-lg sm:text-xl font-sans font-black tracking-wider uppercase pt-2 text-zinc-900">
                {getConductingBodyFullTitle(examBenchmark.conductingBody, isBoard)}
              </h1>
              <h2 className="text-base font-sans font-bold uppercase tracking-wide text-zinc-800">
                {title.toUpperCase()}
              </h2>

              <div className="flex items-center justify-between text-xs font-bold pt-2 border-t border-zinc-200">
                <span>Time Allowed: {type === "chapter" ? "Self-Paced / Comprehensive Practice" : `${examBenchmark.durationMinutes} Mins`}</span>
                <span>Maximum Marks: {totalMarks > 0 ? totalMarks : examBenchmark.maxMarks}</span>
              </div>
            </div>

            {/* GENERAL INSTRUCTIONS */}
            <div className="p-3.5 bg-zinc-50 border border-zinc-300 rounded-lg text-[11px] leading-relaxed space-y-1 font-sans print:bg-white print:border-zinc-400">
              <p className="font-bold uppercase tracking-wider text-[10px] text-zinc-700">General Instructions:</p>
              <ol className="list-decimal list-inside space-y-0.5 text-zinc-700">
                <li>Immediately check that this question paper contains <strong>{questions.length} questions</strong>.</li>
                <li>Please write down the <strong>Serial Number of the question</strong> before attempting it in your answer booklet.</li>
                <li>{isBoard ? "15 minutes reading time has been allotted. Students should not write any answer during this period." : "Each correct response carries marks as per official scoring scheme."}</li>
                <li>Use of electronic calculators or unauthorized mathematical aids is strictly prohibited.</li>
              </ol>
            </div>

            {/* SECTION DIVIDER */}
            {(!isBoard || type !== "full") && (
              <div className="text-center my-4 border-t-2 border-b-2 border-black py-1">
                <span className="font-sans font-extrabold uppercase tracking-widest text-xs">
                  {type === "chapter" 
                    ? (selectedScope === "unique" ? "CHAPTER PRACTICE — UNIQUE QUESTIONS MASTER BANK" : "COMPLETE CHAPTER ARCHIVE — ALL QUESTIONS & OFFICIAL SETS")
                    : "EXAMINATION QUESTIONS"}
                </span>
              </div>
            )}

            {/* QUESTIONS LIST */}
            <div className="space-y-6 print:space-y-5">
              {questions.map((q, idx) => {
                const qMarks = Number(
                  q.marks ??
                  (q.aiExplanation as any)?.marks ??
                  (isBoard && type === "full"
                    ? idx < 16
                      ? 1
                      : idx < 21
                      ? 2
                      : idx < 28
                      ? 3
                      : idx < 30
                      ? 4
                      : 5
                    : isBoard
                    ? 1
                    : examBenchmark.posMarks)
                );
                const rubric = isBoard && q.type === "SUBJECTIVE" ? parseBoardRubric(q.correctAnswer, qMarks) : null;
                const hasOptA = Boolean(q.optA && q.optA.trim());
                const hasOptB = Boolean(q.optB && q.optB.trim());
                const hasOptC = Boolean(q.optC && q.optC.trim());
                const hasOptD = Boolean(q.optD && q.optD.trim());
                const validOptionsCount = Number(hasOptA) + Number(hasOptB) + Number(hasOptC) + Number(hasOptD);
                const isMcq = q.type !== "SUBJECTIVE" && validOptionsCount >= 2;
                const maxOptLen = Math.max(
                  (q.optA || "").length,
                  (q.optB || "").length,
                  (q.optC || "").length,
                  (q.optD || "").length
                );
                const isSingleColOptions = maxOptLen > 40;

                // Section Headers for Board Exams (Sections A to E) ONLY for full mocks
                const showSectionHeader = isBoard && type === "full" && (
                  idx === 0 || idx === 16 || idx === 21 || idx === 28 || idx === 30
                );
                const sectionTitle = 
                  idx === 0 ? "SECTION A — Questions 1 to 16 are Multiple Choice Questions of 1 mark each" :
                  idx === 16 ? "SECTION B — Questions 17 to 21 are Short Answer Questions of 2 marks each" :
                  idx === 21 ? "SECTION C — Questions 22 to 28 are Short Answer Questions of 3 marks each" :
                  idx === 28 ? "SECTION D — Questions 29 and 30 are Case-based Questions of 4 marks each" :
                  "SECTION E — Questions 31 to 33 are Long Answer Questions of 5 marks each";

                return (
                  <React.Fragment key={q.id || idx}>
                    {showSectionHeader && (
                      <div className="text-center my-6 border-t-2 border-black py-1.5 break-inside-avoid">
                        <span className="font-sans font-bold uppercase tracking-wider text-xs block text-zinc-900">
                          {sectionTitle}
                        </span>
                      </div>
                    )}
                    {type === "chapter" && (idx === 0 || q.year !== questions[idx - 1]?.year) && q.year && (
                      <div className="flex items-center gap-3 my-6 pt-3 border-t-2 border-black break-inside-avoid">
                        <span className="font-sans font-extrabold text-xs uppercase tracking-wider text-black bg-zinc-100 px-3 py-1 rounded border border-zinc-400">
                          {examBenchmark.conductingBody} {q.year} Examination Questions
                        </span>
                        <div className="h-[1px] flex-1 bg-zinc-300" />
                      </div>
                    )}
                    <div 
                      className="break-inside-avoid page-break-inside-avoid pb-6 mb-6 border-b border-zinc-300 print:pb-5 print:mb-5 last:border-b-0 space-y-3 font-sans"
                    >
                    {/* Question Header & Marks */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="font-sans font-bold shrink-0 text-sm text-zinc-950">
                          Q. {idx + 1}.
                        </span>
                        <div className="font-sans leading-relaxed text-zinc-900 flex-1">
                          <MathText content={q.text} imageUrls={q.imageUrls || []} className="font-sans text-zinc-900" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                        {type === "chapter" && q.year && (
                          <span className="font-mono text-[10px] font-bold text-zinc-600 bg-zinc-100 print:bg-zinc-100 border border-zinc-300 px-1.5 py-0.5 rounded">
                            {q.year}
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-zinc-700 shrink-0 border border-zinc-400 px-1.5 py-0.5 rounded">
                          [{qMarks}]
                        </span>
                      </div>
                    </div>

                    {/* Diagrams (Fallback if not already embedded inline in text) */}
                    {q.imageUrls && q.imageUrls.length > 0 && !q.text?.includes("[IMAGE_") && (
                      <div className="flex flex-wrap gap-3 my-3 justify-center">
                        {q.imageUrls.map((imgUrl: string, imgIdx: number) => (
                          <img
                            key={imgIdx}
                            src={imgUrl}
                            alt={`Figure Q${idx + 1}`}
                            className="max-h-56 w-auto object-contain border border-zinc-300 rounded p-1.5 bg-white"
                          />
                        ))}
                      </div>
                    )}

                    {/* MCQ Options (Dynamic Single-Column vs Two-Column Clean Grid) */}
                    {isMcq && (
                      <div className={`font-sans text-xs ${
                        isSingleColOptions 
                          ? "space-y-2.5 pl-7" 
                          : "grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 pl-7"
                      }`}>
                        {hasOptA && (
                          <div className="flex items-start gap-2">
                            <span className="font-mono font-bold shrink-0 text-zinc-900">(A)</span>
                            <div className="flex-1">
                              <MathText content={q.optA} imageUrls={[]} className="text-zinc-800" />
                            </div>
                          </div>
                        )}
                        {hasOptB && (
                          <div className="flex items-start gap-2">
                            <span className="font-mono font-bold shrink-0 text-zinc-900">(B)</span>
                            <div className="flex-1">
                              <MathText content={q.optB} imageUrls={[]} className="text-zinc-800" />
                            </div>
                          </div>
                        )}
                        {hasOptC && (
                          <div className="flex items-start gap-2">
                            <span className="font-mono font-bold shrink-0 text-zinc-900">(C)</span>
                            <div className="flex-1">
                              <MathText content={q.optC} imageUrls={[]} className="text-zinc-800" />
                            </div>
                          </div>
                        )}
                        {hasOptD && (
                          <div className="flex items-start gap-2">
                            <span className="font-mono font-bold shrink-0 text-zinc-900">(D)</span>
                            <div className="flex-1">
                              <MathText content={q.optD} imageUrls={[]} className="text-zinc-800" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* VERIFIED SOLUTIONS & ANSWER KEY (WHEN TOGGLED) */}
                    {showSolutions && (
                      <div className="mt-3 p-3 bg-emerald-50/70 border border-emerald-300 rounded text-xs space-y-1.5 print:bg-zinc-50 print:border-zinc-400 font-sans">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-emerald-800 print:text-black border-b border-emerald-200 pb-1">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 print:text-black" />
                            <span>Verified Answer Key</span>
                          </span>
                          <span>[{qMarks} Mark{qMarks > 1 ? "s" : ""}]</span>
                        </div>

                        {/* Correct Answer Text */}
                        {isMcq ? (
                          <div className="space-y-1.5 pt-1">
                            {(() => {
                              const normKey = normalizeOfficialKey(q.correctAnswer, [
                                q.optA,
                                q.optB,
                                q.optC,
                                q.optD,
                                q.optE,
                              ]);
                              const resolvedLetter =
                                normKey.letter || q.correctAnswer?.trim().toUpperCase();
                              const optText =
                                resolvedLetter === "A"
                                  ? q.optA
                                  : resolvedLetter === "B"
                                  ? q.optB
                                  : resolvedLetter === "C"
                                  ? q.optC
                                  : resolvedLetter === "D"
                                  ? q.optD
                                  : resolvedLetter === "E"
                                  ? q.optE
                                  : null;
                              const parsedExp = parseExplanation(q.aiExplanation);
                              const richSolution =
                                parsedExp?.stepByStep ||
                                parsedExp?.examTrick ||
                                parsedExp?.text ||
                                q.aiExplanation?.explanation ||
                                "";
                              return (
                                <>
                                  <div className="flex flex-wrap items-center gap-2 font-sans text-xs font-bold text-emerald-950 print:text-black">
                                    <span className="px-1.5 py-0.5 bg-emerald-100 print:bg-zinc-200 border border-emerald-400 print:border-black rounded text-[11px] font-mono font-bold">
                                      Correct Option: ({resolvedLetter})
                                    </span>
                                    {optText && (
                                      <span className="font-sans italic text-zinc-800 print:text-black">
                                        — <MathText content={optText} imageUrls={[]} className="inline text-zinc-800 print:text-black" />
                                      </span>
                                    )}
                                  </div>
                                  {richSolution && (
                                    <div className="text-[11px] font-sans text-zinc-700 print:text-zinc-800 pt-1.5 border-t border-emerald-200 print:border-zinc-300 space-y-1">
                                      {parsedExp?.formula && (
                                        <div className="font-semibold">
                                          <MathText content={parsedExp.formula} imageUrls={[]} className="text-zinc-800 print:text-black" />
                                        </div>
                                      )}
                                      <MathText content={richSolution} imageUrls={[]} className="text-zinc-700 print:text-zinc-800" />
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="pt-1 font-sans text-xs text-zinc-900 leading-relaxed">
                            <MathText 
                              content={formatSubjectiveAnswer(rubric?.topperModelAnswer || q.correctAnswer)} 
                              imageUrls={[]} 
                              className="font-sans text-zinc-900"
                            />
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                </React.Fragment>
              );
            })}
            </div>

            {/* PRINT WATERMARK & ATTRIBUTION FOOTER */}
            <div className="pt-8 mt-12 border-t-2 border-black flex items-center justify-between gap-4 font-sans text-[11px] text-zinc-600">
              <div className="space-y-0.5">
                <p className="font-bold text-black uppercase tracking-wider">
                  PrepPlatform.in • India's Premier Board & Competitive Exam System
                </p>
                <p className="text-[10px] text-zinc-500">
                  Solve online or evaluate your handwritten answer booklet with our Official Step Valuation.
                </p>
              </div>

              {qrDataUrl && (
                <div className="flex items-center gap-2 border border-zinc-300 p-1 rounded bg-white">
                  <img src={qrDataUrl} alt="Online Test QR" className="w-12 h-12" />
                  <div className="text-[9px] font-mono leading-tight">
                    <p className="font-bold">Scan with Phone</p>
                    <p className="text-zinc-500">To check AI Score</p>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* Modern Plus Jakarta Sans Examination Typography & Page Margin Rules */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 12mm 12mm 12mm;
          }
          html, body {
            font-family: var(--font-sans), "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            color: #000000 !important;
            background: #ffffff !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            scroll-behavior: auto !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          div, main, section, article {
            min-height: 0 !important;
            height: auto !important;
            overflow: visible !important;
          }
          .break-inside-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

    </div>
  );
}

export default function PrintPaperPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono text-xs">
        Loading examination printer...
      </div>
    }>
      <PrintPaperContent />
    </Suspense>
  );
}
