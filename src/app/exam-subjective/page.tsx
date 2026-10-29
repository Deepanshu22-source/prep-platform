"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

export default function SubjectiveExamPage() {
  const [answerText, setAnswerText] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Auto-update word count
  useEffect(() => {
    const words = answerText.trim().split(/\s+/).filter(w => w.length > 0);
    setWordCount(words.length);
  }, [answerText]);

  const handleSubmit = () => {
    setIsAnalyzing(true);
    // Fake the AI processing time for the demo
    setTimeout(() => {
      setIsAnalyzing(false);
      setIsSubmitted(true);
    }, 2500);
  };

  // ==========================================
  // VIEW 1: THE WRITING ENGINE
  // ==========================================
  if (!isSubmitted && !isAnalyzing) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
        
        {/* EXAM HEADER */}
        <header className="bg-white h-16 border-b border-gray-300 flex items-center justify-between px-6 shadow-sm z-10 relative">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-black text-gray-900 tracking-tight">UPSC CSE Mains - GS Paper II</h1>
            <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-1 rounded">Subjective Mode</span>
          </div>
          <div className="flex items-center space-x-6">
            <div className="text-right">
              <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Time Left</span>
              <span className="text-xl font-bold text-red-600 font-mono">02:45:12</span>
            </div>
            <button onClick={handleSubmit} className="px-6 py-2 bg-blue-600 text-white font-bold rounded shadow hover:bg-blue-700 transition-colors">
              Submit Answer
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          
          {/* LEFT: QUESTION PANEL */}
          <div className="w-1/3 bg-white border-r border-gray-300 p-8 overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <span className="text-sm font-bold text-gray-500 uppercase">Question 1 of 20</span>
              <span className="bg-gray-100 text-gray-700 text-xs font-bold px-3 py-1 rounded-full border border-gray-200">15 Marks</span>
            </div>
            
            <h2 className="text-xl font-bold text-gray-900 leading-relaxed mb-6">
              "Discuss the role of the Election Commission of India in the light of the evolution of the Model Code of Conduct."
            </h2>
            
            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r">
              <h4 className="text-sm font-bold text-blue-900 mb-1">Instructions:</h4>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>Answer must be strictly within 250 words.</li>
                <li>Structure your answer with Intro, Body, and Conclusion.</li>
                <li>Cite relevant constitutional articles.</li>
              </ul>
            </div>
          </div>

          {/* RIGHT: WRITING PANEL */}
          <div className="w-2/3 bg-gray-50 p-8 flex flex-col">
            <div className="bg-white flex-1 rounded-xl shadow-sm border border-gray-300 flex flex-col overflow-hidden">
              
              {/* Fake Rich Text Toolbar */}
              <div className="h-12 bg-gray-100 border-b border-gray-300 flex items-center px-4 space-x-2 select-none">
                <button className="w-8 h-8 flex items-center justify-center font-bold text-gray-700 hover:bg-gray-200 rounded">B</button>
                <button className="w-8 h-8 flex items-center justify-center italic font-serif text-gray-700 hover:bg-gray-200 rounded">I</button>
                <button className="w-8 h-8 flex items-center justify-center underline text-gray-700 hover:bg-gray-200 rounded">U</button>
                <div className="w-px h-6 bg-gray-300 mx-2"></div>
                <button className="w-8 h-8 flex items-center justify-center text-gray-700 hover:bg-gray-200 rounded">≣</button>
                <button className="w-8 h-8 flex items-center justify-center text-gray-700 hover:bg-gray-200 rounded">⚏</button>
              </div>

              <textarea 
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your answer here..."
                className="flex-1 w-full p-6 resize-none outline-none text-gray-800 leading-relaxed custom-scrollbar"
                autoFocus
              ></textarea>

              <div className="h-12 bg-white border-t border-gray-200 flex items-center justify-end px-6">
                <span className={`text-sm font-bold ${wordCount > 250 ? 'text-red-500' : 'text-gray-500'}`}>
                  {wordCount} / 250 words
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: LOADING (AI PROCESSING)
  // ==========================================
  if (isAnalyzing) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white font-sans">
        <div className="text-6xl mb-6 animate-pulse">🤖</div>
        <h2 className="text-2xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
          PrepPlatform AI is Evaluating Your Answer...
        </h2>
        <p className="text-gray-400">Checking against UPSC standard rubrics and toppers' copies.</p>
      </div>
    );
  }

  // ==========================================
  // VIEW 3: AI EVALUATION REPORT
  // ==========================================
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans py-10 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto w-full">
        
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-black text-gray-900">AI Evaluation Report</h1>
          <Link href="/dashboard" className="text-blue-600 font-bold hover:underline">← Back to Dashboard</Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* THE SCORE CARD */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-200 p-8 text-center flex flex-col justify-center items-center">
            <h3 className="text-gray-500 font-bold uppercase tracking-wider mb-2">Marks Awarded</h3>
            <div className="text-6xl font-black text-blue-600 mb-2">7.5<span className="text-3xl text-gray-400">/15</span></div>
            <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-3 py-1 rounded-full">Above Average</span>
          </div>

          {/* AI FEEDBACK PANEL */}
          <div className="lg:col-span-2 bg-gradient-to-br from-indigo-900 to-purple-900 rounded-2xl shadow-md border border-purple-700 p-8 text-white relative overflow-hidden">
            <div className="absolute -right-10 -top-10 opacity-10 text-9xl">✨</div>
            <h3 className="text-xl font-bold mb-4 flex items-center"><span className="mr-2">🤖</span> Examiner's Feedback</h3>
            
            <div className="space-y-4 relative z-10">
              <div className="bg-white/10 p-4 rounded-xl border border-white/20 backdrop-blur-sm">
                <h4 className="text-green-400 font-bold text-sm mb-1">Strengths (What you did well):</h4>
                <p className="text-sm text-gray-200 leading-relaxed">
                  Excellent introduction. You correctly defined the Model Code of Conduct (MCC) and its origins in 1960. Good use of Article 324 to establish the ECI's authority.
                </p>
              </div>
              
              <div className="bg-white/10 p-4 rounded-xl border border-white/20 backdrop-blur-sm">
                <h4 className="text-red-400 font-bold text-sm mb-1">Areas for Improvement:</h4>
                <p className="text-sm text-gray-200 leading-relaxed">
                  You failed to mention any recent Supreme Court judgements (e.g., T.N. Seshan era reforms). The conclusion felt abrupt. You should have mentioned the statutory backing debate regarding the MCC.
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* COMPARISON PANEL */}
        <div className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gray-100 p-4 border-b border-gray-200">
            <h3 className="font-bold text-gray-900">Model Answer vs Your Answer</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200">
            <div className="p-6">
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">Your Answer</h4>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed opacity-70 italic">
                {answerText || "(You did not write anything for this test submission.)"}
              </p>
            </div>
            <div className="p-6 bg-green-50/30">
              <h4 className="text-xs font-bold text-green-600 uppercase tracking-wider mb-4">Topper's PYP Ideal Answer</h4>
              <p className="text-sm text-gray-800 leading-relaxed">
                The Election Commission of India (ECI), mandated under Article 324 of the Constitution, is the bedrock of electoral democracy...
                <br/><br/>
                <strong>Evolution of MCC:</strong> First introduced in Kerala in 1960, the MCC represents a voluntary consensus among political parties...
                <br/><br/>
                <strong>Conclusion:</strong> While lacking statutory backing, the MCC remains the moral compass of Indian elections.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
