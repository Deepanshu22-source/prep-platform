"use client";

import React, { Suspense, useState, useCallback, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import SearchableDropdown from "@/components/SearchableDropdown";
import ThemeToggle from "@/components/ThemeToggle";
import StudentSidebar from "@/components/StudentSidebar";
import StudentProfileDropdown from "@/components/StudentProfileDropdown";
import MobileBottomTabs from "@/components/MobileBottomTabs";
import BharatVaaniAiTour, {
  startBharatVaaniAiTour,
} from "@/components/ai/BharatVaaniAiTour";
import Link from "next/link";
import { Menu, Target, Sparkles, Bell } from "lucide-react";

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
      className={`text-[#132043] dark:text-zinc-100 selection:bg-[#E56B2B]/20 selection:text-[#C85A1E] font-sans flex flex-col lg:flex-row relative overflow-x-clip transition-colors duration-150 ${
        isTutorPage
          ? "h-[100dvh] overflow-hidden bg-[#FAF8F5] dark:bg-[#060813]"
          : isExamPage
          ? "min-h-screen bg-white dark:bg-[#060813]"
          : "min-h-screen bg-[#FAF8F5] dark:bg-[#060813]"
      }`}
    >
      {/* ── RESPONSIVE DEEP NAVY BHARAT VAANI SIDEBAR ── */}
      {!isExamPage && (
        <StudentSidebar
          mobileOpen={mobileSidebarOpen}
          onMobileClose={handleCloseMobileSidebar}
          collapsed={sidebarCollapsed || inChapterDepth}
          onToggleCollapse={handleToggleCollapse}
        />
      )}

      {/* ── RIGHT WORKSPACE SHELL (CLEAN WARM CREAM HEADER + CONTENT) ──────── */}
      <div className={`flex-1 flex flex-col min-w-0 ${isTutorPage ? "min-h-0 h-full overflow-hidden" : ""}`}>
        {!isExamPage && (
          <header
            className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/92 dark:bg-[#060813]/92 backdrop-blur-xl border-b border-[#EAE4DC] dark:border-white/[0.08] transition-colors ui-chrome ${
              inChapterDepth ? "hidden" : ""
            }`}
          >
            <div className="max-w-5xl mx-auto px-3 sm:px-7 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-4">
              {/* Left: Warm Peach Exam Goal Selector Pill (Exact Image 1 Style) */}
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

                <div className="flex items-center gap-1.5 sm:gap-2 bg-[#F5EDE3] dark:bg-white/[0.06] border border-[#E7D8C7] dark:border-white/[0.1] hover:border-[#D9BE9F] dark:hover:border-white/[0.2] px-2.5 sm:px-3.5 py-1.5 rounded-full transition-all max-w-[155px] xs:max-w-[215px] sm:max-w-[320px] active:scale-[0.98]">
                  <Target className="w-4 h-4 text-[#E56B2B] shrink-0" />
                  <div className="min-w-0 flex-1 text-xs sm:text-[13px] font-bold text-[#132043] dark:text-white">
                    <SearchableDropdown
                      value={targetExam}
                      onChange={setTargetExam}
                      className="bg-transparent border-none text-xs sm:text-[13px] font-bold text-[#132043] dark:text-white py-0 px-0.5 cursor-pointer truncate"
                    />
                  </div>
                </div>
              </div>

              {/* Right: Clean Single AI Demo Pill + Alerts Bell + Theme + Avatar */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startBharatVaaniAiTour()}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FDF1E6] hover:bg-[#FCE5D1] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#B84E14] dark:text-[#F49D6B] border border-[#E56B2B]/30 text-[11px] sm:text-xs font-bold transition-all active:scale-95 cursor-pointer"
                  title="Launch 60-Second Guided Interactive AI Tutorial"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E56B2B] shrink-0" />
                  <span>AI Tutorial</span>
                </button>

                <Link
                  href="/updates"
                  aria-label="Exam updates and notifications"
                  title="Official Exam Alerts & Updates"
                  className="hidden sm:flex relative w-9 h-9 rounded-full items-center justify-center text-[#132043] dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#E56B2B] ring-2 ring-[#FAF8F5] dark:ring-[#060813]" />
                </Link>

                <ThemeToggle variant="toggle" />

                <StudentProfileDropdown headerAvatar />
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
