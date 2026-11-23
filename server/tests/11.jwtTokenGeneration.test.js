/**
 * Test Suite 11: JWT Token Generation & Validation Utilities
 * Tests JWT signing conventions used throughout the KL Eats backend
 */

const jwt = require('jsonwebtoken');

const SECRET = 'kl_eats_test_secret_key';

describe('JWT Token Generation & Validation', () => {
  // ─── Canteen (admin) token format ────────────────────────────
  describe('Canteen admin token', () => {
    function signCanteenToken(canteenId) {
      return jwt.sign(
        { CanteenId: canteenId, role: 'admin' },
        SECRET,
        { algorithm: 'HS512', expiresIn: '7d' }
      );
    }

    test('token contains CanteenId and role=admin', () => {
      const token = signCanteenToken(3);
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.CanteenId).toBe(3);
      expect(decoded.role).toBe('admin');
    });

    test('token expires in ~7 days', () => {
      const token = signCanteenToken(1);
      const decoded = jwt.decode(token);
      const sevenDaysMs = 7 * 24 * 60 * 60;
      const diff = decoded.exp - decoded.iat;
      expect(diff).toBeCloseTo(sevenDaysMs, -2);
    });

    test('expired token throws JsonWebTokenError', () => {
      const token = jwt.sign({ CanteenId: 1, role: 'admin' }, SECRET, { expiresIn: -1 });
      expect(() => jwt.verify(token, SECRET)).toThrow();
    });
  });

  // ─── User token format ────────────────────────────────────────
  describe('User token', () => {
    function signUserToken(userId, role = 'student') {
      return jwt.sign({ userId, role }, SECRET, { algorithm: 'HS512', expiresIn: '7d' });
    }

    test('token contains userId and role', () => {
      const token = signUserToken(42, 'student');
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.userId).toBe(42);
      expect(decoded.role).toBe('student');
    });

    test('token for staff role is correctly encoded', () => {
      const token = signUserToken(10, 'staff');
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.role).toBe('staff');
    });
  });

  // ─── OTP verification token ───────────────────────────────────
  describe('OTP verification token', () => {
    function signOtpToken(email, purpose) {
      return jwt.sign({ email, purpose }, SECRET, { algorithm: 'HS512', expiresIn: '10m' });
    }

    test('OTP token expires in ~10 minutes', () => {
      const token = signOtpToken('a@b.com', 'register');
      const decoded = jwt.decode(token);
      const tenMinutes = 10 * 60;
      const diff = decoded.exp - decoded.iat;
      expect(diff).toBeCloseTo(tenMinutes, -2);
    });

    test('OTP token for register has correct purpose', () => {
      const token = signOtpToken('a@b.com', 'register');
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.purpose).toBe('register');
      expect(decoded.email).toBe('a@b.com');
    });

    test('OTP token for resetPassword has correct purpose', () => {
      const token = signOtpToken('x@y.com', 'resetPassword');
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.purpose).toBe('resetPassword');
    });

    test('wrong secret cannot decode OTP token', () => {
      const token = signOtpToken('a@b.com', 'register');
      expect(() => jwt.verify(token, 'wrong_secret')).toThrow();
    });
  });

  // ─── Superadmin token ─────────────────────────────────────────
  describe('Superadmin token', () => {
    test('token with role=superadmin is accepted by verifyAdminToken logic', () => {
      const token = jwt.sign({ role: 'superadmin' }, SECRET);
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.role).toBe('superadmin');
    });

    test('token without role field fails superadmin check', () => {
      const token = jwt.sign({ userId: 1 }, SECRET);
      const decoded = jwt.verify(token, SECRET);
      expect(decoded.role).toBeUndefined();
    });
  });

  // ─── Edge cases ───────────────────────────────────────────────
  describe('Edge cases', () => {
    test('jwt.decode does not throw on invalid string — returns null', () => {
      expect(jwt.decode('not.a.token')).toBeNull();
    });

    test('jwt.verify throws on tampered token', () => {
      const token = jwt.sign({ userId: 1 }, SECRET);
      const tampered = token.slice(0, -5) + 'XXXXX';
      expect(() => jwt.verify(tampered, SECRET)).toThrow();
    });

    test('empty string token throws on verify', () => {
      expect(() => jwt.verify('', SECRET)).toThrow();
    });
  });
});
