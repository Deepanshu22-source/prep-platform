// ============================================================================
// FILE: src/app/updates/[id]/page.tsx
// PURPOSE: Dedicated Canonical Landing Page for a Published Government Exam Notice.
//          Injects Schema.org NewsArticle, SpecialAnnouncement, and BreadcrumbList
//          JSON-LD rich snippets for Google Search, Google News, and Google Discover.
// ============================================================================

import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { findMatchingSeoLandingPage } from "@/lib/sentinel/seo-sync";
import {
  generateNoticeNewsArticleSchema,
  generateNoticeSpecialAnnouncementSchema,
  generateNoticeBreadcrumbSchema,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";
import RollNumberCheckWidget from "@/components/RollNumberCheckWidget";
import CutoffTableWidget from "@/components/CutoffTableWidget";
import VernacularNoticeCopilot from "@/components/VernacularNoticeCopilot";
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Share2,
  ShieldCheck,
  CheckCircle2,
  BookOpen,
  Send,
  Zap,
} from "lucide-react";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const update = await prisma.examUpdate.findFirst({
    where: {
      id,
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    },
  });

  if (!update) {
    return {
      title: "Notice Not Found | PrepPlatform Sentinel",
      description: "The requested official exam update could not be found.",
    };
  }

  const origin = getCanonicalOrigin();
  const canonicalUrl = `${origin}/updates/${update.id}`;
  const title = `${update.title} | PrepPlatform Live Sentinel`;
  const description =
    update.summaryEn.length > 160
      ? `${update.summaryEn.substring(0, 157)}...`
      : update.summaryEn;

  return {
    title,
    description,
    keywords: [
      update.examName,
      update.category,
      update.updateType,
      "Sarkari Result 2026",
      "Official Circular",
      "Govt Job Notification",
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "article",
      publishedTime: update.publishedAt?.toISOString(),
      modifiedTime: update.updatedAt.toISOString(),
      section: update.category,
      locale: "en_IN",
      siteName: "PrepPlatform",
      images: [
        {
          url: `${origin}/og-exam-notice.png`,
          width: 1200,
          height: 630,
          alt: update.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${origin}/og-exam-notice.png`],
    },
  };
}

// Revalidate notice pages on-demand or every 60 seconds
export const revalidate = 60;

export default async function NoticeDetailPage({ params }: PageProps) {
  const { id } = await params;
  const update = await prisma.examUpdate.findFirst({
    where: {
      id,
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    },
  });

  if (!update) {
    notFound();
  }

  const portalHost = (update.sourcePortal || "ssc.gov.in")
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .trim();
  const safeOfficialHref =
    !update.cloudMirrorUrl &&
    !update.pdfText &&
    (update.officialUrl || "").toLowerCase().endsWith(".pdf")
      ? `https://${portalHost}`
      : update.officialUrl || `https://${portalHost}`;

  const origin = getCanonicalOrigin();
  const canonicalUrl = `${origin}/updates/${update.id}`;
  const matchingSeoPage = await findMatchingSeoLandingPage(update);

  // Generate Google Schema.org Rich Snippets
  const newsArticleSchema = generateNoticeNewsArticleSchema(update, origin);
  const specialAnnouncementSchema = generateNoticeSpecialAnnouncementSchema(update, origin);
  const breadcrumbSchema = generateNoticeBreadcrumbSchema(update, origin);

  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;

  const cutoffs = meta.cutoffs as Record<string, unknown> | undefined;
  const isResult = update.updateType === "RESULT";
  const isAdmitCard = update.updateType === "ADMIT_CARD";

  // Share link URLs
  const shareText = encodeURIComponent(
    `🚨 *${update.title}*\n\n${update.summaryEn}\n\n⚡ Direct Link & Mirror: ${canonicalUrl}`
  );
  const whatsappShareUrl = `https://api.whatsapp.com/send?text=${shareText}`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    canonicalUrl
  )}&text=${encodeURIComponent(update.title)}`;
  const twitterShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `🚨 ${update.title}\n\nFast Link: ${canonicalUrl}\n\n#PrepPlatform #SarkariResult`
  )}`;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-zinc-800 selection:text-white font-sans antialiased pb-28">
      {/* 1. SCHEMA.ORG RICH SNIPPET INJECTIONS */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(newsArticleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(specialAnnouncementSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      {/* 2. TOP HEADER & BREADCRUMB */}
      <header className="sticky top-0 z-40 bg-black/80 backdrop-blur-xl border-b border-zinc-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between text-xs">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center space-x-2 text-zinc-400 font-medium overflow-hidden text-ellipsis whitespace-nowrap"
          >
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <span className="text-zinc-600">/</span>
            <Link href="/updates" className="hover:text-white transition-colors">
              Live Radar
            </Link>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-200 font-semibold truncate max-w-[200px] sm:max-w-xs">
              {update.examName}
            </span>
          </nav>

          <Link
            href="/updates"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            <span className="hidden sm:inline">Back to All Notices</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>
      </header>

      {/* 3. MAIN ARTICLE BODY */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 space-y-10">
        {/* ARTICLE HEADER / HERO */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Update Type Badge */}
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                isResult
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                  : isAdmitCard
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-blue-500/10 text-blue-400 border-blue-500/30"
              }`}
            >
              <Zap className="w-3 h-3" />
              {update.updateType.replace(/_/g, " ")}
            </span>

            {/* Conducting Authority Pill */}
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3 h-3 text-zinc-300" />
              {update.sourcePortal}
            </span>

            {/* Category Pill */}
            <span className="text-xs text-zinc-500 font-medium px-2 py-0.5">
              {update.category}
            </span>

            {/* Publication Timestamp */}
            <span className="text-xs text-zinc-500 font-mono flex items-center gap-1 ml-auto">
              <Calendar className="w-3 h-3" />
              {update.publishedAt
                ? (() => {
                    const d = new Date(update.publishedAt);
                    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                    return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
                  })()
                : "Live Update"}
            </span>
          </div>

          {/* Main Title */}
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
            {update.title}
          </h1>

          {/* English Summary Box */}
          <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950 border border-zinc-900 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              Official Summary & Key Takeaway
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed font-normal">
              {update.summaryEn}
            </p>
          </div>

          {/* Optional Hindi Bilingual Summary Card */}
          {update.summaryHi && (
            <div className="p-5 sm:p-6 rounded-2xl bg-zinc-950/70 border border-zinc-900/80 space-y-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400/80">
                🇮🇳 मुख्य सारांश (Hindi Summary)
              </span>
              <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                {update.summaryHi}
              </p>
            </div>
          )}

          {/* 13-Language Bharat Citizen Notice Copilot + Neural Audio Briefing */}
          <VernacularNoticeCopilot
            noticeId={update.id}
            title={update.title}
            examName={update.examName}
            updateType={update.updateType}
            sourcePortal={update.sourcePortal}
            summaryEn={update.summaryEn}
            summaryHi={update.summaryHi}
            pdfTextSnippet={update.pdfText ? update.pdfText.slice(0, 1800) : null}
          />

          {/* ACTION BUTTONS: DOWNLOAD & PORTAL */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {update.cloudMirrorUrl ? (
              <a
                href={update.cloudMirrorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-black hover:bg-zinc-200 text-sm font-semibold rounded-xl transition-all shadow-lg shadow-white/5"
              >
                <Download className="w-4 h-4" />
                <span>Download Official PDF (CDN Mirror)</span>
                {update.pdfPageCount && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800">
                    {update.pdfPageCount}p
                  </span>
                )}
              </a>
            ) : (
              <a
                href={safeOfficialHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-black hover:bg-zinc-200 text-sm font-semibold rounded-xl transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Visit Official Portal ({portalHost})</span>
              </a>
            )}

            {update.officialUrl && update.cloudMirrorUrl && (
              <a
                href={safeOfficialHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 hover:text-white transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-400" />
                <span>Official Govt Source Link</span>
                <ExternalLink className="w-3 h-3 text-zinc-500" />
              </a>
            )}

            <Link
              href={`/library?exam=${encodeURIComponent(update.examName)}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-all"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Practice {update.examName} PYQs</span>
            </Link>

            {/* Direct Roll Check CTA Button if Result */}
            {isResult && (
              <Link
                href={`/updates/${update.id}/check`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-all"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Check Roll Number Online</span>
              </Link>
            )}
          </div>
        </section>

        {/* 4. INSTANT ROLL NUMBER CHECKER (IF RESULT) */}
        {isResult && (
          <section className="space-y-4 pt-4 border-t border-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                Instant Roll Number Finder
              </h2>
              <span className="text-xs font-mono text-zinc-500">
                Sub-Second Verification
              </span>
            </div>
            <RollNumberCheckWidget
              updateId={update.id}
              examName={update.examName}
              variant="dark"
            />
          </section>
        )}

        {/* 5. STRUCTURED CUTOFF MARKS TABLE (IF EXTRACTED) */}
        {cutoffs && (
          <section className="space-y-4 pt-4 border-t border-zinc-900">
            <CutoffTableWidget
              cutoffs={cutoffs}
              variant="dark"
              title={`${update.examName} Official Cut-Off Marks`}
            />
          </section>
        )}

        {/* 6. SOCIAL SHARE BAR */}
        <section className="p-5 rounded-2xl bg-zinc-950 border border-zinc-900 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-zinc-400" />
              Share Notice with Study Groups
            </span>
            <span className="text-[11px] text-zinc-600 font-mono">1-Tap Fast Share</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 hover:bg-emerald-900/40 text-xs font-medium transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>

            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-950/40 border border-sky-800/50 text-sky-300 hover:bg-sky-900/40 text-xs font-medium transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Share on Telegram</span>
            </a>

            <a
              href={twitterShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition-colors"
            >
              <span>Share on X</span>
            </a>
          </div>
        </section>

        {/* 7. CROSS-LINK TO PROGRAMMATIC SEO HUB (IF MATCHED) */}
        {matchingSeoPage && (
          <section className="p-6 rounded-2xl bg-gradient-to-r from-zinc-950 via-zinc-900/60 to-zinc-950 border border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider block">
                Target Exam Hub
              </span>
              <h3 className="text-base font-bold text-white">
                Preparing for {matchingSeoPage.shortTitle} 2026?
              </h3>
              <p className="text-xs text-zinc-400">
                Access chapter-wise verified PYQs, mock tests with detailed speed analytics, and official syllabus breakdown.
              </p>
            </div>

            <Link
              href={`/exams/${matchingSeoPage.slug}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold transition-all shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>View Exam Portal</span>
            </Link>
          </section>
        )}
      </main>

      {/* 8. FOOTER */}
      <footer className="border-t border-zinc-900 py-10 mt-20 text-center text-xs text-zinc-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            © {new Date().getFullYear()} PrepPlatform Sentinel. Official notices are attributed
            to respective conducting authorities.
          </p>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-zinc-400 transition-colors">
              Home
            </Link>
            <Link href="/updates" className="hover:text-zinc-400 transition-colors">
              Live Radar
            </Link>
            <Link href="/library" className="hover:text-zinc-400 transition-colors">
              Question Bank
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
