"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Menu,
  X,
  ChevronRight,
  LayoutDashboard,
  BookOpen,
  Tag,
  Zap,
  Sparkles,
  CalendarCheck,
} from "lucide-react";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "text-emerald-500", highlight: true },
  { href: "/tutor", label: "AI Exam Tutor", icon: Sparkles, color: "text-emerald-500", badge: "NEW" },
  { href: "/study-plan", label: "7-Day AI Study Plan", icon: CalendarCheck, color: "text-violet-500" },
  { href: "/updates", label: "Live Updates", icon: Zap, color: "text-red-500", badge: "LIVE" },
  { href: "#exams", label: "All Exams", icon: BookOpen, color: "text-zinc-500" },
  { href: "#pricing", label: "Pricing & Early Access", icon: Tag, color: "text-zinc-500" },
];

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Hamburger trigger — only visible on mobile */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl border border-black/[0.08] dark:border-white/[0.10] bg-black/[0.04] dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white hover:border-black/[0.16] dark:hover:border-white/[0.2] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 cursor-pointer"
      >
        <Menu className="w-4 h-4" />
      </button>

      {/* Render backdrop + drawer via Portal to escape sticky header backdrop-filter containing block */}
      {mounted &&
        open &&
        createPortal(
          <div className="md:hidden fixed inset-0 z-[100]">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Mobile Navigation Drawer"
              className="fixed top-0 right-0 h-[100dvh] w-72 max-w-[85vw] bg-white dark:bg-[#07091a] border-l border-black/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col z-10"
            >
              {/* Drawer header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center font-mono font-black text-xs shadow-[0_0_14px_rgba(245,158,11,0.4)]">
                    P
                  </div>
                  <span className="font-extrabold text-zinc-900 dark:text-white text-sm tracking-tight">
                    Prep
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-cyan-500 dark:from-emerald-400 dark:to-cyan-400">
                      Platform
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-8 h-8 rounded-lg border border-black/[0.08] dark:border-white/[0.1] flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-white transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Nav links */}
              <nav className="flex-1 px-4 py-4 flex flex-col gap-1 overflow-y-auto">
                {links.map(({ href, label, icon: Icon, color, badge, highlight }) => {
                  const isAnchor = href.startsWith("#");
                  const Comp = isAnchor ? "a" : Link;
                  return (
                    <Comp
                      key={href}
                      href={href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center justify-between px-3 py-3 rounded-xl text-sm font-medium transition-all ${
                        highlight
                          ? "bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15"
                          : "text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-black dark:hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${color}`} />
                        <span>{label}</span>
                        {badge && (
                          <span
                            className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                              badge === "NEW"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                : "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30"
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-600" />
                    </Comp>
                  );
                })}
              </nav>

              {/* CTA at bottom of drawer */}
              <div className="px-4 pb-8 pt-4 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-col gap-2">
                <Link
                  href="/onboarding"
                  onClick={() => setOpen(false)}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-extrabold text-center shadow-[0_0_20px_rgba(5,150,105,0.4)] hover:from-emerald-500 hover:to-teal-500 transition-all"
                >
                  Start Free Practice
                </Link>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="w-full py-3 rounded-full border border-black/[0.1] dark:border-white/[0.1] text-zinc-800 dark:text-zinc-300 text-sm font-semibold text-center hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all"
                >
                  Sign In
                </Link>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
