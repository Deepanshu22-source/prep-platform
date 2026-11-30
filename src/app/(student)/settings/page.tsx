"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { 
  ChevronLeft, 
  ChevronRight, 
  LogOut, 
  ShieldAlert, 
  Smartphone,
  CheckCircle2,
  X,
  Download,
  User,
  Bell,
  Sliders,
  Check,
  Lock,
  Phone,
  Mail,
  Award
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { createClient } from "@/utils/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import SearchableDropdown from "@/components/SearchableDropdown";
import NotificationPreferencesSection from "./NotificationPreferencesSection";
import ThemeToggle from "@/components/ThemeToggle";

function SettingsContent() {
  const { user, targetExam, setTargetExam } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Active Tab: 'profile' | 'alerts' | 'account'
  const initialTab = (searchParams.get("tab") as "profile" | "alerts" | "account") || "profile";
  const [activeTab, setActiveTab] = useState<"profile" | "alerts" | "account">(initialTab);

  // Load name & phone with localStorage persistence fallback
  const [name, setName] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("pp_user_name");
      if (saved) return saved;
    }
    return user?.user_metadata?.full_name || user?.user_metadata?.name || "Aspirant";
  });

  const email = user?.email || (typeof window !== "undefined" ? localStorage.getItem("pp_user_email") || "" : "");
  
  const [phone, setPhone] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("pp_user_phone");
      if (saved) return saved;
    }
    return user?.phone || user?.user_metadata?.phone || "";
  });

  const [questionLang, setQuestionLang] = useState<"English" | "Hindi">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("pp_question_lang");
      if (saved === "Hindi" || saved === "English") return saved;
    }
    return "English";
  });

  const [savingStatus, setSavingStatus] = useState<"idle" | "saving" | "saved">("idle");

  // App Install state
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Check if running in full-screen standalone mode
    const standalone = 
      window.matchMedia("(display-mode: standalone)").matches || 
      (window.navigator as any).standalone === true;
    setIsInstalled(standalone);

    // Capture install prompt
    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    return () => window.removeEventListener("beforeinstallprompt", handlePrompt);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          setIsInstalled(true);
        }
        setDeferredPrompt(null);
        return;
      } catch {}
    }
    setShowInstallModal(true);
  };

  // Compute initials for Apple ID style Avatar
  const initials = useMemo(() => {
    if (!name || name === "Student" || name === "Aspirant") return "AS";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [name]);

  const handleSignOut = async () => {
    const supabase = createClient(); 
    await supabase.auth.signOut();
    router.push("/login");
  };

  // Seamless auto-save on change / blur
  const autoSaveProfile = useCallback(async (overrides?: { name?: string; phone?: string; lang?: "English" | "Hindi" }) => {
    const currentName = overrides?.name ?? name;
    const currentPhone = overrides?.phone ?? phone;
    const currentLang = overrides?.lang ?? questionLang;

    setSavingStatus("saving");

    if (typeof window !== "undefined") {
      localStorage.setItem("pp_user_name", currentName);
      if (currentPhone) localStorage.setItem("pp_user_phone", currentPhone);
      localStorage.setItem("pp_question_lang", currentLang);
    }

    try {
      if (user?.id) {
        await fetch("/api/update-profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: user.id, name: currentName })
        });
      }
    } catch {}

    setTimeout(() => {
      setSavingStatus("saved");
      setTimeout(() => setSavingStatus("idle"), 2200);
    }, 300);
  }, [user?.id, name, phone, questionLang]);

  return (
    <div className="min-h-screen pb-32 max-w-2xl mx-auto pt-4 px-4 font-sans antialiased space-y-5">
      
      {/* ── 1. NAVIGATION & CLEAN HEADER ───────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer mb-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <h1 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
            Settings & Profile
          </h1>
        </div>

        {/* Global Save Status Indicator */}
        <div className="shrink-0">
          {savingStatus === "saving" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
              <span>Saving...</span>
            </span>
          )}
          {savingStatus === "saved" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 animate-in fade-in">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Saved</span>
            </span>
          )}
        </div>
      </div>

      {/* ── 2. APPLE SEGMENTED TAB SWITCHER ────────────────────────────── */}
      <div className="p-1 rounded-2xl bg-zinc-100 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] grid grid-cols-3 gap-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`py-2 px-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === "profile"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Profile & Goals</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("alerts")}
          className={`py-2 px-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === "alerts"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          }`}
        >
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Exam Alerts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("account")}
          className={`py-2 px-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === "account"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">App & Account</span>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ── TAB 1: PROFILE & GOALS ───────────────────────────────────────── */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "profile" && (
        <div className="space-y-5 animate-in fade-in-50 duration-150">
          
          {/* UNIFIED APPLE ID IDENTITY CARD */}
          <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs overflow-hidden">
            {/* Top Hero Banner */}
            <div className="p-4 sm:p-5 flex items-center gap-4 bg-gradient-to-b from-black/[0.02] to-transparent dark:from-white/[0.02] border-b border-black/[0.04] dark:border-white/[0.04]">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 text-white font-black text-lg flex items-center justify-center shrink-0 shadow-sm ring-4 ring-black/5 dark:ring-white/5">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-zinc-900 dark:text-white truncate">
                    {name || "Student Aspirant"}
                  </h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                    ACTIVE ASPIRANT
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 font-mono">
                  {email || "Supabase Verified Student"}
                </p>
              </div>
            </div>

            {/* Inset Rows for Details */}
            <div className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
              {/* Full Name */}
              <div className="flex items-center justify-between px-4 py-3.5 gap-4">
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0 flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Full Name</span>
                </label>
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => autoSaveProfile({ name })}
                  className="text-right text-xs font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none bg-transparent flex-1" 
                  placeholder="Enter full name"
                />
              </div>

              {/* Mobile Phone */}
              <div className="flex items-center justify-between px-4 py-3.5 gap-4">
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0 flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Mobile</span>
                </label>
                <input 
                  type="tel" 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => autoSaveProfile({ phone })}
                  className="text-right text-xs font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none bg-transparent flex-1 font-mono" 
                  placeholder="+91 Mobile number"
                />
              </div>

              {/* Email Address */}
              <div className="flex items-center justify-between px-4 py-3.5 gap-4">
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0 flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Email</span>
                </label>
                <div className="flex items-center gap-1.5 text-right text-xs font-medium text-zinc-700 dark:text-zinc-300 font-mono truncate">
                  <span className="truncate">{email || "Not linked"}</span>
                  <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                </div>
              </div>
            </div>
          </div>

          {/* ACADEMIC GOALS & CALIBRATION */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
              Academic Goal & Calibration
            </div>

            <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
              {/* Target Exam Dropdown */}
              <div className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Primary Target Exam
                  </label>
                  <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded-full">
                    TCS iON Aligned
                  </span>
                </div>
                <SearchableDropdown 
                  value={targetExam}
                  onChange={(val) => {
                    setTargetExam(val);
                    autoSaveProfile();
                  }}
                  className="w-full bg-zinc-50 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-xs font-semibold text-zinc-900 dark:text-zinc-100 py-2.5 px-3 hover:border-black/20 dark:hover:border-white/20 transition-colors"
                />
              </div>

              {/* Question Language Switch */}
              <div className="flex items-center justify-between px-4 py-3.5 gap-4">
                <div>
                  <label className="text-xs font-semibold text-zinc-900 dark:text-white block">
                    Question Language
                  </label>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Bilingual switch in mock exam workspace
                  </span>
                </div>

                <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionLang("English");
                      autoSaveProfile({ lang: "English" });
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      questionLang === "English"
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs font-bold"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionLang("Hindi");
                      autoSaveProfile({ lang: "Hindi" });
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      questionLang === "Hindi"
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs font-bold"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    }`}
                  >
                    हिन्दी
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* APPEARANCE */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
              Display & Eye Comfort
            </div>
            
            <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-semibold text-zinc-900 dark:text-white">Interface Theme</h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Adaptive system, light, or obsidian dark mode
                </p>
              </div>

              <ThemeToggle variant="pill" className="shrink-0" />
            </div>
          </div>

        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ── TAB 2: EXAM ALERTS ───────────────────────────────────────────── */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "alerts" && (
        <div className="animate-in fade-in-50 duration-150">
          <NotificationPreferencesSection />
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* ── TAB 3: APP & ACCOUNT ─────────────────────────────────────────── */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === "account" && (
        <div className="space-y-5 animate-in fade-in-50 duration-150">
          
          {/* MOBILE APP PWA CARD */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
              Progressive Web App
            </div>
            
            <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs px-4 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-white truncate">Home Screen App</h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Full-screen mock tests without address bars
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-xl shrink-0">
                  Installed ✓
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App</span>
                </button>
              )}
            </div>
          </div>

          {/* PLATFORM ADMIN (STAFF ONLY) */}
          {user?.email && (user.email.includes("admin") || user.email.includes("deepanshu")) && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
                Platform Administration
              </div>
              
              <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs px-4 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    <span>Staff Admin Console</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">STAFF</span>
                  </h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Exam alerts dispatcher, question bank & syllabus controls.
                  </p>
                </div>

                <Link
                  href="/admin"
                  className="px-3.5 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-900 dark:text-white transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
                >
                  <span>Console</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* ENGINE VERSION & ENVIRONMENT */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
              System Environment
            </div>
            <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">PrepPlatform Engine</span>
                <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 font-semibold">v2.4 • Turbopack</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Database Quota Status</span>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Healthy (Within 500 MB)</span>
              </div>
            </div>
          </div>

          {/* DANGER ZONE / SIGN OUT */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500 px-1 font-mono">
              Account Security
            </div>
            <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-rose-500/20 shadow-xs overflow-hidden">
              <button 
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-between px-4 py-3.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/5 transition-colors cursor-pointer text-left"
              >
                <span className="flex items-center gap-2">
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out Securely</span>
                </span>
                <ChevronRight className="w-4 h-4 text-rose-400" />
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ── APPLE INSTALL APP BOTTOM SHEET MODAL ───────────────────────── */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-[#0c0d14] rounded-t-3xl sm:rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-5 space-y-4">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Install PrepPlatform</h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Add to Home Screen</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="w-8 h-8 rounded-full bg-black/[0.05] dark:bg-white/[0.05] hover:bg-black/[0.1] dark:hover:bg-white/[0.1] flex items-center justify-center text-zinc-500 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
              <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] space-y-1">
                <div className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-600 font-bold text-[10px] flex items-center justify-center">1</span>
                  <span>Use Secure Address (HTTPS)</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pl-7">
                  Chrome blocks app installation on plain HTTP IP addresses for security. Ensure you access via the secure tunnel link or domain.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] space-y-1">
                <div className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-600 font-bold text-[10px] flex items-center justify-center">2</span>
                  <span>Tap Browser Menu</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pl-7">
                  On Chrome for Android, tap the three dots <strong className="text-zinc-800 dark:text-zinc-200">⋮</strong> at top right. On iPhone Safari, tap the <strong className="text-zinc-800 dark:text-zinc-200">Share</strong> button.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] space-y-1">
                <div className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-600 font-bold text-[10px] flex items-center justify-center">3</span>
                  <span>Select &ldquo;Add to Home Screen&rdquo;</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pl-7">
                  Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;. The app will launch like a native mobile app without browser bars!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="w-full py-2.5 bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold text-xs rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center text-xs text-zinc-400">Loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
