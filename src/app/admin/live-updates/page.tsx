"use client";

// ============================================================================
// FILE: src/app/admin/live-updates/page.tsx
// PURPOSE: Executive Control Room for Live Exam Updates.
//          - Trigger on-demand Sentinel scans across government portals
//          - 1-Click web approval and discard queue
//          - Phase 2.1: PDF Deep Inspection & Gemini Vision OCR inspection
//          - Latency and SLA audit monitoring
// ============================================================================

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Radio,
  ArrowLeft,
  FileText,
  Sparkles,
  Search,
  X,
  Copy,
  Check,
  BarChart3,
  BookOpen,
  CloudCheck,
  Zap,
  CloudUpload,
  Send,
  MessageSquare,
  Share2,
  Globe,
  Server,
  Code2,
  Bell,
  BellRing,
  ChevronRight,
  Filter
} from "lucide-react";
import { ExamUpdate, Prisma } from "@prisma/client";
import CutoffTableWidget from "@/components/CutoffTableWidget";
import SyllabusDiffWidget from "@/components/SyllabusDiffWidget";
import SlaAnalyticsDashboard from "@/components/SlaAnalyticsDashboard";
import {
  generateNoticeSchemaBundle,
  serializeJsonLd,
  getCanonicalOrigin,
} from "@/lib/sentinel/schema-markup";
import { formatWebPushPayload } from "@/lib/sentinel/web-push-formatter";
import {
  getPendingUpdatesAction,
  getLiveUpdatesAction,
  approveUpdateAction,
  discardUpdateAction,
  triggerSentinelSweepAction,
  inspectUpdatePdfAction,
  extractUpdateCutoffsAction,
  generateSyllabusDiffAction,
  mirrorExamPdfAction,
  broadcastExamNoticeAction,
  previewBroadcastMessageAction,
  broadcastWhatsAppNoticeAction,
  previewWhatsAppMessageAction,
  broadcastTwitterAction,
  broadcastRedditAction,
  previewSocialPostAction,
  broadcastRealtimeAction,
  syncNoticeToSeoPageAction,
  getNoticeSeoSyncStatusAction,
  purgeNoticeEdgeCachesAction,
  getNoticeEdgePurgeStatusAction,
  dispatchWebPushAction,
  getNoticeWebPushStatusAction,
  getWebPushSubscriberCountAction
} from "@/actions/examUpdates";

const EXAM_STREAM_TABS = [
  { id: "ALL", label: "All Streams", icon: "🌐" },
  { id: "Engineering Entrance", label: "Engineering", icon: "⚙️" },
  { id: "Medical Entrance", label: "Medical (NEET)", icon: "🩺" },
  { id: "Staff Selection Commission (SSC)", label: "SSC", icon: "🏛️" },
  { id: "Railways (RRB)", label: "Railways", icon: "🚆" },
  { id: "Defence Exams", label: "Defence (NDA/CDS)", icon: "🛡️" },
  { id: "Civil Services (UPSC & State)", label: "Civil Services", icon: "📜" },
  { id: "School Boards", label: "School Boards", icon: "📚" },
  { id: "Banking & Insurance", label: "Banking", icon: "🏦" },
];

export default function AdminLiveUpdatesDesk() {
  const [activeTab, setActiveTab] = useState<"PENDING" | "PUBLISHED" | "SLA">("PENDING");
  const [pendingNotices, setPendingNotices] = useState<ExamUpdate[]>([]);
  const [liveNotices, setLiveNotices] = useState<ExamUpdate[]>([]);
  const [loading, setLoading] = useState(true);

  // Category and Search Filtering
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedExam, setSelectedExam] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<ExamUpdate | null>(null);
  const [copied, setCopied] = useState(false);
  const [dispatchingPushId, setDispatchingPushId] = useState<string | null>(null);
  const [pushSubscriberCount, setPushSubscriberCount] = useState<{ activeCount: number; totalCount: number } | null>(null);
  const [pushStatusData, setPushStatusData] = useState<{
    isBroadcasted: boolean;
    pushMeta?: {
      sentCount?: number;
      failedCount?: number;
      expiredCount?: number;
      totalSubscribers?: number;
      dispatchedAt?: string;
      isSimulated?: boolean;
    } | null;
  } | null>(null);

  // Compute category counts for the active tab
  const categoryCounts = useMemo(() => {
    const list = activeTab === "PENDING" ? pendingNotices : liveNotices;
    const counts: Record<string, number> = { ALL: list.length };
    for (const item of list) {
      if (item.category) {
        counts[item.category] = (counts[item.category] || 0) + 1;
      }
    }
    return counts;
  }, [activeTab, pendingNotices, liveNotices]);

  // Compute available exam names within the selected category
  const availableExamsInSelectedCategory = useMemo(() => {
    const list = activeTab === "PENDING" ? pendingNotices : liveNotices;
    const filtered = selectedCategory === "ALL"
      ? list
      : list.filter((n) => n.category === selectedCategory);

    const map: Record<string, number> = {};
    for (const item of filtered) {
      if (item.examName) {
        map[item.examName] = (map[item.examName] || 0) + 1;
      }
    }
    return Object.entries(map).map(([name, count]) => ({ name, count }));
  }, [activeTab, pendingNotices, liveNotices, selectedCategory]);

  // Filtered lists
  const filteredPendingNotices = useMemo(() => {
    return pendingNotices.filter((n) => {
      if (selectedCategory !== "ALL" && n.category !== selectedCategory) return false;
      if (selectedExam !== "ALL" && n.examName !== selectedExam) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.examName.toLowerCase().includes(q) ||
          (n.summaryEn && n.summaryEn.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [pendingNotices, selectedCategory, selectedExam, searchQuery]);

  const filteredLiveNotices = useMemo(() => {
    return liveNotices.filter((n) => {
      if (selectedCategory !== "ALL" && n.category !== selectedCategory) return false;
      if (selectedExam !== "ALL" && n.examName !== selectedExam) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.examName.toLowerCase().includes(q) ||
          (n.summaryEn && n.summaryEn.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [liveNotices, selectedCategory, selectedExam, searchQuery]);

  // Group notices by category stream for classified section display
  const groupedPendingByCategory = useMemo(() => {
    const groups: { category: string; icon: string; notices: ExamUpdate[] }[] = [];
    const map: Record<string, ExamUpdate[]> = {};

    for (const n of filteredPendingNotices) {
      const cat = n.category || "General / Uncategorized";
      if (!map[cat]) map[cat] = [];
      map[cat].push(n);
    }

    // Follow canonical stream tab ordering
    for (const tab of EXAM_STREAM_TABS) {
      if (tab.id !== "ALL" && map[tab.id] && map[tab.id].length > 0) {
        groups.push({ category: tab.id, icon: tab.icon, notices: map[tab.id] });
        delete map[tab.id];
      }
    }

    // Leftover categories
    for (const [cat, notices] of Object.entries(map)) {
      groups.push({ category: cat, icon: "📋", notices });
    }

    return groups;
  }, [filteredPendingNotices]);

  const groupedLiveByCategory = useMemo(() => {
    const groups: { category: string; icon: string; notices: ExamUpdate[] }[] = [];
    const map: Record<string, ExamUpdate[]> = {};

    for (const n of filteredLiveNotices) {
      const cat = n.category || "General / Uncategorized";
      if (!map[cat]) map[cat] = [];
      map[cat].push(n);
    }

    for (const tab of EXAM_STREAM_TABS) {
      if (tab.id !== "ALL" && map[tab.id] && map[tab.id].length > 0) {
        groups.push({ category: tab.id, icon: tab.icon, notices: map[tab.id] });
        delete map[tab.id];
      }
    }

    for (const [cat, notices] of Object.entries(map)) {
      groups.push({ category: cat, icon: "📋", notices });
    }

    return groups;
  }, [filteredLiveNotices]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getPendingUpdatesAction(),
      getLiveUpdatesAction({ limit: 50 }),
      getWebPushSubscriberCountAction()
    ]).then(([pendingRes, liveRes, pushRes]) => {
      if (mounted) {
        if (pendingRes.success) setPendingNotices(pendingRes.data);
        if (liveRes.success) setLiveNotices(liveRes.data);
        if (pushRes.success) {
          setPushSubscriberCount({ activeCount: pushRes.activeCount, totalCount: pushRes.totalCount });
        }
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleTriggerSweep = async () => {
    try {
      setIsScanning(true);
      setScanMessage(null);
      const res = await triggerSentinelSweepAction();
      if (res.success && res.report) {
        setScanMessage(
          `Scan completed: Checked ${res.report.portalsChecked} portals. Detected: ${res.report.totalDetected}, Staged: ${res.report.totalStaged}.`
        );
        // Refresh queues
        const [pendingRes, liveRes] = await Promise.all([
          getPendingUpdatesAction(),
          getLiveUpdatesAction({ limit: 50 })
        ]);
        if (pendingRes.success) setPendingNotices(pendingRes.data);
        if (liveRes.success) setLiveNotices(liveRes.data);
      } else {
        setScanMessage(`Scan error: ${res.error || "Unknown error"}`);
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      setProcessingId(id);
      const res = await approveUpdateAction(id);
      if (res.success && res.record) {
        setPendingNotices((prev) => prev.filter((n) => n.id !== id));
        setLiveNotices((prev) => [res.record!, ...prev]);
      } else {
        alert("Failed to approve notice: " + res.error);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDiscard = async (id: string) => {
    try {
      setProcessingId(id);
      const res = await discardUpdateAction(id);
      if (res.success) {
        setPendingNotices((prev) => prev.filter((n) => n.id !== id));
        setLiveNotices((prev) => prev.filter((n) => n.id !== id));
      } else {
        alert("Failed to discard notice: " + res.error);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleInspectPdf = async (id: string, forceVision: boolean = false) => {
    try {
      setInspectingId(id);
      const res = await inspectUpdatePdfAction(id, forceVision);
      if (res.success && res.result) {
        const text = res.result.text;
        const pageCount = res.result.totalPages;
        const isScanned = res.result.isScanned;
        const method = res.result.extractionMethod;

        const updateItem = (item: ExamUpdate) =>
          item.id === id
            ? {
                ...item,
                pdfText: text,
                pdfPageCount: pageCount,
                isScannedPdf: isScanned,
                pdfInspectionMethod: method,
              }
            : item;

        setPendingNotices((prev) => prev.map(updateItem));
        setLiveNotices((prev) => prev.map(updateItem));

        const target =
          pendingNotices.find((n) => n.id === id) ||
          liveNotices.find((n) => n.id === id);

        if (target) {
          setPreviewNotice({
            ...target,
            pdfText: text,
            pdfPageCount: pageCount,
            isScannedPdf: isScanned,
            pdfInspectionMethod: method,
          });
        }
      } else {
        alert("PDF Inspection failed: " + (res.error || "Unknown error"));
      }
    } finally {
      setInspectingId(null);
    }
  };

  const [extractingCutoffsId, setExtractingCutoffsId] = useState<string | null>(null);

  const handleExtractCutoffs = async (id: string) => {
    try {
      setExtractingCutoffsId(id);
      const res = await extractUpdateCutoffsAction(id);
      if (res.success && res.cutoffs) {
        const updater = (item: ExamUpdate): ExamUpdate =>
          item.id === id
            ? {
                ...item,
                pdfMetadata: {
                  ...((item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>),
                  cutoffs: res.cutoffs,
                } as unknown as import("@prisma/client").Prisma.JsonValue,
              }
            : item;
        setPendingNotices((prev) => prev.map(updater));
        setLiveNotices((prev) => prev.map(updater));

        const target = pendingNotices.find((n) => n.id === id) || liveNotices.find((n) => n.id === id);
        if (target) {
          setPreviewNotice({
            ...target,
            pdfMetadata: {
              ...((target.pdfMetadata && typeof target.pdfMetadata === "object" ? target.pdfMetadata : {}) as Record<string, unknown>),
              cutoffs: res.cutoffs,
            } as unknown as import("@prisma/client").Prisma.JsonValue,
          });
        }
      } else {
        alert("Cutoff extraction: " + (res.error || "No cutoffs detected in document."));
      }
    } finally {
      setExtractingCutoffsId(null);
    }
  };

  const [generatingDiffId, setGeneratingDiffId] = useState<string | null>(null);

  const handleGenerateDiff = async (id: string) => {
    try {
      setGeneratingDiffId(id);
      const res = await generateSyllabusDiffAction(id);
      if (res.success && res.diff) {
        const updater = (item: ExamUpdate): ExamUpdate =>
          item.id === id
            ? {
                ...item,
                pdfMetadata: {
                  ...((item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>),
                  syllabusDiff: res.diff,
                } as unknown as import("@prisma/client").Prisma.JsonValue,
              }
            : item;
        setPendingNotices((prev) => prev.map(updater));
        setLiveNotices((prev) => prev.map(updater));

        const target = pendingNotices.find((n) => n.id === id) || liveNotices.find((n) => n.id === id);
        if (target) {
          setPreviewNotice({
            ...target,
            pdfMetadata: {
              ...((target.pdfMetadata && typeof target.pdfMetadata === "object" ? target.pdfMetadata : {}) as Record<string, unknown>),
              syllabusDiff: res.diff,
            } as unknown as import("@prisma/client").Prisma.JsonValue,
          });
        }
      } else {
        alert("Syllabus diff: " + (res.error || "No syllabus modifications detected."));
      }
    } finally {
      setGeneratingDiffId(null);
    }
  };

  const [mirroringId, setMirroringId] = useState<string | null>(null);

  const handleMirrorPdf = async (id: string) => {
    try {
      setMirroringId(id);
      const res = await mirrorExamPdfAction(id);
      if (res.success && res.cloudMirrorUrl) {
        const updater = (item: ExamUpdate): ExamUpdate =>
          item.id === id ? { ...item, cloudMirrorUrl: res.cloudMirrorUrl ?? null } : item;
        setPendingNotices((prev) => prev.map(updater));
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice({ ...previewNotice, cloudMirrorUrl: res.cloudMirrorUrl ?? null });
        }
      } else {
        alert("PDF Mirroring: " + (res.error || "Failed to mirror PDF to Supabase Storage."));
      }
    } finally {
      setMirroringId(null);
    }
  };

  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
  const [syncingSeoId, setSyncingSeoId] = useState<string | null>(null);
  const [purgingEdgeId, setPurgingEdgeId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<"TEXT" | "TELEGRAM" | "WHATSAPP" | "TWITTER" | "REDDIT" | "SEO" | "EDGE" | "SCHEMA" | "PUSH">("TEXT");
  const [edgePurgeData, setEdgePurgeData] = useState<{
    isPurged: boolean;
    purgeMeta?: {
      purgedAt?: string;
      totalLatencyMs?: number;
      cloudflareStatus?: string;
      vercelStatus?: string;
      nextjsStatus?: string;
      purgedPaths?: string[];
      purgedTags?: string[];
      purgedUrls?: string[];
      success?: boolean;
      isSimulated?: boolean;
    } | null;
  } | null>(null);
  const [seoSyncData, setSeoSyncData] = useState<{
    isSynced: boolean;
    syncMeta?: {
      syncedAt?: string;
      landingPageSlug?: string;
      matchedExam?: string;
      statusTransition?: string;
      revalidatedPaths?: string[];
      success?: boolean;
    } | null;
    matchedSlug: string | null;
    matchedTitle: string | null;
  } | null>(null);
  const [telegramPreviewData, setTelegramPreviewData] = useState<{
    html: string;
    isBroadcasted: boolean;
    broadcastMeta?: { telegramMessageId?: number; channel?: string; broadcastedAt?: string } | null;
  } | null>(null);
  const [whatsappPreviewData, setWhatsappPreviewData] = useState<{
    markdown: string;
    isBroadcasted: boolean;
    broadcastMeta?: { whatsappMessageId?: string; recipient?: string; broadcastedAt?: string } | null;
  } | null>(null);
  const [socialPreviewData, setSocialPreviewData] = useState<{
    twitter?: { text: string; characterCount: number; remainingCharacters: number; intentUrl: string; isBroadcasted: boolean; tweetUrl?: string };
    reddit?: { title: string; markdownBody: string; subreddit: string; intentUrl: string; isBroadcasted: boolean; postUrl?: string };
  } | null>(null);

  const handleBroadcastToTelegram = async (id: string, force: boolean = false) => {
    try {
      setBroadcastingId(id);
      const res = await broadcastExamNoticeAction(id, force);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              broadcast: {
                telegramMessageId: res.messageId,
                channel: res.channel,
                broadcastedAt: res.broadcastedAt || new Date().toISOString(),
                trigger: "MANUAL_ADMIN"
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setTelegramPreviewData((prev) =>
            prev
              ? {
                  ...prev,
                  isBroadcasted: true,
                  broadcastMeta: {
                    telegramMessageId: res.messageId,
                    channel: res.channel,
                    broadcastedAt: res.broadcastedAt
                  }
                }
              : null
          );
        }
        alert(`Successfully dispatched broadcast to ${res.channel || "@PrepPlatformAlerts"}!`);
      } else {
        alert("Telegram Broadcast: " + (res.error || res.reason || "Failed to broadcast."));
      }
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleBroadcastToWhatsApp = async (id: string, force: boolean = false) => {
    try {
      setBroadcastingId(id);
      const res = await broadcastWhatsAppNoticeAction(id, force);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              whatsappBroadcast: {
                whatsappMessageId: res.messageId,
                recipient: res.recipient,
                broadcastedAt: res.broadcastedAt || new Date().toISOString(),
                trigger: "MANUAL_ADMIN"
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setWhatsappPreviewData((prev) =>
            prev
              ? {
                  ...prev,
                  isBroadcasted: true,
                  broadcastMeta: {
                    whatsappMessageId: res.messageId,
                    recipient: res.recipient,
                    broadcastedAt: res.broadcastedAt
                  }
                }
              : null
          );
        }
        alert(`Successfully dispatched to WhatsApp Channel (${res.recipient})!`);
      } else {
        alert("WhatsApp Broadcast: " + (res.error || res.reason || "Failed to broadcast."));
      }
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleBroadcastToTwitter = async (id: string, force: boolean = false) => {
    try {
      setBroadcastingId(id);
      const res = await broadcastTwitterAction(id, force);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          const social = (meta.socialBroadcast && typeof meta.socialBroadcast === "object" ? meta.socialBroadcast : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              socialBroadcast: {
                ...social,
                twitter: {
                  tweetId: res.postId || "sim",
                  tweetUrl: res.postUrl || "",
                  broadcastedAt: res.broadcastedAt || new Date().toISOString()
                }
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setSocialPreviewData((prev) =>
            prev
              ? {
                  ...prev,
                  twitter: prev.twitter
                    ? {
                        ...prev.twitter,
                        isBroadcasted: true,
                        tweetUrl: res.postUrl
                      }
                    : undefined
                }
              : null
          );
        }
        alert(res.status === "SIMULATED" ? "Simulated X dispatch complete (intent URL generated)!" : "Successfully posted to X!");
      } else {
        alert("Twitter Broadcast: " + (res.error || res.reason || "Failed to broadcast."));
      }
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleBroadcastToReddit = async (id: string, force: boolean = false) => {
    try {
      setBroadcastingId(id);
      const res = await broadcastRedditAction(id, force);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          const social = (meta.socialBroadcast && typeof meta.socialBroadcast === "object" ? meta.socialBroadcast : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              socialBroadcast: {
                ...social,
                reddit: {
                  redditPostId: res.postId || "sim",
                  redditUrl: res.postUrl || "",
                  subreddit: res.targetSubreddit || "r/Indian_Academia",
                  broadcastedAt: res.broadcastedAt || new Date().toISOString()
                }
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setSocialPreviewData((prev) =>
            prev
              ? {
                  ...prev,
                  reddit: prev.reddit
                    ? {
                        ...prev.reddit,
                        isBroadcasted: true,
                        postUrl: res.postUrl
                      }
                    : undefined
                }
              : null
          );
        }
        alert(res.status === "SIMULATED" ? `Simulated Reddit dispatch to ${res.targetSubreddit} complete!` : `Successfully submitted to ${res.targetSubreddit}!`);
      } else {
        alert("Reddit Broadcast: " + (res.error || res.reason || "Failed to broadcast."));
      }
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleBroadcastToRealtime = async (id: string, force: boolean = false) => {
    try {
      setBroadcastingId(id);
      const res = await broadcastRealtimeAction(id, force);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              realtimeBroadcast: {
                broadcastedAt: res.broadcastedAt || new Date().toISOString(),
                channel: res.channel || "live-exam-alerts",
                event: res.event || "EXAM_NOTICE_PUBLISHED"
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
        }
        alert(res.status === "SIMULATED" ? "Simulated Realtime WebSocket alert broadcasted!" : "Successfully broadcasted Realtime alert to active student tabs!");
      } else {
        alert("Realtime Broadcast: " + (res.error || res.reason || "Failed to broadcast."));
      }
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleSyncToSeoPage = async (id: string, customSlug?: string) => {
    try {
      setSyncingSeoId(id);
      const res = await syncNoticeToSeoPageAction(id, customSlug);
      if (res.success && res.targetSlug) {
        const slug = res.targetSlug;
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              seoSync: {
                syncedAt: res.syncedAt || new Date().toISOString(),
                landingPageSlug: slug,
                matchedExam: res.matchedExam,
                statusTransition: res.statusTransition,
                revalidatedPaths: res.revalidatedPaths,
                success: true
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setSeoSyncData({
            isSynced: true,
            syncMeta: {
              syncedAt: res.syncedAt,
              landingPageSlug: slug,
              matchedExam: res.matchedExam,
              statusTransition: res.statusTransition,
              revalidatedPaths: res.revalidatedPaths,
              success: true
            },
            matchedSlug: slug,
            matchedTitle: res.matchedExam ?? null
          });
        }
        alert(
          `Programmatic SEO Sync Successful!\n` +
          `• Target Page: /exams/${slug}\n` +
          `• Lifecycle Status: ${res.statusTransition || "Updated"}\n` +
          `• Purged Caches: ${(res.revalidatedPaths || []).join(", ")}`
        );
      } else {
        alert("SEO Sync: " + (res.error || res.reason || "Failed to sync notice with SEO page."));
      }
    } finally {
      setSyncingSeoId(null);
    }
  };

  const handlePurgeEdgeCaches = async (id: string, customSlug?: string) => {
    try {
      setPurgingEdgeId(id);
      const res = await purgeNoticeEdgeCachesAction(id, customSlug);
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              edgePurge: {
                purgedAt: res.purgedAt,
                totalLatencyMs: res.totalLatencyMs,
                cloudflareStatus: res.cloudflare.status,
                vercelStatus: res.vercel.status,
                nextjsStatus: res.nextjs.status,
                purgedPaths: res.purgedPaths,
                purgedTags: res.purgedTags,
                purgedUrls: res.purgedUrls,
                success: true,
                isSimulated: res.cloudflare.status === "SIMULATED" || res.vercel.status === "SIMULATED"
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setEdgePurgeData({
            isPurged: true,
            purgeMeta: {
              purgedAt: res.purgedAt,
              totalLatencyMs: res.totalLatencyMs,
              cloudflareStatus: res.cloudflare.status,
              vercelStatus: res.vercel.status,
              nextjsStatus: res.nextjs.status,
              purgedPaths: res.purgedPaths,
              purgedTags: res.purgedTags,
              purgedUrls: res.purgedUrls,
              success: true,
              isSimulated: res.cloudflare.status === "SIMULATED" || res.vercel.status === "SIMULATED"
            }
          });
        }
        alert(
          `Edge Invalidation Completed! ⚡\n` +
          `• Paths Purged: ${res.purgedPaths.length}\n` +
          `• Cloudflare CDN: ${res.cloudflare.status} (${res.cloudflare.responseTimeMs}ms)\n` +
          `• Next.js ISR: ${res.nextjs.status} (${res.nextjs.responseTimeMs}ms)\n` +
          `• Total Latency: ${res.totalLatencyMs}ms`
        );
      } else {
        alert("Edge Invalidation: " + (res.error || res.reason || "Failed to purge edge caches."));
      }
    } finally {
      setPurgingEdgeId(null);
    }
  };

  const handleDispatchWebPush = async (id: string, force: boolean = true) => {
    try {
      setDispatchingPushId(id);
      const res = await dispatchWebPushAction(id, { force });
      if (res.success) {
        const updater = (item: ExamUpdate): ExamUpdate => {
          if (item.id !== id) return item;
          const meta = (item.pdfMetadata && typeof item.pdfMetadata === "object" ? item.pdfMetadata : {}) as Record<string, unknown>;
          return {
            ...item,
            pdfMetadata: {
              ...meta,
              webPush: {
                sentCount: res.sentCount,
                failedCount: res.failedCount,
                expiredCount: res.expiredCount,
                totalSubscribers: res.totalSubscribers,
                dispatchedAt: new Date().toISOString(),
                trigger: "MANUAL_ADMIN",
                isSimulated: res.isSimulated
              }
            } as unknown as Prisma.JsonValue
          };
        };
        setLiveNotices((prev) => prev.map(updater));
        if (previewNotice && previewNotice.id === id) {
          setPreviewNotice((prev) => (prev ? updater(prev) : null));
          setPushStatusData({
            isBroadcasted: true,
            pushMeta: {
              sentCount: res.sentCount,
              failedCount: res.failedCount,
              expiredCount: res.expiredCount,
              totalSubscribers: res.totalSubscribers,
              dispatchedAt: new Date().toISOString(),
              isSimulated: res.isSimulated
            }
          });
        }
        alert(
          `Web Push Broadcast Completed! 📲\n` +
          `• Sent Count: ${res.sentCount}\n` +
          `• Failed Count: ${res.failedCount}\n` +
          `• Expired/Pruned: ${res.expiredCount}\n` +
          `• Total Target Subscribers: ${res.totalSubscribers}\n` +
          `• Latency: ${res.latencyMs}ms` +
          (res.isSimulated ? ` (Simulated Sandbox Delivery)` : "")
        );
      } else {
        alert("Web Push Broadcast: " + (res.error || res.reason || "Failed to dispatch."));
      }
    } finally {
      setDispatchingPushId(null);
    }
  };

  const handleOpenPreview = async (
    notice: ExamUpdate,
    defaultTab: "TEXT" | "TELEGRAM" | "WHATSAPP" | "TWITTER" | "REDDIT" | "SEO" | "EDGE" | "SCHEMA" | "PUSH" = "TEXT"
  ) => {
    setPreviewNotice(notice);
    setModalTab(defaultTab);
    const [previewRes, waRes, socialRes, seoRes, edgeRes, pushRes, subCountRes] = await Promise.all([
      previewBroadcastMessageAction(notice.id),
      previewWhatsAppMessageAction(notice.id),
      previewSocialPostAction(notice.id),
      getNoticeSeoSyncStatusAction(notice.id),
      getNoticeEdgePurgeStatusAction(notice.id),
      getNoticeWebPushStatusAction(notice.id),
      getWebPushSubscriberCountAction()
    ]);
    if (previewRes.success && previewRes.html) {
      setTelegramPreviewData({
        html: previewRes.html,
        isBroadcasted: Boolean(previewRes.isBroadcasted),
        broadcastMeta: previewRes.broadcastMeta
      });
    }
    if (waRes.success && waRes.markdown) {
      setWhatsappPreviewData({
        markdown: waRes.markdown,
        isBroadcasted: Boolean(waRes.isBroadcasted),
        broadcastMeta: waRes.broadcastMeta
      });
    }
    if (socialRes.success && socialRes.twitter && socialRes.reddit) {
      setSocialPreviewData({
        twitter: {
          text: socialRes.twitter.text,
          characterCount: socialRes.twitter.characterCount,
          remainingCharacters: socialRes.twitter.remainingCharacters,
          intentUrl: socialRes.twitter.intentUrl,
          isBroadcasted: Boolean(socialRes.broadcastStatus?.twitter),
          tweetUrl: socialRes.socialMeta?.twitter?.tweetUrl
        },
        reddit: {
          title: socialRes.reddit.title,
          markdownBody: socialRes.reddit.markdownBody,
          subreddit: socialRes.reddit.subreddit,
          intentUrl: socialRes.reddit.intentUrl,
          isBroadcasted: Boolean(socialRes.broadcastStatus?.reddit),
          postUrl: socialRes.socialMeta?.reddit?.redditUrl
        }
      });
    }
    if (seoRes.success) {
      setSeoSyncData({
        isSynced: Boolean(seoRes.isSynced),
        syncMeta: seoRes.syncMeta,
        matchedSlug: seoRes.matchedSlug ?? null,
        matchedTitle: seoRes.matchedTitle ?? null
      });
    }
    if (edgeRes.success) {
      setEdgePurgeData({
        isPurged: Boolean(edgeRes.isPurged),
        purgeMeta: edgeRes.purgeMeta
      });
    }
    if (pushRes.success) {
      setPushStatusData({
        isBroadcasted: Boolean(pushRes.isBroadcasted),
        pushMeta: pushRes.pushMeta
      });
    }
    if (subCountRes.success) {
      setPushSubscriberCount({
        activeCount: subCountRes.activeCount,
        totalCount: subCountRes.totalCount
      });
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ==========================================================================
  // RENDER HELPERS: NOTICE CARD & NOTICE ROW
  // ==========================================================================
  const renderPendingNoticeCard = (notice: ExamUpdate) => (
    <div
      key={notice.id}
      className="bg-white border-2 border-amber-200/80 rounded-2xl p-6 shadow-sm hover:shadow transition-all"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold uppercase">
            PENDING APPROVAL
          </span>
          <span className="text-xs font-bold text-gray-700">{notice.category}</span>
          <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">
            {notice.updateType}
          </span>
          <span className="text-xs text-gray-400 font-mono">Source: {notice.sourcePortal}</span>

          {/* PDF Inspection Status Badges */}
          {notice.pdfInspectionMethod === "GEMINI_VISION_OCR" && (
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-mono font-bold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-600" />
              <span>Vision OCR ({notice.pdfPageCount ?? 1} pgs)</span>
            </span>
          )}

          {notice.pdfInspectionMethod === "NATIVE_TEXT" && (
            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-mono font-bold flex items-center gap-1">
              <FileText className="w-3 h-3 text-blue-600" />
              <span>Native PDF ({notice.pdfPageCount ?? 1} pgs)</span>
            </span>
          )}

          {/* Cutoff Badge */}
          {(() => {
            const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
              ? (notice.pdfMetadata as Record<string, unknown>)
              : null;
            const cutoffs = meta?.cutoffs as Record<string, unknown> | undefined;
            return cutoffs ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold flex items-center gap-1">
                <BarChart3 className="w-3 h-3 text-amber-600" />
                <span>Cutoffs Extracted</span>
              </span>
            ) : null;
          })()}

          {/* Syllabus Diff Badge */}
          {(() => {
            const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
              ? (notice.pdfMetadata as Record<string, unknown>)
              : null;
            const diff = meta?.syllabusDiff as Record<string, unknown> | undefined;
            return diff ? (
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold flex items-center gap-1">
                <BookOpen className="w-3 h-3 text-indigo-600" />
                <span>Syllabus Diff</span>
              </span>
            ) : null;
          })()}

          {/* Anti-404 CDN Mirror Badge */}
          {notice.cloudMirrorUrl && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1">
              <CloudCheck className="w-3 h-3 text-emerald-600" />
              <span>CDN Mirrored</span>
            </span>
          )}
        </div>

        <span className="text-xs text-gray-400 font-mono">
          Detected: {new Date(notice.detectedAt).toLocaleTimeString()}
        </span>
      </div>

      <h3 className="text-lg font-black text-gray-900 leading-snug">{notice.title}</h3>
      <div className="text-xs text-indigo-700 font-semibold mt-0.5">Exam: {notice.examName}</div>

      {/* Bilingual AI Summary */}
      <div className="mt-4 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2 text-xs">
        <div>
          <span className="font-bold text-gray-700 block mb-0.5">English Summary:</span>
          <p className="text-gray-600 leading-relaxed">{notice.summaryEn}</p>
        </div>
        {notice.summaryHi && (
          <div className="pt-2 border-t border-gray-200">
            <span className="font-bold text-gray-700 block mb-0.5">हिंदी सारांश (Hindi):</span>
            <p className="text-gray-700 leading-relaxed font-hindi">{notice.summaryHi}</p>
          </div>
        )}
      </div>

      {/* Actions Bar */}
      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <a
            href={notice.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-bold"
          >
            <span>Official Circular Link</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* PDF Deep Inspection Trigger / View Button */}
          {notice.pdfText ? (
            <button
              onClick={() => setPreviewNotice(notice)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-lg transition-colors border border-gray-200 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span>View Extracted Text</span>
            </button>
          ) : (
            <button
              onClick={() => handleInspectPdf(notice.id)}
              disabled={inspectingId === notice.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition-colors border border-indigo-200 disabled:opacity-50 cursor-pointer"
            >
              <Search className={`w-3.5 h-3.5 ${inspectingId === notice.id ? "animate-spin" : ""}`} />
              <span>{inspectingId === notice.id ? "Inspecting..." : "Deep Inspect PDF"}</span>
            </button>
          )}

          {/* Extract Cutoffs Trigger if not yet extracted and PDF text exists */}
          {(() => {
            const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
              ? (notice.pdfMetadata as Record<string, unknown>)
              : null;
            if (!meta?.cutoffs && (notice.pdfText || notice.updateType === "RESULT")) {
              return (
                <button
                  onClick={() => handleExtractCutoffs(notice.id)}
                  disabled={extractingCutoffsId === notice.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-lg border border-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <BarChart3 className={`w-3.5 h-3.5 ${extractingCutoffsId === notice.id ? "animate-spin" : ""}`} />
                  <span>{extractingCutoffsId === notice.id ? "Extracting..." : "Extract Cutoffs"}</span>
                </button>
              );
            }
            return null;
          })()}

          {/* Generate Syllabus Diff Trigger if not yet generated */}
          {(() => {
            const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
              ? (notice.pdfMetadata as Record<string, unknown>)
              : null;
            if (!meta?.syllabusDiff && (notice.pdfText || notice.updateType === "SYLLABUS_CHANGE")) {
              return (
                <button
                  onClick={() => handleGenerateDiff(notice.id)}
                  disabled={generatingDiffId === notice.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold rounded-lg border border-purple-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <BookOpen className={`w-3.5 h-3.5 ${generatingDiffId === notice.id ? "animate-spin" : ""}`} />
                  <span>{generatingDiffId === notice.id ? "Diffing..." : "Syllabus Diff"}</span>
                </button>
              );
            }
            return null;
          })()}

          {/* Mirror PDF button if not mirrored, or CDN link if mirrored */}
          {notice.cloudMirrorUrl ? (
            <a
              href={notice.cloudMirrorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-200 transition-colors"
              title="Open Supabase CDN mirror"
            >
              <Zap className="w-3.5 h-3.5 fill-current text-emerald-600" />
              <span>CDN Link</span>
            </a>
          ) : (
            <button
              onClick={() => handleMirrorPdf(notice.id)}
              disabled={mirroringId === notice.id}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-200 transition-colors disabled:opacity-50 cursor-pointer"
              title="Mirror PDF to Supabase Storage CDN"
            >
              <CloudUpload className={`w-3.5 h-3.5 ${mirroringId === notice.id ? "animate-spin" : ""}`} />
              <span>{mirroringId === notice.id ? "Mirroring..." : "Mirror PDF"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleDiscard(notice.id)}
            disabled={processingId === notice.id}
            className="px-4 py-2 bg-gray-100 hover:bg-red-50 text-gray-700 hover:text-red-700 text-xs font-bold rounded-xl border border-gray-200 transition-colors cursor-pointer"
          >
            Discard Notice
          </button>

          <button
            onClick={() => handleApprove(notice.id)}
            disabled={processingId === notice.id}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{processingId === notice.id ? "Publishing..." : "Approve & Publish Live"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderPublishedNoticeRow = (notice: ExamUpdate) => {
    const meta = notice.pdfMetadata && typeof notice.pdfMetadata === "object"
      ? (notice.pdfMetadata as Record<string, unknown>)
      : null;
    const broadcast = meta?.broadcast as { telegramMessageId?: number; channel?: string } | undefined;
    const waBroadcast = meta?.whatsappBroadcast as { whatsappMessageId?: string; recipient?: string } | undefined;
    const social = meta?.socialBroadcast as { twitter?: { tweetId?: string }; reddit?: { redditPostId?: string; subreddit?: string } } | undefined;
    const realtime = meta?.realtimeBroadcast as { broadcastedAt?: string } | undefined;
    const seo = meta?.seoSync as { success?: boolean; landingPageSlug?: string; statusTransition?: string } | undefined;
    const edge = meta?.edgePurge as { success?: boolean; cloudflareStatus?: string; totalLatencyMs?: number } | undefined;
    const push = meta?.webPush as { sentCount?: number; dispatchedAt?: string } | undefined;

    return (
      <div
        key={notice.id}
        className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-gray-300 transition-all"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1 text-xs">
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold uppercase">
              LIVE
            </span>
            <span className="font-bold text-gray-800">{notice.examName}</span>
            <span className="text-gray-400 font-mono text-[11px]">• {notice.updateType}</span>

            {notice.pdfInspectionMethod && (
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                {notice.pdfInspectionMethod === "GEMINI_VISION_OCR" ? "Vision OCR" : "Native PDF"}
              </span>
            )}

            {notice.cloudMirrorUrl && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1">
                <CloudCheck className="w-3 h-3 text-emerald-600" />
                <span>CDN Mirrored</span>
              </span>
            )}

            {broadcast?.telegramMessageId && (
              <span
                className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-mono font-bold flex items-center gap-1 border border-blue-200"
                title={`Pushed to Telegram ${broadcast.channel || "@PrepPlatformAlerts"}`}
              >
                <Send className="w-2.5 h-2.5 text-blue-600" />
                <span>Telegram</span>
              </span>
            )}

            {waBroadcast?.whatsappMessageId && (
              <span
                className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1 border border-emerald-200"
                title={`Pushed to WhatsApp ${waBroadcast.recipient}`}
              >
                <MessageSquare className="w-2.5 h-2.5 text-emerald-600" />
                <span>WhatsApp</span>
              </span>
            )}

            {social?.twitter?.tweetId && (
              <span
                className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-mono font-bold flex items-center gap-1 border border-zinc-700"
                title="Pushed to X (Twitter)"
              >
                <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>X</span>
              </span>
            )}

            {social?.reddit?.redditPostId && (
              <span
                className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-mono font-bold flex items-center gap-1 border border-orange-200"
                title={`Pushed to Reddit ${social.reddit.subreddit || ""}`}
              >
                <Share2 className="w-2.5 h-2.5 text-orange-600" />
                <span>Reddit</span>
              </span>
            )}

            {realtime?.broadcastedAt && (
              <span
                className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono font-bold flex items-center gap-1 border border-amber-300"
                title={`Pushed to Supabase Realtime WebSockets at ${realtime.broadcastedAt}`}
              >
                <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                <span>Realtime</span>
              </span>
            )}

            {seo?.success && seo.landingPageSlug && (
              <a
                href={`/exams/${seo.landingPageSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-mono font-bold flex items-center gap-1 border border-teal-200 hover:bg-teal-200 transition-colors"
                title={`Programmatic SEO Synced: /exams/${seo.landingPageSlug}`}
              >
                <Globe className="w-2.5 h-2.5 text-teal-600" />
                <span>SEO: /{seo.landingPageSlug}</span>
              </a>
            )}

            {edge?.success && (
              <span
                className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-900 text-[10px] font-mono font-bold flex items-center gap-1 border border-cyan-300"
                title={`Edge Caches Invalidated (Cloudflare: ${edge.cloudflareStatus || "PURGED"}, Latency: ${edge.totalLatencyMs || 0}ms)`}
              >
                <Server className="w-2.5 h-2.5 text-cyan-700" />
                <span>Edge Purged</span>
              </span>
            )}

            {push?.dispatchedAt && (
              <span
                className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 text-[10px] font-mono font-bold flex items-center gap-1 border border-purple-300"
                title={`Pushed to Mobile Lockscreen via Web Push (${push.sentCount || 0} sent)`}
              >
                <Bell className="w-2.5 h-2.5 text-purple-600" />
                <span>Push ({push.sentCount || 0})</span>
              </span>
            )}
          </div>

          <h4 className="font-bold text-gray-900 text-sm">{notice.title}</h4>
          <div className="text-[11px] text-gray-500 mt-0.5 font-mono">
            Published: {notice.publishedAt ? new Date(notice.publishedAt).toLocaleString("en-IN") : "Recently"}
            {notice.detectionSlaMs && ` (SLA: ${(notice.detectionSlaMs / 1000).toFixed(1)}s)`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notice.pdfText ? (
            <button
              onClick={() => handleOpenPreview(notice, "TEXT")}
              className="p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-indigo-200 cursor-pointer"
              title="View extracted text & analysis"
            >
              <FileText className="w-3 h-3" />
              <span>Text</span>
            </button>
          ) : (
            <button
              onClick={() => handleInspectPdf(notice.id)}
              disabled={inspectingId === notice.id}
              className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3 h-3" />
              <span>Inspect</span>
            </button>
          )}

          {/* Programmatic SEO Landing Page Sync Action */}
          <button
            onClick={() => handleOpenPreview(notice, "SEO")}
            className="p-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-teal-200 cursor-pointer"
            title="Inspect & Sync Programmatic SEO Landing Page"
          >
            <Globe className="w-3 h-3 text-teal-600" />
            <span>SEO</span>
          </button>

          {/* Edge Invalidation Purge Action */}
          <button
            onClick={() => handleOpenPreview(notice, "EDGE")}
            className="p-2 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 text-xs font-semibold transition-colors flex items-center gap-1 border border-cyan-200 cursor-pointer"
            title="Inspect & Purge Edge Caches (Cloudflare + Vercel + Next.js ISR)"
          >
            <Server className="w-3 h-3 text-cyan-700" />
            <span>Edge</span>
          </button>

          {/* Google Rich Snippets (Schema.org) Action */}
          <button
            onClick={() => handleOpenPreview(notice, "SCHEMA")}
            className="p-2 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-800 text-xs font-semibold transition-colors flex items-center gap-1 border border-violet-200 cursor-pointer"
            title="Inspect Google Rich Snippets (NewsArticle, SpecialAnnouncement & Breadcrumb JSON-LD)"
          >
            <Code2 className="w-3 h-3 text-violet-700" />
            <span>Schema</span>
          </button>

          {/* Web Push Lockscreen Notification Action */}
          <button
            onClick={() => handleOpenPreview(notice, "PUSH")}
            className="p-2 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-purple-200 cursor-pointer"
            title="Inspect & Dispatch Web Push Lockscreen Notifications"
          >
            <Bell className="w-3 h-3 text-purple-600" />
            <span>Push</span>
          </button>

          {/* Telegram Channel Preview & Broadcast Action */}
          <button
            onClick={() => handleOpenPreview(notice, "TELEGRAM")}
            className="p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-blue-200 cursor-pointer"
            title="Preview and push to public Telegram channel"
          >
            <Send className="w-3 h-3 text-blue-600" />
            <span>Post</span>
          </button>

          {notice.cloudMirrorUrl ? (
            <a
              href={notice.cloudMirrorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-emerald-200"
              title="Open Supabase CDN mirror"
            >
              <Zap className="w-3.5 h-3.5 fill-current text-emerald-600" />
              <span>CDN</span>
            </a>
          ) : (
            <button
              onClick={() => handleMirrorPdf(notice.id)}
              disabled={mirroringId === notice.id}
              className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors flex items-center gap-1 border border-emerald-200 disabled:opacity-50 cursor-pointer"
              title="Mirror PDF to Supabase Storage CDN"
            >
              <CloudUpload className={`w-3.5 h-3.5 ${mirroringId === notice.id ? "animate-spin" : ""}`} />
              <span>Mirror</span>
            </button>
          )}

          <a
            href={notice.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors flex items-center gap-1"
          >
            <span>PDF</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={() => handleDiscard(notice.id)}
            className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Unpublish
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans p-6 sm:p-10 text-gray-900">
      <div className="max-w-7xl mx-auto">
        
        {/* TOP BAR / NAVIGATION */}
        <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-600 transition-colors"
              title="Back to Admin Control Room"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-gray-900 flex items-center gap-2">
                <span>Live Exam Sentinel Desk</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
                  100% Manual Review
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200 font-bold">
                  SLA &lt; 5m
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold">
                  Phase 2.1 PDF OCR
                </span>
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Quarantine, verify, and 1-click approve official exam circulars with Gemini Vision OCR. Zero automated broadcasts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleTriggerSweep}
              disabled={isScanning}
              className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-2 ${
                isScanning
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700 text-white"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
              <span>{isScanning ? "Scanning Portals..." : "Scan Govt Portals Now"}</span>
            </button>
          </div>
        </div>

        {/* SCAN STATUS BANNER (if any) */}
        {scanMessage && (
          <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 font-medium flex items-center justify-between">
            <span>{scanMessage}</span>
            <button onClick={() => setScanMessage(null)} className="text-blue-500 hover:text-blue-700">Dismiss</button>
          </div>
        )}

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Awaiting Approval</div>
            <div className="text-3xl font-black text-amber-600 mt-2">{pendingNotices.length}</div>
            <div className="text-[11px] text-gray-400 mt-1">Quarantined for manual admin approval</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Live Broadcasts</div>
            <div className="text-3xl font-black text-emerald-600 mt-2">{liveNotices.length}</div>
            <div className="text-[11px] text-gray-400 mt-1">Active on student home ticker</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Detection Cadence</div>
            <div className="text-3xl font-black text-indigo-600 mt-2">2 min</div>
            <div className="text-[11px] text-gray-400 mt-1">Vercel Cron & Standalone Daemon</div>
          </div>
        </div>

        {/* TABS */}
        <div className="flex items-center gap-2 border-b border-gray-200 mb-6">
          <button
            onClick={() => setActiveTab("PENDING")}
            className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === "PENDING"
                ? "border-red-600 text-red-600"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span>Review Queue</span>
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-100 text-amber-800 font-bold">
              {pendingNotices.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("PUBLISHED")}
            className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === "PUBLISHED"
                ? "border-red-600 text-red-600"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span>Published Updates</span>
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-emerald-100 text-emerald-800 font-bold">
              {liveNotices.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("SLA")}
            className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === "SLA"
                ? "border-red-600 text-red-600"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span>SLA Telemetry 📊</span>
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-indigo-100 text-indigo-800 font-bold">
              &lt; 5m
            </span>
          </button>
        </div>

        {/* EXAM STREAM & CATEGORY DOCK */}
        {activeTab !== "SLA" && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-white p-3 rounded-2xl border border-gray-200 shadow-xs">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
                {EXAM_STREAM_TABS.map((cat) => {
                  const count = categoryCounts[cat.id] || 0;
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setSelectedExam("ALL");
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? "bg-zinc-900 text-white shadow-xs"
                          : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.label}</span>
                      {count > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by exam or topic..."
                  className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* FOCUSED STREAM CONTEXT BANNER */}
            {selectedCategory !== "ALL" && (
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 px-5 py-3.5 bg-zinc-900 text-white rounded-2xl shadow-sm border border-zinc-800 animate-in fade-in duration-150">
                <div className="flex items-center gap-3">
                  <span className="text-2xl p-2 bg-white/10 rounded-xl">
                    {EXAM_STREAM_TABS.find((t) => t.id === selectedCategory)?.icon || "📋"}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-black tracking-wider uppercase text-white">
                        {selectedCategory}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-mono font-bold">
                        {activeTab === "PENDING" ? filteredPendingNotices.length : filteredLiveNotices.length} in this section
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Classified section showing only {selectedCategory} circulars and alerts.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Sub-exam Pill Filter Chips */}
                  {availableExamsInSelectedCategory.length > 1 && (
                    <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
                      <button
                        onClick={() => setSelectedExam("ALL")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          selectedExam === "ALL"
                            ? "bg-white text-zinc-900 shadow-xs"
                            : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        All
                      </button>
                      {availableExamsInSelectedCategory.map((ex) => (
                        <button
                          key={ex.name}
                          onClick={() => setSelectedExam(ex.name)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                            selectedExam === ex.name
                              ? "bg-white text-zinc-900 shadow-xs"
                              : "text-zinc-300 hover:text-white"
                          }`}
                        >
                          {ex.name} ({ex.count})
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => {
                      setSelectedCategory("ALL");
                      setSelectedExam("ALL");
                    }}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1"
                  >
                    <span>View All Streams</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB CONTENTS */}
        {loading ? (
          <div className="py-20 text-center text-xs text-gray-400">Loading exam sentinel records...</div>
        ) : activeTab === "PENDING" ? (
          filteredPendingNotices.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
              <Radio className="w-10 h-10 text-emerald-500 mx-auto mb-3 animate-pulse" />
              <h3 className="text-base font-bold text-gray-900">
                {pendingNotices.length === 0 ? "Queue is Clear!" : "No Matches in this Section"}
              </h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                {pendingNotices.length === 0
                  ? "No exam notices are awaiting approval. Sentinel will auto-stage circulars as government bodies publish them."
                  : `No pending notices match "${selectedCategory}". Click "All Streams" above to view everything.`}
              </p>
              {pendingNotices.length === 0 ? (
                <button
                  onClick={handleTriggerSweep}
                  className="mt-5 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Scan Govt Portals for New Notices
                </button>
              ) : (
                <button
                  onClick={() => {
                    setSelectedCategory("ALL");
                    setSelectedExam("ALL");
                    setSearchQuery("");
                  }}
                  className="mt-5 px-4 py-2 bg-zinc-900 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  View All Streams ({pendingNotices.length})
                </button>
              )}
            </div>
          ) : selectedCategory === "ALL" && !searchQuery.trim() ? (
            /* GROUPED BY EXAM STREAM SECTIONS (PENDING) */
            <div className="space-y-6">
              {groupedPendingByCategory.map((group) => (
                <section
                  key={group.category}
                  className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-xs transition-all"
                >
                  {/* Stream Section Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl p-2 bg-gray-100 rounded-xl">{group.icon}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-gray-900">{group.category}</h3>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold">
                            {group.notices.length} {group.notices.length === 1 ? "Notice" : "Notices"} Awaiting Approval
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium">
                          Dedicated staging queue for {group.category} circulars
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedCategory(group.category);
                        setSelectedExam("ALL");
                      }}
                      className="px-3 py-1.5 bg-gray-50 hover:bg-zinc-900 hover:text-white text-gray-700 text-xs font-bold rounded-xl border border-gray-200 hover:border-zinc-900 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Only {group.category.split(" ")[0]} News</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Section Notices */}
                  <div className="space-y-4">
                    {group.notices.map((notice) => renderPendingNoticeCard(notice))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPendingNotices.map((notice) => renderPendingNoticeCard(notice))}
            </div>
          )
        ) : activeTab === "PUBLISHED" ? (
          filteredLiveNotices.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
              <CheckCircle2 className="w-10 h-10 text-blue-500 mx-auto mb-3" />
              <h3 className="text-base font-bold text-gray-900">
                {liveNotices.length === 0 ? "No Live Broadcasts" : "No Published Matches in this Section"}
              </h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                {liveNotices.length === 0
                  ? "No notices have been published to the live student ticker yet. Approve items from the review queue."
                  : `No live broadcasts match "${selectedCategory}". Click "All Streams" to view all active broadcasts.`}
              </p>
              {liveNotices.length > 0 && (
                <button
                  onClick={() => {
                    setSelectedCategory("ALL");
                    setSelectedExam("ALL");
                    setSearchQuery("");
                  }}
                  className="mt-5 px-4 py-2 bg-zinc-900 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  View All Streams ({liveNotices.length})
                </button>
              )}
            </div>
          ) : selectedCategory === "ALL" && !searchQuery.trim() ? (
            /* GROUPED BY EXAM STREAM SECTIONS (PUBLISHED) */
            <div className="space-y-6">
              {groupedLiveByCategory.map((group) => (
                <section
                  key={group.category}
                  className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-xs transition-all"
                >
                  {/* Stream Section Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl p-2 bg-gray-100 rounded-xl">{group.icon}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-gray-900">{group.category}</h3>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold">
                            {group.notices.length} Live Broadcasts
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium">
                          Active circulars published on student tickers and real-time feeds
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedCategory(group.category);
                        setSelectedExam("ALL");
                      }}
                      className="px-3 py-1.5 bg-gray-50 hover:bg-zinc-900 hover:text-white text-gray-700 text-xs font-bold rounded-xl border border-gray-200 hover:border-zinc-900 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Only {group.category.split(" ")[0]} News</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Section Notice Rows */}
                  <div className="space-y-3">
                    {group.notices.map((notice) => renderPublishedNoticeRow(notice))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLiveNotices.map((notice) => renderPublishedNoticeRow(notice))}
            </div>
          )
        ) : (
          <div className="pt-2">
            <SlaAnalyticsDashboard />
          </div>
        )}

      </div>

      {/* EXTRACTED TEXT PREVIEW MODAL */}
      {previewNotice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 uppercase">
                    {previewNotice.pdfInspectionMethod || "PDF Deep Inspection"}
                  </span>
                  <span className="text-xs text-gray-400 font-mono">
                    {previewNotice.pdfPageCount ? `${previewNotice.pdfPageCount} total page(s)` : ""}
                  </span>
                  {previewNotice.isScannedPdf && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold">
                      Scanned Document (Gemini OCR)
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-gray-900 text-base leading-snug">
                  {previewNotice.title}
                </h3>
              </div>

              <button
                onClick={() => setPreviewNotice(null)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Header */}
            <div className="px-5 py-2.5 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setModalTab("TEXT")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "TEXT"
                      ? "bg-white text-gray-900 shadow-xs border border-gray-200"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Extracted Document Analysis</span>
                </button>
                <button
                  onClick={() => setModalTab("TELEGRAM")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "TELEGRAM"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram Channel</span>
                </button>
                <button
                  onClick={() => setModalTab("WHATSAPP")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "WHATSAPP"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp Channel</span>
                </button>
                <button
                  onClick={() => setModalTab("TWITTER")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "TWITTER"
                      ? "bg-zinc-900 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  <span>X (Twitter)</span>
                </button>
                <button
                  onClick={() => setModalTab("REDDIT")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "REDDIT"
                      ? "bg-orange-600 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Reddit</span>
                </button>
                <button
                  onClick={() => setModalTab("SEO")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "SEO"
                      ? "bg-teal-600 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>SEO Landing Page</span>
                </button>
                <button
                  onClick={() => setModalTab("EDGE")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "EDGE"
                      ? "bg-cyan-700 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>Edge Invalidation</span>
                </button>
                <button
                  onClick={() => setModalTab("SCHEMA")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "SCHEMA"
                      ? "bg-violet-700 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Google Schema</span>
                </button>
                <button
                  onClick={() => setModalTab("PUSH")}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
                    modalTab === "PUSH"
                      ? "bg-purple-600 text-white shadow-xs"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Push (PWA)</span>
                </button>
              </div>

              {modalTab === "TELEGRAM" && (
                <button
                  onClick={() => handleBroadcastToTelegram(previewNotice.id, true)}
                  disabled={broadcastingId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <Send className={`w-3.5 h-3.5 ${broadcastingId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{broadcastingId === previewNotice.id ? "Pushing..." : "Push to Telegram Channel"}</span>
                </button>
              )}

              {modalTab === "WHATSAPP" && (
                <button
                  onClick={() => handleBroadcastToWhatsApp(previewNotice.id, true)}
                  disabled={broadcastingId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <MessageSquare className={`w-3.5 h-3.5 ${broadcastingId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{broadcastingId === previewNotice.id ? "Pushing..." : "Push to WhatsApp Channel"}</span>
                </button>
              )}

              {modalTab === "TWITTER" && (
                <button
                  onClick={() => handleBroadcastToTwitter(previewNotice.id, true)}
                  disabled={broadcastingId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-zinc-900 hover:bg-black text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <svg className={`w-3.5 h-3.5 fill-current ${broadcastingId === previewNotice.id ? "animate-spin" : ""}`} viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  <span>{broadcastingId === previewNotice.id ? "Posting..." : "Push to X (Twitter)"}</span>
                </button>
              )}

              {modalTab === "REDDIT" && (
                <button
                  onClick={() => handleBroadcastToReddit(previewNotice.id, true)}
                  disabled={broadcastingId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <Share2 className={`w-3.5 h-3.5 ${broadcastingId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{broadcastingId === previewNotice.id ? "Submitting..." : `Push to ${socialPreviewData?.reddit?.subreddit || "Reddit"}`}</span>
                </button>
              )}

              {modalTab === "SEO" && (
                <button
                  onClick={() => handleSyncToSeoPage(previewNotice.id)}
                  disabled={syncingSeoId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <Globe className={`w-3.5 h-3.5 ${syncingSeoId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{syncingSeoId === previewNotice.id ? "Syncing..." : seoSyncData?.isSynced ? "Re-sync SEO Page" : "Sync SEO Landing Page"}</span>
                </button>
              )}

              {modalTab === "EDGE" && (
                <button
                  onClick={() => handlePurgeEdgeCaches(previewNotice.id)}
                  disabled={purgingEdgeId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <Server className={`w-3.5 h-3.5 ${purgingEdgeId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{purgingEdgeId === previewNotice.id ? "Purging Edge..." : edgePurgeData?.isPurged ? "Re-purge Edge Caches" : "Purge Edge Caches"}</span>
                </button>
              )}

              {modalTab === "SCHEMA" && (
                <a
                  href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(
                    `${getCanonicalOrigin()}/updates/${previewNotice.id}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Test in Google Rich Results</span>
                </a>
              )}

              {modalTab === "PUSH" && (
                <button
                  onClick={() => handleDispatchWebPush(previewNotice.id, true)}
                  disabled={dispatchingPushId === previewNotice.id}
                  className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs"
                >
                  <Bell className={`w-3.5 h-3.5 ${dispatchingPushId === previewNotice.id ? "animate-spin" : ""}`} />
                  <span>{dispatchingPushId === previewNotice.id ? "Broadcasting..." : pushStatusData?.isBroadcasted ? "Re-Dispatch Mobile Push" : "Dispatch Web Push Now"}</span>
                </button>
              )}

              <button
                onClick={() => handleBroadcastToRealtime(previewNotice.id, true)}
                disabled={broadcastingId === previewNotice.id}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-xs ml-auto"
                title="Broadcast instant WebSocket alert to all active student browser tabs"
              >
                <Zap className={`w-3.5 h-3.5 fill-black ${broadcastingId === previewNotice.id ? "animate-spin" : ""}`} />
                <span>{broadcastingId === previewNotice.id ? "Broadcasting..." : "Push Realtime Alert"}</span>
              </button>
            </div>

            {/* TAB CONTENT: EXTRACTED TEXT & ANALYSIS */}
            {modalTab === "TEXT" && (
              <>
                {/* Structured Cutoff Table if available */}
                {(() => {
                  const meta = previewNotice.pdfMetadata && typeof previewNotice.pdfMetadata === "object"
                    ? (previewNotice.pdfMetadata as Record<string, unknown>)
                    : null;
                  const cutoffs = meta?.cutoffs;
                  return cutoffs ? (
                    <div className="p-4 border-b border-gray-200 bg-white max-h-80 overflow-y-auto">
                      <CutoffTableWidget cutoffs={cutoffs as Record<string, unknown>} variant="light" />
                    </div>
                  ) : null;
                })()}

                {/* Structured Syllabus Difference if available */}
                {(() => {
                  const meta = previewNotice.pdfMetadata && typeof previewNotice.pdfMetadata === "object"
                    ? (previewNotice.pdfMetadata as Record<string, unknown>)
                    : null;
                  const diff = meta?.syllabusDiff;
                  return diff ? (
                    <div className="p-4 border-b border-gray-200 bg-white max-h-80 overflow-y-auto">
                      <SyllabusDiffWidget diff={diff as Record<string, unknown>} variant="light" />
                    </div>
                  ) : null;
                })()}

                {/* Extracted Content Body */}
                <div className="p-6 overflow-y-auto flex-1 font-mono text-xs text-gray-800 whitespace-pre-wrap leading-relaxed bg-gray-50/70 select-text">
                  {previewNotice.pdfText || "No text available for this document."}
                </div>
              </>
            )}

            {/* TAB CONTENT: TELEGRAM BROADCAST PREVIEW */}
            {modalTab === "TELEGRAM" && (
              <div className="p-6 overflow-y-auto flex-1 bg-gradient-to-b from-[#0e1621] to-[#17212b] text-white">
                <div className="max-w-xl mx-auto">
                  {/* Status header banner */}
                  <div className="flex items-center justify-between mb-3 text-xs">
                    <span className="font-mono text-blue-300 flex items-center gap-1.5">
                      <Send className="w-3.5 h-3.5" />
                      <span>Target: @PrepPlatformAlerts</span>
                    </span>
                    {telegramPreviewData?.isBroadcasted ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-600">
                        ✓ Broadcasted to Channel
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-900/80 text-amber-300 font-mono text-[10px] font-bold border border-amber-600">
                        ● Pending Broadcast
                      </span>
                    )}
                  </div>

                  {/* Telegram Message Bubble */}
                  <div className="bg-[#182533] rounded-2xl p-4 sm:p-5 shadow-xl border border-blue-900/40 text-sm leading-relaxed text-gray-100">
                    <div
                      className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-gray-200"
                      dangerouslySetInnerHTML={{
                        __html:
                          telegramPreviewData?.html ||
                          "Loading Telegram channel post preview..."
                      }}
                    />

                    {/* Inline Keyboard Action Buttons Mock */}
                    <div className="mt-4 pt-3 border-t border-gray-700/60 flex flex-col gap-2">
                      <div className="p-2 rounded-xl bg-blue-600/30 border border-blue-500/40 text-blue-300 text-center text-xs font-bold">
                        ⚡ Fast PDF Mirror (Anti-404)
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-xl bg-gray-700/40 border border-gray-600/40 text-gray-300 text-center font-semibold">
                          🌐 View on PrepPlatform
                        </div>
                        <div className="p-2 rounded-xl bg-gray-700/40 border border-gray-600/40 text-gray-300 text-center font-semibold">
                          👥 Share with Friends
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: WHATSAPP BROADCAST PREVIEW */}
            {modalTab === "WHATSAPP" && (
              <div className="p-6 overflow-y-auto flex-1 bg-[#0b141a] text-white">
                <div className="max-w-xl mx-auto">
                  {/* Status header banner */}
                  <div className="flex items-center justify-between mb-3 text-xs">
                    <span className="font-mono text-emerald-400 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Meta WhatsApp Cloud API &amp; Channels</span>
                    </span>
                    {whatsappPreviewData?.isBroadcasted ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-600">
                        ✓ Broadcasted to WhatsApp
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-900/80 text-amber-300 font-mono text-[10px] font-bold border border-amber-600">
                        ● Pending Broadcast
                      </span>
                    )}
                  </div>

                  {/* WhatsApp Message Bubble */}
                  <div className="bg-[#005c4b]/30 rounded-2xl p-4 sm:p-5 shadow-xl border border-emerald-700/40 text-sm leading-relaxed text-gray-100">
                    <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-gray-200 leading-relaxed">
                      {whatsappPreviewData?.markdown || "Loading WhatsApp message preview..."}
                    </pre>

                    {/* WhatsApp Action Buttons Mock */}
                    <div className="mt-4 pt-3 border-t border-emerald-700/40 flex flex-col gap-2">
                      <div className="p-2 rounded-xl bg-emerald-700/30 border border-emerald-500/40 text-emerald-300 text-center text-xs font-bold flex items-center justify-center gap-2">
                        <span>⚡ Fast PDF Download (Anti-404)</span>
                      </div>
                      <div className="p-2 rounded-xl bg-gray-800/60 border border-gray-700 text-gray-300 text-center text-xs font-semibold">
                        🌐 Live Portal &amp; Mock Tests
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: TWITTER (X) BROADCAST PREVIEW */}
            {modalTab === "TWITTER" && (
              <div className="p-6 overflow-y-auto flex-1 bg-black text-white">
                <div className="max-w-xl mx-auto">
                  {/* Status header banner */}
                  <div className="flex items-center justify-between mb-3 text-xs">
                    <span className="font-mono text-zinc-400 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                      </svg>
                      <span>Length: {socialPreviewData?.twitter?.characterCount ?? 0} / 280 chars</span>
                    </span>
                    {socialPreviewData?.twitter?.isBroadcasted ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-600">
                        ✓ Posted to X
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-900/80 text-amber-300 font-mono text-[10px] font-bold border border-amber-600">
                        ● Ready to Tweet
                      </span>
                    )}
                  </div>

                  {/* X Tweet Card Preview */}
                  <div className="bg-zinc-950 rounded-2xl p-5 border border-zinc-800 shadow-2xl space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-white text-sm">
                        PP
                      </div>
                      <div>
                        <div className="font-bold text-sm text-white flex items-center gap-1.5">
                          <span>PrepPlatform Exam Alerts</span>
                          <span className="text-blue-400 text-xs">✓</span>
                        </div>
                        <div className="text-zinc-500 text-xs">@PrepPlatformIn</div>
                      </div>
                    </div>

                    <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-zinc-100 leading-relaxed">
                      {socialPreviewData?.twitter?.text || "Loading Twitter post preview..."}
                    </pre>

                    {/* 1-Tap Browser Intent Action */}
                    {socialPreviewData?.twitter?.intentUrl && (
                      <div className="pt-3 border-t border-zinc-800 flex justify-end">
                        <a
                          href={socialPreviewData.twitter.intentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition-all flex items-center gap-1.5 shadow-md"
                        >
                          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                          </svg>
                          <span>Open in X Web Intent (1-Click)</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: REDDIT BROADCAST PREVIEW */}
            {modalTab === "REDDIT" && (
              <div className="p-6 overflow-y-auto flex-1 bg-[#0e1113] text-[#d7dadc]">
                <div className="max-w-xl mx-auto space-y-3">
                  {/* Status header banner */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-orange-400 flex items-center gap-1.5 font-bold">
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Target: {socialPreviewData?.reddit?.subreddit || "r/Indian_Academia"}</span>
                    </span>
                    {socialPreviewData?.reddit?.isBroadcasted ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-600">
                        ✓ Submitted to Reddit
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-900/80 text-amber-300 font-mono text-[10px] font-bold border border-amber-600">
                        ● Ready to Submit
                      </span>
                    )}
                  </div>

                  {/* Reddit Post Preview */}
                  <div className="bg-[#1a1a1b] rounded-2xl p-5 border border-[#343536] shadow-2xl space-y-3">
                    <div className="text-[11px] text-[#818384] font-mono">
                      Posted by u/PrepPlatformOfficial • Just now
                    </div>

                    <h4 className="font-bold text-sm sm:text-base text-white leading-snug">
                      {socialPreviewData?.reddit?.title || "Loading Reddit title..."}
                    </h4>

                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#d7dadc] leading-relaxed p-4 rounded-xl bg-[#121213] border border-[#272729]">
                      {socialPreviewData?.reddit?.markdownBody || "Loading Reddit markdown body..."}
                    </pre>

                    {/* 1-Tap Submit to Reddit */}
                    {socialPreviewData?.reddit?.intentUrl && (
                      <div className="pt-2 flex justify-end">
                        <a
                          href={socialPreviewData.reddit.intentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Submit to {socialPreviewData.reddit.subreddit} (1-Click)</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: PROGRAMMATIC SEO LANDING PAGE SYNC */}
            {modalTab === "SEO" && (
              <div className="p-6 overflow-y-auto flex-1 bg-gray-50 text-gray-900">
                <div className="max-w-2xl mx-auto space-y-5">
                  {/* Status Header */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                        <Globe className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider font-mono">
                          Programmatic SEO Landing Page
                        </div>
                        <div className="font-bold text-gray-900 text-base flex items-center gap-2">
                          <span>{seoSyncData?.matchedTitle || previewNotice.examName}</span>
                          {seoSyncData?.matchedSlug && (
                            <span className="text-xs font-mono font-normal text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                              /exams/{seoSyncData.matchedSlug}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {seoSyncData?.isSynced ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold font-mono border border-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Synced Live</span>
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold font-mono border border-amber-300">
                        ● Ready to Sync
                      </span>
                    )}
                  </div>

                  {/* Sync Parameters Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Box 1: Notice Type & Lifecycle Status */}
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
                      <div className="text-xs font-semibold text-gray-500 font-mono">LIFECYCLE TRANSITION</div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded bg-gray-100 text-gray-800 text-xs font-mono font-bold">
                          {previewNotice.updateType}
                        </span>
                        <span className="text-gray-400">→</span>
                        <span className="px-2 py-1 rounded bg-teal-50 text-teal-800 text-xs font-mono font-bold border border-teal-200">
                          {seoSyncData?.syncMeta?.statusTransition ||
                            (previewNotice.updateType === "ADMIT_CARD" ? "ADMIT_CARD_OUT" :
                             previewNotice.updateType === "RESULT" ? "RESULT_DECLARED" :
                             previewNotice.updateType === "EXAM_DATE" ? "EXAM_ONGOING" :
                             previewNotice.updateType === "APPLICATION_FORM" ? "APPLICATION_ACTIVE" : "DETAILS_ACTIVE")}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Automatically updates Google SEO title, active badge, and schema status.
                      </p>
                    </div>

                    {/* Box 2: Direct Download Injection */}
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
                      <div className="text-xs font-semibold text-gray-500 font-mono">DIRECT DOWNLOAD LINK</div>
                      <div className="text-xs font-mono text-gray-700 truncate" title={previewNotice.cloudMirrorUrl || previewNotice.officialUrl}>
                        {previewNotice.cloudMirrorUrl ? "⚡ Supabase CDN Mirror Active" : "🌐 Official Portal URL"}
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Injected straight into landing page hero download button for zero student 404s.
                      </p>
                    </div>
                  </div>

                  {/* Revalidated Paths Card */}
                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
                    <div className="text-xs font-semibold text-gray-500 font-mono">NEXT.JS ISR CACHE PURGE PATHS</div>
                    <div className="flex flex-wrap gap-2">
                      {(seoSyncData?.syncMeta?.revalidatedPaths || [
                        `/exams/${seoSyncData?.matchedSlug || 'slug'}`,
                        '/sitemap.xml',
                        '/'
                      ]).map((path) => (
                        <span key={path} className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 text-xs font-mono font-semibold border border-gray-200">
                          ⚡ {path}
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] text-gray-500">
                      On-demand ISR revalidation purges Next.js edge HTML caches instantly upon notice publication.
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 flex items-center justify-between">
                    {seoSyncData?.matchedSlug ? (
                      <a
                        href={`/exams/${seoSyncData.matchedSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                      >
                        <Globe className="w-3.5 h-3.5 text-teal-400" />
                        <span>Open /exams/{seoSyncData.matchedSlug}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                      </a>
                    ) : (
                      <div className="text-xs text-amber-700 font-mono">Resolving matching slug...</div>
                    )}

                    <button
                      onClick={() => handleSyncToSeoPage(previewNotice.id)}
                      disabled={syncingSeoId === previewNotice.id}
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <Globe className={`w-3.5 h-3.5 ${syncingSeoId === previewNotice.id ? "animate-spin" : ""}`} />
                      <span>{syncingSeoId === previewNotice.id ? "Syncing..." : seoSyncData?.isSynced ? "Re-sync SEO Page" : "Sync With SEO Page"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: MULTI-TIER EDGE INVALIDATION (CLOUDFLARE + VERCEL + NEXT.JS ISR) */}
            {modalTab === "EDGE" && (
              <div className="p-6 overflow-y-auto flex-1 bg-gray-50 text-gray-900">
                <div className="max-w-2xl mx-auto space-y-5">
                  {/* Status Header */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-800">
                        <Server className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider font-mono">
                          Multi-Tier Edge Invalidation
                        </div>
                        <div className="font-bold text-gray-900 text-base flex items-center gap-2">
                          <span>Edge Cache Delivery Network</span>
                          {edgePurgeData?.purgeMeta?.totalLatencyMs !== undefined && (
                            <span className="text-xs font-mono font-normal text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                              ⚡ {edgePurgeData.purgeMeta.totalLatencyMs}ms purge SLA
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {edgePurgeData?.isPurged ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold font-mono border border-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Edge Invalidated</span>
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold font-mono border border-amber-300">
                        ● Ready to Purge
                      </span>
                    )}
                  </div>

                  {/* Multi-Tier Edge Status Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Tier 1: Cloudflare CDN */}
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 font-mono">CLOUDFLARE CDN</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200">
                          {edgePurgeData?.purgeMeta?.cloudflareStatus || "READY"}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-gray-900">Edge PoP Purge</div>
                      <p className="text-[11px] text-gray-500">
                        Purges cached files across global CDN edge nodes nationwide.
                      </p>
                    </div>

                    {/* Tier 2: Next.js ISR */}
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 font-mono">NEXT.JS ISR</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {edgePurgeData?.purgeMeta?.nextjsStatus || "READY"}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-gray-900">Tag &amp; Path Purge</div>
                      <p className="text-[11px] text-gray-500">
                        On-demand revalidation on serverless instances.
                      </p>
                    </div>

                    {/* Tier 3: Vercel Edge */}
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500 font-mono">VERCEL EDGE</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
                          {edgePurgeData?.purgeMeta?.vercelStatus || "READY"}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-gray-900">Edge Middleware</div>
                      <p className="text-[11px] text-gray-500">
                        Deployment edge cache bypass &amp; revalidation.
                      </p>
                    </div>
                  </div>

                  {/* Purged Paths List */}
                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-2">
                    <div className="text-xs font-semibold text-gray-500 font-mono">TARGET CANONICAL PATHS PURGED</div>
                    <div className="flex flex-wrap gap-2">
                      {(edgePurgeData?.purgeMeta?.purgedPaths || [
                        "/updates",
                        "/",
                        "/sitemap.xml",
                        "/library",
                        `/updates/${previewNotice.id}`,
                        `/updates/${previewNotice.id}/check`
                      ]).map((path) => (
                        <span key={path} className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 text-xs font-mono font-semibold border border-gray-200">
                          ⚡ {path}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 flex items-center justify-between">
                    <div className="text-xs text-gray-500 font-mono">
                      {edgePurgeData?.purgeMeta?.purgedAt ? (
                        <span>Last purged: {new Date(edgePurgeData.purgeMeta.purgedAt).toLocaleString("en-IN")}</span>
                      ) : (
                        <span>Ready for sub-second edge invalidation</span>
                      )}
                    </div>

                    <button
                      onClick={() => handlePurgeEdgeCaches(previewNotice.id)}
                      disabled={purgingEdgeId === previewNotice.id}
                      className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <Server className={`w-3.5 h-3.5 ${purgingEdgeId === previewNotice.id ? "animate-spin" : ""}`} />
                      <span>{purgingEdgeId === previewNotice.id ? "Purging Edge..." : edgePurgeData?.isPurged ? "Re-purge Edge Caches" : "Purge Edge Caches Now"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: GOOGLE RICH SNIPPETS (SCHEMA.ORG JSON-LD) */}
            {modalTab === "SCHEMA" && (
              <div className="p-6 overflow-y-auto flex-1 bg-gray-50 text-gray-900">
                <div className="max-w-2xl mx-auto space-y-5">
                  {/* Status & Eligibility Banner */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700">
                        <Code2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                          <span>Google Rich Snippets v2026</span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                            VALID JSON-LD
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Injected directly into <code className="bg-gray-100 px-1 py-0.5 rounded">&lt;head&gt;</code> for Google Search, News & Discover.
                        </p>
                      </div>
                    </div>

                    <a
                      href={`/updates/${previewNotice.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-xs font-semibold text-gray-700 flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-gray-500" />
                      <span>View Notice Page</span>
                    </a>
                  </div>

                  {/* Schema 1: NewsArticle */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900 font-mono">1. NewsArticle Schema</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold">
                          Google Top Stories
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          const bundle = generateNoticeSchemaBundle(previewNotice);
                          copyToClipboard(serializeJsonLd(bundle.newsArticle));
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:bg-gray-50 text-gray-600 flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy JSON</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-gray-900 text-emerald-400 rounded-xl text-xs font-mono overflow-x-auto max-h-48 border border-gray-800">
                      {serializeJsonLd(generateNoticeSchemaBundle(previewNotice).newsArticle)}
                    </pre>
                  </div>

                  {/* Schema 2: SpecialAnnouncement */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900 font-mono">2. SpecialAnnouncement Schema</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          Urgent Govt Notice
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          const bundle = generateNoticeSchemaBundle(previewNotice);
                          copyToClipboard(serializeJsonLd(bundle.specialAnnouncement));
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:bg-gray-50 text-gray-600 flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy JSON</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-gray-900 text-amber-300 rounded-xl text-xs font-mono overflow-x-auto max-h-48 border border-gray-800">
                      {serializeJsonLd(generateNoticeSchemaBundle(previewNotice).specialAnnouncement)}
                    </pre>
                  </div>

                  {/* Schema 3: BreadcrumbList */}
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-900 font-mono">3. BreadcrumbList Schema</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-semibold">
                          SERP Breadcrumb
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          const bundle = generateNoticeSchemaBundle(previewNotice);
                          copyToClipboard(serializeJsonLd(bundle.breadcrumb));
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:bg-gray-50 text-gray-600 flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy JSON</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-gray-900 text-sky-300 rounded-xl text-xs font-mono overflow-x-auto max-h-40 border border-gray-800">
                      {serializeJsonLd(generateNoticeSchemaBundle(previewNotice).breadcrumb)}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: WEB PUSH LOCKSCREEN ALERTS (SUBPHASE 5.1) */}
            {modalTab === "PUSH" && (
              <div className="space-y-6">
                {/* Status Banner */}
                <div className="p-4 rounded-xl border bg-purple-50 border-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <BellRing className="w-5 h-5 text-purple-600" />
                      <h4 className="text-sm font-bold text-gray-950">W3C Web Push & VAPID Broadcast Engine</h4>
                      {pushStatusData?.isBroadcasted ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          <span>DISPATCHED LIVE</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold">
                          READY FOR PUSH
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      Sends high-priority push payloads to subscribed student mobile lockscreens and desktop browsers.
                    </p>
                  </div>

                  <button
                    onClick={() => handleDispatchWebPush(previewNotice.id, true)}
                    disabled={dispatchingPushId === previewNotice.id}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50 shrink-0"
                  >
                    <Bell className={`w-4 h-4 ${dispatchingPushId === previewNotice.id ? "animate-spin" : ""}`} />
                    <span>{dispatchingPushId === previewNotice.id ? "Broadcasting..." : pushStatusData?.isBroadcasted ? "Re-Dispatch Mobile Push" : "Dispatch Web Push Now"}</span>
                  </button>
                </div>

                {/* Telemetry Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                    <span className="text-[11px] font-medium text-gray-500 block">Active Subscribers</span>
                    <span className="text-xl font-black text-gray-950 mt-1 block">
                      {pushSubscriberCount?.activeCount ?? "..."}
                    </span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      Total registered: {pushSubscriberCount?.totalCount ?? 0}
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                    <span className="text-[11px] font-medium text-gray-500 block">Last Push Delivery</span>
                    <span className="text-xl font-black text-purple-700 mt-1 block">
                      {pushStatusData?.pushMeta?.sentCount ?? 0}
                    </span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      Sent directly to devices
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                    <span className="text-[11px] font-medium text-gray-500 block">Failed / Dead Endpoints</span>
                    <span className="text-xl font-black text-red-600 mt-1 block">
                      {pushStatusData?.pushMeta?.failedCount ?? 0}
                    </span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      Pruned: {pushStatusData?.pushMeta?.expiredCount ?? 0}
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                    <span className="text-[11px] font-medium text-gray-500 block">Dispatched Timestamp</span>
                    <span className="text-xs font-mono font-bold text-gray-800 mt-2 block truncate">
                      {pushStatusData?.pushMeta?.dispatchedAt
                        ? new Date(pushStatusData.pushMeta.dispatchedAt).toLocaleTimeString("en-IN")
                        : "Not yet sent"}
                    </span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      {pushStatusData?.pushMeta?.isSimulated ? "Sandbox Delivery" : "VAPID Production"}
                    </span>
                  </div>
                </div>

                {/* Mobile Lockscreen Notification Card Mockup */}
                <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800 text-white space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <span className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-purple-400" />
                      Mobile Lockscreen Notification Preview
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
                      ServiceWorker (sw.js)
                    </span>
                  </div>

                  {(() => {
                    const payload = formatWebPushPayload(previewNotice, getCanonicalOrigin());
                    return (
                      <div className="max-w-md mx-auto bg-zinc-800/90 backdrop-blur-md rounded-2xl p-4 border border-zinc-700/60 shadow-2xl space-y-3">
                        <div className="flex items-center justify-between text-zinc-400 text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-md bg-purple-600 flex items-center justify-center text-[10px] font-bold text-white">
                              P
                            </div>
                            <span className="font-semibold text-zinc-300">PrepPlatform</span>
                            <span className="text-[10px] text-zinc-500">• Now</span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500">notice-{previewNotice.id.slice(0, 6)}</span>
                        </div>

                        <div>
                          <h5 className="text-sm font-bold text-white leading-tight">{payload.title}</h5>
                          <p className="text-xs text-zinc-300 mt-1 leading-relaxed">{payload.body}</p>
                        </div>

                        {payload.actions && payload.actions.length > 0 && (
                          <div className="flex items-center gap-2 pt-2 border-t border-zinc-700/50">
                            {payload.actions.map((act) => (
                              <span
                                key={act.action}
                                className="px-2.5 py-1 bg-zinc-700/60 text-zinc-200 rounded-lg text-[11px] font-semibold border border-zinc-600/50"
                              >
                                {act.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-200 bg-white rounded-b-2xl flex items-center justify-between">
              <div className="text-[11px] text-gray-400 font-mono">
                {previewNotice.pdfText ? `${previewNotice.pdfText.length} characters transcribed` : ""}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyToClipboard(previewNotice.pdfText || "")}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-xs font-semibold text-gray-700 flex items-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied!" : "Copy Text"}</span>
                </button>

                {previewNotice.cloudMirrorUrl ? (
                  <a
                    href={previewNotice.cloudMirrorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 border border-emerald-300 flex items-center gap-1.5 transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5 fill-current text-emerald-600" />
                    <span>View CDN Mirror</span>
                  </a>
                ) : (
                  <button
                    onClick={() => handleMirrorPdf(previewNotice.id)}
                    disabled={mirroringId === previewNotice.id}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 border border-emerald-300 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <CloudUpload className={`w-3.5 h-3.5 ${mirroringId === previewNotice.id ? "animate-spin" : ""}`} />
                    <span>{mirroringId === previewNotice.id ? "Mirroring..." : "Mirror to CDN"}</span>
                  </button>
                )}

                <a
                  href={previewNotice.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 flex items-center gap-1.5 transition-colors"
                >
                  <span>Open PDF</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  onClick={() => setPreviewNotice(null)}
                  className="px-4 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
