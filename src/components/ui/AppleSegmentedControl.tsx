"use client";

import React from "react";

export interface SegmentOption {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  count?: number | string;
  hasDot?: boolean;
}

export interface AppleSegmentedControlProps {
  options: SegmentOption[];
  activeId: string;
  onChange: (id: string) => void;
  size?: "sm" | "md";
  className?: string;
}

export default function AppleSegmentedControl({
  options,
  activeId,
  onChange,
  size = "md",
  className = "",
}: AppleSegmentedControlProps) {
  const containerPadding = size === "sm" ? "p-1 gap-1" : "p-1 sm:p-1.5 gap-1 sm:gap-1.5";
  const itemPadding = size === "sm" ? "px-1.5 sm:px-3 py-1 text-xs" : "px-2 sm:px-3.5 py-1.5 text-xs";

  return (
    <div
      className={`w-full sm:w-auto flex items-center rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.06] backdrop-blur-md ${containerPadding} ${className}`}
    >
      {options.map((option) => {
        const isActive = activeId === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`
              flex-1 sm:flex-none min-w-0 sm:whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer select-none
              ${itemPadding}
              ${
                isActive
                  ? "bg-white dark:bg-white dark:text-zinc-950 text-zinc-950 font-semibold shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-white/[0.04]"
              }
            `}
          >
            {option.icon && (
              <span className={`shrink-0 ${isActive ? "text-zinc-950" : "text-zinc-500 dark:text-zinc-400"}`}>
                {option.icon}
              </span>
            )}
            {option.shortLabel ? (
              <>
                <span className="hidden sm:inline truncate">{option.label}</span>
                <span className="sm:hidden truncate">{option.shortLabel}</span>
              </>
            ) : (
              <span className="truncate">{option.label}</span>
            )}
            {option.count !== undefined && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md shrink-0 ${
                  isActive ? "bg-black/10 text-zinc-900 font-bold" : "bg-black/5 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {option.count}
              </span>
            )}
            {option.hasDot && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0 ring-1 ring-white dark:ring-zinc-900" />
            )}
          </button>
        );
      })}
    </div>
  );
}
