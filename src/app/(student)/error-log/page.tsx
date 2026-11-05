"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { getErrorLog } from "@/actions/errorLog";
import MathText from "@/components/MathText";
import { Sparkles, CheckCircle2, Bookmark, ArrowUpRight, RotateCcw, BookOpen, Search, X, Layers } from "lucide-react";

export default function ErrorLogPage() {
  const { user, targetExam } = useUser();
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<any[]>([]);
  const [examSubjects, setExamSubjects] = useState<string[]>([]);
  const [subjectChaptersMap, setSubjectChaptersMap] = useState<Record<string, string[]>>({});
  const [resolvedExam, setResolvedExam] = useState(targetExam);
  
  // Two-Level Hierarchy Filtering: Subject -> Chapter
  const [activeSubject, setActiveSubject] = useState("All");
  const [activeChapter, setActiveChapter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  
  // State for AI Explanations & Solutions
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, any>>({});
  
  // Language Toggle State
  const [language, setLanguage] = useState<"en" | "hi">("en");

  // Reset filters when the user switches exams
  useEffect(() => {
    setActiveSubject("All");
    setActiveChapter("All");
    setSearchQuery("");
  }, [targetExam]);

  // Reset chapter filter when the user switches subjects
  const handleSelectSubject = (subj: string) => {
    setActiveSubject(subj);
    setActiveChapter("All");
  };

  useEffect(() => {
    async function loadErrors() {
      if (!user?.id) return;
      setLoading(true);
      const res = await getErrorLog(user.id, targetExam);
      if (res.success && res.data) {
        setErrors(res.data);
        if (res.examSubjects) setExamSubjects(res.examSubjects);
        if (res.subjectChaptersMap) setSubjectChaptersMap(res.subjectChaptersMap);
        if (res.resolvedExamName) setResolvedExam(res.resolvedExamName);
      }
      setLoading(false);
    }
    loadErrors();
  }, [user?.id, targetExam]);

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

  // Derive Subjects strictly for the active exam
  const subjects = useMemo(() => {
    if (examSubjects.length > 0) {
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
  }, [examSubjects, errors]);

  // Compute Chapters that have mistakes under the currently selected subject
  const chaptersWithMistakes = useMemo(() => {
    let relevant = errors;
    if (activeSubject === "Bookmarked") {
      relevant = errors.filter(e => e.isMarkedReview);
    } else if (activeSubject !== "All") {
      relevant = errors.filter(e => (e.question.chapter?.subject?.name || e.question.subject?.name) === activeSubject);
    }

    const map = new Map<string, number>();
    relevant.forEach(e => {
      const ch = e.question.chapter?.name || "General";
      map.set(ch, (map.get(ch) || 0) + 1);
    });

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1]) // Most mistakes first
      .map(([name, count]) => ({ name, count }));
  }, [errors, activeSubject]);

  // Total mistakes for currently active subject
  const currentSubjectTotalMistakes = useMemo(() => {
    if (activeSubject === "All") return errors.length;
    if (activeSubject === "Bookmarked") return errors.filter(e => e.isMarkedReview).length;
    return errors.filter(e => (e.question.chapter?.subject?.name || e.question.subject?.name) === activeSubject).length;
  }, [errors, activeSubject]);

  // Multi-tier Filter logic: Subject -> Chapter -> Search Query
  const filteredErrors = useMemo(() => {
    return errors.filter(e => {
      const subj = e.question.chapter?.subject?.name || e.question.subject?.name || "Mixed";
      const chName = e.question.chapter?.name || "General";

      // 1. Subject filter
      if (activeSubject === "Bookmarked") {
        if (!e.isMarkedReview) return false;
      } else if (activeSubject !== "All" && subj !== activeSubject) {
        return false;
      }

      // 2. Chapter filter
      if (activeChapter !== "All" && chName !== activeChapter) {
        return false;
      }

      // 3. Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const textEn = e.question.text?.toLowerCase() || "";
        const textHi = e.question.text_hi?.toLowerCase() || "";
        const chLower = chName.toLowerCase();
        const subLower = subj.toLowerCase();
        return textEn.includes(query) || textHi.includes(query) || chLower.includes(query) || subLower.includes(query);
      }

      return true;
    });
  }, [errors, activeSubject, activeChapter, searchQuery]);

  // Group filtered errors by Chapter for clean visual hierarchy
  const groupedByChapter = useMemo(() => {
    const map = new Map<string, { chapterName: string; subjectName: string; questions: any[] }>();
    for (const log of filteredErrors) {
      const chName = log.question.chapter?.name || "General";
      const subName = log.question.chapter?.subject?.name || log.question.subject?.name || "Subject";
      if (!map.has(chName)) {
        map.set(chName, { chapterName: chName, subjectName: subName, questions: [] });
      }
      map.get(chName)!.questions.push(log);
    }
    return Array.from(map.values());
  }, [filteredErrors]);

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
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Error Log
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1">
            Isolate flawed attempts, inspect full derivations, and diagnose chapter-level weaknesses for{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">{resolvedExam || targetExam}</span>.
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
            <div className="text-sm font-bold text-rose-500 dark:text-rose-400 font-mono leading-none">
              {filteredErrors.length}
            </div>
            <div className="text-[9px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-widest mt-0.5 font-semibold">
              {activeChapter !== "All" ? "Chapter Qs" : activeSubject !== "All" ? "Subject Qs" : "Mistakes"}
            </div>
          </div>

          {/* Re-Attempt Mistakes Action */}
          {filteredErrors.length > 0 && (
            <Link
              href={`/exam?mode=reattempt&source=error-log&filter=incorrect&exam=${encodeURIComponent(targetExam)}${activeSubject !== "All" && activeSubject !== "Bookmarked" ? `&subject=${encodeURIComponent(activeSubject)}` : ""}${activeChapter !== "All" ? `&chapter=${encodeURIComponent(activeChapter)}` : ""}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-md shadow-rose-950/40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                Re-Attempt {activeChapter !== "All" ? activeChapter : activeSubject !== "All" ? activeSubject : ""} Mistakes ({filteredErrors.length})
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* Level 1: Subject Filter Pills */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1.5 custom-scrollbar">
        <button 
          onClick={() => handleSelectSubject("All")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
            activeSubject === "All" 
              ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm" 
              : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          All Subjects ({errors.length})
        </button>
        <button 
          onClick={() => handleSelectSubject("Bookmarked")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
            activeSubject === "Bookmarked" 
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
              onClick={() => handleSelectSubject(subj)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border shrink-0 cursor-pointer ${
                activeSubject === subj 
                  ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm" 
                  : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              {subj} ({count})
            </button>
          );
        })}
      </div>

      {/* Level 2: Chapter Classification & Secondary Filter Bar */}
      {errors.length > 0 && chaptersWithMistakes.length > 0 && (
        <div className="bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] rounded-2xl p-3 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                {activeSubject !== "All" && activeSubject !== "Bookmarked" ? `${activeSubject} Chapters:` : "Chapter Classification:"}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                ({chaptersWithMistakes.length} chapters with mistakes)
              </span>
            </div>

            {/* Quick Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter chapter or question..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] rounded-xl pl-8 pr-7 py-1 text-xs text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 outline-none focus:border-black/30 dark:focus:border-white/30"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Chapter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            <button
              onClick={() => setActiveChapter("All")}
              className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors border shrink-0 cursor-pointer ${
                activeChapter === "All"
                  ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm font-semibold"
                  : "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              All Chapters ({currentSubjectTotalMistakes})
            </button>
            {chaptersWithMistakes.map(ch => (
              <button
                key={ch.name}
                onClick={() => setActiveChapter(ch.name)}
                className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors border shrink-0 cursor-pointer ${
                  activeChapter === ch.name
                    ? "bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm font-semibold"
                    : "bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
                }`}
              >
                <span>{ch.name}</span>
                <span className={`ml-1.5 font-mono ${activeChapter === ch.name ? "text-rose-300 dark:text-rose-700" : "text-rose-500 font-semibold"}`}>
                  ({ch.count})
                </span>
              </button>
            ))}
          </div>

          {/* Active Chapter Breadcrumb / Reset Pill */}
          {activeChapter !== "All" && (
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-black/[0.04] dark:border-white/[0.04]">
              <span className="text-[11px] text-zinc-500">Filtered Chapter:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                <span>{activeChapter}</span>
                <button 
                  onClick={() => setActiveChapter("All")}
                  className="hover:opacity-75 cursor-pointer"
                  title="Clear chapter filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {errors.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center border border-black/[0.08] dark:border-white/[0.08] max-w-lg mx-auto my-12 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-500">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">
            No Mistakes in {resolvedExam || targetExam}
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
            Zero flawed attempts recorded for {resolvedExam || targetExam}. You are fully prepared! Continue practicing in the Question Library to test your speed.
          </p>
          <div className="flex justify-center">
            <Link
              href={`/library?exam=${encodeURIComponent(targetExam)}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-bold transition-colors shadow-md cursor-pointer"
            >
              <span>Practice {resolvedExam || targetExam} Questions</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : filteredErrors.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center border border-black/[0.08] dark:border-white/[0.08] max-w-md mx-auto my-8">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
            No mistakes found
          </p>
          <p className="text-xs text-zinc-500 mb-4">
            Zero mistakes matching your active filters {activeChapter !== "All" && `(${activeChapter})`}.
          </p>
          <div className="flex justify-center gap-2">
            {activeChapter !== "All" && (
              <button
                onClick={() => setActiveChapter("All")}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-black/[0.06] dark:bg-white/[0.06] hover:bg-black/[0.1] text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                Clear Chapter Filter
              </button>
            )}
            <button
              onClick={() => {
                setActiveSubject("All");
                setActiveChapter("All");
                setSearchQuery("");
              }}
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-black text-white dark:bg-white dark:text-black cursor-pointer shadow-sm"
            >
              Show All Mistakes ({errors.length})
            </button>
          </div>
        </div>
      ) : (
        /* Questions Grouped by Chapter */
        <div className="space-y-8">
          {groupedByChapter.map(({ chapterName, subjectName, questions }) => (
            <div key={chapterName} className="space-y-3">
              
              {/* Chapter Section Header Banner */}
              <div className="flex items-center justify-between bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] px-4 py-2.5 rounded-xl sticky top-2 z-10 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-zinc-900 dark:text-white">
                    {chapterName}
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold">
                    {questions.length} {questions.length === 1 ? "Mistake" : "Mistakes"}
                  </span>
                  {activeSubject === "All" && (
                    <span className="text-[10px] font-mono text-zinc-400">
                      • {subjectName}
                    </span>
                  )}
                </div>
                <Link
                  href={`/library?exam=${encodeURIComponent(targetExam)}&subject=${encodeURIComponent(subjectName)}`}
                  className="text-[11px] font-semibold text-zinc-500 hover:text-black dark:hover:text-white flex items-center gap-1 transition-colors"
                >
                  <span>Practice Chapter Mocks</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              {/* Chapter Questions List */}
              <div className="space-y-4">
                {questions.map((log) => {
                  const q = log.question;
                  const isExpanded = expandedId === q.id;
                  const isExplained = !!explanations[q.id];
                  const isCurrentlyExplaining = explainingId === q.id;
                  const qText = (language === 'hi' && q.text_hi) ? q.text_hi : q.text;

                  return (
                    <div key={q.id} className="glass-panel rounded-2xl p-6 transition-colors relative overflow-hidden shadow-xl">
                      
                      {/* Top Indicator */}
                      <div className={`absolute top-0 left-0 right-0 h-0.5 ${log.isMarkedReview ? "bg-amber-400" : "bg-rose-500/80"}`}></div>

                      <div className="flex justify-between items-start mb-4 gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 text-[10px] font-mono px-2.5 py-1 rounded-md uppercase tracking-wider font-medium">
                            {subjectName}
                          </span>
                          <span className="text-zinc-400 dark:text-zinc-600 text-xs">•</span>
                          <span className="text-zinc-800 dark:text-zinc-200 text-xs font-semibold">{chapterName}</span>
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

            </div>
          ))}
        </div>
      )}
    </div>
  );
}
