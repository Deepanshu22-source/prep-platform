"use client";

import React, { useState, useEffect } from "react";
import { Users, Share2, Flame, Trophy, Award, Loader2 } from "lucide-react";
import { getCommunityLeaderboardAction } from "@/actions/user";

export default function CommunityPage() {
  const [activeTab, setActiveTab] = useState<"Leaderboard" | "My Rank">("Leaderboard");
  const [loading, setLoading] = useState<boolean>(true);
  const [leaderboard, setLeaderboard] = useState<Array<{
    rank: number;
    name: string;
    streak: number;
    pts: number;
    badge: string;
  }>>([
    { rank: 1, name: "Aditi Sharma", streak: 16, pts: 421, badge: "Gold League" },
    { rank: 2, name: "Rahul Kumar", streak: 11, pts: 366, badge: "Silver League" },
    { rank: 3, name: "Sneha P.", streak: 8, pts: 322, badge: "Silver League" },
    { rank: 4, name: "Vikram Singh", streak: 5, pts: 277, badge: "Bronze League" },
    { rank: 5, name: "Priya Nair", streak: 4, pts: 245, badge: "Bronze League" },
  ]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const liveData = await getCommunityLeaderboardAction();
        if (isMounted && liveData && liveData.length > 0) {
          setLeaderboard(liveData);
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
  }, []);


  return (
    <div className="min-h-full pb-32 max-w-2xl mx-auto pt-6 px-4 font-sans">
      
      {/* Live Badge */}
      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-4 font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>{loading ? "Syncing National Rankings..." : "24 Aspirants Online Now"}</span>
      </div>

      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-zinc-900 dark:text-white tracking-tight">National Leaderboard</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">Real-time mock ranking across active test-takers nationwide.</p>
        </div>

        <button 
          onClick={() => {
            if (navigator.share) {
              navigator.share({ title: "PrepPlatform Mock Leaderboard", url: window.location.href });
            } else {
              navigator.clipboard.writeText(window.location.href);
              alert("Leaderboard link copied to clipboard!");
            }
          }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Invite Peer</span>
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
          My Standing
        </button>
      </div>

      {/* Leaderboard Card */}
      {activeTab === "Leaderboard" ? (
        <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.06] shadow-xl">
          <div className="px-5 py-2.5 bg-black/[0.02] dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex justify-between items-center font-semibold">
            <span>Rank & Aspirant</span>
            <span>Accuracy Score</span>
          </div>

          {leaderboard.map((u) => {
            const isTop3 = u.rank <= 3;

            return (
              <div key={u.rank} className="flex items-center px-5 py-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                {/* Rank Number */}
                <div className="w-8 shrink-0">
                  <span className={`text-sm font-mono font-bold ${
                    u.rank === 1 ? "text-amber-500 dark:text-amber-400" : u.rank === 2 ? "text-zinc-500 dark:text-zinc-300" : u.rank === 3 ? "text-amber-700 dark:text-amber-600" : "text-zinc-400 dark:text-zinc-500"
                  }`}>
                    #{u.rank}
                  </span>
                </div>

                {/* Avatar Placeholder */}
                <div className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-xs font-mono font-medium text-zinc-700 dark:text-zinc-300 mr-3.5 shrink-0">
                  {u.name.charAt(0)}
                </div>

                {/* Aspirant Details */}
                <div className="flex-1 min-w-0 pr-4">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{u.name}</p>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border border-black/[0.08] dark:border-white/[0.08]">
                      {u.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    <Flame className="w-3 h-3 text-zinc-400" />
                    <span>{u.streak} tests completed this week</span>
                  </div>
                </div>

                {/* Coins / Score */}
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white font-mono">{u.pts}</p>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-zinc-400 dark:text-zinc-500 mt-0.5">Coins</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-8 text-center shadow-xl">
          <Trophy className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-1">Rank Calibrating</h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-xs mx-auto mb-6">
            Complete at least 3 mock tests to generate your official percentile ranking on the national board.
          </p>
        </div>
      )}

    </div>
  );
}