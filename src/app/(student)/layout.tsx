"use client";

import React, { Suspense, useState, useCallback, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import SearchableDropdown from "@/components/SearchableDropdown";
import ThemeToggle from "@/components/ThemeToggle";
import StudentSidebar from "@/components/StudentSidebar";
import MobileBottomTabs from "@/components/MobileBottomTabs";
import BharatVaaniAiTour, {
  startBharatVaaniAiTour,
} from "@/components/ai/BharatVaaniAiTour";
import Link from "next/link";
import { Menu, Flame, Target, Sparkles } from "lucide-react";

const SIDEBAR_COLLAPSED_KEY = "prepplatform_sidebar_collapsed";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { targetExam, setTargetExam } = useUser();

  const isExamPage = pathname === "/exam" || pathname?.startsWith("/exam/");
  const isTutorPage =
    pathname === "/tutor" ||
    pathname?.startsWith("/tutor/") ||
    pathname === "/exam-guide" ||
    pathname?.startsWith("/exam-guide/");
  const isResultsPage = pathname === "/results" || pathname?.startsWith("/results");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [inChapterDepth, setInChapterDepth] = useState(false);
  const showBottomTabs = !isExamPage && !isResultsPage && !inChapterDepth;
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleDepthChange = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setInChapterDepth(Boolean(detail?.active));
    };
    window.addEventListener("prep:chapter-depth", handleDepthChange);
    return () => window.removeEventListener("prep:chapter-depth", handleDepthChange);
  }, []);

  useEffect(() => {
    if (pathname !== "/library") {
      setInChapterDepth(false);
    }
  }, [pathname]);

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
      className={`text-zinc-900 dark:text-zinc-100 selection:bg-[#30D158]/20 selection:text-[#30D158] font-sans flex flex-col lg:flex-row relative overflow-x-clip transition-colors duration-150 ${
        isTutorPage
          ? "h-[100dvh] overflow-hidden bg-white dark:bg-[#060813]"
          : isExamPage
          ? "min-h-screen bg-white dark:bg-[#060813]"
          : "min-h-screen bg-[#F2F2F7] dark:bg-[#060813]"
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
          collapsed={sidebarCollapsed || inChapterDepth}
          onToggleCollapse={handleToggleCollapse}
        />
      )}

      {/* ── RIGHT WORKSPACE SHELL (HEADER + SCROLLABLE CONTENT) ─────────────── */}
      <div className={`flex-1 flex flex-col min-w-0 ${isTutorPage ? "min-h-0 h-full overflow-hidden" : ""}`}>
        {!isExamPage && (
          <header
            className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-white/85 dark:bg-[#060813]/92 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.08] transition-colors ui-chrome ${
              inChapterDepth ? "hidden" : ""
            }`}
          >
            <div className="max-w-5xl mx-auto px-2.5 sm:px-6 h-12 lg:h-14 flex items-center justify-between gap-2 sm:gap-4">
              {/* Left: Native Goal Pill Selector */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                {isResultsPage && (
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(true)}
                    aria-label="Open navigation sidebar"
                    aria-expanded={mobileSidebarOpen}
                    className="lg:hidden min-w-[36px] min-h-[36px] w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center text-zinc-700 dark:text-zinc-200 shadow-2xs active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                )}

                {/* Native App Goal Pill Trigger (Mobile & Desktop) */}
                <div className="flex items-center gap-1.5 bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] hover:border-black/[0.16] dark:hover:border-white/[0.2] px-3 py-1.5 rounded-full transition-all shadow-2xs max-w-[240px] xs:max-w-[280px] sm:max-w-[320px] active:scale-[0.98]">
                  <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0 flex-1 text-xs font-bold text-zinc-900 dark:text-white">
                    <SearchableDropdown
                      value={targetExam}
                      onChange={setTargetExam}
                      className="bg-transparent border-none text-xs font-bold text-zinc-900 dark:text-white py-0 px-0.5 cursor-pointer truncate"
                    />
                  </div>
                </div>
              </div>

              {/* Right: Interactive AI Tour + Daily Sprint Pill + 1-Tap Theme Switcher */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startBharatVaaniAiTour()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition-all active:scale-95 cursor-pointer"
                  title="Interactive 6-Step Live AI Feature Tour (Spotlight + Sample Demos)"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>AI Tour</span>
                </button>

                <Link
                  href={`/exam?mode=custom&submode=drill&exam=${encodeURIComponent(
                    targetExam || "SSC CGL (Tier 1)"
                  )}&count=10`}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold transition-all active:scale-95"
                  title="Launch 10-Question Daily Mixed PYQ Sprint"
                >
                  <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span className="hidden sm:inline">10Q Sprint</span>
                </Link>

                <ThemeToggle variant="toggle" />
              </div>
            </div>
          </header>
        )}

        {/* ── MAIN CONTENT CANVAS (UNOBSTRUCTED FULL HEIGHT ON MOBILE) ──────── */}
        {isExamPage ? (
          <div className="flex-1 w-full">{children}</div>
        ) : isTutorPage ? (
          <main className="flex-1 min-h-0 flex flex-col w-full max-w-5xl mx-auto px-0 lg:px-6 pt-0 lg:pt-4 pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pb-5 overflow-hidden">
            <div className="flex-1 min-h-0 flex flex-col w-full">{children}</div>
          </main>
        ) : (
          <main
            className={`flex-1 w-full max-w-5xl mx-auto px-2.5 sm:px-6 pt-2 sm:pt-5 ${
              showBottomTabs
                ? "pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-12"
                : "pb-10 sm:pb-12"
            }`}
          >
            <div className="w-full">{children}</div>
          </main>
        )}

        {/* ── NATIVE MOBILE BOTTOM TAB BAR (< lg) ───────────────────────────── */}
        {showBottomTabs && (
          <MobileBottomTabs
            moreOpen={mobileSidebarOpen}
            onOpenMore={() => setMobileSidebarOpen((prev) => !prev)}
          />
        )}

        {/* ── UNIFIED BHARAT VAANI SPOTLIGHT + 1-CLICK LIVE AI TOUR ─────────── */}
        <Suspense fallback={null}>
          <BharatVaaniAiTour />
        </Suspense>
      </div>
    </div>
  );
}
