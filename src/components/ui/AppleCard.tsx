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
      "bg-[#12131A] border border-white/[0.08] shadow-sm",
    interactive:
      "bg-[#12131A] hover:bg-[#161722] border border-white/[0.08] hover:border-white/20 cursor-pointer shadow-sm hover:shadow-md active:scale-[0.99]",
    selected:
      "bg-[#181926] border border-emerald-500/40 shadow-lg ring-1 ring-emerald-500/30",
    ghost:
      "bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04]",
    glass:
      "bg-[#12131A]/80 backdrop-blur-xl border border-white/[0.08] shadow-xl",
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
