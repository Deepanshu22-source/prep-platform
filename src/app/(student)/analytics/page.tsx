"use client";

import React, { useEffect, useState } from "react";
import { BarChart2 } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { getDeepAnalyticsAction } from "@/actions/analytics";
import { AppleCard, AppleSegmentedControl } from "@/components/ui";
import ScoreboardHeroCard from "@/components/analytics/ScoreboardHeroCard";
import ScoreProgressionCard from "@/components/analytics/ScoreProgressionCard";
import SubjectChapterTreeCard from "@/components/analytics/SubjectChapterTreeCard";
import SpeedMistakeCoachCard from "@/components/analytics/SpeedMistakeCoachCard";
import type {
  AnalyticsScope,
  DeepAnalyticsResponse,
} from "@/lib/analytics/deepAnalyticsEngine";

const DEEP_CACHE_PREFIX = "prepplatform_deep_analytics_v2_";

/**
 * Student Analytics Hub (/analytics).
 * Combines Testbook's instant scoreboard & score progression with MARKS App's
 * expandable Subject -> Chapter tree and plain-English speed & mistake coaching.
 */
export default function AnalyticsPage() {
  const { user, targetExam, loading: userLoading } = useUser();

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
        console.error("Failed to fetch analytics:", err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userLoading, user?.id, targetExam]);

  if (loading && !deepData) {
    return (
      <div className="min-h-full pb-12 max-w-3xl mx-auto px-1 sm:px-4 pt-2 font-sans space-y-5 animate-pulse">
        <div className="flex items-center justify-between gap-3">
          <div className="w-32 h-8 bg-zinc-200 dark:bg-white/[0.06] rounded-xl" />
          <div className="w-48 h-9 bg-zinc-200 dark:bg-white/[0.06] rounded-xl" />
        </div>
        <AppleCard className="space-y-4">
          <div className="w-36 h-5 bg-zinc-200 dark:bg-white/[0.06] rounded" />
          <div className="h-20 rounded-2xl bg-zinc-100 dark:bg-white/[0.04]" />
          <div className="h-6 rounded-full bg-zinc-100 dark:bg-white/[0.04]" />
        </AppleCard>
        <AppleCard className="space-y-3">
          <div className="w-40 h-5 bg-zinc-200 dark:bg-white/[0.06] rounded" />
          <div className="h-24 rounded-xl bg-zinc-100 dark:bg-white/[0.04]" />
        </AppleCard>
      </div>
    );
  }

  const activeBundle = deepData?.scopes?.[scope];
  const counts = deepData?.countsByScope || { ALL: 0, MOCK: 0, DRILL: 0 };

  return (
    <div className="min-h-full pb-12 max-w-3xl mx-auto px-1 sm:px-4 pt-1 font-sans space-y-4 sm:space-y-5">
      {/* ── CLEAN SINGLE-ROW HEADER WITH ALL | MOCKS | DRILLS TOGGLE ──── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-none">
            Analysis
          </h1>
          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-1">
            {targetExam || "SSC CGL (Tier 1)"}
          </p>
        </div>

        <AppleSegmentedControl
          size="sm"
          activeId={scope}
          onChange={(id) => setScope(id as AnalyticsScope)}
          options={[
            { id: "ALL", label: "All", count: counts.ALL > 0 ? counts.ALL : undefined },
            { id: "MOCK", label: "Mocks", count: counts.MOCK > 0 ? counts.MOCK : undefined },
            { id: "DRILL", label: "Drills", count: counts.DRILL > 0 ? counts.DRILL : undefined },
          ]}
        />
      </div>

      {!activeBundle ? (
        <AppleCard className="text-center py-10">
          <BarChart2 className="w-7 h-7 text-zinc-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
            Loading Your Analysis
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Preparing data for {targetExam || "your active exam"}.
          </p>
        </AppleCard>
      ) : (
        <>
          {/* 1. Testbook-style Scoreboard + Question Distribution + Where You Stand */}
          <ScoreboardHeroCard
            scoreTruth={activeBundle.scoreTruth}
            targetExam={targetExam || "SSC CGL (Tier 1)"}
          />

          {/* 2. Score Progression Area Chart + Clickable Recent Tests */}
          <ScoreProgressionCard
            bundle={activeBundle}
            selectedYear={selectedYear}
          />

          {/* 3. MARKS App-style Expandable Subjects -> Chapters Accordion */}
          <SubjectChapterTreeCard
            bundle={activeBundle}
            targetExam={targetExam || "SSC CGL (Tier 1)"}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
          />

          {/* 4. Plain-English Speed & Mistake Coach + Re-attempt CTA */}
          <SpeedMistakeCoachCard
            pacingReport={activeBundle.pacingReport}
            scoreTruth={activeBundle.scoreTruth}
          />
        </>
      )}
    </div>
  );
}
