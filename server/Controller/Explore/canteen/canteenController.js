const db = require('../../../Config/mysqlDb');
const itemsCRUD = require('../../../Services/itemsServices/itemsCRUD');
const canteenHelper = require('../../../Services/Helper/GetCanteenId');

async function getCanteens(req, res) {
  try {
    const canteens = await canteenHelper.getIds();
    const canteenPromises = canteens.map(async (cid) => {
      return await itemsCRUD.getCanteenDataById(cid);
    });
    const data = await Promise.all(canteenPromises);
    return res.json({ code: 1, message: 'Canteens Fetched Successfully', data: data.filter(Boolean) });
  } catch (err) {
    console.error('getCanteens error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

async function getCanteenById(req, res) {
  const canteenId = req.params.canteen_id;

  if (!canteenId) {
    return res.status(400).json({ code: 0, message: 'Canteen Id is required.' });
  }

  try {
    const canteens = await canteenHelper.getIds();

    if (!canteens.includes(Number(canteenId))) {
      return res.status(404).json({ code: 0, message: 'Canteen not found.' });
    }

    const canteen = await itemsCRUD.getCanteenDataById(canteenId);
    if (!canteen) {
      return res.status(404).json({ code: 0, message: 'Canteen data not found.' });
    }

    return res.json({ code: 1, message: 'Canteen data fetched Successfully.', data: canteen });
  } catch (err) {
    console.error('getCanteenById error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server error.' });
  }
}

async function getAllCategories(req, res) {
  try {
    const categories = await itemsCRUD.getAllCategories(); // [{name, poster}]
    return res.json({ code: 1, message: 'Categories fetched successfully.', data: categories || [] });
  } catch (err) {
    console.error('getAllCategories error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

async function getCanteenCategories(req, res) {
  const canteenId = req.params.canteen_id;

  if (!canteenId) {
    return res.status(400).json({ code: 0, message: 'Canteen Id is required.' });
  }

  try {
    const categories = await itemsCRUD.getCategoryCanteen(canteenId);
    return res.json({ code: 1, message: 'Categories fetched successfully.', data: categories || [] });
  } catch (err) {
    console.error('getCanteenCategories error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error.' });
  }
}

module.exports = {
  getCanteens,
  getCanteenById,
  getAllCategories,
  getCanteenCategories,
};