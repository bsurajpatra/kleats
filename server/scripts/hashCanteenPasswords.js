const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const db = require('../Config/mysqlDb');
const bcrypt = require('bcrypt');

async function hashPasswords() {
  const [canteens] = await db.query('SELECT CanteenId, username, password FROM canteen');
  console.log(`Found ${canteens.length} canteens.`);

  for (const c of canteens) {
    if (!c.password.startsWith('$2a$') && !c.password.startsWith('$2b$')) {
      const hash = await bcrypt.hash(c.password, 10);
      await db.query('UPDATE canteen SET password = ? WHERE CanteenId = ?', [hash, c.CanteenId]);
      console.log(`Hashed password for Canteen ${c.CanteenId} (${c.username})`);
    } else {
      console.log(`Canteen ${c.CanteenId} (${c.username}) is already bcrypt hashed.`);
    }
  }

  const [updated] = await db.query('SELECT CanteenId, username, password FROM canteen');
  console.log('\nVerified Canteen credentials in MySQL:');
  for (const row of updated) {
    console.log(`- CanteenId: ${row.CanteenId} | username: ${row.username} | passwordHash: ${row.password.slice(0, 15)}... (${row.password.length} chars)`);
  }

  process.exit(0);
}

hashPasswords().catch(err => {
  console.error('Error hashing passwords:', err);
  process.exit(1);
});
