const axios = require('axios');
const { handleCallbackQuery } = require('../Controller/Telegram/webhookController');

const BOT_TOKEN = process.env.BOT_TOKEN;
let isPolling = false;
let pollingOffset = 0;

async function deleteWebhook() {
  if (!BOT_TOKEN) return false;
  try {
    const res = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook`, {
      drop_pending_updates: false
    });
    if (process.env.TELEGRAM_DEBUG === 'true') {
      console.log('[Telegram Polling] Webhook deleted successfully:', res.data);
    }
    return true;
  } catch (err) {
    console.warn('[Telegram Polling] Could not delete webhook:', err.response?.data || err.message);
    return false;
  }
}

async function pollUpdates() {
  if (!BOT_TOKEN || !isPolling) return;

  try {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates`;
    const response = await axios.get(url, {
      params: {
        offset: pollingOffset,
        timeout: 20,
        allowed_updates: JSON.stringify(['callback_query', 'message'])
      },
      timeout: 25000
    });

    const updates = response.data?.result || [];
    for (const update of updates) {
      pollingOffset = update.update_id + 1;

      if (update.callback_query) {
        if (process.env.TELEGRAM_DEBUG === 'true') {
          console.log('[Telegram Polling] Received callback query:', update.callback_query.data, 'from:', update.callback_query.from?.id);
        }
        try {
          await handleCallbackQuery(update.callback_query);
        } catch (e) {
          console.error('[Telegram Polling] Error handling callback query:', e.message);
        }
      }
    }
  } catch (err) {
    if (err.response?.status === 409) {
      // Conflict: webhook still active, delete it and retry
      console.warn('[Telegram Polling] Conflict detected. Deleting webhook again...');
      await deleteWebhook();
    } else if (err.code !== 'ECONNABORTED' && process.env.TELEGRAM_DEBUG === 'true') {
      console.warn('[Telegram Polling] Polling error:', err.message);
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  // Continue polling loop
  if (isPolling) {
    setImmediate(pollUpdates);
  }
}

async function startTelegramPolling() {
  if (!BOT_TOKEN) {
    console.log('[Telegram Polling] BOT_TOKEN not set; skipping polling.');
    return;
  }

  if (process.env.TELEGRAM_POLLING === 'false') {
    console.log('[Telegram Polling] TELEGRAM_POLLING is explicitly set to false; using webhook mode.');
    return;
  }

  if (isPolling) return;
  isPolling = true;

  console.log('[Telegram Polling] Initializing Telegram polling worker...');
  await deleteWebhook();
  console.log('[Telegram Polling] Telegram polling active. Button clicks will now be processed directly.');
  pollUpdates();
}

function stopTelegramPolling() {
  isPolling = false;
}

module.exports = {
  startTelegramPolling,
  stopTelegramPolling,
  deleteWebhook
};
