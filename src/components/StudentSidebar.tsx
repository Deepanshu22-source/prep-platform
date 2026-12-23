"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Library,
  BarChart2,
  Bookmark,
  Radio,
  Users,
  Sparkles,
  ShieldCheck,
  CalendarCheck,
  Activity,
  BookOpen,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import StudentProfileDropdown from "@/components/StudentProfileDropdown";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  accent?: "emerald" | "rose";
  isNew?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Preparation",
    items: [
      { name: "Home", href: "/dashboard", icon: LayoutDashboard, accent: "emerald" },
      { name: "Practice & Mocks", href: "/library", icon: Library, accent: "emerald" },
      { name: "AI Voice Tutor", href: "/tutor", icon: Sparkles, accent: "emerald", isNew: true },
      { name: "Exam Guide", href: "/exam-guide", icon: ShieldCheck, accent: "emerald", isNew: true },
      { name: "Study Plan", href: "/study-plan", icon: CalendarCheck, accent: "emerald", isNew: true },
      { name: "Performance", href: "/analytics", icon: BarChart2, accent: "emerald" },
      { name: "Revision Vault", href: "/revision", icon: Bookmark, accent: "rose" },
      { name: "AI Evals", href: "/ai-evals", icon: Activity, accent: "emerald", isNew: true },
    ],
  },
  {
    label: "Updates",
    items: [
      { name: "Exam Updates", href: "/updates", icon: Radio, accent: "emerald" },
      { name: "Community", href: "/community", icon: Users, accent: "emerald" },
    ],
  },
];

function isItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard" || pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNavRow({
  item,
  pathname,
  compact,
  onSelect,
}: {
  item: NavItem;
  pathname: string;
  compact: boolean;
  onSelect?: () => void;
}) {
  const active = isItemActive(pathname, item.href);
  const Icon = item.icon;
  const isRose = item.accent === "rose";

  const activeStyles = isRose
    ? "bg-rose-500/10 dark:bg-rose-500/[0.14] text-rose-700 dark:text-rose-300 border-rose-500/20 font-semibold"
    : "bg-emerald-500/10 dark:bg-emerald-500/[0.14] text-emerald-700 dark:text-emerald-300 border-emerald-500/20 font-semibold";

  const inactiveStyles =
    "text-zinc-600 dark:text-zinc-400 border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]";

  const activeIconColor = isRose
    ? "text-[#FF453A]"
    : "text-emerald-600 dark:text-[#34D399]";

  return (
    <Link
      href={item.href}
      prefetch={true}
      onClick={onSelect}
      title={compact ? item.name : undefined}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center ${
        compact ? "justify-center px-2" : "justify-between px-3"
      } min-h-[44px] py-2 rounded-xl border text-[13px] transition-all duration-150 select-none ${
        active ? activeStyles : inactiveStyles
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Icon
          className={`w-[18px] h-[18px] shrink-0 transition-colors ${
            active
              ? activeIconColor
              : "text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-200"
          }`}
        />
        {!compact && <span className="truncate">{item.name}</span>}
      </div>
      {!compact && (
        <div className="flex items-center gap-1.5 shrink-0">
          {item.isNew && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 leading-none">
              New
            </span>
          )}
          {active && (
            <ChevronRight className={`w-3.5 h-3.5 shrink-0 opacity-70 ${activeIconColor}`} />
          )}
        </div>
      )}
    </Link>
  );
}

function SidebarBody({
  pathname,
  compact,
  targetExam,
  headerAction,
  onSelect,
}: {
  pathname: string;
  compact: boolean;
  targetExam: string;
  headerAction: React.ReactNode;
  onSelect?: () => void;
}) {
  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand Header — Matches Bharat Vaani (PrepPlatform) Identity */}
      <div
        className={`flex items-center shrink-0 ${
          compact ? "justify-center px-2" : "justify-between px-3"
        } h-16 border-b border-black/[0.06] dark:border-white/[0.06]`}
      >
        {!compact && (
          <Link
            href="/dashboard"
            onClick={onSelect}
            className="flex items-center gap-2.5 group min-w-0"
          >
            <div className="w-8 h-8 rounded-[10px] bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.3)] shrink-0 group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <span className="font-extrabold tracking-tight text-zinc-900 dark:text-white text-[14.5px] block leading-tight truncate">
                Bharat Vaani
              </span>
              <span
                suppressHydrationWarning
                className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 block truncate"
              >
                PrepPlatform • {(targetExam || "Exam Hub").replace(/\s*\(.*?\)\s*/g, "")}
              </span>
            </div>
          </Link>
        )}
        {headerAction}
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 min-h-0 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!compact && (
              <div className="px-3 pb-1 text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                {group.label}
              </div>
            )}
            <nav className="space-y-1" aria-label={group.label}>
              {group.items.map((item) => (
                <SidebarNavRow
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  compact={compact}
                  onSelect={onSelect}
                />
              ))}
            </nav>
          </div>
        ))}
      </div>

      {/* Bottom Profile Account Dock */}
      <div className="shrink-0 p-3 border-t border-black/[0.06] dark:border-white/[0.06]">
        <StudentProfileDropdown compact={compact} onNavigate={onSelect} />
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

/**
 * Responsive Apple HIG navigation sidebar:
 * - Mobile/tablet (< lg): Slide-over frosted glass drawer triggered via menu button or edge swipe.
 * - Desktop (lg+): Sticky collapsible left workspace rail.
 */
export default function StudentSidebar({
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapse,
}: StudentSidebarProps) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const { targetExam } = useUser();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => {
      for (const group of NAV_GROUPS) {
        for (const item of group.items) {
          if (item.href !== pathname) {
            try {
              router.prefetch(item.href);
            } catch {}
          }
        }
      }
    }, 650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically close mobile drawer whenever route changes
  useEffect(() => {
    onMobileClose();
  }, [pathname, onMobileClose]);

  // Close drawer on Escape and lock body scroll while open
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
      {/* ── DESKTOP PERSISTENT SIDEBAR RAIL (lg+) ────────────────────────── */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-40 bg-white/85 dark:bg-[#0b0d17]/95 backdrop-blur-2xl border-r border-black/[0.08] dark:border-white/[0.08] transition-[width] duration-200 ease-out ${
          collapsed ? "w-[72px]" : "w-56"
        }`}
      >
        <SidebarBody
          pathname={pathname}
          compact={collapsed}
          targetExam={mounted ? targetExam : "SSC CGL (Tier 1)"}
          headerAction={
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-[18px] h-[18px]" />
              ) : (
                <PanelLeftClose className="w-[18px] h-[18px]" />
              )}
            </button>
          }
        />
      </aside>

      {/* ── MOBILE / TABLET SLIDE-OUT DRAWER (< lg) ──────────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onMobileClose}
              aria-hidden="true"
              className="fixed inset-0 bg-black/45 dark:bg-black/65 backdrop-blur-xs"
            />

            {/* Slide-Over Panel */}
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
              className="relative w-[280px] max-w-[84vw] h-full bg-white/95 dark:bg-[#0b0d17]/98 backdrop-blur-2xl border-r border-black/[0.08] dark:border-white/[0.08] shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] flex flex-col"
            >
              <SidebarBody
                pathname={pathname}
                compact={false}
                targetExam={mounted ? targetExam : "SSC CGL (Tier 1)"}
                onSelect={onMobileClose}
                headerAction={
                  <button
                    type="button"
                    onClick={onMobileClose}
                    aria-label="Close navigation menu"
                    className="w-11 h-11 -mr-1.5 rounded-xl flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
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
