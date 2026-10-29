"use client";
import React, { useEffect, useState } from "react";
import { useUser } from "@/context/UserContext";
import { getUserProfile } from "@/actions/user";

export default function WalletDisplay() {
  const { user } = useUser();
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    if (user?.id) {
      getUserProfile(user.id).then(res => setCoins(res.walletCoins));
    }
  }, [user]);

  return (
    <div className="hidden sm:flex items-center space-x-1 px-3 py-1 bg-[#FF9F0A]/10 text-[#FF9F0A] rounded-full border border-[#FF9F0A]/20 transition-all hover:scale-105 cursor-pointer" title="PrepCoins earned by taking tests!">
      <span className="text-sm drop-shadow-md">🪙</span>
      <span className="text-sm font-bold tracking-tight">{coins.toLocaleString()}</span>
    </div>
  );
}
