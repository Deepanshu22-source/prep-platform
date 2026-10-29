"use server";

import { prisma } from "@/lib/prisma";

export async function getUserProfile(userId: string) {
  try {
    const profile = await prisma.user.findUnique({
      where: { id: userId },
      select: { walletCoins: true, isPro: true }
    });
    return profile || { walletCoins: 0, isPro: false };
  } catch (error) {
    return { walletCoins: 0, isPro: false };
  }
}

export async function upgradeToProAction(userId: string) {
  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        isPro: true,
        proExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) // 1 year Pro membership
      }
    });
    return { success: true, user: updated };
  } catch (error: any) {
    console.error("Failed to upgrade to Pro:", error);
    return { success: false, error: error.message };
  }
}

export async function getCommunityLeaderboardAction() {
  try {
    const topUsers = await prisma.user.findMany({
      where: { walletCoins: { gt: 0 } },
      select: {
        id: true,
        name: true,
        walletCoins: true,
        targetExam: true
      },
      orderBy: { walletCoins: "desc" },
      take: 20
    });

    if (topUsers.length === 0) {
      // Return default leaderboard if new database
      return [
        { rank: 1, name: "Aditi Sharma", streak: 16, pts: 421, badge: "Gold League" },
        { rank: 2, name: "Rahul Kumar", streak: 11, pts: 366, badge: "Silver League" },
        { rank: 3, name: "Sneha P.", streak: 8, pts: 322, badge: "Silver League" },
        { rank: 4, name: "Vikram Singh", streak: 5, pts: 277, badge: "Bronze League" },
        { rank: 5, name: "Priya Nair", streak: 4, pts: 245, badge: "Bronze League" },
      ];
    }

    return topUsers.map((u, idx) => ({
      rank: idx + 1,
      name: u.name || `Aspirant ${u.id.substring(0, 4)}`,
      streak: Math.max(1, Math.min(30, Math.floor(u.walletCoins / 10))),
      pts: u.walletCoins,
      badge: idx === 0 ? "Gold League" : (idx < 3 ? "Silver League" : "Bronze League")
    }));
  } catch (error) {
    console.error("Failed to fetch leaderboard:", error);
    return [];
  }
}
