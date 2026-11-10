"use client";

import React, { useState, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import SearchableDropdown from "@/components/SearchableDropdown";
import ThemeToggle from "@/components/ThemeToggle";
import StudentProfileDropdown from "@/components/StudentProfileDropdown";
import StudentSidebar from "@/components/StudentSidebar";
import { Menu } from "lucide-react";

const SIDEBAR_COLLAPSED_KEY = "prepplatform_sidebar_collapsed";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { targetExam, setTargetExam } = useUser();

  const isExamPage = pathname === "/exam" || pathname?.startsWith("/exam");

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
      } catch {
        return false;
      }
    }
    return false;
  });

  const handleCloseMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  // Support natural left-edge swipe right on mobile to open sidebar drawer
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (isExamPage || mobileSidebarOpen || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (touch.clientX <= 28) {
        touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      } else {
        touchStartRef.current = null;
      }
    },
    [isExamPage, mobileSidebarOpen]
  );

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || isExamPage || mobileSidebarOpen || e.changedTouches.length !== 1) return;

      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dx > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        setMobileSidebarOpen(true);
      }
    },
    [isExamPage, mobileSidebarOpen]
  );

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`min-h-screen text-zinc-900 dark:text-zinc-100 selection:bg-[#30D158]/20 selection:text-[#30D158] font-sans flex flex-col lg:flex-row relative overflow-x-clip transition-colors duration-150 ${
        isExamPage ? "bg-white dark:bg-[#060813]" : "bg-[#F2F2F7] dark:bg-[#060813]"
      }`}
    >
      {/* Subtle Ambient Glow Mesh */}
      {!isExamPage && (
        <>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-72 blur-3xl pointer-events-none rounded-full bg-emerald-500/[0.05] transition-all" />
          <div className="absolute top-48 right-12 w-80 h-80 blur-3xl pointer-events-none rounded-full bg-cyan-500/[0.04] transition-all" />
        </>
      )}

      {/* ── RESPONSIVE APPLE SIDEBAR (MOBILE DRAWER + DESKTOP PERSISTENT RAIL) ── */}
      {!isExamPage && (
        <StudentSidebar
          mobileOpen={mobileSidebarOpen}
          onMobileClose={handleCloseMobileSidebar}
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />
      )}

      {/* ── RIGHT WORKSPACE SHELL (HEADER + SCROLLABLE CONTENT) ─────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {!isExamPage && (
          <header className="sticky top-0 z-40 bg-white/80 dark:bg-[#060813]/90 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.08] transition-colors">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
              {/* Left: Mobile Sidebar Trigger + Active Goal Selector */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open navigation sidebar"
                  aria-expanded={mobileSidebarOpen}
                  className="lg:hidden min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] flex items-center justify-center text-zinc-700 dark:text-zinc-200 shadow-xs active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Active Goal Pill (Visible on Both Mobile & Desktop) */}
                <div className="flex items-center gap-1 sm:gap-1.5 bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] px-2.5 py-1.5 rounded-full transition-colors shadow-xs max-w-[175px] xs:max-w-[210px] sm:max-w-[260px]">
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

              {/* Right: Theme Switcher & Unified Profile Popover */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <ThemeToggle variant="toggle" />
                <StudentProfileDropdown />
              </div>
            </div>
          </header>
        )}

        {/* ── MAIN CONTENT CANVAS (UNOBSTRUCTED FULL HEIGHT ON MOBILE) ──────── */}
        {isExamPage ? (
          <div className="flex-1 w-full">{children}</div>
        ) : (
          <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-10 sm:pb-12">
            <div className="w-full">{children}</div>
          </main>
        )}
      </div>
    </div>
  );
}
