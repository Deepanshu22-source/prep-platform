// ============================================================================
// FILE: src/lib/sentinel/telegram-formatter.ts
// PURPOSE: Rich HTML message and inline keyboard formatter for public Telegram
//          channel exam broadcasts (@PrepPlatformAlerts).
// ============================================================================

import { ExamUpdate, UpdateType } from "@prisma/client";
import { BroadcastFormattingOptions } from "./telegram-broadcast-types";
import { ExtractedCutoffTable } from "./cutoff-types";
import { SyllabusDiffReport } from "./syllabus-diff-types";

// ============================================================================
// HTML ESCAPING
// ============================================================================

export function escapeTelegramHtml(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ============================================================================
// HASHTAG GENERATOR
// ============================================================================

/**
 * Generates relevant, clean hashtags for Indian competitive exams.
 * Removes special characters and formats tags cleanly.
 */
export function generateExamHashtags(
  examName: string,
  category: string,
  updateType: UpdateType
): string[] {
  const tags = new Set<string>();

  // 1. Core Exam Acronyms & Boards
  const upperExam = examName.toUpperCase();
  if (upperExam.includes("UPSC")) tags.add("#UPSC");
  if (upperExam.includes("SSC")) tags.add("#SSC");
  if (upperExam.includes("NTA")) tags.add("#NTA");
  if (upperExam.includes("IBPS")) tags.add("#IBPS");
  if (upperExam.includes("SBI")) tags.add("#SBI");
  if (upperExam.includes("RRB") || upperExam.includes("RAILWAY")) tags.add("#Railway");
  if (upperExam.includes("CBSE")) tags.add("#CBSE");
  if (upperExam.includes("NDA")) tags.add("#NDA");
  if (upperExam.includes("CDS")) tags.add("#CDS");
  if (upperExam.includes("CGL")) tags.add("#SSCCGL");
  if (upperExam.includes("CHSL")) tags.add("#SSCCHSL");
  if (upperExam.includes("MTS")) tags.add("#SSCMTS");
  if (upperExam.includes("GD")) tags.add("#SSCGD");
  if (upperExam.includes("CPO")) tags.add("#SSCCPO");
  if (upperExam.includes("NEET")) tags.add("#NEETUG");
  if (upperExam.includes("JEE")) tags.add("#JEEMain");

  // 2. Year Tag
  const yearMatch = examName.match(/\b(202[4-9])\b/);
  if (yearMatch) {
    const year = yearMatch[1];
    if (upperExam.includes("NDA")) tags.add(`#NDA${year}`);
    if (upperExam.includes("CGL")) tags.add(`#CGL${year}`);
    if (upperExam.includes("NEET")) tags.add(`#NEET${year}`);
  }

  // 3. Category Tag
  const cleanCat = category.replace(/[^a-zA-Z0-9]/g, "");
  if (cleanCat.length > 2) {
    tags.add(`#${cleanCat}`);
  }

  // 4. Update Type Tag
  switch (updateType) {
    case "RESULT":
      tags.add("#ExamResult");
      tags.add("#MeritList");
      break;
    case "ADMIT_CARD":
      tags.add("#AdmitCard");
      tags.add("#HallTicket");
      break;
    case "ANSWER_KEY":
      tags.add("#AnswerKey");
      tags.add("#ResponseSheet");
      break;
    case "SYLLABUS_CHANGE":
      tags.add("#SyllabusRevision");
      tags.add("#ExamPattern");
      break;
    case "EXAM_DATE":
      tags.add("#ExamDates");
      tags.add("#Schedule");
      break;
    case "APPLICATION_FORM":
      tags.add("#NewVacancy");
      tags.add("#ApplyOnline");
      break;
    case "CORRIGENDUM":
      tags.add("#Corrigendum");
      tags.add("#OfficialNotice");
      break;
    default:
      tags.add("#ExamAlert");
  }

  // 5. Standard Student Discovery Tags
  tags.add("#SarkariResult");
  tags.add("#PrepPlatform");

  return Array.from(tags).slice(0, 7);
}

// ============================================================================
// HEADER BANNER BUILDER
// ============================================================================

function getHeaderBanner(updateType: UpdateType, importance: string): string {
  const isCritical = importance === "CRITICAL";

  switch (updateType) {
    case "RESULT":
      return `🚨 <b>OFFICIAL RESULT DECLARED!</b> 🏆${isCritical ? " ⚡" : ""}`;
    case "ADMIT_CARD":
      return `🎫 <b>ADMIT CARD / HALL TICKET OUT!</b> ⚡${isCritical ? " 🔴" : ""}`;
    case "ANSWER_KEY":
      return `🔑 <b>OFFICIAL ANSWER KEY RELEASED!</b> 📝`;
    case "SYLLABUS_CHANGE":
      return `📘 <b>OFFICIAL SYLLABUS & PATTERN REVISED!</b> 🔄`;
    case "EXAM_DATE":
      return `⚠️ <b>EXAM DATE / TIMINGS REVISED!</b> 🗓`;
    case "APPLICATION_FORM":
      return `📢 <b>NEW OFFICIAL NOTIFICATION / APPLY ONLINE!</b> 🎯`;
    case "CORRIGENDUM":
      return `📄 <b>IMPORTANT CORRIGENDUM / NOTICE</b> 📌`;
    default:
      return `⚡ <b>OFFICIAL EXAM ANNOUNCEMENT</b> 📌`;
  }
}

// ============================================================================
// MAIN CHANNEL CARD FORMATTER
// ============================================================================

export interface FormattedBroadcastMessage {
  html: string;
  inlineKeyboard: {
    inline_keyboard: Array<Array<{ text: string; url: string }>>;
  };
}

/**
 * Formats an ExamUpdate record into a high-converting, crystal-clear Telegram
 * channel post tailored for Indian exam aspirants.
 */
export function formatTelegramBroadcastMessage(
  update: ExamUpdate,
  options?: BroadcastFormattingOptions
): FormattedBroadcastMessage {
  const channel = options?.channelUsername || process.env.TELEGRAM_PUBLIC_CHANNEL_ID || "@PrepPlatformAlerts";
  const appUrl = options?.appUrl || process.env.NEXT_PUBLIC_APP_URL || "https://prepplatform.in";
  const targetWebUrl = `${appUrl.replace(/\/$/, "")}/updates`;

  const banner = getHeaderBanner(update.updateType, update.importance);
  const divider = "━━━━━━━━━━━━━━━━━━━━━━━━━━";

  const lines: string[] = [
    banner,
    divider,
    `📌 <b>Exam:</b> ${escapeTelegramHtml(update.examName)}`,
    `📁 <b>Category:</b> ${escapeTelegramHtml(update.category)}`,
    `📰 <b>Notice:</b> <b>${escapeTelegramHtml(update.title)}</b>`,
    ``,
    `📝 <b>Key Takeaway:</b>`,
    `${escapeTelegramHtml(update.summaryEn)}`
  ];

  // Optional Devanagari Hindi translation
  if (options?.includeHindi !== false && update.summaryHi) {
    lines.push(``);
    lines.push(`🇮🇳 <i>${escapeTelegramHtml(update.summaryHi)}</i>`);
  }

  // Structured Cutoff highlights if available
  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object" ? update.pdfMetadata : {}) as Record<string, unknown>;
  const cutoffs = meta.cutoffs as ExtractedCutoffTable | undefined;

  if (options?.includeCutoffs !== false && cutoffs?.hasCutoffData && cutoffs.categories?.length > 0) {
    lines.push(``);
    lines.push(`📊 <b>Category Cut-Off Marks:</b>`);
    const topCategories = cutoffs.categories.slice(0, 6);
    const scoreRow = topCategories
      .map((c) => `• <b>${escapeTelegramHtml(c.category)}:</b> <code>${c.cutoffMarksFormatted || c.cutoffMarks}</code>`)
      .join("\n");
    lines.push(scoreRow);

    if (cutoffs.totalCandidatesShortlisted) {
      lines.push(`👥 <b>Total Qualified:</b> <code>${cutoffs.totalCandidatesShortlisted.toLocaleString("en-IN")} candidates</code>`);
    }
  }

  // Structured Syllabus Diff highlights if available
  const syllabusDiff = meta.syllabusDiff as SyllabusDiffReport | undefined;
  if (options?.includeSyllabus !== false && syllabusDiff?.hasSyllabusChanges) {
    lines.push(``);
    lines.push(`🔄 <b>Curriculum Revisions:</b>`);
    if (syllabusDiff.addedTopics?.length > 0) {
      const topAdded = syllabusDiff.addedTopics.slice(0, 3).map((t) => t.topic).join(", ");
      lines.push(`➕ <b>Added:</b> <i>${escapeTelegramHtml(topAdded)}</i>`);
    }
    if (syllabusDiff.removedTopics?.length > 0) {
      const topRemoved = syllabusDiff.removedTopics.slice(0, 3).map((t) => t.topic).join(", ");
      lines.push(`➖ <b>Dropped:</b> <i>${escapeTelegramHtml(topRemoved)}</i>`);
    }
    if (syllabusDiff.patternChanges?.length > 0) {
      const firstPattern = syllabusDiff.patternChanges[0];
      lines.push(`⚡ <b>Pattern Shift:</b> <i>${escapeTelegramHtml(firstPattern.parameter)} (${escapeTelegramHtml(firstPattern.revisedPattern)})</i>`);
    }
  }

  // Anti-404 Supabase Cloud Mirror or Official Source
  lines.push(``);
  if (update.cloudMirrorUrl && options?.includeCloudMirror !== false) {
    lines.push(`⚡ <b>High-Speed Mirror:</b> <a href="${update.cloudMirrorUrl}">Direct PDF Download (CDN)</a>`);
  }
  lines.push(`🏛 <b>Govt Portal Link:</b> <a href="${update.officialUrl}">Official Circular Source</a>`);

  // Hashtags
  lines.push(divider);
  const hashtags = generateExamHashtags(update.examName, update.category, update.updateType);
  lines.push(hashtags.join(" "));
  lines.push(`📢 <b>Join ${escapeTelegramHtml(channel)} for 0-Second Exam Alerts</b>`);

  const html = lines.filter((l) => l !== null && l !== undefined).join("\n");

  // Build Telegram Inline Keyboard Action Buttons
  const downloadUrl = update.cloudMirrorUrl || update.officialUrl;
  const shareText = encodeURIComponent(
    `🚨 ${update.title}\n\nCheck official update on PrepPlatform: ${targetWebUrl}`
  );
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(targetWebUrl)}&text=${shareText}`;

  const keyboardRows: Array<Array<{ text: string; url: string }>> = [];

  // Row 0 (Priority for Results): 1-Tap In-Message Roll Number Check Micro-App (Phase 3.3)
  if (update.updateType === "RESULT") {
    const checkMicroAppUrl = `${appUrl.replace(/\/$/, "")}/updates/${update.id}/check`;
    keyboardRows.push([
      {
        text: "🔍 Check Roll Number (Instant Finder)",
        url: checkMicroAppUrl
      }
    ]);
  }

  // Row 1: Fast PDF Download Button
  keyboardRows.push([
    {
      text: update.cloudMirrorUrl ? "⚡ Fast PDF Mirror (Anti-404)" : "📥 Download Official Notice",
      url: downloadUrl
    }
  ]);

  // Row 2: PrepPlatform Web Portal & Telegram Share
  keyboardRows.push([
    { text: "🌐 View on PrepPlatform", url: targetWebUrl },
    { text: "👥 Share with Friends", url: telegramShareUrl }
  ]);

  return {
    html,
    inlineKeyboard: {
      inline_keyboard: keyboardRows
    }
  };
}
