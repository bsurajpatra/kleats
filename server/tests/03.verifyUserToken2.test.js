/**
 * Test Suite 3: verifyUserToken2 (Customer/User middleware)
 * File: MiddleWare/verifyUserToken2.js
 */

const jwt = require('jsonwebtoken');

const SECRET = 'test_secret_key_123';
process.env.SECRET_KEY = SECRET;

const verifyUserToken = require('../MiddleWare/verifyUserToken2');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('verifyUserToken2 (Customer middleware)', () => {
  test('returns 401 when no token and no cookie', () => {
    const req = { headers: {}, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  test('calls next() for valid token in authorization header', () => {
    const payload = { userId: 42, role: 'student' };
    const token = jwt.sign(payload, SECRET, { algorithm: 'HS256' });

    const req = { headers: { authorization: token }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload.userId).toBe(42);
  });

  test('strips Bearer prefix correctly', () => {
    const payload = { userId: 10, role: 'student' };
    const token = jwt.sign(payload, SECRET);

    const req = { headers: { authorization: `Bearer ${token}` }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload.userId).toBe(10);
  });

  test('falls back to auth_token_lunchbox cookie', () => {
    const payload = { userId: 55, role: 'staff' };
    const token = jwt.sign(payload, SECRET);

    const req = {
      headers: {},
      cookies: { auth_token_lunchbox: token }
    };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload.userId).toBe(55);
  });

  test('returns 401 for expired token', () => {
    const token = jwt.sign({ userId: 1 }, SECRET, { expiresIn: -1 });
    const req = { headers: { authorization: token }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 for completely invalid string', () => {
    const req = { headers: { authorization: 'garbage_token_xyz' }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('BEARER prefix is case-insensitive', () => {
    const payload = { userId: 7 };
    const token = jwt.sign(payload, SECRET);

    const req = { headers: { authorization: `BEARER ${token}` }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyUserToken(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
