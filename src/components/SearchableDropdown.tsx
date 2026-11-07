"use client";

import React, { useState, useRef, useEffect } from 'react';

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

interface SearchableDropdownProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}

export default function SearchableDropdown({ value, onChange, placeholder = "Search exam...", className = "" }: SearchableDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter logic based on user search
  const filteredCategories = Object.entries(EXAM_CATEGORIES).map(([cat, exams]) => {
    return {
      cat,
      exams: exams.filter(e => e.toLowerCase().includes(searchTerm.toLowerCase()))
    };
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

      {/* THE SEARCHABLE DROPDOWN MENU */}
      {isOpen && (
        <div className="fixed sm:absolute inset-x-3 top-16 sm:inset-x-auto sm:top-full sm:left-0 sm:min-w-[320px] max-w-[calc(100vw-24px)] z-[9999] mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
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
              <div className="p-4 text-center text-xs text-zinc-500">No exams found matching "{searchTerm}"</div>
            ) : (
              filteredCategories.map(({ cat, exams }) => (
                <div key={cat} className="py-2 first:pt-1 last:pb-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">{cat}</div>
                  <div className="mt-1 space-y-0.5">
                    {exams.map(exam => {
                      const isSelected = value === exam;
                      return (
                        <div
                          key={exam}
                          onClick={() => {
                            onChange(exam);
                            setIsOpen(false);
                            setSearchTerm("");
                          }}
                          className={`px-2.5 py-1.5 text-xs rounded-md cursor-pointer transition-colors flex items-center justify-between ${
                            isSelected
                              ? 'bg-white text-black font-semibold' 
                              : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{exam}</span>
                          {isSelected && <span className="text-black text-xs font-bold shrink-0 ml-2">✓</span>}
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
