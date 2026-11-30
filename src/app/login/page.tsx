"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { syncStudentProfile } from "@/actions/studentAuth";
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  User,
  Phone,
  Calendar,
  MapPin,
  GraduationCap,
  Eye,
  EyeOff,
  Coins,
  Lock,
  Mail,
  Sparkles,
  ArrowRight,
  Target
} from "lucide-react";

const INDIAN_STATES = [
  "Delhi NCR",
  "Uttar Pradesh",
  "Bihar",
  "Rajasthan",
  "Maharashtra",
  "Madhya Pradesh",
  "West Bengal",
  "Haryana",
  "Punjab",
  "Gujarat",
  "Karnataka",
  "Tamil Nadu",
  "Andhra Pradesh",
  "Telangana",
  "Kerala",
  "Odisha",
  "Jharkhand",
  "Assam",
  "Uttarakhand",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Chhattisgarh",
  "Goa",
  "Other State / UT"
];

const POPULAR_TARGET_EXAMS = [
  "CBSE Class 12th Board (Science)",
  "NEET UG",
  "JEE Main",
  "SSC CGL (Tier 1)",
  "SSC CHSL (Tier 1)",
  "SSC GD Constable",
  "SSC MTS",
  "SSC CPO (Paper 1)",
  "RRB NTPC Graduate (CBT 1)",
  "RRB NTPC Undergraduate (CBT 1)",
  "RRB Group D",
  "IBPS PO (Prelims)",
  "IBPS Clerk (Prelims)",
  "SBI PO (Prelims)",
  "SBI Clerk (Prelims)"
];

const ACADEMIC_STAGES = [
  { id: "Class 11", label: "Class 11" },
  { id: "Class 12", label: "Class 12" },
  { id: "Dropper / Repeater", label: "Dropper / Repeater" },
  { id: "College / Graduate", label: "College / Graduate" }
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [isSignUp, setIsSignUp] = useState(false);

  // Check URL params e.g. /login?mode=signup or /login?mode=create
  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "signup" || mode === "register" || mode === "create") {
      setIsSignUp(true);
    }
  }, [searchParams]);

  // EdTech Basic Registration Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState<string>("18");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [state, setState] = useState("Delhi NCR");
  const [academicStage, setAcademicStage] = useState("Class 12");
  const [targetExam, setTargetExam] = useState("NEET UG");
  const [targetYear, setTargetYear] = useState("2027");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sync default target exam from localStorage if set during onboarding
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedExam = localStorage.getItem("targetExam");
      if (savedExam) setTargetExam(savedExam);
      const savedYear = localStorage.getItem("targetYear");
      if (savedYear) setTargetYear(savedYear);
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (isSignUp) {
        // 1. Basic validation
        if (!name.trim()) {
          throw new Error("Please enter your full name");
        }

        const numAge = parseInt(age, 10);
        if (isNaN(numAge) || numAge < 10 || numAge > 65) {
          throw new Error("Please enter a valid age between 10 and 65");
        }

        const cleanPhone = phone.replace(/\D/g, "");
        if (cleanPhone && cleanPhone.length !== 10) {
          throw new Error("Please enter a valid 10-digit mobile number");
        }

        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters long");
        }

        const formattedPhone = cleanPhone ? `+91${cleanPhone}` : undefined;

        // 2. Register in Supabase Auth
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: {
              name: name.trim(),
              full_name: name.trim(),
              phone: formattedPhone,
              age: numAge,
              gender,
              state,
              academicStage,
              targetExam,
              targetYear
            }
          }
        });

        if (error) throw error;

        // 3. Synchronize EdTech profile directly into PostgreSQL database
        await syncStudentProfile({
          userId: data.user?.id,
          email: email.trim().toLowerCase(),
          name: name.trim(),
          phone: formattedPhone,
          age: numAge,
          gender,
          state,
          academicStage,
          targetExam,
          targetYear
        });

        // Save local preferences
        if (typeof window !== "undefined") {
          localStorage.setItem("targetExam", targetExam);
          localStorage.setItem("targetYear", targetYear);
        }

        if (data.session) {
          router.push("/dashboard");
        } else {
          setSuccessMsg("Account created! Check your inbox or sign in below.");
          setTimeout(() => {
            setIsSignUp(false);
          }, 2000);
        }
      } else {
        // Sign In
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password
        });
        if (error) throw error;
        router.push("/dashboard");
      }
    } catch (error: any) {
      setErrorMsg(error.message || "Failed to authenticate");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060813] text-zinc-900 dark:text-white flex flex-col justify-between selection:bg-emerald-500/30 selection:text-white font-sans">
      {/* Top Bar Navigation */}
      <div className="px-6 py-5 max-w-7xl mx-auto w-full flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-widest font-semibold">
            NTA & TCS Live Simulation
          </span>
        </div>
      </div>

      {/* Main Centered Auth Form */}
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div
          className={`w-full ${
            isSignUp ? "max-w-xl" : "max-w-md"
          } glass-panel border border-black/[0.08] dark:border-white/[0.08] rounded-3xl p-6 sm:p-9 shadow-2xl relative transition-all duration-300`}
        >
          {/* Subtle Ambient Glow */}
          <div className="absolute -top-16 -right-16 w-36 h-36 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-36 h-36 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto mb-3 text-emerald-500 dark:text-emerald-400 font-mono font-black text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              PP
            </div>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
                {isSignUp ? "Create Student Account" : "Welcome Back"}
              </h1>
              {isSignUp && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                  <Coins className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                  +100 Coins
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto mt-1">
              {isSignUp
                ? "Fill in your profile details to calibrate your question bank, national percentiles, and AI tutoring."
                : "Sign in to access your test history, analytics, and error log."}
            </p>
          </div>

          {/* Google OAuth Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 py-2.5 px-4 bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/10 hover:border-black/20 dark:hover:border-white/20 text-zinc-800 dark:text-zinc-200 hover:text-black dark:hover:text-white text-xs font-semibold rounded-xl transition-all mb-5 cursor-pointer shadow-sm"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="relative flex items-center justify-center mb-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-black/[0.08] dark:border-white/[0.08]"></div>
            </div>
            <span className="relative bg-white dark:bg-[#12131A] px-3 text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
              {isSignUp ? "or enter student profile details" : "or continue with email"}
            </span>
          </div>

          {/* Error & Success Alerts */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            {/* SIGNUP SPECIFIC EDTECH FIELDS */}
            {isSignUp && (
              <>
                {/* 1. Full Name */}
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                    <User className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    <span>Full Name *</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aditya Sharma"
                    className="w-full px-3.5 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                {/* 2. Mobile Number (Indian 10-digit) */}
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                    <Phone className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    <span>Mobile Number (For WhatsApp Exam Alerts)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-700 dark:text-zinc-300 font-mono">
                      🇮🇳 +91
                    </span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="98765 43210"
                      className="flex-1 px-3.5 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-emerald-500 focus:outline-none transition-colors font-mono"
                    />
                  </div>
                </div>

                {/* 3. Age & Gender Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Age */}
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                      <Calendar className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
                      <span>Age *</span>
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={65}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="18"
                      className="w-full px-3.5 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-cyan-500 focus:outline-none transition-colors font-mono"
                    />
                  </div>

                  {/* Gender */}
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 font-semibold">
                      Gender *
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["MALE", "FEMALE", "OTHER"] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGender(g)}
                          className={`py-2 text-[11px] font-mono font-semibold rounded-xl border text-center transition-all ${
                            gender === g
                              ? "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40 font-bold"
                              : "bg-black/[0.03] dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/10 hover:text-black dark:hover:text-white"
                          }`}
                        >
                          {g === "MALE" ? "Male" : g === "FEMALE" ? "Female" : "Other"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Academic Stage & State Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Academic Stage */}
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                      <GraduationCap className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
                      <span>Current Academic Stage *</span>
                    </label>
                    <select
                      value={academicStage}
                      onChange={(e) => setAcademicStage(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#060813] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white focus:border-violet-500 focus:outline-none"
                    >
                      {ACADEMIC_STAGES.map((s) => (
                        <option key={s.id} value={s.id} className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* State / UT */}
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                      <span>State / Domicile *</span>
                    </label>
                    <select
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#060813] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white focus:border-amber-500 focus:outline-none"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st} className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 5. Target Exam & Target Year Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                      <Target className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      <span>Primary Target Exam *</span>
                    </label>
                    <select
                      value={targetExam}
                      onChange={(e) => setTargetExam(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#060813] border border-black/[0.1] dark:border-white/10 rounded-xl text-zinc-900 dark:text-white focus:border-rose-500 focus:outline-none font-semibold"
                    >
                      {POPULAR_TARGET_EXAMS.map((ex) => (
                        <option key={ex} value={ex} className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                          {ex}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 font-semibold">
                      Target Year *
                    </label>
                    <select
                      value={targetYear}
                      onChange={(e) => setTargetYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#060813] border border-black/[0.1] dark:border-white/10 rounded-xl text-emerald-600 dark:text-emerald-300 font-mono font-bold focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="2027" className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                        2027 (Primary)
                      </option>
                      <option value="2028" className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                        2028 (Foundation)
                      </option>
                      <option value="2026-27" className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white">
                        2026-27 (Sprint)
                      </option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {/* EMAIL ADDRESS */}
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1.5 font-semibold">
                <Mail className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                <span>Email Address *</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aspirant@prep.edu"
                className="w-full px-3.5 py-2.5 bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.1] dark:border-white/10 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-emerald-500 focus:outline-none transition-colors font-mono"
              />
            </div>

            {/* PASSWORD */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5 font-semibold">
                  <Lock className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  <span>Password *</span>
                </label>
                {!isSignUp && (
                  <span
                    onClick={() =>
                      alert("Password reset instructions have been sent to your registered email.")
                    }
                    className="text-[11px] text-zinc-500 hover:text-black dark:hover:text-zinc-300 cursor-pointer"
                  >
                    Forgot?
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? "Minimum 6 characters" : "••••••••••••"}
                  className="w-full px-3.5 py-2.5 bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.1] dark:border-white/10 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-emerald-500 focus:outline-none transition-colors pr-10 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-black font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-[0_0_25px_rgba(16,185,129,0.35)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>Configuring Profile...</span>
              ) : isSignUp ? (
                <>
                  <span>Create Account & Claim 100 Coins</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Toggle between Sign Up and Sign In */}
          <div className="mt-5 pt-5 border-t border-black/[0.08] dark:border-white/[0.08] text-center">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
            >
              {isSignUp ? (
                <>
                  Already registered?{" "}
                  <span className="text-emerald-500 dark:text-emerald-400 font-bold underline underline-offset-4">
                    Sign in to your account
                  </span>
                </>
              ) : (
                <>
                  New student?{" "}
                  <span className="text-emerald-500 dark:text-emerald-400 font-bold underline underline-offset-4">
                    Create your free student account
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="py-5 text-center text-xs text-zinc-500 border-t border-black/[0.06] dark:border-white/[0.06]">
        <p>© 2026 PrepPlatform. Precision Exam Simulator & Analytics Engine.</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#060813] flex items-center justify-center p-6 text-zinc-500">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
