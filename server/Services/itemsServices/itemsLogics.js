const db = require('../../Config/mysqlDb');
const path = require('path');
const fs = require('fs');

// In-memory cache to guarantee sub-millisecond read performance
let _cache = {
    itemsById: new Map(),
    canteenData: new Map(),
    lastUpdated: 0
};

function invalidateCache() {
    _cache.itemsById.clear();
    _cache.canteenData.clear();
    _cache.lastUpdated = Date.now();
}

function formatItem(row) {
    if (!row) return null;
    let tags = [];
    try {
        if (typeof row.tags === 'string') tags = JSON.parse(row.tags);
        else if (Array.isArray(row.tags)) tags = row.tags;
    } catch (_) {}

    return {
        ItemId: Number(row.itemId),
        ItemName: String(row.itemName || ''),
        tags: Array.isArray(tags) ? tags : [],
        Description: String(row.description || ''),
        Price: Number(row.price || 0),
        ava: Boolean(row.isAvailable !== 0 && row.isAvailable !== false),
        ImagePath: row.imagePath || null,
        category: String(row.category || 'General'),
        startTime: String(row.startTime || '08:00'),
        endTime: String(row.endTime || '22:00'),
        canteenId: Number(row.canteenId)
    };
}

function formatCategory(row, itemIds = []) {
    let days = [1, 2, 3, 4, 5, 6, 7];
    try {
        if (typeof row.availableDays === 'string') days = JSON.parse(row.availableDays);
        else if (Array.isArray(row.availableDays)) days = row.availableDays;
    } catch (_) {}

    return {
        name: String(row.name || ''),
        no_of_items: Number(row.no_of_items !== undefined ? row.no_of_items : itemIds.length),
        poster: row.poster || null,
        startTime: String(row.startTime || '08:00'),
        endTime: String(row.endTime || '22:00'),
        isAvalable: Boolean(row.isAvailable !== 0 && row.isAvailable !== false),
        avalableDays: Array.isArray(days) ? days : [1, 2, 3, 4, 5, 6, 7],
        items: itemIds
    };
}

async function loadItemById(ItemId) {
    const id = Number(ItemId);
    if (!id) return null;

    if (_cache.itemsById.has(id)) {
        return _cache.itemsById.get(id);
    }

    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query('SELECT * FROM items WHERE itemId = ? LIMIT 1', [id]);
        if (!rows.length) return null;

        const item = formatItem(rows[0]);
        _cache.itemsById.set(id, item);
        return item;
    } finally {
        if (conn) conn.release();
    }
}

async function generateIdForItem() {
    let conn;
    try {
        conn = await db.getConnection();
        const [[row]] = await conn.query('SELECT COALESCE(MAX(itemId), 0) + 1 AS nextId FROM items');
        return Number(row?.nextId || 1);
    } finally {
        if (conn) conn.release();
    }
}

async function loadCanteenDataById(canteenId) {
    const cid = Number(canteenId);
    if (!cid) return null;

    if (_cache.canteenData.has(cid)) {
        return _cache.canteenData.get(cid);
    }

    let conn;
    try {
        conn = await db.getConnection();
        const [canteenRows] = await conn.query('SELECT * FROM canteen WHERE CanteenId = ? LIMIT 1', [cid]);
        if (!canteenRows.length) return null;
        const cRow = canteenRows[0];

        // Fetch categories and items for this canteen
        const [catRows] = await conn.query('SELECT * FROM categories WHERE canteenId = ? ORDER BY categoryId ASC', [cid]);
        const [itemRows] = await conn.query('SELECT * FROM items WHERE canteenId = ? ORDER BY itemId ASC', [cid]);

        const itemsDict = {};
        for (const r of itemRows) {
            const formatted = formatItem(r);
            itemsDict[formatted.ItemId] = formatted;
            _cache.itemsById.set(formatted.ItemId, formatted);
        }

        const categoriesList = catRows.map(cat => {
            const catItems = itemRows
                .filter(it => it.category && it.category.toLowerCase() === cat.name.toLowerCase())
                .map(it => Number(it.itemId));
            return formatCategory(cat, catItems);
        });

        const result = {
            canteenId: cid,
            CanteenName: cRow.CanteenName,
            email: cRow.email || '',
            phone: cRow.phone || '',
            Location: cRow.Location,
            fromTime: cRow.fromTime || '08:00',
            ToTime: cRow.ToTime || '22:00',
            prepTime: cRow.prepTime || '15-20 mins',
            isOpen: cRow.isOpen !== 0,
            accessTo: cRow.accessTo || 'ALL',
            poster: cRow.poster || '',
            packingCharge: Number(cRow.packingCharge !== null && cRow.packingCharge !== undefined ? cRow.packingCharge : 10),
            category: categoriesList,
            item: itemsDict
        };

        _cache.canteenData.set(cid, result);
        return result;
    } finally {
        if (conn) conn.release();
    }
}

function loadCanteenItems(canteen) {
    return loadCanteenDataById(canteen);
}

async function loadCanteenItemsList() {
    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query('SELECT itemId, canteenId FROM items ORDER BY canteenId, itemId');
        const list = {};
        for (const r of rows) {
            const cid = r.canteenId;
            if (!list[cid]) list[cid] = [];
            list[cid].push(Number(r.itemId));
        }
        return list;
    } finally {
        if (conn) conn.release();
    }
}

async function deleteItemWithItemId(canteenId, ItemId) {
    let conn;
    try {
        conn = await db.getConnection();
        await conn.query('DELETE FROM items WHERE itemId = ? AND canteenId = ?', [Number(ItemId), Number(canteenId)]);
        invalidateCache();
        return true;
    } finally {
        if (conn) conn.release();
    }
}

async function updateData(canteenId, ItemId, image = null, newData = {}) {
    let conn;
    try {
        conn = await db.getConnection();
        const id = Number(ItemId);
        const cid = Number(canteenId);

        const [existing] = await conn.query('SELECT * FROM items WHERE itemId = ? AND canteenId = ? LIMIT 1', [id, cid]);
        if (!existing.length) {
            throw new Error(`Item ID ${ItemId} not found in canteen ${canteenId}`);
        }

        const current = existing[0];
        let imagePath = current.imagePath;

        if (image) {
            const ext = image.name ? image.name.split('.').pop() : 'png';
            const uploadDir = path.join(__dirname, '../../public/images/items');
            if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
            const fileName = `${id}.${ext}`;
            await image.mv(path.join(uploadDir, fileName));
            imagePath = `/images/items/${fileName}`;
        }

        const updatedName = newData.ItemName !== undefined ? newData.ItemName : current.itemName;
        const updatedDesc = newData.Description !== undefined ? newData.Description : current.description;
        const updatedPrice = newData.Price !== undefined ? Number(newData.Price) : Number(current.price);
        const updatedAva = newData.ava !== undefined ? (Boolean(newData.ava) ? 1 : 0) : current.isAvailable;
        const updatedCat = newData.category !== undefined ? newData.category : current.category;
        const updatedTags = newData.tags !== undefined ? JSON.stringify(newData.tags) : current.tags;
        const updatedStart = newData.startTime !== undefined ? newData.startTime : current.startTime;
        const updatedEnd = newData.endTime !== undefined ? newData.endTime : current.endTime;

        await conn.query(`
            UPDATE items 
            SET itemName = ?, description = ?, price = ?, isAvailable = ?, imagePath = ?, category = ?, tags = ?, startTime = ?, endTime = ?
            WHERE itemId = ? AND canteenId = ?
        `, [updatedName, updatedDesc, updatedPrice, updatedAva, imagePath, updatedCat, updatedTags, updatedStart, updatedEnd, id, cid]);

        invalidateCache();
        return await loadItemById(id);
    } finally {
        if (conn) conn.release();
    }
}

async function saveCanteenData() {
    invalidateCache();
    return true;
}

async function getCategoryAll() {
    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query(`
            SELECT name, poster, JSON_ARRAYAGG(canteenId) AS canteenId
            FROM categories
            GROUP BY name, poster
            ORDER BY name ASC
        `);
        return rows.map(r => ({
            name: r.name,
            poster: r.poster,
            canteenId: Array.isArray(r.canteenId) ? r.canteenId : (typeof r.canteenId === 'string' ? JSON.parse(r.canteenId) : [r.canteenId])
        }));
    } finally {
        if (conn) conn.release();
    }
}

async function addCategory(canteenId, categoryObj) {
    if (!categoryObj || !categoryObj.name) {
        throw new Error('Category name is required.');
    }
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();
        await conn.query(`
            INSERT INTO categories (canteenId, name, poster, startTime, endTime, isAvailable, availableDays)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              poster = VALUES(poster),
              startTime = VALUES(startTime),
              endTime = VALUES(endTime),
              isAvailable = VALUES(isAvailable),
              availableDays = VALUES(availableDays)
        `, [
            cid,
            categoryObj.name,
            categoryObj.poster || null,
            categoryObj.startTime || '08:00',
            categoryObj.endTime || '22:00',
            categoryObj.isAvalable !== false,
            JSON.stringify(categoryObj.avalableDays || [1, 2, 3, 4, 5, 6, 7])
        ]);
        invalidateCache();
        return true;
    } finally {
        if (conn) conn.release();
    }
}

async function getItemsByCategory(canteenId, categoryName) {
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query('SELECT * FROM items WHERE canteenId = ? AND LOWER(category) = LOWER(?)', [cid, categoryName]);
        return rows.map(formatItem);
    } finally {
        if (conn) conn.release();
    }
}

async function editCategoryCanteen(canteenId, categoryName, newData = {}) {
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();
        const fields = [];
        const values = [];

        if (newData.startTime !== undefined) { fields.push('startTime = ?'); values.push(newData.startTime); }
        if (newData.endTime !== undefined) { fields.push('endTime = ?'); values.push(newData.endTime); }
        if (newData.isAvalable !== undefined) { fields.push('isAvailable = ?'); values.push(newData.isAvalable ? 1 : 0); }
        if (newData.poster !== undefined) { fields.push('poster = ?'); values.push(newData.poster); }
        if (newData.avalableDays !== undefined) { fields.push('availableDays = ?'); values.push(JSON.stringify(newData.avalableDays)); }

        if (fields.length) {
            values.push(cid, categoryName);
            await conn.query(`UPDATE categories SET ${fields.join(', ')} WHERE canteenId = ? AND LOWER(name) = LOWER(?)`, values);
        }

        // If category timing changed, also update items in this category
        if (newData.startTime || newData.endTime) {
            const itemFields = [];
            const itemVals = [];
            if (newData.startTime) { itemFields.push('startTime = ?'); itemVals.push(newData.startTime); }
            if (newData.endTime) { itemFields.push('endTime = ?'); itemVals.push(newData.endTime); }
            itemVals.push(cid, categoryName);
            await conn.query(`UPDATE items SET ${itemFields.join(', ')} WHERE canteenId = ? AND LOWER(category) = LOWER(?)`, itemVals);
        }

        invalidateCache();
        return true;
    } finally {
        if (conn) conn.release();
    }
}

async function deleteCategory(canteenId, categoryName) {
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();

        // 1. Guard check: if category has items, it CANNOT be deleted
        const [itemRows] = await conn.query(
            'SELECT COUNT(*) AS itemCount FROM items WHERE canteenId = ? AND LOWER(category) = LOWER(?)',
            [cid, categoryName]
        );
        const itemCount = Number(itemRows[0]?.itemCount || 0);
        if (itemCount > 0) {
            throw new Error(`Cannot delete category "${categoryName}" because it contains ${itemCount} item${itemCount > 1 ? 's' : ''}. Please remove or reassign all items first.`);
        }

        // 2. Clean up category poster if local file
        try {
            const [catRows] = await conn.query('SELECT poster FROM categories WHERE canteenId = ? AND LOWER(name) = LOWER(?)', [cid, categoryName]);
            for (const cat of catRows) {
                if (cat.poster && typeof cat.poster === 'string' && !cat.poster.startsWith('http')) {
                    const catImgPath = path.join(__dirname, '../../public', cat.poster);
                    if (fs.existsSync(catImgPath)) {
                        try { fs.unlinkSync(catImgPath); } catch (_) {}
                    }
                }
            }
        } catch (e) {
            console.warn('Error cleaning up category poster:', e.message);
        }

        // 3. Delete category from categories table
        const [delResult] = await conn.query('DELETE FROM categories WHERE canteenId = ? AND LOWER(name) = LOWER(?)', [cid, categoryName]);
        if (delResult.affectedRows === 0) {
            throw new Error(`Category "${categoryName}" not found.`);
        }

        invalidateCache();
        return true;
    } finally {
        if (conn) conn.release();
    }
}

async function getCategoryCanteen(canteenId) {
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();
        const [catRows] = await conn.query('SELECT * FROM categories WHERE canteenId = ? ORDER BY categoryId ASC', [cid]);
        const [itemRows] = await conn.query('SELECT itemId, category FROM items WHERE canteenId = ?', [cid]);

        return catRows.map(cat => {
            const catItems = itemRows
                .filter(it => it.category && it.category.toLowerCase() === cat.name.toLowerCase())
                .map(it => Number(it.itemId));
            return formatCategory(cat, catItems);
        });
    } finally {
        if (conn) conn.release();
    }
}

function getAllCategoriesForCanteen(canteenId) {
    return getCategoryCanteen(canteenId);
}

async function getItemIdsByCategoryInCanteen(canteenId, categoryName) {
    const cid = Number(canteenId);
    let conn;
    try {
        conn = await db.getConnection();
        const [rows] = await conn.query('SELECT itemId FROM items WHERE canteenId = ? AND LOWER(category) = LOWER(?)', [cid, categoryName]);
        return rows.map(r => Number(r.itemId));
    } finally {
        if (conn) conn.release();
    }
}

async function addCategoryInGlobal(categoryData, image = null) {
    if (!categoryData || !categoryData.name) {
        throw new Error('Category name is required.');
    }
    let poster = categoryData.poster || null;
    if (image) {
        const ext = image.name ? image.name.split('.').pop() : 'png';
        const uploadDir = path.join(__dirname, '../../public/images/categories');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
        const fileName = `${categoryData.name.replace(/\s+/g, '_')}.${ext}`;
        await image.mv(path.join(uploadDir, fileName));
        poster = `/images/categories/${fileName}`;
    }

    const canteens = Array.isArray(categoryData.canteenId) ? categoryData.canteenId : [1];
    let conn;
    try {
        conn = await db.getConnection();
        for (const cid of canteens) {
            await conn.query(`
                INSERT INTO categories (canteenId, name, poster, startTime, endTime, isAvailable, availableDays)
                VALUES (?, ?, ?, '08:00', '22:00', 1, '[1,2,3,4,5,6,7]')
                ON DUPLICATE KEY UPDATE poster = VALUES(poster)
            `, [Number(cid), categoryData.name, poster]);
        }
        invalidateCache();
        return { name: categoryData.name, poster, canteenId: canteens };
    } finally {
        if (conn) conn.release();
    }
}

async function updateCategoryImageInGlobal(categoryName, image) {
    if (!categoryName || !image) {
        throw new Error('Category name and image are required.');
    }
    const ext = image.name ? image.name.split('.').pop() : 'png';
    const uploadDir = path.join(__dirname, '../../public/images/categories');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const fileName = `${categoryName.replace(/\s+/g, '_')}.${ext}`;
    await image.mv(path.join(uploadDir, fileName));
    const poster = `/images/categories/${fileName}`;

    let conn;
    try {
        conn = await db.getConnection();
        const [result] = await conn.query('UPDATE categories SET poster = ? WHERE LOWER(name) = LOWER(?)', [poster, categoryName]);
        if (result.affectedRows === 0) {
            throw new Error(`Category '${categoryName}' not found.`);
        }
        invalidateCache();
        return { name: categoryName, poster };
    } finally {
        if (conn) conn.release();
    }
}

module.exports = {
    loadCanteenItems,
    generateIdForItem,
    saveCanteenData,
    deleteItemWithItemId,
    updateData,
    loadItemById,
    loadCanteenDataById,
    loadCanteenItemsList,
    addCategory,
    getItemsByCategory,
    getCategoryAll,
    editCategoryCanteen,
    deleteCategory,
    getCategoryCanteen,
    getAllCategoriesForCanteen,
    getItemIdsByCategoryInCanteen,
    addCategoryInGlobal,
    updateCategoryImageInGlobal,
    invalidateCache
};