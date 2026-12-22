import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import InteractiveProductShowcase from "@/components/InteractiveProductShowcase";
import HomeExamDirectory from "@/components/HomeExamDirectory";
import AspirantPricingBento from "@/components/AspirantPricingBento";
import BackToTop from "@/components/BackToTop";
import MobileNav from "@/components/MobileNav";
import PersonalisedHero from "@/components/PersonalisedHero";
import ReturningAppRedirect from "@/components/ReturningAppRedirect";
import {
  ArrowRight,
  ChevronRight,
  Award,
  Brain,
  BarChart3,
  BookOpen,
  FlaskConical,
  ScanSearch,
  Target,
  Sparkles,
  CalendarCheck,
} from "lucide-react";

export default function Home() {
  const howItWorks = [
    {
      step: "01",
      title: "Choose Your Exam",
      desc: "Pick from 52+ national exams — NEET, JEE, SSC, RRB, Banking and more. Select by category, year or shift.",
      icon: ScanSearch,
      color: "text-cyan-400",
      border: "border-cyan-500/20",
      bg: "bg-cyan-500/[0.06]",
    },
    {
      step: "02",
      title: "Attempt Authentic CBT",
      desc: "Experience a pixel-perfect simulation of the NTA / TCS iON interface with real PYQ questions and timing.",
      icon: FlaskConical,
      color: "text-emerald-400",
      border: "border-emerald-500/20",
      bg: "bg-emerald-500/[0.06]",
    },
    {
      step: "03",
      title: "Get AI Diagnostics",
      desc: "Intelligent analytics evaluate your speed, accuracy and weak zones, then generate a personalised improvement roadmap.",
      icon: Brain,
      color: "text-violet-400",
      border: "border-violet-500/20",
      bg: "bg-violet-500/[0.06]",
    },
    {
      step: "04",
      title: "Track Your Percentile",
      desc: "Real-time leaderboard, subject-wise heat maps and pacing graphs show your rank among 120,000+ aspirants.",
      icon: BarChart3,
      color: "text-amber-400",
      border: "border-amber-500/20",
      bg: "bg-amber-500/[0.06]",
    },
  ];

  return (
    <div
      id="top"
      className="min-h-screen bg-[#F2F2F7] dark:bg-[#060813] text-zinc-900 dark:text-zinc-100 selection:bg-emerald-500/25 selection:text-emerald-300 font-sans relative overflow-x-hidden scroll-smooth transition-colors duration-150"
    >
      {/* ── BACK TO TOP (client, appears after 400px scroll) ── */}
      <ReturningAppRedirect />
      <BackToTop />

      {/* 1. STICKY GLASS NAVIGATION */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-[#060813]/90 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.08] shadow-xs transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

          {/* Logo — Clean Apple-style mark and Bharat Vaani brand */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center font-mono font-black text-sm shadow-[0_0_18px_rgba(245,158,11,0.35)] group-hover:scale-105 transition-transform">
              P
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-zinc-900 dark:text-white text-base">
                Prep<span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-cyan-500">Platform</span>
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                Bharat Vaani AI
              </span>
            </div>
          </Link>

          {/* Desktop Navigation — breathable, uncluttered */}
          <nav className="hidden md:flex items-center gap-6 text-xs text-zinc-600 dark:text-zinc-400 font-medium">
            <Link
              href="/dashboard?tour=1"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-500/20 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>60s Live AI Tour</span>
            </Link>
            <a href="#ai-copilot" className="hover:text-black dark:hover:text-white transition-colors font-semibold">
              AI Copilot
            </a>
            <a href="#features" className="hover:text-black dark:hover:text-white transition-colors">
              Product
            </a>
            <a href="#exams" className="hover:text-black dark:hover:text-white transition-colors">
              Exams
            </a>
            <Link
              href="/tutor"
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors font-semibold"
            >
              AI Tutor
            </Link>
            <a href="#pricing" className="hover:text-black dark:hover:text-white transition-colors">
              Pricing
            </a>
            <Link
              href="/dashboard"
              className="flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
            >
              <span>Dashboard</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </nav>

          {/* Right actions — grouped cleanly */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme Toggle — Minimalist 1-click icon (Sun/Moon) */}
            <ThemeToggle variant="toggle" />

            {/* Subtle Divider */}
            <div className="hidden sm:block h-4 w-px bg-black/[0.08] dark:bg-white/[0.1] mx-0.5" />

            {/* Sign In */}
            <Link
              href="/login"
              className="hidden sm:inline-flex text-xs text-zinc-600 dark:text-zinc-300 hover:text-black dark:hover:text-white px-3 py-1.5 rounded-lg transition-colors font-medium"
              aria-label="Sign in to your account"
            >
              Sign In
            </Link>

            {/* Primary CTA */}
            <Link
              href="/onboarding"
              className="text-xs font-bold px-4 py-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white transition-all shadow-[0_0_20px_rgba(5,150,105,0.35)] hover:scale-105 hover:shadow-[0_0_24px_rgba(5,150,105,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
              aria-label="Start free practice – new user onboarding"
            >
              Start Free Practice
            </Link>

            {/* Mobile hamburger */}
            <MobileNav />
          </div>
        </div>
      </header>

      {/* 2. PERSONALISED HERO — exam-first, not platform-first */}
      <PersonalisedHero />

      {/* 2B. CONNECTED 3-SYSTEM AI COPILOT BENTO */}
      <section id="ai-copilot" className="px-4 sm:px-6 max-w-6xl mx-auto mb-20 sm:mb-24 scroll-mt-24">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            AI COPILOT
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Grounded in 262,559 official PYQs
          </h2>
          <p className="mt-2.5 text-sm text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Every mock test, mistake, doubt, and daily block connects automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/tutor"
            className="group rounded-2xl p-6 bg-white dark:bg-[#12131A] border border-emerald-500/25 hover:border-emerald-500/50 shadow-xs transition-all flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  15 Languages
                </span>
              </div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                PYQ Voice Tutor
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Retrieves real shift PYQs from your exam before teaching concepts, 30-second shortcuts, and step-by-step math.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
              <span>Open Tutor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/analytics"
            className="group rounded-2xl p-6 bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] hover:border-sky-500/45 shadow-xs transition-all flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-sky-400">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                  Cutoff &amp; Speed
                </span>
              </div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                Performance Analyst
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Detects negative-mark leaks, rushed guesses, overtime traps, and high-yield weak chapters from your attempts.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
              <span>View Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            href="/study-plan"
            className="group rounded-2xl p-6 bg-white dark:bg-[#12131A] border border-black/[0.08] dark:border-white/[0.08] hover:border-violet-500/45 shadow-xs transition-all flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center text-violet-600 dark:text-violet-400">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20">
                  7-Day Blocks
                </span>
              </div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                Study Mentor
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Scores every chapter by your accuracy, historical PYQ weightage, and spaced-repetition recency to build an actionable daily schedule.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-400 group-hover:translate-x-0.5 transition-transform">
              <span>Build 7-Day Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* 3. HOW IT WORKS — 4-step user journey */}
      <section className="px-4 sm:px-6 max-w-6xl mx-auto mb-20 sm:mb-24">
        {/* Section header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 text-[11px] font-mono font-bold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></span>
            HOW IT WORKS
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
            From signup to top percentile in 4 steps
          </h2>
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto leading-relaxed">
            A complete feedback loop — practice, analyse, improve, repeat.
          </p>
        </div>

        {/* Steps grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {howItWorks.map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={i}
                className="relative rounded-2xl p-6 bg-white dark:bg-[#12131A] border border-black/[0.06] dark:border-white/[0.08] shadow-xs hover:shadow-sm dark:hover:border-white/[0.14] transition-all flex flex-col gap-3 group"
              >
                {/* Step number */}
                <span className="absolute top-4 right-4 text-[11px] font-mono font-bold text-zinc-400 dark:text-zinc-600">
                  {item.step}
                </span>
                {/* Icon */}
                <div className="w-10 h-10 rounded-xl flex items-center justify-center border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.04]">
                  <Icon className={`w-5 h-5 ${item.color}`} />
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900 dark:text-white text-sm mb-1">{item.title}</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.desc}</p>
                </div>
                {/* Connector arrow — hidden on last */}
                {i < howItWorks.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 -translate-y-1/2 z-10">
                    <ChevronRight className="w-5 h-5 text-zinc-400 dark:text-zinc-700" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. INTERACTIVE PRODUCT SHOWCASE */}
      <div id="features" className="border-t border-black/[0.08] dark:border-white/[0.08] scroll-mt-20">
        <InteractiveProductShowcase />
      </div>

      {/* 6. EXAM PORTAL DIRECTORY */}
      <div id="exams" className="border-t border-black/[0.08] dark:border-white/[0.08] scroll-mt-20">
        <HomeExamDirectory />
      </div>

      {/* 7. PRICING BENTO */}
      <div id="pricing" className="border-t border-black/[0.08] dark:border-white/[0.08] scroll-mt-20">
        <AspirantPricingBento />
      </div>

      {/* 8. BOTTOM CTA */}
      <section className="py-24 px-4 sm:px-6 max-w-4xl mx-auto text-center border-t border-black/[0.08] dark:border-white/[0.08] relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-56 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none" />

        <div className="relative z-10">
          {/* Social-proof badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 text-xs font-mono font-medium mb-5 shadow-xs">
            <Award className="w-3.5 h-3.5 text-emerald-400" />
            <span>Join 120,000+ Top Aspirants</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white mb-4">
            Ready to benchmark your true percentile?
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-10 leading-relaxed">
            Practice on authentic national CBT patterns with 263,617 official shift questions and AI cognitive diagnostics.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/onboarding"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 font-semibold text-sm transition-all shadow-xs active:scale-[0.98] flex items-center justify-center gap-2"
              aria-label="Start free practice – new user onboarding"
            >
              <span>Start Free Practice Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/login"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 hover:text-black dark:hover:text-white font-medium text-sm transition-all active:scale-[0.98]"
            >
              Student Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* 9. FOOTER */}
      <footer className="border-t border-black/[0.08] dark:border-white/[0.08] py-12 px-4 sm:px-6 bg-white dark:bg-[#04060d] text-zinc-600 dark:text-zinc-500 transition-colors">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs">

          {/* Brand */}
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center font-bold text-[10px]">
                P
              </div>
              <span className="font-bold text-zinc-900 dark:text-white text-sm">PrepPlatform</span>
            </div>
            <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">•</span>
            <span>National Mock Examination Infrastructure</span>
            <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">•</span>
            <span>© 2026 All rights reserved.</span>
          </div>

          {/* Links */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-medium text-zinc-600 dark:text-zinc-400">
            <Link href="/pricing" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Pricing</Link>
            <Link href="/terms" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Privacy</Link>
            <Link href="/refund" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Refund Policy</Link>
            <Link href="/contact" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Contact Us</Link>
            <Link href="/admin" className="hover:text-amber-600 dark:hover:text-amber-400 text-amber-600 dark:text-amber-500/80 font-semibold transition-colors">
              Admin Portal
            </Link>
          </div>
        </div>

        {/* System health + back to top link */}
        <div className="max-w-6xl mx-auto mt-6 pt-6 border-t border-black/[0.04] dark:border-white/[0.04] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] font-mono text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
            <span>All 52 Exam Pipelines Operational · Zero Latency Self-Hosted Diagrams</span>
          </div>
          <a
            href="#top"
            className="text-zinc-500 dark:text-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-300 transition-colors flex items-center gap-1"
          >
            ↑ Back to top
          </a>
        </div>
      </footer>

    </div>
  );
}
