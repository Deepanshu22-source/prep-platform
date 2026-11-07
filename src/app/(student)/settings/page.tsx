"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { 
  ChevronLeft, 
  ChevronRight, 
  LogOut, 
  ShieldAlert, 
  Smartphone,
  CheckCircle2,
  X,
  Share2,
  Download
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import SearchableDropdown from "@/components/SearchableDropdown";
import NotificationPreferencesSection from "./NotificationPreferencesSection";
import ThemeToggle from "@/components/ThemeToggle";

export default function SettingsPage() {
  const { user, targetExam, setTargetExam } = useUser();
  const router = useRouter();

  // Load name & phone with localStorage persistence fallback
  const [name, setName] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("pp_user_name");
      if (saved) return saved;
    }
    return user?.user_metadata?.full_name || user?.user_metadata?.name || "Deepanshu";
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

  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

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
    // If native prompt unavailable (iOS or HTTP context), open friendly modal guide
    setShowInstallModal(true);
  };

  // Compute initials for Apple ID style Avatar
  const initials = useMemo(() => {
    if (!name || name === "Student") return "DE";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [name]);

  const handleSignOut = async () => {
    const supabase = createClient(); 
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handleSave = async () => {
    setLoading(true);
    if (typeof window !== "undefined") {
      localStorage.setItem("pp_user_name", name);
      if (phone) localStorage.setItem("pp_user_phone", phone);
      localStorage.setItem("pp_question_lang", questionLang);
    }
    try {
      if (user?.id) {
        await fetch("/api/update-profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: user.id, name })
        });
      }
    } catch {}
    setTimeout(() => {
      setLoading(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }, 400);
  };

  return (
    <div className="min-h-screen pb-32 max-w-2xl mx-auto pt-5 px-4 font-sans antialiased space-y-6">
      
      {/* ── 1. NAVIGATION & PAGE HEADER ───────────────────────────────── */}
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white mb-2 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">
          Account Settings
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-0.5">
          Manage your student profile, exam targets, and device preferences.
        </p>
      </div>

      {saved && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2 shadow-xs animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Preferences updated successfully!</span>
        </div>
      )}

      {/* ── 2. APPLE ID STYLE PROFILE HERO CARD ───────────────────────── */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0c0d14] border border-black/[0.06] dark:border-white/[0.08] shadow-xs flex items-center gap-3.5 sm:gap-4">
        <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-base sm:text-lg flex items-center justify-center shrink-0 shadow-sm">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-zinc-900 dark:text-white truncate">
              {name || "Student"}
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
              ACTIVE ASPIRANT
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
            {email || phone || `Targeting ${targetExam}`}
          </p>
        </div>
      </div>

      {/* ── 3. PERSONAL INFORMATION (APPLE INSET GROUPED) ─────────────── */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
          Personal Information
        </div>
        <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
          {/* Full Name */}
          <div className="flex items-center justify-between px-4 py-3.5 gap-4">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
              Full Name
            </label>
            <input 
              type="text" 
              value={name} 
              onChange={e => setName(e.target.value)} 
              className="text-right text-xs font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none bg-transparent flex-1" 
              placeholder="Enter your name"
            />
          </div>

          {/* Email Address */}
          <div className="flex items-center justify-between px-4 py-3.5 gap-4">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
              Email Address
            </label>
            <div className="text-right text-xs font-medium text-zinc-900 dark:text-zinc-100 font-mono">
              {email ? (
                <span>{email}</span>
              ) : (
                <span className="text-zinc-400 dark:text-zinc-500 italic font-sans">Not linked</span>
              )}
            </div>
          </div>

          {/* Phone Number */}
          <div className="flex items-center justify-between px-4 py-3.5 gap-4">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
              Phone Number
            </label>
            <input 
              type="tel" 
              value={phone} 
              onChange={e => setPhone(e.target.value)} 
              className="text-right text-xs font-semibold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none bg-transparent flex-1 font-mono" 
              placeholder="+91 98765 43210"
            />
          </div>
        </div>
      </div>

      {/* ── 4. ACADEMIC PROFILE & CALIBRATION (APPLE INSET GROUPED) ────── */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
          Academic Goals & Calibration
        </div>

        <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
          {/* Target Exam Dropdown */}
          <div className="p-3.5 sm:p-4 space-y-2">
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
              onChange={setTargetExam}
              className="w-full bg-zinc-100 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-xs font-semibold text-zinc-900 dark:text-zinc-100 py-2.5 px-3 hover:border-black/20 dark:hover:border-white/20 transition-colors"
            />
          </div>

          {/* Question Language Cupertino Segmented Switch */}
          <div className="flex items-center justify-between px-4 py-3.5 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-900 dark:text-white block">
                Question Language
              </label>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Bilingual switch during mocks
              </span>
            </div>

            <div className="inline-flex p-0.5 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setQuestionLang("English")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  questionLang === "English"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setQuestionLang("Hindi")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  questionLang === "Hindi"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── 5. NOTIFICATION PREFERENCES (STREAMLINED AUTO-SAVING) ───────── */}
      <NotificationPreferencesSection />

      {/* ── 6. APPEARANCE & EYE COMFORT ──────────────────────────────── */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
          Appearance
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

      {/* ── 7. MOBILE APP & SHORTCUTS ─────────────────────────────────── */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
          Mobile App
        </div>
        
        <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs px-4 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-zinc-900 dark:text-white truncate">Home Screen App</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Full-screen mock tests without browser address bars
              </p>
            </div>
          </div>

          {isInstalled ? (
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-xl shrink-0">
              Installed ✓
            </span>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 8. PLATFORM ADMINISTRATION (STAFF ONLY) ───────────────────── */}
      {user?.email && (user.email.includes("admin") || user.email.includes("deepanshu")) && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
            Platform Administration
          </div>
          
          <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs px-4 py-3.5 flex items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                <span>Admin Console</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">STAFF</span>
              </h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                Exam alerts dispatcher, question extractor & syllabus controls.
              </p>
            </div>

            <Link
              href="/admin"
              className="px-3.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-900 dark:text-white transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
            >
              <span>Console</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* ── 9. SESSION & SIGN OUT (APPLE INSET GROUPED) ───────────────── */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 px-1 font-mono">
          Session & Account
        </div>
        <div className="bg-white dark:bg-[#0c0d14] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-xs divide-y divide-black/[0.04] dark:divide-white/[0.04] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">PrepPlatform Engine</span>
            <span className="text-xs font-mono text-zinc-600 dark:text-zinc-300 font-semibold">v2.4 • Turbopack</span>
          </div>

          <button 
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-between px-4 py-3.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/5 transition-colors cursor-pointer text-left"
          >
            <span className="flex items-center gap-2">
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out Securely</span>
            </span>
            <ChevronRight className="w-4 h-4 text-rose-400" />
          </button>
        </div>
      </div>

      {/* ── 10. SINGLE MASTER SAVE PREFERENCES BUTTON ─────────────────── */}
      <div className="pt-2">
        <button 
          type="button"
          onClick={handleSave}
          disabled={loading}
          className="w-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-bold py-3.5 text-xs rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all disabled:opacity-50 cursor-pointer shadow-sm flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              <span>Saving Preferences...</span>
            </>
          ) : (
            <span>Save Preferences</span>
          )}
        </button>
      </div>

      {/* ── 11. APPLE INSTALL APP MODAL / BOTTOM SHEET ────────────────── */}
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
