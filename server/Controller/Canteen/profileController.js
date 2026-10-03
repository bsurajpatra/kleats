const db = require('../../Config/mysqlDb.js');
const fs = require('fs');
const path = require('path');

async function getCanteenProfile(req, res) {
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    let conn;
    let canteenRow = null;
    try {
      conn = await db.getConnection();
      const [rows] = await conn.query(
        'SELECT CanteenId, username, CanteenName, Location, fromTime, ToTime, accessTo, poster FROM canteen WHERE CanteenId = ?',
        [CanteenId]
      );
      if (rows && rows.length > 0) {
        canteenRow = rows[0];
      }
    } catch (e) {
      console.error('getCanteenProfile db error:', e);
    } finally {
      if (conn) conn.release();
    }

    // Also read JSON file
    const jsonPath = path.join(__dirname, `../../Data/${CanteenId}.json`);
    let jsonData = {};
    if (fs.existsSync(jsonPath)) {
      try {
        jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      } catch (e) {}
    }

    const data = {
      CanteenId: Number(CanteenId),
      canteenId: Number(CanteenId),
      username: canteenRow?.username || jsonData.username || '',
      CanteenName: canteenRow?.CanteenName || jsonData.CanteenName || `Canteen #${CanteenId}`,
      Location: canteenRow?.Location || jsonData.Location || '',
      fromTime: canteenRow?.fromTime || jsonData.fromTime || '08:00',
      ToTime: canteenRow?.ToTime || jsonData.ToTime || '22:00',
      accessTo: canteenRow?.accessTo || jsonData.accessTo || 'ALL',
      poster: canteenRow?.poster || jsonData.poster || ''
    };

    return res.status(200).json({
      code: 1,
      message: 'Canteen profile fetched successfully',
      data
    });
  } catch (err) {
    console.error('getCanteenProfile error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  }
}

async function updateCanteenTimings(req, res) {
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    const { fromTime, ToTime, Location, CanteenName } = req.body;

    if (fromTime === undefined && ToTime === undefined && Location === undefined && CanteenName === undefined) {
      return res.status(400).json({ code: 0, message: 'At least one field (fromTime, ToTime, Location, CanteenName) is required.' });
    }

    let conn;
    try {
      conn = await db.getConnection();
      const updates = [];
      const values = [];

      if (fromTime !== undefined) {
        updates.push('fromTime = ?');
        values.push(String(fromTime).trim());
      }
      if (ToTime !== undefined) {
        updates.push('ToTime = ?');
        values.push(String(ToTime).trim());
      }
      if (Location !== undefined) {
        updates.push('Location = ?');
        values.push(String(Location).trim());
      }
      if (CanteenName !== undefined) {
        updates.push('CanteenName = ?');
        values.push(String(CanteenName).trim());
      }

      if (updates.length > 0) {
        values.push(CanteenId);
        await conn.query(`UPDATE canteen SET ${updates.join(', ')} WHERE CanteenId = ?`, values);
      }
    } catch (e) {
      console.error('updateCanteenTimings db error:', e);
    } finally {
      if (conn) conn.release();
    }

    // Update JSON file as well
    const jsonPath = path.join(__dirname, `../../Data/${CanteenId}.json`);
    let jsonData = {};
    if (fs.existsSync(jsonPath)) {
      try {
        jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      } catch (e) {}
    } else {
      jsonData = {
        canteenId: Number(CanteenId),
        CanteenName: CanteenName || `Canteen #${CanteenId}`,
        Location: Location || '',
        fromTime: fromTime || '08:00',
        ToTime: ToTime || '22:00',
        accessTo: 'ALL',
        poster: '',
        category: [],
        item: {}
      };
    }

    if (fromTime !== undefined) jsonData.fromTime = String(fromTime).trim();
    if (ToTime !== undefined) jsonData.ToTime = String(ToTime).trim();
    if (Location !== undefined) jsonData.Location = String(Location).trim();
    if (CanteenName !== undefined) jsonData.CanteenName = String(CanteenName).trim();

    try {
      fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2), 'utf8');
    } catch (e) {
      console.error('updateCanteenTimings json write error:', e);
    }

    return res.status(200).json({
      code: 1,
      message: 'Canteen operating hours and details updated successfully',
      data: {
        CanteenId: Number(CanteenId),
        canteenId: Number(CanteenId),
        CanteenName: jsonData.CanteenName,
        Location: jsonData.Location,
        fromTime: jsonData.fromTime,
        ToTime: jsonData.ToTime,
        poster: jsonData.poster
      }
    });
  } catch (err) {
    console.error('updateCanteenTimings error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  }
}

module.exports = {
  getCanteenProfile,
  updateCanteenTimings
};
