"use client";

// ============================================================================
// FILE: src/components/SlaAnalyticsDashboard.tsx
// PURPOSE: Executive Latency & SLA Analytics Dashboard (Subphase 5.4).
//          Visualizes end-to-end timing deltas, pipeline stage latency,
//          and government portal speed rankings against the < 5 minute SLA.
// ============================================================================

import React, { useState, useEffect, useCallback, useTransition } from "react";
import {
  Activity,
  Clock,
  Zap,
  Globe,
  RefreshCw,
  Layers,
  ShieldCheck,
  Server,
  Filter,
} from "lucide-react";
import { SlaAnalyticsSummary } from "@/lib/sentinel/sla-types";
import { getSlaAnalyticsAction } from "@/actions/examUpdates";

interface SlaAnalyticsDashboardProps {
  initialSummary?: SlaAnalyticsSummary;
  className?: string;
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "0s";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSecs = seconds % 60;
  return remainingSecs > 0 ? `${minutes}m ${remainingSecs}s` : `${minutes}m`;
}

function formatTimestamp(isoStr: string | null): string {
  if (!isoStr) return "N/A";
  const d = new Date(isoStr);
  return d.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SlaAnalyticsDashboard({
  initialSummary,
  className = "",
}: SlaAnalyticsDashboardProps) {
  const [summary, setSummary] = useState<SlaAnalyticsSummary | null>(initialSummary || null);
  const [selectedPortal, setSelectedPortal] = useState<string>("ALL");
  const [selectedTimeframe, setSelectedTimeframe] = useState<number>(30); // 30 days
  const [isPending, startTransition] = useTransition();

  const fetchSummary = useCallback((portal: string, days: number) => {
    startTransition(async () => {
      const res = await getSlaAnalyticsAction({ portal, days });
      if (res.success && res.data) {
        setSummary(res.data);
      }
    });
  }, []);

  useEffect(() => {
    if (!initialSummary) {
      fetchSummary("ALL", 30);
    }
  }, [initialSummary, fetchSummary]);

  const handlePortalChange = (portal: string) => {
    setSelectedPortal(portal);
    fetchSummary(portal, selectedTimeframe);
  };

  const handleTimeframeChange = (days: number) => {
    setSelectedTimeframe(days);
    fetchSummary(selectedPortal, days);
  };

  if (!summary) {
    return (
      <div className="py-20 text-center">
        <RefreshCw className="w-8 h-8 text-zinc-500 animate-spin mx-auto mb-3" />
        <p className="text-xs text-zinc-400">Loading SLA telemetry and latency analytics...</p>
      </div>
    );
  }

  const isCompliant = summary.complianceRate >= 95.0;

  return (
    <div className={`space-y-8 ${className}`}>
      
      {/* 1. TOP HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-950 p-6 rounded-2xl border border-zinc-850 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              SLA Telemetry & Latency Dashboard
            </h2>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Target &lt; 5m Guarantee
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Real-time monitoring of time deltas between official government portal uploads,
            Gemini Vision OCR extraction, asset mirroring, and multi-channel student alerts.
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Portal Filter */}
          <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5">
            <Filter className="w-3.5 h-3.5 text-zinc-400" />
            <select
              value={selectedPortal}
              onChange={(e) => handlePortalChange(e.target.value)}
              className="bg-transparent text-xs text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-zinc-900 text-white">All Govt Portals</option>
              {summary.portalBenchmarks.map((p) => (
                <option key={p.portal} value={p.portal} className="bg-zinc-900 text-white">
                  {p.portal}
                </option>
              ))}
            </select>
          </div>

          {/* Timeframe Filter */}
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            {[
              { label: "7D", val: 7 },
              { label: "30D", val: 30 },
              { label: "90D", val: 90 },
            ].map((tf) => (
              <button
                key={tf.val}
                onClick={() => handleTimeframeChange(tf.val)}
                className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-lg transition-colors cursor-pointer ${
                  selectedTimeframe === tf.val
                    ? "bg-white text-black font-semibold"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => fetchSummary(selectedPortal, selectedTimeframe)}
            disabled={isPending}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh SLA Metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2. EXECUTIVE METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: SLA Compliance */}
        <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>5-Min SLA Compliance</span>
            <ShieldCheck className={`w-4 h-4 ${isCompliant ? "text-emerald-400" : "text-amber-400"}`} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-black tracking-tight ${isCompliant ? "text-emerald-400" : "text-amber-400"}`}>
              {summary.complianceRate}%
            </span>
            <span className="text-xs text-zinc-500 font-mono">
              ({summary.compliantCount}/{summary.totalNotices})
            </span>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isCompliant ? "bg-emerald-400" : "bg-amber-400"}`} />
            <span className="text-[11px] text-zinc-400">
              {isCompliant ? "Competitive SLA honored" : "Exceeding target threshold"}
            </span>
          </div>
        </div>

        {/* Card 2: Average End-to-End Latency */}
        <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Avg Pipeline Latency</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white tracking-tight">
              {formatDuration(summary.avgEndToEndSlaMs)}
            </span>
            <span className="text-xs text-zinc-500 font-mono">
              ({Math.round(summary.avgEndToEndSlaMs / 1000)}s)
            </span>
          </div>
          <p className="mt-3 text-[11px] text-zinc-400">
            Govt portal upload → student alert
          </p>
        </div>

        {/* Card 3: Fastest Detection Record */}
        <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Fastest Detection Record</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-400 tracking-tight">
              {formatDuration(summary.minEndToEndSlaMs)}
            </span>
            <span className="text-xs text-zinc-500 font-mono">
              ({Math.round(summary.minEndToEndSlaMs / 1000)}s)
            </span>
          </div>
          <p className="mt-3 text-[11px] text-zinc-400">
            Peak Sentinel detection speed
          </p>
        </div>

        {/* Card 4: Portals Monitored */}
        <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <span>Portals Monitored</span>
            <Globe className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white tracking-tight">
              {summary.portalBenchmarks.length}
            </span>
            <span className="text-xs text-zinc-500">active portals</span>
          </div>
          <p className="mt-3 text-[11px] text-zinc-400">
            Autonomous scraper sweep active
          </p>
        </div>
      </div>

      {/* 3. STAGE LATENCY WATERFALL BREAKDOWN */}
      <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide uppercase font-mono flex items-center gap-2">
              <Layers className="w-4 h-4 text-zinc-400" />
              <span>Pipeline Stage Latency Breakdown (Waterfall)</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Average time spent in each automated phase from government portal detection to multi-channel broadcast.
            </p>
          </div>
          <span className="text-xs font-mono font-medium text-zinc-400">
            Total Avg: {formatDuration(summary.avgEndToEndSlaMs)}
          </span>
        </div>

        {/* Segmented Progress Bar */}
        <div className="h-3 w-full rounded-full bg-zinc-900 overflow-hidden flex mb-6 p-0.5">
          <div
            style={{ width: `${summary.stageBreakdown[0]?.percentage || 65}%` }}
            className="h-full rounded-l-full bg-blue-500 transition-all"
            title={`Ingestion: ${summary.stageBreakdown[0]?.percentage}%`}
          />
          <div
            style={{ width: `${summary.stageBreakdown[1]?.percentage || 18}%` }}
            className="h-full bg-purple-500 transition-all"
            title={`PDF Inspection: ${summary.stageBreakdown[1]?.percentage}%`}
          />
          <div
            style={{ width: `${summary.stageBreakdown[2]?.percentage || 10}%` }}
            className="h-full bg-emerald-500 transition-all"
            title={`Asset Mirror: ${summary.stageBreakdown[2]?.percentage}%`}
          />
          <div
            style={{ width: `${summary.stageBreakdown[3]?.percentage || 7}%` }}
            className="h-full rounded-r-full bg-amber-500 transition-all"
            title={`Broadcast Ring: ${summary.stageBreakdown[3]?.percentage}%`}
          />
        </div>

        {/* Stage Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Stage 1 */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-850">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-blue-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" /> Stage 1: Ingestion
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {summary.stageBreakdown[0]?.percentage}%
              </span>
            </div>
            <div className="text-base font-bold text-white font-mono mt-1">
              {formatDuration(summary.stageBreakdown[0]?.avgMs || 0)}
            </div>
            <p className="text-[10px] text-zinc-500 mt-1">Sentinel scrape & portal ingest</p>
          </div>

          {/* Stage 2 */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-850">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-purple-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-500" /> Stage 2: OCR & PDF
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {summary.stageBreakdown[1]?.percentage}%
              </span>
            </div>
            <div className="text-base font-bold text-white font-mono mt-1">
              {formatDuration(summary.stageBreakdown[1]?.avgMs || 0)}
            </div>
            <p className="text-[10px] text-zinc-500 mt-1">Gemini Vision OCR extraction</p>
          </div>

          {/* Stage 3 */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-850">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Stage 3: CDN Mirror
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {summary.stageBreakdown[2]?.percentage}%
              </span>
            </div>
            <div className="text-base font-bold text-white font-mono mt-1">
              {formatDuration(summary.stageBreakdown[2]?.avgMs || 0)}
            </div>
            <p className="text-[10px] text-zinc-500 mt-1">Supabase storage upload</p>
          </div>

          {/* Stage 4 */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-850">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-amber-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Stage 4: Broadcast Ring
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {summary.stageBreakdown[3]?.percentage}%
              </span>
            </div>
            <div className="text-base font-bold text-white font-mono mt-1">
              {formatDuration(summary.stageBreakdown[3]?.avgMs || 0)}
            </div>
            <p className="text-[10px] text-zinc-500 mt-1">8-way concurrent dispatch</p>
          </div>
        </div>
      </div>

      {/* 4. GOVERNMENT PORTAL SPEED RANKINGS */}
      <div className="bg-zinc-950 border border-zinc-850 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-zinc-850 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide uppercase font-mono flex items-center gap-2">
              <Globe className="w-4 h-4 text-zinc-400" />
              <span>Government Portal Benchmark Leaderboard</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Comparative latency, circular volume, and SLA compliance score across monitored government bodies.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/70 border-b border-zinc-850 text-zinc-400 font-mono text-[11px] uppercase">
              <tr>
                <th className="py-3 px-5 font-semibold">Govt Portal Domain</th>
                <th className="py-3 px-5 font-semibold">Notices</th>
                <th className="py-3 px-5 font-semibold">Avg Detection Delta</th>
                <th className="py-3 px-5 font-semibold">Fastest</th>
                <th className="py-3 px-5 font-semibold">&lt; 5m Compliance</th>
                <th className="py-3 px-5 font-semibold">Health Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-zinc-300">
              {summary.portalBenchmarks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500">
                    No portal benchmark data recorded for this selection.
                  </td>
                </tr>
              ) : (
                summary.portalBenchmarks.map((p) => (
                  <tr key={p.portal} className="hover:bg-zinc-900/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-white flex items-center gap-2">
                      <Server className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{p.portal}</span>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-zinc-400">{p.totalNotices}</td>
                    <td className="py-3.5 px-5 font-mono font-medium text-white">
                      {formatDuration(p.avgDetectionSlaMs)}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-amber-400">
                      {formatDuration(p.minDetectionSlaMs)}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-semibold">
                      <span className={p.complianceRate >= 95 ? "text-emerald-400" : "text-amber-400"}>
                        {p.complianceRate}%
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      {p.healthStatus === "EXCELLENT" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono font-bold">
                          ⚡ EXCELLENT
                        </span>
                      ) : p.healthStatus === "GOOD" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-mono font-bold">
                          ⏱️ GOOD
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[10px] font-mono font-bold">
                          ⚠️ AT RISK
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. LIVE CIRCULAR SLA AUDIT LOG */}
      <div className="bg-zinc-950 border border-zinc-850 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-zinc-850 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide uppercase font-mono flex items-center gap-2">
              <Clock className="w-4 h-4 text-zinc-400" />
              <span>Live Circular SLA Audit Trail (Last 30 Records)</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Itemized inspection of individual government updates and verified end-to-end delivery speed.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/70 border-b border-zinc-850 text-zinc-400 font-mono text-[11px] uppercase">
              <tr>
                <th className="py-3 px-5 font-semibold">Exam & Title</th>
                <th className="py-3 px-5 font-semibold">Portal</th>
                <th className="py-3 px-5 font-semibold">Govt Release</th>
                <th className="py-3 px-5 font-semibold">Sentinel Delta</th>
                <th className="py-3 px-5 font-semibold">Total Pipeline</th>
                <th className="py-3 px-5 font-semibold">SLA Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-zinc-300">
              {summary.recentNotices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500">
                    No circular latency records found.
                  </td>
                </tr>
              ) : (
                summary.recentNotices.map((n) => (
                  <tr key={n.id} className="hover:bg-zinc-900/30 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-white max-w-xs truncate">{n.title}</div>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-2 mt-0.5">
                        <span className="font-mono">{n.examName}</span>
                        <span>•</span>
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                          {n.updateType}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-zinc-400 text-[11px]">
                      {n.sourcePortal.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-zinc-400 text-[11px]">
                      {formatTimestamp(n.publishedAt || n.detectedAt)}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-medium text-white">
                      {formatDuration(n.detectionSlaMs)}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-white">
                      {formatDuration(n.totalPipelineMs)}
                    </td>
                    <td className="py-3.5 px-5">
                      {n.slaStatus === "FAST" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono font-bold">
                          ⚡ &lt; 2m FAST
                        </span>
                      ) : n.slaStatus === "HEALTHY" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-mono font-bold">
                          ⏱️ &lt; 5m HEALTHY
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[10px] font-mono font-bold">
                          ⚠️ BREACHED
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
