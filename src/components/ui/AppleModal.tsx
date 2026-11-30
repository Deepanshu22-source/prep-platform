"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface AppleModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  className?: string;
  surfaceClassName?: string;
}

/**
 * Responsive Apple HIG Modal / Mobile Native Bottom Sheet.
 * - Mobile (< sm): Docks to the bottom edge with a grab handle & swipe-down dismiss.
 * - Desktop (sm+): Centered floating dialog with Escape & backdrop dismissal.
 */
export default function AppleModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  maxWidth = "md",
  className = "",
  surfaceClassName = "bg-white dark:bg-[#12131A] border border-zinc-200 dark:border-white/[0.12] text-zinc-900 dark:text-zinc-100",
}: AppleModalProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  // ESC key to dismiss + body scroll lock while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthStyles = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-2xl",
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const el = sheetRef.current;
    if (el && el.scrollTop <= 2) {
      touchStartYRef.current = e.touches[0].clientY;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null || e.changedTouches.length !== 1) return;
    const dy = e.changedTouches[0].clientY - startY;
    if (dy > 80) {
      triggerHaptic("light");
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div
        onClick={() => {
          triggerHaptic("light");
          onClose();
        }}
        aria-hidden="true"
        className="fixed inset-0 bg-black/70 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
      />

      {/* Bottom Sheet (Mobile) / Modal Surface (Desktop) */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`
          relative w-full ${maxWidthStyles[maxWidth]}
          ${surfaceClassName}
          rounded-t-3xl sm:rounded-3xl
          px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7
          max-h-[90dvh] overflow-y-auto overscroll-contain
          shadow-2xl font-sans
          animate-sheet-up sm:animate-in sm:zoom-in-95 sm:duration-200 z-10
          ${className}
        `}
      >
        {/* Mobile Grabber Pill */}
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1 rounded-full bg-zinc-400/40 dark:bg-white/25 mx-auto mb-3.5 shrink-0"
        />

        {/* Subtle Top Radial Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-24 bg-emerald-500/10 dark:bg-white/[0.03] blur-2xl rounded-full pointer-events-none" />

        {/* Header Strip */}
        {(title || icon) && (
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-white/[0.06] mb-5">
            <div className="flex items-center gap-3">
              {icon && (
                <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center shrink-0">
                  {icon}
                </div>
              )}
              <div>
                {title && (
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-zinc-200 dark:border-white/[0.06] transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Content */}
        <div>{children}</div>
      </div>
    </div>
  );
}
