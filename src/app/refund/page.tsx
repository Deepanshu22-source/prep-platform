import Link from "next/link";
import { ArrowLeft, RefreshCw, CheckCircle2, Clock } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = {
  title: "Cancellation & Refund Policy — PrepPlatform",
  description: "Official cancellation and refund policy for PrepPlatform Pro Pass digital subscriptions.",
};

export default function RefundPage() {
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
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-widest">Customer Assurance</span>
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
            <RefreshCw className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-300" />
            <span>Last Updated: January 1, 2026</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 dark:text-white mb-3">
            Cancellation & Refund Policy
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
            We are committed to fair and transparent billing. This policy explains how cancellations and refund requests are handled for PrepPlatform Pro Passes.
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-10 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed border-t border-zinc-200/80 dark:border-zinc-900 pt-10">
          
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              1. Nature of Digital Educational Services
            </h2>
            <p>
              PrepPlatform Pro Pass provides immediate, unhindered digital access to our full-length simulated CBT exam engine, question databases, performance telemetry, and AI-driven derivations. Because access is delivered digitally and instantly upon transaction confirmation, standard physical return policies do not apply.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              2. Cancellation Policy
            </h2>
            <p>
              Students have complete control over their subscriptions:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-400">
              <li>You may cancel recurring subscriptions at any time directly through your <Link href="/settings" className="text-zinc-900 dark:text-white font-medium underline underline-offset-4">Account Settings</Link> or by emailing support.</li>
              <li>There are zero cancellation fees or penalty charges.</li>
              <li>Upon cancellation, your Pro Pass features will remain active until the end of your currently paid billing cycle, after which no further charges will occur.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              3. Refund Eligibility & Scenarios
            </h2>
            <p>
              We honor refunds under the following clear conditions:
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
              <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-5 rounded-xl shadow-xs dark:shadow-none">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold mb-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Eligible for Full Refund</span>
                </div>
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <li><strong>Duplicate Transactions:</strong> Accidental double-billing for the same period.</li>
                  <li><strong>Technical Inaccessibility:</strong> Inability to access paid mocks due to verified platform error within 48 hours of purchase.</li>
                  <li><strong>Unauthorized Debits:</strong> Verifiable fraudulent transactions reported within 3 days.</li>
                </ul>
              </div>

              <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-5 rounded-xl shadow-xs dark:shadow-none">
                <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-400 font-semibold mb-2">
                  <Clock className="w-4 h-4 text-zinc-500" />
                  <span>Non-Refundable Scenarios</span>
                </div>
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <li>Change of mind after attempting multiple full-length mocks.</li>
                  <li>Dissatisfaction with student&apos;s own mock test score or accuracy.</li>
                  <li>Requests initiated beyond 48 hours of subscription activation where tests were utilized.</li>
                </ul>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              4. Refund Processing Time & Settlement Mode
            </h2>
            <p>
              Approved refunds are credited directly back to the original source payment method used by the student (UPI VPA, Net Banking, or Card) through our payment gateway aggregator (Razorpay).
            </p>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-4 rounded-xl text-xs text-zinc-700 dark:text-zinc-300 font-mono space-y-1 shadow-xs dark:shadow-none">
              <p>Refund Processing SLA: 24 to 48 hours from approval</p>
              <p>Bank Settlement SLA: 5 to 7 business days depending on the student&apos;s receiving bank</p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              5. How to Initiate a Refund
            </h2>
            <p>
              To request a refund, please send an email from your registered account email to:
            </p>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-850 p-4 rounded-xl font-mono text-xs text-zinc-700 dark:text-zinc-300 space-y-1 shadow-xs dark:shadow-none">
              <p>Email: refunds@prepplatform.in (or support@prepplatform.in)</p>
              <p>Subject: Refund Request - [Your Registered Email] - [Payment ID]</p>
              <p>Please include: Payment Reference ID / UPI UTR and a brief description of the issue.</p>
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
