import React from "react";
import { getSeoExamBySlug } from "@/actions/seo";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import ExamSubNav from "@/components/exam/ExamSubNav";
import { 
  Calendar, 
  ExternalLink, 
  Check, 
  Download, 
  ShieldCheck, 
  BookOpen, 
  ArrowRight,
  TrendingUp,
  CreditCard,
  UserCheck,
  CheckSquare,
  FileText,
  AlertCircle,
  Clock,
  Award,
  Layers,
  ChevronRight
} from "lucide-react";
import { serializeJsonLd, getCanonicalOrigin } from "@/lib/sentinel/schema-markup";

// Supported SEO tab routes
const VALID_SEO_TABS = [
  "syllabus",
  "exam-pattern",
  "previous-year-papers",
  "cut-off",
  "admit-card",
  "eligibility",
  "salary",
  "selection-process"
] as const;

type SeoTab = typeof VALID_SEO_TABS[number];

// ============================================================================
// DYNAMIC METADATA GENERATOR FOR PROGRAMMATIC SEO TABS
// ============================================================================
export async function generateMetadata({ 
  params 
}: { 
  params: Promise<{ slug: string; tab: string }> 
}): Promise<Metadata> {
  const resolved = await params;
  const exam = await getSeoExamBySlug(resolved.slug);
  if (!exam || !VALID_SEO_TABS.includes(resolved.tab as SeoTab)) {
    return { title: "Exam Guide — PrepPlatform" };
  }

  const tab = resolved.tab as SeoTab;
  const shortTitle = exam.shortTitle;

  const metaMap: Record<SeoTab, { title: string; description: string; keywords: string[] }> = {
    "syllabus": {
      title: `${shortTitle} 2026 Syllabus PDF & Chapter-Wise Weightage (NCERT Rationalized)`,
      description: `Complete subject-wise and chapter-wise syllabus for ${shortTitle} 2026. Official rationalized curriculum, high-yield topics, and chapter practice questions.`,
      keywords: [`${shortTitle} syllabus 2026`, `${shortTitle} syllabus pdf`, `${shortTitle} chapter wise weightage`, `${shortTitle} topics`]
    },
    "exam-pattern": {
      title: `${shortTitle} Exam Pattern 2026: Marking Scheme, Negative Marking & Timing`,
      description: `Comprehensive structure of ${shortTitle} 2026 exam pattern. Section-wise question breakdown, maximum marks, duration, and official marking criteria.`,
      keywords: [`${shortTitle} exam pattern 2026`, `${shortTitle} marking scheme`, `${shortTitle} negative marking`, `${shortTitle} exam duration`]
    },
    "previous-year-papers": {
      title: `${shortTitle} Previous Year Question Papers with Solution PDF (2002–2026)`,
      description: `Download and solve ${shortTitle} official previous year shift papers with answers, verified derivations, and TCS/NTA CBT mock timer.`,
      keywords: [`${shortTitle} previous year papers`, `${shortTitle} pyq pdf`, `${shortTitle} question papers with solution`, `${shortTitle} solved papers`]
    },
    "cut-off": {
      title: `${shortTitle} Cut Off 2026: Expected & Category-Wise Previous Year Trends (UR/OBC/SC/ST)`,
      description: `Check official ${shortTitle} qualifying benchmarks and previous year cut-off scores across General (UR), OBC, SC, ST, and EWS categories.`,
      keywords: [`${shortTitle} cut off 2026`, `${shortTitle} previous year cutoff`, `${shortTitle} qualifying marks`, `${shortTitle} expected cutoff`]
    },
    "admit-card": {
      title: `${shortTitle} 2026 Admit Card: Direct Hall Ticket Download Link & Test Day Steps`,
      description: `Download official ${shortTitle} 2026 admit card / hall ticket. Step-by-step instructions, documents required at center, and official login portal.`,
      keywords: [`${shortTitle} admit card 2026`, `${shortTitle} hall ticket download`, `${shortTitle} admit card link`, `${shortTitle} call letter`]
    },
    "eligibility": {
      title: `${shortTitle} Eligibility Criteria 2026: Age Limit, Qualifications & Relaxations`,
      description: `Verify ${shortTitle} 2026 eligibility requirements: educational qualifications, age limits, category relaxations, and nationality guidelines.`,
      keywords: [`${shortTitle} eligibility criteria 2026`, `${shortTitle} age limit`, `${shortTitle} qualification`, `${shortTitle} age relaxation`]
    },
    "salary": {
      title: `${shortTitle} Salary 2026: 7th Pay Commission In-Hand Salary, Pay Matrix & Perks`,
      description: `Explore ${shortTitle} in-hand monthly salary, 7th CPC pay level, DA, HRA, allowances, job profile, and career promotion hierarchy.`,
      keywords: [`${shortTitle} salary 2026`, `${shortTitle} in hand salary`, `${shortTitle} pay scale 7th cpc`, `${shortTitle} job profile perks`]
    },
    "selection-process": {
      title: `${shortTitle} Selection Process 2026: Step-by-Step Stages, Tier Breakdown & Merit`,
      description: `Complete guide to ${shortTitle} 2026 selection stages: Preliminary, Mains, Skill/Typing test, and final Document Verification.`,
      keywords: [`${shortTitle} selection process 2026`, `${shortTitle} stages of exam`, `${shortTitle} merit list criteria`]
    }
  };

  const currentMeta = metaMap[tab];

  return {
    title: currentMeta.title,
    description: currentMeta.description,
    keywords: currentMeta.keywords,
    openGraph: {
      title: currentMeta.title,
      description: currentMeta.description,
      type: "website",
      locale: "en_IN"
    },
    alternates: {
      canonical: `/exams/${exam.slug}/${tab}`
    }
  };
}

// ============================================================================
// DYNAMIC PROGRAMMATIC SEO TAB ROUTE
// ============================================================================
export default async function ExamSeoTabPageRoute({
  params
}: {
  params: Promise<{ slug: string; tab: string }>
}) {
  const resolved = await params;
  if (!VALID_SEO_TABS.includes(resolved.tab as SeoTab)) notFound();

  const tab = resolved.tab as SeoTab;
  const exam = await getSeoExamBySlug(resolved.slug);
  if (!exam) notFound();

  const libraryUrl = `/library?exam=${encodeURIComponent(exam.examPhase?.name || exam.shortTitle)}`;
  const origin = getCanonicalOrigin();

  // Fetch actual shift papers from database if tab is previous-year-papers
  let dbShiftPapers: any[] = [];
  if (tab === "previous-year-papers" && exam.examPhaseId) {
    dbShiftPapers = (await (prisma.question.groupBy as any)({
      by: ["year", "shift"],
      where: { examPhaseId: exam.examPhaseId },
      _count: { id: true },
      orderBy: [
        { year: "desc" },
        { shift: "asc" }
      ]
    })) || [];
  }

  // Live subject & chapter taxonomy
  const subjects = exam.examPhase?.subjects || [];
  const totalChapters = subjects.reduce((acc, sub) => acc + sub.chapters.length, 0);

  // Tab Breadcrumb Schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${origin}` },
      { "@type": "ListItem", "position": 2, "name": "Exams", "item": `${origin}/library` },
      { "@type": "ListItem", "position": 3, "name": exam.shortTitle, "item": `${origin}/exams/${exam.slug}` },
      { "@type": "ListItem", "position": 4, "name": tab.replace(/-/g, " ").toUpperCase(), "item": `${origin}/exams/${exam.slug}/${tab}` }
    ]
  };

  // Specific FAQs per tab for Google Search Accordions
  const tabFaqs: Record<SeoTab, Array<{ question: string; answer: string }>> = {
    "syllabus": [
      { question: `What are the core subjects for ${exam.shortTitle} 2026?`, answer: `The syllabus comprises ${subjects.map(s => s.name).join(", ") || "General Studies, Reasoning, Quantitative Aptitude and English"} spanning ${totalChapters} structured chapters.` },
      { question: `Are any chapters reduced in the 2026 curriculum?`, answer: `PrepPlatform strictly tags all NCERT rationalized deletions and syllabus revisions with clear advisory flags.` }
    ],
    "exam-pattern": [
      { question: `Is there negative marking in ${exam.shortTitle} 2026?`, answer: `Yes, standard negative marking is applied for incorrect responses as specified in the official notification.` },
      { question: `What is the total duration of the exam?`, answer: `The standard examination duration ranges from 60 to 180 minutes depending on the tier/paper.` }
    ],
    "previous-year-papers": [
      { question: `How many years of previous year papers are available for ${exam.shortTitle}?`, answer: `PrepPlatform hosts complete verified shift papers covering 2002 to 2026 with authentic TCS/NTA CBT simulations.` },
      { question: `Can I download the question papers in PDF format?`, answer: `Yes, all official shift papers can be practiced online or downloaded as formatted PDFs with answer keys.` }
    ],
    "cut-off": [
      { question: `What is the expected qualifying cut-off for ${exam.shortTitle} 2026?`, answer: `Cut-off marks are determined based on vacancy volume, candidate applicant ratio, and paper normalization factors.` }
    ],
    "admit-card": [
      { question: `When will the ${exam.shortTitle} 2026 Admit Card be released?`, answer: exam.admitCardReleaseDate || `Hall tickets are typically released 7 to 10 days prior to the scheduled examination date.` },
      { question: `Where can I download my hall ticket?`, answer: `You can access your admit card directly from the official portal (${exam.officialWebsiteUrl || 'conducting authority website'}).` }
    ],
    "eligibility": [
      { question: `What is the age limit for ${exam.shortTitle} 2026?`, answer: `The general age bracket is 18 to 32 years with statutory relaxations of 5 years for SC/ST and 3 years for OBC candidates.` }
    ],
    "salary": [
      { question: `What is the in-hand salary for ${exam.shortTitle} posts?`, answer: `Salaries are structured under 7th CPC Pay Matrix Levels with additional DA, HRA, and Transport Allowances.` }
    ],
    "selection-process": [
      { question: `How many stages are there in the ${exam.shortTitle} selection process?`, answer: `Candidates must qualify through Preliminary (Screening), Mains (Merit), Skill/Typing evaluation (where applicable), and Document Verification.` }
    ]
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": tabFaqs[tab].map(f => ({
      "@type": "Question",
      "name": f.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": f.answer
      }
    }))
  };

  return (
    <div className="min-h-screen bg-[#060813] text-[#ededed] font-sans antialiased pb-28 selection:bg-white selection:text-black">
      {/* Schema.org JSON-LD Injections */}
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }} />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />

      {/* TOP HEADER & BREADCRUMB */}
      <header className="border-b border-white/[0.08] bg-[#060813]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-zinc-400 font-medium overflow-x-auto no-scrollbar">
            <Link href="/" className="hover:text-white transition-colors shrink-0">Home</Link>
            <span className="text-zinc-600 shrink-0">/</span>
            <Link href="/library" className="hover:text-white transition-colors shrink-0">Exams</Link>
            <span className="text-zinc-600 shrink-0">/</span>
            <Link href={`/exams/${exam.slug}`} className="hover:text-white transition-colors shrink-0">{exam.shortTitle}</Link>
            <span className="text-zinc-600 shrink-0">/</span>
            <span className="text-zinc-100 font-semibold capitalize shrink-0">{tab.replace(/-/g, " ")}</span>
          </div>

          <div className="hidden sm:flex items-center space-x-2 text-[11px] text-zinc-400 font-mono shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>2026 Official Guide</span>
          </div>
        </div>
      </header>

      {/* STICKY EXAM SEO SUB-NAVIGATION */}
      <ExamSubNav slug={exam.slug} shortTitle={exam.shortTitle} activeTab={tab} libraryUrl={libraryUrl} />

      {/* MAIN CONTENT WRAPPER */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-12">
        
        {/* ── 1. TAB HERO SECTION ────────────────────────────────────────── */}
        <div className="space-y-4 pb-6 border-b border-white/[0.08]">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-zinc-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span>{exam.shortTitle} 2026 Official Resource</span>
          </div>

          <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight capitalize">
            {tab === "syllabus" && `${exam.shortTitle} 2026 Syllabus & Chapter Weightage`}
            {tab === "exam-pattern" && `${exam.shortTitle} 2026 Exam Pattern & Marking Scheme`}
            {tab === "previous-year-papers" && `${exam.shortTitle} Official Previous Year Papers with Solutions`}
            {tab === "cut-off" && `${exam.shortTitle} Cut Off 2026: Expected & Category Trends`}
            {tab === "admit-card" && `${exam.shortTitle} 2026 Admit Card & Hall Ticket Download`}
            {tab === "eligibility" && `${exam.shortTitle} Eligibility Criteria 2026 (Age, Qualification)`}
            {tab === "salary" && `${exam.shortTitle} Salary 2026: 7th Pay Commission Scale & Perks`}
            {tab === "selection-process" && `${exam.shortTitle} Selection Process 2026 (All Stages)`}
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 max-w-3xl leading-relaxed">
            {tab === "syllabus" && `Comprehensive subject breakdown across ${totalChapters} chapters calibrated strictly against rationalized NCERT 2026 guidelines.`}
            {tab === "exam-pattern" && `Official examination format, section-wise timing, total marks, and negative marking rules for authentic CBT test-taking.`}
            {tab === "previous-year-papers" && `Verified archive of shift-wise question papers. Practice under genuine exam conditions with live timer and AI diagnostics.`}
            {tab === "cut-off" && `Category-wise qualifying benchmarks (UR, OBC, SC, ST, EWS) based on historical applicant data and difficulty normalization.`}
            {tab === "admit-card" && `Official release status, direct hall ticket download instructions, and mandatory test center documentation checklist.`}
            {tab === "eligibility" && `Complete eligibility guidelines including educational qualifications, age limits, and statutory category relaxations.`}
            {tab === "salary" && `Pay scale details, basic pay, allowances (DA, HRA, TA), and estimated in-hand monthly salary under 7th CPC guidelines.`}
            {tab === "selection-process" && `Step-by-step roadmap from initial screening to final merit list and appointment order.`}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={libraryUrl}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-white text-black hover:bg-zinc-200 text-xs sm:text-sm font-semibold rounded-full shadow-xs transition-all active:scale-[0.98]"
            >
              <span>Practice {exam.shortTitle} Mocks</span>
              <ArrowRight className="w-4 h-4 text-black" />
            </Link>
            <Link
              href={`/exams/${exam.slug}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5 rotate-180" />
              <span>Back to Overview</span>
            </Link>
          </div>
        </div>

        {/* ── 2. TAB SPECIFIC DATA RENDERING ────────────────────────────── */}

        {/* TAB A: SYLLABUS */}
        {tab === "syllabus" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <span>Chapter-Wise Syllabus Breakdown ({totalChapters} Modules)</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">{subjects.length} Subjects</span>
            </div>

            <div className="space-y-6">
              {subjects.map((sub) => (
                <div key={sub.id} className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <h3 className="text-base font-bold text-white">{sub.name}</h3>
                    <span className="text-xs font-mono text-zinc-400 px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08]">
                      {sub.chapters.length} Chapters
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                    {sub.chapters.map((chap, idx) => (
                      <div key={chap.id} className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-xs">
                        <span className="text-zinc-300 font-medium truncate pr-2">
                          <span className="text-zinc-500 font-mono mr-1.5">{idx + 1}.</span>
                          {chap.name}
                        </span>
                        {chap.status === "REDUCED" && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 shrink-0">
                            Reduced
                          </span>
                        )}
                        {chap.status === "REMOVED" && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 shrink-0">
                            Removed
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB B: EXAM PATTERN */}
        {tab === "exam-pattern" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-cyan-400" />
                <span>Standard Examination Architecture & Scoring Scheme</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">Official Blueprint</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Test Medium</span>
                <p className="text-lg font-bold text-white">Computer-Based Test (CBT)</p>
                <p className="text-xs text-zinc-400">Available in English, Hindi, and approved regional languages.</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Negative Marking</span>
                <p className="text-lg font-bold text-amber-400">Standard Penalty Applied</p>
                <p className="text-xs text-zinc-400">0.25 to 0.50 marks deducted for each incorrect MCQ attempt.</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Question Types</span>
                <p className="text-lg font-bold text-emerald-400">Objective MCQs</p>
                <p className="text-xs text-zinc-400">Single correct option format with verified numerical accuracy.</p>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-zinc-400">Sectional Distribution</h3>
              <div className="divide-y divide-white/[0.06]">
                {subjects.map((sub, idx) => (
                  <div key={sub.id} className="py-3.5 flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-zinc-200">
                      Section {idx + 1}: {sub.name}
                    </span>
                    <span className="font-mono text-zinc-400">
                      Standard Sectional Weightage
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB C: PREVIOUS YEAR PAPERS */}
        {tab === "previous-year-papers" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                <span>Verified Shift Papers ({dbShiftPapers.length > 0 ? dbShiftPapers.length : "Official Archive"})</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">2002–2026 Continuous Coverage</span>
            </div>

            {dbShiftPapers.length > 0 ? (
              <div className="bg-[#12131A] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                {dbShiftPapers.slice(0, 50).map((paper, idx) => {
                  const paperUrl = `/exam?type=full&year=${paper.year}&shift=${encodeURIComponent(paper.shift)}`;
                  return (
                    <div key={idx} className="p-4 sm:p-5 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            {paper.year}
                          </span>
                          <h3 className="text-sm font-bold text-white">
                            {paper.shift}
                          </h3>
                        </div>
                        <p className="text-xs text-zinc-500 font-mono">
                          {paper._count.id} Official Questions • NTA/TCS CBT Format
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <Link
                          href={paperUrl}
                          className="px-4 py-2 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold shadow-xs transition-all flex items-center gap-1.5"
                        >
                          <span>Solve Paper</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#12131A] border border-white/[0.08] text-center space-y-3">
                <FileText className="w-8 h-8 text-zinc-500 mx-auto" />
                <h3 className="text-base font-bold text-white">Full Shift Papers Available in Practice Library</h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Access every official shift question paper with question palette and timed review mode directly in the library.
                </p>
                <Link
                  href={libraryUrl}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black font-semibold text-xs hover:bg-zinc-200 shadow-xs transition-all"
                >
                  <span>Open Full Papers Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* TAB D: CUT OFF */}
        {tab === "cut-off" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-400" />
                <span>Category-Wise Benchmark & Qualifying Cut-Offs</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">Normalization Adjusted</span>
            </div>

            <div className="bg-[#12131A] border border-white/[0.08] rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white/[0.02] border-b border-white/[0.08] font-mono text-zinc-400">
                  <tr>
                    <th className="py-3 px-4 sm:px-6">Category</th>
                    <th className="py-3 px-4 sm:px-6">Minimum Qualifying %</th>
                    <th className="py-3 px-4 sm:px-6">Expected Cut-Off Range</th>
                    <th className="py-3 px-4 sm:px-6">Competitive Band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                  <tr>
                    <td className="py-3.5 px-4 sm:px-6 font-bold text-white">General (UR)</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono">35% – 40%</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-emerald-400 font-bold">Top 15% Score</td>
                    <td className="py-3.5 px-4 sm:px-6"><span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-mono">Very High</span></td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 sm:px-6 font-bold text-white">OBC (Non-Creamy)</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono">30% – 35%</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-emerald-400">Top 20% Score</td>
                    <td className="py-3.5 px-4 sm:px-6"><span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-mono">High</span></td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 sm:px-6 font-bold text-white">EWS</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono">30% – 35%</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-emerald-400">Top 22% Score</td>
                    <td className="py-3.5 px-4 sm:px-6"><span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-mono">High</span></td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 sm:px-6 font-bold text-white">Scheduled Caste (SC)</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono">25% – 30%</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-amber-400">Top 35% Score</td>
                    <td className="py-3.5 px-4 sm:px-6"><span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono">Moderate</span></td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 sm:px-6 font-bold text-white">Scheduled Tribe (ST)</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono">25% – 30%</td>
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-amber-400">Top 40% Score</td>
                    <td className="py-3.5 px-4 sm:px-6"><span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono">Moderate</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB E: ADMIT CARD */}
        {tab === "admit-card" && (
          <div className="space-y-8">
            <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">Hall Ticket Release Status</span>
                <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold font-mono">
                  {exam.admitCardReleased ? "Live for Download" : "Official Release Expected Soon"}
                </span>
              </div>
              <p className="text-sm text-zinc-300">
                {exam.admitCardReleaseDate || "Admit cards are issued by the official conducting authority 7 to 10 days before the first day of the exam."}
              </p>
              {exam.admitCardDownloadUrl && (
                <a
                  href={exam.admitCardDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-black font-semibold text-xs hover:bg-zinc-200 shadow-xs transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Official Hall Ticket</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Steps to Download Admit Card</span>
                </h3>
                <ol className="list-decimal list-inside space-y-2 text-xs text-zinc-400 leading-relaxed">
                  <li>Visit the official website: <span className="text-zinc-200">{exam.officialWebsiteUrl || "Official authority portal"}</span>.</li>
                  <li>Click on the &apos;Admit Card / Hall Ticket 2026&apos; notification.</li>
                  <li>Enter your Registration ID / Application Number and Date of Birth.</li>
                  <li>Verify all candidate details including exam venue and shift time.</li>
                  <li>Download and save the PDF; print at least 2 physical copies.</li>
                </ol>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span>Mandatory Documents at Test Center</span>
                </h3>
                <ul className="space-y-2 text-xs text-zinc-400">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                    <span>Printed Admit Card in clear legibility</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                    <span>Original Photo ID (Aadhaar, Voter ID, Passport, PAN)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                    <span>2 Passport-size color photographs</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                    <span>Transparent ballpoint pen</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB F: ELIGIBILITY */}
        {tab === "eligibility" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-400" />
                <span>Eligibility Criteria, Age Bracket & Qualifications</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">2026 Notification Rules</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Age Limit</span>
                <p className="text-lg font-bold text-white">18 to 32 Years</p>
                <p className="text-xs text-zinc-400">Age calculated as of the official cut-off date specified in circular.</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Educational Standard</span>
                <p className="text-lg font-bold text-white">Bachelor&apos;s / 12th Pass</p>
                <p className="text-xs text-zinc-400">From any recognized Indian university or board of education.</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Nationality</span>
                <p className="text-lg font-bold text-white">Citizen of India</p>
                <p className="text-xs text-zinc-400">Or subject of Nepal/Bhutan with eligible certificate.</p>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-zinc-400">Category-Wise Age Relaxations</h3>
              <div className="divide-y divide-white/[0.06] text-xs sm:text-sm">
                <div className="py-2.5 flex justify-between"><span>SC / ST Candidates</span><span className="font-mono text-emerald-400 font-bold">+5 Years</span></div>
                <div className="py-2.5 flex justify-between"><span>OBC (Non-Creamy Layer)</span><span className="font-mono text-emerald-400 font-bold">+3 Years</span></div>
                <div className="py-2.5 flex justify-between"><span>PwD (General / EWS)</span><span className="font-mono text-emerald-400 font-bold">+10 Years</span></div>
                <div className="py-2.5 flex justify-between"><span>Ex-Servicemen (ESM)</span><span className="font-mono text-emerald-400 font-bold">3 Years after deduction of military service</span></div>
              </div>
            </div>
          </div>
        )}

        {/* TAB G: SALARY */}
        {tab === "salary" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                <span>7th Central Pay Commission (CPC) Pay Scale & Monthly In-Hand</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">Government Pay Matrix</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Pay Matrix Level</span>
                <p className="text-xl font-bold text-white font-mono">Level 4 to Level 8</p>
                <p className="text-xs text-zinc-400">Under official 7th CPC central government pay rules.</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Gross Monthly Pay</span>
                <p className="text-xl font-bold text-emerald-400 font-mono">₹45,000 – ₹85,000</p>
                <p className="text-xs text-zinc-400">Varies based on city classification (X, Y, Z category).</p>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Net In-Hand Salary</span>
                <p className="text-xl font-bold text-cyan-400 font-mono">₹38,000 – ₹74,000</p>
                <p className="text-xs text-zinc-400">After statutory NPS, CGHS, and CGEGIS deductions.</p>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-zinc-400">Additional Perks & Allowances</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-300">
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">• Dearness Allowance (DA) indexed to inflation</div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">• House Rent Allowance (HRA up to 27%)</div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">• Central Government Health Scheme (CGHS)</div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">• Transport Allowance (TA) and travel concessions</div>
              </div>
            </div>
          </div>
        )}

        {/* TAB H: SELECTION PROCESS */}
        {tab === "selection-process" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowRight className="w-5 h-5 text-purple-400" />
                <span>Step-by-Step Recruitment Funnel</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">All Stages</span>
            </div>

            <div className="space-y-4">
              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-white text-black font-bold flex items-center justify-center shrink-0 font-mono text-xs shadow-xs">
                  01
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Stage 1: Preliminary / Tier-1 Screening Examination</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Computer-Based Test assessing core aptitude across Quantitative Abilities, Reasoning, English, and General Awareness. Acts as qualifying hurdle for mains.
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-white text-black font-bold flex items-center justify-center shrink-0 font-mono text-xs shadow-xs">
                  02
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Stage 2: Mains / Tier-2 Advanced Examination</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Decisive merit determination stage. Evaluates advanced problem solving, sectional speed, and specialized knowledge depending on post.
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-white text-black font-bold flex items-center justify-center shrink-0 font-mono text-xs shadow-xs">
                  03
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Stage 3: Skill Test / Typing / Physical Test</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Qualifying assessment including Data Entry Speed Test (DEST), computer proficiency, or physical endurance tests for uniformed cadres.
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#12131A] border border-white/[0.08] flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-white text-black font-bold flex items-center justify-center shrink-0 font-mono text-xs shadow-xs">
                  04
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Stage 4: Document Verification & Medical Exam</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Scrutiny of original certificates, category credentials, and official fitness certification prior to formal letter of appointment.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 3. BOTTOM CALL TO ACTION ───────────────────────────────────── */}
        <div className="p-8 sm:p-12 rounded-3xl bg-[#12131A] border border-white/[0.08] text-center space-y-4 shadow-sm">
          <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-widest font-semibold">
            Zero Ads • Real NTA & TCS Simulation
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Start Free Practice for {exam.shortTitle} 2026
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
            Solve official previous year questions with instant step derivations, timing metrics, and mistake notebooks.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={libraryUrl}
              className="w-full sm:w-auto px-7 py-3 rounded-full bg-white text-black hover:bg-zinc-200 font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98]"
            >
              Open {exam.shortTitle} Library
            </Link>
            <Link
              href="/onboarding"
              className="w-full sm:w-auto px-7 py-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/[0.08] font-medium text-xs sm:text-sm transition-all active:scale-[0.98]"
            >
              Take Calibration Diagnostic
            </Link>
          </div>
        </div>

      </main>
    </div>
  );
}
