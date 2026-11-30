"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Bookmark,
  Zap,
  Calculator,
  HelpCircle,
  AlertOctagon,
  Check,
  Trash2,
  X,
  FileText
} from "lucide-react";
import { BookmarkTag } from "@prisma/client";
import { useUser } from "@/context/UserContext";
import {
  toggleBookmarkAction,
  getQuestionBookmarkStatusAction
} from "@/actions/bookmarks";

interface BookmarkButtonProps {
  questionId: string;
  initialIsBookmarked?: boolean;
  initialTag?: BookmarkTag;
  initialNotes?: string;
  variant?: "icon-only" | "pill" | "compact";
  onBookmarkChange?: (isBookmarked: boolean, tag: BookmarkTag) => void;
}

export const TAG_METADATA: Record<
  BookmarkTag,
  { label: string; icon: any; color: string; bg: string; border: string }
> = {
  CALCULATION_TRAP: {
    label: "Calculation Trap",
    icon: Calculator,
    color: "text-amber-900 dark:text-amber-300",
    bg: "bg-amber-100 dark:bg-amber-500/10",
    border: "border-amber-300 dark:border-amber-500/30"
  },
  FORMULA_TO_MEMORIZE: {
    label: "Key Formula",
    icon: Zap,
    color: "text-blue-900 dark:text-blue-300",
    bg: "bg-blue-100 dark:bg-blue-500/10",
    border: "border-blue-300 dark:border-blue-500/30"
  },
  CONCEPT_DOUBT: {
    label: "Concept Doubt",
    icon: HelpCircle,
    color: "text-purple-900 dark:text-purple-300",
    bg: "bg-purple-100 dark:bg-purple-500/10",
    border: "border-purple-300 dark:border-purple-500/30"
  },
  REVISE_BEFORE_EXAM: {
    label: "Pre-Exam Priority",
    icon: AlertOctagon,
    color: "text-rose-900 dark:text-rose-300",
    bg: "bg-rose-100 dark:bg-rose-500/10",
    border: "border-rose-300 dark:border-rose-500/30"
  },
  GENERAL: {
    label: "General Revision",
    icon: Bookmark,
    color: "text-emerald-900 dark:text-emerald-300",
    bg: "bg-emerald-100 dark:bg-emerald-500/10",
    border: "border-emerald-300 dark:border-emerald-500/30"
  }
};

export default function BookmarkButton({
  questionId,
  initialIsBookmarked = false,
  initialTag = "GENERAL",
  initialNotes = "",
  variant = "pill",
  onBookmarkChange
}: BookmarkButtonProps) {
  const { user, activeUserId } = useUser();
  const effectiveUserId = user?.id || activeUserId;
  const [isBookmarked, setIsBookmarked] = useState<boolean>(initialIsBookmarked);
  const [tag, setTag] = useState<BookmarkTag>(initialTag);
  const [notes, setNotes] = useState<string>(initialNotes);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Sync bookmark status on mount if not provided explicitly
  useEffect(() => {
    if (effectiveUserId && !initialIsBookmarked) {
      getQuestionBookmarkStatusAction(effectiveUserId, questionId).then(res => {
        if (res.isBookmarked && res.bookmark) {
          setIsBookmarked(true);
          setTag(res.bookmark.tag);
          setNotes(res.bookmark.notes || "");
        }
      });
    }
  }, [effectiveUserId, questionId, initialIsBookmarked]);

  // Click outside listener to close popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleSelectTag = async (selectedTag: BookmarkTag) => {
    if (!effectiveUserId) return;
    setIsSaving(true);
    setTag(selectedTag);
    setIsBookmarked(true);

    try {
      const res = await toggleBookmarkAction({
        userId: effectiveUserId,
        questionId,
        tag: selectedTag,
        notes: notes || undefined,
        forceAction: "bookmark"
      });

      if (res.success) {
        if (onBookmarkChange) onBookmarkChange(true, selectedTag);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
      setIsOpen(false);
    }
  };

  const handleRemoveBookmark = async () => {
    if (!effectiveUserId) return;
    setIsSaving(true);
    try {
      const res = await toggleBookmarkAction({
        userId: effectiveUserId,
        questionId,
        forceAction: "unbookmark"
      });
      if (res.success) {
        setIsBookmarked(false);
        setIsOpen(false);
        if (onBookmarkChange) onBookmarkChange(false, "GENERAL");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const currentMeta = TAG_METADATA[tag] || TAG_METADATA.GENERAL;
  const TagIcon = currentMeta.icon;

  return (
    <div className="relative inline-block font-sans" ref={popoverRef}>
      {/* TRIGGER BUTTON */}
      {variant === "icon-only" ? (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`p-1.5 rounded-lg transition-all cursor-pointer ${
            isBookmarked
              ? `${currentMeta.bg} ${currentMeta.color} border ${currentMeta.border} shadow-2xs`
              : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.08]"
          }`}
          title={isBookmarked ? `Bookmarked: ${currentMeta.label}` : "Save to Revision Vault"}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? "fill-current" : ""}`} />
        </button>
      ) : variant === "compact" ? (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-all shrink-0 ${
            isBookmarked
              ? `${currentMeta.bg} ${currentMeta.color} border ${currentMeta.border} font-bold`
              : "bg-zinc-100 hover:bg-zinc-200 text-zinc-800 hover:text-black border border-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white dark:border-zinc-800 font-medium"
          }`}
          title={isBookmarked ? `Vault: ${currentMeta.label}` : "Save to Vault"}
        >
          <Bookmark className={`w-3.5 h-3.5 shrink-0 ${isBookmarked ? "fill-current" : ""}`} />
          <span>{isBookmarked ? "Saved" : "Vault"}</span>
        </button>
      ) : (
        /* Full Pill Variant */
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            isBookmarked
              ? `${currentMeta.bg} ${currentMeta.color} border ${currentMeta.border} shadow-sm`
              : "bg-zinc-900/90 hover:bg-zinc-800/90 text-zinc-300 hover:text-white border border-zinc-800"
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-current" : ""}`} />
          <span>{isBookmarked ? currentMeta.label : "Bookmark Question"}</span>
        </button>
      )}

      {/* CATEGORY TAGGING POPOVER */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 p-3 bg-zinc-900/95 backdrop-blur-md border border-zinc-700/80 rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 text-amber-400" />
              <span>Smart Revision Vault</span>
            </span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-zinc-500 hover:text-white p-1 rounded hover:bg-zinc-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] text-zinc-400 mb-2">
            Select a learning category to organize your revision drills:
          </p>

          {/* Tag Options */}
          <div className="space-y-1 mb-3">
            {(Object.keys(TAG_METADATA) as BookmarkTag[]).map(tKey => {
              const meta = TAG_METADATA[tKey];
              const Icon = meta.icon;
              const isSelected = isBookmarked && tag === tKey;

              return (
                <button
                  key={tKey}
                  onClick={() => handleSelectTag(tKey)}
                  disabled={isSaving}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    isSelected
                      ? `${meta.bg} ${meta.color} border ${meta.border} font-bold`
                      : "text-zinc-300 hover:bg-zinc-800/80 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                    <span>{meta.label}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-current" />}
                </button>
              );
            })}
          </div>

          {/* Quick Note Input */}
          <div className="pt-2 border-t border-zinc-800/60">
            <div className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
              <FileText className="w-3 h-3 text-zinc-500" />
              <span>Personal note (optional):</span>
            </div>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g., Watch out for negative sign..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-500 mb-2"
              onKeyDown={e => {
                if (e.key === "Enter") {
                  handleSelectTag(tag);
                }
              }}
            />
          </div>

          {/* Remove Bookmark Option */}
          {isBookmarked && (
            <div className="pt-2 border-t border-zinc-800 flex justify-end">
              <button
                onClick={handleRemoveBookmark}
                disabled={isSaving}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400 hover:text-rose-300 px-2 py-1 rounded hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Remove Bookmark</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
