const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const db = require('../Config/mysqlDb');
const {
  getCanteenTelegramIds,
  sendToCanteen,
  sendToCanteenDetailed,
  refreshTelegramIdsCache
} = require('../Services/telegram');
const { updateCanteenProfile } = require('../Controller/Canteen/profileController');

function createMockRes() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.jsonData = data; return this; }
  };
}

async function runTests() {
  console.log('====================================================');
  console.log('📡 Telegram Canteen Portal Wiring & Isolation Test');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // Ensure fresh cache
  await refreshTelegramIdsCache();

  // TEST 1: Canteen 2 (Naturals) has NO Telegram ID in portal -> MUST NOT fallback to .env CHAT_ID
  console.log('--- TEST 1: Canteen without portal Telegram ID (Canteen 2) ---');
  const [canteen2] = await db.query('SELECT CanteenId, username, telegramIds FROM canteen WHERE CanteenId = 2');
  console.log('Canteen 2 in DB:', canteen2[0]?.username, 'telegramIds:', canteen2[0]?.telegramIds);

  const ids2 = getCanteenTelegramIds(2);
  console.log('getCanteenTelegramIds(2) returned:', ids2);
  assert(Array.isArray(ids2) && ids2.length === 0, 'Canteen 2 returns empty array (no portal ID set)');
  assert(!ids2.includes(process.env.CHAT_ID), 'Canteen 2 DOES NOT fall back to process.env.CHAT_ID');

  const sendResult2 = await sendToCanteenDetailed(2, 'Test message');
  console.log('sendToCanteenDetailed(2) result:', sendResult2);
  assert(sendResult2.noRecipients === true && sendResult2.successes.length === 0, 'sendToCanteenDetailed skips sending for canteen with no portal ID');

  // TEST 2: Canteen 1 (KL Adda) has portal Telegram ID -> Uses portal Telegram ID
  console.log('\n--- TEST 2: Canteen with portal Telegram ID (Canteen 1) ---');
  // Set a specific portal Telegram ID for Canteen 1: '777888999'
  await db.query('UPDATE canteen SET telegramIds = JSON_ARRAY("777888999"), telegramOrderNotify = 1 WHERE CanteenId = 1');
  await refreshTelegramIdsCache();

  const ids1 = getCanteenTelegramIds(1);
  console.log('getCanteenTelegramIds(1) returned:', ids1);
  assert(ids1.includes('777888999'), 'Canteen 1 uses the Telegram ID entered in the portal (777888999)');
  assert(!ids1.includes(process.env.CHAT_ID) || process.env.CHAT_ID === '777888999', 'Only the portal ID is present');

  // TEST 3: Canteen 1 Opts-Out via Portal (telegramOrderNotify = 0)
  console.log('\n--- TEST 3: Canteen opts-out of Telegram orders ---');
  await db.query('UPDATE canteen SET telegramOrderNotify = 0 WHERE CanteenId = 1');
  await refreshTelegramIdsCache();

  const optOutResult = await sendToCanteenDetailed(1, 'Test message');
  console.log('sendToCanteenDetailed(1) when opted-out:', optOutResult);
  assert(optOutResult.optedOut === true && optOutResult.successes.length === 0, 'sendToCanteenDetailed respects canteen opt-out');

  // TEST 4: Portal Update Controller Integration
  console.log('\n--- TEST 4: Portal UI updateCanteenProfile updates Telegram ID ---');
  const req = {
    payload: { CanteenId: 1, role: 'admin' },
    body: {
      telegramId: '1208250539', // simulated user input from portal
      telegramOrderNotify: true
    }
  };
  const res = createMockRes();
  await updateCanteenProfile(req, res);
  assert(res.statusCode === 200, 'updateCanteenProfile succeeded via portal API');

  const updatedIds1 = getCanteenTelegramIds(1);
  console.log('getCanteenTelegramIds(1) after portal update:', updatedIds1);
  assert(updatedIds1.includes('1208250539'), 'Canteen 1 Telegram ID instantly updated to 1208250539 in live cache');

  console.log('\n====================================================');
  console.log(`📊 Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
