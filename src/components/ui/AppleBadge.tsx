import React from "react";

export interface AppleBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "emerald" | "amber" | "rose" | "sky" | "purple";
  size?: "sm" | "md";
  dot?: boolean;
}

export default function AppleBadge({
  children,
  variant = "neutral",
  size = "sm",
  dot = false,
  className = "",
  ...props
}: AppleBadgeProps) {
  const baseStyles =
    "inline-flex items-center gap-1.5 font-mono uppercase tracking-wider font-medium rounded-full border transition-colors select-none";

  const sizeStyles = {
    sm: "text-[10px] px-2 py-0.5",
    md: "text-[11px] px-2.5 py-1",
  };

  const variantStyles = {
    neutral: "bg-white/[0.04] text-zinc-400 border-white/[0.08]",
    emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    sky: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    purple: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  };

  const dotColors = {
    neutral: "bg-zinc-400",
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    rose: "bg-rose-400",
    sky: "bg-sky-400",
    purple: "bg-purple-400",
  };

  return (
    <span className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`} {...props}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant]} shrink-0`} />}
      <span>{children}</span>
    </span>
  );
}
