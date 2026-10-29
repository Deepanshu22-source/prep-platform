"use client";

import React, { useState, useRef, useEffect } from "react";
import { useTheme, ThemeMode } from "@/context/ThemeContext";
import { Sun, Moon, Laptop, Check } from "lucide-react";

interface ThemeToggleProps {
  variant?: "pill" | "compact" | "dropdown" | "toggle";
  className?: string;
}

export default function ThemeToggle({ variant = "toggle", className = "" }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const options: Array<{ mode: ThemeMode; label: string; icon: React.ElementType }> = [
    { mode: "system", label: "Auto", icon: Laptop },
    { mode: "light", label: "Light", icon: Sun },
    { mode: "dark", label: "Dark", icon: Moon },
  ];

  const toggleDirect = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  // 1. Direct Apple 1-Click Toggle (Minimalist, zero clutter)
  if (variant === "toggle" || variant === "compact") {
    const isDark = resolvedTheme === "dark";
    return (
      <button
        onClick={toggleDirect}
        className={`w-9 h-9 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] transition-all cursor-pointer ${className}`}
        title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        aria-label="Toggle light/dark theme"
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-700 transition-transform hover:-rotate-12" />
        )}
      </button>
    );
  }

  // 1. Sleek 3-way Segmented Pill (Apple Style for Navigation Header & Settings)
  if (variant === "pill") {
    return (
      <div
        className={`inline-flex items-center gap-0.5 p-1 rounded-full bg-zinc-200/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] shadow-inner ${className}`}
        role="group"
        aria-label="Theme mode selector"
      >
        {options.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.mode;
          return (
            <button
              key={opt.mode}
              onClick={() => setTheme(opt.mode)}
              title={`${opt.label} Theme`}
              className={`
                flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer
                ${isActive
                  ? "bg-white text-zinc-900 dark:bg-white dark:text-black shadow-sm font-semibold"
                  : "text-zinc-600 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                }
              `}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline-block text-[11px]">{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // 2. Compact One-Click Dropdown for Small Screens / Mobile
  const ActiveIcon = resolvedTheme === "dark" ? Moon : Sun;

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-8 h-8 rounded-full bg-white/[0.06] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.16] dark:hover:border-white/[0.16] flex items-center justify-center text-zinc-700 dark:text-white/70 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
        title={`Current Theme: ${theme.toUpperCase()} (${resolvedTheme})`}
        aria-label="Toggle theme menu"
      >
        <ActiveIcon className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-36 rounded-2xl bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.12] p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-white/40 px-2 py-1">
            Appearance
          </div>
          {options.map((opt) => {
            const Icon = opt.icon;
            const isSelected = theme === opt.mode;
            return (
              <button
                key={opt.mode}
                onClick={() => {
                  setTheme(opt.mode);
                  setIsOpen(false);
                }}
                className={`
                  w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer
                  ${isSelected
                    ? "bg-zinc-100 text-black dark:bg-white/[0.12] dark:text-white font-semibold"
                    : "text-zinc-600 dark:text-white/70 hover:bg-zinc-50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white"
                  }
                `}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#30D158]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
