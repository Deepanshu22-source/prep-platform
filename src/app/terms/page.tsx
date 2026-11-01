import Link from "next/link";
import { ArrowLeft, Shield, FileText } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Terms and Conditions — PrepPlatform",
  description: "Terms and Conditions governing the use of PrepPlatform mock exam engine and educational services.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black text-zinc-900 dark:text-white selection:bg-emerald-500/20 selection:text-emerald-800 dark:selection:text-emerald-300 font-sans transition-colors duration-150">
      
      {/* Top Navigation */}
      <header className="border-b border-zinc-200/80 dark:border-zinc-900 bg-white/80 dark:bg-black/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-widest">Legal Document</span>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        
        {/* Header */}
        <div className="mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-4 shadow-xs dark:shadow-none">
            <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-300" />
            <span>Effective Date: January 1, 2026</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white mb-3">
            Terms & Conditions
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
            Please read these terms and conditions carefully before using PrepPlatform. By accessing our platform, you agree to be bound by these provisions.
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-10 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed border-t border-zinc-200/80 dark:border-zinc-900 pt-10">
          
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              1. Platform Nature & Educational Scope
            </h2>
            <p>
              PrepPlatform (&quot;Platform&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) provides high-fidelity computer-based testing (CBT) simulations, past-year question (PYQ) banks, rationalized syllabus analytics, and AI-driven conceptual derivations for competitive examination aspirants (including NEET, JEE, SSC, Railways, Banking, and State PSCs).
            </p>
            <p>
              Our content is designed strictly for academic preparation, diagnostic self-assessment, and behavioral testing simulation. PrepPlatform does not represent, nor is it officially affiliated with, the National Testing Agency (NTA), Staff Selection Commission (SSC), Railway Recruitment Boards (RRB), or Institute of Banking Personnel Selection (IBPS).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              2. User Accounts & Security
            </h2>
            <p>
              When creating an account or logging in via Google OAuth, you agree to provide authentic and accurate credentials. You are solely responsible for safeguarding your login authentication.
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>Each subscription or Pro Pass is non-transferable and intended strictly for individual student use.</li>
              <li>Simultaneous logins from multiple geographic locations or account sharing may lead to automated temporary suspension to protect telemetry integrity.</li>
              <li>You agree to immediately notify us at <span className="text-zinc-900 dark:text-zinc-200 font-mono font-medium">support@prepplatform.in</span> if you detect any unauthorized access.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              3. Subscriptions & Payment Terms
            </h2>
            <p>
              Access to full-length simulated mock tests, advanced behavioral time-bucketing, and Gemini AI derivations may require a paid Pro Pass (Monthly or Annual).
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>All payments are securely billed in Indian Rupees (INR) through RBI-licensed payment aggregators (e.g., Razorpay / UPI).</li>
              <li>Pricing plans are transparently displayed on our <Link href="/pricing" className="text-zinc-900 dark:text-white font-medium underline underline-offset-4">Pricing Page</Link> and include applicable taxes unless specified otherwise.</li>
              <li>Access is granted immediately upon successful payment verification.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              4. Intellectual Property & Fair Use
            </h2>
            <p>
              All proprietary algorithms, behavioral analytics software, user interface styling, AI prompt pipelines, and custom test compilations are the intellectual property of PrepPlatform.
            </p>
            <p>
              Students may not scrape, systematically copy, reverse-engineer, distribute, or commercially resell any test series, question datasets, or diagnostic solutions provided on the platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              5. Disclaimers & Performance Warranties
            </h2>
            <p>
              While our question repositories and timing models are calibrated against official toppers and historical cutoffs, PrepPlatform does not guarantee specific exam ranks, percentile scores, or selection outcomes in actual government or entrance examinations.
            </p>
            <p>
              The platform and test analytics are provided on an &quot;as-is&quot; basis. We strive for 99.9% uptime but are not liable for transient network disruptions beyond our control.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              6. Governing Law & Dispute Resolution
            </h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of the Republic of India. Any legal dispute arising under these Terms shall be subject to the exclusive jurisdiction of the competent courts in New Delhi, India.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              7. Contact Information
            </h2>
            <p>
              For legal inquiries or grievances regarding these terms, contact us at:
            </p>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-4 rounded-xl font-mono text-xs text-zinc-700 dark:text-zinc-300 space-y-1 shadow-xs dark:shadow-none">
              <p>PrepPlatform Support & Legal Cell</p>
              <p>Email: legal@prepplatform.in / support@prepplatform.in</p>
              <p>Operating Hours: Monday – Saturday (9:30 AM – 6:30 PM IST)</p>
            </div>
          </section>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200/80 dark:border-zinc-900 py-8 px-4 text-center text-xs text-zinc-500 dark:text-zinc-600">
        <p>© 2026 PrepPlatform. All rights reserved.</p>
      </footer>

    </div>
  );
}
