// ============================================================================
// FILE: src/lib/sentinel/whatsapp-formatter.ts
// PURPOSE: WhatsApp Markdown formatter for Meta Cloud API broadcasts, WhatsApp
//          Channels, and 1-tap peer study group forwarding.
// ============================================================================

import { ExamUpdate, UpdateType } from "@prisma/client";
import { WhatsAppFormattingOptions } from "./whatsapp-types";
import { ExtractedCutoffTable } from "./cutoff-types";
import { SyllabusDiffReport } from "./syllabus-diff-types";

// ============================================================================
// HEADER BANNER BUILDER (WHATSAPP MARKDOWN)
// ============================================================================

function getWhatsAppHeaderBanner(updateType: UpdateType, importance: string): string {
  const isCritical = importance === "CRITICAL";

  switch (updateType) {
    case "RESULT":
      return `🚨 *OFFICIAL RESULT DECLARED!* 🏆${isCritical ? " ⚡" : ""}`;
    case "ADMIT_CARD":
      return `🎫 *ADMIT CARD / HALL TICKET OUT!* ⚡${isCritical ? " 🔴" : ""}`;
    case "ANSWER_KEY":
      return `🔑 *OFFICIAL ANSWER KEY RELEASED!* 📝`;
    case "SYLLABUS_CHANGE":
      return `📘 *OFFICIAL SYLLABUS & PATTERN REVISED!* 🔄`;
    case "EXAM_DATE":
      return `⚠️ *EXAM DATE / TIMINGS REVISED!* 🗓`;
    case "APPLICATION_FORM":
      return `📢 *NEW OFFICIAL NOTIFICATION / APPLY ONLINE!* 🎯`;
    case "CORRIGENDUM":
      return `📄 *IMPORTANT CORRIGENDUM / NOTICE* 📌`;
    default:
      return `⚡ *OFFICIAL EXAM ANNOUNCEMENT* 📌`;
  }
}

// ============================================================================
// MAIN WHATSAPP MESSAGE FORMATTER
// ============================================================================

/**
 * Formats an ExamUpdate record into a high-converting, clean WhatsApp Markdown text.
 * Suitable for WhatsApp Business Cloud API broadcasts, WhatsApp Channels, and
 * direct peer forwards to study groups.
 */
export function formatWhatsAppBroadcastMessage(
  update: ExamUpdate,
  options?: WhatsAppFormattingOptions
): string {
  const appUrl = options?.appUrl || process.env.NEXT_PUBLIC_APP_URL || "https://prepplatform.in";
  const targetWebUrl = `${appUrl.replace(/\/$/, "")}/updates`;
  const channelName = options?.channelName || "PrepPlatform Official Exam Alerts";

  const banner = getWhatsAppHeaderBanner(update.updateType, update.importance);
  const divider = "━━━━━━━━━━━━━━━━━━━━";

  const lines: string[] = [
    banner,
    divider,
    `📌 *Exam:* ${update.examName}`,
    `📁 *Category:* ${update.category}`,
    `📰 *Headline:* *${update.title}*`,
    ``,
    `📝 *Key Takeaway:*`,
    update.summaryEn
  ];

  // Optional Devanagari Hindi translation
  if (options?.includeHindi !== false && update.summaryHi) {
    lines.push(``);
    lines.push(`🇮🇳 _${update.summaryHi}_`);
  }

  // Structured Cutoff highlights if available
  const meta = (update.pdfMetadata && typeof update.pdfMetadata === "object"
    ? update.pdfMetadata
    : {}) as Record<string, unknown>;
  const cutoffs = meta.cutoffs as ExtractedCutoffTable | undefined;

  if (options?.includeCutoffs !== false && cutoffs?.hasCutoffData && cutoffs.categories?.length > 0) {
    lines.push(``);
    lines.push(`📊 *Official Cut-Off Marks:*`);
    const topCategories = cutoffs.categories.slice(0, 6);
    const scoreRow = topCategories
      .map((c) => `• *${c.category}:* ${c.cutoffMarksFormatted || c.cutoffMarks}`)
      .join("\n");
    lines.push(scoreRow);

    if (cutoffs.totalCandidatesShortlisted) {
      lines.push(`👥 *Total Qualified:* ${cutoffs.totalCandidatesShortlisted.toLocaleString("en-IN")} candidates`);
    }
  }

  // Structured Syllabus Diff highlights if available
  const syllabusDiff = meta.syllabusDiff as SyllabusDiffReport | undefined;
  if (options?.includeSyllabus !== false && syllabusDiff?.hasSyllabusChanges) {
    lines.push(``);
    lines.push(`🔄 *Curriculum Revisions:*`);
    if (syllabusDiff.addedTopics?.length > 0) {
      const topAdded = syllabusDiff.addedTopics.slice(0, 3).map((t) => t.topic).join(", ");
      lines.push(`➕ *Added:* _${topAdded}_`);
    }
    if (syllabusDiff.removedTopics?.length > 0) {
      const topRemoved = syllabusDiff.removedTopics.slice(0, 3).map((t) => t.topic).join(", ");
      lines.push(`➖ *Dropped:* _${topRemoved}_`);
    }
    if (syllabusDiff.patternChanges?.length > 0) {
      const firstPattern = syllabusDiff.patternChanges[0];
      lines.push(`⚡ *Pattern Shift:* _${firstPattern.parameter} (${firstPattern.revisedPattern})_`);
    }
  }

  // Instant In-Message Roll Number Check Micro-App (Phase 3.3)
  if (update.updateType === "RESULT") {
    const checkMicroAppUrl = `${appUrl.replace(/\/$/, "")}/updates/${update.id}/check`;
    lines.push(``);
    lines.push(`🔍 *Instant Roll Number Check (No PDF Download Needed):*`);
    lines.push(`👉 ${checkMicroAppUrl}`);
  }

  // Download links
  lines.push(``);
  if (update.cloudMirrorUrl && options?.includeCloudMirror !== false) {
    lines.push(`⚡ *High-Speed PDF Mirror (Anti-404):*`);
    lines.push(update.cloudMirrorUrl);
    lines.push(``);
  }

  lines.push(`🏛 *Govt Portal Circular:*`);
  lines.push(update.officialUrl);

  lines.push(``);
  lines.push(`🌐 *Live Portal & Mock Tests:*`);
  lines.push(targetWebUrl);

  lines.push(divider);
  lines.push(`📲 *Share with your WhatsApp Study Groups!*`);
  lines.push(`📢 _Follow ${channelName}_`);

  return lines.filter((l) => l !== null && l !== undefined).join("\n");
}

// ============================================================================
// 1-TAP WHATSAPP SHARE URL GENERATOR
// ============================================================================

/**
 * Builds an actionable WhatsApp sharing URL (`https://api.whatsapp.com/send?text=...`)
 * with pre-filled Markdown message text for 1-tap sharing to chats and groups.
 */
export function getWhatsAppShareUrl(
  update: ExamUpdate,
  options?: WhatsAppFormattingOptions
): string {
  const text = formatWhatsAppBroadcastMessage(update, options);
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}
