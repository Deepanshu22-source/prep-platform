"use client";

// ============================================================================
// FILE: src/components/WebPushOptInWidget.tsx
// PURPOSE: Interactive PWA Web Push Opt-In Widget (Subphase 5.1).
//          Allows students to subscribe to real-time lockscreen circular alerts,
//          filter by specific exam category, and toggle push notifications.
// ============================================================================

import React, { useState, useEffect, useCallback } from "react";
import { Bell, BellRing, BellOff, Check, Loader2, ShieldCheck, X } from "lucide-react";

interface WebPushOptInWidgetProps {
  initialTargetExam?: string;
  className?: string;
  compact?: boolean;
}

const EXAM_TARGETS = [
  { label: "All Exam Notices", value: "ALL" },
  { label: "Defence (NDA / CDS / AFCAT)", value: "DEFENCE" },
  { label: "Staff Selection (SSC CGL / CHSL)", value: "SSC" },
  { label: "Civil Services (UPSC IAS / CSE)", value: "UPSC" },
  { label: "Railways (RRB NTPC / Group D)", value: "RAILWAYS" },
  { label: "Banking & Insurance (IBPS / SBI)", value: "BANKING" },
  { label: "Engineering (JEE Main / Advanced)", value: "JEE" },
  { label: "Medical (NEET UG / PG)", value: "NEET" },
];

/**
 * Standard RFC base64 string to Uint8Array converter required for W3C PushManager.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function WebPushOptInWidget({
  initialTargetExam = "ALL",
  className = "",
  compact = false,
}: WebPushOptInWidgetProps) {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isLoading, setIsLoading] = useState(false);
  const [targetExam, setTargetExam] = useState(initialTargetExam);
  const [showConfig, setShowConfig] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  // 1. Check browser push capability & current subscription
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return;
    }

    navigator.serviceWorker.ready
      .then((reg) => {
        setIsSupported(true);
        if ("Notification" in window) {
          setPermission(Notification.permission);
        }
        return reg.pushManager.getSubscription();
      })
      .then((sub) => {
        if (sub) {
          setIsSubscribed(true);
        }
      })
      .catch((err) => {
        console.warn("[WebPushWidget] Error inspecting pushManager:", err);
      });
  }, []);

  // 2. Subscribe Handler
  const handleSubscribe = async () => {
    if (!isSupported) {
      showToast("Web Push is not supported by your browser or private mode.");
      return;
    }

    try {
      setIsLoading(true);

      // Request permission if not yet granted
      let currentPerm = Notification.permission;
      if (currentPerm === "default") {
        currentPerm = await Notification.requestPermission();
        setPermission(currentPerm);
      }

      if (currentPerm !== "granted") {
        showToast("Push permission was denied. Please allow notifications in browser settings.");
        setIsLoading(false);
        return;
      }

      // Fetch public VAPID key
      const keyRes = await fetch("/api/push/subscribe", { method: "GET" });
      const keyData = await keyRes.json();
      if (!keyData?.publicKey) {
        throw new Error("Unable to obtain VAPID public key.");
      }

      // Ensure Service Worker is registered and ready
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        const applicationServerKey = urlBase64ToUint8Array(keyData.publicKey);
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey as BufferSource,
        });
      }

      const rawKey = subscription.getKey ? subscription.getKey("p256dh") : null;
      const rawAuth = subscription.getKey ? subscription.getKey("auth") : null;

      const p256dh = rawKey
        ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(rawKey))))
        : "";
      const auth = rawAuth
        ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(rawAuth))))
        : "";

      // Post subscription to backend
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: { p256dh, auth },
          targetExam: targetExam === "ALL" ? null : targetExam,
        }),
      });

      const resData = await res.json();
      if (!resData.success) {
        throw new Error(resData.error || "Subscription registration failed.");
      }

      setIsSubscribed(true);
      showToast("🔔 Subscribed to instant lockscreen exam alerts!");
      setShowConfig(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[WebPushWidget] Subscription error:", err);
      showToast(`Subscription failed: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Unsubscribe Handler
  const handleUnsubscribe = async () => {
    try {
      setIsLoading(true);
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await subscription.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
      }

      setIsSubscribed(false);
      showToast("🔕 Push notifications turned off.");
      setShowConfig(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[WebPushWidget] Unsubscribe error:", err);
      showToast(`Error unsubscribing: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupported) {
    return null;
  }

  // Compact mode (Single pill for headers/navbars)
  if (compact) {
    return (
      <div className={`relative inline-block ${className}`}>
        {isSubscribed ? (
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all"
            title="Manage Mobile Push Alerts"
          >
            <BellRing className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
            <span>Alerts ON</span>
          </button>
        ) : (
          <button
            onClick={handleSubscribe}
            disabled={isLoading || permission === "denied"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 disabled:opacity-50"
            title="Enable Instant Lockscreen Alerts"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
            <span>Push Alerts</span>
          </button>
        )}

        {/* Small configuration dropdown */}
        {showConfig && isSubscribed && (
          <div className="absolute right-0 mt-2 w-64 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl p-3 z-50 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-800 mb-2">
              <span className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                Push Alerts Active
              </span>
              <button
                onClick={() => setShowConfig(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 mb-3">
              You are receiving instant breaking circulars on your device lockscreen.
            </p>
            <button
              onClick={handleUnsubscribe}
              disabled={isLoading}
              className="w-full py-1.5 px-2 rounded-lg bg-zinc-800 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-zinc-700/60 text-xs font-semibold transition-all flex items-center justify-center gap-1"
            >
              <BellOff className="w-3.5 h-3.5" />
              <span>Turn Off Notifications</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // Full banner widget mode
  return (
    <div
      className={`rounded-2xl border transition-all ${
        isSubscribed
          ? "bg-purple-950/20 border-purple-500/30"
          : "bg-zinc-900/80 border-zinc-800"
      } p-4 text-white shadow-xl ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isSubscribed
                ? "bg-purple-500/20 text-purple-400 ring-2 ring-purple-500/40"
                : "bg-zinc-800 text-zinc-300"
            }`}
          >
            {isSubscribed ? (
              <BellRing className="w-5 h-5 animate-pulse" />
            ) : (
              <Bell className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-white">
                {isSubscribed ? "Mobile Push Alerts Active" : "Get Real-Time Exam Alerts on Your Lockscreen"}
              </h4>
              {isSubscribed && (
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-mono font-bold flex items-center gap-1 border border-purple-500/30">
                  <Check className="w-2.5 h-2.5" />
                  <span>ENABLED</span>
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isSubscribed
                ? "Immediate 1-tap notifications when official admit cards, cutoffs, or results are released."
                : "No app download needed. Receive breaking government circulars directly on your phone or desktop."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          {!isSubscribed ? (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                className="bg-zinc-800 border border-zinc-700 text-xs text-zinc-300 rounded-xl px-2.5 py-2 focus:outline-none focus:border-purple-500"
              >
                {EXAM_TARGETS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <button
                onClick={handleSubscribe}
                disabled={isLoading || permission === "denied"}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition-all shadow-lg shadow-purple-600/30 hover:scale-[1.02] disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>Enable Push Alerts</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleUnsubscribe}
                disabled={isLoading}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-red-400 text-xs font-semibold transition-all border border-zinc-700/60 flex items-center gap-1.5"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>Turn Off</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {toastMessage && (
        <div className="mt-3 pt-3 border-t border-zinc-800/80 text-xs text-purple-300 flex items-center gap-1.5 animate-fadeIn">
          <ShieldCheck className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
