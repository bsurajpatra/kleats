const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });

const db = require('../Config/mysqlDb');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getCanteenProfile, updateCanteenProfile, resetCanteenPassword, uploadCanteenPhoto } = require('../Controller/Canteen/profileController');

function createMockRes() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.jsonData = data; return this; }
  };
}

async function testProfile() {
  console.log('--- Testing Canteen Profile Endpoints ---');

  const tokenPayload = { CanteenId: 1, role: 'admin' };

  // 1. GET Profile
  {
    const req = { payload: tokenPayload };
    const res = createMockRes();
    await getCanteenProfile(req, res);
    console.log('GET Profile status:', res.statusCode, 'Data:', res.jsonData?.data?.CanteenName, res.jsonData?.data?.email, 'TelegramNotify:', res.jsonData?.data?.telegramOrderNotify);
    if (res.statusCode !== 200 || !res.jsonData?.data?.CanteenName) throw new Error('GET Profile failed');
  }

  // 2. UPDATE Profile
  {
    const req = {
      payload: tokenPayload,
      body: {
        CanteenName: 'KL Adda Main',
        email: 'adda@kleats.in',
        phone: '9876543210',
        telegramId: '1208250539, 999999999',
        telegramOrderNotify: true,
        isOpen: true,
        prepTime: '10-15 mins'
      }
    };
    const res = createMockRes();
    await updateCanteenProfile(req, res);
    console.log('UPDATE Profile status:', res.statusCode, res.jsonData?.message);
    if (res.statusCode !== 200) throw new Error('UPDATE Profile failed');

    // Verify persisted
    const checkRes = createMockRes();
    await getCanteenProfile({ payload: tokenPayload }, checkRes);
    console.log('Verified updated profile:', checkRes.jsonData?.data?.CanteenName, checkRes.jsonData?.data?.prepTime, checkRes.jsonData?.data?.telegramIds);
    if (checkRes.jsonData?.data?.CanteenName !== 'KL Adda Main' || checkRes.jsonData?.data?.prepTime !== '10-15 mins') {
      throw new Error('Profile update was not persisted correctly');
    }
    // Revert name back to 'KL Adda'
    await updateCanteenProfile({ payload: tokenPayload, body: { CanteenName: 'KL Adda' } }, createMockRes());
  }

  // 3. Reset Password
  {
    // Test wrong current password
    const reqWrong = {
      payload: tokenPayload,
      body: { currentPassword: 'wrong_password_123', newPassword: 'newpassword@123' }
    };
    const resWrong = createMockRes();
    await resetCanteenPassword(reqWrong, resWrong);
    console.log('Reset with wrong current pass status:', resWrong.statusCode, resWrong.jsonData?.message);
    if (resWrong.statusCode !== 401) throw new Error('Should reject wrong current password with 401');

    // Test correct current password (adda@123) -> change to tempPass@123
    const reqCorrect = {
      payload: tokenPayload,
      body: { currentPassword: 'adda@123', newPassword: 'tempPass@123' }
    };
    const resCorrect = createMockRes();
    await resetCanteenPassword(reqCorrect, resCorrect);
    console.log('Reset with correct pass status:', resCorrect.statusCode, resCorrect.jsonData?.message);
    if (resCorrect.statusCode !== 200) throw new Error('Password reset failed');

    // Verify login with new password matches bcrypt
    const [rows] = await db.query('SELECT password FROM canteen WHERE CanteenId = 1');
    const matchesNew = await bcrypt.compare('tempPass@123', rows[0].password);
    console.log('New password bcrypt verification:', matchesNew);
    if (!matchesNew) throw new Error('New password was not hashed and saved');

    // Revert back to adda@123 so default credentials remain clean
    const revertHash = await bcrypt.hash('adda@123', 10);
    await db.query('UPDATE canteen SET password = ? WHERE CanteenId = 1', [revertHash]);
    console.log('Reverted password back to default adda@123 for reproducibility.');
  }

  // 4. Photo update
  {
    const req = {
      payload: tokenPayload,
      body: { poster: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=700&auto=format&fit=crop&q=80' }
    };
    const res = createMockRes();
    await uploadCanteenPhoto(req, res);
    console.log('Photo update status:', res.statusCode, 'Poster:', res.jsonData?.poster);
    if (res.statusCode !== 200) throw new Error('Photo update failed');
  }

  console.log('\n🎉 ALL CANTEEN PROFILE BACKEND ENDPOINTS PASSED!');
  process.exit(0);
}

testProfile().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
