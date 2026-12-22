"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Matches the Mobile PWA's app-first entry (`start_url: "/dashboard"`):
 * Returning aspirants who already picked a target exam go straight into `/dashboard`,
 * unless they explicitly opened `/?landing=1` or clicked an anchor (`#pricing`, `#exams`, etc.).
 */
export default function ReturningAppRedirect() {
  const router = useRouter();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tourParam = params.get("tour");
      if (tourParam) {
        router.replace(`/dashboard?tour=${encodeURIComponent(tourParam)}`);
        return;
      }
      if (params.get("landing") === "1" || window.location.hash) {
        return;
      }
      const hasReturningState =
        Boolean(localStorage.getItem("targetExam")) ||
        Boolean(localStorage.getItem("prepplatform_dashboard_cache_v5"));
      if (hasReturningState) {
        router.replace("/dashboard");
      }
    } catch {}
  }, [router]);

  return null;
}
