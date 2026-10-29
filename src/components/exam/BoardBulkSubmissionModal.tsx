"use client";

import React, { useState } from "react";
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  Camera,
  ArrowRight,
  Layers,
  Sparkles
} from "lucide-react";

interface BoardBulkSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSubmit: (bulkImages?: string[]) => void;
  examTitle: string;
  totalQuestions: number;
  subjectiveCount: number;
  attachedCount: number;
}

export default function BoardBulkSubmissionModal({
  isOpen,
  onClose,
  onConfirmSubmit,
  examTitle,
  totalQuestions,
  subjectiveCount,
  attachedCount,
}: BoardBulkSubmissionModalProps) {
  const [bulkFiles, setBulkFiles] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleMultipleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsProcessing(true);
    const readPromises = files.map((file) => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result as string);
        reader.readAsDataURL(file);
      });
    });

    Promise.all(readPromises).then((results) => {
      setBulkFiles((prev) => [...prev, ...results]);
      setIsProcessing(false);
    });
  };

  const handleRemoveFile = (index: number) => {
    setBulkFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="max-w-lg w-full rounded-3xl glass-panel border border-black/[0.1] dark:border-white/[0.1] p-6 sm:p-8 shadow-2xl space-y-6 relative">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-zinc-400 hover:text-black dark:hover:text-white bg-black/[0.04] dark:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Board Examination Final Submission</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
            Review Your Answer Sheets
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {examTitle} • Final Copy Valuation Handover
          </p>
        </div>

        {/* Summary Metric Ribbon */}
        <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] text-xs">
          <div>
            <span className="text-zinc-500 font-mono uppercase text-[10px] block">Total Questions</span>
            <span className="text-lg font-black text-zinc-900 dark:text-white font-mono">{totalQuestions} Qs</span>
          </div>
          <div>
            <span className="text-zinc-500 font-mono uppercase text-[10px] block">Subjective Answer Sheets</span>
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {attachedCount + bulkFiles.length} / {subjectiveCount} Attached
            </span>
          </div>
        </div>

        {/* Bulk Photo Upload Area */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-900 dark:text-white">
              Add Remaining Physical Booklet Pages (Optional)
            </span>
            <span className="text-[11px] font-mono text-zinc-500">
              {bulkFiles.length} pages added
            </span>
          </div>

          <label className="block p-5 rounded-2xl border-2 border-dashed border-black/15 dark:border-white/15 hover:border-emerald-500/60 bg-black/[0.01] dark:bg-white/[0.02] text-center cursor-pointer transition-all">
            <Camera className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-zinc-900 dark:text-white">
              Snap / Select Booklet Pages (Multi-Page)
            </p>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Select multiple photos at once (Page 1, Page 2, Page 3...)
            </p>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleMultipleFiles}
              className="hidden"
            />
          </label>

          {/* Thumbnails of bulk added files */}
          {bulkFiles.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto py-2 custom-scrollbar">
              {bulkFiles.map((src, i) => (
                <div key={i} className="relative w-14 h-14 rounded-xl overflow-hidden border border-emerald-500/30 shrink-0 group">
                  <img src={src} alt={`Booklet page ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    onClick={() => handleRemoveFile(i)}
                    className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-rose-400 transition-opacity"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-0.5 left-1 text-[8px] font-mono bg-black/70 text-white px-1 rounded">
                    P{i + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit Actions */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
          >
            Return to Test
          </button>

          <button
            type="button"
            onClick={() => onConfirmSubmit(bulkFiles)}
            className="w-full sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-extrabold text-xs shadow-lg shadow-emerald-950/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Submit for Gemini Step Valuation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
}
