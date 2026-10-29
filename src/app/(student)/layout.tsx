"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import WalletDisplay from "@/components/WalletDisplay";
import SearchableDropdown from "@/components/SearchableDropdown";
import NotificationCenterBell from "@/components/NotificationCenterBell";
import ThemeToggle from "@/components/ThemeToggle";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Library,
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

  const navItems = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard },
    { name: "Chapter PYQs", href: "/library", icon: Library },
    { name: "Saved Questions", href: "/vault", icon: Bookmark },
    { name: "My Mistakes", href: "/error-log", icon: FileWarning },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 selection:bg-[#30D158]/20 selection:text-[#30D158] font-sans flex flex-col relative overflow-x-hidden transition-colors duration-150">
      {/* Subtle Ambient Glow Mesh */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-72 blur-3xl pointer-events-none rounded-full bg-emerald-500/[0.05] transition-all" />
      <div className="absolute top-48 right-12 w-80 h-80 blur-3xl pointer-events-none rounded-full bg-cyan-500/[0.04] transition-all" />
      
      {/* ── APPLE CUPERTINO TOP NAVIGATION BAR ──── */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-[#060813]/90 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.08] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          
          {/* 1. Left: Apple-Grade Brand Mark */}
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-[10px] bg-black text-white dark:bg-white dark:text-black flex items-center justify-center font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                P
              </div>
              <span className="font-semibold tracking-tight text-zinc-900 dark:text-white text-base">
                PrepPlatform
              </span>
            </Link>
          </div>

          {/* 2. Center: Segmented Navigation Dock (Cupertino Pill) */}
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

          {/* 3. Right: Active Goal, Theme Switcher, Notifications, Coins & User */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto md:ml-0">
            
            {/* Active Goal Dropdown (Cupertino Capsule) */}
            <div className="hidden lg:flex items-center gap-1.5 bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] px-3 py-1 rounded-full transition-colors shadow-sm">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-white/40 uppercase tracking-wider">
                GOAL:
              </span>
              <div className="w-40 text-xs font-semibold text-zinc-900 dark:text-white">
                <SearchableDropdown
                  value={targetExam}
                  onChange={setTargetExam}
                  className="bg-transparent border-none text-xs font-semibold text-zinc-900 dark:text-white py-0 px-1 cursor-pointer"
                />
              </div>
            </div>

            {/* Apple 1-Click Theme Toggle (Sun / Moon) */}
            <ThemeToggle variant="toggle" />

            {/* Notification Center */}
            <NotificationCenterBell />

            {/* Wallet Balance Display */}
            <WalletDisplay />

            {/* User Profile */}
            <Link
              href="/settings"
              className="flex items-center gap-2 p-1 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors group"
            >
              <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] group-hover:border-black/30 dark:group-hover:border-white/30 flex items-center justify-center font-medium text-xs text-zinc-800 dark:text-white transition-colors">
                {loading
                  ? ".."
                  : (
                      user?.user_metadata?.full_name?.substring(0, 2) ||
                      user?.email?.substring(0, 2) ||
                      "ST"
                    ).toUpperCase()}
              </div>
            </Link>

            {/* Admin Control Link */}
            <Link
              href="/admin"
              title="Admin Portal"
              className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-white/70 hover:text-black dark:hover:text-white text-xs font-medium transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          </div>

        </div>
      </header>

      {/* ── MAIN CONTENT CANVAS (BREATHING ROOM & MONOLITHIC BACKGROUND) ──── */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="w-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ── MOBILE BOTTOM NAVIGATION (GENUINE iOS TAB BAR) ─────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/85 dark:bg-black/80 backdrop-blur-2xl border-t border-black/[0.08] dark:border-white/[0.08] flex justify-around items-center h-16 z-50 px-2 pb-1 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_24px_rgba(0,0,0,0.6)]">
        <Link
          href="/dashboard"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === "/dashboard"
              ? "text-[#30D158] font-semibold"
              : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-1" />
          <span className="text-[10px]">Home</span>
        </Link>
        <Link
          href="/library"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === "/library"
              ? "text-[#30D158] font-semibold"
              : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
          }`}
        >
          <Library className="w-5 h-5 mb-1" />
          <span className="text-[10px]">PYQs</span>
        </Link>
        <Link
          href="/vault"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === "/vault"
              ? "text-[#30D158] font-semibold"
              : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
          }`}
        >
          <Bookmark className="w-5 h-5 mb-1" />
          <span className="text-[10px]">Saved</span>
        </Link>
        <Link
          href="/error-log"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === "/error-log"
              ? "text-[#FF453A] font-semibold"
              : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
          }`}
        >
          <FileWarning className="w-5 h-5 mb-1" />
          <span className="text-[10px]">Mistakes</span>
        </Link>
        <Link
          href="/settings"
          className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            pathname === "/settings"
              ? "text-[#30D158] font-semibold"
              : "text-zinc-500 dark:text-white/40 hover:text-zinc-800 dark:hover:text-white/70"
          }`}
        >
          <Settings className="w-5 h-5 mb-1" />
          <span className="text-[10px]">Settings</span>
        </Link>
      </nav>

    </div>
  );
}
