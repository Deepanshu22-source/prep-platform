"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      className="
        fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40
        w-10 h-10 rounded-full
        bg-[#0a0e1f]/90 backdrop-blur-md
        border border-white/[0.12] hover:border-emerald-500/50
        text-zinc-400 hover:text-emerald-400
        flex items-center justify-center
        shadow-[0_4px_20px_rgba(0,0,0,0.5)]
        hover:shadow-[0_4px_20px_rgba(5,150,105,0.3)]
        transition-all duration-200 hover:scale-110
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70
      "
    >
      <ArrowUp className="w-4 h-4" />
    </button>
  );
}
