import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { after } from "next/server";
import { getLiveNotices } from "@/lib/sentinel/publisher";
import { runSentinelPipeline } from "@/lib/sentinel/pipeline";
import LiveUpdatesClient from "./LiveUpdatesClient";
import ThemeToggle from "@/components/ThemeToggle";
import {
  generateLiveFeedCollectionSchema,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";

const origin = getCanonicalOrigin();

export const metadata: Metadata = {
  title: "Live Exam Updates & Notifications 2026 | PrepPlatform Sentinel",
  description:
    "Real-time official circulars, admit cards, exam dates, answer keys, and results for UPSC, SSC, Railways, Banking, JEE, and NEET directly from government conducting bodies.",
  keywords: [
    "Sarkari Result",
    "UPSC Admit Card 2026",
    "SSC CGL Result 2026",
    "NDA Result 2026",
    "JEE Main Notifications",
    "Exam Date Sheet 2026"
  ],
  alternates: {
    canonical: `${origin}/updates`,
  },
  openGraph: {
    title: "Live Exam Updates & Notifications 2026 | PrepPlatform Sentinel",
    description:
      "Real-time official circulars, admit cards, exam dates, answer keys, and results directly from government conducting bodies.",
    url: `${origin}/updates`,
    type: "website",
    locale: "en_IN",
  },
};

// Revalidate this page on-demand or every 60 seconds
export const revalidate = 60;

export default async function LiveUpdatesPage() {
  const initialNotices = await getLiveNotices({ limit: 50 });

  // Non-blocking runtime .gov.in sweep on Vercel when inventory < 12 or > 4 hours old
  const newestMs = initialNotices[0]?.detectedAt
    ? new Date(initialNotices[0].detectedAt).getTime()
    : 0;
  if (
    process.env.VERCEL === "1" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    (initialNotices.length < 12 || Date.now() - newestMs > 4 * 3_600_000)
  ) {
    after(async () => {
      try {
        await runSentinelPipeline({
          maxItemsToClassify: 8,
          allowAutoPublish: true,
        });
      } catch {}
    });
  }
  const collectionSchema = generateLiveFeedCollectionSchema(initialNotices, origin);
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${origin}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Live Exam Radar",
        item: `${origin}/updates`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-black text-zinc-900 dark:text-white selection:bg-emerald-500/20 selection:text-emerald-800 dark:selection:text-emerald-300 font-sans transition-colors duration-150">
      {/* Schema.org Injections */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      {/* 1. NAVIGATION BAR */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center font-mono font-bold text-xs text-zinc-900 dark:text-white">
              PP
            </div>
            <span className="font-semibold tracking-tight text-zinc-900 dark:text-white text-sm">PrepPlatform</span>
            <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20">
              Live Radar
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <Link
              href="/dashboard"
              className="hidden sm:inline text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Dashboard
            </Link>
            <Link
              href="/library"
              className="hidden md:inline text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Question Bank
            </Link>
            <Link
              href="/library?tab=full"
              className="text-xs px-2.5 sm:px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-black font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors shadow-xs whitespace-nowrap"
            >
              <span className="sm:hidden">PYQ Mocks</span>
              <span className="hidden sm:inline">Take Mock Test</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-zinc-200/80 dark:border-zinc-900 bg-white dark:bg-gradient-to-b dark:from-zinc-950 dark:via-black dark:to-black py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono font-semibold mb-4 shadow-xs dark:shadow-none">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            Official Government Sentinel • Real-Time Broadcast
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 dark:text-white max-w-3xl leading-tight">
            Live Exam Notifications & Official Results
          </h1>
          <p className="mt-4 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
            Verified updates polled directly from UPSC, SSC, NTA, IBPS, and State Boards.
            Zero clickbait, direct official PDF downloads, and bilingual summaries.
          </p>
        </div>
      </section>

      {/* 3. INTERACTIVE CLIENT TIMELINE COMPONENT */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <LiveUpdatesClient initialNotices={initialNotices} />
      </main>

      {/* 4. FOOTER */}
      <footer className="border-t border-zinc-200/80 dark:border-zinc-900 py-10 mt-20 text-center text-xs text-zinc-500 dark:text-zinc-600">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} PrepPlatform Sentinel. Official notices attributed to respective conducting bodies.</p>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-zinc-700 dark:hover:text-zinc-400 transition-colors">Home</Link>
            <Link href="/updates" className="hover:text-zinc-700 dark:hover:text-zinc-400 transition-colors">Live Radar</Link>
            <Link href="/library" className="hover:text-zinc-700 dark:hover:text-zinc-400 transition-colors">PYQ Library</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
