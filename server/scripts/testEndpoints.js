const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const { login } = require('../Controller/Canteen/authController');
const { devLogin, getUserDataFromToken } = require('../Controller/User/authController');

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.jsonData = data;
      return this;
    }
  };
  return res;
}

async function testControllers() {
  console.log('--- Testing Canteen Controller Login ---');

  // Test 1: Successful canteen login
  {
    const req = { body: { username: 'adda', password: 'adda@123' } };
    const res = createMockRes();
    await login(req, res);
    console.log('Login with correct credentials:', res.statusCode, res.jsonData?.message, 'Token received:', !!res.jsonData?.token);
    if (res.statusCode !== 200 || !res.jsonData?.token) throw new Error('Canteen login failed');
  }

  // Test 2: Invalid password
  {
    const req = { body: { username: 'adda', password: 'badpassword' } };
    const res = createMockRes();
    await login(req, res);
    console.log('Login with wrong password:', res.statusCode, res.jsonData?.message);
    if (res.statusCode !== 401) throw new Error('Canteen login should return 401 on wrong password');
  }

  // Test 3: Canteen not found
  {
    const req = { body: { username: 'unknown_canteen_123', password: 'any' } };
    const res = createMockRes();
    await login(req, res);
    console.log('Login with unknown canteen:', res.statusCode, res.jsonData?.message);
    if (res.statusCode !== 404) throw new Error('Canteen login should return 404 on unknown canteen');
  }

  console.log('\n--- Testing User Dev Login & Token ---');
  // Test 4: User dev login
  let userToken;
  {
    const req = { body: { email: 'student@kluniversity.in', name: 'Student User' } };
    const res = createMockRes();
    await devLogin(req, res);
    console.log('User login status:', res.statusCode, 'Token received:', !!res.jsonData?.token);
    userToken = res.jsonData?.token;
    if (res.statusCode !== 200 || !userToken) throw new Error('User login failed');
  }

  // Test 5: Verify user data retrieval using payload
  {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(userToken, process.env.SECRET_KEY);
    const req = { payload: decoded };
    const res = createMockRes();
    await getUserDataFromToken(req, res);
    console.log('User profile retrieval status:', res.statusCode, 'User data:', res.jsonData?.data?.email);
    if (res.statusCode !== 200 || res.jsonData?.data?.email !== 'student@kluniversity.in') {
      throw new Error('getUserDataFromToken failed');
    }
  }

  console.log('\n🎉 ALL CONTROLLER AUTH AND JWT ENDPOINTS WORKING PERFECTLY!');
  process.exit(0);
}

testControllers().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
