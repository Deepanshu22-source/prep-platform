"use client";

import React from "react";

/**
 * Lightweight 150ms native-feel screen enter transition for student workspaces.
 * Uses CSS composited fade + slight upward settle without blocking hydration or scroll.
 */
export default function StudentTemplate({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 ease-out">
      {children}
    </div>
  );
}
