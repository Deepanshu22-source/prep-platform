"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  BookOpen,
  Target,
  Sparkles,
  CalendarCheck,
  ShieldCheck,
  BarChart2,
  Bookmark,
  Megaphone,
  Activity,
  Crown,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import { useUser } from "@/context/UserContext";

interface NavItem {
  name: string;
  href: string;
  matchPath: string;
  matchTab?: "chapter" | "full";
  icon: LucideIcon;
  isNew?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { name: "Home", href: "/dashboard", matchPath: "/dashboard", icon: Home },
  {
    name: "Practice (PYQs)",
    href: "/library?tab=chapter",
    matchPath: "/library",
    matchTab: "chapter",
    icon: BookOpen,
  },
  {
    name: "Mock Tests",
    href: "/library?tab=full",
    matchPath: "/library",
    matchTab: "full",
    icon: Target,
  },
  {
    name: "AI Tutor",
    href: "/tutor",
    matchPath: "/tutor",
    icon: Sparkles,
    isNew: true,
  },
  {
    name: "Study Plan",
    href: "/study-plan",
    matchPath: "/study-plan",
    icon: CalendarCheck,
    isNew: true,
  },
  {
    name: "Exam Guide",
    href: "/exam-guide",
    matchPath: "/exam-guide",
    icon: ShieldCheck,
    isNew: true,
  },
  {
    name: "Analysis",
    href: "/analytics",
    matchPath: "/analytics",
    icon: BarChart2,
  },
  {
    name: "Library & Saved",
    href: "/revision",
    matchPath: "/revision",
    icon: Bookmark,
  },
  {
    name: "AI Evals",
    href: "/ai-evals",
    matchPath: "/ai-evals",
    icon: Activity,
    isNew: true,
  },
  {
    name: "Updates",
    href: "/updates",
    matchPath: "/updates",
    icon: Megaphone,
  },
];

function isItemActive(
  pathname: string,
  currentTab: string | null,
  item: NavItem
): boolean {
  if (item.matchPath === "/dashboard") {
    return pathname === "/dashboard" || pathname === "/";
  }
  if (item.matchPath === "/library") {
    if (pathname !== "/library" && !pathname.startsWith("/library/")) {
      return false;
    }
    const normalizedTab = (currentTab || "chapter").toLowerCase();
    if (item.matchTab === "full") {
      return normalizedTab === "full";
    }
    return normalizedTab !== "full";
  }
  return pathname === item.matchPath || pathname.startsWith(`${item.matchPath}/`);
}

function SearchTabReader({
  onChange,
}: {
  onChange: (tab: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const tab = searchParams?.get("tab") || null;
  useEffect(() => {
    onChange(tab);
  }, [tab, onChange]);
  return null;
}

function SidebarNavRow({
  item,
  pathname,
  currentTab,
  compact,
  onSelect,
}: {
  item: NavItem;
  pathname: string;
  currentTab: string | null;
  compact: boolean;
  onSelect?: () => void;
}) {
  const active = isItemActive(pathname, currentTab, item);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      prefetch={true}
      onClick={onSelect}
      title={compact ? item.name : undefined}
      aria-current={active ? "page" : undefined}
      style={{ color: active ? "#FFFFFF" : "rgba(226, 232, 240, 0.86)" }}
      className={`group flex items-center ${
        compact ? "justify-center px-2" : "justify-between px-3.5"
      } min-h-[42px] py-2 rounded-xl text-[13.5px] transition-all duration-150 select-none ${
        active
          ? "bg-white/[0.16] font-semibold shadow-2xs"
          : "font-medium hover:bg-white/[0.08]"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Icon
          className={`w-[18px] h-[18px] shrink-0 transition-colors ${
            active
              ? "text-white"
              : "text-slate-300/85 group-hover:text-white"
          }`}
        />
        {!compact && <span className="truncate">{item.name}</span>}
      </div>

      {!compact && item.isNew && (
        <span
          style={{ color: "#FFB68B" }}
          className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-[#E56B2B]/22 border border-[#E56B2B]/40 leading-none shrink-0"
        >
          New
        </span>
      )}
    </Link>
  );
}

function SidebarBody({
  pathname,
  currentTab,
  compact,
  headerAction,
  onSelect,
}: {
  pathname: string;
  currentTab: string | null;
  compact: boolean;
  headerAction: React.ReactNode;
  onSelect?: () => void;
}) {
  return (
    <div className="flex flex-col h-full min-h-0 text-white">
      {/* Brand Header — Matches Image 1 Deep Navy Bharat Vaani PrepPlatform */}
      <div
        className={`flex items-center shrink-0 ${
          compact ? "justify-center px-2 py-4" : "justify-between px-4 pt-5 pb-4"
        }`}
      >
        {!compact && (
          <Link
            href="/dashboard"
            onClick={onSelect}
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#E56B2B]/20 border border-[#E56B2B]/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5 text-[#F28C4B] stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <span
                style={{ color: "#FFFFFF" }}
                className="font-extrabold tracking-tight text-[17px] block leading-tight truncate"
              >
                Bharat Vaani
              </span>
              <span
                style={{ color: "rgba(203, 213, 225, 0.8)" }}
                className="text-[11.5px] font-medium block truncate mt-0.5"
              >
                PrepPlatform
              </span>
            </div>
          </Link>
        )}
        {headerAction}
      </div>

      {/* Clean Single-Column Navigation (Zero Badge Clutter) */}
      <div className="flex-1 min-h-0 px-3 py-2 overflow-y-auto no-scrollbar">
        <nav className="space-y-1" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => (
            <SidebarNavRow
              key={item.href}
              item={item}
              pathname={pathname}
              currentTab={currentTab}
              compact={compact}
              onSelect={onSelect}
            />
          ))}
        </nav>
      </div>

      {/* Subtle Divider + Warm Gold Exam Hub Card (Exact Image 1 Footer) */}
      <div className="shrink-0 px-3.5 pt-3 pb-4 border-t border-white/[0.1]">
        <Link
          href="/library?tab=chapter"
          onClick={onSelect}
          title="39 Competitive & Board Exams in One Place"
          className={`flex items-center ${
            compact ? "justify-center p-2.5" : "gap-3 px-3.5 py-3"
          } rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-[#D4915D]/45 transition-colors`}
        >
          <Crown className="w-4 h-4 text-[#F29A52] shrink-0 fill-[#F29A52]/25" />
          {!compact && (
            <span
              style={{ color: "rgba(241, 245, 249, 0.92)" }}
              className="text-[11.5px] font-medium leading-snug"
            >
              All Competitive Exams in One Place
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}

interface StudentSidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function StudentSidebar({
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapse,
}: StudentSidebarProps) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const { targetExam } = useUser();
  const [currentTab, setCurrentTab] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      for (const item of NAV_ITEMS) {
        if (item.matchPath !== pathname) {
          try {
            router.prefetch(item.href);
          } catch {}
        }
      }
    }, 650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetExam]);

  useEffect(() => {
    onMobileClose();
  }, [pathname, onMobileClose]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      <Suspense fallback={null}>
        <SearchTabReader onChange={setCurrentTab} />
      </Suspense>

      {/* ── DESKTOP DEEP NAVY PERSISTENT SIDEBAR RAIL (lg+) ────────────── */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-40 bg-[#132043] dark:bg-[#0B132B] border-r border-[#1E2F5D] dark:border-white/[0.08] transition-[width] duration-200 ease-out ${
          collapsed ? "w-[72px]" : "w-56"
        }`}
      >
        <SidebarBody
          pathname={pathname}
          currentTab={currentTab}
          compact={collapsed}
          headerAction={
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300/80 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-[17px] h-[17px]" />
              ) : (
                <PanelLeftClose className="w-[17px] h-[17px]" />
              )}
            </button>
          }
        />
      </aside>

      {/* ── MOBILE / TABLET SLIDE-OUT DRAWER (< lg) ──────────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onMobileClose}
              aria-hidden="true"
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.9 }}
              drag="x"
              dragDirectionLock
              dragConstraints={{ left: -280, right: 0 }}
              dragElastic={{ left: 0.1, right: 0 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -70 || info.velocity.x < -300) {
                  onMobileClose();
                }
              }}
              aria-label="Primary Navigation Drawer"
              className="relative w-[272px] max-w-[84vw] h-full bg-[#132043] dark:bg-[#0B132B] border-r border-white/[0.1] shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] flex flex-col"
            >
              <SidebarBody
                pathname={pathname}
                currentTab={currentTab}
                compact={false}
                onSelect={onMobileClose}
                headerAction={
                  <button
                    type="button"
                    onClick={onMobileClose}
                    aria-label="Close navigation menu"
                    className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                }
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
