"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Library,
  BarChart2,
  Sparkles,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

interface TabDef {
  id: string;
  label: string;
  href?: string;
  icon: LucideIcon;
  accent?: "emerald" | "rose";
}

const PRIMARY_TABS: TabDef[] = [
  { id: "home", label: "Home", href: "/dashboard", icon: LayoutDashboard, accent: "emerald" },
  { id: "pyqs", label: "PYQs", href: "/library", icon: Library, accent: "emerald" },
  { id: "tutor", label: "AI Tutor", href: "/tutor", icon: Sparkles, accent: "emerald" },
  { id: "analysis", label: "Analysis", href: "/analytics", icon: BarChart2, accent: "emerald" },
  { id: "more", label: "More", icon: LayoutGrid, accent: "emerald" },
];

const MORE_PATHS = ["/exam-guide", "/study-plan", "/revision", "/ai-evals", "/error-log", "/vault", "/practice/custom", "/practice", "/updates", "/community", "/settings", "/pricing"];

function isTabActive(pathname: string, tab: TabDef): boolean {
  if (tab.id === "more") {
    return MORE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  if (!tab.href) return false;
  if (tab.href === "/dashboard") return pathname === "/dashboard" || pathname === "/";
  return pathname === tab.href || pathname.startsWith(`${tab.href}/`);
}

interface MobileBottomTabsProps {
  onOpenMore: () => void;
  moreOpen: boolean;
}

/**
 * Native iOS/Android style bottom tab bar (< lg viewports).
 * Prefetches core workspaces so tab switches feel immediate.
 */
export default function MobileBottomTabs({ onOpenMore, moreOpen }: MobileBottomTabsProps) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();

  useEffect(() => {
    const routes = ["/dashboard", "/library", "/tutor", "/exam-guide", "/analytics", "/study-plan"];
    routes.forEach((route) => {
      try {
        router.prefetch(route);
      } catch {}
    });
  }, [router]);

  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F5]/95 dark:bg-[#0B1224]/95 backdrop-blur-2xl border-t border-[#EAE4DC] dark:border-white/[0.08] shadow-[0_-8px_30px_rgba(19,32,67,0.07)] dark:shadow-[0_-10px_32px_rgba(0,0,0,0.5)] pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 px-1.5 ui-chrome"
    >
      <div className="grid grid-cols-5 items-center max-w-lg mx-auto">
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === "more" ? moreOpen || isTabActive(pathname, tab) : !moreOpen && isTabActive(pathname, tab);
          const isRose = tab.accent === "rose";

          const activeColor = isRose
            ? "text-rose-600 dark:text-[#FF453A]"
            : "text-[#C85A1E] dark:text-[#F49D6B]";

          const pillBg = isRose
            ? "bg-rose-500/12 dark:bg-rose-500/20"
            : "bg-[#FBECE0] dark:bg-[#E56B2B]/20";

          const content = (
            <div className="relative flex flex-col items-center justify-center py-1 min-h-[48px] w-full active:scale-90 transition-transform duration-150">
              {active && (
                <motion.span
                  layoutId="mobile-bottom-tab-pill"
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                  className={`absolute top-1 w-12 h-7 rounded-full ${pillBg} pointer-events-none`}
                />
              )}
              <Icon
                strokeWidth={active ? 2.3 : 1.9}
                className={`relative z-10 w-[20px] h-[20px] transition-colors ${
                  active ? activeColor : "text-[#556175] dark:text-zinc-400"
                }`}
              />
              <span
                className={`relative z-10 mt-1 text-[10px] leading-none tracking-tight transition-colors ${
                  active
                    ? `${activeColor} font-bold`
                    : "text-[#556175] dark:text-zinc-400 font-medium"
                }`}
              >
                {tab.label}
              </span>
            </div>
          );

          if (tab.href) {
            return (
              <Link
                key={tab.id}
                href={tab.href}
                onClick={() => triggerHaptic("light")}
                aria-current={active ? "page" : undefined}
                className="flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic("light");
                onOpenMore();
              }}
              aria-expanded={moreOpen}
              aria-label="Open more tools and settings"
              className="flex items-center justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
