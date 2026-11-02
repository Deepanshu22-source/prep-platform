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
  Award
} from "lucide-react";
import QRCode from "qrcode";
import { isBoardExam, parseBoardRubric } from "@/lib/boardExam";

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

  // In print view: if not explicitly specified, default to "all" for chapters/sections/subjects so the full bank prints!
  const defaultCount = (type === "chapter" || chapterId || type === "section" || type === "subject") ? "all" : (initialCountParam || "all");
  const [selectedCount, setSelectedCount] = useState<string>(initialCountParam || defaultCount);

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<any[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [showSolutions, setShowSolutions] = useState(solutionsParam === "1");
  const [isCompact, setIsCompact] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  // Generate QR code for platform viral attribution
  useEffect(() => {
    async function makeQr() {
      try {
        const url = typeof window !== "undefined" ? window.location.origin : "https://prepplatform.in";
        const qr = await QRCode.toDataURL(`${url}/exam`, {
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
  }, []);

  // Fetch Questions
  useEffect(() => {
    async function fetchPaper() {
      setLoading(true);
      try {
        const countArg = selectedCount === "all" ? "all" : (parseInt(selectedCount, 10) || "all");
        const res = await getExamQuestions(
          exam, 
          type, 
          chapterId, 
          subjectId, 
          sectionId, 
          year, 
          shift && shift !== "null" ? shift : undefined,
          countArg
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
  }, [exam, type, chapterId, subjectId, sectionId, year, shift, selectedCount]);

  const isBoard = isBoardExam(exam);
  const totalMarks = questions.reduce((acc, q, idx) => {
    const qm = Number(
      (q.aiExplanation as any)?.marks ??
      (isBoard && type === "full" ? (idx < 16 ? 1 : idx < 21 ? 2 : idx < 28 ? 3 : idx < 30 ? 4 : 5) : (isBoard ? 1 : 4))
    );
    return acc + qm;
  }, 0);

  return (
    <div className="min-h-screen bg-[#070913] text-zinc-900 font-sans print:bg-white print:text-black">
      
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

            {/* Print Trigger */}
            <button
              onClick={() => window.print()}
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
      <main className="max-w-[210mm] mx-auto p-4 sm:p-8 print:p-0 bg-white shadow-2xl print:shadow-none min-h-[297mm]">
        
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
            <div className="border-b-2 border-black pb-4 text-center space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 uppercase tracking-widest border-b border-zinc-300 pb-1.5">
                <span>Roll No: _________________________</span>
                <span>Code No: {shift ? shift.replace(/[^0-9/]/g, "") || "57/1/1" : "57/1/1"}</span>
                <span>Series: {isBoard ? "CBSE/2026/SEC" : "NTA/CBT"}</span>
              </div>

              <h1 className="text-lg sm:text-xl font-serif font-black tracking-wider uppercase pt-2">
                {isBoard ? "CENTRAL BOARD OF SECONDARY EDUCATION" : "NATIONAL TESTING AGENCY (NTA)"}
              </h1>
              <h2 className="text-base font-serif font-bold uppercase tracking-wide">
                {title.toUpperCase()}
              </h2>

              <div className="flex items-center justify-between text-xs font-bold pt-2 border-t border-zinc-200">
                <span>Time Allowed: {type === "chapter" ? "Self-Paced / Comprehensive Practice" : (isBoard ? "3 Hours" : "3 Hours 20 Mins")}</span>
                <span>Maximum Marks: {totalMarks > 0 ? totalMarks : isBoard ? 70 : 300}</span>
              </div>
            </div>

            {/* GENERAL INSTRUCTIONS */}
            <div className="p-3.5 bg-zinc-50 border border-zinc-300 rounded-lg text-[11px] leading-relaxed space-y-1 font-serif print:bg-white print:border-zinc-400">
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
                <span className="font-serif font-black uppercase tracking-widest text-xs">
                  {type === "chapter" ? "CHAPTER PRACTICE QUESTIONS ARCHIVE" : "EXAMINATION QUESTIONS"}
                </span>
              </div>
            )}

            {/* QUESTIONS LIST */}
            <div className="space-y-6 print:space-y-5">
              {questions.map((q, idx) => {
                const qMarks = Number(
                  (q.aiExplanation as any)?.marks ??
                  (isBoard && type === "full" ? (idx < 16 ? 1 : idx < 21 ? 2 : idx < 28 ? 3 : idx < 30 ? 4 : 5) : (isBoard ? 1 : 4))
                );
                const rubric = isBoard && q.type === "SUBJECTIVE" ? parseBoardRubric(q.correctAnswer, qMarks) : null;
                const isMcq = q.type !== "SUBJECTIVE" && (q.optA || q.optB);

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
                      <div className="text-center my-6 border-t-2 border-b-2 border-black py-1.5 break-inside-avoid">
                        <span className="font-serif font-black uppercase tracking-wider text-xs block">
                          {sectionTitle}
                        </span>
                      </div>
                    )}
                    <div 
                      className="break-inside-avoid page-break-inside-avoid pb-4 border-b border-zinc-200 last:border-b-0 space-y-2.5"
                    >
                    {/* Question Header & Marks */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="font-serif font-black shrink-0 text-sm">
                          Q{idx + 1}.
                        </span>
                        <div className="font-serif leading-relaxed text-zinc-900">
                          <MathText content={q.text} imageUrls={q.imageUrls || []} className="font-serif text-zinc-900" />
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-zinc-700 shrink-0 border border-zinc-400 px-1.5 py-0.5 rounded">
                        [{qMarks}]
                      </span>
                    </div>

                    {/* Diagrams (Fallback if not already embedded inline in text) */}
                    {q.imageUrls && q.imageUrls.length > 0 && !q.text?.includes("[IMAGE_") && (
                      <div className="flex flex-wrap gap-3 my-2 justify-center">
                        {q.imageUrls.map((imgUrl: string, imgIdx: number) => (
                          <img
                            key={imgIdx}
                            src={imgUrl}
                            alt={`Figure Q${idx + 1}`}
                            className="max-h-56 w-auto object-contain border border-zinc-300 rounded p-1 bg-white"
                          />
                        ))}
                      </div>
                    )}

                    {/* MCQ Options (2-Column Clean Grid) */}
                    {isMcq && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pl-6 font-serif text-xs">
                        {q.optA && (
                          <div className="flex items-start gap-2">
                            <span className="font-bold shrink-0">(A)</span>
                            <MathText content={q.optA} imageUrls={[]} className="text-zinc-800" />
                          </div>
                        )}
                        {q.optB && (
                          <div className="flex items-start gap-2">
                            <span className="font-bold shrink-0">(B)</span>
                            <MathText content={q.optB} imageUrls={[]} className="text-zinc-800" />
                          </div>
                        )}
                        {q.optC && (
                          <div className="flex items-start gap-2">
                            <span className="font-bold shrink-0">(C)</span>
                            <MathText content={q.optC} imageUrls={[]} className="text-zinc-800" />
                          </div>
                        )}
                        {q.optD && (
                          <div className="flex items-start gap-2">
                            <span className="font-bold shrink-0">(D)</span>
                            <MathText content={q.optD} imageUrls={[]} className="text-zinc-800" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* OFFICIAL SOLUTIONS & VALUE POINTS (WHEN TOGGLED) */}
                    {showSolutions && (
                      <div className="mt-3 p-3 bg-emerald-50/70 border border-emerald-300 rounded text-xs space-y-1.5 print:bg-zinc-50 print:border-zinc-400">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-emerald-800 print:text-black border-b border-emerald-200 pb-1">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 print:text-black" />
                            <span>Official Marking Scheme & Value Points</span>
                          </span>
                          <span>Max: {qMarks} Marks</span>
                        </div>

                        {/* Correct Answer Text */}
                        <div className="font-sans font-bold text-emerald-950 text-sm print:text-black leading-relaxed">
                          <MathText 
                            content={
                              rubric 
                                ? (rubric.topperModelAnswer || "Official CBSE Marking Scheme on file.")
                                : (q.correctAnswer ? `Option (${q.correctAnswer})` : "Answer key on official portal.")
                            } 
                            imageUrls={[]} 
                          />
                        </div>

                        {/* Step Breakdown for Subjective Questions */}
                        {rubric && rubric.valuePoints && rubric.valuePoints.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-emerald-200/60 print:border-zinc-300 space-y-1">
                            <p className="text-[10px] font-mono uppercase font-bold text-emerald-700 print:text-black">
                              CBSE Examiner Step-Marking Breakdown:
                            </p>
                            <div className="space-y-0.5">
                              {rubric.valuePoints.map((step, sIdx: number) => (
                                <div key={sIdx} className="flex items-start justify-between gap-2 text-[11px] font-serif">
                                  <span>• Step {step.stepNumber || sIdx + 1}: {step.description}</span>
                                  <span className="font-mono font-bold shrink-0">+{step.marks}M</span>
                                </div>
                              ))}
                            </div>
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
            <div className="pt-8 mt-12 border-t-2 border-black flex items-center justify-between gap-4 font-serif text-[11px] text-zinc-600">
              <div className="space-y-0.5">
                <p className="font-bold text-black uppercase tracking-wider">
                  PrepPlatform.in • India's Premier Board & Competitive Exam System
                </p>
                <p className="text-[10px] text-zinc-500">
                  Solve online or evaluate your handwritten answer booklet with our Gemini AI Board Examiner.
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
