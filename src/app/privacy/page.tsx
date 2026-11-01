import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Privacy Policy — PrepPlatform",
  description: "Privacy Policy detailing student data protection, telemetry handling, and security practices on PrepPlatform.",
};

export default function PrivacyPage() {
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
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-widest">Data Protection</span>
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
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-300" />
            <span>Last Updated: January 1, 2026</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white mb-3">
            Privacy Policy
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
            At PrepPlatform, your academic focus and data privacy are paramount. This policy outlines what data we collect, how it powers your learning analytics, and how we protect it.
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-10 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed border-t border-zinc-200/80 dark:border-zinc-900 pt-10">
          
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              1. Information We Collect
            </h2>
            <p>
              We collect minimal information necessary to deliver simulated examination experiences and accurate performance models:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li><strong className="text-zinc-900 dark:text-zinc-200">Account Credentials:</strong> Name, email address, and authentication tokens provided when signing in via Google OAuth or email.</li>
              <li><strong className="text-zinc-900 dark:text-zinc-200">Academic Profile:</strong> Target examination preference (e.g. NEET UG, JEE Main, SSC CGL), language choice, and study goals.</li>
              <li><strong className="text-zinc-900 dark:text-zinc-200">Testing Telemetry:</strong> Question attempt timestamps, time spent per problem, answer modification history, visit counts, and question bookmarks.</li>
              <li><strong className="text-zinc-900 dark:text-zinc-200">Transaction Records:</strong> Subscription plan type, transaction reference IDs, and expiry dates. We never collect or store card numbers or UPI PINs.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              2. How We Use Your Data
            </h2>
            <p>
              Your data is exclusively utilized to enhance your test preparation:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>Computing your Predictive Selection Probability and Behavioral Time Buckets (Overtime, Wasted, Blind Guess).</li>
              <li>Generating your personal Mistake Error Log so you can re-attempt weak concepts.</li>
              <li>Powering Gemini AI diagnostic derivations for questions you request explanations for.</li>
              <li>Maintaining national leaderboard rankings and daily streak gamification.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              3. Payment Security & Zero Sensitive Data Storage
            </h2>
            <p>
              All online payments on PrepPlatform are processed through PCI-DSS Level 1 certified payment aggregators (such as Razorpay / Cashfree) regulated by the Reserve Bank of India (RBI).
            </p>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-4 rounded-xl text-xs text-zinc-600 dark:text-zinc-400 flex items-start gap-3 shadow-xs dark:shadow-none">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-zinc-900 dark:text-zinc-200">Strict Data Boundary:</strong> PrepPlatform never sees, processes, or stores your Credit/Debit Card numbers, CVV codes, net banking passwords, or UPI PINs. All payment transactions occur inside the encrypted modal of the licensed payment aggregator.
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              4. Data Sharing & Third-Party Services
            </h2>
            <p>
              We maintain a strict zero-spam, zero-reselling policy. We never sell student data, phone numbers, or academic records to third-party coaching institutes, loan providers, or advertising agencies.
            </p>
            <p>
              We only share necessary operational telemetry with trusted infrastructure providers (Supabase for encrypted database hosting, Google Cloud for AI inference, and Razorpay for payment processing).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              5. Student Rights & Account Deletion
            </h2>
            <p>
              You maintain complete ownership of your academic records:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>You may export or review your test history directly from your dashboard.</li>
              <li>You may request complete account erasure and purging of all associated telemetry logs by emailing us at <span className="text-zinc-900 dark:text-zinc-200 font-mono font-medium">privacy@prepplatform.in</span>. Requests are processed within 7 business days.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              6. Grievance Officer
            </h2>
            <p>
              In accordance with the Information Technology Act 2000 and the Digital Personal Data Protection (DPDP) Act, the contact details of the Grievance Redressal Officer are:
            </p>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-4 rounded-xl font-mono text-xs text-zinc-700 dark:text-zinc-300 space-y-1 shadow-xs dark:shadow-none">
              <p>Grievance Officer: Data Protection Desk</p>
              <p>Email: grievance@prepplatform.in</p>
              <p>Response Time: Within 48 business hours</p>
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
