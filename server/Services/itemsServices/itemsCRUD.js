const itemRepo = require('./itemsLogics');
const db = require('../../Config/mysqlDb');
const fs = require('fs');
const path = require('path');

async function addItem(params, image) {
    const { ItemName, Description = "", Price, ava = true, canteenId, tags = [], category } = params;
    const cid = Number(canteenId);
    let startTime = '08:00';
    let endTime = '22:00';

    let conn;
    try {
        conn = await db.getConnection();
        const itemId = await itemRepo.generateIdForItem();

        let imagePath = null;
        if (image) {
            const imageExtension = image.name ? image.name.split('.').pop() : 'png';
            const uploadDir = path.join(__dirname, '../../public/images/items');
            if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
            const fileName = `${itemId}.${imageExtension}`;
            await image.mv(path.join(uploadDir, fileName));
            imagePath = `/images/items/${fileName}`;
        }

        // Fetch category timing if available
        if (category) {
            const [catRows] = await conn.query(
                'SELECT startTime, endTime FROM categories WHERE canteenId = ? AND LOWER(name) = LOWER(?) LIMIT 1',
                [cid, category]
            );
            if (catRows.length) {
                startTime = catRows[0].startTime || '08:00';
                endTime = catRows[0].endTime || '22:00';
            }
        }

        await conn.query(`
            INSERT INTO items (itemId, canteenId, category, itemName, description, price, isAvailable, imagePath, startTime, endTime, tags)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            itemId,
            cid,
            category || 'General',
            ItemName,
            Description,
            Number(Price || 0),
            Boolean(ava !== false),
            imagePath,
            startTime,
            endTime,
            JSON.stringify(tags || [])
        ]);

        itemRepo.invalidateCache();
        return await getItemById(itemId);
    } catch (err) {
        throw err;
    } finally {
        if (conn) conn.release();
    }
}

async function deleteItem(canteenId, ItemId) {
    try {
        await itemRepo.deleteItemWithItemId(canteenId, ItemId);
    } catch (err) {
        throw err;
    }
}

async function updateItem(canteenId, ItemId, image, newData) {
    try {
        return await itemRepo.updateData(canteenId, ItemId, image, newData);
    } catch (err) {
        throw err;
    }
}

async function getItemById(ItemId) {
    try {
        return await itemRepo.loadItemById(ItemId);
    } catch (err) {
        throw err;
    }
}

// Fetch multiple items by their IDs using optimized single query
async function getItemsByIds(itemIds = []) {
    try {
        if (!Array.isArray(itemIds) || itemIds.length === 0) return [];
        const unique = [...new Set(itemIds.map(Number).filter(id => id > 0))];
        if (!unique.length) return [];

        let conn;
        try {
            conn = await db.getConnection();
            const [rows] = await conn.query('SELECT * FROM items WHERE itemId IN (?)', [unique]);
            return rows.map(r => ({
                ItemId: Number(r.itemId),
                ItemName: String(r.itemName || ''),
                tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : (Array.isArray(r.tags) ? r.tags : []),
                Description: String(r.description || ''),
                Price: Number(r.price || 0),
                ava: Boolean(r.isAvailable !== 0 && r.isAvailable !== false),
                ImagePath: r.imagePath || null,
                category: String(r.category || 'General'),
                startTime: String(r.startTime || '08:00'),
                endTime: String(r.endTime || '22:00'),
                canteenId: Number(r.canteenId)
            }));
        } finally {
            if (conn) conn.release();
        }
    } catch (err) {
        throw err;
    }
}

async function getCanteenDataById(canteenId) {
    try {
        return await itemRepo.loadCanteenDataById(canteenId);
    } catch (err) {
        throw err;
    }
}

async function getCanteenItemsIds(canteenId) {
    try {
        const list = await itemRepo.loadCanteenItemsList();
        if (!list[canteenId]) return [];
        return list[canteenId];
    } catch (err) {
        throw err;
    }
}

async function addCategory(canteenId, category) {
    try {
        return await itemRepo.addCategory(canteenId, category);
    } catch (err) {
        throw err;
    }
}

async function getItemsByCategory(canteenId, categoryName) {
    try {
        return await itemRepo.getItemsByCategory(canteenId, categoryName);
    } catch (err) {
        throw err;
    }
}

async function editCategoryCanteen(canteenId, categoryName, newData) {
    try {
        return await itemRepo.editCategoryCanteen(canteenId, categoryName, newData);
    } catch (err) {
        throw err;
    }
}

async function getCategoryCanteen(canteenId) {
    try {
        return await itemRepo.getCategoryCanteen(canteenId);
    } catch (err) {
        throw err;
    }
}

async function getAllCategoriesForCanteen(canteenId) {
    try {
        return await itemRepo.getAllCategoriesForCanteen(canteenId);
    } catch (err) {
        throw err;
    }
}

async function getAllCategories() {
    try {
        const categories = await itemRepo.getCategoryAll();
        return categories.map(cat => ({
            name: cat.name,
            poster: cat.poster
        }));
    } catch (err) {
        throw err;
    }
}

async function getItemIdsByCategory(categoryName) {
    try {
        const categories = await itemRepo.getCategoryAll();
        const category = categories.find(
            cat => cat.name.toLowerCase() === categoryName.toLowerCase()
        );

        if (!category) return { name: categoryName, items: [], canteenId: [] };

        const result = [];
        for (let i = 0; i < category.canteenId.length; i++) {
            const ids = await itemRepo.getItemIdsByCategoryInCanteen(category.canteenId[i], categoryName);
            result.push(...ids);
        }
        category.items = result;
        return category;
    } catch (err) {
        throw err;
    }
}

async function getCategoriesByCanteenId(canteenId) {
    try {
        const categories = await itemRepo.getCategoryCanteen(canteenId);
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const filteredCategories = categories
            .filter(cat => {
                if (cat.no_of_items <= 0) return false;
                if (!cat.isAvalable) return false;

                if (cat.startTime && cat.endTime) {
                    const [startH, startM] = cat.startTime.split(":").map(Number);
                    const [endH, endM] = cat.endTime.split(":").map(Number);
                    const startMinutes = startH * 60 + startM;
                    const endMinutes = endH * 60 + endM;

                    if (startMinutes < endMinutes) {
                        if (currentMinutes < startMinutes || currentMinutes > endMinutes) return false;
                    } else if (startMinutes > endMinutes) {
                        if (currentMinutes < startMinutes && currentMinutes > endMinutes) return false;
                    }
                }
                return true;
            })
            .map(cat => ({
                name: cat.name,
                no_of_items: cat.no_of_items,
                poster: cat.poster,
                startTime: cat.startTime,
                endTime: cat.endTime
            }));

        return filteredCategories;
    } catch (err) {
        throw err;
    }
}

async function addCategoryInGlobal(categoryData, image) {
    try {
        return await itemRepo.addCategoryInGlobal(categoryData, image);
    } catch (err) {
        throw err;
    }
}

async function updateCategoryInGlobal(category_name, image) {
    try {
        return await itemRepo.updateCategoryImageInGlobal(category_name, image);
    } catch (err) {
        throw err;
    }
}

async function getAllCategoriesGlobal() {
    try {
        return await itemRepo.getCategoryAll();
    } catch (err) {
        throw err;
    }
}

async function deleteCategory(canteenId, categoryName) {
    try {
        return await itemRepo.deleteCategory(canteenId, categoryName);
    } catch (err) {
        throw err;
    }
}

module.exports = {
    addItem,
    deleteItem,
    updateItem,
    getItemById,
    getItemsByIds,
    getCanteenDataById,
    getCanteenItemsIds,
    addCategory,
    deleteCategory,
    getItemsByCategory,
    editCategoryCanteen,
    getCategoryCanteen,
    getAllCategoriesForCanteen,
    getAllCategories,
    getItemIdsByCategory,
    getCategoriesByCanteenId,
    addCategoryInGlobal,
    updateCategoryInGlobal,
    getAllCategoriesGlobal
};