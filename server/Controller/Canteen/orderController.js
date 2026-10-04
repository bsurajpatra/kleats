const db = require("../../Config/mysqlDb.js");
const orderMailService = require("../../Services/orderMailService");

function safeParse(val) {
  try {
    if (val == null) return null;
    if (Buffer.isBuffer(val)) return JSON.parse(val.toString("utf8"));
    if (typeof val === "string") return JSON.parse(val);
    if (typeof val === "object") return val; // already parsed
  } catch (_) {}
  return null;
}

// GET /api/Canteen/order/list?offset=0&limit=50
// Auth: Canteen JWT (verifyUserToken middleware). Uses req.payload.CanteenId
async function listOrders(req, res) {
  const payload = req.payload || {};
  const canteenId = payload.CanteenId;
  if (!canteenId) {
    return res.status(401).json({ code: -1, message: "Not authenticated (canteen)" });
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

  let conn;
  try {
    conn = await db.getConnection();
    const [rows] = await conn.query(
      `SELECT orderId, transactionId, status, canteenId, orderTime, deliveryTime,
              userId, items, orderType, parcelPrice, paymentStatus
         FROM orders
        WHERE canteenId = ?
        ORDER BY orderId DESC
        LIMIT ? OFFSET ?`,
      [canteenId, limit, offset]
    );

    const data = rows.map(r => {
      const parsedItems = safeParse(r.items);
      return {
        orderId: r.orderId,
        transactionId: r.transactionId,
        status: r.status || 'pending',
        canteenId: r.canteenId,
        orderTime: r.orderTime,
        deliveryTime: r.deliveryTime,
        userId: r.userId,
        items: parsedItems ?? r.items,
        orderType: r.orderType || 'dinein',
        parcelPrice: Number(r.parcelPrice || 0),
        paymentStatus: r.paymentStatus || 'PENDING'
      };
    });

    // total count for pagination
    const [[meta]] = await conn.query(
      'SELECT COUNT(*) AS count FROM orders WHERE canteenId = ?',
      [canteenId]
    );

    return res.json({
      code: 1,
      meta: {
        totalCount: meta.count || 0,
        offset,
        limit,
        hasMore: offset + data.length < (meta.count || 0)
      },
      orders: data
    });
  } catch (err) {
    console.error('Canteen listOrders error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

async function listPaidOrders(req, res) {
  const payload = req.payload || {};
  const canteenId = payload.CanteenId;
  if (!canteenId) return res.status(401).json({ code: -1, message: 'Not authenticated (canteen)' });

  const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

  let conn;
  try {
    conn = await db.getConnection();
    const [rows] = await conn.query(
      `SELECT orderId, transactionId, status, canteenId, orderTime, deliveryTime,
              userId, items, orderType, parcelPrice, paymentStatus
         FROM orders
        WHERE canteenId = ? AND UPPER(paymentStatus) IN ('CHARGED','PAID')
        ORDER BY orderId DESC
        LIMIT ? OFFSET ?`,
      [canteenId, limit, offset]
    );

    const data = rows.map(r => ({
      orderId: r.orderId,
      transactionId: r.transactionId,
      status: r.status || 'pending',
      canteenId: r.canteenId,
      orderTime: r.orderTime,
      deliveryTime: r.deliveryTime,
      userId: r.userId,
      items: safeParse(r.items) ?? r.items,
      orderType: r.orderType || 'dinein',
      parcelPrice: Number(r.parcelPrice || 0),
      paymentStatus: r.paymentStatus || 'PENDING'
    }));

    const [[meta]] = await conn.query(
      `SELECT COUNT(*) AS count FROM orders WHERE canteenId = ? AND UPPER(paymentStatus) IN ('CHARGED','PAID')`,
      [canteenId]
    );

    return res.json({
      code: 1,
      meta: { totalCount: meta.count || 0, offset, limit, hasMore: offset + data.length < (meta.count || 0) },
      orders: data,
    });
  } catch (err) {
    console.error('Canteen listPaidOrders error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

async function listDeliveredOrders(req, res) {
  const payload = req.payload || {};
  const canteenId = payload.CanteenId;
  if (!canteenId) return res.status(401).json({ code: -1, message: 'Not authenticated (canteen)' });

  const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 100);
  const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

  let conn;
  try {
    conn = await db.getConnection();
    const [rows] = await conn.query(
      `SELECT orderId, transactionId, status, canteenId, orderTime, deliveryTime,
              userId, items, orderType, parcelPrice, paymentStatus
         FROM orders
        WHERE canteenId = ? AND LOWER(status) = 'delivered' AND UPPER(paymentStatus) = 'DELIVERED'
        ORDER BY orderId DESC
        LIMIT ? OFFSET ?`,
      [canteenId, limit, offset]
    );

    const data = rows.map(r => ({
      orderId: r.orderId,
      transactionId: r.transactionId,
      status: r.status || 'pending',
      canteenId: r.canteenId,
      orderTime: r.orderTime,
      deliveryTime: r.deliveryTime,
      userId: r.userId,
      items: safeParse(r.items) ?? r.items,
      orderType: r.orderType || 'dinein',
      parcelPrice: Number(r.parcelPrice || 0),
      paymentStatus: r.paymentStatus || 'PENDING'
    }));

    const [[meta]] = await conn.query(
      `SELECT COUNT(*) AS count FROM orders WHERE canteenId = ? AND LOWER(status) = 'delivered' AND UPPER(paymentStatus) = 'DELIVERED'`,
      [canteenId]
    );

    return res.json({
      code: 1,
      meta: { totalCount: meta.count || 0, offset, limit, hasMore: offset + data.length < (meta.count || 0) },
      orders: data,
    });
  } catch (err) {
    console.error('Canteen listDeliveredOrders error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

// PATCH /api/Canteen/order/:transactionId/status or /api/Canteen/order/:orderId/status { status, paymentStatus }
// Accepts orderId, transactionId, status, paymentStatus and synchronizes both fields
async function updateOrderStatus(req, res) {
  const payload = req.payload || {};
  const canteenId = payload.CanteenId;
  if (!canteenId) return res.status(401).json({ code: -1, message: 'Not authenticated (canteen)' });

  const rawId = (
    req.params.transactionId ||
    req.params.orderId ||
    req.params.id ||
    req.body?.orderId ||
    req.body?.transactionId ||
    req.body?.id ||
    ''
  ).toString().trim();

  const statusRaw = (
    req.body?.status ||
    req.body?.paymentStatus ||
    req.body?.newStatus ||
    req.body?.action ||
    req.query?.status ||
    req.query?.paymentStatus ||
    ''
  ).toString().trim();

  if (!rawId) {
    return res.status(400).json({ code: 0, message: 'Missing order identifier (orderId or transactionId)' });
  }
  if (!statusRaw) {
    return res.status(400).json({ code: 0, message: 'Missing status or paymentStatus' });
  }

  // Parse numeric orderId vs transaction string
  let parsedNumericId = null;
  const strippedId = rawId.replace(/^ORD-?/i, '');
  if (/^\d+$/.test(strippedId)) {
    parsedNumericId = parseInt(strippedId, 10);
  }

  const sLower = statusRaw.toLowerCase();
  let targetStatus = 'order_confirmed';
  let targetPaymentStatus = 'CHARGED';

  if (sLower.includes('deliv') || sLower.includes('complet') || sLower === 'done') {
    targetStatus = 'Completed';
    targetPaymentStatus = 'DELIVERED';
  } else if (
    sLower.includes('reject') ||
    sLower.includes('cancel') ||
    sLower.includes('refun') ||
    sLower === 'failed'
  ) {
    targetStatus = 'Cancelled';
    targetPaymentStatus = 'REFUNDED';
  } else if (sLower.includes('ready')) {
    targetStatus = 'Ready';
    targetPaymentStatus = 'CHARGED';
  } else if (sLower.includes('prep') || sLower.includes('cook') || sLower.includes('progress')) {
    targetStatus = 'Preparing';
    targetPaymentStatus = 'CHARGED';
  } else if (sLower.includes('paid') || sLower.includes('charge')) {
    targetStatus = 'order_confirmed';
    targetPaymentStatus = 'CHARGED';
  } else {
    targetStatus = statusRaw;
    targetPaymentStatus = statusRaw.toUpperCase();
  }

  let conn;
  try {
    conn = await db.getConnection();
    const [rows] = await conn.query(
      `SELECT orderId, userId, status, deliveryTime, transactionId, paymentStatus
         FROM orders
        WHERE canteenId = ? AND (transactionId = ? OR orderId = ?)
        LIMIT 1`,
      [canteenId, rawId, parsedNumericId ?? -1]
    );

    if (!rows.length) {
      return res.status(404).json({ code: 0, message: 'Order not found for this canteen' });
    }
    const order = rows[0];

    // Update both status and paymentStatus
    await conn.query(
      `UPDATE orders
          SET status = ?,
              paymentStatus = ?
        WHERE orderId = ? AND canteenId = ?`,
      [targetStatus, targetPaymentStatus, order.orderId, canteenId]
    );

    // Send customer delivery confirmation email
    if (targetPaymentStatus === 'DELIVERED' || String(targetStatus).toLowerCase() === 'completed' || String(targetStatus).toLowerCase() === 'delivered') {
      orderMailService.sendOrderDeliveredEmail(order.orderId).catch(err => {
        console.error('[Mail] Failed to send order delivered email from canteen update:', err.message);
      });
    }

    return res.json({
      code: 1,
      message: 'Order status updated successfully',
      orderId: order.orderId,
      transactionId: order.transactionId,
      status: targetStatus,
      paymentStatus: targetPaymentStatus
    });
  } catch (err) {
    console.error('Canteen updateOrderStatus error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

module.exports = {
  listOrders,
  listPaidOrders,
  listDeliveredOrders,
  updateOrderStatus
};

