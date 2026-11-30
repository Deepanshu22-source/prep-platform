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
  HelpCircle,
  Landmark,
  FileText,
  BadgeCheck,
  Briefcase,
  Clock,
  Coins,
  Scale,
  Sparkles
} from "lucide-react";
import {
  generateExamPortalGovernmentServiceSchema,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";
import { resolveExamAuthorityData } from "@/lib/sentinel/exam-authority-data";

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
// AUTHENTIC HIGH-DENSITY EXAM PORTAL
// ============================================================================
export default async function DynamicExamPortalPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const exam = await getSeoExamBySlug(resolvedParams.slug);
  if (!exam) notFound();

  // Resolve institutional authority metadata (bilingual, gazette ref, pay scale, pattern)
  const authority = resolveExamAuthorityData(exam.slug, exam.title, exam.shortTitle);

  const isAdmitCardOut = exam.status === "ADMIT_CARD_OUT" || exam.admitCardReleased;
  const libraryUrl = `/library?exam=${encodeURIComponent(exam.examPhase?.name || exam.shortTitle)}`;
  const phaseSiblings = (exam as any).phaseSiblings || [];
  const dates = (exam.dates && typeof exam.dates === "object" ? exam.dates : {}) as Record<string, string>;
  const eligibility = (exam.eligibility && typeof exam.eligibility === "object" ? exam.eligibility : {}) as Record<string, string>;
  
  const faqs = (Array.isArray(exam.faqs) ? (exam.faqs as Array<{ question: string; answer: string }>) : null) || [
    {
      question: `When will the ${exam.shortTitle} 2026 Admit Card be released?`,
      answer: exam.admitCardReleaseDate || `The admit card is released 7 to 10 days before the exam date on the official website (${authority.officialDomain}).`
    },
    {
      question: `What is the official exam date for ${exam.shortTitle} 2026?`,
      answer: exam.examDateText || dates.examDateTier1 || `The examination schedule is officially announced by ${authority.authorityEn}.`
    },
    {
      question: `How can I download the ${exam.shortTitle} 2026 Hall Ticket?`,
      answer: `Visit the official portal (${exam.officialWebsiteUrl || authority.officialDomain}), click on the Admit Card link, log in with your Registration Number and Date of Birth, and download the PDF.`
    },
    {
      question: `What is the selection process and pay scale for ${exam.shortTitle}?`,
      answer: `${exam.shortTitle} follows a structured merit system across ${authority.selectionStages.length} stages with initial 7th Pay Commission salary starting per official cadre rules.`
    },
    {
      question: `Where can I practice chapter-wise PYQs for ${exam.shortTitle}?`,
      answer: `PrepPlatform provides chapter-wise verified PYQ tests and full mocks with live speed analytics and error tracking for ${exam.shortTitle}.`
    }
  ];

  const admitCardSteps = (exam.admitCardSteps as string[]) || [
    `Visit the official portal: ${exam.officialWebsiteUrl || authority.officialDomain}`,
    "Click on 'Download Admit Card / Hall Ticket 2026'",
    "Enter Application Number and Date of Birth / Password",
    "Download and print 2 clear copies of the hall ticket"
  ];

  const documentsRequired = (exam.documentsRequired as string[]) || [
    "Original Photo ID Proof (Aadhaar Card, Voter ID, Passport, or PAN Card)",
    "Printed Admit Card with clearly legible photograph & barcode",
    "2 Passport size recent color photographs",
    "Ballpoint pen (transparent body) for rough sheet work"
  ];

  // Subject and Chapter Counts from Database
  const subjects = exam.examPhase?.subjects || [];
  const totalChapters = subjects.reduce((acc, sub) => acc + sub.chapters.length, 0);

  // Compute Structured Data
  const origin = getCanonicalOrigin();
  const jsonLd = generateExamPortalGovernmentServiceSchema(
    {
      slug: exam.slug,
      title: exam.title,
      shortTitle: exam.shortTitle,
      metaDescription: exam.metaDescription || `Official exam dates, syllabus, and admit card for ${exam.shortTitle} 2026.`,
      authorityName: authority.authorityEn,
      officialWebsiteUrl: exam.officialWebsiteUrl || `https://${authority.officialDomain}`,
      admitCardReleased: isAdmitCardOut,
      admitCardDownloadUrl: exam.admitCardDownloadUrl || undefined,
      examDateText: exam.examDateText || undefined,
      notificationDateText: exam.notificationDateText || undefined
    },
    origin
  );

  return (
    <div className="min-h-screen bg-[#07090E] text-zinc-100 flex flex-col font-sans selection:bg-white/20 selection:text-white">
      {/* Google Schema.org JSON-LD Script */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      {/* TOP HEADER: BREADCRUMBS & BRANDING */}
      <header className="sticky top-0 z-40 bg-[#07090E]/90 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between text-xs">
          
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-zinc-400 overflow-hidden">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link href="/exams" className="hover:text-white transition-colors">Exams</Link>
            <span>/</span>
            <span className="text-zinc-100 font-semibold truncate">{exam.shortTitle}</span>
          </nav>

          {/* Quick Direct Link to Live Practice Library */}
          <Link
            href={libraryUrl}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 border border-white/[0.08] transition-all font-medium"
          >
            <span>Practice Mocks</span>
            <ArrowRight className="w-3 h-3 text-zinc-400" />
          </Link>
        </div>
      </header>

      {/* STICKY TAB NAVIGATION (8 PROGRAMMATIC SUB-PAGES) */}
      <ExamSubNav slug={exam.slug} shortTitle={exam.shortTitle} activeTab="overview" libraryUrl={libraryUrl} />

      {/* MAIN CONTENT CONTAINER */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10">

        {/* ==================================================================== */}
        {/* 1. INSTITUTIONAL GAZETTE & CONDUCTING BODY CREDENTIALS BAR           */}
        {/* ==================================================================== */}
        <section className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-950/20 via-[#12131A] to-purple-950/20 border border-white/[0.1] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white tracking-wide">{authority.authorityEn}</span>
                  <span className="text-[11px] font-medium text-zinc-400">({authority.authorityHi})</span>
                </div>
                <p className="text-[11px] text-zinc-400">{authority.ministry}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-white/[0.04] text-zinc-300 border border-white/[0.08] font-mono text-[11px]">
                {authority.gazetteRef}
              </span>
              <a
                href={exam.officialWebsiteUrl || `https://${authority.officialDomain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium hover:bg-emerald-500/20 transition-colors"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>Verified: {authority.officialDomain}</span>
                <ExternalLink className="w-3 h-3 ml-0.5 opacity-70" />
              </a>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 2. HERO FOLD: EXAM TITLE, LIVE BADGE & ACTION HOOKS                 */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {isAdmitCardOut ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                🟢 Admit Card OUT - Direct Download Active
              </span>
            ) : exam.status === "APPLICATION_ACTIVE" ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></span>
                📝 Application Window Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 bg-white/[0.04] border border-white/[0.08] px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                Official 2026 Examination Calendar
              </span>
            )}

            {/* Phase Switcher (e.g. Tier 1 <-> Tier 2, Prelims <-> Mains) */}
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
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
            {exam.title}
          </h1>

          {/* Subtitle / Overview */}
          <p className="text-zinc-300 text-sm md:text-base leading-relaxed max-w-3xl">
            {exam.about || exam.metaDescription}
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={libraryUrl}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-black hover:bg-zinc-200 text-sm font-bold rounded-full shadow-xs transition-all active:scale-[0.98]"
            >
              <Sparkles className="w-4 h-4 text-black" />
              <span>Start Free CBT Mock Test</span>
              <ArrowRight className="w-4 h-4 text-black" />
            </Link>

            {isAdmitCardOut && exam.admitCardDownloadUrl && (
              <a
                href={exam.admitCardDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-sm font-semibold rounded-full transition-all active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>Download Admit Card PDF</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>
            )}

            <Link
              href={`/exams/${exam.slug}/syllabus`}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 border border-white/[0.08] text-sm font-medium transition-colors"
            >
              <BookOpen className="w-4 h-4 text-zinc-400" />
              <span>View Chapter Syllabus ({totalChapters} Topics)</span>
            </Link>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 3. BILINGUAL OFFICIAL CIRCULAR & STAMPED NOTICE PREVIEW             */}
        {/* ==================================================================== */}
        <section className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/[0.08] gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                आधिकारिक अधिसूचना सारांश (Official Notification Highlights)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Hindi & English Bilingual Notice</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-2">
              <p className="text-sm font-semibold text-zinc-100">
                {authority.hindiTitle}
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {authority.hindiSummary}
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed pt-1">
                All candidates are advised to verify eligibility conditions, crucial date criteria, and photograph upload guidelines strictly as stipulated in the official gazetted employment circular.
              </p>
            </div>

            {/* Official Stamped PDF Download Card */}
            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400 font-mono mb-1">
                  <span>Gazette PDF</span>
                  <span className="text-emerald-400 font-semibold">{authority.pdfFileSize}</span>
                </div>
                <p className="text-xs font-semibold text-white truncate" title={authority.pdfFileName}>
                  {authority.pdfFileName}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">Archived & Mirror-Verified</p>
              </div>

              <a
                href={exam.officialWebsiteUrl || `https://${authority.officialDomain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-zinc-200 hover:text-white border border-white/[0.08] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>View Official Circular</span>
                <ExternalLink className="w-3 h-3 text-zinc-400" />
              </a>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 4. IMPORTANT DATES & OFFICIAL TIMELINE                              */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              <span>Important Dates & Official Timeline (2026)</span>
            </h2>
            <span className="text-xs text-zinc-400 font-mono">Conducted by {authority.authorityEn.split(" ")[0]}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Notification Release
              </span>
              <p className="text-base font-bold text-zinc-100">
                {exam.notificationDateText || dates.applicationStart || "Announced"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Gazette Notification</p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Application Window
              </span>
              <p className="text-base font-bold text-zinc-100">
                {exam.applicationEndText || dates.applicationEnd || "Active"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Online Application</p>
            </div>

            <div className={`p-5 rounded-2xl border ${
              isAdmitCardOut 
                ? "bg-[#12131A] border-emerald-500/40" 
                : "bg-[#12131A] border-white/[0.08]"
            }`}>
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Admit Card Release
              </span>
              <p className={`text-base font-bold ${isAdmitCardOut ? "text-emerald-400" : "text-zinc-100"}`}>
                {exam.admitCardReleaseDate || dates.admitCardDate || "Expected 7-10 Days Prior"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                {isAdmitCardOut ? "Live for download" : "Official portal login"}
              </p>
            </div>

            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">
                Examination Window
              </span>
              <p className="text-base font-bold text-zinc-100">
                {exam.examDateText || dates.examDateTier1 || "As Per Schedule"}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Computer Based Test (CBT)</p>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 5. OFFICIAL POSTS, DEPARTMENTS & 7TH CPC PAY SCALE TABLE            */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-400" />
              <span>Post Breakdown, Cadre & 7th Pay Commission Scale</span>
            </h2>
            <span className="text-xs font-mono text-zinc-400">Official Cadre Matrix</span>
          </div>

          <div className="bg-[#12131A] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white/[0.02] border-b border-white/[0.08] font-mono text-zinc-400">
                  <tr>
                    <th className="py-3 px-4 sm:px-6">Designation / Post</th>
                    <th className="py-3 px-4 sm:px-6">Ministry / Cadre</th>
                    <th className="py-3 px-4 sm:px-6">Pay Level</th>
                    <th className="py-3 px-4 sm:px-6">Salary Band</th>
                    <th className="py-3 px-4 sm:px-6">Age Bracket</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                  {authority.postsTable.map((post, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 sm:px-6 font-bold text-white">{post.postName}</td>
                      <td className="py-3.5 px-4 sm:px-6 text-zinc-300">{post.department}</td>
                      <td className="py-3.5 px-4 sm:px-6 font-mono text-emerald-400 font-semibold">{post.payLevel}</td>
                      <td className="py-3.5 px-4 sm:px-6 font-mono text-zinc-200">{post.salaryRange}</td>
                      <td className="py-3.5 px-4 sm:px-6 text-zinc-400 font-mono text-xs">{post.ageLimit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-3 bg-white/[0.01] border-t border-white/[0.06] text-[11px] text-zinc-500 font-mono flex items-center justify-between">
              <span>* Dearness Allowance (DA), House Rent Allowance (HRA) & Transport Allowance (TA) provided as per central govt norms.</span>
              <span className="hidden sm:inline">7th Central Pay Commission (CPC)</span>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 6. CBT EXAMINATION SCHEME & SECTION-WISE MARKING PATTERN            */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-purple-400" />
              <span>Examination Scheme & Section-Wise Marking Pattern</span>
            </h2>
            <span className="text-xs font-mono text-zinc-400">{authority.examPattern.tierName}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Quick Stats Column */}
            <div className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-4">
              <div>
                <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Total Questions</span>
                <p className="text-2xl font-extrabold text-white">{authority.examPattern.totalQuestions} MCQs</p>
              </div>
              <div>
                <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Maximum Marks</span>
                <p className="text-2xl font-extrabold text-emerald-400">{authority.examPattern.totalMarks} Marks</p>
              </div>
              <div>
                <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block mb-1">Duration & Timing</span>
                <p className="text-base font-semibold text-white">{authority.examPattern.durationMinutes} Minutes</p>
              </div>
              <div className="pt-2 border-t border-white/[0.08]">
                <span className="text-[11px] font-mono text-rose-400 uppercase tracking-wider block mb-1">Negative Marking</span>
                <p className="text-xs text-zinc-300 font-medium">{authority.examPattern.negativeMarking}</p>
              </div>
            </div>

            {/* Section Breakdown Table */}
            <div className="md:col-span-2 bg-[#12131A] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col justify-between">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white/[0.02] border-b border-white/[0.08] font-mono text-zinc-400">
                  <tr>
                    <th className="py-3 px-4 sm:px-6">Test Section</th>
                    <th className="py-3 px-4 sm:px-6">Number of Questions</th>
                    <th className="py-3 px-4 sm:px-6">Maximum Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                  {authority.examPattern.sections.map((sec, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 sm:px-6 font-semibold text-white">{sec.subject}</td>
                      <td className="py-3.5 px-4 sm:px-6 font-mono">{sec.questions} Questions</td>
                      <td className="py-3.5 px-4 sm:px-6 font-mono text-emerald-400 font-semibold">{sec.marks} Marks</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-4 bg-white/[0.02] border-t border-white/[0.06] flex items-center justify-between">
                <span className="text-xs text-zinc-400 font-mono">Examination Mode: {authority.examPattern.mode}</span>
                <Link
                  href={`/exams/${exam.slug}/exam-pattern`}
                  className="text-xs font-semibold text-white hover:underline flex items-center gap-1"
                >
                  <span>Detailed Pattern & Syllabus</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 7. ADMIT CARD GUIDE & REQUIREMENTS                                   */}
        {/* ==================================================================== */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Steps */}
          <div className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-zinc-400" /> Steps to Download Admit Card
            </h3>
            <div className="space-y-3">
              {admitCardSteps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-zinc-300">
                  <span className="text-xs font-mono text-zinc-500 pt-0.5 font-bold">0{idx + 1}</span>
                  <p className="leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Checklist */}
          <div className="p-6 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Mandatory Documents on Exam Day
            </h3>
            <div className="space-y-2.5">
              {documentsRequired.map((doc, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{doc}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-zinc-500 pt-2 border-t border-white/[0.08]">
              * Digital photos or soft copies on mobile devices are strictly not accepted at examination venues.
            </p>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 8. CHAPTER-WISE SYLLABUS & TOPIC BREAKDOWN (DIRECT DB INTEGRATION)   */}
        {/* ==================================================================== */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-white/[0.08] gap-2">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-zinc-400" />
                <span>Chapter-Wise Syllabus & NCERT Rationalized Topics</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {totalChapters > 0 ? `${totalChapters} chapters verified against official curriculum` : "Curriculum breakdown"}
              </p>
            </div>

            <Link
              href={libraryUrl}
              className="text-xs font-semibold text-zinc-200 hover:text-white flex items-center gap-1 transition-colors self-start sm:self-auto"
            >
              <span>Practice in CBT Engine</span>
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
                      <h3 className="font-bold text-zinc-100 text-sm">
                        {sub.name}
                      </h3>
                      <span className="text-[11px] font-mono text-zinc-400 font-semibold">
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
                    className="w-full text-center py-2.5 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 hover:text-white border border-white/[0.08] text-xs font-semibold rounded-xl transition-colors block"
                  >
                    Practice {sub.name} PYQs →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ==================================================================== */}
        {/* 9. ELIGIBILITY, AGE RELAXATION & APPLICATION FEE MATRIX             */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-cyan-400" />
              <span>Eligibility Guidelines, Category Relaxations & Fees</span>
            </h2>
            <span className="text-xs font-mono text-zinc-400">Official Gazetted Rules</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Age Limit */}
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-2">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block">Age Criteria & Relaxation</span>
              <p className="text-base font-bold text-zinc-100">{eligibility.ageLimit || "18 to 30 / 32 Years"}</p>
              <div className="space-y-1 pt-2 border-t border-white/[0.06] text-xs text-zinc-400">
                {authority.ageRelaxations.map((rel, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{rel.category}</span>
                    <span className="text-emerald-400 font-mono font-semibold">{rel.relaxation}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Educational Qualification */}
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-2">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block">Educational Qualification</span>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-medium">
                {eligibility.qualification || "Graduation / Bachelor's Degree in any discipline from a recognized University or equivalent."}
              </p>
              <p className="text-xs text-zinc-500 pt-2 border-t border-white/[0.06]">
                Candidates appearing in final semester are eligible subject to acquiring essential qualifications by the crucial cutoff date.
              </p>
            </div>

            {/* Application Fees */}
            <div className="p-5 bg-[#12131A] border border-white/[0.08] rounded-2xl space-y-2">
              <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider block flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Application Fee Details</span>
              </span>
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex justify-between py-1 border-b border-white/[0.06]">
                  <span className="text-zinc-400">General (UR) / OBC / EWS:</span>
                  <span className="text-white font-mono font-bold">{authority.fees.generalOBC}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.06]">
                  <span className="text-zinc-400">SC / ST / PwD / ESM:</span>
                  <span className="text-emerald-400 font-mono font-bold">{authority.fees.scStPwD}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-zinc-400">All Female Candidates:</span>
                  <span className="text-emerald-400 font-mono font-bold">{authority.fees.female}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 10. MULTI-STAGE SELECTION PROCESS FLOWCHART                          */}
        {/* ==================================================================== */}
        <section className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Selection Architecture & Qualifying Stages</span>
            </h2>
            <span className="text-xs font-mono text-zinc-400">{authority.selectionStages.length} Merit Tiers</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
            {authority.selectionStages.map((stage, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-xs font-mono font-bold shrink-0">
                  0{idx + 1}
                </span>
                <p className="text-xs font-semibold text-zinc-200">{stage}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 11. GOOGLE SERP FAQS (WITH RICH SCHEMA ACCORDIONS)                   */}
        {/* ==================================================================== */}
        <section className="space-y-4">
          <div className="pb-2 border-b border-white/[0.08]">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-zinc-400" /> Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {faqs.map((faq, idx) => (
              <div key={idx} className="py-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-zinc-100">
                  {faq.question}
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================================================================== */}
        {/* COMPLIANCE & NAVIGATION FOOTER                                       */}
        {/* ==================================================================== */}
        <footer className="pt-12 pb-16 border-t border-white/[0.08] mt-16 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">PrepPlatform</span>
              <span>•</span>
              <span>Official Government Exam Preparation Infrastructure</span>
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
            <p className="text-sm font-bold text-white">
              Target {exam.shortTitle} 2026
            </p>
            <p className="text-xs text-zinc-400">
              Verified chapter-wise PYQs & authentic TCS CBT simulation with zero ads.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {isAdmitCardOut && exam.admitCardDownloadUrl && (
              <a
                href={exam.admitCardDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold rounded-full transition-all"
              >
                Download Admit Card
              </a>
            )}

            <Link
              href={libraryUrl}
              className="px-6 py-2.5 bg-white text-black hover:bg-zinc-200 text-xs font-bold rounded-full shadow-xs transition-all text-center"
            >
              Start Free Mock Test ➔
            </Link>
          </div>
        </div>
      </aside>

    </div>
  );
}
