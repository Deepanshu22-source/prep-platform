// ============================================================================
// FILE: src/lib/sentinel/telegram.ts
// PURPOSE: Telegram Bot integration for 1-tap rapid mobile approval.
//          - Dispatches rich notification cards with inline action buttons
//          - Updates cards in-place after approval or discard
//          - Resilient: gracefully skips when credentials are not configured
// ============================================================================

import { ExamUpdate } from "@prisma/client";

// ============================================================================
// CONFIGURATION
// ============================================================================

const TELEGRAM_API_BASE = "https://api.telegram.org";

function getCredentials() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  return {
    token,
    chatId,
    isConfigured: Boolean(token && chatId)
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ============================================================================
// PUBLIC API
// ============================================================================

export interface SendTelegramCardResult {
  sent: boolean;
  messageId?: number;
  reason?: string;
}

/**
 * Dispatches an interactive approval card to the admin's Telegram chat.
 *
 * @param update - The staged ExamUpdate record
 */
export async function sendTelegramApprovalCard(
  update: ExamUpdate
): Promise<SendTelegramCardResult> {
  const { token, chatId, isConfigured } = getCredentials();

  if (!isConfigured) {
    console.log(
      `[Telegram] Bot credentials not set in .env. Notice "${update.title}" available in /admin for approval.`
    );
    return { sent: false, reason: "NOT_CONFIGURED" };
  }

  const importanceBadge =
    update.importance === "CRITICAL" ? "🔴 CRITICAL" : update.importance === "HIGH" ? "🟠 HIGH" : "🔵 NORMAL";

  const messageHtml = [
    `🚨 <b>NEW EXAM NOTICE DETECTED!</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📌 <b>Exam:</b> ${escapeHtml(update.examName)}`,
    `📁 <b>Category:</b> ${escapeHtml(update.category)}`,
    `🏷 <b>Type:</b> <code>${update.updateType}</code>  |  ⚡ <b>Priority:</b> ${importanceBadge}`,
    `📰 <b>Headline:</b> <b>${escapeHtml(update.title)}</b>`,
    ``,
    `📝 <b>Summary:</b>`,
    `${escapeHtml(update.summaryEn)}`,
    update.summaryHi ? `\n🇮🇳 <i>${escapeHtml(update.summaryHi)}</i>` : "",
    ``,
    `🔗 <a href="${update.officialUrl}">View Official Circular / PDF</a>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `<i>Tap an action below to publish live to PrepPlatform:</i>`
  ].filter(Boolean).join("\n");

  const inlineKeyboard = {
    inline_keyboard: [
      [
        { text: "✅ Approve & Publish", callback_data: `approve:${update.id}` },
        { text: "❌ Discard", callback_data: `discard:${update.id}` }
      ]
    ]
  };

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: "HTML",
        reply_markup: inlineKeyboard,
        disable_web_page_preview: true
      })
    });

    const data = await res.json();
    if (data.ok) {
      console.log(`[Telegram] Card sent for "${update.title}" (msg_id: ${data.result.message_id})`);
      return { sent: true, messageId: data.result.message_id };
    } else {
      console.warn(`[Telegram] Failed to send card:`, data.description);
      return { sent: false, reason: data.description };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Telegram] Network error sending card:`, err);
    return { sent: false, reason: msg };
  }
}

/**
 * Updates an existing Telegram card message in-place after approval or discard.
 */
export async function updateTelegramCardStatus(
  chatId: string | number,
  messageId: number,
  originalText: string,
  newStatusText: string
): Promise<boolean> {
  const { token, isConfigured } = getCredentials();
  if (!isConfigured) return false;

  const updatedHtml = `${originalText}\n\n${newStatusText}`;

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text: updatedHtml,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: [] } // Remove action buttons once processed
      })
    });

    const data = await res.json();
    return Boolean(data.ok);
  } catch (err) {
    console.error(`[Telegram] Error updating card message:`, err);
    return false;
  }
}

/**
 * Acknowledges a Telegram callback query (button tap) and optionally displays a popup alert.
 */
export async function answerCallbackQuery(
  callbackQueryId: string,
  text: string,
  showAlert = false
): Promise<boolean> {
  const { token, isConfigured } = getCredentials();
  if (!isConfigured) return false;

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text,
        show_alert: showAlert
      })
    });

    const data = await res.json();
    return Boolean(data.ok);
  } catch (err) {
    console.error(`[Telegram] Error answering callback query:`, err);
    return false;
  }
}
