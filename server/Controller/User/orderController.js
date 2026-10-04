const db = require("../../Config/mysqlDb.js");
const crypto = require('crypto');
const cashfree = require('../../Services/PaymentGateway/cashfree');
const { getRawCart, clearRawCart } = require('./cartController');
const { json } = require("body-parser");

const itemRepo=require('../../Services/itemsServices/itemsCRUD.js');
const telegram = require('../../Services/telegram');
const orderMailService = require('../../Services/orderMailService');

// FREECANE eligible categories (case-insensitive)
const FREECANE_ELIGIBLE_CATEGORIES = new Set([
    'Starters', 'FriedRice', 'Pizza', 'Burgers', 'Lunch'
].map(s => String(s).toLowerCase()));

// Coupon utils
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
    return {
        hasGLUG: list.includes('GLUG'),
        hasFREECANE: list.includes('FREECANE'),
        list
    };
}

// Order type + time utils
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
        // patterns: 'HH:mm', 'YYYY-MM-DD HH:mm:ss'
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
                return str; // fallback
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

async function ensureOrderColumnExists(conn, column, typeDDL) {
    try {
        const [rows] = await conn.query(`SHOW COLUMNS FROM orders LIKE ?`, [column]);
        if (rows && rows.length > 0) return true;
        // Prefer TEXT for compatibility across MySQL versions
        await conn.query(`ALTER TABLE orders ADD COLUMN \`${column}\` ${typeDDL}`);
        return true;
    } catch (e) {
        // Don't block order flow if we cannot alter table; will fallback to not storing coupons
        console.warn(`Unable to ensure column ${column} on orders:`, e.message);
        return false;
    }
}

function formatTelegramMessage({ orderId, name = '', type = '', time = '', itemsText = '', packingCharge = 0, total = '—' }) {
    const lines = [];
    lines.push('🧾 <b>New Order</b>');
    lines.push('');
    if (name) lines.push(`👤 Customer: <b>${name}</b>`);
    lines.push(`🆔 Order: <code>${orderId}</code>`);
    if (type) lines.push(`🧺 Type: <b>${type}</b>`);
    if (time) lines.push(`🕒 Time: <b>${time}</b>`);
    lines.push('');
    lines.push('<b>Items:</b>');
    lines.push(itemsText || '—');
    lines.push('');
    if (Number(packingCharge) > 0) {
        lines.push(`📦 Packaging: <b>₹${Number(packingCharge)}</b>`);
    }
    lines.push(`💰 Total: <b>₹${total}</b>`);
    return lines.join('\n');
}

async function buildItemsSummary(itemsArray = []) {
    // itemsArray is expected to be [{ itemId, quantity, price }] from orders.items
    const lines = [];
    let total = 0;
    for (const it of itemsArray) {
        const id = it.itemId || it.ItemId;
        const qty = Number(it.quantity || it.qty || 1);
        let name = `Item ${id}`;
        let unitPrice = 0;
        try {
            const itemObj = await itemRepo.getItemById(id);
            if (itemObj) {
                name = itemObj.ItemName || name;
                unitPrice = Number(itemObj.Price || 0);
            }
        } catch (_) {
            // ignore lookup errors
        }
        // Prioritize order snapshot price if recorded
        if (it.price !== undefined || it.Price !== undefined) {
            unitPrice = Number(it.price !== undefined ? it.price : it.Price);
        }
        const lineTotal = unitPrice * qty;
        total += lineTotal;
        lines.push(`- ${qty} x ${name} — ₹${lineTotal}`);
    }
    return { itemsText: lines.join('\n'), total };
}

function computeTotalsFromList(itemsArray = [], { orderType = 'dinein', parcelPrice = 0, coupons = [], fallbackItemsTotal = 0 } = {}) {
    // Compute using stored price in items list to match charged amount
    const type = normalizeOrderType(orderType);
    let itemsTotal = 0;
    let totalQty = 0;
    for (const it of itemsArray) {
        const qty = Number(it.quantity || it.qty || 1);
        const price = Number(it.price !== undefined ? it.price : (it.Price !== undefined ? it.Price : 0));
        itemsTotal += price * qty;
        totalQty += qty;
    }
    if (itemsTotal === 0 && fallbackItemsTotal > 0) {
        itemsTotal = fallbackItemsTotal;
    }
    const PACKING_CHARGE_PER_ITEM = Number(process.env.PACKING_CHARGE_PER_ITEM || 10);
    const parsedParcel = Number(parcelPrice || 0);
    const packingCharge = (type === 'pickup') ? (parsedParcel > 0 ? parsedParcel : (PACKING_CHARGE_PER_ITEM * totalQty)) : 0;
    const { hasGLUG, hasFREECANE } = getCouponEffects(coupons);
    const baseSubtotal = Number(itemsTotal) + Number(packingCharge);
    const platformFee = hasGLUG ? 0 : Math.ceil(baseSubtotal * 0.03);
    const freeCaneCount = hasFREECANE ? totalQty : 0;
    const grandTotal = Math.round((baseSubtotal + platformFee) * 100) / 100;
    return { 
        itemsTotal: Math.round(itemsTotal * 100) / 100, 
        totalQty, 
        packingCharge: Math.round(packingCharge * 100) / 100, 
        canteenTotal: Math.round(baseSubtotal * 100) / 100,
        baseSubtotal: Math.round(baseSubtotal * 100) / 100,
        platformFee, 
        grandTotal, 
        freeCaneCount, 
        hasGLUG, 
        hasFREECANE 
    };
}

// Compute FREECANE eligible count by hydrating items and checking category membership
async function countEligibleFreeCane(itemsArray = []) {
    try {
        let count = 0;
        for (const it of itemsArray) {
            const id = it.itemId || it.ItemId;
            const qty = Number(it.quantity || it.qty || 1);
            if (!id || qty <= 0) continue;
            try {
                const itemObj = await itemRepo.getItemById(id);
                const cat = String(itemObj?.category || '').toLowerCase();
                if (FREECANE_ELIGIBLE_CATEGORIES.has(cat)) {
                    count += qty;
                }
            } catch (_) {}
        }
        return count;
    } catch { return 0; }
}

// https://smartgateway.hdfcbank.com/docs/#products

// const tree={
//   id: 'evt_V2_108662b2af7b416295a314d5b802c8a0',
//   date_created: '2025-08-11T18:52:22Z',
//   content: {
//     order: {
//       udf4: '',
//       resp_category: null,
//       emi_details: [Object],
//       txn_detail: [Object],
//       maximum_eligible_refund_amount: 240,
//       udf8: '',
//       udf3: '',
//       udf6: '',
//       offers: [],
//       bank_error_code: '',
//       status: 'CHARGED',
//       order_expiry: '2025-08-11T19:06:54Z',
//       bank_error_message: '',
//       id: 'ordeh_d5959b76a8454781b2af05f6e16230e4',
//       return_url: 'http://localhost:5000/api/User/order/handlePaymentResponse',
//       last_updated: '2025-08-11T18:52:22Z',
//       txn_uuid: 'mozaxxgwBTrzai9pBR3',
//       gateway_id: 23,
//       conflicted: false,
//       metadata: [Object],
//       currency: 'INR',
//       date_created: '2025-08-11T18:51:54Z',
//       resp_message: null,
//       udf2: '',
//       payment_links: [Object],
//       customer_email: null,
//       customer_phone: '9999999999',
//       udf5: '',
//       status_id: 21,
//       merchant_id: 'SG3036',
//       resp_code: null,
//       udf9: '',
//       amount: 240,
//       gateway_reference_id: null,
//       refunded: false,
//       auth_type: 'THREE_DS',
//       order_id: 'TAq2f-iQOe-1-oX37ee',
//       payment_method: 'NB_SBI',
//       udf7: '',
//       additional_info: {},
//       udf10: '',
//       payment_gateway_response: [Object],
//       effective_amount: 240,
//       txn_id: 'SG3036-TAq2f-iQOe-1-oX37ee-1',
//       product_id: '',
//       customer_id: 'user-id:1',
//       payment_method_type: 'NB',
//       amount_refunded: 0,
//       udf1: ''
//     }
//   },
//   event_name: 'ORDER_SUCCEEDED'
// }
// const {sendOrder} = require("../../Services/whatsapp.js");


//const conn = await db.getConnection();
//const [admins] = await conn.query(
//    "SELECT whatsapp_Number FROM CanteenAdmins WHERE canteen_id = ?",
//    [order.canteen_id]
//);

//conn.release();
// const testAdminNumber = "918055221419";
// await sendOrder([testAdminNumber],{
//     name: order.user_name,
//     rollNo: order.user_rollNo,
//     orderId: order.id,
//     items: order.items.map(item => `${item.qty} ${item.name}`).join(","),
//     total: order.total,
//     time: order.preferred_time,
//     type: order.type,
// });



function generateCode(n) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < n; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

function makeError(message) {
    return message || 'Something went wrong'
}

function safeParseJSON(val) {
    try {
        if (val == null) return null;
        if (Buffer.isBuffer(val)) return JSON.parse(val.toString('utf8'));
        if (typeof val === 'string') {
            const s = val.trim();
            if (s.startsWith('{') || s.startsWith('[')) return JSON.parse(s);
            if (s === '[object Object]') return null;
            return null;
        }
        if (typeof val === 'object') return val;
        return null;
    } catch {
        return null;
    }
}

async function placeOrder(req, res) {
    const userId = req.payload.userId;
    const orderType = normalizeOrderType(req.body.orderType || 'dinein');
    const deliveryTime = req.body.deliveryTime;
    const coupons = sanitizeCoupons(req.body.coupons);
    if (!deliveryTime) {
        return res.status(400).json({ code: 0, message: "Delivery time is required." });
    }
    //console.log(userId);

    let conn;
    // This will store the per-item service/parcel charge in the DB
    let parcelPrice = 0;


    try {
        const userCart = getRawCart(userId);

        if (!userCart || !userCart.cart || userCart.cart.length === 0) {
            return res.status(404).json({ code: 0, message: "Cart is empty." });
        }

        const [deliveryHour, deliveryMinute] = deliveryTime.split(":").map(Number);
        const deliveryTotalMins = deliveryHour * 60 + deliveryMinute;

        const itemsData = await Promise.all(
            userCart.cart.map(cartItem => itemRepo.getItemById(cartItem.itemId))
        );

        const cart = [];
        let isAvalable = true;

        for (let i = 0; i < itemsData.length; i++) {
            const item = itemsData[i];
            const cartItem = userCart.cart[i];

            if (!item) continue;

            const { ava, startTime, endTime } = item;
            item.code = 1;

            if (!ava) {
                item.code = -1;
                item.message = `Item ID ${cartItem.itemId} is currently unavailable.`;
                isAvalable = false;
            }

            if (startTime && endTime) {
                const [startHour, startMinute] = startTime.split(":").map(Number);
                const [endHour, endMinute] = endTime.split(":").map(Number);

                const startTotalMins = startHour * 60 + startMinute;
                const endTotalMins = endHour * 60 + endMinute;

                if (deliveryTotalMins < startTotalMins || deliveryTotalMins > endTotalMins) {
                    item.code = 0;
                    item.message = `Item ID ${cartItem.itemId} is only available from ${startTime} to ${endTime}.`;
                    isAvalable = false;
                }
            }

            item.quantity = cartItem.quantity || 1;

            cart.push(item);
        }

        if (!isAvalable) {
            return res.json({ code: 0, message: 'Some items are unavailable or not within the allowed time.', cart: cart });
        }

        //console.log("Cart Items:", JSON.stringify(cart, null, 2));

    // Base items total (sum of item price * quantity for available items)
    const itemsTotal = cart.reduce((acc, item) => {
            //console.log(item,acc);
            if (item.code === 1) {
                return acc + (item.Price * Number(item.quantity));
            }
            return acc;
        }, 0);
        
    // Total quantity across all items
    const totalQuantity = cart.reduce((acc, item) => acc + Number(item.quantity || 1), 0);

    // New fee policy:
    // - Packing charge applies ONLY for pickup, per item
    // - Platform fee = ceil(3% of base subtotal) unless GLUG coupon is applied
    const PACKING_CHARGE_PER_ITEM = Number(process.env.PACKING_CHARGE_PER_ITEM || 10);
    const type = normalizeOrderType(orderType);

    const packingCharge = (type === 'pickup') ? (PACKING_CHARGE_PER_ITEM * totalQuantity) : 0;
    // base before platform fee
    const baseSubtotal = itemsTotal + packingCharge;
    const { hasGLUG } = getCouponEffects(coupons);
    const platformFee = hasGLUG ? 0 : Math.ceil(baseSubtotal * 0.03);

    // Final amount to charge (rounded to 2 decimals for gateway)
    let totalAmount = baseSubtotal + platformFee;
    totalAmount = Math.round(totalAmount * 100) / 100;

    // Persist only packing charge in parcelPrice
    parcelPrice = packingCharge;

        conn = await db.getConnection();
        await conn.beginTransaction();

        const transactionId = `T${generateCode(4)}-${generateCode(4)}-${userId}-${generateCode(6)}`;
        
        // Use env/config-based returnUrl instead of hardcoded localhost
        const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || config.PUBLIC_BASE_URL;
        if (!PUBLIC_BASE_URL) {
            throw new Error("Set PUBLIC_BASE_URL to your public backend URL");
        }
        const returnUrl = `${PUBLIC_BASE_URL.replace(/\/$/, "")}/api/User/order/handlePaymentResponse`;

        const itemsForDB = cart.map(item => ({
            itemId: item.ItemId,
            quantity: Number(item.quantity),
            price: item.Price
        }));

        // Ensure coupons column exists; store as JSON string if available
        const couponsOk = await ensureOrderColumnExists(conn, 'coupons', 'TEXT NULL');

        if (couponsOk) {
            await conn.query(
                `INSERT INTO orders 
                (transactionId, status, canteenId, deliveryTime, userId, items, orderType, parcelPrice, coupons) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    transactionId,
                    'pending',
                    userCart.canteenId,
                    `${new Date().toISOString().split("T")[0]} ${deliveryTime}:00`, // Combine current date + deliveryTime
                    userId,
                    JSON.stringify(itemsForDB),
                    orderType,
                    parcelPrice,
                    JSON.stringify(coupons)
                ]
            );
        } else {
            await conn.query(
                `INSERT INTO orders 
                (transactionId, status, canteenId, deliveryTime, userId, items, orderType, parcelPrice) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    transactionId,
                    'pending',
                    userCart.canteenId,
                    `${new Date().toISOString().split("T")[0]} ${deliveryTime}:00`, // Combine current date + deliveryTime
                    userId,
                    JSON.stringify(itemsForDB),
                    orderType,
                    parcelPrice
                ]
            );
        }



        // Cashfree payment link flow
        const returnBaseRaw = process.env.CASHFREE_RETURN_BASE_URL || process.env.FRONTEND_URL || '';
        const RETURN_BASE = (returnBaseRaw || '').replace(/\/$/, "");
        if (!RETURN_BASE) {
            await conn.rollback();
            return res.status(500).json({ code: 0, message: 'Cashfree return URL base not configured' });
        }
        const cfReturnUrl = `${RETURN_BASE}/payment/callback?order_id={order_id}`;
        const NOTIFY_BASE = (process.env.CASHFREE_NOTIFY_BASE_URL || PUBLIC_BASE_URL).replace(/\/$/, "");
        const notifyUrl = `${NOTIFY_BASE}/cashfree/webhook`;

        // Fetch customer details for Cashfree
        let customerPhone = undefined, customerEmail = undefined, customerName = undefined;
        try {
            const [userRows] = await conn.execute(
                'SELECT name, email, phoneNo FROM users WHERE userId = ? LIMIT 1',
                [userId]
            );
            if (userRows && userRows.length) {
                const u = userRows[0];
                customerPhone = u.phoneNo || undefined;
                customerEmail = u.email || undefined;
                customerName = u.name || undefined;
            }
        } catch (e) {
            console.warn('Unable to fetch user contact details for Cashfree, proceeding without:', e.message);
        }

        if (!customerPhone) {
            customerPhone = req.body.phone || req.body.phoneNo || '9999999999';
        }

        console.log('[Cashfree] Using URLs:', { returnUrl: cfReturnUrl, notifyUrl });
        const cf = await cashfree.createOrder({
            orderId: transactionId,
            amount: totalAmount,
            currency: 'INR',
            userId,
            returnUrl: cfReturnUrl,
            notifyUrl,
            canteenId: userCart.canteenId,
            customerPhone,
            customerEmail,
            customerName
        });
        const sessionResponse = {
            code: 1,
            provider: 'cashfree',
            gateway: 'cashfree',
            payment_link: cf.paymentLink,
            payment_session_id: cf.paymentSessionId,
            payment_links: cf.paymentLink ? { web: cf.paymentLink } : undefined,
            raw: cf.raw
        };

        await conn.commit();

        return res.json(sessionResponse);


    } catch (err) {
        console.log(err);
        if (conn) await conn.rollback();
        return res.json({ code: -1, message: 'Internal Server error.' });
    } finally {
        if (conn) conn.release();
    }
}

async function cashfreeWebhook(req, res) {
    let conn;
    try {
        // Obtain raw body in a robust way: Buffer (preferred), string, or reconstruct from object
        let rawBuf = null;
        let reconstructed = false;
        if (Buffer.isBuffer(req.body)) {
            rawBuf = req.body;
        } else if (typeof req.body === 'string') {
            rawBuf = Buffer.from(req.body, 'utf8');
        } else if (req.rawBody && Buffer.isBuffer(req.rawBody)) {
            rawBuf = req.rawBody;
        } else {
            // Fallback (signature may not match when reconstructing)
            rawBuf = Buffer.from(JSON.stringify(req.body || {}), 'utf8');
            reconstructed = true;
        }

    const signature = req.headers['x-webhook-signature'] || req.headers['x-cf-signature'];
    const timestamp = req.headers['x-webhook-timestamp'] || req.headers['x-cf-timestamp'] || '';
    // Fallback to CASHFREE_SECRET (client secret) if no dedicated webhook secret is configured
    const secret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET;

        if (!secret) {
            console.warn('No Cashfree secret found (CASHFREE_WEBHOOK_SECRET/CASHFREE_SECRET); skipping signature verification');
        } else if (!signature) {
            console.error('Cashfree webhook missing signature');
            return res.status(400).send('Missing signature');
        } else {
            // Per docs: HMAC-SHA256 of (timestamp + rawPayload), base64-encoded
            const signedPayload = Buffer.concat([Buffer.from(String(timestamp)), rawBuf]).toString('utf8');
            const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('base64');
            const valid = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)));
            if (!valid) {
                const reason = reconstructed ? ' (raw body reconstructed; proxy may have parsed JSON)' : '';
                console.error('Cashfree webhook signature mismatch' + reason);
                return res.status(400).send('Invalid signature');
            }
        }

        // Parse JSON safely
        let payload;
        try {
            payload = JSON.parse(rawBuf.toString('utf8'));
        } catch (_) {
            payload = (req.body && typeof req.body === 'object') ? req.body : null;
        }
        console.log('Cashfree Webhook Payload:', payload);
        const orderId = payload?.data?.order?.order_id
            || payload?.data?.payment?.order_id
            || payload?.order_id
            || payload?.order?.order_id
            || payload?.orderId;
        if (!orderId) {
            console.error('Cashfree webhook: order_id missing in payload');
            return res.status(400).send('order_id missing');
        }

        // Query Cashfree for authoritative status
        const statusResponse = await cashfree.getOrderStatus(orderId);
        const cfStatus = (statusResponse.order_status || '').toUpperCase();
        const orderStatus = cfStatus === 'PAID' ? 'CHARGED' : (cfStatus === 'ACTIVE' ? 'PENDING' : cfStatus);

        conn = await db.getConnection();
        await conn.query(
            `UPDATE orders 
             SET paymentStatus = ? , status='order_confirmed'
             WHERE transactionId = ?`,
            [orderStatus, orderId]
        );
        await conn.commit();

        if (orderStatus === 'CHARGED') {
            const [orderDetails] = await conn.execute(
                "SELECT orderId, userId, canteenId, items, orderType, deliveryTime, parcelPrice, coupons FROM orders WHERE transactionId = ?",
                [orderId]
            );
            if (orderDetails.length > 0) {
                const { orderId: oid, userId, canteenId, items, orderType, deliveryTime, parcelPrice, coupons } = orderDetails[0];
                clearRawCart(userId);

                // Telegram notify (idempotent)
                try {
                    const already = telegram.isTelegramNotified(orderId);
                    console.log('[TG] cashfreeWebhook order', orderId, 'idempotent?', Boolean(already));
                    if (!already) {
                        const [urows] = await conn.query('SELECT name, email, phoneNo FROM users WHERE userId = ? LIMIT 1', [userId]);
                        let name = (urows?.[0]?.name || urows?.[0]?.phoneNo || urows?.[0]?.email || '').toString();
                        if (!name) name = `User ${userId}`;
                        const list = safeParseJSON(items) || [];
                        const { itemsText, total: itemsSum } = await buildItemsSummary(list);
                        const couponsArr = safeParseJSON(coupons) || [];
                        const totals = computeTotalsFromList(list, { orderType, parcelPrice, coupons: couponsArr, fallbackItemsTotal: itemsSum });
                        const { hasFREECANE } = getCouponEffects(couponsArr);
                        const eligibleFree = hasFREECANE ? await countEligibleFreeCane(list) : 0;
                        const freebiesLine = eligibleFree > 0 ? `\n+ ${eligibleFree} x Sugarcane Juice — FREE` : '';
                        const couponsLine = (Array.isArray(couponsArr) && couponsArr.length) ? `\nCoupons: ${couponsArr.join(', ')}` : '';
                        const msgItems = `${itemsText}${freebiesLine}${couponsLine}`;
                        const msg = formatTelegramMessage({ 
                            orderId, 
                            name, 
                            type: normalizeOrderType(orderType), 
                            time: simpleTime, 
                            itemsText: msgItems, 
                            packingCharge: totals.packingCharge,
                            total: totals.canteenTotal 
                        });
                        const apiBase = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
                        const optionsFn = (chatId) => telegram.buildOrderActions({ apiBase, transactionId: orderId, telegramId: chatId });
                        const result = await telegram.sendToCanteenDetailed(canteenId, msg, optionsFn);
                        console.log('[TG] cashfreeWebhook result:', JSON.stringify(result));
                        // Save message map for later edits
                        try {
                            const entries = (result?.successes || []).map(s => ({ chatId: s.chatId, messageId: s.messageId }));
                            if (entries.length) telegram.saveTelegramMessageMap(orderId, entries);
                        } catch (e) { if (process.env.TELEGRAM_DEBUG==='true') console.warn('TG map save failed', e.message); }
                        const successes = Array.isArray(result?.successes) ? result.successes.length : 0;
                        if (successes > 0) {
                            telegram.markTelegramNotified(orderId);
                        } else {
                            console.warn('[TG] cashfreeWebhook: no successful sends; not setting idempotency key');
                        }

                        // Trigger customer email notification for placed order asynchronously
                        orderMailService.sendOrderPlacedEmail(orderId).catch(err => {
                            console.error('[Mail] Failed to send order placed email from cashfreeWebhook:', err.message);
                        });
                    }
                } catch (e) {
                    console.warn('Telegram notify failed:', e.response?.data || e.message);
                }
            }
        }

        return res.status(200).send('Webhook received');
    } catch (error) {
        console.error('Cashfree webhook processing failed:', error);
        if (conn) await conn.rollback();
        return res.status(400).send('Invalid webhook');
    } finally {
        if (conn) conn.release();
    }
}
// Handle the payment return redirect. Robust to GET/POST and missing fields.
async function handlePaymentResponse(req, res) {
    let conn;
    const frontendUrl = (process.env.FRONTEND_URL || process.env.PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
    try {
        // Extract order and status from query/body
        const q = req.query || {};
        const b = req.body || {};
        const orderId = q.order_id || b.order_id || q.orderId || b.orderId || q.order || b.order;
        let orderStatus = (q.status || b.status || '').toString().toUpperCase();

        if (!orderId) {
            return res.redirect(`${frontendUrl}/payment-error?error=${encodeURIComponent('Missing order_id')}`);
        }

        // Map a few known statuses if necessary
        // If empty, treat as FAILED to be safe
        if (!orderStatus) orderStatus = 'FAILED';

        const isPaid = orderStatus === 'CHARGED';
        const nextStatus = isPaid ? 'order_confirmed' : (['FAILED', 'CANCELLED', 'AUTHENTICATION_FAILED', 'AUTHORIZATION_FAILED'].includes(orderStatus) ? 'failed' : 'pending');
        conn = await db.getConnection();
        const [updateResult] = await conn.query(
            `UPDATE orders 
             SET paymentStatus = ?, status = ?
             WHERE transactionId = ?`,
            [orderStatus, nextStatus, orderId]
        );
        await conn.commit();

        if (orderStatus === 'CHARGED') {
            const [orderDetails] = await conn.execute(
                "SELECT userId, canteenId FROM orders WHERE transactionId = ?",
                [orderId]
            );
            if (orderDetails.length > 0) {
                const { userId } = orderDetails[0];
                clearRawCart(userId);
                orderMailService.sendOrderPlacedEmail(orderId).catch(err => {
                    console.error('[Mail] Failed to send order placed email from handlePaymentResponse:', err.message);
                });
            }
            return res.redirect(`${frontendUrl}/payment-success?orderId=${orderId}&status=${orderStatus}`);
        }

        // Non-success statuses
        let message = '';
        switch (orderStatus) {
            case 'PENDING':
                message = 'order pending';
                break;
            case 'AUTHENTICATION_FAILED':
            case 'AUTHORIZATION_FAILED':
                message = 'order payment authentication failed';
                break;
            default:
                message = 'order status ' + orderStatus;
                break;
        }
        return res.redirect(`${frontendUrl}/payment-status?orderId=${orderId}&status=${orderStatus}&message=${encodeURIComponent(message)}`);
    } catch (err) {
        console.error('Error in handlePaymentResponse:', err);
        if (conn) await conn.rollback();
        return res.redirect(`${frontendUrl}/payment-error?error=${encodeURIComponent(err.message || 'unknown')}`);
    } finally {
        if (conn) conn.release();
    }
}



// GET /api/User/payment/cashfree/verify?order_id=CF_ORDER_ID
const _verifyHits = new Map();
function _rateLimitOk(ip) {
    const now = Date.now();
    const windowMs = 60 * 1000;
    const max = 20;
    const entry = _verifyHits.get(ip) || { t: now, c: 0 };
    if (now - entry.t > windowMs) {
        entry.t = now; entry.c = 0;
    }
    entry.c += 1;
    _verifyHits.set(ip, entry);
    return entry.c <= max;
}

async function cashfreeVerify(req, res) {
    const orderId = req.query.order_id || req.query.orderId;
    const force = ['1','true','yes'].includes(String(req.query.force || '').toLowerCase());
    if (!orderId || typeof orderId !== 'string' || orderId.length > 128) {
        return res.status(400).json({ code: 0, message: 'Invalid order_id' });
    }
    if (!_rateLimitOk(req.ip || req.headers['x-forwarded-for'] || 'unknown')) {
        return res.status(429).json({ code: 0, message: 'Too many requests' });
    }

    let conn;
    try {
        const statusResponse = await cashfree.getOrderStatus(orderId);
        const cfStatus = (statusResponse.order_status || '').toUpperCase();
        const orderStatus = cfStatus === 'PAID' ? 'CHARGED' : (cfStatus === 'ACTIVE' ? 'PENDING' : cfStatus);

        const isPaid = orderStatus === 'CHARGED';
        const nextStatus = isPaid ? 'order_confirmed' : (['FAILED', 'CANCELLED', 'USER_DROPPED'].includes(orderStatus) ? 'failed' : 'pending');
        conn = await db.getConnection();
        const [updateResult] = await conn.query(
            `UPDATE orders 
             SET paymentStatus = ?, status = ?
             WHERE transactionId = ?`,
            [orderStatus, nextStatus, orderId]
        );
        await conn.commit();

        if (orderStatus === 'CHARGED') {
            const [orderDetails] = await conn.execute(
                "SELECT orderId, userId, canteenId, items, orderType, deliveryTime, parcelPrice, coupons FROM orders WHERE transactionId = ?",
                [orderId]
            );
            if (orderDetails.length > 0) {
                const { orderId: oid, userId, canteenId, items, orderType, deliveryTime, parcelPrice, coupons } = orderDetails[0];
                clearRawCart(userId);

                // Telegram notify (idempotent, with optional force)
                try {
                    const already = telegram.isTelegramNotified(orderId);
                    console.log('[TG] cashfreeVerify order', orderId, 'idempotent?', Boolean(already), 'force?', force);
                    if (!already || force) {
                        const [urows] = await conn.query('SELECT name, email, phoneNo FROM users WHERE userId = ? LIMIT 1', [userId]);
                        let name = (urows?.[0]?.name || urows?.[0]?.phoneNo || urows?.[0]?.email || '').toString();
                        if (!name) name = `User ${userId}`;
                        const list = safeParseJSON(items) || [];
                        const { itemsText, total: itemsSum } = await buildItemsSummary(list);
                        const couponsArr = safeParseJSON(coupons) || [];
                        const totals = computeTotalsFromList(list, { orderType, parcelPrice, coupons: couponsArr, fallbackItemsTotal: itemsSum });
                        const { hasFREECANE } = getCouponEffects(couponsArr);
                        const eligibleFree = hasFREECANE ? await countEligibleFreeCane(list) : 0;
                        const freebiesLine = eligibleFree > 0 ? `\n+ ${eligibleFree} x Sugarcane Juice — FREE` : '';
                        const couponsLine = (Array.isArray(couponsArr) && couponsArr.length) ? `\nCoupons: ${couponsArr.join(', ')}` : '';
                        const msgItems = `${itemsText}${freebiesLine}${couponsLine}`;
                        const msg = formatTelegramMessage({ 
                            orderId, 
                            name, 
                            type: normalizeOrderType(orderType), 
                            time: simpleTime, 
                            itemsText: msgItems, 
                            packingCharge: totals.packingCharge,
                            total: totals.canteenTotal 
                        });
                        const apiBase = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
                        const optionsFn = (chatId) => telegram.buildOrderActions({ apiBase, transactionId: orderId, telegramId: chatId });
                        
                        // Fire Telegram notification asynchronously without blocking response to user
                        telegram.sendToCanteenDetailed(canteenId, msg, optionsFn).then(result => {
                            console.log('[TG] cashfreeVerify result:', JSON.stringify(result));
                            try {
                                const entries = (result?.successes || []).map(s => ({ chatId: s.chatId, messageId: s.messageId }));
                                if (entries.length) telegram.saveTelegramMessageMap(orderId, entries);
                            } catch (e) { if (process.env.TELEGRAM_DEBUG==='true') console.warn('TG map save failed', e.message); }
                            const successes = Array.isArray(result?.successes) ? result.successes.length : 0;
                            if (successes > 0) {
                                telegram.markTelegramNotified(orderId);
                            } else {
                                console.warn('[TG] cashfreeVerify: no successful sends; not setting idempotency key');
                            }
                        }).catch(e => {
                            console.warn('[TG] cashfreeVerify async send error:', e.message);
                        });
                    }

                    // Trigger customer email notification for placed order asynchronously
                    orderMailService.sendOrderPlacedEmail(orderId).catch(err => {
                        console.error('[Mail] Failed to send order placed email from cashfreeVerify:', err.message);
                    });
                } catch (e) {
                    console.warn('Telegram notify failed:', e.response?.data || e.message);
                }
            }
        }

        return res.status(200).json({
            status: orderStatus,
            cf_order_id: orderId,
            orderId: orderId
        });
    } catch (err) {
        console.error('cashfreeVerify error:', err);
        if (conn) await conn.rollback();
        return res.status(500).json({ code: -1, message: 'Internal Server Error' });
    } finally {
        if (conn) conn.release();
    }
}

async function getOrders(req, res) {
    const userId = req.payload.userId;
    const requestOffset = Number(req.query.offset) || 0;
    const limit = 7;

    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query(`
            SELECT orderId, transactionId, status, canteenId, orderTime, deliveryTime,
                   userId, items, orderType, parcelPrice, paymentStatus,
                   COUNT(*) OVER() AS totalCount
            FROM orders
            WHERE userId = ? AND paymentStatus in ('REFUNDED','CHARGED','DELIVERED')
            ORDER BY orderTime DESC
            LIMIT ?, ?`,
            [userId, requestOffset, limit]
        );

        const totalCount = rows.length ? rows[0].totalCount : 0;
        const pagedOrders = rows.map(r => {
            let parsedItems = [];
            try {
                const v = r.items;
                if (v == null) {
                    parsedItems = [];
                } else if (Buffer.isBuffer(v)) {
                    parsedItems = JSON.parse(v.toString('utf8'));
                } else if (typeof v === 'string') {
                    const s = v.trim();
                    if (s.startsWith('{') || s.startsWith('[')) {
                        parsedItems = JSON.parse(s);
                    }
                } else if (Array.isArray(v)) {
                    parsedItems = v;
                } else if (typeof v === 'object') {
                    parsedItems = v;
                }
            } catch (e) {
                console.warn('Failed to parse order items for order', r.orderId || r.transactionId, e.message);
                parsedItems = [];
            }
            return { ...r, items: Array.isArray(parsedItems) ? parsedItems : [] };
        });

        const allItemIds = [...new Set(pagedOrders.flatMap(o => o.items.map(i => i.itemId || i.ItemId)).filter(Boolean))];
        const itemMap = {};
        if (allItemIds.length > 0) {
            const dbItems = await itemRepo.getItemsByIds(allItemIds);
            (dbItems || []).forEach(item => {
                if (item && item.ItemId != null) {
                    itemMap[item.ItemId] = item;
                }
            });
        }

        pagedOrders.forEach(order => {
            order.items = order.items.map(i => {
                const itemId = i.itemId || i.ItemId;
                const details = itemMap[itemId] || {};
                return {
                    ...details,
                    Price: i.price !== undefined ? i.price : details.Price,
                    Quantity: i.quantity || i.qty || 1
                };
            });
        });

        const meta = {
            totalCount,
            offset: requestOffset,
            limit,
            hasMore: (requestOffset + pagedOrders.length) < totalCount
        };

        return res.json({ code: 1, data: { meta, items: pagedOrders } });
    } catch (err) {
        console.error('Error in getOrders:', err);
        return res.status(500).json({ code: -1, message: 'Internal Server error.' });
    } finally {
        if (conn) conn.release();
    }
}

async function getOrderDetailsById(req, res) {
    const userId = req.payload?.userId;
    const orderIdParam = req.params.orderId;

    if (!orderIdParam) {
        return res.status(400).json({ code: 0, message: "Order ID is required." });
    }

    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query(`
            SELECT o.orderId, o.transactionId, o.status, o.canteenId, o.orderTime, o.deliveryTime,
                   o.userId, o.items, o.orderType, o.parcelPrice, o.paymentStatus, o.coupons,
                   c.CanteenName, c.Location, c.poster AS canteenPoster
            FROM orders o
            LEFT JOIN canteen c ON o.canteenId = c.CanteenId
            WHERE (o.orderId = ? OR o.transactionId = ?) AND o.userId = ?
            LIMIT 1`,
            [orderIdParam, orderIdParam, userId]
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({ code: 0, message: "Order not found." });
        }

        const rawOrder = rows[0];
        let parsedItems = [];
        try {
            const v = rawOrder.items;
            if (v == null) {
                parsedItems = [];
            } else if (Buffer.isBuffer(v)) {
                parsedItems = JSON.parse(v.toString('utf8'));
            } else if (typeof v === 'string') {
                const s = v.trim();
                if (s.startsWith('{') || s.startsWith('[')) {
                    parsedItems = JSON.parse(s);
                }
            } else if (Array.isArray(v)) {
                parsedItems = v;
            } else if (typeof v === 'object') {
                parsedItems = v;
            }
        } catch (e) {
            parsedItems = [];
        }

        const itemIds = parsedItems.map(i => i.itemId || i.ItemId || i.id).filter(Boolean);
        const itemMap = {};
        if (itemIds.length > 0) {
            const dbItems = await itemRepo.getItemsByIds(itemIds);
            (dbItems || []).forEach(item => {
                if (item && item.ItemId != null) {
                    itemMap[item.ItemId] = item;
                }
            });
        }

        let itemsSubtotal = 0;
        const enrichedItems = parsedItems.map(i => {
            const itemId = i.itemId || i.ItemId || i.id;
            const details = itemMap[itemId] || {};
            const price = i.price !== undefined ? Number(i.price) : Number(details.Price || 0);
            const quantity = Number(i.quantity || i.qty || 1);
            itemsSubtotal += price * quantity;
            return {
                id: itemId,
                itemId,
                name: details.ItemName || i.name || `Item #${itemId}`,
                ItemName: details.ItemName || i.name || `Item #${itemId}`,
                price,
                Price: price,
                quantity,
                Quantity: quantity,
                description: details.Description || '',
                image: details.ImagePath || i.image || null,
                ImagePath: details.ImagePath || i.image || null,
                packaging: Boolean(i.packaging || rawOrder.orderType === 'pickup')
            };
        });

        const parcelPrice = Number(rawOrder.parcelPrice || 0);
        const coupons = safeParseJSON(rawOrder.coupons) || [];
        const totals = computeTotalsFromList(enrichedItems, {
            orderType: rawOrder.orderType,
            parcelPrice,
            coupons
        });

        // Get user details
        const [urows] = await conn.query('SELECT name, email, phoneNo FROM users WHERE userId = ? LIMIT 1', [userId]);
        const userDetails = urows && urows.length ? urows[0] : {};

        const data = {
            id: rawOrder.orderId,
            orderId: rawOrder.orderId,
            transactionId: rawOrder.transactionId,
            canteenId: rawOrder.canteenId,
            canteenName: rawOrder.CanteenName || `Canteen ${rawOrder.canteenId}`,
            canteenLocation: rawOrder.Location || '',
            canteenPoster: rawOrder.canteenPoster || null,
            orderTime: rawOrder.orderTime,
            deliveryTime: rawOrder.deliveryTime,
            orderType: rawOrder.orderType || 'dinein',
            paymentStatus: rawOrder.paymentStatus || 'PENDING',
            status: rawOrder.status || 'pending',
            items: enrichedItems,
            subtotal: itemsSubtotal,
            parcelPrice,
            coupons,
            grandTotal: totals.grandTotal || (itemsSubtotal + parcelPrice),
            totalAmount: totals.grandTotal || (itemsSubtotal + parcelPrice),
            user: {
                name: userDetails.name || 'Customer',
                email: userDetails.email || '',
                phone: userDetails.phoneNo || ''
            }
        };

        return res.json({ code: 1, message: "Order details fetched successfully", data });
    } catch (err) {
        console.error('Error in getOrderDetailsById:', err);
        return res.status(500).json({ code: -1, message: 'Internal Server error.' });
    } finally {
        if (conn) conn.release();
    }
}

module.exports = {
    placeOrder,
    handlePaymentResponse,
    cashfreeWebhook,
    cashfreeVerify,
    getOrders,
    getOrderDetailsById
};

