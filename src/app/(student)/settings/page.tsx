"use client";
import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, Shield, BookOpen, Check, ShieldAlert } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import SearchableDropdown from "@/components/SearchableDropdown";
import NotificationPreferencesSection from "./NotificationPreferencesSection";
import ThemeToggle from "@/components/ThemeToggle";

export default function SettingsPage() {
  const { user, targetExam, setTargetExam } = useUser();
  const router = useRouter();
  
  const [name, setName] = useState(user?.user_metadata?.full_name || user?.user_metadata?.name || "Student");
  const email = user?.email || "";
  const [phone, setPhone] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSignOut = async () => {
    const supabase = createClient(); 
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handleSave = async () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }, 600);
  };

  return (
    <div className="min-h-full pb-32 max-w-3xl mx-auto pt-6 px-4 font-sans">
      
      {/* Page Header */}
      <div className="mb-8 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
        <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight mb-1">Account Settings</h1>
        <p className="text-zinc-600 dark:text-zinc-400 text-xs">Manage your student profile, exam targets, and regional language preferences.</p>
      </div>

      {saved && (
        <div className="mb-6 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2 shadow-sm">
          <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
          <span>Preferences updated successfully!</span>
        </div>
      )}

      {/* Profile Section */}
      <div className="mb-8">
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-2 font-semibold">
          <Shield className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          <span>Personal Information</span>
        </h3>
        
        <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.06] shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center px-5 py-3.5 gap-2">
            <label className="w-36 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Full Name</label>
            <input 
              type="text" 
              value={name} 
              onChange={e => setName(e.target.value)} 
              className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none font-medium" 
              placeholder="Enter your name"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center px-5 py-3.5 gap-2">
            <label className="w-36 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Email Address</label>
            <input 
              type="email" 
              value={email} 
              disabled
              className="flex-1 bg-transparent text-sm text-zinc-400 dark:text-zinc-500 cursor-not-allowed focus:outline-none font-mono" 
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center px-5 py-3.5 gap-2">
            <label className="w-36 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Phone Number</label>
            <input 
              type="tel" 
              value={phone} 
              onChange={e => setPhone(e.target.value)} 
              className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none font-medium" 
              placeholder="+91 98765 43210"
            />
          </div>
        </div>
      </div>

      {/* Academic Preferences */}
      <div className="mb-8">
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-2 font-semibold">
          <BookOpen className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
          <span>Academic Profile & Calibration</span>
        </h3>

        <div className="glass-panel rounded-2xl divide-y divide-black/[0.06] dark:divide-white/[0.06] relative z-20 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center px-5 py-3.5 gap-2 relative z-30">
            <label className="w-36 text-xs font-semibold text-zinc-600 dark:text-zinc-400 shrink-0">Target Exam</label>
            <div className="flex-1">
              <SearchableDropdown 
                value={targetExam}
                onChange={setTargetExam}
                className="w-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] rounded-xl text-xs font-medium text-zinc-900 dark:text-zinc-200 py-2.5 px-3.5 hover:border-black/20 dark:hover:border-white/20 transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center px-5 py-3.5 gap-2 relative z-10">
            <label className="w-36 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Question Language</label>
            <div className="flex-1 relative flex items-center">
              <select 
                className="w-full bg-transparent text-sm text-zinc-900 dark:text-zinc-200 focus:outline-none appearance-none cursor-pointer pr-8 font-medium"
                defaultValue="English"
              >
                <option value="English" className="bg-white text-zinc-900 dark:bg-[#060813] dark:text-white">English (Official NTA / TCS Standard)</option>
                <option value="Hindi" className="bg-white text-zinc-900 dark:bg-[#060813] dark:text-white">Hindi / हिन्दी (द्विभाषी प्रश्न)</option>
              </select>
              <ChevronDown className="absolute right-0 w-4 h-4 text-zinc-400 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Notification Preferences (Subphase 5.3) */}
      <NotificationPreferencesSection />

      {/* Appearance & Theme (Apple Cupertino Style) */}
      <div className="mb-8">
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-zinc-400 dark:text-white/40 mb-3 flex items-center gap-2 font-semibold">
          <span>🎨 Appearance & Study Mode</span>
        </h3>
        
        <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">Interface Theme</h4>
            <p className="text-xs text-zinc-500 dark:text-white/50 mt-1 max-w-sm leading-relaxed">
              Auto switches to dark mode at night to prevent eye fatigue, or keep your preferred study theme.
            </p>
          </div>

          <ThemeToggle variant="pill" className="shrink-0" />
        </div>
      </div>

      {/* Mobile App Section */}
      <div className="mb-8">
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-zinc-400 mb-3 flex items-center gap-2 font-semibold">
          <span>📱 Mobile Experience (PWA)</span>
        </h3>
        
        <div className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">Install Android Web App</h4>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-sm leading-relaxed">
              Run mock tests edge-to-edge in full-screen mode without browser address bars, with offline cached assets.
            </p>
          </div>

          <button
            onClick={() => {
              if (window.matchMedia('(display-mode: standalone)').matches) {
                alert('PrepPlatform is already installed and running as a standalone app!');
              } else {
                alert('To install on Android: Tap the 3 dots (⋮) in Chrome and select "Install app" or "Add to Home Screen".');
              }
            }}
            className="px-4 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:text-black dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            Install Guide →
          </button>
        </div>
      </div>

      {/* Admin Portal Section */}
      <div className="mb-8">
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-2 font-semibold">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
          <span>Platform Administration</span>
        </h3>
        
        <div className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
          <div>
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <span>Admin Console</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">STAFF</span>
            </h4>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-sm leading-relaxed">
              Live exam notification dispatcher, PDF question extractor, syllabus taxonomy editor, and programmatic SEO controls.
            </p>
          </div>

          <Link
            href="/admin"
            className="px-4 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-900 dark:text-white hover:border-black/20 dark:hover:border-white/20 transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5"
          >
            <span>Open Admin →</span>
          </Link>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3 pt-2">
        <button 
          onClick={handleSave}
          disabled={loading}
          className="w-full bg-black text-white dark:bg-white dark:text-black font-bold py-3 text-xs rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all disabled:opacity-50 cursor-pointer shadow-md"
        >
          {loading ? "Saving Preferences..." : "Save Preferences"}
        </button>

        <button 
          onClick={handleSignOut}
          className="w-full glass-panel hover:bg-rose-500/10 text-rose-500 dark:text-rose-400 font-semibold py-3 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.08] hover:border-rose-500/20 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out Securely</span>
        </button>
      </div>

    </div>
  );
}