const nodemailer = require('nodemailer');
const db = require('../Config/mysqlDb');
const itemRepo = require('./itemsServices/itemsCRUD');

const MAIL = process.env.NODE_MAIL;
const PASSWORD = process.env.NODE_PASSWORD;
const HOST = process.env.NODE_HOST || 'smtp.gmail.com';
const PORT = Number(process.env.NODE_PORT) || 587;
const CLIENT_BASE_URL = process.env.CLIENT_BASE_URL || process.env.CASHFREE_RETURN_BASE_URL || 'http://localhost:3000';

// Reusable transporter
let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: HOST,
      port: PORT,
      secure: PORT === 465,
      auth: {
        user: MAIL,
        pass: PASSWORD
      },
      tls: {
        rejectUnauthorized: false
      }
    });
  }
  return transporter;
}

// In-memory sets to guarantee notification idempotency
const placedNotified = new Set();
const deliveredNotified = new Set();

function safeParseJSON(val) {
  try {
    if (val == null) return null;
    if (Buffer.isBuffer(val)) return JSON.parse(val.toString('utf8'));
    if (typeof val === 'string') {
      const s = val.trim();
      if (s.startsWith('{') || s.startsWith('[')) return JSON.parse(s);
      return null;
    }
    if (typeof val === 'object') return val;
  } catch (_) {}
  return null;
}

function formatDate(dateInput) {
  try {
    if (!dateInput) return '—';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch (_) {
    return String(dateInput);
  }
}

// Fetch complete hydrated order data
async function fetchHydratedOrder(orderIdentifier) {
  let conn;
  try {
    conn = await db.getConnection();
    const isNum = /^\d+$/.test(String(orderIdentifier).trim());
    const [rows] = await conn.query(
      `SELECT o.*, u.name as userName, u.email as userEmail, u.phoneNo as userPhone
       FROM orders o
       LEFT JOIN users u ON o.userId = u.userId
       WHERE ${isNum ? 'o.orderId = ? OR o.transactionId = ?' : 'o.transactionId = ?'}
       LIMIT 1`,
      isNum ? [Number(orderIdentifier), String(orderIdentifier)] : [String(orderIdentifier)]
    );

    if (!rows.length) return null;
    const order = rows[0];

    // Canteen Name
    let canteenName = `Canteen ${order.canteenId}`;
    try {
      const canteenData = await itemRepo.getCanteenDataById(order.canteenId);
      if (canteenData && canteenData.CanteenName) {
        canteenName = canteenData.CanteenName;
      } else {
        const [crows] = await conn.query('SELECT CanteenName FROM canteen WHERE CanteenId = ?', [order.canteenId]);
        if (crows.length && crows[0].CanteenName) canteenName = crows[0].CanteenName;
      }
    } catch (_) {}

    // Items hydration
    const rawItems = safeParseJSON(order.items) || [];
    const hydratedItems = [];
    let itemsTotal = 0;
    let totalQty = 0;

    for (const it of rawItems) {
      const id = it.itemId || it.ItemId;
      const qty = Number(it.quantity || it.qty || 1);
      let name = `Item ${id}`;
      let price = Number(it.price || it.Price || 0);

      try {
        const itemObj = await itemRepo.getItemById(id);
        if (itemObj) {
          name = itemObj.ItemName || name;
          if (!price) price = Number(itemObj.Price || 0);
        }
      } catch (_) {}

      const lineTotal = price * qty;
      itemsTotal += lineTotal;
      totalQty += qty;

      hydratedItems.push({
        id,
        name,
        qty,
        price,
        lineTotal
      });
    }

    const type = String(order.orderType || 'dinein').toLowerCase();
    const PACKING_CHARGE_PER_ITEM = Number(process.env.PACKING_CHARGE_PER_ITEM || 10);
    const parsedParcel = Number(order.parcelPrice || 0);
    const packingCharge = type === 'pickup' ? (parsedParcel > 0 ? parsedParcel : (PACKING_CHARGE_PER_ITEM * totalQty)) : 0;
    const couponsArr = safeParseJSON(order.coupons) || [];
    const hasGLUG = couponsArr.includes('GLUG');
    const hasFREECANE = couponsArr.includes('FREECANE');
    const baseSubtotal = Number(itemsTotal) + Number(packingCharge);
    const platformFee = hasGLUG ? 0 : Math.ceil(baseSubtotal * 0.03);
    const grandTotal = Math.round((baseSubtotal + platformFee) * 100) / 100;

    return {
      orderId: order.orderId,
      transactionId: order.transactionId,
      userId: order.userId,
      customerName: order.userName || 'Valued Customer',
      customerEmail: order.userEmail,
      canteenId: order.canteenId,
      canteenName,
      orderType: type === 'pickup' ? 'Takeaway / Pickup' : 'Dine-in',
      orderTime: formatDate(order.orderTime),
      deliveryTime: formatDate(order.deliveryTime || order.orderTime),
      items: hydratedItems,
      itemsTotal,
      packingCharge,
      platformFee,
      coupons: couponsArr,
      hasFREECANE,
      grandTotal,
      status: order.status,
      paymentStatus: order.paymentStatus
    };
  } finally {
    if (conn) conn.release();
  }
}

// -------------------------------------------------------------
// HTML Email Templates (Strictly Following Client Red/White Theme)
// -------------------------------------------------------------

function generateOrderPlacedHTML(order) {
  const itemsHtml = order.items.map(it => `
    <tr>
      <td style="padding: 12px 0; border-bottom: 1px solid #F1F5F9; color: #1E293B; font-size: 14px;">
        <span style="font-weight: 600;">${it.name}</span>
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #F1F5F9; color: #64748B; font-size: 14px; text-align: center;">
        × ${it.qty}
      </td>
      <td style="padding: 12px 0; border-bottom: 1px solid #F1F5F9; color: #0F172A; font-weight: 600; font-size: 14px; text-align: right;">
        ₹${it.lineTotal}
      </td>
    </tr>
  `).join('');

  const freecaneHtml = order.hasFREECANE ? `
    <tr>
      <td style="padding: 10px 0; border-bottom: 1px solid #F1F5F9; color: #16A34A; font-size: 13px;" colspan="2">
        🎁 Sugarcane Juice (Coupon FREECANE)
      </td>
      <td style="padding: 10px 0; border-bottom: 1px solid #F1F5F9; color: #16A34A; font-weight: 600; font-size: 13px; text-align: right;">
        FREE
      </td>
    </tr>
  ` : '';

  const orderUrl = `${CLIENT_BASE_URL.replace(/\/$/, '')}/orders`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Order Confirmation - KL Eats</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);">
          
          <!-- Header Banner (KL Eats Red Theme) -->
          <tr>
            <td style="background: linear-gradient(135deg, #DC2626 0%, #B91C1C 100%); padding: 32px 24px; text-align: center;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #FFFFFF; color: #DC2626; font-size: 20px; font-weight: 900; letter-spacing: -0.5px; padding: 8px 18px; border-radius: 10px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.12);">
                      KL Eats
                    </div>
                    <h1 style="margin: 0; color: #FFFFFF; font-size: 22px; font-weight: 700; letter-spacing: -0.3px;">
                      Order Placed Successfully!
                    </h1>
                    <p style="margin: 6px 0 0; color: #FEE2E2; font-size: 14px;">
                      Your order has been confirmed by ${order.canteenName}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status Pill -->
          <tr>
            <td style="padding: 24px 32px 16px; text-align: center;">
              <div style="display: inline-block; background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 9999px; padding: 6px 16px; font-size: 13px; font-weight: 600; color: #DC2626;">
                ● Order Confirmed
              </div>
              <p style="margin: 16px 0 0; color: #334155; font-size: 15px;">
                Hi <strong>${order.customerName}</strong>, we've received your order and the canteen has started preparation.
              </p>
            </td>
          </tr>

          <!-- Order Overview Info Box -->
          <tr>
            <td style="padding: 8px 32px 20px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; border-radius: 12px; border: 1px solid #E2E8F0; padding: 16px;">
                <tr>
                  <td width="50%" style="padding: 6px 12px;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Order ID</span>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; font-family: monospace; margin-top: 2px;">#${order.orderId}</div>
                  </td>
                  <td width="50%" style="padding: 6px 12px;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Canteen</span>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 2px;">${order.canteenName}</div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding: 6px 12px; border-top: 1px solid #EDF2F7;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Order Type</span>
                    <div style="font-size: 14px; font-weight: 600; color: #0F172A; margin-top: 2px;">${order.orderType}</div>
                  </td>
                  <td width="50%" style="padding: 6px 12px; border-top: 1px solid #EDF2F7;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Time</span>
                    <div style="font-size: 14px; font-weight: 600; color: #0F172A; margin-top: 2px;">${order.deliveryTime}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Items Breakdown -->
          <tr>
            <td style="padding: 0 32px 16px;">
              <h3 style="margin: 0 0 12px; font-size: 15px; font-weight: 700; color: #0F172A; text-transform: uppercase; letter-spacing: 0.5px;">
                Items Ordered
              </h3>
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                ${itemsHtml}
                ${freecaneHtml}
              </table>
            </td>
          </tr>

          <!-- Price Summary -->
          <tr>
            <td style="padding: 0 32px 24px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-top: 2px dashed #E2E8F0; padding-top: 16px;">
                <tr>
                  <td style="color: #64748B; font-size: 14px; padding: 4px 0;">Items Subtotal</td>
                  <td style="color: #0F172A; font-size: 14px; text-align: right; font-weight: 600;">₹${order.itemsTotal}</td>
                </tr>
                ${order.packingCharge > 0 ? `
                <tr>
                  <td style="color: #64748B; font-size: 14px; padding: 4px 0;">Packaging / Parcel</td>
                  <td style="color: #0F172A; font-size: 14px; text-align: right; font-weight: 600;">₹${order.packingCharge}</td>
                </tr>` : ''}
                <tr>
                  <td style="color: #64748B; font-size: 14px; padding: 4px 0;">Platform Fee</td>
                  <td style="color: #0F172A; font-size: 14px; text-align: right; font-weight: 600;">₹${order.platformFee}</td>
                </tr>
                <tr>
                  <td style="color: #0F172A; font-size: 16px; font-weight: 700; padding: 12px 0 4px; border-top: 1px solid #E2E8F0;">
                    Grand Total Paid
                  </td>
                  <td style="color: #DC2626; font-size: 18px; font-weight: 800; text-align: right; padding: 12px 0 4px; border-top: 1px solid #E2E8F0;">
                    ₹${order.grandTotal}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Action Button -->
          <tr>
            <td style="padding: 0 32px 32px; text-align: center;">
              <a href="${orderUrl}" target="_blank" style="display: inline-block; background-color: #DC2626; color: #FFFFFF; font-size: 15px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 10px; box-shadow: 0 4px 10px rgba(220, 38, 38, 0.25);">
                Track Your Order
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px; text-align: center;">
              <p style="margin: 0; color: #64748B; font-size: 12px; line-height: 1.6;">
                Thank you for using <strong>KL Eats</strong> • Campus Dining, Simplified<br>
                KL Deemed to be University, Vaddeswaram, Andhra Pradesh<br>
                Need help? Contact support through the canteen counter or portal.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

function generateOrderDeliveredHTML(order) {
  const itemsSummary = order.items.map(it => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; color: #1E293B; font-size: 14px;">
        ${it.name} <span style="color: #64748B; font-size: 12px;">(×${it.qty})</span>
      </td>
      <td style="padding: 8px 0; border-bottom: 1px solid #F1F5F9; color: #0F172A; font-weight: 600; font-size: 14px; text-align: right;">
        ₹${it.lineTotal}
      </td>
    </tr>
  `).join('');

  const orderUrl = `${CLIENT_BASE_URL.replace(/\/$/, '')}/orders`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Order Delivered - KL Eats</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);">
          
          <!-- Header Banner (Success Green Accent on Top with KL Eats Branding) -->
          <tr>
            <td style="background: linear-gradient(135deg, #15803D 0%, #16A34A 100%); padding: 32px 24px; text-align: center;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #FFFFFF; color: #DC2626; font-size: 20px; font-weight: 900; letter-spacing: -0.5px; padding: 8px 18px; border-radius: 10px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.12);">
                      KL Eats
                    </div>
                    <h1 style="margin: 0; color: #FFFFFF; font-size: 22px; font-weight: 700; letter-spacing: -0.3px;">
                      Order Delivered!
                    </h1>
                    <p style="margin: 6px 0 0; color: #DCFCE7; font-size: 14px;">
                      Your food has arrived — Bon Appétit!
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status Pill -->
          <tr>
            <td style="padding: 24px 32px 16px; text-align: center;">
              <div style="display: inline-block; background-color: #DCFCE7; border: 1px solid #86EFAC; border-radius: 9999px; padding: 6px 16px; font-size: 13px; font-weight: 700; color: #15803D;">
                ✓ Delivered Successfully
              </div>
              <p style="margin: 16px 0 0; color: #334155; font-size: 15px; line-height: 1.5;">
                Hi <strong>${order.customerName}</strong>, your order <strong>#${order.orderId}</strong> from <strong>${order.canteenName}</strong> has been completed.
              </p>
            </td>
          </tr>

          <!-- Summary Box -->
          <tr>
            <td style="padding: 8px 32px 20px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; border-radius: 12px; border: 1px solid #E2E8F0; padding: 16px;">
                <tr>
                  <td width="50%" style="padding: 6px 12px;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Order ID</span>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; font-family: monospace; margin-top: 2px;">#${order.orderId}</div>
                  </td>
                  <td width="50%" style="padding: 6px 12px;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Canteen</span>
                    <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 2px;">${order.canteenName}</div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding: 6px 12px; border-top: 1px solid #EDF2F7;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Total Paid</span>
                    <div style="font-size: 14px; font-weight: 700; color: #DC2626; margin-top: 2px;">₹${order.grandTotal}</div>
                  </td>
                  <td width="50%" style="padding: 6px 12px; border-top: 1px solid #EDF2F7;">
                    <span style="font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; letter-spacing: 0.5px;">Order Type</span>
                    <div style="font-size: 14px; font-weight: 600; color: #0F172A; margin-top: 2px;">${order.orderType}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Items Recap -->
          <tr>
            <td style="padding: 0 32px 24px;">
              <h3 style="margin: 0 0 10px; font-size: 14px; font-weight: 700; color: #0F172A; text-transform: uppercase; letter-spacing: 0.5px;">
                Summary of Items
              </h3>
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                ${itemsSummary}
              </table>
            </td>
          </tr>

          <!-- Action Button -->
          <tr>
            <td style="padding: 0 32px 32px; text-align: center;">
              <a href="${orderUrl}" target="_blank" style="display: inline-block; background-color: #DC2626; color: #FFFFFF; font-size: 15px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 10px; box-shadow: 0 4px 10px rgba(220, 38, 38, 0.25);">
                View Order History
              </a>
            </td>
          </tr>

          <!-- Feedback & Support Footer -->
          <tr>
            <td style="background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px; text-align: center;">
              <p style="margin: 0; color: #64748B; font-size: 12px; line-height: 1.6;">
                Enjoyed your meal? Share your feedback with the canteen!<br>
                <strong>KL Eats</strong> • Campus Dining, Simplified<br>
                KL Deemed to be University, Vaddeswaram, Andhra Pradesh
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

// -------------------------------------------------------------
// Dispatch Functions with Error Handling & Idempotency
// -------------------------------------------------------------

async function sendOrderPlacedEmail(orderIdentifier) {
  try {
    const key = String(orderIdentifier);
    if (placedNotified.has(key)) {
      console.log(`[Mail] Order placed email already sent for: ${key}`);
      return { skipped: true, reason: 'Already notified' };
    }

    const order = await fetchHydratedOrder(orderIdentifier);
    if (!order) {
      console.warn(`[Mail] Order not found for placed notification: ${orderIdentifier}`);
      return { skipped: true, reason: 'Order not found' };
    }

    if (!order.customerEmail) {
      console.warn(`[Mail] User email missing for order #${order.orderId}`);
      return { skipped: true, reason: 'No email' };
    }

    const tp = getTransporter();
    const mailOptions = {
      from: {
        name: 'KL Eats',
        address: MAIL
      },
      to: order.customerEmail,
      subject: `Order Confirmed: #${order.orderId} at ${order.canteenName} | KL Eats`,
      html: generateOrderPlacedHTML(order)
    };

    const info = await tp.sendMail(mailOptions);
    placedNotified.add(key);
    placedNotified.add(String(order.orderId));
    placedNotified.add(String(order.transactionId));

    console.log(`[Mail] Order placed email sent to ${order.customerEmail} (Order #${order.orderId}, MessageID: ${info.messageId})`);
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Mail] Failed to send order placed email for ${orderIdentifier}:`, err.message);
    return { ok: false, error: err.message };
  }
}

async function sendOrderDeliveredEmail(orderIdentifier) {
  try {
    const key = String(orderIdentifier);
    if (deliveredNotified.has(key)) {
      console.log(`[Mail] Order delivered email already sent for: ${key}`);
      return { skipped: true, reason: 'Already notified' };
    }

    const order = await fetchHydratedOrder(orderIdentifier);
    if (!order) {
      console.warn(`[Mail] Order not found for delivered notification: ${orderIdentifier}`);
      return { skipped: true, reason: 'Order not found' };
    }

    if (!order.customerEmail) {
      console.warn(`[Mail] User email missing for order #${order.orderId}`);
      return { skipped: true, reason: 'No email' };
    }

    const tp = getTransporter();
    const mailOptions = {
      from: {
        name: 'KL Eats',
        address: MAIL
      },
      to: order.customerEmail,
      subject: `Order Delivered: #${order.orderId} from ${order.canteenName} | KL Eats`,
      html: generateOrderDeliveredHTML(order)
    };

    const info = await tp.sendMail(mailOptions);
    deliveredNotified.add(key);
    deliveredNotified.add(String(order.orderId));
    deliveredNotified.add(String(order.transactionId));

    console.log(`[Mail] Order delivered email sent to ${order.customerEmail} (Order #${order.orderId}, MessageID: ${info.messageId})`);
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Mail] Failed to send order delivered email for ${orderIdentifier}:`, err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = {
  sendOrderPlacedEmail,
  sendOrderDeliveredEmail,
  fetchHydratedOrder
};
