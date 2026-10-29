"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Camera, CheckCircle2, RotateCcw, ArrowUpRight, Sparkles, FileText, UploadCloud } from "lucide-react";

function BoardUploadContent() {
  const searchParams = useSearchParams();
  const sessionToken = searchParams.get("session") || "";
  const questionId = searchParams.get("qId") || "";
  const questionNum = searchParams.get("qNum") || "Current Question";
  const examTitle = searchParams.get("title") || "Board Examination";

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [studentNotes, setStudentNotes] = useState<string>("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const compressAndReadImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_WIDTH = 1400;
          const MAX_HEIGHT = 1800;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setErrorMessage("");
      const compressedDataUrl = await compressAndReadImage(file);
      setImagePreview(compressedDataUrl);
    } catch (err: any) {
      setErrorMessage("Could not process photo: " + (err.message || "Unknown error"));
    } finally {
      setIsUploading(false);
    }
  };

  const handleSyncToLaptop = async () => {
    if (!imagePreview && !studentNotes.trim()) {
      setErrorMessage("Please capture your notebook page or type notes first.");
      return;
    }

    try {
      setIsUploading(true);
      setErrorMessage("");

      const res = await fetch("/api/board-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken,
          questionId,
          imageUrl: imagePreview,
          studentNotes: studentNotes.trim(),
        }),
      });

      if (!res.ok) throw new Error("Sync failed. Check connection.");

      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to sync to laptop.");
    } finally {
      setIsUploading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#060813] text-white p-6 flex flex-col items-center justify-center text-center font-sans">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-4 shadow-[0_0_30px_rgba(16,185,129,0.35)] animate-bounce">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-black tracking-tight mb-2">Synced to Your Laptop!</h1>
        <p className="text-zinc-400 text-xs max-w-sm mb-6 leading-relaxed">
          Your notebook page for <strong>{questionNum}</strong> has been transferred in high resolution to your laptop test screen.
        </p>

        <div className="flex flex-col gap-3 w-full max-w-xs">
          <button
            onClick={() => {
              setIsSuccess(false);
              setImagePreview(null);
              setStudentNotes("");
            }}
            className="w-full py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-bold text-zinc-200 flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Snap Another Page</span>
          </button>
          <p className="text-[11px] font-mono text-zinc-500 mt-2">
            You can keep this tab open on your phone for remaining subjective questions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060813] text-white p-4 sm:p-6 flex flex-col justify-between font-sans max-w-md mx-auto">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400 font-bold mb-3">
          <Sparkles className="w-3 h-3" />
          <span>Mobile Camera Live Bridge</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-white mb-1">
          {examTitle}
        </h1>
        <p className="text-xs text-zinc-400">
          Target: <strong className="text-emerald-300 font-mono">{questionNum}</strong>
        </p>
      </div>

      {/* Main Upload Zone */}
      <div className="my-6 space-y-4">
        {imagePreview ? (
          <div className="relative rounded-2xl overflow-hidden border border-emerald-500/40 bg-black/40 shadow-xl">
            <img
              src={imagePreview}
              alt="Handwritten page preview"
              className="w-full h-auto max-h-[50vh] object-contain rounded-2xl"
            />
            <div className="p-3 bg-black/80 backdrop-blur-md flex items-center justify-between border-t border-white/[0.08]">
              <span className="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Photo Captured
              </span>
              <label className="text-xs text-zinc-300 hover:text-white font-semibold cursor-pointer underline underline-offset-4">
                <span>Retake</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        ) : (
          <label className="block p-8 rounded-3xl border-2 border-dashed border-white/20 hover:border-emerald-500/60 bg-white/[0.02] hover:bg-white/[0.04] text-center cursor-pointer transition-all">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto mb-3 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <Camera className="w-7 h-7" />
            </div>
            <p className="text-sm font-bold text-white mb-1">Take Photo of Notebook Page</p>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
              Snap the page where you solved this question with clear lighting.
            </p>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        )}

        {/* Optional quick note */}
        <div>
          <label className="block text-[11px] font-mono text-zinc-400 uppercase tracking-wider mb-1 font-semibold">
            Optional Notes / Final Formula:
          </label>
          <input
            type="text"
            value={studentNotes}
            onChange={(e) => setStudentNotes(e.target.value)}
            placeholder="e.g. Boxed answer: 4.5 Joules (Method 2)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500 font-sans"
          />
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
            {errorMessage}
          </div>
        )}
      </div>

      {/* Sync Button */}
      <div className="space-y-3">
        <button
          onClick={handleSyncToLaptop}
          disabled={isUploading || (!imagePreview && !studentNotes.trim())}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-sm shadow-[0_0_25px_rgba(16,185,129,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <UploadCloud className="w-4 h-4" />
          <span>{isUploading ? "Transferring to Laptop..." : "Sync to Laptop Screen ➔"}</span>
        </button>

        <p className="text-center text-[10px] font-mono text-zinc-500">
          Encrypted real-time synchronization with active exam session.
        </p>
      </div>
    </div>
  );
}

export default function BoardUploadPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060813] text-white flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <BoardUploadContent />
    </Suspense>
  );
}
