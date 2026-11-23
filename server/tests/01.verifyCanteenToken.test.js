/**
 * Test Suite 1: verifyUserToken (Canteen admin middleware)
 * File: MiddleWare/verifyUserToken.js
 */

const jwt = require('jsonwebtoken');

const SECRET = 'test_secret_key_123';
process.env.SECRET_KEY = SECRET;

const verifyToken = require('../MiddleWare/verifyUserToken');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('verifyUserToken (Canteen middleware)', () => {
  test('returns 401 when no token provided', () => {
    const req = { headers: {}, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  test('calls next() and sets req.payload for valid token in header', () => {
    const payload = { CanteenId: 1, role: 'admin' };
    const token = jwt.sign(payload, SECRET, { algorithm: 'HS256' });

    const req = { headers: { authorization: token }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload).toMatchObject({ CanteenId: 1, role: 'admin' });
  });

  test('strips Bearer prefix and accepts token', () => {
    const payload = { CanteenId: 2, role: 'admin' };
    const token = jwt.sign(payload, SECRET, { algorithm: 'HS256' });

    const req = { headers: { authorization: `Bearer ${token}` }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload.CanteenId).toBe(2);
  });

  test('returns 401 for expired token', () => {
    const token = jwt.sign({ CanteenId: 1 }, SECRET, { expiresIn: -1 });

    const req = { headers: { authorization: token }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 for token signed with wrong secret', () => {
    const token = jwt.sign({ CanteenId: 1 }, 'wrong_secret');

    const req = { headers: { authorization: token }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('falls back to cookie when no authorization header', () => {
    const payload = { CanteenId: 3, role: 'admin' };
    const token = jwt.sign(payload, SECRET, { algorithm: 'HS256' });

    const req = {
      headers: {},
      cookies: { auth_token_lunchbox_admin: token }
    };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.payload.CanteenId).toBe(3);
  });

  test('returns 401 for malformed token string', () => {
    const req = { headers: { authorization: 'not.a.valid.jwt' }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
