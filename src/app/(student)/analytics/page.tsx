"use client";

import React, { useEffect, useState } from "react";
import { BarChart2, Compass, Layers, Zap } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { getDeepAnalyticsAction } from "@/actions/analytics";
import { AppleBadge, AppleCard, AppleSegmentedControl } from "@/components/ui";
import AnalyticsOverviewTab from "@/components/analytics/AnalyticsOverviewTab";
import AnalyticsChaptersTab from "@/components/analytics/AnalyticsChaptersTab";
import AnalyticsBehaviorTab from "@/components/analytics/AnalyticsBehaviorTab";
import type {
  AnalyticsScope,
  DeepAnalyticsResponse,
} from "@/lib/analytics/deepAnalyticsEngine";

const DEEP_CACHE_PREFIX = "prepplatform_deep_analytics_v1_";

type AnalyticsTabId = "OVERVIEW" | "CHAPTERS" | "BEHAVIOR";

/**
 * Student Diagnostics Hub (/analytics).
 * Features 3 clean progressive tabs (Overview, Chapters & ROI, Speed & Behavior)
 * and instant 0ms scope switching across All Attempts, Full Mocks, and Chapter Drills.
 */
export default function AnalyticsPage() {
  const { user, targetExam, loading: userLoading } = useUser();

  const [activeTab, setActiveTab] = useState<AnalyticsTabId>("OVERVIEW");
  const [scope, setScope] = useState<AnalyticsScope>("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("All Years");

  const [deepData, setDeepData] = useState<DeepAnalyticsResponse | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(
          `${DEEP_CACHE_PREFIX}${targetExam || "SSC CGL (Tier 1)"}`
        );
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return null;
  });

  const [loading, setLoading] = useState<boolean>(() => !deepData);

  useEffect(() => {
    if (userLoading) return;

    let isMounted = true;
    const activeUserId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
    const resolvedExam = targetExam || "SSC CGL (Tier 1)";

    if (!deepData || deepData.targetExam !== resolvedExam) {
      try {
        const cached = localStorage.getItem(`${DEEP_CACHE_PREFIX}${resolvedExam}`);
        if (cached) {
          setDeepData(JSON.parse(cached));
          setLoading(false);
        } else {
          setLoading(true);
        }
      } catch {
        setLoading(true);
      }
    }

    getDeepAnalyticsAction(activeUserId, resolvedExam)
      .then((res) => {
        if (!isMounted) return;
        if (res.success) {
          setDeepData(res);
          try {
            localStorage.setItem(
              `${DEEP_CACHE_PREFIX}${resolvedExam}`,
              JSON.stringify(res)
            );
          } catch {}
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch deep analytics:", err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userLoading, user?.id, targetExam]);

  if (loading && !deepData) {
    return (
      <div className="min-h-full pb-12 max-w-5xl mx-auto px-1 sm:px-4 pt-2 font-sans space-y-6 animate-pulse">
        <div className="space-y-3 pb-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <div className="w-32 h-6 bg-zinc-200 dark:bg-white/[0.06] rounded-full" />
          <div className="w-48 h-8 bg-zinc-200 dark:bg-white/[0.06] rounded-xl" />
          <div className="w-full max-w-md h-10 bg-zinc-200/70 dark:bg-white/[0.05] rounded-xl" />
        </div>
        <AppleCard className="space-y-4">
          <div className="w-44 h-5 bg-zinc-200 dark:bg-white/[0.06] rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-zinc-100 dark:bg-white/[0.03]" />
            ))}
          </div>
        </AppleCard>
      </div>
    );
  }

  const activeBundle = deepData?.scopes?.[scope];
  const counts = deepData?.countsByScope || { ALL: 0, MOCK: 0, DRILL: 0 };

  return (
    <div className="min-h-full pb-12 max-w-5xl mx-auto px-1 sm:px-4 pt-2 font-sans space-y-5">
      {/* ── HEADER & ATTEMPT SCOPE SWITCHER ────────────────────────────── */}
      <div className="border-b border-zinc-200/80 dark:border-white/[0.08] pb-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <AppleBadge variant="emerald" dot className="mb-2">
              {targetExam || "Official PYQ Engine"}
            </AppleBadge>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Analysis
            </h1>
            <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-1">
              Cutoff calibration, high-yield chapter ROI, and CBT behavioral pacing
            </p>
          </div>

          {/* Scope Toggle: All Attempts vs Full Mocks vs Chapter Drills */}
          <AppleSegmentedControl
            size="sm"
            activeId={scope}
            onChange={(id) => setScope(id as AnalyticsScope)}
            options={[
              { id: "ALL", label: "All", count: counts.ALL },
              { id: "MOCK", label: "Mocks", count: counts.MOCK },
              { id: "DRILL", label: "Drills", count: counts.DRILL },
            ]}
            className="self-start sm:self-auto"
          />
        </div>

        {/* 3 Primary Navigation Tabs */}
        <AppleSegmentedControl
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as AnalyticsTabId)}
          options={[
            {
              id: "OVERVIEW",
              label: "Overview",
              icon: <Compass className="w-3.5 h-3.5" />,
            },
            {
              id: "CHAPTERS",
              label: "Chapters & ROI",
              shortLabel: "Chapters",
              icon: <Layers className="w-3.5 h-3.5" />,
            },
            {
              id: "BEHAVIOR",
              label: "Speed & Behavior",
              shortLabel: "Behavior",
              icon: <Zap className="w-3.5 h-3.5" />,
            },
          ]}
          className="w-full sm:w-auto"
        />
      </div>

      {/* ── ACTIVE TAB CONTENT ─────────────────────────────────────────── */}
      {!activeBundle ? (
        <AppleCard className="text-center py-10">
          <BarChart2 className="w-7 h-7 text-zinc-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
            Analytics Engine Calibrating
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Unable to load diagnostics for {targetExam || "this exam"} right now.
          </p>
        </AppleCard>
      ) : (
        <>
          {activeTab === "OVERVIEW" && (
            <AnalyticsOverviewTab
              bundle={activeBundle}
              targetExam={targetExam || "Official"}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              onOpenChaptersTab={() => setActiveTab("CHAPTERS")}
            />
          )}

          {activeTab === "CHAPTERS" && (
            <AnalyticsChaptersTab
              bundle={activeBundle}
              targetExam={targetExam || "Official"}
            />
          )}

          {activeTab === "BEHAVIOR" && (
            <AnalyticsBehaviorTab
              bundle={activeBundle}
              selectedYear={selectedYear}
            />
          )}
        </>
      )}
    </div>
  );
}
