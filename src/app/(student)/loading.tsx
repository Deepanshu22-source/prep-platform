import React from "react";

/**
 * Instant App Shell Skeleton rendered immediately on route changes inside (student).
 * Prevents blank flashes while switching between Dashboard, PYQs, Analytics, and Mistakes.
 */
export default function StudentRouteLoading() {
  return (
    <div className="space-y-5 max-w-6xl mx-auto py-2 animate-pulse" aria-busy="true" aria-label="Loading view">
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-lg bg-black/[0.07] dark:bg-white/[0.08]" />
          <div className="h-3.5 w-32 rounded bg-black/[0.05] dark:bg-white/[0.05]" />
        </div>
        <div className="h-8 w-24 rounded-full bg-black/[0.06] dark:bg-white/[0.07]" />
      </div>

      <div className="h-10 w-full max-w-md rounded-full bg-black/[0.06] dark:bg-white/[0.06]" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-44 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]" />
        <div className="h-44 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]" />
      </div>

      <div className="h-56 rounded-2xl bg-white dark:bg-[#12131A] border border-zinc-200/70 dark:border-white/[0.06]" />
    </div>
  );
}
