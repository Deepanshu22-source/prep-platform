"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, Check, Smartphone, Globe, Download } from "lucide-react";

export default function MobileQRPage() {
  const [copiedHome, setCopiedHome] = useState(false);

  const homeUrl = "http://172.30.15.231:3000";

  const handleCopyHome = () => {
    navigator.clipboard.writeText(homeUrl);
    setCopiedHome(true);
    setTimeout(() => setCopiedHome(false), 2000);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-4 antialiased">
      <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center space-y-6">
        
        {/* Header Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold tracking-wide">
          <Smartphone className="w-3.5 h-3.5" />
          <span>Mobile Hotspot Network</span>
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Open Whole Website on Mobile</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Point your phone camera at this QR code to explore the entire PrepPlatform library, mocks, and workstation.
          </p>
        </div>

        {/* High-Contrast Website Homepage QR Code Card */}
        <div className="p-5 bg-white rounded-2xl shadow-2xl flex items-center justify-center border-4 border-emerald-500/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/qr_website_home.png"
            alt="Scannable QR Code for Whole Website"
            className="w-60 h-60 object-contain"
          />
        </div>

        {/* Direct Mobile URL & Copy Button */}
        <div className="w-full bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between gap-2 text-left">
          <div className="overflow-hidden">
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider block font-mono">Type in Phone Browser</span>
            <code className="text-sm font-mono font-bold text-emerald-400 truncate block">
              172.30.15.231:3000
            </code>
          </div>
          <button
            onClick={handleCopyHome}
            className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
          >
            {copiedHome ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedHome ? "Copied" : "Copy"}</span>
          </button>
        </div>

        {/* Secondary Direct Links */}
        <div className="w-full pt-2 border-t border-zinc-800/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
            <span>Direct Chapter 1 PDF:</span>
            <code className="text-emerald-400 font-mono text-[11px]">172.30.15.231:3000/pdf</code>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Explore (Laptop)</span>
            </Link>
            <Link
              href="/pdf"
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Download</span>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
