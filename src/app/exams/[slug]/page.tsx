import React from "react";
import { getSeoExamBySlug } from "@/actions/seo";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Metadata } from "next";
import ExamSubNav from "@/components/exam/ExamSubNav";
import { 
  Calendar, 
  ExternalLink, 
  Check, 
  Download, 
  ShieldCheck, 
  BookOpen, 
  ArrowRight,
  HelpCircle
} from "lucide-react";
import {
  generateExamPortalGovernmentServiceSchema,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";

// ============================================================================
// DYNAMIC SEO METADATA & OPEN GRAPH
// ============================================================================
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const exam = await getSeoExamBySlug(resolvedParams.slug);
  if (!exam) return { title: "Exam Portal Not Found — PrepPlatform" };

  const isAdmitCardOut = exam.status === "ADMIT_CARD_OUT" || exam.admitCardReleased;
  const title = isAdmitCardOut 
    ? `${exam.shortTitle} 2026: Admit Card OUT [Direct Link], Exam Dates & Syllabus`
    : exam.title || `${exam.shortTitle} 2026: Exam Date, Admit Card, Syllabus PDF & Pattern`;

  const description = exam.metaDescription || 
    `Check official ${exam.shortTitle} 2026 exam dates, admit card download steps, revised syllabus with chapter-wise weightage, and free mock tests.`;

  return {
    title,
    description,
    keywords: [
      `${exam.shortTitle} 2026 exam date`,
      `${exam.shortTitle} admit card 2026`,
      `${exam.shortTitle} syllabus pdf`,
      `${exam.shortTitle} notification`,
      `${exam.shortTitle} eligibility criteria`,
      `${exam.shortTitle} mock test free`
    ],
    openGraph: {
      title,
      description,
      type: "website",
      locale: "en_IN"
    },
    alternates: {
      canonical: `/exams/${exam.slug}`
    }
  };
}

// ============================================================================
// REFINED MINIMAL EXAM PORTAL (APPLE / VERCEL AESTHETIC)
// ============================================================================
export default async function DynamicExamPortalPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const exam = await getSeoExamBySlug(resolvedParams.slug);
  if (!exam) notFound();

  const isAdmitCardOut = exam.status === "ADMIT_CARD_OUT" || exam.admitCardReleased;
  const libraryUrl = `/library?exam=${encodeURIComponent(exam.examPhase?.name || exam.shortTitle)}`;
  const phaseSiblings = (exam as any).phaseSiblings || [];
  const dates = (exam.dates && typeof exam.dates === "object" ? exam.dates : {}) as Record<string, string>;
  const eligibility = (exam.eligibility && typeof exam.eligibility === "object" ? exam.eligibility : {}) as Record<string, string>;
  const faqs = (Array.isArray(exam.faqs) ? (exam.faqs as Array<{ question: string; answer: string }>) : null) || [
    {
      question: `When will the ${exam.shortTitle} 2026 Admit Card be released?`,
      answer: exam.admitCardReleaseDate || `The admit card is released 7 to 10 days before the exam date on the official website.`
    },
    {
      question: `What is the official exam date for ${exam.shortTitle} 2026?`,
      answer: exam.examDateText || dates.examDateTier1 || `The examination schedule is officially announced by ${exam.authorityName || 'the conducting authority'}.`
    },
    {
      question: `How can I download the ${exam.shortTitle} 2026 Hall Ticket?`,
      answer: `Visit the official portal (${exam.officialWebsiteUrl || 'official website'}), click on the Admit Card link, log in with your Registration Number and Date of Birth, and download the PDF.`
    },
    {
      question: `Where can I practice chapter-wise PYQs for ${exam.shortTitle}?`,
      answer: `PrepPlatform provides chapter-wise verified PYQ tests and full mocks with live AI telemetry and error tracking for ${exam.shortTitle}.`
    }
  ];

  const admitCardSteps = (exam.admitCardSteps as string[]) || [
    `Visit the official portal: ${exam.officialWebsiteUrl || "official website"}`,
    "Click on 'Download Admit Card / Hall Ticket 2026'",
    "Enter Application Number and Date of Birth / Password",
    "Download and print 2 clear copies of the hall ticket"
  ];

  const documentsRequired = (exam.documentsRequired as string[]) || [
    "Original Photo ID Proof (Aadhaar Card, Voter ID, Passport, or DL)",
    "Printed Copy of the Admit Card with photograph",
    "2 Recent Passport Size Photographs",
    "Valid category or scribe certificate (if applicable)"
  ];

  const subjects = exam.examPhase?.subjects || [];
  const totalChapters = subjects.reduce((acc, sub) => acc + sub.chapters.length, 0);

  const origin = getCanonicalOrigin();
  const govtServiceSchema = generateExamPortalGovernmentServiceSchema(exam, origin);
  const specialAnnouncementSchema = isAdmitCardOut
    ? {
        "@context": "https://schema.org",
        "@type": "SpecialAnnouncement",
        name: `${exam.shortTitle} 2026 Admit Card Released`,
        text:
          exam.statusBadgeText ||
          `Official admit card / hall ticket released for ${exam.title}. Download directly from the portal.`,
        datePosted: new Date().toISOString(),
        category: "https://schema.org/GovernmentService",
        url: `${origin}/exams/${exam.slug}`,
        ...(exam.admitCardDownloadUrl
          ? {
              associatedMedia: {
                "@type": "MediaObject",
                contentUrl: exam.admitCardDownloadUrl,
                encodingFormat: "application/pdf",
              },
            }
          : {}),
      }
    : null;

  // Google Rich Snippets
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(f => ({
      "@type": "Question",
      "name": f.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": f.answer
      }
    }))
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${origin}` },
      { "@type": "ListItem", "position": 2, "name": "Exams", "item": `${origin}/library` },
      { "@type": "ListItem", "position": 3, "name": exam.shortTitle, "item": `${origin}/exams/${exam.slug}` }
    ]
  };

  return (
    <div className="min-h-screen bg-[#060813] text-[#ededed] font-sans antialiased pb-28 selection:bg-white selection:text-black">
      
      {/* Schema.org Injections */}
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }} />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(govtServiceSchema) }} />
      {specialAnnouncementSchema && (
        <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(specialAnnouncementSchema) }} />
      )}

      {/* TOP HEADER & BREADCRUMB */}
      <header className="border-b border-white/[0.08] bg-[#060813]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-zinc-400 font-medium">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <span className="text-zinc-600">/</span>
            <Link href="/library" className="hover:text-white transition-colors">Exams</Link>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-100 font-semibold">{exam.shortTitle}</span>
          </div>

          <div className="flex items-center space-x-2 text-[11px] text-zinc-400 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>2026 Portal</span>
          </div>
        </div>
      </header>

      {/* STICKY EXAM SEO SUB-NAVIGATION */}
      <ExamSubNav slug={exam.slug} shortTitle={exam.shortTitle} activeTab="overview" libraryUrl={libraryUrl} />

      {/* MAIN CONTENT WRAPPER */}
      <main className="max-w-5xl mx-auto px-6 pt-12 md:pt-16 space-y-16">

        {/* 1. HERO SECTION */}
        <section className="space-y-6">
          
          {/* Subtle Status Pill & Multi-Phase Selector */}
          <div className="flex flex-wrap items-center gap-3">
            {isAdmitCardOut ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Admit Card Released
              </span>
            ) : exam.status === "APPLICATION_ACTIVE" ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                Application Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 bg-white/[0.04] border border-white/[0.08] px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400"></span>
                2026 Notification & Dates
              </span>
            )}

            {exam.authorityName && (
              <span className="text-xs text-zinc-400 font-normal">
                {exam.authorityName}
              </span>
            )}

            {/* Phase Selector (e.g. Tier 1 <-> Tier 2, Prelims <-> Mains) */}
            {phaseSiblings.length > 1 && (
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider px-2">Phase:</span>
                {phaseSiblings.map((p: any) => (
                  <Link
                    key={p.slug}
                    href={`/exams/${p.slug}`}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                      p.active
                        ? "bg-white text-black shadow-xs font-semibold"
                        : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    {p.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Clean Editorial Title */}
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white leading-[1.15]">
            {exam.title}
          </h1>

          {/* Subtitle */}
          <p className="text-zinc-400 text-base md:text-lg leading-relaxed max-w-3xl font-normal">
            {exam.about || exam.metaDescription}
          </p>

          {/* Minimal Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={libraryUrl}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-black hover:bg-zinc-200 text-sm font-semibold rounded-full shadow-xs transition-all active:scale-[0.98]"
            >
              <span>Start Free Mock Test</span>
              <ArrowRight className="w-4 h-4 text-black" />
            </Link>

            {isAdmitCardOut && exam.admitCardDownloadUrl && (
              <a
                href={exam.admitCardDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/[0.06] hover:bg-white/[0.1] text-zinc-100 border border-white/[0.08] text-sm font-medium rounded-full transition-all active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>Download Admit Card</span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </a>
            )}

            {exam.officialWebsiteUrl && (
              <a
                href={exam.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 px-4 py-3 transition-colors"
              >
                <span>Official Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

        </section>

        {/* 2. IMPORTANT DATES TIMELINE */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-zinc-400" /> Important Dates & Schedule
            </h2>
            <span className="text-xs text-zinc-500 font-mono">Official Calendar</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Notification
              </span>
              <p className="text-base font-semibold text-zinc-100">
                {exam.notificationDateText || dates.applicationStart || "Announced"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Official Circular</p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Application Window
              </span>
              <p className="text-base font-semibold text-zinc-100">
                {exam.applicationEndText || dates.applicationEnd || "Active"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Online Portal</p>
            </div>

            <div className={`p-5 rounded-2xl border ${
              isAdmitCardOut 
                ? "bg-[#12131A] border-emerald-500/30" 
                : "bg-[#12131A] border-white/[0.08]"
            }`}>
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Admit Card Release
              </span>
              <p className={`text-base font-semibold ${isAdmitCardOut ? "text-emerald-400" : "text-zinc-100"}`}>
                {exam.admitCardReleaseDate || dates.admitCardDate || "Expected 7 Days Prior"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                {isAdmitCardOut ? "Available for download" : "Before examination"}
              </p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Examination Date(s)
              </span>
              <p className="text-base font-semibold text-zinc-100">
                {exam.examDateText || dates.examDateTier1 || "As Per Schedule"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Computer-Based / Written</p>
            </div>

          </div>
        </section>

        {/* 3. ADMIT CARD GUIDE & REQUIREMENTS */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Steps */}
          <div className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-zinc-400" /> How to Download Admit Card
            </h3>
            <div className="space-y-3">
              {admitCardSteps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-3 text-sm text-zinc-300">
                  <span className="text-xs font-mono text-zinc-500 pt-0.5">0{idx + 1}</span>
                  <p className="leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Checklist */}
          <div className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-zinc-400" /> Mandatory Documents on Exam Day
            </h3>
            <div className="space-y-2.5">
              {documentsRequired.map((doc, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-sm text-zinc-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{doc}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-zinc-500 pt-2 border-t border-white/[0.08]">
              * Digital photos or soft copies on mobile devices are not accepted at exam centers.
            </p>
          </div>

        </section>

        {/* 4. CHAPTER-WISE SYLLABUS (DIRECT DATABASE INTEGRATION) */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-white/[0.08] gap-2">
            <div>
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-zinc-400" /> Chapter-Wise Syllabus (2026)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {totalChapters > 0 ? `${totalChapters} chapters verified against official curriculum` : "Curriculum breakdown"}
              </p>
            </div>

            <Link
              href={libraryUrl}
              className="text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1 transition-colors self-start sm:self-auto"
            >
              <span>Practice in Test Engine</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {subjects.length === 0 ? (
            <div className="p-8 text-center bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <p className="text-sm text-zinc-400 mb-3">Syllabus curriculum is structured across standard subject modules.</p>
              <Link href={libraryUrl} className="text-xs font-medium text-white hover:underline">
                Explore Full Mock Test Library →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subjects.map(sub => (
                <div key={sub.id} className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-4">
                      <h3 className="font-semibold text-zinc-100 text-sm">
                        {sub.name}
                      </h3>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {sub.chapters.length} Topics
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {sub.chapters.slice(0, 12).map(chap => (
                        <span 
                          key={chap.id}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-normal ${
                            chap.status === "REDUCED"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/20"
                              : chap.status === "REMOVED"
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/20"
                              : "bg-white/[0.04] text-zinc-300 border-white/[0.06]"
                          }`}
                        >
                          {chap.name}
                        </span>
                      ))}
                      {sub.chapters.length > 12 && (
                        <span className="text-xs px-2 py-1 text-zinc-500 font-mono">
                          +{sub.chapters.length - 12} more
                        </span>
                      )}
                    </div>
                  </div>

                  <Link 
                    href={libraryUrl} 
                    className="w-full text-center py-2.5 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 hover:text-white border border-white/[0.08] text-xs font-medium rounded-xl transition-colors block"
                  >
                    Practice {sub.name} PYQs →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. ELIGIBILITY & VACANCY DETAILS */}
        <section className="space-y-4">
          <div className="pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-semibold text-white">
              Eligibility & Selection Overview
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Total Vacancies</span>
              <p className="text-lg font-semibold text-zinc-100">{exam.vacancies || "As per Notification"}</p>
              <p className="text-xs text-zinc-500 mt-1">National recruitment</p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Age Criteria</span>
              <p className="text-base font-semibold text-zinc-100">{eligibility.ageLimit || "18 to 32 Years"}</p>
              <p className="text-xs text-zinc-500 mt-1">{eligibility.ageRelaxation || "Standard category relaxations"}</p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Qualification</span>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {eligibility.qualification || "Graduation / 12th Pass from a recognized University or Board."}
              </p>
            </div>
          </div>
        </section>

        {/* 6. FAQS */}
        <section className="space-y-4">
          <div className="pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-zinc-400" /> Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {faqs.map((faq, idx) => (
              <div key={idx} className="py-4 space-y-1.5">
                <h4 className="text-sm font-medium text-zinc-100">
                  {faq.question}
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* COMPLIANCE & NAVIGATION FOOTER */}
        <footer className="pt-12 pb-16 border-t border-white/[0.08] mt-16 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">PrepPlatform</span>
              <span>•</span>
              <span>Official Syllabus & Practice Infrastructure</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link>
              <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
              <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
              <Link href="/refund" className="hover:text-white transition-colors">Refund Policy</Link>
              <Link href="/contact" className="hover:text-white transition-colors">Contact Us</Link>
            </div>
          </div>
        </footer>

      </main>

      {/* STICKY BOTTOM ACTION BAR (APPLE GLASS DOCK) */}
      <aside className="fixed bottom-0 left-0 right-0 bg-[#060813]/90 backdrop-blur-2xl border-t border-white/[0.08] py-3.5 px-6 z-50">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="hidden sm:block">
            <p className="text-sm font-medium text-white">
              Target {exam.shortTitle} 2026
            </p>
            <p className="text-xs text-zinc-400">
              Verified chapter-wise PYQs & full mocks with AI telemetry.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {isAdmitCardOut && exam.admitCardDownloadUrl && (
              <a
                href={exam.admitCardDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 border border-white/[0.08] text-xs font-medium rounded-full transition-all"
              >
                Download Admit Card
              </a>
            )}

            <Link
              href={libraryUrl}
              className="px-6 py-2.5 bg-white text-black hover:bg-zinc-200 text-xs font-semibold rounded-full shadow-xs transition-all text-center"
            >
              Start Free Mock Test ➔
            </Link>
          </div>
        </div>
      </aside>

    </div>
  );
}
