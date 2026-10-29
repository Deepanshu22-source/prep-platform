// ============================================================================
// FILE: src/lib/sentinel/social-formatter.ts
// PURPOSE: Generates high-impact, character-constrained micro-announcements
//          for X (Twitter) and rich Markdown posts for student subreddits.
// ============================================================================

import { ExamUpdate, UpdateType } from "@prisma/client";
import {
  TwitterPostPayload,
  RedditPostPayload,
  TwitterFormattingOptions,
  RedditFormattingOptions
} from "./social-types";
import { ExtractedCutoffTable } from "./cutoff-types";
import { SyllabusDiffReport } from "./syllabus-diff-types";

// ============================================================================
// TWITTER (X) LENGTH UTILITIES
// ============================================================================

const TWITTER_URL_LENGTH = 23; // Twitter t.co shortener wraps all URLs to 23 chars
const TWITTER_MAX_CHARS = 280;

/**
 * Accurately calculates effective Twitter character length where URLs count as 23 characters.
 */
export function calculateTwitterLength(text: string): number {
  const urlRegex = /https?:\/\/[^\s]+/g;
  const replaced = text.replace(urlRegex, "X".repeat(TWITTER_URL_LENGTH));
  return Array.from(replaced).length;
}

/**
 * Trims text gracefully to fit within character budget without cutting off URLs or words abruptly.
 */
function trimToBudget(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen - 3);
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > maxLen * 0.7) {
    return `${sliced.slice(0, lastSpace)}...`;
  }
  return `${sliced}...`;
}

// ============================================================================
// TWITTER (X) MICRO-POST FORMATTER
// ============================================================================

function getTwitterHeader(updateType: UpdateType): string {
  switch (updateType) {
    case "RESULT":
      return "🚨 OFFICIAL RESULT DECLARED! 🏆";
    case "ADMIT_CARD":
      return "🎫 ADMIT CARD / HALL TICKET OUT! ⚡";
    case "ANSWER_KEY":
      return "🔑 OFFICIAL ANSWER KEY RELEASED! 📝";
    case "EXAM_DATE":
      return "🗓 EXAM DATES / SCHEDULE REVISED! ⚠️";
    case "SYLLABUS_CHANGE":
      return "📘 SYLLABUS & PATTERN REVISED! 🔄";
    case "APPLICATION_FORM":
      return "📢 NEW OFFICIAL NOTIFICATION OUT! 🎯";
    case "CORRIGENDUM":
      return "📄 OFFICIAL CORRIGENDUM / NOTICE 📌";
    default:
      return "⚡ OFFICIAL EXAM ANNOUNCEMENT 📌";
  }
}

function getTwitterHashtags(examName: string, updateType: UpdateType): string[] {
  const tags = new Set<string>();
  const upper = examName.toUpperCase();

  if (upper.includes("UPSC")) tags.add("#UPSC");
  if (upper.includes("NDA")) tags.add("#NDA");
  if (upper.includes("CDS")) tags.add("#CDS");
  if (upper.includes("SSC")) tags.add("#SSC");
  if (upper.includes("CGL")) tags.add("#SSCCGL");
  if (upper.includes("CHSL")) tags.add("#SSCCHSL");
  if (upper.includes("NEET")) tags.add("#NEET");
  if (upper.includes("JEE")) tags.add("#JEE");
  if (upper.includes("IBPS")) tags.add("#IBPS");
  if (upper.includes("SBI")) tags.add("#SBI");
  if (upper.includes("RRB") || upper.includes("RAILWAY")) tags.add("#RailwayExams");

  switch (updateType) {
    case "RESULT":
      tags.add("#ExamResult");
      tags.add("#SarkariResult");
      break;
    case "ADMIT_CARD":
      tags.add("#AdmitCard");
      break;
    case "ANSWER_KEY":
      tags.add("#AnswerKey");
      break;
    default:
      tags.add("#ExamAlert");
  }

  tags.add("#PrepPlatform");
  return Array.from(tags).slice(0, 4);
}

/**
 * Formats an ExamUpdate into an attention-grabbing, viral tweet strictly capped at 280 characters.
 */
export function formatTwitterMicroPost(
  update: ExamUpdate,
  options?: TwitterFormattingOptions
): TwitterPostPayload {
  const maxLimit = options?.maxChars || TWITTER_MAX_CHARS;
  const appUrl = options?.appUrl || process.env.NEXT_PUBLIC_APP_URL || "https://prepplatform.in";
  const cleanAppUrl = appUrl.replace(/\/$/, "");

  // Deep link destination
  const targetWebUrl =
    update.updateType === "RESULT"
      ? `${cleanAppUrl}/updates/${update.id}/check`
      : update.cloudMirrorUrl || `${cleanAppUrl}/updates`;

  const header = getTwitterHeader(update.updateType);
  const examLine = `📌 ${update.examName}`;
  const noticeLine = update.title;
  const actionLabel = update.updateType === "RESULT" ? "🔍 Check Roll No:" : "⚡ Fast Link:";
  const linkSection = `${actionLabel} ${targetWebUrl}`;

  const hashtags = options?.includeHashtags !== false
    ? getTwitterHashtags(update.examName, update.updateType)
    : [];
  const hashtagSection = hashtags.join(" ");

  // Baseline structure (excluding summary):
  // [HEADER]
  // [EXAM LINE]
  // [NOTICE TITLE]
  // [SUMMARY]
  // [LINK]
  // [HASHTAGS]
  const skeleton = [
    header,
    "",
    examLine,
    noticeLine,
    "",
    linkSection,
    "",
    hashtagSection
  ].join("\n");

  const skeletonLen = calculateTwitterLength(skeleton);
  const availableBudgetForSummary = maxLimit - skeletonLen - 1; // 1 for newline

  let summarySection = "";
  if (availableBudgetForSummary > 25 && update.summaryEn) {
    summarySection = trimToBudget(update.summaryEn, availableBudgetForSummary);
  }

  const finalLines = [
    header,
    "",
    examLine,
    noticeLine,
    summarySection ? `\n📝 ${summarySection}` : null,
    "",
    linkSection,
    hashtagSection ? `\n${hashtagSection}` : null
  ].filter((l) => l !== null);

  let finalTweet = finalLines.join("\n").trim();

  // Safeguard: Ensure final tweet is strictly <= maxLimit
  while (calculateTwitterLength(finalTweet) > maxLimit) {
    // If still overflowing, drop the summary completely
    finalTweet = [
      header,
      "",
      examLine,
      noticeLine.length > 50 ? `${noticeLine.slice(0, 47)}...` : noticeLine,
      "",
      linkSection,
      hashtagSection ? `\n${hashtagSection}` : null
    ]
      .filter((l) => l !== null)
      .join("\n")
      .trim();
    break;
  }

  const effectiveCount = calculateTwitterLength(finalTweet);
  const remaining = Math.max(0, maxLimit - effectiveCount);
  const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(finalTweet)}`;

  return {
    text: finalTweet,
    characterCount: effectiveCount,
    remainingCharacters: remaining,
    hashtags,
    targetWebUrl,
    intentUrl
  };
}

// ============================================================================
// REDDIT STUDENT COMMUNITY FORMATTER
// ============================================================================

/**
 * Maps an exam notice to the most relevant high-density student subreddit.
 */
export function mapExamToSubreddit(examName: string, category: string): string {
  const upperExam = examName.toUpperCase();
  const upperCat = category.toUpperCase();

  // Defence Exams
  if (
    upperExam.includes("NDA") ||
    upperExam.includes("CDS") ||
    upperExam.includes("AFCAT") ||
    upperCat.includes("DEFENCE")
  ) {
    return "r/IndianDefense";
  }

  // UPSC Civil Services & State PCS
  if (
    upperExam.includes("UPSC") ||
    upperExam.includes("CSE") ||
    upperExam.includes("IAS") ||
    upperExam.includes("IPS") ||
    upperExam.includes("PCS")
  ) {
    return "r/UPSC";
  }

  // SSC Exams (CGL, CHSL, MTS, CPO, GD)
  if (upperExam.includes("SSC") || upperCat.includes("STAFF SELECTION")) {
    return "r/ssc";
  }

  // Engineering & Medical Entrances (JEE, NEET, GATE, BITSAT)
  if (
    upperExam.includes("JEE") ||
    upperExam.includes("NEET") ||
    upperExam.includes("GATE") ||
    upperCat.includes("ENGINEERING") ||
    upperCat.includes("MEDICAL")
  ) {
    return "r/JEENEETards";
  }

  // Default Academic & Govt Jobs hub
  return "r/Indian_Academia";
}

/**
 * Formats an ExamUpdate notice into rich, high-engagement Reddit Markdown.
 */
export function formatRedditPost(
  update: ExamUpdate,
  options?: RedditFormattingOptions
): RedditPostPayload {
  const subreddit = options?.customSubreddit || mapExamToSubreddit(update.examName, update.category);
  const cleanSub = subreddit.replace(/^r\//, "");
  const appUrl = options?.appUrl || process.env.NEXT_PUBLIC_APP_URL || "https://prepplatform.in";
  const cleanAppUrl = appUrl.replace(/\/$/, "");

  // Title with clear official bracket tag
  const tag =
    update.updateType === "RESULT"
      ? "[Result]"
      : update.updateType === "ADMIT_CARD"
      ? "[Admit Card]"
      : update.updateType === "ANSWER_KEY"
      ? "[Answer Key]"
      : update.updateType === "SYLLABUS_CHANGE"
      ? "[Syllabus Revised]"
      : "[Official Notice]";

  const postTitle = `${tag} ${update.examName}: ${update.title}`;

  const lines: string[] = [];

  // 1. Header Banner
  lines.push(`### 📢 Official Update: ${update.examName}`);
  lines.push(`**Source Portal:** ${update.sourcePortal} | **Category:** ${update.category}`);
  lines.push(`---`);

  // 2. Summary
  lines.push(`#### 📝 Key Summary & Takeaway`);
  lines.push(`> ${update.summaryEn}`);

  if (update.summaryHi) {
    lines.push(``);
    lines.push(`*हिंदी सारांश:* ${update.summaryHi}`);
  }

  // 3. Category Cut-Off Table if available (Phase 2.2)
  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;

  const cutoffs = meta.cutoffs as ExtractedCutoffTable | undefined;
  if (options?.includeCutoffs !== false && cutoffs?.hasCutoffData && cutoffs.categories?.length > 0) {
    lines.push(``);
    lines.push(`#### 📊 Category-Wise Cut-Off Marks`);
    lines.push(`| Category | Cut-Off Marks |`);
    lines.push(`| :--- | :---: |`);
    for (const c of cutoffs.categories) {
      lines.push(`| **${c.category}** | \`${c.cutoffMarksFormatted || c.cutoffMarks}\` |`);
    }

    if (cutoffs.totalCandidatesShortlisted) {
      lines.push(``);
      lines.push(`*👥 Total Shortlisted Candidates:* **${cutoffs.totalCandidatesShortlisted.toLocaleString("en-IN")}**`);
    }
  }

  // 4. Curriculum / Syllabus Revisions if available (Phase 2.3)
  const syllabusDiff = meta.syllabusDiff as SyllabusDiffReport | undefined;
  if (options?.includeSyllabus !== false && syllabusDiff?.hasSyllabusChanges) {
    lines.push(``);
    lines.push(`#### 🔄 Syllabus & Pattern Changes Detected`);
    if (syllabusDiff.addedTopics?.length > 0) {
      lines.push(`* ➕ **Added Topics:** ${syllabusDiff.addedTopics.slice(0, 4).map((t) => t.topic).join(", ")}`);
    }
    if (syllabusDiff.removedTopics?.length > 0) {
      lines.push(`* ➖ **Dropped Topics:** ${syllabusDiff.removedTopics.slice(0, 4).map((t) => t.topic).join(", ")}`);
    }
    if (syllabusDiff.patternChanges?.length > 0) {
      const p = syllabusDiff.patternChanges[0];
      lines.push(`* ⚡ **Pattern Shift:** ${p.parameter} (${p.revisedPattern})`);
    }
  }

  // 5. In-Message Roll Number Qualification Finder (Phase 3.3)
  if (update.updateType === "RESULT") {
    const checkMicroAppUrl = `${cleanAppUrl}/updates/${update.id}/check`;
    lines.push(``);
    lines.push(`---`);
    lines.push(`#### 🔍 Check Your Roll Number (No 200-Page PDF Download Needed)`);
    lines.push(`You can verify if you are shortlisted directly online in $< 100$ms without searching through a 50MB PDF:`);
    lines.push(`👉 **[Click Here to Check Your Roll Number Online](${checkMicroAppUrl})**`);
  }

  // 6. Direct Downloads & Mirrors (Anti-404 CDN)
  lines.push(``);
  lines.push(`---`);
  lines.push(`#### 📥 Official Links & CDN Mirror`);
  if (update.cloudMirrorUrl && options?.includeCloudMirror !== false) {
    lines.push(`* ⚡ **High-Speed CDN Mirror (Anti-404):** [Direct Download PDF](${update.cloudMirrorUrl})`);
  }
  lines.push(`* 🏛 **Official Govt Portal Source:** [Original Notice Link](${update.officialUrl})`);
  lines.push(`* 🌐 **PrepPlatform Live Timeline:** [View on PrepPlatform](${cleanAppUrl}/updates)`);

  const markdownBody = lines.join("\n");

  const intentUrl = `https://www.reddit.com/r/${cleanSub}/submit?title=${encodeURIComponent(
    postTitle
  )}&text=${encodeURIComponent(markdownBody)}`;

  return {
    subreddit: `r/${cleanSub}`,
    title: postTitle,
    markdownBody,
    intentUrl
  };
}
