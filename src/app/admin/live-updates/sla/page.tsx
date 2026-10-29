import React from "react";
import Link from "next/link";
import { ArrowLeft, Radio } from "lucide-react";
import SlaAnalyticsDashboard from "@/components/SlaAnalyticsDashboard";
import { getSlaAnalyticsAction } from "@/actions/examUpdates";

export const metadata = {
  title: "SLA & Latency Telemetry Desk | Admin Control Room",
  description: "Executive SLA compliance, pipeline waterfall breakdown, and government portal latency benchmark.",
};

export default async function AdminSlaAnalyticsPage() {
  const slaRes = await getSlaAnalyticsAction({ days: 30 });
  const initialSummary = slaRes.success ? slaRes.data : undefined;

  return (
    <div className="min-h-screen bg-black font-sans p-6 sm:p-10 text-white selection:bg-white selection:text-black">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-900">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/live-updates"
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 text-zinc-400 hover:text-white transition-colors"
              title="Back to Sentinel Desk"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
                  Executive Telemetry
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono font-bold">
                  SLA &lt; 5m Active
                </span>
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white mt-0.5 flex items-center gap-2">
                <span>Latency & Competitive SLA Operations Desk</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/admin/live-updates"
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white transition-colors flex items-center gap-2"
            >
              <Radio className="w-3.5 h-3.5 text-red-500 animate-pulse" />
              <span>Live Sentinel Desk</span>
            </Link>
          </div>
        </div>

        {/* Dashboard Mount */}
        <SlaAnalyticsDashboard initialSummary={initialSummary} />

      </div>
    </div>
  );
}
