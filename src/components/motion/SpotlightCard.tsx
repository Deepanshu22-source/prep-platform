"use client";

import React, { useRef, useState, useCallback } from "react";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  spotlightSize?: number;
  borderBeam?: boolean;
  borderBeamColor?: string;
  glowOpacity?: number;
}

export default function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(52, 211, 153, 0.12)",
  spotlightSize = 360,
  borderBeam = false,
  borderBeamColor = "rgba(52, 211, 153, 0.6)",
  glowOpacity = 0.8,
  ...props
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  // High-performance DOM CSS variable update (Zero React re-render cycle on mouse move)
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    cardRef.current.style.setProperty("--spotlight-x", `${x}px`);
    cardRef.current.style.setProperty("--spotlight-y", `${y}px`);
  }, []);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative rounded-2xl p-[1px] overflow-hidden group transition-all duration-300 ${className}`}
      {...props}
    >
      {/* 1. OPTIONAL ANIMATED BORDER BEAM (Skiper / Motion Primitives signature) */}
      {borderBeam && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none opacity-40 group-hover:opacity-100 transition-opacity duration-500"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${borderBeamColor} 50%, transparent 100%)`,
            backgroundSize: "200% 200%",
            animation: "spotlightBorderBeam 3.5s linear infinite",
          }}
        />
      )}

      {/* 2. CARD SURFACE */}
      <div className="relative rounded-2xl bg-[#070913]/90 backdrop-blur-2xl border border-white/[0.08] group-hover:border-white/[0.16] h-full flex flex-col justify-between overflow-hidden transition-colors duration-300">
        
        {/* 3. RADIAL CURSOR SPOTLIGHT (GPU Accelerated) */}
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          style={{
            opacity: isHovered ? glowOpacity : 0,
            background: `radial-gradient(${spotlightSize}px circle at var(--spotlight-x, -1000px) var(--spotlight-y, -1000px), ${spotlightColor}, transparent 80%)`,
          }}
        />

        {/* 4. ACTUAL CARD CONTENT */}
        <div className="relative z-10 h-full flex flex-col justify-between">
          {children}
        </div>
      </div>
    </div>
  );
}
