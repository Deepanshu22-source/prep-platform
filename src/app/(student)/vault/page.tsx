"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Zap,
  Calculator,
  HelpCircle,
  AlertOctagon,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  BookOpen,
  Filter,
  CheckCircle2,
  Trash2,
  Layers
} from "lucide-react";
import { BookmarkTag } from "@prisma/client";
import { useUser } from "@/context/UserContext";
import {
  getUserBookmarksAction,
  BookmarkWithDetails
} from "@/actions/bookmarks";
import MathText from "@/components/MathText";
import BookmarkButton, { TAG_METADATA } from "@/components/BookmarkButton";

export default function RevisionVaultPage() {
  const { user, loading: userLoading, targetExam } = useUser();
  const router = useRouter();

  const [bookmarks, setBookmarks] = useState<BookmarkWithDetails[]>([]);
  const [countsByTag, setCountsByTag] = useState<Record<string, number>>({});
  const [activeTag, setActiveTag] = useState<BookmarkTag | "ALL">("ALL");
  const [loading, setLoading] = useState<boolean>(true);
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [flashcardMode, setFlashcardMode] = useState<boolean>(false);
  const [flashcardIndex, setFlashcardIndex] = useState<number>(0);

  const loadBookmarks = async (tagFilter: BookmarkTag | "ALL", overrideUserId?: string) => {
    const activeUserId = overrideUserId || user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
    setLoading(true);
    try {
      const res = await getUserBookmarksAction({
        userId: activeUserId,
        tagFilter
      });
      if (res.success) {
        setBookmarks(res.bookmarks as any);
        setCountsByTag(res.countsByTag);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!userLoading) {
      const activeUserId = user?.id || "f6c6049b-547c-4726-a892-701bb022baf2";
      loadBookmarks(activeTag, activeUserId);
    }
  }, [user, userLoading, activeTag]);

  const toggleSolution = (qId: string) => {
    setRevealedSolutions(prev => ({ ...prev, [qId]: !prev[qId] }));
  };

  const handleBookmarkChange = () => {
    loadBookmarks(activeTag);
  };

  const currentCount = countsByTag[activeTag] || 0;

  return (
    <div className="min-h-full pb-32 max-w-6xl mx-auto px-4 pt-6 font-sans">
      
      {/* 1. TOP HEADER & LAUNCH DRILL CTA */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.08] mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mb-2 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
            Smart Revision Vault • High-Retention Practice
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Revision Vault
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1">
            Curate tricky traps, key formulas, and conceptual doubts into high-yield CBT drills.
          </p>
        </div>

        {/* Primary Action Button */}
        <div className="flex items-center gap-3">
          {bookmarks.length > 0 && (
            <button
              onClick={() => {
                setFlashcardMode(!flashcardMode);
                setFlashcardIndex(0);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{flashcardMode ? "List View" : "Flashcard Mode"}</span>
            </button>
          )}

          <Link
            href={`/exam?mode=revision&tag=${activeTag}`}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              bookmarks.length > 0
                ? "bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-950/40 active:scale-95 cursor-pointer"
                : "bg-black/[0.04] dark:bg-white/[0.04] text-zinc-400 dark:text-zinc-600 cursor-not-allowed pointer-events-none border border-black/[0.05] dark:border-white/[0.05]"
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>Launch Revision Drill ({bookmarks.length} Qs)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 2. CATEGORY TABS (TAG FILTERING) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 scrollbar-thin scrollbar-thumb-zinc-800">
        <button
          onClick={() => setActiveTag("ALL")}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap border cursor-pointer ${
            activeTag === "ALL"
              ? "bg-black text-white dark:bg-white dark:text-black border-transparent font-bold shadow-sm"
              : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
          }`}
        >
          <span>All Saved</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${activeTag === "ALL" ? "bg-white/20 text-white dark:bg-black/20 dark:text-black" : "bg-black/[0.06] dark:bg-white/10 text-zinc-600 dark:text-zinc-300"}`}>
            {countsByTag.ALL || 0}
          </span>
        </button>

        {(Object.keys(TAG_METADATA) as BookmarkTag[]).map(tKey => {
          const meta = TAG_METADATA[tKey];
          const Icon = meta.icon;
          const count = countsByTag[tKey] || 0;
          const isSelected = activeTag === tKey;

          return (
            <button
              key={tKey}
              onClick={() => setActiveTag(tKey)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap border ${
                isSelected
                  ? `${meta.bg} ${meta.color} border ${meta.border} font-bold shadow-sm`
                  : "glass-panel text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
              <span>{meta.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isSelected ? "bg-black/10 dark:bg-white/10" : "bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. CONTENT AREA */}
      {loading ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center space-y-3">
          <div className="w-6 h-6 border-2 border-zinc-700 border-t-white rounded-full animate-spin" />
          <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
            Loading your revision vault...
          </p>
        </div>
      ) : bookmarks.length === 0 ? (
        /* Empty State */
        <div className="p-12 text-center glass-panel rounded-3xl max-w-lg mx-auto mt-6 shadow-2xl border border-black/[0.08] dark:border-white/[0.08]">
          <div className="w-12 h-12 rounded-2xl bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center mx-auto mb-4 text-purple-400">
            <Bookmark className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">
            No Questions in this Vault Category
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
            Bookmark tricky questions during your CBT exams, results review, or library practice to populate your personal revision engine.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/library"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-xs font-bold transition-colors shadow-md cursor-pointer"
            >
              <span>Explore Question Library</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : flashcardMode ? (
        /* 4. FLASHCARD RAPID DRILL MODE */
        (() => {
          const b = bookmarks[flashcardIndex];
          const q = b.question;
          const meta = TAG_METADATA[b.tag] || TAG_METADATA.GENERAL;
          const isRevealed = revealedSolutions[q.id];

          return (
            <div className="max-w-2xl mx-auto space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400 px-1">
                <div className="flex items-center gap-2">
                  <span>Flashcard {flashcardIndex + 1} of {bookmarks.length}</span>
                  {q.year && (
                    <span className="text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md font-bold">
                      📅 {q.year}{q.shift && q.shift !== "null" ? ` • ${q.shift}` : ""}
                    </span>
                  )}
                </div>
                <span className={`px-2.5 py-0.5 rounded-full ${meta.bg} ${meta.color} border ${meta.border} font-bold`}>
                  {meta.label}
                </span>
              </div>

              <div className="p-8 rounded-3xl glass-panel shadow-2xl space-y-6 border border-black/[0.08] dark:border-white/[0.08]">
                {b.notes && (
                  <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-700 dark:text-purple-300 italic">
                    💭 Student Note: {b.notes}
                  </div>
                )}

                <div className="text-base text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                  <MathText content={q.text} imageUrls={q.imageUrls} />
                </div>

                {/* Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {[
                    { label: "A", val: q.optA },
                    { label: "B", val: q.optB },
                    { label: "C", val: q.optC },
                    { label: "D", val: q.optD },
                    ...(q.optE ? [{ label: "E", val: q.optE }] : [])
                  ].map(opt => (
                    <div
                      key={opt.label}
                      className={`p-3 rounded-xl border text-xs font-mono flex items-center gap-2 ${
                        isRevealed && opt.label === q.correctAnswer
                          ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold"
                          : "bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-black/[0.05] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center font-bold text-[10px]">
                        {opt.label}
                      </span>
                      <span>{opt.val || `Option ${opt.label}`}</span>
                    </div>
                  ))}
                </div>

                {/* Solution Reveal */}
                {isRevealed && (
                  <div className="p-4 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] space-y-2 text-xs animate-in fade-in duration-150">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">✓ Correct Answer: {q.correctAnswer}</span>
                    <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Ideal Solve Time: {q.idealTime || 60} seconds. Target Exam: {targetExam}.
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] dark:border-white/[0.06]">
                  <button
                    onClick={() => toggleSolution(q.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] cursor-pointer"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{isRevealed ? "Hide Answer" : "Reveal Answer"}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setFlashcardIndex(prev => Math.max(0, prev - 1))}
                      disabled={flashcardIndex === 0}
                      className="px-3 py-1.5 rounded-xl text-xs font-mono bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 disabled:opacity-30 cursor-pointer"
                    >
                      ← Prev
                    </button>
                    <button
                      onClick={() => setFlashcardIndex(prev => Math.min(bookmarks.length - 1, prev + 1))}
                      disabled={flashcardIndex === bookmarks.length - 1}
                      className="px-3 py-1.5 rounded-xl text-xs font-mono bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 font-bold disabled:opacity-30 cursor-pointer shadow-sm"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* 5. STANDARD VAULT CARD LIST */
        <div className="space-y-4">
          {bookmarks.map((b, idx) => {
            const q = b.question;
            const meta = TAG_METADATA[b.tag] || TAG_METADATA.GENERAL;
            const Icon = meta.icon;
            const isRevealed = revealedSolutions[q.id];

            return (
              <div
                key={b.id}
                className="p-6 rounded-2xl glass-panel hover:border-black/20 dark:hover:border-white/20 transition-all space-y-4 shadow-xl"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">#{idx + 1}</span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${meta.bg} ${meta.color} border ${meta.border}`}>
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.label}</span>
                    </span>

                    {q.year && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-600 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-md shadow-[0_0_8px_rgba(245,158,11,0.12)]">
                        📅 {q.year}{q.shift && q.shift !== "null" ? ` • ${q.shift}` : ""}
                      </span>
                    )}

                    {q.subject && (
                      <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-black/[0.04] dark:bg-white/[0.06] px-2 py-0.5 rounded-md border border-black/[0.08] dark:border-white/[0.08]">
                        {q.subject.name}
                      </span>
                    )}

                    {q.chapter && (
                      <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-black/[0.04] dark:bg-white/[0.06] px-2 py-0.5 rounded-md border border-black/[0.08] dark:border-white/[0.08]">
                        {q.chapter.name}
                      </span>
                    )}
                  </div>

                  {/* Bookmark Button to modify/remove */}
                  <BookmarkButton
                    questionId={q.id}
                    initialIsBookmarked={true}
                    initialTag={b.tag}
                    initialNotes={b.notes || ""}
                    variant="compact"
                    onBookmarkChange={handleBookmarkChange}
                  />
                </div>

                {/* Optional Note */}
                {b.notes && (
                  <div className="px-3.5 py-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-700 dark:text-purple-300 italic">
                    💭 <strong>Note:</strong> {b.notes}
                  </div>
                )}

                {/* Question Text */}
                <div className="text-sm text-zinc-900 dark:text-zinc-200 font-medium leading-relaxed">
                  <MathText content={q.text} imageUrls={q.imageUrls} />
                </div>

                {/* Solution Reveal Toggle */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    onClick={() => toggleSolution(q.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{isRevealed ? "Hide Answer & Key" : "View Correct Answer & Rubric"}</span>
                  </button>

                  <span className="text-xs font-mono text-zinc-500">
                    Ideal: {q.idealTime || 60}s {q.year ? `• ${q.year}` : ""}
                  </span>
                </div>

                {/* Revealed Answer Box */}
                {isRevealed && (
                  <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-850 space-y-2 text-xs animate-in fade-in duration-150">
                    <span className="font-bold text-emerald-400">
                      ✓ Official Correct Option: Option {q.correctAnswer}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                      <div className={`p-2 rounded ${q.correctAnswer === "A" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "bg-zinc-950 text-zinc-400"}`}>
                        A: {q.optA || "Option A"}
                      </div>
                      <div className={`p-2 rounded ${q.correctAnswer === "B" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "bg-zinc-950 text-zinc-400"}`}>
                        B: {q.optB || "Option B"}
                      </div>
                      <div className={`p-2 rounded ${q.correctAnswer === "C" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "bg-zinc-950 text-zinc-400"}`}>
                        C: {q.optC || "Option C"}
                      </div>
                      <div className={`p-2 rounded ${q.correctAnswer === "D" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "bg-zinc-950 text-zinc-400"}`}>
                        D: {q.optD || "Option D"}
                      </div>
                      {q.optE && (
                        <div className={`p-2 rounded ${q.correctAnswer === "E" ? "bg-emerald-500/20 text-emerald-300 font-bold" : "bg-zinc-950 text-zinc-400"}`}>
                          E: {q.optE}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
