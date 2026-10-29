"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export interface AppleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "emerald" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export default function AppleButton({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  iconRight,
  className = "",
  ...props
}: AppleButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center font-sans tracking-tight transition-all duration-150 cursor-pointer select-none active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50";

  const variantStyles = {
    primary:
      "bg-white text-zinc-950 font-bold hover:bg-zinc-200 shadow-sm disabled:bg-zinc-300 disabled:text-zinc-600",
    secondary:
      "bg-white/[0.04] text-zinc-200 hover:text-white hover:bg-white/[0.08] border border-white/[0.08] shadow-2xs",
    emerald:
      "bg-emerald-500 text-zinc-950 font-bold hover:bg-emerald-400 shadow-sm shadow-emerald-500/20",
    ghost:
      "bg-transparent text-zinc-400 hover:text-white hover:bg-white/[0.05]",
    danger:
      "bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 hover:border-rose-500/30",
  };

  const sizeStyles = {
    sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-4 py-2.5 text-xs font-semibold rounded-xl gap-2",
    lg: "px-6 py-3.5 text-sm font-bold rounded-2xl gap-2.5",
  };

  const disabledStyles = disabled || loading ? "opacity-35 cursor-not-allowed pointer-events-none" : "";

  return (
    <button
      disabled={disabled || loading}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabledStyles} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-inherit shrink-0" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      <span>{children}</span>
      {!loading && iconRight && <span className="shrink-0">{iconRight}</span>}
    </button>
  );
}
