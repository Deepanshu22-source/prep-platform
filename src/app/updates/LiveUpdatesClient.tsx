"use client";

// ============================================================================
// FILE: src/app/updates/LiveUpdatesClient.tsx
// PURPOSE: Interactive client filtering, bilingual toggles, and live search
//          for the student-facing exam notifications timeline.
// ============================================================================

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  ExternalLink,
  ShieldCheck,
  Languages,
  Filter,
  Clock,
  ArrowRight,
  Zap,
  Send,
  Share2,
  MessageCircle
} from "lucide-react";
import { ExamUpdate } from "@prisma/client";
import { createClient } from "@/utils/supabase/client";
import {
  REALTIME_EXAM_ALERTS_CHANNEL,
  REALTIME_EXAM_EVENT,
  RealtimeExamAlertPayload
} from "@/lib/sentinel/realtime-types";
import CutoffTableWidget from "@/components/CutoffTableWidget";
import SyllabusDiffWidget from "@/components/SyllabusDiffWidget";
import RollNumberCheckWidget from "@/components/RollNumberCheckWidget";
import { getWhatsAppShareUrl } from "@/lib/sentinel/whatsapp-formatter";

interface LiveUpdatesClientProps {
  initialNotices: ExamUpdate[];
}

const CATEGORIES = [
  "All Categories",
  "Defence Exams",
  "Staff Selection Commission (SSC)",
  "Railways (RRB)",
  "Banking & Insurance",
  "Engineering Entrance",
  "Medical Entrance",
  "Civil Services (UPSC & State)",
  "School Boards"
];

const UPDATE_TYPES = [
  { label: "All Updates", value: "ALL" },
  { label: "Results", value: "RESULT" },
  { label: "Admit Cards", value: "ADMIT_CARD" },
  { label: "Exam Dates", value: "EXAM_DATE" },
  { label: "Answer Keys", value: "ANSWER_KEY" },
  { label: "Applications", value: "APPLICATION_FORM" },
];

export default function LiveUpdatesClient({
  initialNotices
}: LiveUpdatesClientProps) {
  const [notices, setNotices] = useState<ExamUpdate[]>(initialNotices);
  const [livePendingNotice, setLivePendingNotice] = useState<ExamUpdate | null>(null);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedType, setSelectedType] = useState("ALL");
  const [userGoalName, setUserGoalName] = useState<string | null>(null);
  const [hindiToggledMap, setHindiToggledMap] = useState<Record<string, boolean>>({});

  // Detect active goal or category from URL or localStorage to provide goal-scoped feed
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get("category");
      if (catParam) {
        const decoded = decodeURIComponent(catParam);
        const matched = CATEGORIES.find(
          (c) =>
            c.toLowerCase() === decoded.toLowerCase() ||
            decoded.toLowerCase().includes(c.toLowerCase()) ||
            c.toLowerCase().includes(decoded.toLowerCase())
        );
        if (matched) {
          setSelectedCategory(matched);
          return;
        }
      }

      // Check user's saved goal from localStorage
      const savedGoal = localStorage.getItem("targetExam");
      if (savedGoal) {
        const raw = savedGoal.toLowerCase();
        let matchedCategory = "";
        if (raw.includes("ssc") || raw.includes("cgl") || raw.includes("chsl") || raw.includes("mts") || raw.includes("gd")) {
          matchedCategory = "Staff Selection Commission (SSC)";
        } else if (raw.includes("rrb") || raw.includes("railway") || raw.includes("ntpc") || raw.includes("alp") || raw.includes("group d")) {
          matchedCategory = "Railways (RRB)";
        } else if (raw.includes("neet") || raw.includes("medical")) {
          matchedCategory = "Medical Entrance";
        } else if (raw.includes("jee") || raw.includes("engineering") || raw.includes("bitsat")) {
          matchedCategory = "Engineering Entrance";
        } else if (raw.includes("bank") || raw.includes("ibps") || raw.includes("sbi")) {
          matchedCategory = "Banking & Insurance";
        } else if (raw.includes("cbse") || raw.includes("board") || raw.includes("10th") || raw.includes("12th")) {
          matchedCategory = "School Boards";
        } else if (raw.includes("nda") || raw.includes("cds") || raw.includes("defence")) {
          matchedCategory = "Defence Exams";
        } else if (raw.includes("upsc") || raw.includes("civil")) {
          matchedCategory = "Civil Services (UPSC & State)";
        }

        if (matchedCategory) {
          setSelectedCategory(matchedCategory);
          setUserGoalName(savedGoal);
        }
      }
    }
  }, []);

  // Subscribe to real-time exam announcements over WebSockets
  useEffect(() => {
    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch {
      return;
    }

    const channel = supabase.channel(`feed-${REALTIME_EXAM_ALERTS_CHANNEL}`);

    channel.on(
      "broadcast",
      { event: REALTIME_EXAM_EVENT },
      (message: { payload: RealtimeExamAlertPayload }) => {
        if (!message?.payload?.id) return;
        const payload = message.payload;

        setNotices((current) => {
          if (current.some((n) => n.id === payload.id)) return current;
          const newRecord: ExamUpdate = {
            id: payload.id,
            examName: payload.examName,
            title: payload.title,
            category: payload.category,
            updateType: payload.updateType,
            importance: payload.importance,
            summaryEn: payload.summaryEn,
            summaryHi: payload.summaryHi || null,
            officialUrl: payload.officialUrl || "",
            cloudMirrorUrl: payload.cdnMirrorUrl || null,
            sourcePortal: payload.sourcePortal || "gov.in",
            rawTitle: payload.title,
            pdfText: null,
            pdfPageCount: 1,
            isScannedPdf: false,
            pdfInspectionMethod: null,
            pdfMetadata: payload.cdnMirrorUrl ? { cdnMirror: { publicUrl: payload.cdnMirrorUrl } } : {},
            status: "PUBLISHED",
            publishedAt: new Date(payload.publishedAt),
            detectedAt: new Date(payload.publishedAt),
            createdAt: new Date(payload.publishedAt),
            updatedAt: new Date(payload.publishedAt),
            approvedBy: "realtime:broadcast",
            detectionSlaMs: 500,
            examPhaseId: null
          };
          setLivePendingNotice(newRecord);
          return current;
        });
      }
    );

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => {});
    };
  }, []);

  const toggleHindi = (id: string) => {
    setHindiToggledMap((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Filter notices
  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      // Category filter
      if (selectedCategory !== "All Categories" && n.category !== selectedCategory) {
        return false;
      }

      // Type filter
      if (selectedType !== "ALL" && n.updateType !== selectedType) {
        return false;
      }

      // Search keyword filter
      if (search.trim()) {
        const query = search.toLowerCase();
        const inTitle = n.title.toLowerCase().includes(query);
        const inExam = n.examName.toLowerCase().includes(query);
        const inSummary = n.summaryEn.toLowerCase().includes(query);
        const inHindi = n.summaryHi ? n.summaryHi.toLowerCase().includes(query) : false;
        if (!inTitle && !inExam && !inSummary && !inHindi) {
          return false;
        }
      }

      return true;
    });
  }, [notices, selectedCategory, selectedType, search]);

  const formatRelativeTime = (dateInput: Date | string | null) => {
    if (!dateInput) return "Recently";
    const date = new Date(dateInput);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    return date.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
  };

  const getTypeStyle = (type: string) => {
    switch (type) {
      case "RESULT":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
      case "ADMIT_CARD":
        return "bg-blue-500/10 text-blue-400 border-blue-500/30";
      case "EXAM_DATE":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "ANSWER_KEY":
        return "bg-purple-500/10 text-purple-400 border-purple-500/30";
      case "APPLICATION_FORM":
        return "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
      default:
        return "bg-zinc-800 text-zinc-300 border-zinc-700";
    }
  };

  const getImportanceBadge = (importance: string) => {
    switch (importance) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] font-mono font-bold uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            Critical
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold uppercase">
            High Priority
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-8">
      
      {/* 0. TELEGRAM & WHATSAPP STUDENT BROADCAST RING BANNER */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-950/40 via-emerald-950/20 to-zinc-900/90 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0 text-blue-400">
            <Send className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white tracking-tight">Official Exam Broadcast Ring</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold border border-emerald-500/30">
                0-Sec Push Alerts
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Get immediate push alerts for admit cards, answer keys, cutoff marks &amp; merit lists directly on Telegram &amp; WhatsApp.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://t.me/PrepPlatformAlerts"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-lg shadow-blue-600/20 hover:scale-[1.02]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram Channel</span>
          </a>
          <a
            href="https://whatsapp.com/channel/0029Vb1uPrepPlatform"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-600/20 hover:scale-[1.02]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Channel</span>
          </a>
        </div>
      </div>

      {/* Unified Alert Preferences CTA -> /settings?tab=alerts */}
      <div className="p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              Instant Lockscreen &amp; Email Alerts for Admit Cards &amp; Results
            </p>
            <p className="text-[11px] text-zinc-400 truncate">
              Choose exact exams and notification types in one place without affecting your study goal.
            </p>
          </div>
        </div>
        <Link
          href="/settings?tab=alerts"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-colors shrink-0"
        >
          <span>Manage Alert Preferences</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 1. SEARCH & FILTERS BAR */}
      <div className="space-y-4">
        
        {/* Search input */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by exam name (e.g. UPSC NDA, SSC CHSL, JEE Main, Admit Card)..."
            className="w-full pl-11 pr-4 py-3 bg-zinc-900/80 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-700 focus:ring-1 focus:ring-zinc-700 transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-zinc-300"
            >
              Clear
            </button>
          )}
        </div>

        {/* Update Type Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {UPDATE_TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => setSelectedType(t.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                selectedType === t.value
                  ? "bg-white text-black shadow-sm"
                  : "bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800/80"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none text-xs">
          <Filter className="w-3.5 h-3.5 text-zinc-500 shrink-0 mr-1" />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? "bg-zinc-800 text-white border border-zinc-700"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Goal Indicator Pill if pre-filtered */}
        {userGoalName && selectedCategory !== "All Categories" && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">
                Pre-filtered for your target goal: <strong className="font-semibold">{userGoalName}</strong> ({selectedCategory})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCategory("All Categories")}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
            >
              Show All Exams
            </button>
          </div>
        )}

      </div>

      {/* 2. RESULTS METRIC HEADER */}
      <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-900 pb-3">
        <span>
          Showing <strong className="text-white">{filteredNotices.length}</strong> official notification
          {filteredNotices.length === 1 ? "" : "s"}
        </span>
        <span className="flex items-center gap-1 text-zinc-500">
          <Clock className="w-3 h-3" /> Auto-sync enabled
        </span>
      </div>

      {/* Real-time Breaking Notice Banner */}
      {livePendingNotice && (
        <button
          onClick={() => {
            setNotices((prev) => [livePendingNotice, ...prev.filter((n) => n.id !== livePendingNotice.id)]);
            setLivePendingNotice(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="w-full my-3 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-xl hover:shadow-emerald-500/20 active:scale-[0.99] transition-all flex items-center justify-between gap-3 border border-emerald-400/40 animate-pulse"
        >
          <div className="flex items-center gap-2.5 truncate">
            <span className="p-1 rounded-lg bg-black/30">
              <Zap className="w-4 h-4 fill-emerald-300 text-emerald-300" />
            </span>
            <span className="truncate">
              ⚡ Breaking: <strong className="text-emerald-100">{livePendingNotice.title}</strong>
            </span>
          </div>
          <span className="text-xs bg-black/40 px-3 py-1 rounded-full font-semibold shrink-0">
            Click to Show ↑
          </span>
        </button>
      )}

      {/* 3. NOTICE CARDS LIST */}
      {filteredNotices.length === 0 ? (
        <div className="text-center py-20 bg-zinc-950 border border-zinc-900 rounded-2xl p-8">
          <ShieldCheck className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-white">No notifications match your filter</h3>
          <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
            Try adjusting your search query or selecting &quot;All Categories&quot; to see available notices.
          </p>
          <button
            onClick={() => {
              setSearch("");
              setSelectedCategory("All Categories");
              setSelectedType("ALL");
            }}
            className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNotices.map((notice) => {
            const isHindi = Boolean(hindiToggledMap[notice.id]);
            const hasHindi = Boolean(notice.summaryHi);

            return (
              <article
                key={notice.id}
                className="group relative bg-zinc-950 hover:bg-zinc-900/60 border border-zinc-900 hover:border-zinc-800 rounded-2xl p-5 sm:p-6 transition-all duration-200 shadow-sm"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Source Authority Badge */}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-400">
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      {notice.sourcePortal}
                    </span>

                    {/* Category */}
                    <span className="text-[11px] font-semibold text-zinc-400">
                      {notice.category}
                    </span>

                    {/* Update Type */}
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${getTypeStyle(
                        notice.updateType
                      )}`}
                    >
                      {notice.updateType.replace("_", " ")}
                    </span>

                    {/* Importance */}
                    {getImportanceBadge(notice.importance)}

                    {/* Anti-404 CDN Mirror Badge */}
                    {notice.cloudMirrorUrl && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 text-[10px] font-mono border border-emerald-500/30 font-semibold">
                        <Zap className="w-2.5 h-2.5 fill-current" />
                        <span>Cloud Mirror Active</span>
                      </span>
                    )}
                  </div>

                  {/* Relative Time */}
                  <span className="text-[11px] text-zinc-500 font-mono">
                    {formatRelativeTime(notice.publishedAt || notice.detectedAt)}
                  </span>
                </div>

                {/* Headline */}
                <h2 className="text-lg sm:text-xl font-bold text-white group-hover:text-blue-300 transition-colors tracking-tight leading-snug">
                  {notice.title}
                </h2>

                {/* Exam Name Subhead */}
                <p className="text-xs text-zinc-400 mt-1 font-medium">
                  Official Notification for <span className="text-zinc-200">{notice.examName}</span>
                </p>

                {/* Summary Box */}
                <div className="mt-4 p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/60 relative">
                  <p className={`text-sm leading-relaxed ${isHindi ? "font-hindi text-zinc-100" : "text-zinc-300"}`}>
                    {isHindi && notice.summaryHi ? notice.summaryHi : notice.summaryEn}
                  </p>

                  {/* Bilingual Toggle Button */}
                  {hasHindi && (
                    <div className="mt-3 pt-2 border-t border-zinc-800/40 flex justify-end">
                      <button
                        onClick={() => toggleHindi(notice.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors font-medium"
                      >
                        <Languages className="w-3.5 h-3.5" />
                        <span>{isHindi ? "Read in English" : "हिंदी में पढ़ें (Devanagari)"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Cutoff Table Widget (Phase 2.2) */}
                {(() => {
                  const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
                    ? (notice.pdfMetadata as Record<string, unknown>)
                    : null;
                  const cutoffs = meta?.cutoffs;
                  return cutoffs ? (
                    <CutoffTableWidget cutoffs={cutoffs as Record<string, unknown>} variant="dark" />
                  ) : null;
                })()}

                {/* Syllabus Difference Widget (Phase 2.3) */}
                {(() => {
                  const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
                    ? (notice.pdfMetadata as Record<string, unknown>)
                    : null;
                  const syllabusDiff = meta?.syllabusDiff;
                  return syllabusDiff ? (
                    <SyllabusDiffWidget diff={syllabusDiff as Record<string, unknown>} variant="dark" />
                  ) : null;
                })()}

                {/* Instant Roll Number Qualification Finder Widget (Phase 3.3) */}
                {notice.updateType === "RESULT" && (
                  <RollNumberCheckWidget
                    updateId={notice.id}
                    examName={notice.examName}
                    totalShortlisted={(() => {
                      const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
                        ? (notice.pdfMetadata as Record<string, unknown>)
                        : null;
                      const rollData = meta?.rollNumbers as Record<string, unknown> | undefined;
                      const cutoffs = meta?.cutoffs as Record<string, unknown> | undefined;
                      return (rollData?.totalCount as number) || (cutoffs?.totalCandidatesShortlisted as number) || undefined;
                    })()}
                    variant="dark"
                  />
                )}

                {/* Card Actions */}
                <div className="mt-5 pt-4 border-t border-zinc-900 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Fast Cloud Mirror Download Button (Anti-404) */}
                    {notice.cloudMirrorUrl && (
                      <a
                        href={notice.cloudMirrorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold transition-all shadow-sm shadow-emerald-500/20"
                        title="High-speed Supabase CDN download (Zero 404s)"
                      >
                        <Zap className="w-3.5 h-3.5 fill-current" />
                        <span>⚡ Fast Cloud Mirror</span>
                      </a>
                    )}

                    {/* Official Government Portal Link */}
                    {notice.officialUrl && (
                      <a
                        href={notice.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all ${
                          notice.cloudMirrorUrl
                            ? "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800/80 font-medium"
                            : "bg-white text-black font-bold hover:bg-zinc-200 shadow-sm"
                        }`}
                        title="Direct link to official government portal notice"
                      >
                        <span>{notice.cloudMirrorUrl ? "🏛️ Official Govt Portal" : "Download Official PDF"}</span>
                        <ExternalLink className="w-3 h-3 text-zinc-400" />
                      </a>
                    )}

                    {/* 1-Tap WhatsApp Share Button */}
                    <a
                      href={getWhatsAppShareUrl(notice)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-700/50 text-xs font-semibold transition-all hover:scale-[1.02]"
                      title="Forward notice & cutoffs to WhatsApp study groups"
                    >
                      <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>WhatsApp</span>
                    </a>

                    {/* 1-Tap Share to X (Twitter) Button */}
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                        `🚨 [OFFICIAL UPDATE] ${notice.examName}: ${notice.title}\n\nDetails on PrepPlatform:\nhttps://prepplatform.in/updates\n\n#${notice.examName.replace(/[^a-zA-Z0-9]/g, "")} #ExamAlert #PrepPlatform`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-semibold transition-all hover:scale-[1.02]"
                      title="Post breaking notice to X (Twitter)"
                    >
                      <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                      </svg>
                      <span>Share on X</span>
                    </a>
                  </div>

                  {notice.examPhaseId && (
                    <Link
                      href="/mock-test"
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors"
                    >
                      <span>Practice {notice.examName} PYQs</span>
                      <ArrowRight className="w-3 h-3 text-zinc-500" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
