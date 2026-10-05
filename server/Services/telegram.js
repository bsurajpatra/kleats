const axios = require('axios');
const fs = require('fs');
const path = require('path');

const BOT_TOKEN = process.env.BOT_TOKEN;
const USE_CALLBACKS = process.env.TELEGRAM_USE_CALLBACKS !== 'false'; // default true

const db = require('../Config/mysqlDb');

const _telegramIdsCache = new Map();
const _telegramNotifyCache = new Map();

async function refreshTelegramIdsCache() {
  try {
    const [rows] = await db.query('SELECT CanteenId, telegramIds, telegramOrderNotify FROM canteen');
    for (const r of rows) {
      let ids = [];
      try {
        if (typeof r.telegramIds === 'string') ids = JSON.parse(r.telegramIds);
        else if (Array.isArray(r.telegramIds)) ids = r.telegramIds;
      } catch (_) {}
      const cleanIds = Array.isArray(ids) ? ids.map(String).map(s => s.trim()).filter(Boolean) : [];
      _telegramIdsCache.set(Number(r.CanteenId), cleanIds);
      _telegramNotifyCache.set(Number(r.CanteenId), r.telegramOrderNotify !== 0 && r.telegramOrderNotify !== false);
    }
  } catch (e) {
    if (process.env.TELEGRAM_DEBUG === 'true') {
      console.warn('[Telegram] Failed to refresh telegram IDs cache:', e.message);
    }
  }
}

// Warm up cache immediately
refreshTelegramIdsCache().catch(() => {});

function isTelegramOrderNotifyEnabled(canteenId) {
  const cid = Number(canteenId);
  if (_telegramNotifyCache.has(cid)) {
    return _telegramNotifyCache.get(cid);
  }
  return true;
}

function getCanteenTelegramIds(canteenId) {
  const cid = Number(canteenId);
  if (_telegramIdsCache.has(cid)) {
    const ids = _telegramIdsCache.get(cid);
    if (Array.isArray(ids)) return ids;
  }
  return []; // NEVER fall back to .env CHAT_ID
}

async function sendMessage(chatId, text, options = {}) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN not set');
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...options
  };
  const res = await axios.post(url, payload);
  return res.data;
}

async function editMessageText(chatId, messageId, text, options = {}) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN not set');
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`;
  const payload = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...options
  };
  const res = await axios.post(url, payload);
  return res.data;
}

async function answerCallbackQuery(callbackQueryId, text, showAlert = false) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN not set');
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`;
  const payload = { callback_query_id: callbackQueryId };
  if (text) payload.text = text;
  if (showAlert) payload.show_alert = true;
  const res = await axios.post(url, payload);
  return res.data;
}

async function sendToCanteen(canteenId, text, options) {
  if (!isTelegramOrderNotifyEnabled(canteenId)) {
    if (process.env.TELEGRAM_DEBUG === 'true') {
      console.log(`Telegram notifications disabled for canteen ${canteenId} (opted out).`);
    }
    return { sent: 0, optedOut: true };
  }
  const ids = getCanteenTelegramIds(canteenId);
  if (!ids.length) return { sent: 0 };
  let count = 0;
  for (const id of ids) {
    try {
  await sendMessage(id, text, options);
      count++;
    } catch (e) {
      if (process.env.TELEGRAM_DEBUG === 'true') {
        console.warn('Telegram send failed for chat', id, e.response?.data || e.message);
      }
    }
  }
  return { sent: count };
}

// options can be an object applied for all or a function(chatId) => options
async function sendToCanteenDetailed(canteenId, text, options) {
  if (!isTelegramOrderNotifyEnabled(canteenId)) {
    if (process.env.TELEGRAM_DEBUG === 'true') {
      console.log(`Telegram notifications disabled for canteen ${canteenId} (opted out).`);
    }
    return { successes: [], failures: [], optedOut: true };
  }
  const ids = getCanteenTelegramIds(canteenId);
  if (!ids.length) {
    if (process.env.TELEGRAM_DEBUG === 'true') {
      console.log(`[Telegram] No Telegram ID configured in portal for canteen ${canteenId}. Skipping.`);
    }
    return { ids: [], successes: [], failures: [], noRecipients: true };
  }
  const successes = [];
  const failures = [];
  for (const id of ids) {
    try {
  const opts = typeof options === 'function' ? options(id) : (options || {});
  const data = await sendMessage(id, text, opts);
  successes.push({ chatId: id, ok: true, messageId: data?.result?.message_id || data?.message_id });
      if (process.env.TELEGRAM_DEBUG === 'true') {
        console.log('Telegram sent to', id);
      }
    } catch (e) {
      const err = e.response?.data || e.message;
      failures.push({ chatId: id, error: err });
      if (process.env.TELEGRAM_DEBUG === 'true') {
        console.warn('Telegram failed to', id, err);
      }
    }
  }
  return { ids, successes, failures };
}

const telegramMessageMap = new Map();
const telegramNotifiedOrders = new Set();

function saveTelegramMessageMap(orderId, entries) {
  if (orderId && Array.isArray(entries)) {
    telegramMessageMap.set(String(orderId), entries);
  }
}

function getTelegramMessageMap(orderId) {
  return telegramMessageMap.get(String(orderId)) || [];
}

function isTelegramNotified(orderId) {
  return telegramNotifiedOrders.has(String(orderId));
}

function markTelegramNotified(orderId) {
  if (orderId) {
    telegramNotifiedOrders.add(String(orderId));
  }
}

function buildOrderActions({ apiBase, transactionId, telegramId }) {
  if (USE_CALLBACKS) {
    const tid = String(transactionId);
    return {
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ DELIVERED', callback_data: `oa|DELIVERED|${tid}` },
          { text: '↩️ REFUND', callback_data: `oa|REFUND|${tid}` }
        ]]
      }
    };
  }
  const tid = encodeURIComponent(transactionId);
  const tg = encodeURIComponent(telegramId || '');
  const base = (apiBase || '').replace(/\/$/, '');
  const deliveredUrl = `${base}/api/telegram/order/action?transactionId=${tid}&action=DELIVERED&telegramId=${tg}`;
  const refundUrl = `${base}/api/telegram/order/action?transactionId=${tid}&action=REFUND&telegramId=${tg}`;
  return {
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ DELIVERED', url: deliveredUrl },
        { text: '↩️ REFUND', url: refundUrl }
      ]]
    }
  };
}

module.exports = {
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  sendToCanteen,
  sendToCanteenDetailed,
  getCanteenTelegramIds,
  buildOrderActions,
  saveTelegramMessageMap,
  getTelegramMessageMap,
  isTelegramNotified,
  markTelegramNotified,
  refreshTelegramIdsCache
};


