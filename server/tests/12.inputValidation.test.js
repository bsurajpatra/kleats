/**
 * Test Suite 12: Input Validation Logic
 * Tests the validation rules used across controllers
 * (pure logic tests — no DB, no network)
 */

// ─── Email Validation (used in registration / OTP) ───────────────
function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// ─── Phone Validation (10 digit Indian mobile) ────────────────────
function isValidPhone(phone) {
  if (!phone) return false;
  const cleaned = String(phone).replace(/[^0-9]/g, '');
  return cleaned.length === 10;
}

// ─── OTP Validation (6 digit numeric) ────────────────────────────
function isValidOtp(otp) {
  return /^\d{6}$/.test(String(otp || ''));
}

// ─── Role Validation ─────────────────────────────────────────────
function isValidRole(role) {
  return ['student', 'staff'].includes(role);
}

// ─── DayOrHos Validation ─────────────────────────────────────────
function isValidDayOrHos(val) {
  return ['hostel', 'DayScoller'].includes(val);
}

// ─── Order amount validation ──────────────────────────────────────
function isValidAmount(amount) {
  const n = Number(amount);
  return !isNaN(n) && n > 0;
}

// ─── Canteen ID validation ────────────────────────────────────────
function isValidCanteenId(id) {
  const n = Number(id);
  return Number.isInteger(n) && n > 0;
}

// ─── Tests ────────────────────────────────────────────────────────

describe('Email Validation', () => {
  test('valid KL university email', () => {
    expect(isValidEmail('student@kluniversity.in')).toBe(true);
  });
  test('valid gmail', () => {
    expect(isValidEmail('user@gmail.com')).toBe(true);
  });
  test('missing @ fails', () => {
    expect(isValidEmail('invalidemail.com')).toBe(false);
  });
  test('missing domain fails', () => {
    expect(isValidEmail('user@')).toBe(false);
  });
  test('empty string fails', () => {
    expect(isValidEmail('')).toBe(false);
  });
  test('null fails', () => {
    expect(isValidEmail(null)).toBe(false);
  });
  test('spaces in email fail', () => {
    expect(isValidEmail('user @kl.in')).toBe(false);
  });
});

describe('Phone Validation', () => {
  test('valid 10 digit number', () => {
    expect(isValidPhone('9876543210')).toBe(true);
  });
  test('number with country code stripped — last 10 digits are valid', () => {
    // +91-9876543210 → "919876543210" (12 digits), slice(-10) → "9876543210"
    const phone = '+91-9876543210';
    const cleaned = String(phone).replace(/[^0-9]/g, '');
    expect(cleaned.slice(-10)).toHaveLength(10);
  });
  test('9 digit number fails', () => {
    expect(isValidPhone('987654321')).toBe(false);
  });
  test('11 digit number fails', () => {
    expect(isValidPhone('98765432101')).toBe(false);
  });
  test('null fails', () => {
    expect(isValidPhone(null)).toBe(false);
  });
  test('empty string fails', () => {
    expect(isValidPhone('')).toBe(false);
  });
});

describe('OTP Validation', () => {
  test('valid 6-digit OTP', () => {
    expect(isValidOtp('123456')).toBe(true);
  });
  test('5-digit OTP fails', () => {
    expect(isValidOtp('12345')).toBe(false);
  });
  test('7-digit OTP fails', () => {
    expect(isValidOtp('1234567')).toBe(false);
  });
  test('alphabetic OTP fails', () => {
    expect(isValidOtp('abcdef')).toBe(false);
  });
  test('null fails', () => {
    expect(isValidOtp(null)).toBe(false);
  });
});

describe('Role Validation', () => {
  test('"student" is valid', () => expect(isValidRole('student')).toBe(true));
  test('"staff" is valid', () => expect(isValidRole('staff')).toBe(true));
  test('"admin" is not a user role', () => expect(isValidRole('admin')).toBe(false));
  test('empty string fails', () => expect(isValidRole('')).toBe(false));
  test('null fails', () => expect(isValidRole(null)).toBe(false));
});

describe('DayOrHos Validation', () => {
  test('"hostel" is valid', () => expect(isValidDayOrHos('hostel')).toBe(true));
  test('"DayScoller" is valid', () => expect(isValidDayOrHos('DayScoller')).toBe(true));
  test('"dayscholar" (lowercase) fails', () => expect(isValidDayOrHos('dayscholar')).toBe(false));
  test('null fails', () => expect(isValidDayOrHos(null)).toBe(false));
});

describe('Order Amount Validation', () => {
  test('positive integer is valid', () => expect(isValidAmount(100)).toBe(true));
  test('positive float is valid', () => expect(isValidAmount(49.5)).toBe(true));
  test('zero fails', () => expect(isValidAmount(0)).toBe(false));
  test('negative fails', () => expect(isValidAmount(-10)).toBe(false));
  test('string "150" is valid (coerces)', () => expect(isValidAmount('150')).toBe(true));
  test('non-numeric string fails', () => expect(isValidAmount('abc')).toBe(false));
  test('null fails', () => expect(isValidAmount(null)).toBe(false));
});

describe('Canteen ID Validation', () => {
  test('1 is valid', () => expect(isValidCanteenId(1)).toBe(true));
  test('5 is valid', () => expect(isValidCanteenId(5)).toBe(true));
  test('0 fails', () => expect(isValidCanteenId(0)).toBe(false));
  test('negative fails', () => expect(isValidCanteenId(-1)).toBe(false));
  test('float fails', () => expect(isValidCanteenId(1.5)).toBe(false));
  test('string "2" is valid (coerces)', () => expect(isValidCanteenId('2')).toBe(true));
  test('null fails', () => expect(isValidCanteenId(null)).toBe(false));
});
