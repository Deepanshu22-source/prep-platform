"use client";

import React, { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import {
  QrCode,
  Camera,
  Upload,
  CheckCircle2,
  Sparkles,
  FileText,
  Eye,
  Trash2,
  RefreshCw,
  ExternalLink,
  BookOpen,
  Award,
  Layers,
  ZoomIn,
  X
} from "lucide-react";
import { BoardValuePointsData, parseBoardRubric } from "@/lib/boardExam";
import MathText from "@/components/MathText";

interface BoardSubjectiveWorkspaceProps {
  questionId: string;
  questionNumber: number;
  examTitle: string;
  marks?: number;
  correctAnswerText?: string;
  savedAnswer?: string | null;
  onAnswerChange: (answerPayload: string) => void;
  sessionToken: string;
}

export default function BoardSubjectiveWorkspace({
  questionId,
  questionNumber,
  examTitle,
  marks = 3,
  correctAnswerText = "",
  savedAnswer = null,
  onAnswerChange,
  sessionToken,
}: BoardSubjectiveWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"QR" | "DIRECT" | "BULK">("QR");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [studentNotes, setStudentNotes] = useState<string>("");
  const [isBulkDeferred, setIsBulkDeferred] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"WAITING" | "SYNCED">("WAITING");

  const rubric: BoardValuePointsData = parseBoardRubric(correctAnswerText, marks);
  // Feature flag: set to true to display official step-marking rubric cards on screen (saved for future release)
  const SHOW_BOARD_MARKING_SCHEME_RUBRIC = false;
  // Feature flag: set to true to display pen-and-paper scanning and upload workspace (saved for future release)
  const SHOW_PEN_PAPER_SCAN_WORKSPACE = false;

  // Parse existing savedAnswer if previously uploaded
  useEffect(() => {
    if (savedAnswer) {
      try {
        if (savedAnswer.startsWith("{") && savedAnswer.includes("imageUrl")) {
          const parsed = JSON.parse(savedAnswer);
          if (parsed.imageUrl) setUploadedImage(parsed.imageUrl);
          if (parsed.notes) setStudentNotes(parsed.notes);
          if (parsed.isBulkDeferred) setIsBulkDeferred(true);
        } else if (savedAnswer.startsWith("data:image") || savedAnswer.startsWith("http")) {
          setUploadedImage(savedAnswer);
        } else {
          setStudentNotes(savedAnswer);
        }
      } catch {
        setStudentNotes(savedAnswer);
      }
    }
  }, [savedAnswer]);

  // Generate QR Code URL for phone bridging
  useEffect(() => {
    if (!SHOW_PEN_PAPER_SCAN_WORKSPACE || typeof window === "undefined") return;
    const origin = window.location.origin;
    const uploadUrl = `${origin}/exam/board-upload?session=${sessionToken}&qId=${questionId}&qNum=${encodeURIComponent(
      `Q${questionNumber}`
    )}&title=${encodeURIComponent(examTitle)}`;

    QRCode.toDataURL(uploadUrl, {
      width: 220,
      margin: 1.5,
      color: {
        dark: "#060813",
        light: "#FFFFFF",
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("QR Code Gen error", err));
  }, [sessionToken, questionId, questionNumber, examTitle]);

  // Poll for phone upload sync every 2.5 seconds
  useEffect(() => {
    if (!SHOW_PEN_PAPER_SCAN_WORKSPACE || uploadedImage) return; // Already uploaded or disabled

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/board-sync?sessionToken=${sessionToken}&questionId=${questionId}`);
        if (!res.ok) return;
        const data = await res.json();

        if (data.uploaded && (data.imageUrl || data.studentNotes)) {
          if (data.imageUrl) setUploadedImage(data.imageUrl);
          if (data.studentNotes) setStudentNotes(data.studentNotes);
          setSyncStatus("SYNCED");

          // Save to parent telemetry
          const payload = JSON.stringify({
            type: "HANDWRITTEN_NOTEBOOK",
            imageUrl: data.imageUrl || null,
            notes: data.studentNotes || "",
            timestamp: Date.now(),
          });
          onAnswerChange(payload);
        }
      } catch (err) {
        // Silently retry on next interval
      }
    }, 2500);

    return () => clearInterval(pollInterval);
  }, [sessionToken, questionId, uploadedImage, onAnswerChange]);

  // Handle direct file upload on laptop / mobile
  const handleDirectFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setUploadedImage(dataUrl);

      const payload = JSON.stringify({
        type: "HANDWRITTEN_NOTEBOOK",
        imageUrl: dataUrl,
        notes: studentNotes,
        timestamp: Date.now(),
      });
      onAnswerChange(payload);
    };
    reader.readAsDataURL(file);
  };

  const handleNotesChange = (newNotes: string) => {
    setStudentNotes(newNotes);
    const payload = JSON.stringify({
      type: "HANDWRITTEN_NOTEBOOK",
      imageUrl: uploadedImage,
      notes: newNotes,
      isBulkDeferred,
      timestamp: Date.now(),
    });
    onAnswerChange(payload);
  };

  const handleToggleBulkDeferred = () => {
    const nextVal = !isBulkDeferred;
    setIsBulkDeferred(nextVal);
    const payload = JSON.stringify({
      type: "HANDWRITTEN_NOTEBOOK",
      imageUrl: uploadedImage,
      notes: studentNotes,
      isBulkDeferred: nextVal,
      timestamp: Date.now(),
    });
    onAnswerChange(payload);
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
    setSyncStatus("WAITING");
    const payload = JSON.stringify({
      type: "HANDWRITTEN_NOTEBOOK",
      imageUrl: null,
      notes: studentNotes,
      isBulkDeferred,
      timestamp: Date.now(),
    });
    onAnswerChange(payload);
  };

  // When pen-and-paper scanning is disabled, keep workspace distraction-free (saved for future release)
  if (!SHOW_PEN_PAPER_SCAN_WORKSPACE) {
    return null;
  }

  return (
    <div className="space-y-5 font-sans animate-in fade-in duration-300">
      
      {/* ── 1. BOARD VALUE POINTS RUBRIC BANNER (SAVED FOR FUTURE RELEASE) ─────────── */}
      {SHOW_BOARD_MARKING_SCHEME_RUBRIC && rubric.valuePoints.length > 0 && (
        <div className="p-4 rounded-2xl glass-panel border border-amber-500/30 bg-amber-500/[0.04] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-bold text-zinc-900 dark:text-white">
                Official CBSE Marking Scheme ({marks} Marks)
              </span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
              Step-Marking Valuation
            </span>
          </div>

          {/* Value Points Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-amber-500/20 text-xs">
            {rubric.valuePoints.map((pt, idx) => (
              <div key={idx} className="bg-white/60 dark:bg-black/30 p-2.5 rounded-xl border border-amber-500/20">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-1">
                  <span>Step {pt.stepNumber}</span>
                  <span className="font-mono">+{pt.marks}M</span>
                </div>
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                  <MathText content={pt.description} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 2. WORKSPACE CONTAINER (3 SUBMISSION MODES) ─────────────────────────── */}
      <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-black/[0.08] dark:border-white/[0.08] shadow-xl space-y-5">
        
        {/* Header Callout */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.06]">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <span>✍️ Pen-and-Paper Subjective Workspace</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold">
                Board Hybrid Mode
              </span>
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Solve in your physical exam notebook. Attach your copy for step-by-step Board valuation.
            </p>
          </div>

          {/* Submission Mode Tabs */}
          <div className="segmented-dock p-1 rounded-xl flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("QR")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "QR"
                  ? "segmented-item-active text-zinc-900 dark:text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-500" />
              <span>Phone QR (Laptop)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("DIRECT")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "DIRECT"
                  ? "segmented-item-active text-zinc-900 dark:text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-cyan-500" />
              <span>Direct File / Camera</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("BULK")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "BULK"
                  ? "segmented-item-active text-zinc-900 dark:text-white shadow-sm"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-violet-500" />
              <span>Bulk End-of-Test</span>
            </button>
          </div>
        </div>

        {/* ── MODE 1: PHONE QR SYNC (BEST FOR LAPTOP USERS) ──────────────────────── */}
        {activeTab === "QR" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* QR Card */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-5 rounded-2xl bg-black/[0.02] dark:bg-black/30 border border-black/[0.08] dark:border-white/[0.08] text-center">
              {qrDataUrl ? (
                <div className="p-2 rounded-xl bg-white shadow-lg border border-zinc-200">
                  <img src={qrDataUrl} alt="Scan QR Code with phone" className="w-40 h-40 rounded-lg" />
                </div>
              ) : (
                <div className="w-40 h-40 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse flex items-center justify-center text-xs text-zinc-400">
                  Generating QR...
                </div>
              )}
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-3 font-semibold">
                Scan with smartphone camera
              </span>
            </div>

            {/* Instruction & Radar Listener */}
            <div className="md:col-span-7 space-y-3">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Zero Cables or Transfers Needed
                </h4>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  1. Scan the QR code using your phone camera (no app needed).<br />
                  2. Snap a photo of the notebook page where you solved this question.<br />
                  3. Tap <strong>"Sync to Laptop"</strong> — it appears right here in 1 second.
                </p>
              </div>

              {/* Live Listener Badge */}
              <div className="flex items-center gap-2 p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] text-xs">
                {uploadedImage ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      Notebook page received & synced to this test!
                    </span>
                  </>
                ) : (
                  <>
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                    <span className="text-zinc-600 dark:text-zinc-400 font-mono text-[11px]">
                      Live listening for phone snap...
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── MODE 2: DIRECT UPLOAD / WEBCAM SNAP ─────────────────────────────────── */}
        {activeTab === "DIRECT" && (
          <div className="space-y-4">
            <label className="block p-7 rounded-2xl border-2 border-dashed border-black/20 dark:border-white/20 hover:border-emerald-500/80 bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] text-center cursor-pointer transition-all">
              <Camera className="w-8 h-8 text-emerald-500 dark:text-emerald-400 mx-auto mb-2" />
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Choose Image File or Snap with Camera
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                Supports JPG, PNG, WebP up to 15MB. Ruled notebook sheets supported.
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleDirectFileUpload}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* ── MODE 3: BULK CONTINUOUS SOLVING (END OF TEST) ───────────────────────── */}
        {activeTab === "BULK" && (
          <div className="p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.08] dark:border-white/[0.08] space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isBulkDeferred}
                onChange={handleToggleBulkDeferred}
                className="mt-0.5 w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 accent-emerald-500 cursor-pointer"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-white block">
                  Solving continuously in physical answer booklet
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed block">
                  Keep full focus during your 3-hour timer. You will be prompted to upload all your booklet pages in one batch before final submission.
                </span>
              </div>
            </label>

            {isBulkDeferred && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Status: Question flagged for bulk paper valuation at test conclusion.</span>
              </div>
            )}
          </div>
        )}

        {/* ── 3. UPLOADED PAGE PREVIEW STRIP ─────────────────────────────────────── */}
        {uploadedImage && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-xl overflow-hidden border border-emerald-500/40 bg-black/40 shrink-0 relative group">
                <img src={uploadedImage} alt="Notebook sheet" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(true)}
                  className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-0">
                <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Notebook Page Captured</span>
                </span>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Ready for Step-by-Step Board Valuation
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsZoomOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 hover:bg-white text-xs font-bold text-zinc-700 dark:text-zinc-200 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Full Page</span>
              </button>

              <button
                type="button"
                onClick={handleRemoveImage}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Remove photo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── 4. OPTIONAL DERIVATION / FORMULA NOTES INPUT ───────────────────────── */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
            Optional Key Formulas / Result Summary:
          </label>
          <textarea
            value={studentNotes}
            onChange={(e) => handleNotesChange(e.target.value)}
            rows={2}
            placeholder="e.g. Formula used: e = -N dΦ/dt | Direction: Lenz's Law | Final answer boxed: 4.5 V"
            className="w-full px-3.5 py-2 text-xs rounded-xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-emerald-500 outline-none resize-none font-sans"
          />
        </div>

      </div>

      {/* ── 5. FULLSCREEN IMAGE ZOOM MODAL ─────────────────────────────────────── */}
      {isZoomOpen && uploadedImage && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 text-white">
            <span className="text-sm font-bold font-mono">
              Question {questionNumber} • Handwritten Notebook Inspection
            </span>
            <button
              onClick={() => setIsZoomOpen(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
            <img
              src={uploadedImage}
              alt="Zoomed notebook page"
              className="max-h-[85vh] max-w-full object-contain rounded-2xl shadow-2xl border border-white/10"
            />
          </div>
        </div>
      )}

    </div>
  );
}
