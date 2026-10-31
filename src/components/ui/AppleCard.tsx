"use client";

import React from "react";

export interface AppleCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "interactive" | "selected" | "ghost" | "glass";
  padding?: "none" | "sm" | "md" | "lg";
  selected?: boolean;
}

export default function AppleCard({
  children,
  variant = "default",
  padding = "md",
  selected = false,
  className = "",
  onClick,
  ...props
}: AppleCardProps) {
  const isInteractive = onClick !== undefined || variant === "interactive";
  const activeVariant = selected ? "selected" : variant;

  const baseStyles = "rounded-2xl transition-all duration-200 relative overflow-hidden font-sans";

  const paddingStyles = {
    none: "p-0",
    sm: "p-3.5",
    md: "p-5 sm:p-6",
    lg: "p-6 sm:p-8",
  };

  const variantStyles = {
    default:
      "bg-white dark:bg-[#12131A] border border-zinc-200/80 dark:border-white/[0.08] shadow-[0_1px_3px_rgba(0,0,0,0.04)] dark:shadow-sm text-zinc-900 dark:text-zinc-100",
    interactive:
      "bg-white dark:bg-[#12131A] hover:bg-zinc-50/80 dark:hover:bg-[#161722] border border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20 cursor-pointer shadow-xs hover:shadow-md active:scale-[0.99] text-zinc-900 dark:text-zinc-100",
    selected:
      "bg-emerald-50/60 dark:bg-[#181926] border border-emerald-500/50 dark:border-emerald-500/40 shadow-sm ring-1 ring-emerald-500/30 text-zinc-900 dark:text-zinc-100",
    ghost:
      "bg-zinc-100/60 dark:bg-white/[0.02] border border-zinc-200/50 dark:border-white/[0.05] hover:bg-zinc-100 dark:hover:bg-white/[0.04] text-zinc-900 dark:text-zinc-100",
    glass:
      "bg-white/80 dark:bg-[#12131A]/80 backdrop-blur-xl border border-zinc-200/80 dark:border-white/[0.08] shadow-lg text-zinc-900 dark:text-zinc-100",
  };

  return (
    <div
      onClick={onClick}
      className={`
        ${baseStyles}
        ${paddingStyles[padding]}
        ${variantStyles[activeVariant]}
        ${isInteractive && activeVariant !== "selected" ? variantStyles.interactive : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
