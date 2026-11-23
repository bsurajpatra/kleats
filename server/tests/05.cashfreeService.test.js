/**
 * Test Suite 5: Cashfree Payment Gateway Service
 * File: Services/PaymentGateway/cashfree.js
 */

jest.mock('axios');
const axios = require('axios');

describe('Cashfree Service', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  describe('getBaseUrl()', () => {
    test('returns sandbox URL by default', async () => {
      delete process.env.CASHFREE_ENV;
      process.env.CASHFREE_APP_ID = 'test_app_id';
      process.env.CASHFREE_SECRET = 'test_secret';
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');
      const mockAxios = require('axios');
      mockAxios.post = jest.fn().mockResolvedValue({
        data: { payment_session_id: 'sess_123', payment_link: 'http://pay.example.com' }
      });

      await cashfree.createOrder({
        orderId: 'ord_1', amount: 100, userId: 1,
        returnUrl: 'http://localhost/return',
        notifyUrl: 'http://localhost/notify'
      });
      const calledUrl = mockAxios.post.mock.calls[0][0];
      expect(calledUrl).toContain('sandbox.cashfree.com');
    });

    test('returns production URL when CASHFREE_ENV=production', async () => {
      process.env.CASHFREE_ENV = 'production';
      process.env.CASHFREE_APP_ID = 'test_app_id';
      process.env.CASHFREE_SECRET = 'test_secret';
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');
      const mockAxios = require('axios');
      mockAxios.post = jest.fn().mockResolvedValue({
        data: { payment_session_id: 'sess_456', payment_link: 'http://pay.example.com' }
      });

      await cashfree.createOrder({
        orderId: 'ord_2', amount: 200, userId: 1,
        returnUrl: 'http://r.com', notifyUrl: 'http://n.com'
      });
      const calledUrl = mockAxios.post.mock.calls[0][0];
      expect(calledUrl).toContain('api.cashfree.com');
    });
  });

  describe('createOrder()', () => {
    beforeEach(() => {
      process.env.CASHFREE_ENV = 'sandbox';
      process.env.CASHFREE_APP_ID = 'test_app';
      process.env.CASHFREE_SECRET = 'test_secret';
      process.env.CASHFREE_API_VERSION = '2022-09-01';
      jest.resetModules();
    });

    test('returns paymentSessionId and paymentLink on success', async () => {
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');
      const mockAxios = require('axios');
      mockAxios.post = jest.fn().mockResolvedValue({
        data: {
          payment_session_id: 'sess_abc',
          payment_link: 'https://sandbox.cashfree.com/pay/link'
        }
      });

      const result = await cashfree.createOrder({
        orderId: 'ord_test', amount: 150, userId: 'user1',
        returnUrl: 'http://ret.com', notifyUrl: 'http://notif.com',
        canteenId: 1
      });

      expect(result.paymentSessionId).toBe('sess_abc');
      expect(result.paymentLink).toBe('https://sandbox.cashfree.com/pay/link');
      expect(result.raw).toBeDefined();
    });

    test('sanitizes phone number to 10 digits', async () => {
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');
      const mockAxios = require('axios');
      mockAxios.post = jest.fn().mockResolvedValue({ data: {} });

      await cashfree.createOrder({
        orderId: 'ord_phone', amount: 100, userId: 'u1',
        customerPhone: '+91-9876543210',
        returnUrl: 'http://r.com', notifyUrl: 'http://n.com'
      });

      const bodyArg = mockAxios.post.mock.calls[0][1];
      expect(bodyArg.customer_details.customer_phone).toMatch(/^\d{10}$/);
    });

    test('throws when CASHFREE_APP_ID is missing', async () => {
      delete process.env.CASHFREE_APP_ID;
      delete process.env.CASHFREE_SECRET;
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');

      await expect(cashfree.createOrder({
        orderId: 'x', amount: 10, userId: 'u',
        returnUrl: 'r', notifyUrl: 'n'
      })).rejects.toThrow('Cashfree credentials missing');
    });

    test('throws when CASHFREE_SECRET is missing', async () => {
      process.env.CASHFREE_APP_ID = 'app';
      delete process.env.CASHFREE_SECRET;
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');

      await expect(cashfree.createOrder({
        orderId: 'x', amount: 10, userId: 'u',
        returnUrl: 'r', notifyUrl: 'n'
      })).rejects.toThrow('Cashfree credentials missing');
    });
  });

  describe('getOrderStatus()', () => {
    beforeEach(() => {
      process.env.CASHFREE_ENV = 'sandbox';
      process.env.CASHFREE_APP_ID = 'test_app';
      process.env.CASHFREE_SECRET = 'test_secret';
      jest.resetModules();
    });

    test('calls correct URL and returns data', async () => {
      jest.resetModules();
      const cashfree = require('../Services/PaymentGateway/cashfree');
      const mockAxios = require('axios');
      mockAxios.get = jest.fn().mockResolvedValue({
        data: { order_status: 'PAID', order_id: 'ord_1' }
      });

      const result = await cashfree.getOrderStatus('ord_1');

      expect(mockAxios.get).toHaveBeenCalled();
      const url = mockAxios.get.mock.calls[0][0];
      expect(url).toContain('ord_1');
      expect(result.order_status).toBe('PAID');
    });
  });
});
