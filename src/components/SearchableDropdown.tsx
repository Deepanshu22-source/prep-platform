"use client";

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { triggerHaptic } from "@/lib/haptics";

// THE SINGLE SOURCE OF TRUTH FOR ALL EXAMS
export const EXAM_CATEGORIES = {
  "Staff Selection Commission (SSC)": [
    "SSC CGL (Tier 1)", "SSC CGL (Tier 2)", "SSC CHSL (Tier 1)", "SSC CHSL (Tier 2)", "SSC CPO (Paper 1)", "SSC CPO (Paper 2)", "SSC MTS", "SSC GD Constable", "SSC Stenographer"
  ],
  "Civil Services (UPSC & State)": [
    "UPSC CSE (Prelims)", "UPSC CSE (Mains)", "UPPSC (Prelims)", "BPSC (Prelims)", "MPSC (Prelims)", "RPSC (Prelims)"
  ],
  "Banking & Insurance": [
    "IBPS PO (Prelims)", "IBPS PO (Mains)", "SBI PO (Prelims)", "SBI PO (Mains)", "IBPS Clerk (Prelims)", "IBPS Clerk (Mains)", "SBI Clerk (Prelims)", "SBI Clerk (Mains)", "RRB PO (Prelims)", "RRB PO (Mains)", "RRB Clerk (Prelims)", "RRB Clerk (Mains)", "RBI Assistant (Prelims)", "RBI Assistant (Mains)"
  ],
  "Railways (RRB)": [
    "RRB NTPC Graduate (CBT 1)", "RRB NTPC Graduate (CBT 2)", "RRB NTPC Undergraduate (CBT 1)", "RRB NTPC Undergraduate (CBT 2)", "RRB Group D", "RRB ALP (CBT 1)", "RRB ALP (CBT 2)"
  ],
  "Engineering Entrance": [
    "JEE Main", "JEE Advanced", "BITSAT", "MHT CET", "VITEEE"
  ],
  "Medical Entrance": [
    "NEET UG", "AIIMS Nursing"
  ],
  "Defence Exams": [
    "NDA (Paper 1 - Mathematics)", "NDA (Paper 2 - General Ability Test)", "CDS", "AFCAT", "Airforce X & Y Group"
  ],
  "Teaching Exams": [
    "CTET", "UP TET", "Super TET", "UGC NET"
  ],
  "School Boards": [
    "CBSE Class 10th Board", "CBSE Class 12th Board (Science)", "CBSE Class 12th Board (Commerce)", "ICSE Class 10th", "ISC Class 12th (Science)", "ISC Class 12th (Commerce)"
  ],
  "University Entrance": [
    "CUET UG", "CUET PG", "CLAT (Law)"
  ]
};

// Verified live question & chapter counts per ExamPhase in PostgreSQL (Single Source of Truth)
export const POPULATED_EXAM_COUNTS: Record<string, { questions: number; chapters: number }> = {
  "SSC CGL (Tier 1)": { questions: 20200, chapters: 35 },
  "SSC CGL (Tier 2)": { questions: 7700, chapters: 69 },
  "SSC CHSL (Tier 1)": { questions: 24000, chapters: 57 },
  "SSC CHSL (Tier 2)": { questions: 1013, chapters: 63 },
  "SSC CPO (Paper 1)": { questions: 14800, chapters: 68 },
  "SSC CPO (Paper 2)": { questions: 1400, chapters: 18 },
  "SSC MTS": { questions: 19650, chapters: 58 },
  "SSC GD Constable": { questions: 32000, chapters: 78 },
  "SSC Stenographer": { questions: 5, chapters: 54 },
  "IBPS PO (Prelims)": { questions: 2500, chapters: 52 },
  "IBPS PO (Mains)": { questions: 1230, chapters: 90 },
  "SBI PO (Prelims)": { questions: 3500, chapters: 51 },
  "SBI PO (Mains)": { questions: 1115, chapters: 73 },
  "IBPS Clerk (Prelims)": { questions: 2900, chapters: 52 },
  "IBPS Clerk (Mains)": { questions: 950, chapters: 89 },
  "SBI Clerk (Prelims)": { questions: 2398, chapters: 52 },
  "SBI Clerk (Mains)": { questions: 2090, chapters: 101 },
  "RRB PO (Prelims)": { questions: 2160, chapters: 62 },
  "RRB PO (Mains)": { questions: 1600, chapters: 233 },
  "RRB Clerk (Prelims)": { questions: 2320, chapters: 34 },
  "RRB Clerk (Mains)": { questions: 1600, chapters: 113 },
  "RBI Assistant (Prelims)": { questions: 12, chapters: 27 },
  "RBI Assistant (Mains)": { questions: 12, chapters: 46 },
  "RRB NTPC Graduate (CBT 1)": { questions: 19940, chapters: 85 },
  "RRB NTPC Graduate (CBT 2)": { questions: 2040, chapters: 85 },
  "RRB NTPC Undergraduate (CBT 1)": { questions: 22000, chapters: 85 },
  "RRB NTPC Undergraduate (CBT 2)": { questions: 1200, chapters: 85 },
  "RRB Group D": { questions: 32100, chapters: 45 },
  "JEE Main": { questions: 15733, chapters: 87 },
  "BITSAT": { questions: 12, chapters: 106 },
  "NEET UG": { questions: 7235, chapters: 102 },
  "NDA (Paper 1 - Mathematics)": { questions: 6, chapters: 31 },
  "NDA (Paper 2 - General Ability Test)": { questions: 9, chapters: 28 },
  "CBSE Class 10th Board": { questions: 8, chapters: 95 },
  "CBSE Class 12th Board (Science)": { questions: 17046, chapters: 93 },
  "CBSE Class 12th Board (Commerce)": { questions: 55, chapters: 59 },
  "ICSE Class 10th": { questions: 10, chapters: 90 },
  "ISC Class 12th (Science)": { questions: 5, chapters: 55 },
  "ISC Class 12th (Commerce)": { questions: 5, chapters: 46 },
};

// Exams with verified PYQ banks live in production
export const POPULATED_EXAMS = new Set<string>(Object.keys(POPULATED_EXAM_COUNTS));
export const FULL_BANK_MIN_QUESTIONS = 100;

interface SearchableDropdownProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}

export default function SearchableDropdown({ value, onChange, placeholder = "Search exam...", className = "" }: SearchableDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [mounted, setMounted] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const inWrapper = wrapperRef.current?.contains(target);
      const inSheet = mobileSheetRef.current?.contains(target);
      if (!inWrapper && !inSheet) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter logic based on user search; keep full PYQ banks (>=100 Qs) first, then sample preview banks, then Soon
  const filteredCategories = Object.entries(EXAM_CATEGORIES).map(([cat, exams]) => {
    const matched = exams.filter(e => e.toLowerCase().includes(searchTerm.toLowerCase()));
    matched.sort((a, b) => {
      const countA = POPULATED_EXAM_COUNTS[a]?.questions || 0;
      const countB = POPULATED_EXAM_COUNTS[b]?.questions || 0;
      const rankA = countA >= FULL_BANK_MIN_QUESTIONS ? 2 : countA > 0 ? 1 : 0;
      const rankB = countB >= FULL_BANK_MIN_QUESTIONS ? 2 : countB > 0 ? 1 : 0;
      return rankB - rankA || countB - countA;
    });
    return { cat, exams: matched };
  }).filter(x => x.exams.length > 0);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* THE TRIGGER BUTTON */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between cursor-pointer select-none transition-colors ${className}`}
      >
        <span className="truncate">{value || placeholder}</span>
        <span className="ml-2 text-[10px] text-[#8E8E93]">{isOpen ? "▲" : "▼"}</span>
      </div>

      {/* ── MOBILE NATIVE BOTTOM SHEET (< sm) PORTALED TO BODY ── */}
      {/* Portaled so sticky/backdrop-blur/transform ancestors (e.g. header) don't trap position:fixed */}
      {isOpen && mounted && createPortal(
        <div ref={mobileSheetRef} className="sm:hidden fixed inset-0 z-[9999] flex flex-col justify-end">
          {/* Backdrop */}
          <div
            onClick={() => {
              triggerHaptic("light");
              setIsOpen(false);
            }}
            className="fixed inset-0 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
          />

          {/* Bottom Sheet Drawer */}
          <div className="relative z-10 w-full max-h-[82vh] bg-zinc-950 dark:bg-[#10121a] border-t border-zinc-800 dark:border-white/10 rounded-t-3xl shadow-2xl flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-250">
            {/* Grab handle */}
            <div className="w-12 h-1.5 bg-zinc-700 dark:bg-white/20 rounded-full mx-auto my-3 shrink-0" />

            {/* Header */}
            <div className="px-4 pb-3 flex items-center justify-between border-b border-zinc-800/80 dark:border-white/[0.08]">
              <div>
                <span className="text-sm font-bold text-white block">Select Target Exam Goal</span>
                <span className="text-[11px] text-zinc-400 font-mono">Sets your PYQ bank & mock patterns</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setIsOpen(false);
                }}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-300 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-zinc-800/80 dark:border-white/[0.08]">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500 text-xs">🔍</span>
                <input
                  type="text"
                  autoFocus
                  placeholder="Search SSC, JEE, NEET, RRB, Banking, UPSC..."
                  className="w-full bg-zinc-900 dark:bg-white/[0.05] border border-zinc-700 dark:border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60 transition-colors"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {/* Exam Categories Grouped List */}
            <div className="flex-1 overflow-y-auto p-3 divide-y divide-zinc-900 dark:divide-white/[0.04] custom-scrollbar">
              {filteredCategories.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No exams found matching "{searchTerm}"
                </div>
              ) : (
                filteredCategories.map(({ cat, exams }) => (
                  <div key={cat} className="py-2.5 first:pt-1 last:pb-1">
                    <div className="px-2.5 py-1 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider font-mono">
                      {cat}
                    </div>
                    <div className="mt-1 space-y-1">
                      {exams.map((exam) => {
                        const isSelected = value === exam;
                        const isReady = POPULATED_EXAMS.has(exam);
                        const qCount = POPULATED_EXAM_COUNTS[exam]?.questions || 0;
                        const isSampleBank = isReady && qCount < FULL_BANK_MIN_QUESTIONS;
                        return (
                          <div
                            key={exam}
                            onClick={() => {
                              if (!isReady) return;
                              triggerHaptic("light");
                              onChange(exam);
                              setIsOpen(false);
                              setSearchTerm("");
                            }}
                            aria-disabled={!isReady}
                            className={`px-3 py-2 text-xs rounded-xl transition-all flex items-center justify-between ${
                              !isReady
                                ? "text-zinc-500 opacity-55 cursor-not-allowed"
                                : isSelected
                                ? "bg-emerald-500 text-white font-bold shadow-xs cursor-pointer active:scale-[0.98]"
                                : "text-zinc-200 hover:bg-zinc-900 dark:hover:bg-white/[0.06] hover:text-white cursor-pointer active:scale-[0.98]"
                            }`}
                          >
                            <span className="truncate">{exam}</span>
                            {!isReady ? (
                              <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 shrink-0 ml-2">Soon</span>
                            ) : isSelected ? (
                              <span className="text-white text-xs font-black shrink-0 ml-2">✓</span>
                            ) : isSampleBank ? (
                              <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 shrink-0 ml-2">Sample • {qCount}Q</span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── DESKTOP DROPDOWN MENU (sm+) ── */}
      {isOpen && (
        <div className="hidden sm:flex absolute left-0 top-full min-w-[320px] max-w-[calc(100vw-24px)] z-[9999] mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex-col backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
          <div className="p-2.5 border-b border-zinc-900 bg-zinc-950">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500 text-xs">🔍</span>
              <input
                type="text"
                autoFocus
                placeholder="Search for SSC, JEE, NEET, UPSC..."
                className="w-full bg-zinc-900/80 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-700 transition-colors"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 max-h-72 custom-scrollbar divide-y divide-zinc-900/50">
            {filteredCategories.length === 0 ? (
              <div className="p-4 text-center text-xs text-zinc-500">
                No exams found matching "{searchTerm}"
              </div>
            ) : (
              filteredCategories.map(({ cat, exams }) => (
                <div key={cat} className="py-2 first:pt-1 last:pb-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                    {cat}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {exams.map((exam) => {
                      const isSelected = value === exam;
                      const isReady = POPULATED_EXAMS.has(exam);
                      const qCount = POPULATED_EXAM_COUNTS[exam]?.questions || 0;
                      const isSampleBank = isReady && qCount < FULL_BANK_MIN_QUESTIONS;
                      return (
                        <div
                          key={exam}
                          onClick={() => {
                            if (!isReady) return;
                            onChange(exam);
                            setIsOpen(false);
                            setSearchTerm("");
                          }}
                          aria-disabled={!isReady}
                          className={`px-2.5 py-1.5 text-xs rounded-md transition-colors flex items-center justify-between ${
                            !isReady
                              ? "text-zinc-500 opacity-55 cursor-not-allowed"
                              : isSelected
                              ? "bg-white text-black font-semibold cursor-pointer"
                              : "text-zinc-300 hover:bg-zinc-900 hover:text-white cursor-pointer"
                          }`}
                        >
                          <span className="truncate">{exam}</span>
                          {!isReady ? (
                            <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 shrink-0 ml-2">Soon</span>
                          ) : isSelected ? (
                            <span className="text-black text-xs font-bold shrink-0 ml-2">✓</span>
                          ) : isSampleBank ? (
                            <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0 ml-2">Sample • {qCount}Q</span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
