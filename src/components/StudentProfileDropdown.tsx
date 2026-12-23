"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { getUserProfile } from "@/actions/user";
import { createClient } from "@/utils/supabase/client";
import {
  Settings,
  Shield,
  LogOut,
  ChevronsUpDown,
  ExternalLink,
  Smartphone,
  User as UserIcon,
} from "lucide-react";

interface StudentProfileDropdownProps {
  compact?: boolean;
  headerAvatar?: boolean;
  onNavigate?: () => void;
}

/**
 * Student profile account dock anchored at the footer of StudentSidebar or top-right header.
 * Supports downward header popovers, expanded/mobile-drawer upward popovers, and compact rail popovers.
 */
export default function StudentProfileDropdown({
  compact = false,
  headerAvatar = false,
  onNavigate,
}: StudentProfileDropdownProps) {
  const { user, targetExam } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [coins, setCoins] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname() || "";
  const supabase = React.useMemo(() => createClient(), []);

  // Hydrate user coins
  useEffect(() => {
    if (user?.id) {
      getUserProfile(user.id).then((res) => {
        if (res?.walletCoins !== undefined) {
          setCoins(res.walletCoins);
        }
      });
    }
  }, [user]);

  // Handle outside clicks and Escape key to close popover
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleLinkAction = () => {
    setIsOpen(false);
    onNavigate?.();
  };

  const handleSignOut = async () => {
    setIsOpen(false);
    onNavigate?.();
    try {
      await supabase.auth.signOut();
      router.push("/login");
    } catch (e) {
      console.error("Sign out error:", e);
      router.push("/login");
    }
  };

  const rawName =
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Aspirant";
  const email = user?.email || "";
  const initials = (
    user?.user_metadata?.full_name?.substring(0, 2) ||
    user?.email?.substring(0, 2) ||
    "DE"
  ).toUpperCase();

  const isSettingsActive = pathname === "/settings" || pathname.startsWith("/settings/");

  return (
    <div className={headerAvatar ? "relative" : "relative w-full"} ref={dropdownRef}>
      {/* ── POPOVER MENU (APPLE HIG SURFACE) ──── */}
      {isOpen && (
        <div
          className={`absolute z-50 rounded-2xl bg-white/98 dark:bg-[#12141c]/98 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl p-2.5 text-xs font-sans divide-y divide-black/[0.06] dark:divide-white/[0.06] animate-in fade-in-0 zoom-in-95 duration-150 ${
            headerAvatar
              ? "top-full right-0 mt-2 w-72"
              : compact
              ? "left-full bottom-0 ml-3 w-72"
              : "bottom-full left-0 right-0 mb-2"
          }`}
        >
          {/* Section 1: User Identity & Active Goal */}
          <div className="pb-2.5 px-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-zinc-900 dark:text-white text-sm truncate">
                {rawName}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold shrink-0">
                PRO PASS
              </span>
            </div>
            {email && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {email}
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span suppressHydrationWarning className="truncate">Goal: {targetExam || "Exam Prep"}</span>
            </div>
          </div>

          {/* Section 2: Wallet Coins Card */}
          <div className="py-2.5">
            <div className="p-2.5 rounded-xl bg-amber-500/[0.08] dark:bg-amber-500/[0.12] border border-amber-500/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base shrink-0">🪙</span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200 truncate">
                    {coins.toLocaleString()} Coins
                  </div>
                  <div className="text-[10px] text-amber-700/80 dark:text-amber-300/70 truncate">
                    Daily sprint rewards
                  </div>
                </div>
              </div>
              <Link
                href={`/exam?mode=custom&submode=drill&exam=${encodeURIComponent(
                  targetExam || "SSC CGL (Tier 1)"
                )}&count=10`}
                onClick={handleLinkAction}
                className="text-[10px] font-mono font-bold px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer shrink-0"
              >
                10Q Sprint →
              </Link>
            </div>
          </div>

          {/* Section 3: Account & Utility Actions */}
          <div className="py-1.5 space-y-0.5">
            <Link
              href="/settings"
              onClick={handleLinkAction}
              className="flex items-center justify-between px-3 min-h-[44px] py-2 rounded-xl text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                <span className="font-medium">Account & Settings</span>
              </div>
              <span className="text-[10px] font-mono text-zinc-400">/settings</span>
            </Link>

            <Link
              href="/admin"
              onClick={handleLinkAction}
              className="flex items-center justify-between px-3 min-h-[44px] py-2 rounded-xl text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-emerald-500" />
                <span className="font-medium">Admin Console</span>
              </div>
              <ExternalLink className="w-3 h-3 text-zinc-400" />
            </Link>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNavigate?.();
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new Event("trigger-pwa-install"));
                }
              }}
              className="w-full flex items-center justify-between px-3 min-h-[44px] py-2 rounded-xl text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-blue-500" />
                <span className="font-medium">Install App</span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                Mobile
              </span>
            </button>
          </div>

          {/* Section 4: Sign Out Action */}
          <div className="pt-1.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 px-3 min-h-[44px] py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors font-medium cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* ── TRIGGER DOCK ──── */}
      {headerAvatar ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Account profile menu"
          aria-expanded={isOpen}
          title={rawName}
          className="w-9 h-9 rounded-full bg-[#E8ECF4] dark:bg-white/[0.08] hover:bg-[#DCE3F0] dark:hover:bg-white/[0.14] border border-[#D5DCE8] dark:border-white/[0.12] flex items-center justify-center text-[#132043] dark:text-white transition-all cursor-pointer shrink-0"
        >
          <UserIcon className="w-4 h-4 stroke-[2.2]" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Account profile menu"
          aria-expanded={isOpen}
          title={compact ? rawName : undefined}
          className={`w-full flex items-center ${
            compact ? "justify-center p-1.5" : "justify-between gap-2.5 px-2.5 py-2"
          } min-h-[48px] rounded-xl border transition-all cursor-pointer group select-none ${
            isOpen || isSettingsActive
              ? "bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border-emerald-500/25 shadow-2xs"
              : "bg-zinc-50/80 dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.08] hover:bg-zinc-100/80 dark:hover:bg-white/[0.06] hover:border-black/[0.14] dark:hover:border-white/[0.16]"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 flex items-center justify-center font-bold text-[11px] shrink-0 shadow-xs group-hover:scale-105 transition-transform">
              {initials}
            </div>
            {!compact && (
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-semibold text-zinc-900 dark:text-white truncate leading-tight">
                    {rawName}
                  </span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold shrink-0">
                    PRO
                  </span>
                </div>
                <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate leading-tight mt-0.5">
                  🪙 {coins.toLocaleString()} coins
                </div>
              </div>
            )}
          </div>

          {!compact && (
            <ChevronsUpDown className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 shrink-0 transition-colors" />
          )}
        </button>
      )}
    </div>
  );
}
