const db = require('../../../Config/mysqlDb.js');
const itemRepo = require('../../../Services/itemsServices/itemsCRUD.js');
const canteenHelper = require('../../../Services/Helper/GetCanteenId.js');

function normString(s = '') { return String(s || '').trim(); }

function isAvailableNow(item) {
  if (!item) return false;
  if (item.ava === false) return false;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = (item.startTime || '00:00').split(':').map(Number);
  const [eh, em] = (item.endTime || '23:59').split(':').map(Number);
  const start = (sh || 0) * 60 + (sm || 0);
  const end = (eh || 23) * 60 + (em || 59);
  if (start <= end) return cur >= start && cur <= end;
  return cur >= start || cur <= end;
}

async function searchItems(req, res) {
  const q = normString(req.query.q || req.query.query || '');
  const canteenId = normString(req.query.canteen_id || '');
  const availableNow = String(req.query.available_now || 'false').toLowerCase() === 'true';
  const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 50);
  const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

  if (!q || q.length < 2) {
    return res.json({ code: 0, message: 'Query too short. Provide at least 2 characters via ?q=' });
  }

  try {
    let canteenIds = [];
    if (canteenId) {
      const ids = await canteenHelper.getIds();
      if (!ids.includes(Number(canteenId))) {
        return res.json({ code: 0, message: 'Canteen not found.' });
      }
      canteenIds = [Number(canteenId)];
    } else {
      canteenIds = await canteenHelper.getIds();
    }

    const queryLower = q.toLowerCase();
    const results = [];

    for (const cid of canteenIds) {
      let data = null;
      try {
        data = await itemRepo.getCanteenDataById(cid);
      } catch (_) {}

      let itemsArr = [];
      if (data && data.item && typeof data.item === 'object') {
        itemsArr = Object.values(data.item || {});
      } else {
        const ids = await itemRepo.getCanteenItemsIds(cid) || [];
        const fetched = await Promise.all(ids.map(id => itemRepo.getItemById(id)));
        itemsArr = fetched.filter(Boolean);
      }

      for (const it of itemsArr) {
        const name = (it.ItemName || '').toString();
        const tags = Array.isArray(it.tags) ? it.tags : [];
        const hay = name.toLowerCase();
        const tagHit = tags.some(t => (t || '').toString().toLowerCase().includes(queryLower));
        const match = hay.includes(queryLower) || tagHit;
        if (!match) continue;
        if (availableNow && !isAvailableNow(it)) continue;
        results.push({ ...it, canteenId: cid });
      }
    }

    results.sort((a, b) => {
      const aIdx = (a.ItemName || '').toLowerCase().indexOf(queryLower);
      const bIdx = (b.ItemName || '').toLowerCase().indexOf(queryLower);
      return (aIdx === -1 ? 9999 : aIdx) - (bIdx === -1 ? 9999 : bIdx);
    });

    const total = results.length;
    const sliced = results.slice(offset, offset + limit);
    return res.json({
      code: 1,
      message: 'Search results',
      data: sliced,
      meta: { query: q, canteenId: canteenId || null, availableNow, offset, limit, total, hasMore: offset + sliced.length < total }
    });
  } catch (err) {
    console.error('searchItems error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

async function getItemsByCanteen(req, res) {
  const canteenId = req.query.canteen_id;
  const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);
  const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 50);

  if (!canteenId || isNaN(offset)) {
    return res.json({ code: 0, message: 'Invalid data.' });
  }

  try {
    const canteens = await canteenHelper.getIds();

    if (!canteens.includes(Number(canteenId))) {
      return res.status(404).json({ code: 0, message: 'Canteen not found.' });
    }

    const itemsList = await itemRepo.getCanteenItemsIds(canteenId) || [];
    const paginatedItemIds = itemsList.slice(offset, offset + limit);

    const fetchedItems = await Promise.all(
      paginatedItemIds.map(id => itemRepo.getItemById(id))
    );

    const data = fetchedItems.filter(item => item && item.ava !== false);
    const total = itemsList.length;
    const hasMore = offset + limit < total;

    return res.json({
      code: 1,
      message: "Data fetched Successfully.",
      data: data,
      meta: {
        offset,
        limit,
        total,
        hasMore
      }
    });

  } catch (err) {
    console.error('getItemsByCanteen error:', err);
    return res.status(500).json({ code: -1, message: 'Internal server error.' });
  }
}

async function getItemById(req, res) {
  const itemId = req.query.item_id;

  if (!itemId) {
    return res.status(400).json({ code: 0, message: 'Item id not provided.' });
  }

  try {
    const item = await itemRepo.getItemById(itemId);

    if (!item) {
      return res.status(404).json({ code: 0, message: 'Item not found.' });
    }

    if (item.ava === false) {
      return res.json({ code: 0, message: 'Item not available.', data: item });
    }

    if (!isAvailableNow(item)) {
      return res.status(400).json({ code: 0, message: `Item only available between ${item.startTime || "00:00"} - ${item.endTime || "23:59"}.`, data: item });
    }

    return res.json({ code: 1, message: 'Item fetched Successfully.', data: item });

  } catch (err) {
    console.error('getItemById error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server error.' });
  }
}

async function getItemsByCategory(req, res) {
  const categoryName = req.params.category_name;

  if (!categoryName) {
    return res.status(400).json({ code: 0, message: 'Category name is required.' });
  }

  try {
    const categoryData = await itemRepo.getItemIdsByCategory(categoryName);
    if (!categoryData || !Array.isArray(categoryData.items)) {
      return res.json({ code: 1, message: 'Items fetched successfully.', data: [] });
    }

    const fetchedItems = await Promise.all(
      categoryData.items.map(id => itemRepo.getItemById(id))
    );

    const items = fetchedItems.filter(item => item && item.ava !== false);

    return res.json({ code: 1, message: 'Items fetched successfully.', data: items });
  } catch (err) {
    console.error('getItemsByCategory error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

async function getPopularItems(req, res) {
  let conn;
  try {
    conn = await db.getConnection();

    const query = `
      SELECT jt.itemId, 
             SUM(jt.quantity) AS totalQuantity, 
             COUNT(*) AS orderCount
      FROM orders o
      JOIN JSON_TABLE(
          o.items,
          '$[*]' COLUMNS (
              itemId INT PATH '$.itemId',
              quantity INT PATH '$.quantity'
          )
      ) jt ON 1=1
      WHERE o.status = 'order_confirmed'
        AND o.orderTime >= NOW() - INTERVAL 1 DAY
      GROUP BY jt.itemId
      ORDER BY totalQuantity DESC
      LIMIT 10
    `;

    const [rows] = await conn.query(query);
    const ranking = rows.map(r => ({
      itemId: Number(r.itemId),
      totalQuantity: Number(r.totalQuantity || 0),
      orderCount: Number(r.orderCount || 0)
    }));

    const items = [];
    const chosenIds = new Set();

    for (const row of ranking) {
      const item = await itemRepo.getItemById(row.itemId);
      if (!item || item.ava === false || !isAvailableNow(item)) continue;

      items.push({ ...row, item });
      chosenIds.add(Number(row.itemId));
      if (items.length >= 3) break;
    }

    // Backfill with available items if fewer than 3
    if (items.length < 3) {
      try {
        const need = 3 - items.length;
        const canteenIds = await canteenHelper.getIds();
        let candidateIds = [];
        for (const cid of canteenIds) {
          try {
            const ids = await itemRepo.getCanteenItemsIds(cid);
            if (Array.isArray(ids)) candidateIds.push(...ids);
          } catch (_) {}
        }

        candidateIds = [...new Set(candidateIds.map(Number))].filter(id => !chosenIds.has(Number(id)));

        for (const id of candidateIds) {
          if (items.length >= 3) break;
          const it = await itemRepo.getItemById(id);
          if (!it || it.ava === false || !isAvailableNow(it)) continue;
          items.push({ itemId: id, totalQuantity: 0, orderCount: 0, item: it });
        }
      } catch (_) {}
    }

    return res.json({
      code: 1,
      message: "Popular items fetched successfully",
      data: items
    });

  } catch (err) {
    console.error("getPopularItems error:", err);
    return res.status(500).json({ code: -1, message: "Internal Server error" });
  } finally {
    if (conn) conn.release();
  }
}

async function getItemsByCategoryForCanteenAll(req, res) {
  const canteenId = req.params.canteen_id;
  const categoryName = req.params.category_name;
  const onlyUnavailable = String(req.query.only_unavailable || 'false').toLowerCase() === 'true';

  if (!canteenId || !categoryName) {
    return res.status(400).json({ code: 0, message: 'canteen_id and category_name are required.' });
  }

  try {
    const canteens = await canteenHelper.getIds();
    if (!canteens.includes(Number(canteenId))) {
      return res.status(404).json({ code: 0, message: 'Canteen not found.' });
    }

    let items = await itemRepo.getItemsByCategory(Number(canteenId), categoryName);
    if (!Array.isArray(items)) items = [];
    items = items.map(it => ({ ...it, canteenId: it.canteenId ?? Number(canteenId) }));

    if (onlyUnavailable) {
      items = items.filter(it => it && it.ava === false);
    }

    return res.json({
      code: 1,
      message: 'Items fetched successfully.',
      data: items,
      meta: { canteenId: Number(canteenId), categoryName, onlyUnavailable, total: items.length }
    });
  } catch (err) {
    console.error('getItemsByCategoryForCanteenAll error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

module.exports = {
  getItemsByCanteen,
  getItemById,
  getItemsByCategory,
  getItemsByCategoryForCanteenAll,
  searchItems,
  getPopularItems,
};