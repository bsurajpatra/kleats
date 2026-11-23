/**
 * Test Suite 9: User Auth Controller
 * File: Controller/User/authController.js
 * Tests: login, verifyOtp, registerUser, resetPassword, getProfile
 */

jest.mock('../Config/mysqlDb.js');
jest.mock('../Services/mailSender');
jest.mock('bcrypt');
jest.mock('jsonwebtoken');
// Suppress body-parser warning in test env
jest.mock('body-parser', () => ({ json: jest.fn() }));

const db = require('../Config/mysqlDb.js');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

process.env.SECRET_KEY = 'test_secret';

const ctrl = require('../Controller/User/authController');

function mockRes() {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  r.clearCookie = jest.fn().mockReturnValue(r);
  return r;
}

function makeConn(rows = []) {
  let i = 0;
  return {
    query: jest.fn().mockImplementation(() => Promise.resolve(rows[i++] || [[]])),
    execute: jest.fn().mockImplementation(() => Promise.resolve(rows[i++] || [[]])),
    release: jest.fn()
  };
}

// ─── login ───────────────────────────────────────────────────────
describe('User login()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns code 0 when email is missing', async () => {
    const req = { body: { password: 'pass' } };
    const res = mockRes();

    await ctrl.login(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0 }));
  });

  test('returns code 0 when password is missing', async () => {
    const req = { body: { email: 'a@b.com' } };
    const res = mockRes();

    await ctrl.login(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0 }));
  });

  test('returns code 0 when email not found', async () => {
    const conn = makeConn([[[]]]); // empty user rows
    db.getConnection = jest.fn().mockResolvedValue(conn);

    const req = { body: { email: 'notfound@kl.in', password: 'pass' } };
    const res = mockRes();

    await ctrl.login(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Email not found.' }));
  });

  test('returns code 0 for incorrect password', async () => {
    const user = { userId: 1, role: 'student', password: 'hashed' };
    const conn = makeConn([[[user]]]);
    db.getConnection = jest.fn().mockResolvedValue(conn);
    bcrypt.compare = jest.fn().mockResolvedValue(false);

    const req = { body: { email: 'user@kl.in', password: 'wrongpass' } };
    const res = mockRes();

    await ctrl.login(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0, message: 'Incorrect Password' }));
  });

  test('returns code 1 with token on successful login', async () => {
    const user = { userId: 5, role: 'student', password: 'hashed' };
    const conn = makeConn([[[user]]]);
    db.getConnection = jest.fn().mockResolvedValue(conn);
    bcrypt.compare = jest.fn().mockResolvedValue(true);
    jwt.sign = jest.fn().mockReturnValue('user_jwt_token');

    const req = { body: { email: 'user@kl.in', password: 'correctpass' } };
    const res = mockRes();

    await ctrl.login(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1, token: 'user_jwt_token' }));
  });
});

// ─── getProfile ──────────────────────────────────────────────────
describe('getProfile()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 401 when userId missing from payload', async () => {
    const req = { payload: {} };
    const res = mockRes();

    await ctrl.getProfile(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('returns code 0 when user not found', async () => {
    const conn = makeConn([[[]]]); // empty
    db.getConnection = jest.fn().mockResolvedValue(conn);

    const req = { payload: { userId: 999 } };
    const res = mockRes();

    await ctrl.getProfile(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0 }));
  });

  test('returns user data when found', async () => {
    const user = { userId: 1, name: 'Alice', email: 'alice@kl.in', role: 'student' };
    const conn = makeConn([[[user]]]);
    db.getConnection = jest.fn().mockResolvedValue(conn);

    const req = { payload: { userId: 1 } };
    const res = mockRes();

    await ctrl.getProfile(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1, data: user }));
  });
});

// ─── logout ──────────────────────────────────────────────────────
describe('User logout()', () => {
  test('returns code 1 on successful logout', async () => {
    const req = {};
    const res = mockRes();

    await ctrl.logout(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1 }));
  });
});

// ─── resetPassword ────────────────────────────────────────────────
describe('resetPassword()', () => {
  test('returns code 0 when email missing', async () => {
    const req = { body: { password: 'newpass' }, payload: { email: 'a@b.com', purpose: 'resetPassword' } };
    const res = mockRes();

    await ctrl.resetPassword(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0 }));
  });

  test('returns code 0 when payload email does not match body email', async () => {
    const req = {
      body: { email: 'other@b.com', password: 'newpass' },
      payload: { email: 'a@b.com', purpose: 'resetPassword' }
    };
    const res = mockRes();

    await ctrl.resetPassword(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0, message: 'Cannot reset password.' }));
  });
});
