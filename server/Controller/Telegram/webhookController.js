const db = require("../../Config/mysqlDb.js");
const { getCanteenTelegramIds, editMessageText, answerCallbackQuery, getTelegramMessageMap } = require('../../Services/telegram');
const orderMailService = require('../../Services/orderMailService');

// Helper to normalize strings
function norm(s = '') { return String(s || '').trim(); }

// Edits message text to append a clear status badge
function addStatusBadge(original, statusText) {
  const badge = statusText === 'DELIVERED' ? '\n\n✅ <b>Delivered</b>' : '\n\n↩️ <b>Refunded</b>';
  if (!original) return badge.trim();
  // Avoid duplicating badges
  if (/Delivered|Refunded/i.test(original)) return original;
  return original + badge;
}

// Core callback query processor used by both Webhook and Long Polling
async function handleCallbackQuery(cq) {
  if (!cq || !cq.data) return false;

  const fromId = String(cq.from?.id || '');
  const message = cq.message || {};
  const chatId = message.chat?.id;
  const messageId = message.message_id;
  const data = String(cq.data || ''); // expected format: oa|ACTION|transactionId

  if (!data.startsWith('oa|')) {
    try { await answerCallbackQuery(cq.id, 'Unsupported action'); } catch (_) {}
    return false;
  }

  const parts = data.split('|');
  const action = norm(parts[1] || '').toUpperCase();
  const transactionId = norm(parts[2] || '');

  if (!transactionId) {
    try { await answerCallbackQuery(cq.id, 'Missing order id'); } catch (_) {}
    return false;
  }

  let conn;
  try {
    conn = await db.getConnection();
    const isNum = /^\d+$/.test(transactionId);
    const [rows] = await conn.query(
      `SELECT orderId, canteenId, userId, status, paymentStatus FROM orders 
       WHERE ${isNum ? 'orderId = ? OR transactionId = ?' : 'transactionId = ?'} 
       LIMIT 1`,
      isNum ? [Number(transactionId), transactionId] : [transactionId]
    );

    if (!rows.length) {
      try { await answerCallbackQuery(cq.id, 'Order not found', true); } catch (_) {}
      return false;
    }
    const order = rows[0];

    // Authorize via canteen telegram ids:
    // Allow if either the person clicking (fromId) or the chat itself (chatId) is in the allowed list
    const allowed = getCanteenTelegramIds(order.canteenId).map(String);
    const isAuthorized = allowed.includes(fromId) || (chatId && allowed.includes(String(chatId)));

    if (!isAuthorized) {
      if (process.env.TELEGRAM_DEBUG === 'true') {
        console.warn(`[Telegram] Unauthorized callback fromId=${fromId}, chatId=${chatId}, allowed=${allowed.join(',')}`);
      }
      try { await answerCallbackQuery(cq.id, 'Not authorized for this canteen', true); } catch (_) {}
      return false;
    }

    if (action === 'DELIVERED') {
      await conn.query(
        `UPDATE orders 
            SET status = 'delivered', 
                deliveryTime = NOW(), 
                paymentStatus = 'DELIVERED' 
          WHERE orderId = ? AND canteenId = ?`,
        [order.orderId, order.canteenId]
      );

      // Trigger customer email notification
      orderMailService.sendOrderDeliveredEmail(order.orderId).catch(err => {
        console.error('[Mail] Failed to send order delivered email from telegram action:', err.message);
      });

    } else if (action === 'REFUND' || action === 'REFUNDED') {
      await conn.query(
        `UPDATE orders 
            SET paymentStatus = 'REFUNDED', 
                status = 'REFUNDED' 
          WHERE orderId = ? AND canteenId = ?`,
        [order.orderId, order.canteenId]
      );
    } else {
      try { await answerCallbackQuery(cq.id, 'Unknown action', true); } catch (_) {}
      return false;
    }

    // Edit current message to show status badge and remove action buttons
    const newText = addStatusBadge(message.text || message.caption || '', action);
    const replyMarkup = { reply_markup: { inline_keyboard: [] } };
    try {
      await editMessageText(chatId, messageId, newText, replyMarkup);
    } catch (e) {
      if (process.env.TELEGRAM_DEBUG === 'true') {
        console.warn('[Telegram] Edit self failed:', e.response?.data || e.message);
      }
    }

    // Edit all other sent copies in group chats if recorded
    try {
      const entries = getTelegramMessageMap(order.transactionId) || getTelegramMessageMap(order.orderId);
      for (const m of entries) {
        if (String(m.chatId) === String(chatId) && Number(m.messageId) === Number(messageId)) continue;
        try {
          await editMessageText(m.chatId, m.messageId, newText, replyMarkup);
        } catch (e) {
          if (process.env.TELEGRAM_DEBUG === 'true') {
            console.warn('[Telegram] Edit other failed:', e.response?.data || e.message);
          }
        }
      }
    } catch (_) {}

    try {
      await answerCallbackQuery(cq.id, action === 'DELIVERED' ? '✅ Marked delivered' : '↩️ Refund noted');
    } catch (_) {}

    return true;
  } finally {
    if (conn) conn.release();
  }
}

// POST /telegram/webhook - Express route handler
async function telegramWebhook(req, res) {
  try {
    const update = req.body || {};
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    }
    return res.json({ ok: true });
  } catch (e) {
    console.error('telegram webhook error:', e);
    return res.json({ ok: true });
  }
}

module.exports = {
  telegramWebhook,
  handleCallbackQuery
};
