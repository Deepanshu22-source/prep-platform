"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getErrorLog } from "@/actions/errorLog";
import MathText from "@/components/MathText";
import { Sparkles, CheckCircle2, Bookmark, HelpCircle, ArrowUpRight, RotateCcw, Filter } from "lucide-react";

export default function ErrorLogPage() {
  const { user, targetExam, setTargetExam } = useUser();
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<any[]>([]);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [examBreakdown, setExamBreakdown] = useState<Record<string, number>>({});
  const [totalAllMistakes, setTotalAllMistakes] = useState(0);
  const [resolvedExam, setResolvedExam] = useState(targetExam);
  
  // Exam Scope: "current" (default, strict to active goal) vs "all"
  const [examScope, setExamScope] = useState<"current" | "all">("current");
  const [activeFilter, setActiveFilter] = useState("All");
  
  // State for AI Explanations & Solutions
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});
  
  // Language Toggle State
  const [language, setLanguage] = useState<"en" | "hi">("en");

  // Reset active subject filter when targetExam or examScope changes
  useEffect(() => {
    setActiveFilter("All");
  }, [targetExam, examScope]);

  useEffect(() => {
    async function loadErrors() {
      if (!user?.id) return;
      setLoading(true);
      const res = await getErrorLog(user.id, targetExam, examScope);
      if (res.success && res.data) {
        setErrors(res.data);
        if (res.examSubjects) setExamSubjects(res.examSubjects);
        if (res.examBreakdown) setExamBreakdown(res.examBreakdown);
        if (res.totalAllExamsMistakes !== undefined) setTotalAllMistakes(res.totalAllExamsMistakes);
        if (res.resolvedExamName) setResolvedExam(res.resolvedExamName);
      }
      setLoading(false);
    }
    loadErrors();
  }, [user?.id, targetExam, examScope]);

  const handleExplain = async (telemetry: any) => {
    const qId = telemetry.question.id;
    if (explanations[qId]) return;
    
    setExplainingId(qId);
    
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: qId,
          question: telemetry.question.text,
          options: [
            telemetry.question.optA, 
            telemetry.question.optB, 
            telemetry.question.optC, 
            telemetry.question.optD,
            telemetry.question.optE
          ].filter(Boolean),
          correctAnswer: telemetry.question.correctAnswer,
          studentAnswer: telemetry.isCorrect ? telemetry.question.correctAnswer : "Wrong/Skipped"
        })
      });
      
      const data = await res.json();
      if (data.success) {
        setExplanations(prev => ({ ...prev, [qId]: data.data }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setExplainingId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  // Derive Subjects: In "current" scope, prioritize the official subjects of the active exam
  // (e.g. for RRB NTPC: Mathematics, General Intelligence & Reasoning, General Awareness)
  const subjects = useMemo(() => {
    if (examScope === "current" && examSubjects.length > 0) {
      const set = new Set(examSubjects);
      errors.forEach(e => {
        const name = e.question.chapter?.subject?.name || e.question.subject?.name;
        if (name) set.add(name);
      });
      return Array.from(set);
    }
    return Array.from(
      new Set(errors.map(e => e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed"))
    );
  }, [examScope, examSubjects, errors]);
  
  // Filter logic
  let filteredErrors = errors;
  if (activeFilter === "Bookmarked") {
    filteredErrors = errors.filter(e => e.isMarkedReview);
  } else if (activeFilter !== "All") {
    filteredErrors = errors.filter(e => {
      const subj = e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed";
      return subj === activeFilter;
    });
  }

  if (loading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center pt-32 space-y-3">
        <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
        <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
          Loading {targetExam} error telemetry...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full pb-32 max-w-6xl mx-auto px-4 pt-6 font-sans">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-6 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-2 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            Telemetry Mistake Tracker
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Error Log</h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1">
            Isolate flawed attempts, inspect full derivations, and diagnose conceptual weaknesses for <span className="font-semibold text-zinc-800 dark:text-zinc-200">{resolvedExam || targetExam}</span>.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {/* Language Toggle */}
          <div className="glass-panel rounded-xl p-1 flex items-center">
            <button 
              onClick={() => setLanguage("en")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${language === 'en' ? 'bg-black text-white dark:bg-white dark:text-black shadow-sm' : 'text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white'}`}
            >
              English
            </button>
            <button 
              onClick={() => setLanguage("hi")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${language === 'hi' ? 'bg-black text-white dark:bg-white dark:text-black shadow-sm' : 'text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white'}`}
            >
              हिंदी
            </button>
          </div>
          
          {/* Active Mistakes Count */}
          <div className="glass-panel px-3.5 py-1.5 rounded-xl text-center">
            <div className="text-sm font-bold text-rose-500 dark:text-rose-400 font-mono leading-none">{errors.length}</div>
            <div className="text-[9px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-widest mt-0.5 font-semibold">
              {examScope === "current" ? "Exam Mistakes" : "Total Mistakes"}
            </div>
          </div>

          {/* Re-Attempt Mistakes Action */}
          {errors.length > 0 && (
            <Link
              href={`/exam?mode=reattempt&source=error-log&filter=incorrect&exam=${encodeURIComponent(targetExam)}&scope=${examScope}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-md shadow-rose-950/40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Re-Attempt Mistakes ({errors.length})</span>
            </Link>
          )}
        </div>
      </div>

      {/* Exam Scope Bar & Cross-Exam Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] p-2.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider pl-1 font-medium">
            Scope:
          </span>
          <div className="inline-flex rounded-xl p-1 bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.06]">
            <button
              onClick={() => setExamScope("current")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                examScope === "current"
                  ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              Active Exam ({resolvedExam || targetExam})
            </button>
            <button
              onClick={() => setExamScope("all")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                examScope === "all"
                  ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              All Exams ({totalAllMistakes})
            </button>
          </div>
        </div>

        {/* If user has mistakes in other exams while on current scope */}
        {examScope === "current" && totalAllMistakes > errors.length && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="text-[11px]">Mistakes in other goals:</span>
            {Object.entries(examBreakdown)
              .filter(([exam]) => exam !== (resolvedExam || targetExam))
              .map(([exam, count]) => (
                <button
                  key={exam}
                  onClick={() => setTargetExam(exam)}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                  title={`Switch to ${exam} mistakes`}
                >
                  {exam} <span className="font-mono text-rose-500 font-semibold">({count})</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Subject Filter Pills (Strictly reflecting the active exam's subjects) */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2 custom-scrollbar">
        <button 
          onClick={() => setActiveFilter("All")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
            activeFilter === "All" 
              ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm" 
              : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          All Mistakes ({errors.length})
        </button>
        <button 
          onClick={() => setActiveFilter("Bookmarked")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
            activeFilter === "Bookmarked" 
              ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm" 
              : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          Bookmarked ({errors.filter(e => e.isMarkedReview).length})
        </button>
        {subjects.map(subj => {
          const count = errors.filter(e => (e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed") === subj).length;
          return (
            <button 
              key={subj}
              onClick={() => setActiveFilter(subj)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
                activeFilter === subj 
                  ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm" 
                  : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              {subj} ({count})
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      {errors.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center border border-black/[0.08] dark:border-white/[0.08] max-w-lg mx-auto my-12 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-500">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">
            {examScope === "current"
              ? `No Mistakes in ${resolvedExam || targetExam}`
              : "Your Error Log is Clean"}
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
            {examScope === "current"
              ? `Zero flawed attempts recorded for ${resolvedExam || targetExam}. You are fully prepared! Continue practicing in the Question Library to test your speed.`
              : "Zero missed questions logged anywhere. Continue practicing in the Question Library to test your retention."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/library?exam=${encodeURIComponent(targetExam)}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-bold transition-colors shadow-md cursor-pointer"
            >
              <span>Practice {resolvedExam || targetExam} Questions</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            {examScope === "current" && totalAllMistakes > 0 && (
              <button
                onClick={() => setExamScope("all")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
              >
                <span>View All Exams Mistakes ({totalAllMistakes})</span>
              </button>
            )}
          </div>

          {/* Quick jump to exams with mistakes */}
          {examScope === "current" && totalAllMistakes > 0 && (
            <div className="mt-8 pt-6 border-t border-black/[0.06] dark:border-white/[0.06] text-left">
              <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-2 font-semibold">
                Mistakes available in other exams:
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(examBreakdown).map(([exam, count]) => (
                  <button
                    key={exam}
                    onClick={() => setTargetExam(exam)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.06] dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors"
                  >
                    <span>{exam}</span>
                    <span className="font-mono text-rose-500 font-bold">({count})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : filteredErrors.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center border border-black/[0.08] dark:border-white/[0.08] max-w-md mx-auto my-8">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
            No mistakes in {activeFilter}
          </p>
          <p className="text-xs text-zinc-500 mb-4">
            You have zero flawed attempts logged under the {activeFilter} subject for {resolvedExam || targetExam}.
          </p>
          <button
            onClick={() => setActiveFilter("All")}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-black text-white dark:bg-white dark:text-black cursor-pointer shadow-sm"
          >
            Show All {resolvedExam || targetExam} Mistakes ({errors.length})
          </button>
        </div>
      ) : (
        /* List of Questions */
        <div className="space-y-4">
          {filteredErrors.map((log) => {
            const q = log.question;
            const isExpanded = expandedId === q.id;
            const isExplained = !!explanations[q.id];
            const isCurrentlyExplaining = explainingId === q.id;
            const qText = (language === 'hi' && q.text_hi) ? q.text_hi : q.text;
            const subjectName = q.chapter?.subject?.name || q.subject?.name || "Subject";
            const examPhaseName = q.examPhase?.name || resolvedExam || targetExam;

            return (
              <div key={q.id} className="glass-panel rounded-2xl p-6 transition-colors relative overflow-hidden shadow-xl">
                
                {/* Top Indicator */}
                <div className={`absolute top-0 left-0 right-0 h-0.5 ${log.isMarkedReview ? "bg-amber-400" : "bg-rose-500/80"}`}></div>

                <div className="flex justify-between items-start mb-4 gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Exam Name Pill (especially helpful when in All Exams view) */}
                    <span className="bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-mono px-2 py-0.5 rounded-md font-semibold">
                      {examPhaseName}
                    </span>
                    <span className="bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 text-[10px] font-mono px-2.5 py-1 rounded-md uppercase tracking-wider font-medium">
                      {subjectName}
                    </span>
                    <span className="text-zinc-400 dark:text-zinc-600 text-xs">•</span>
                    <span className="text-zinc-600 dark:text-zinc-400 text-xs">{q.chapter?.name || "Chapter"}</span>
                  </div>
                  {log.isMarkedReview && (
                    <span className="bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 text-[10px] font-mono px-2 py-0.5 rounded-md uppercase font-semibold">
                      Bookmarked
                    </span>
                  )}
                </div>
                
                <MathText content={qText} className="text-[15px] text-zinc-900 dark:text-zinc-100 font-medium mb-6 leading-relaxed max-w-3xl" />

                <div className="flex flex-col sm:flex-row justify-between items-center bg-black/[0.02] dark:bg-white/[0.02] p-4 rounded-xl border border-black/[0.06] dark:border-white/[0.06] gap-4">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Attempted on: <span className="font-mono text-zinc-800 dark:text-zinc-200">{new Date(log.attempt?.createdAt || log.createdAt || Date.now()).toLocaleDateString()}</span>
                  </div>
                  
                  <button 
                    onClick={() => toggleExpand(q.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all border cursor-pointer ${
                      isExpanded 
                        ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm' 
                        : 'bg-black/[0.04] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {isExpanded ? 'Hide Derivation' : 'View Derivation'}
                  </button>
                </div>

                {/* Expanded Solution Section */}
                {isExpanded && (
                  <div className="mt-5 border-t border-black/[0.06] dark:border-white/[0.06] pt-5 space-y-4">
                    
                    <div className="bg-emerald-500/5 border border-emerald-500/20 p-4 rounded-xl">
                      <p className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1.5 font-bold">Official Answer</p>
                      <MathText content={q.correctAnswer} className="font-semibold text-emerald-700 dark:text-emerald-300 text-sm" />
                    </div>

                    {/* Gemini Explain CTA */}
                    {!isExplained ? (
                      <button 
                        onClick={() => handleExplain(log)}
                        disabled={isCurrentlyExplaining}
                        className="bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-bold px-4 py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 w-full sm:w-auto disabled:opacity-50 cursor-pointer shadow-md"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-zinc-300 dark:text-zinc-800" />
                        <span>{isCurrentlyExplaining ? "Gemini is analyzing..." : "Explain with Gemini AI"}</span>
                      </button>
                    ) : (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-white">
                          <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                          <span>AI Diagnostic Breakdown</span>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] p-4 rounded-xl">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1 font-semibold">Core Concept</p>
                            <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">{explanations[q.id].concept}</p>
                          </div>
                          <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] p-4 rounded-xl">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1 font-semibold">Key Formula</p>
                            <MathText content={explanations[q.id].formula} className="text-xs text-zinc-800 dark:text-zinc-200 font-mono" />
                          </div>
                        </div>

                        <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] p-4 rounded-xl">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2 font-semibold">Step-by-Step Derivation</p>
                          <MathText content={explanations[q.id].stepByStep} className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed" />
                        </div>

                        {explanations[q.id].examTrick && (
                          <div className="bg-amber-500/5 border border-amber-500/20 p-4 rounded-xl">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1 font-bold">Speed Tip / Shortcut</p>
                            <MathText content={explanations[q.id].examTrick} className="text-xs text-zinc-800 dark:text-zinc-200" />
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
