import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { getLiveNotices } from "@/lib/sentinel/publisher";
import LiveUpdatesClient from "./LiveUpdatesClient";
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
    <div className="min-h-screen bg-black text-white selection:bg-zinc-800 selection:text-white font-sans">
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
      <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-xl border-b border-zinc-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center font-mono font-bold text-xs text-white">
              PP
            </div>
            <span className="font-semibold tracking-tight text-white text-sm">PrepPlatform</span>
            <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
              Live Radar
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs text-zinc-400 hover:text-white transition-colors"
            >
              Home
            </Link>
            <Link
              href="/library"
              className="text-xs text-zinc-400 hover:text-white transition-colors"
            >
              Question Bank
            </Link>
            <Link
              href="/mock-test"
              className="text-xs px-3 py-1.5 rounded-lg bg-white text-black font-semibold hover:bg-zinc-200 transition-colors"
            >
              Take Mock Test
            </Link>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-zinc-900 bg-gradient-to-b from-zinc-950 via-black to-black py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-mono font-semibold mb-4">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            Official Government Sentinel • Real-Time Broadcast
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white max-w-3xl leading-tight">
            Live Exam Notifications & Official Results
          </h1>
          <p className="mt-4 text-sm sm:text-base text-zinc-400 max-w-2xl leading-relaxed">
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
      <footer className="border-t border-zinc-900 py-10 mt-20 text-center text-xs text-zinc-600">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} PrepPlatform Sentinel. Official notices attributed to respective conducting bodies.</p>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-zinc-400 transition-colors">Home</Link>
            <Link href="/updates" className="hover:text-zinc-400 transition-colors">Live Radar</Link>
            <Link href="/library" className="hover:text-zinc-400 transition-colors">PYQ Library</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
