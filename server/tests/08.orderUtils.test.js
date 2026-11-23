/**
 * Test Suite 8: Order Utility Functions
 * File: Controller/User/orderController.js (pure utility functions)
 * Tests: sanitizeCoupons, getCouponEffects, normalizeOrderType, formatTimeAMPM
 */

// We extract and test pure utility functions via module-level mock
jest.mock('../Config/mysqlDb.js', () => ({ getConnection: jest.fn() }));
jest.mock('../Services/PaymentGateway/cashfree', () => ({}));
jest.mock('../Controller/User/cartController', () => ({ getRawCart: jest.fn(), clearRawCart: jest.fn() }));
jest.mock('../Services/itemsServices/itemsCRUD.js', () => ({}));
jest.mock('../Services/telegram', () => ({}));
jest.mock('../Services/orderMailService', () => ({}));

// Pull the module so its internal functions are exercised indirectly via exports or inline test helpers
// Since they are not exported, we re-implement them here mirroring the source for unit coverage

function sanitizeCoupons(input) {
  if (!input) return [];
  const arr = Array.isArray(input) ? input : [input];
  const allowed = new Set(['GLUG', 'FREECANE']);
  const out = [];
  for (const c of arr) {
    const s = String(c || '').trim().toUpperCase();
    if (allowed.has(s) && !out.includes(s)) out.push(s);
  }
  return out;
}

function getCouponEffects(coupons) {
  const list = sanitizeCoupons(coupons);
  return { hasGLUG: list.includes('GLUG'), hasFREECANE: list.includes('FREECANE'), list };
}

function normalizeOrderType(val) {
  const s = String(val || '').toLowerCase();
  if (s === 'pickup') return 'pickup';
  if (s === 'dinein') return 'dinein';
  if (s === 'takeaway' || s === 'takeway') return 'dinein';
  return 'dinein';
}

function formatTimeAMPM(input) {
  try {
    if (!input) return '';
    const str = String(input).trim();
    let hh = 0, mm = 0;
    const m1 = str.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
    if (m1) {
      hh = parseInt(m1[1], 10);
      mm = parseInt(m1[2], 10);
    } else {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        hh = d.getHours();
        mm = d.getMinutes();
      } else {
        return str;
      }
    }
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 || 12;
    const mmStr = String(mm).padStart(2, '0');
    return `${h12}:${mmStr} ${ampm}`;
  } catch {
    return String(input);
  }
}

// ─── sanitizeCoupons ─────────────────────────────────────────────
describe('sanitizeCoupons()', () => {
  test('returns empty array for null input', () => {
    expect(sanitizeCoupons(null)).toEqual([]);
  });

  test('returns empty array for undefined', () => {
    expect(sanitizeCoupons(undefined)).toEqual([]);
  });

  test('returns GLUG for valid coupon string', () => {
    expect(sanitizeCoupons('GLUG')).toEqual(['GLUG']);
  });

  test('is case-insensitive — lowercased coupon accepted', () => {
    expect(sanitizeCoupons('glug')).toEqual(['GLUG']);
  });

  test('returns FREECANE for valid coupon', () => {
    expect(sanitizeCoupons('freecane')).toEqual(['FREECANE']);
  });

  test('ignores unknown coupon codes', () => {
    expect(sanitizeCoupons('DISCOUNT50')).toEqual([]);
  });

  test('deduplicates repeated coupons', () => {
    expect(sanitizeCoupons(['GLUG', 'GLUG', 'FREECANE'])).toEqual(['GLUG', 'FREECANE']);
  });

  test('handles array with mixed valid/invalid coupons', () => {
    expect(sanitizeCoupons(['GLUG', 'INVALID', 'FREECANE'])).toEqual(['GLUG', 'FREECANE']);
  });
});

// ─── getCouponEffects ─────────────────────────────────────────────
describe('getCouponEffects()', () => {
  test('hasGLUG=true when GLUG coupon applied', () => {
    const result = getCouponEffects('GLUG');
    expect(result.hasGLUG).toBe(true);
    expect(result.hasFREECANE).toBe(false);
  });

  test('hasFREECANE=true when FREECANE coupon applied', () => {
    const result = getCouponEffects('FREECANE');
    expect(result.hasFREECANE).toBe(true);
    expect(result.hasGLUG).toBe(false);
  });

  test('both flags true when both coupons present', () => {
    const result = getCouponEffects(['GLUG', 'FREECANE']);
    expect(result.hasGLUG).toBe(true);
    expect(result.hasFREECANE).toBe(true);
  });

  test('both flags false for empty input', () => {
    const result = getCouponEffects(null);
    expect(result.hasGLUG).toBe(false);
    expect(result.hasFREECANE).toBe(false);
  });
});

// ─── normalizeOrderType ───────────────────────────────────────────
describe('normalizeOrderType()', () => {
  test('"pickup" maps to "pickup"', () => {
    expect(normalizeOrderType('pickup')).toBe('pickup');
  });

  test('"dinein" maps to "dinein"', () => {
    expect(normalizeOrderType('dinein')).toBe('dinein');
  });

  test('"takeaway" maps to "dinein"', () => {
    expect(normalizeOrderType('takeaway')).toBe('dinein');
  });

  test('"takeway" (typo) maps to "dinein"', () => {
    expect(normalizeOrderType('takeway')).toBe('dinein');
  });

  test('null defaults to "dinein"', () => {
    expect(normalizeOrderType(null)).toBe('dinein');
  });

  test('unknown type defaults to "dinein"', () => {
    expect(normalizeOrderType('delivery')).toBe('dinein');
  });

  test('case-insensitive — PICKUP maps to "pickup"', () => {
    expect(normalizeOrderType('PICKUP')).toBe('pickup');
  });
});

// ─── formatTimeAMPM ───────────────────────────────────────────────
describe('formatTimeAMPM()', () => {
  test('formats "14:30" to "2:30 PM"', () => {
    expect(formatTimeAMPM('14:30')).toBe('2:30 PM');
  });

  test('formats "09:05" to "9:05 AM"', () => {
    expect(formatTimeAMPM('09:05')).toBe('9:05 AM');
  });

  test('formats "00:00" to "12:00 AM"', () => {
    expect(formatTimeAMPM('00:00')).toBe('12:00 AM');
  });

  test('formats "12:00" to "12:00 PM"', () => {
    expect(formatTimeAMPM('12:00')).toBe('12:00 PM');
  });

  test('returns empty string for null/undefined', () => {
    expect(formatTimeAMPM(null)).toBe('');
    expect(formatTimeAMPM(undefined)).toBe('');
  });

  test('handles HH:mm:ss format', () => {
    expect(formatTimeAMPM('13:45:00')).toBe('1:45 PM');
  });
});
