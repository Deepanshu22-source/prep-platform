// ============================================================================
// FILE: src/app/updates/[id]/check/page.tsx
// PURPOSE: Dedicated Mobile Webview Page for 1-Tap Roll Number Qualification Search.
//          Opened directly from Telegram & WhatsApp buttons without downloading
//          the massive 1,500-page official result PDF.
// ============================================================================

import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ArrowLeft, ShieldCheck, Zap, ExternalLink } from "lucide-react";
import RollNumberCheckWidget from "@/components/RollNumberCheckWidget";
import CutoffTableWidget from "@/components/CutoffTableWidget";
import {
  generateRollCheckAppSchema,
  generateRollCheckBreadcrumbSchema,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ roll?: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  const update = await prisma.examUpdate.findFirst({
    where: {
      id,
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    },
  });

  if (!update) return { title: "Check Roll Number Result | PrepPlatform" };

  return {
    title: `Check Roll Number - ${update.examName} Result | PrepPlatform`,
    description: `Instant online roll number search for ${update.title}. Check if you qualified without downloading a 200-page PDF.`
  };
}

export default async function CheckRollNumberPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { roll } = await searchParams;

  const update = await prisma.examUpdate.findFirst({
    where: {
      id,
      status: { in: ["PUBLISHED", "AUTO_PUBLISHED"] },
    },
  });

  if (!update) {
    notFound();
  }

  const origin = getCanonicalOrigin();
  const appSchema = generateRollCheckAppSchema(update, origin);
  const breadcrumbSchema = generateRollCheckBreadcrumbSchema(update, origin);

  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;

  const cutoffs = meta.cutoffs as Record<string, unknown> | undefined;
  const rollNumbersMeta = meta.rollNumbers as { totalRollNumbers?: number } | undefined;
  const totalQualified =
    (cutoffs?.totalCandidatesShortlisted as number) ||
    rollNumbersMeta?.totalRollNumbers ||
    undefined;

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-emerald-500/30 selection:text-emerald-200 py-10 px-4 sm:px-6">
      {/* Schema.org Injections */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(appSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Navigation & Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/updates"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors p-2 rounded-xl bg-zinc-900 border border-zinc-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Updates</span>
          </Link>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[11px] font-mono font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Official Result Desk
          </span>
        </div>

        {/* Notice Context Header */}
        <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-900 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-400">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              {update.sourcePortal}
            </span>
            <span className="text-[11px] font-semibold text-zinc-400">
              {update.category}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">
              Published: {update.publishedAt ? new Date(update.publishedAt).toLocaleDateString("en-IN") : "Recently"}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
            {update.title}
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            {update.summaryEn}
          </p>

          {/* Quick Action Badges */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-900">
            {update.cloudMirrorUrl && (
              <a
                href={update.cloudMirrorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30 hover:bg-emerald-500/30 transition-colors"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>Fast Cloud Mirror (PDF)</span>
              </a>
            )}

            <a
              href={
                !update.cloudMirrorUrl &&
                !update.pdfText &&
                (update.officialUrl || "").toLowerCase().endsWith(".pdf")
                  ? `https://${(update.sourcePortal || "ssc.gov.in")
                      .replace(/^https?:\/\//i, "")
                      .split("/")[0]
                      .trim()}`
                  : update.officialUrl
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-900 text-zinc-300 text-xs font-medium border border-zinc-800 hover:text-white transition-colors"
            >
              <span>Official Portal ({update.sourcePortal})</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* 1-Tap Roll Number Qualification Finder */}
        <RollNumberCheckWidget
          updateId={update.id}
          examName={update.examName}
          totalShortlisted={totalQualified}
          initialRollNumber={roll || ""}
          variant="dark"
        />

        {/* Category Cutoff Table if available */}
        {Boolean(cutoffs && cutoffs.hasCutoffData) && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-zinc-300 px-1">
              Category Cut-Off Marks
            </h3>
            <CutoffTableWidget cutoffs={cutoffs as Record<string, unknown>} variant="dark" />
          </div>
        )}

      </div>
    </div>
  );
}
