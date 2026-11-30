"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, Wifi } from "lucide-react";

export default function PwaRegister() {
  const [isOffline, setIsOffline] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Register Service Worker
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            // Check for updates periodically
            registration.onupdatefound = () => {
              const installingWorker = registration.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
                    console.log("PrepPlatform PWA update available.");
                  }
                };
              }
            };
          })
          .catch((error) => {
            console.warn("PWA ServiceWorker registration failed:", error);
          });
      });
    }

    // 2. Network connectivity listeners
    const handleOffline = () => {
      setIsOffline(true);
      setShowReconnected(false);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
      }, 3500);
      return () => clearTimeout(timer);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    // Initial check
    if (!navigator.onLine) {
      setIsOffline(true);
    }

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return (
    <>
      {/* Offline Alert Pill */}
      {isOffline && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/90 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold shadow-lg backdrop-blur-md border border-zinc-700/50 dark:border-white/20">
            <WifiOff className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600 animate-pulse" />
            <span>Offline Mode — Practice questions saved locally</span>
          </div>
        </div>
      )}

      {/* Reconnected Toast */}
      {showReconnected && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold shadow-lg backdrop-blur-md">
            <Wifi className="w-3.5 h-3.5" />
            <span>Back Online — Practice data synced</span>
          </div>
        </div>
      )}
    </>
  );
}
