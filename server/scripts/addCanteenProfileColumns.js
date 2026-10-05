const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const db = require('../Config/mysqlDb');

async function migrate() {
  console.log('--- Migrating Canteen Table for Profile Features ---');
  const [cols] = await db.query('SHOW COLUMNS FROM canteen');
  const colNames = cols.map(c => c.Field);

  if (!colNames.includes('email')) {
    await db.query('ALTER TABLE canteen ADD COLUMN email VARCHAR(255) NULL AFTER CanteenName');
    console.log('Added `email` column.');
  }
  if (!colNames.includes('phone')) {
    await db.query('ALTER TABLE canteen ADD COLUMN phone VARCHAR(50) NULL AFTER email');
    console.log('Added `phone` column.');
  }
  if (!colNames.includes('telegramOrderNotify')) {
    await db.query('ALTER TABLE canteen ADD COLUMN telegramOrderNotify TINYINT(1) DEFAULT 1 AFTER telegramIds');
    console.log('Added `telegramOrderNotify` column.');
  }
  if (!colNames.includes('isOpen')) {
    await db.query('ALTER TABLE canteen ADD COLUMN isOpen TINYINT(1) DEFAULT 1 AFTER accessTo');
    console.log('Added `isOpen` column.');
  }
  if (!colNames.includes('upiId')) {
    await db.query('ALTER TABLE canteen ADD COLUMN upiId VARCHAR(100) NULL AFTER poster');
    console.log('Added `upiId` column.');
  }
  if (!colNames.includes('prepTime')) {
    await db.query("ALTER TABLE canteen ADD COLUMN prepTime VARCHAR(50) DEFAULT '15-20 mins' AFTER ToTime");
    console.log('Added `prepTime` column.');
  }

  // Pre-fill sensible default email & phone for the 5 canteens if null
  await db.query("UPDATE canteen SET email = CONCAT(username, '@kleats.in') WHERE email IS NULL OR email = ''");
  await db.query("UPDATE canteen SET phone = '9876543210' WHERE phone IS NULL OR phone = ''");

  const [finalCols] = await db.query('SHOW COLUMNS FROM canteen');
  console.log('Updated canteen columns:', finalCols.map(c => c.Field));
  process.exit(0);
}

migrate().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});
