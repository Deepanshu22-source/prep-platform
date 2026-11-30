"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Share2, Flame, Trophy, ArrowUpRight, Check } from "lucide-react";
import { useUser } from "@/context/UserContext";
import {
  getCommunityLeaderboardAction,
  type LeaderboardEntry,
  type MyStandingData,
} from "@/actions/user";

export default function CommunityPage() {
  const { activeUserId, targetExam } = useUser();
  const [activeTab, setActiveTab] = useState<"Leaderboard" | "My Rank">("Leaderboard");
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState(false);
  const [totalParticipants, setTotalParticipants] = useState<number>(0);
  const [myStanding, setMyStanding] = useState<MyStandingData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const res = await getCommunityLeaderboardAction(activeUserId || undefined);
        if (isMounted && res) {
          setLeaderboard(res.leaderboard);
          setTotalParticipants(res.totalParticipants);
          setMyStanding(res.myStanding);
        }
      } catch (err) {
        console.error("Failed to load leaderboard:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [activeUserId]);

  return (
    <div className="min-h-full pb-32 max-w-2xl mx-auto pt-6 px-4 font-sans">
      {/* Live Badge */}
      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-4 font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>
          {loading
            ? "Syncing National Standings..."
            : totalParticipants > 0
            ? `${totalParticipants.toLocaleString()} Active Aspirants Ranked`
            : "Live National Standings"}
        </span>
      </div>

      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">
            National Leaderboard
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            Live cumulative ranking across verified practice &amp; mock sessions.
          </p>
        </div>

        <button
          onClick={() => {
            if (navigator.share) {
              navigator.share({
                title: "PrepPlatform National Leaderboard",
                url: window.location.href,
              });
            } else {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }
          }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Copied Link</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Invite Peer</span>
            </>
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="segmented-dock p-1 rounded-xl flex mb-6">
        <button
          onClick={() => setActiveTab("Leaderboard")}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            activeTab === "Leaderboard"
              ? "segmented-item-active text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          National Top 50
        </button>
        <button
          onClick={() => setActiveTab("My Rank")}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            activeTab === "My Rank"
              ? "segmented-item-active text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          My Standing{myStanding?.rank ? ` (#${myStanding.rank})` : ""}
        </button>
      </div>

      {/* Leaderboard Card */}
      {activeTab === "Leaderboard" ? (
        <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.06] shadow-xl">
          <div className="px-5 py-2.5 bg-black/[0.02] dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex justify-between items-center font-semibold">
            <span>Rank &amp; Aspirant</span>
            <span>Coins Earned</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-zinc-500 font-mono">
              Loading live rankings...
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-1">
                Leaderboard is warming up
              </p>
              <p className="text-xs text-zinc-500 mb-4">
                Complete a practice set to claim the #1 spot on the board.
              </p>
              <Link
                href={`/library?exam=${encodeURIComponent(targetExam)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold"
              >
                <span>Start Practice</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            leaderboard.map((u) => (
              <div
                key={`${u.rank}-${u.name}`}
                className={`flex items-center px-5 py-4 transition-colors ${
                  u.isCurrentUser
                    ? "bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]"
                    : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                }`}
              >
                {/* Rank Number */}
                <div className="w-9 shrink-0">
                  <span
                    className={`text-sm font-mono font-bold ${
                      u.rank === 1
                        ? "text-amber-500 dark:text-amber-400"
                        : u.rank === 2
                        ? "text-zinc-500 dark:text-zinc-300"
                        : u.rank === 3
                        ? "text-amber-700 dark:text-amber-600"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  >
                    #{u.rank}
                  </span>
                </div>

                {/* Avatar Placeholder */}
                <div className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-xs font-mono font-medium text-zinc-700 dark:text-zinc-300 mr-3.5 shrink-0">
                  {u.name.charAt(0).toUpperCase()}
                </div>

                {/* Aspirant Details */}
                <div className="flex-1 min-w-0 pr-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {u.name}
                      {u.isCurrentUser ? " (You)" : ""}
                    </p>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-black/[0.08] dark:border-white/[0.08]">
                      {u.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    <Flame className="w-3 h-3 text-amber-500" />
                    <span>
                      {u.streak} {u.streak === 1 ? "session" : "sessions"} completed
                    </span>
                  </div>
                </div>

                {/* Coins / Score */}
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white font-mono">
                    {u.pts}
                  </p>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-zinc-400 dark:text-zinc-500 mt-0.5">
                    Coins
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      ) : myStanding ? (
        <div className="glass-panel rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.06] pb-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 dark:text-emerald-400 font-bold">
                Verified National Rank
              </span>
              <h3 className="text-3xl font-extrabold font-mono text-zinc-900 dark:text-white mt-1">
                #{myStanding.rank}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {myStanding.name} • {myStanding.targetExam || targetExam}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              {myStanding.badge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06]">
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                Total Coins
              </p>
              <p className="text-2xl font-bold font-mono text-zinc-900 dark:text-white mt-1">
                {myStanding.pts}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06]">
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                Sessions Completed
              </p>
              <p className="text-2xl font-bold font-mono text-zinc-900 dark:text-white mt-1">
                {myStanding.attemptsCount}
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              href={`/library?exam=${encodeURIComponent(targetExam)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold hover:opacity-90 transition-opacity"
            >
              <span>Solve More PYQs to Climb</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-8 text-center shadow-xl">
          <Trophy className="w-8 h-8 text-amber-500 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-1">
            No Ranked Attempts Yet
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-xs mx-auto mb-6 leading-relaxed">
            Finish your first practice session or mock test to calculate your live national rank and start earning accuracy coins.
          </p>
          <Link
            href={`/library?exam=${encodeURIComponent(targetExam)}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-black text-xs font-bold hover:opacity-90 transition-opacity"
          >
            <span>Start Practicing Now</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
