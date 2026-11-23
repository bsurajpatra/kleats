/**
 * Test Suite 2: verifyAdminToken (Super-admin middleware)
 * File: MiddleWare/verifyAdminToken.js
 */

const jwt = require('jsonwebtoken');

const SECRET = 'test_secret_key_123';
process.env.SECRET_KEY = SECRET;

const verifyAdminToken = require('../MiddleWare/verifyAdminToken');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('verifyAdminToken (Super-admin middleware)', () => {
  test('returns 401 when no token provided', () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ code: -1, message: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 403 when token is valid but role is not superadmin', () => {
    const token = jwt.sign({ role: 'admin' }, SECRET);
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ code: -1, message: 'Forbidden: admin access required' });
    expect(next).not.toHaveBeenCalled();
  });

  test('calls next() and sets req.admin for superadmin role', () => {
    const token = jwt.sign({ role: 'superadmin', adminId: 1 }, SECRET);
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.admin).toMatchObject({ role: 'superadmin', adminId: 1 });
  });

  test('returns 401 for expired superadmin token', () => {
    const token = jwt.sign({ role: 'superadmin' }, SECRET, { expiresIn: -1 });
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 for token signed with wrong secret', () => {
    const token = jwt.sign({ role: 'superadmin' }, 'wrong_secret');
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 403 when role field is missing from token', () => {
    const token = jwt.sign({ adminId: 99 }, SECRET);
    const req = { headers: { authorization: token } };
    const res = mockRes();
    const next = jest.fn();

    verifyAdminToken(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
