const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const db = require('../Config/mysqlDb');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const verifyCanteenToken = require('../MiddleWare/verifyUserToken');
const verifyUserToken = require('../MiddleWare/verifyUserToken2');

async function runTests() {
  console.log('====================================================');
  console.log('🚀 KLEats Auth & JWT Verification Test Suite');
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

  // ----------------------------------------------------
  // TEST 1: Verify all 5 Canteen Passwords against MySQL
  // ----------------------------------------------------
  console.log('--- TEST 1: Canteen Passwords Hashed & Verifiable ---');
  const testCanteens = [
    { username: 'adda', pass: 'adda@123', id: 1 },
    { username: 'naturals', pass: 'naturals@123', id: 2 },
    { username: 'uspizza', pass: 'uspizza@123', id: 3 },
    { username: 'rice&spice', pass: 'rice&spice@123', id: 4 },
    { username: 'klmain', pass: 'klmain@123', id: 5 },
  ];

  for (const tc of testCanteens) {
    const [rows] = await db.query('SELECT * FROM canteen WHERE username = ?', [tc.username]);
    assert(rows.length === 1, `Canteen '${tc.username}' exists in database`);
    const canteen = rows[0];

    // Password must be bcrypt hash (starts with $2 and is 60 chars)
    const isBcrypt = canteen.password && (canteen.password.startsWith('$2a$') || canteen.password.startsWith('$2b$')) && canteen.password.length === 60;
    assert(isBcrypt, `Canteen '${tc.username}' password is a valid bcrypt hash (${canteen.password.slice(0, 15)}...)`);

    // Verify correct password matches
    const matches = await bcrypt.compare(tc.pass, canteen.password);
    assert(matches, `Canteen '${tc.username}' successfully verifies with correct password`);

    // Verify incorrect password fails
    const wrongMatches = await bcrypt.compare('WrongPassword!123', canteen.password);
    assert(!wrongMatches, `Canteen '${tc.username}' correctly rejects wrong password`);
  }

  // ----------------------------------------------------
  // TEST 2: Canteen JWT Creation & Middleware Verification
  // ----------------------------------------------------
  console.log('\n--- TEST 2: Canteen JWT Sign & Middleware Verification ---');
  const canteenToken = jwt.sign(
    { CanteenId: 1, role: 'admin' },
    process.env.SECRET_KEY,
    { algorithm: 'HS512', expiresIn: '7d' }
  );
  assert(typeof canteenToken === 'string' && canteenToken.length > 50, 'Canteen JWT generated successfully');

  // Test middleware with Bearer token
  await new Promise((resolve) => {
    const req = { headers: { authorization: `Bearer ${canteenToken}` } };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(false, `verifyCanteenToken should not return error status ${code}`);
          resolve();
        }
      })
    };
    verifyCanteenToken(req, res, () => {
      assert(req.payload && req.payload.CanteenId === 1 && req.payload.role === 'admin', 'verifyCanteenToken correctly decodes CanteenId=1 and role=admin');
      resolve();
    });
  });

  // Test middleware rejection on invalid token
  await new Promise((resolve) => {
    const req = { headers: { authorization: 'Bearer invalid.token.payload' } };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(code === 401 && data.code === -1, 'verifyCanteenToken rejects invalid token with 401');
          resolve();
        }
      })
    };
    verifyCanteenToken(req, res, () => {
      assert(false, 'Should not call next() for invalid canteen token');
      resolve();
    });
  });

  // Test middleware rejection on missing token
  await new Promise((resolve) => {
    const req = { headers: {} };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(code === 401, 'verifyCanteenToken rejects missing token with 401');
          resolve();
        }
      })
    };
    verifyCanteenToken(req, res, () => {
      assert(false, 'Should not call next() for missing canteen token');
      resolve();
    });
  });

  // ----------------------------------------------------
  // TEST 3: User JWT Creation & Middleware Verification
  // ----------------------------------------------------
  console.log('\n--- TEST 3: User JWT Sign & Middleware Verification ---');
  const userToken = jwt.sign(
    { userId: 1 },
    process.env.SECRET_KEY,
    { algorithm: 'HS512', expiresIn: '7d' }
  );
  assert(typeof userToken === 'string' && userToken.length > 50, 'User JWT generated successfully');

  // Test verifyUserToken middleware with Bearer token
  await new Promise((resolve) => {
    const req = { headers: { authorization: `Bearer ${userToken}` } };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(false, `verifyUserToken should not return error status ${code}`);
          resolve();
        }
      })
    };
    verifyUserToken(req, res, () => {
      assert(req.payload && req.payload.userId === 1, 'verifyUserToken correctly decodes userId=1');
      resolve();
    });
  });

  // Test verifyUserToken middleware rejection on invalid token
  await new Promise((resolve) => {
    const req = { headers: { authorization: 'Bearer fake.token.here' } };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(code === 401 && data.code === -1, 'verifyUserToken rejects invalid token with 401');
          resolve();
        }
      })
    };
    verifyUserToken(req, res, () => {
      assert(false, 'Should not call next() for invalid user token');
      resolve();
    });
  });

  // Test verifyUserToken middleware rejection on missing token
  await new Promise((resolve) => {
    const req = { headers: {} };
    const res = {
      status: (code) => ({
        json: (data) => {
          assert(code === 401, 'verifyUserToken rejects missing token with 401');
          resolve();
        }
      })
    };
    verifyUserToken(req, res, () => {
      assert(false, 'Should not call next() for missing user token');
      resolve();
    });
  });

  console.log('\n====================================================');
  console.log(`📊 Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
