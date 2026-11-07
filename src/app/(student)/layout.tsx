"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import SearchableDropdown from "@/components/SearchableDropdown";
import NotificationCenterBell from "@/components/NotificationCenterBell";
import ThemeToggle from "@/components/ThemeToggle";
import StudentProfileDropdown from "@/components/StudentProfileDropdown";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Library,
  BarChart2,
  FileWarning,
  Settings,
  Bookmark,
  Shield,
  Zap,
  ChevronDown,
} from "lucide-react";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, targetExam, setTargetExam } = useUser();

  const isExamPage = pathname === "/exam" || pathname?.startsWith("/exam");

  const navItems = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard },
    { name: "Practice Library", href: "/library", icon: Library },
    { name: "Analysis", href: "/analytics", icon: BarChart2 },
    { name: "My Mistakes", href: "/error-log", icon: FileWarning },
  ];

  return (
    <div className={`min-h-screen text-zinc-900 dark:text-zinc-100 selection:bg-[#30D158]/20 selection:text-[#30D158] font-sans flex flex-col relative overflow-x-hidden transition-colors duration-150 ${
      isExamPage ? "bg-white dark:bg-[#060813]" : "bg-[#F2F2F7] dark:bg-[#060813]"
    }`}>
      {/* Subtle Ambient Glow Mesh */}
      {!isExamPage && (
        <>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-72 blur-3xl pointer-events-none rounded-full bg-emerald-500/[0.05] transition-all" />
          <div className="absolute top-48 right-12 w-80 h-80 blur-3xl pointer-events-none rounded-full bg-cyan-500/[0.04] transition-all" />
        </>
      )}
      
      {/* ── APPLE CUPERTINO TOP NAVIGATION BAR (HIDDEN DURING ACTIVE EXAM) ──── */}
      {!isExamPage && (
        <header className="sticky top-0 z-50 bg-white/80 dark:bg-[#060813]/90 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.08] transition-colors">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            
            {/* 1. Left: Apple-Grade Brand Mark & Mobile Goal Selector */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link href="/dashboard" className="flex items-center gap-2 sm:gap-2.5 group">
                <div className="w-8 h-8 rounded-[10px] bg-black text-white dark:bg-white dark:text-black flex items-center justify-center font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                  P
                </div>
                <span className="font-semibold tracking-tight text-zinc-900 dark:text-white text-base hidden sm:inline">
                  PrepPlatform
                </span>
              </Link>

              {/* Active Goal Pill (Visible on Both Mobile & Desktop) */}
              <div className="flex items-center gap-1 sm:gap-1.5 bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] px-2.5 py-1 rounded-full transition-colors shadow-xs max-w-[155px] xs:max-w-[190px] sm:max-w-[240px]">
                <span className="text-[9px] font-bold text-zinc-400 dark:text-white/40 uppercase tracking-wider hidden xs:inline">
                  GOAL:
                </span>
                <div className="min-w-0 flex-1 text-xs font-semibold text-zinc-900 dark:text-white">
                  <SearchableDropdown
                    value={targetExam}
                    onChange={setTargetExam}
                    className="bg-transparent border-none text-xs font-semibold text-zinc-900 dark:text-white py-0 px-0.5 cursor-pointer truncate"
                  />
                </div>
              </div>
            </div>

            {/* 2. Center: Segmented Navigation Dock (Cupertino Pill - Desktop) */}
            <nav className="hidden md:flex items-center gap-0.5 bg-zinc-200/70 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] p-1 rounded-full shadow-inner">
              {navItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`
                      relative flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-150
                      ${isActive
                        ? "bg-white dark:bg-white/[0.14] text-black dark:text-white shadow-sm border border-black/[0.06] dark:border-white/[0.12]"
                        : "text-zinc-600 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                      }
                    `}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#30D158]" : "text-zinc-400 dark:text-white/50"}`} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            {/* 3. Right: Theme Switcher, Notifications & Unified Profile Popover */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto md:ml-0">
              {/* Apple 1-Click Theme Toggle (Sun / Moon) */}
              <ThemeToggle variant="toggle" />

              {/* Notification Center */}
              <NotificationCenterBell />

              {/* Unified Student Profile Popover (Coins, Saved, Settings, Admin, Sign Out) */}
              <StudentProfileDropdown />
            </div>

          </div>
        </header>
      )}

      {/* ── MAIN CONTENT CANVAS ──── */}
      {isExamPage ? (
        <div className="flex-1 w-full">{children}</div>
      ) : (
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-28 sm:pb-8">
          <div className="w-full">{children}</div>
        </main>
      )}

      {/* ── MOBILE BOTTOM NAVIGATION (5 CORE PILLARS WITH SAFE AREA INSET) ── */}
      {!isExamPage && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-[#0c0d14]/90 backdrop-blur-2xl border-t border-black/[0.08] dark:border-white/[0.08] flex justify-around items-center h-16 z-50 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_24px_rgba(0,0,0,0.6)]">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
              pathname === "/dashboard"
                ? "text-[#30D158] font-bold"
                : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
            }`}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Home</span>
          </Link>
          <Link
            href="/library"
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
              pathname.startsWith("/library")
                ? "text-[#30D158] font-bold"
                : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
            }`}
          >
            <Library className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">PYQs</span>
          </Link>
          <Link
            href="/analytics"
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
              pathname.startsWith("/analytics")
                ? "text-[#30D158] font-bold"
                : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
            }`}
          >
            <BarChart2 className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Analysis</span>
          </Link>
          <Link
            href="/error-log"
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
              pathname.startsWith("/error-log")
                ? "text-[#FF453A] font-bold"
                : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
            }`}
          >
            <FileWarning className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Mistakes</span>
          </Link>
          <Link
            href="/vault"
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
              pathname.startsWith("/vault")
                ? "text-[#30D158] font-bold"
                : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
            }`}
          >
            <Bookmark className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Saved</span>
          </Link>
        </nav>
      )}

    </div>
  );
}
