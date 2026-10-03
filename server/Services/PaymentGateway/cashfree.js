const axios = require('axios');

// Simple Cashfree service abstraction
// Env vars expected:
//  - CASHFREE_ENV: sandbox|production (default sandbox)
//  - CASHFREE_APP_ID
//  - CASHFREE_SECRET
//  - CASHFREE_API_VERSION (default: 2023-08-01)

function getEnv() {
  return (process.env.CASHFREE_ENV || 'sandbox').toLowerCase();
}

function getBaseUrl() {
  return getEnv() === 'production' ? 'https://api.cashfree.com' : 'https://sandbox.cashfree.com';
}

function authHeaders() {
  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET;
  const apiVersion = process.env.CASHFREE_API_VERSION || '2022-09-01';

  if (!appId || !secret) {
    throw new Error('Cashfree credentials missing: set CASHFREE_APP_ID and CASHFREE_SECRET');
  }
  return {
    'x-client-id': appId,
    'x-client-secret': secret,
    'x-api-version': apiVersion,
    'Content-Type': 'application/json'
  };
}

async function createOrder({ orderId, amount, currency = 'INR', userId, returnUrl, notifyUrl, canteenId, customerPhone, customerEmail, customerName }) {
  const url = `${getBaseUrl()}/pg/orders`;
  const cleanPhone = String(customerPhone || '9999999999').replace(/[^0-9]/g, '').slice(-10) || '9999999999';

  const payload = {
    order_id: String(orderId),
    order_amount: Number(amount),
    order_currency: currency,
    customer_details: {
      customer_id: String(userId || 'guest'),
      customer_phone: cleanPhone,
      ...(customerEmail ? { customer_email: String(customerEmail) } : {}),
      ...(customerName ? { customer_name: String(customerName) } : {}),
    },
    order_meta: {
      return_url: returnUrl,
      notify_url: notifyUrl,
      udf1: String(canteenId || ''),
      udf2: String(userId || '')
    }
  };

  const { data } = await axios.post(url, payload, { headers: authHeaders() });
  const paymentLink = data?.payment_link || null;
  const paymentSessionId = data?.payment_session_id || null;

  return {
    paymentSessionId,
    payment_session_id: paymentSessionId,
    paymentLink,
    raw: data
  };
}

async function getOrderStatus(orderId) {
  const url = `${getBaseUrl()}/pg/orders/${encodeURIComponent(orderId)}`;
  const { data } = await axios.get(url, { headers: authHeaders() });
  return data; // includes order_status and payments if any
}

module.exports = {
  createOrder,
  getOrderStatus,
};
