"use client";

import React from "react";
import { motion } from "framer-motion";

interface ManusFloatingPillProps {
  items: { id: string; label: string; count?: string; icon?: React.ReactNode }[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export default function ManusFloatingPill({
  items,
  activeId,
  onSelect,
  className = "",
}: ManusFloatingPillProps) {
  return (
    <div className={`inline-flex items-center p-1.5 rounded-full bg-zinc-950/80 backdrop-blur-2xl border border-white/[0.1] shadow-2xl relative ${className}`}>
      {items.map((item) => {
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={`relative z-10 px-4 py-2 rounded-full text-xs font-bold transition-colors duration-200 flex items-center gap-2 cursor-pointer select-none ${
              isActive ? "text-black font-extrabold" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {/* Manus AI Sliding Spring Glider */}
            {isActive && (
              <motion.div
                layoutId="manusPillGlider"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 shadow-[0_0_20px_rgba(52,211,153,0.45)] -z-10"
              />
            )}

            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span className="tracking-tight whitespace-nowrap">{item.label}</span>
            {item.count && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isActive ? "bg-black/20 text-black font-black" : "bg-white/[0.08] text-zinc-500"
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
