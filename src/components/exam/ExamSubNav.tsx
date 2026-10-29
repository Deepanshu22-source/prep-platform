"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  BookOpen, 
  Layers, 
  FileText, 
  TrendingUp, 
  CreditCard, 
  Award, 
  UserCheck, 
  CheckSquare, 
  ArrowRight
} from "lucide-react";

export const EXAM_SEO_TABS = [
  { id: "overview", label: "Overview", icon: Layers, pathSuffix: "" },
  { id: "syllabus", label: "Syllabus", icon: BookOpen, pathSuffix: "/syllabus" },
  { id: "exam-pattern", label: "Pattern", icon: CheckSquare, pathSuffix: "/exam-pattern" },
  { id: "previous-year-papers", label: "PYQs", icon: FileText, pathSuffix: "/previous-year-papers" },
  { id: "cut-off", label: "Cut Off", icon: TrendingUp, pathSuffix: "/cut-off" },
  { id: "admit-card", label: "Admit Card", icon: Award, pathSuffix: "/admit-card" },
  { id: "eligibility", label: "Eligibility", icon: UserCheck, pathSuffix: "/eligibility" },
  { id: "salary", label: "Salary", icon: CreditCard, pathSuffix: "/salary" },
  { id: "selection-process", label: "Selection", icon: ArrowRight, pathSuffix: "/selection-process" },
] as const;

interface ExamSubNavProps {
  slug: string;
  shortTitle: string;
  activeTab?: string;
  libraryUrl?: string;
}

export default function ExamSubNav({ slug, shortTitle, activeTab = "overview", libraryUrl }: ExamSubNavProps) {
  const pathname = usePathname();

  return (
    <nav className="sticky top-14 z-30 bg-[#060813]/90 backdrop-blur-2xl border-b border-white/[0.08] shadow-xs transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-13 overflow-x-auto no-scrollbar">
        {/* Apple Segmented Dock */}
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/[0.08] shrink-0">
          {EXAM_SEO_TABS.map((tab) => {
            const targetHref = `/exams/${slug}${tab.pathSuffix}`;
            const isActive = activeTab === tab.id || (tab.id === "overview" && pathname === `/exams/${slug}`);
            const Icon = tab.icon;

            return (
              <Link
                key={tab.id}
                href={targetHref}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all shrink-0 ${
                  isActive
                    ? "bg-white text-black font-semibold shadow-xs"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-black" : "text-zinc-500"}`} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Practice CTA shortcut */}
        {libraryUrl && (
          <div className="hidden md:flex items-center shrink-0">
            <Link
              href={libraryUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white text-black hover:bg-zinc-200 text-xs font-semibold rounded-full shadow-xs transition-all"
            >
              <span>Practice {shortTitle}</span>
              <ArrowRight className="w-3 h-3 text-black" />
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
