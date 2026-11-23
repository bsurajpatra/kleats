/**
 * Test Suite 4: Canteen Helper - checkIsAdmin
 * File: Controller/Canteen/helper.js
 */

const { checkIsAdmin } = require('../Controller/Canteen/helper');

describe('checkIsAdmin()', () => {
  test('returns true when data is exactly "admin"', () => {
    expect(checkIsAdmin('admin')).toBe(true);
  });

  test('returns false for empty string', () => {
    expect(checkIsAdmin('')).toBe(false);
  });

  test('returns false for null', () => {
    expect(checkIsAdmin(null)).toBe(false);
  });

  test('returns false for undefined', () => {
    expect(checkIsAdmin(undefined)).toBe(false);
  });

  test('returns false for "superadmin"', () => {
    expect(checkIsAdmin('superadmin')).toBe(false);
  });

  test('returns false for "Admin" (case sensitive)', () => {
    expect(checkIsAdmin('Admin')).toBe(false);
  });

  test('returns false for "ADMIN" (all caps)', () => {
    expect(checkIsAdmin('ADMIN')).toBe(false);
  });

  test('returns false for numeric 0', () => {
    expect(checkIsAdmin(0)).toBe(false);
  });

  test('returns false for boolean true', () => {
    expect(checkIsAdmin(true)).toBe(false);
  });

  test('returns false for object', () => {
    expect(checkIsAdmin({ role: 'admin' })).toBe(false);
  });
});
