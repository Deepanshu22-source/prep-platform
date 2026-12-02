"use server";

import { prisma } from "@/lib/prisma";
import { createClient } from "@/utils/supabase/server";

export async function getUserProfile(userId: string) {
  try {
    const profile = await prisma.user.findUnique({
      where: { id: userId },
      select: { walletCoins: true, isPro: true },
    });
    return profile || { walletCoins: 0, isPro: false };
  } catch {
    return { walletCoins: 0, isPro: false };
  }
}

export async function upgradeToProAction() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.id) {
      return {
        success: false,
        error: "Please sign in to activate Early Access Pro on your account.",
      };
    }

    const updated = await prisma.user.upsert({
      where: { id: user.id },
      update: {
        isPro: true,
        proExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
      create: {
        id: user.id,
        email: user.email || `${user.id}@student.prepplatform.local`,
        name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split("@")[0] ||
          "Student",
        isPro: true,
        proExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
    return { success: true, user: updated };
  } catch (error: any) {
    console.error("Failed to upgrade to Pro:", error);
    return { success: false, error: error.message };
  }
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  streak: number;
  pts: number;
  badge: string;
  isCurrentUser?: boolean;
}

export interface MyStandingData {
  rank: number | null;
  name: string;
  pts: number;
  attemptsCount: number;
  badge: string;
  targetExam: string | null;
}

export async function getCommunityLeaderboardAction(currentUserId?: string): Promise<{
  leaderboard: LeaderboardEntry[];
  totalParticipants: number;
  myStanding: MyStandingData | null;
}> {
  try {
    const activeAspirantWhere = {
      attempts: { some: {} },
    };

    const [topUsers, totalParticipants] = await Promise.all([
      prisma.user.findMany({
        where: activeAspirantWhere,
        select: {
          id: true,
          name: true,
          walletCoins: true,
          targetExam: true,
          createdAt: true,
          _count: { select: { attempts: true } },
        },
        orderBy: [{ walletCoins: "desc" }, { createdAt: "asc" }],
        take: 50,
      }),
      prisma.user.count({
        where: activeAspirantWhere,
      }),
    ]);

    const computeBadge = (rankIndex: number) =>
      rankIndex === 0
        ? "Gold League"
        : rankIndex < 3
        ? "Silver League"
        : "Bronze League";

    const formatLeaderName = (rawName: string | null | undefined, id: string) => {
      const clean = (rawName || "").trim();
      if (
        !clean ||
        clean.startsWith("Guest") ||
        clean.toLowerCase() === "student" ||
        clean.toLowerCase() === "aspirant"
      ) {
        return `Aspirant #${id.substring(0, 4).toUpperCase()}`;
      }
      return clean;
    };

    const leaderboard: LeaderboardEntry[] = topUsers.map((u, idx) => {
      const displayName = formatLeaderName(u.name, u.id);
      return {
        rank: idx + 1,
        name: displayName,
        streak: Math.max(1, u._count.attempts),
        pts: u.walletCoins,
        badge: computeBadge(idx),
        isCurrentUser: Boolean(currentUserId && u.id === currentUserId),
      };
    });

    let myStanding: MyStandingData | null = null;
    if (currentUserId) {
      const me = await prisma.user.findUnique({
        where: { id: currentUserId },
        select: {
          id: true,
          name: true,
          walletCoins: true,
          targetExam: true,
          createdAt: true,
          _count: { select: { attempts: true } },
        },
      });

      if (me && me._count.attempts > 0) {
        const higherCount = await prisma.user.count({
          where: {
            attempts: { some: {} },
            OR: [
              { walletCoins: { gt: me.walletCoins } },
              { walletCoins: me.walletCoins, createdAt: { lt: me.createdAt } },
            ],
          },
        });
        const myRank = higherCount + 1;
        myStanding = {
          rank: myRank,
          name: formatLeaderName(me.name, me.id),
          pts: me.walletCoins,
          attemptsCount: me._count.attempts,
          badge: computeBadge(myRank - 1),
          targetExam: me.targetExam,
        };
      }
    }

    return {
      leaderboard,
      totalParticipants: Math.max(totalParticipants, leaderboard.length),
      myStanding,
    };
  } catch (error) {
    console.error("Failed to fetch leaderboard:", error);
    return {
      leaderboard: [],
      totalParticipants: 0,
      myStanding: null,
    };
  }
}
