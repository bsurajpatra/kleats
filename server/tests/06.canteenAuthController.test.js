/**
 * Test Suite 6: Canteen Auth Controller - login / logout
 * File: Controller/Canteen/authController.js
 */

jest.mock('../Config/mysqlDb.js');
jest.mock('bcrypt');
jest.mock('jsonwebtoken');

const db = require('../Config/mysqlDb.js');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

process.env.SECRET_KEY = 'test_secret';

const { login, logout } = require('../Controller/Canteen/authController');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  return res;
}

function mockConn(queryResults = []) {
  let callIndex = 0;
  return {
    query: jest.fn().mockImplementation(() => {
      const result = queryResults[callIndex] || [[]];
      callIndex++;
      return Promise.resolve(result);
    }),
    release: jest.fn()
  };
}

describe('Canteen Auth Controller - login()', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 400 when CanteenId missing', async () => {
    const req = { body: { Password: 'pass' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: -1 }));
  });

  test('returns 400 when Password missing', async () => {
    const req = { body: { CanteenId: 'adda' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when canteen not found', async () => {
    const conn = mockConn([[[]]]);  // MySQL2: [[rows], fields] → rows = []
    db.getConnection = jest.fn().mockResolvedValue(conn);

    const req = { body: { CanteenId: 'unknown', Password: 'pass' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Canteen not found.' }));
  });

  test('returns 401 when password does not match (bcrypt)', async () => {
    const canteen = { CanteenId: 1, password: '$2b$10$hashedpassword', username: 'adda' };
    const conn = mockConn([[[canteen]]]);
    db.getConnection = jest.fn().mockResolvedValue(conn);
    bcrypt.compare = jest.fn().mockResolvedValue(false);

    const req = { body: { CanteenId: 'adda', Password: 'wrongpass' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('returns 200 with token on successful bcrypt login', async () => {
    const canteen = { CanteenId: 1, password: '$2b$10$hashedpassword', username: 'adda', CanteenName: 'KL Adda' };
    const conn = mockConn([[[canteen]]]);
    db.getConnection = jest.fn().mockResolvedValue(conn);
    bcrypt.compare = jest.fn().mockResolvedValue(true);
    jwt.sign = jest.fn().mockReturnValue('mock_jwt_token');

    const req = { body: { CanteenId: 'adda', Password: 'adda@123' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1, token: 'mock_jwt_token' }));
  });

  test('returns 500 on database connection error', async () => {
    db.getConnection = jest.fn().mockRejectedValue(new Error('DB Down'));

    const req = { body: { CanteenId: 'adda', Password: 'adda@123' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: -1 }));
  });
});

describe('Canteen Auth Controller - logout()', () => {
  test('returns 200 with success message on logout', async () => {
    const req = {};
    const res = mockRes();

    await logout(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1 }));
  });
});
