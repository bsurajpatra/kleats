const db = require('../../Config/mysqlDb.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { refreshTelegramIdsCache } = require('../../Services/telegram.js');

async function getCanteenProfile(req, res) {
  let conn;
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    conn = await db.getConnection();
    const [rows] = await conn.query(
      `SELECT CanteenId, username, CanteenName, email, phone, Location, fromTime, ToTime, prepTime, accessTo, isOpen, poster, upiId, telegramIds, telegramOrderNotify 
       FROM canteen WHERE CanteenId = ?`,
      [CanteenId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ code: -1, message: 'Canteen not found.' });
    }

    const c = rows[0];

    // Parse telegramIds
    let tgIds = [];
    try {
      if (typeof c.telegramIds === 'string') {
        tgIds = JSON.parse(c.telegramIds);
      } else if (Array.isArray(c.telegramIds)) {
        tgIds = c.telegramIds;
      }
    } catch (_) {}

    const data = {
      CanteenId: Number(c.CanteenId),
      canteenId: Number(c.CanteenId),
      username: c.username || '',
      CanteenName: c.CanteenName || `Canteen #${c.CanteenId}`,
      email: c.email || '',
      phone: c.phone || '',
      Location: c.Location || '',
      fromTime: c.fromTime || '08:00',
      ToTime: c.ToTime || '22:00',
      prepTime: c.prepTime || '15-20 mins',
      accessTo: c.accessTo || 'ALL',
      isOpen: c.isOpen !== 0,
      poster: c.poster || '/images/canteens/kl_adda.png',
      upiId: c.upiId || '',
      telegramIds: tgIds,
      telegramId: tgIds.join(', '),
      telegramOrderNotify: c.telegramOrderNotify !== 0
    };

    return res.status(200).json({
      code: 1,
      message: 'Canteen profile fetched successfully',
      data
    });
  } catch (err) {
    console.error('getCanteenProfile error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

async function updateCanteenProfile(req, res) {
  let conn;
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    const {
      CanteenName,
      email,
      phone,
      Location,
      fromTime,
      ToTime,
      prepTime,
      isOpen,
      upiId,
      poster,
      telegramIds,
      telegramId,
      telegramOrderNotify
    } = req.body;

    const updates = [];
    const values = [];

    if (CanteenName !== undefined) {
      updates.push('CanteenName = ?');
      values.push(String(CanteenName).trim());
    }
    if (email !== undefined) {
      updates.push('email = ?');
      values.push(String(email).trim().toLowerCase());
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      values.push(String(phone).trim());
    }
    if (Location !== undefined) {
      updates.push('Location = ?');
      values.push(String(Location).trim());
    }
    if (fromTime !== undefined) {
      updates.push('fromTime = ?');
      values.push(String(fromTime).trim());
    }
    if (ToTime !== undefined) {
      updates.push('ToTime = ?');
      values.push(String(ToTime).trim());
    }
    if (prepTime !== undefined) {
      updates.push('prepTime = ?');
      values.push(String(prepTime).trim());
    }
    if (isOpen !== undefined) {
      updates.push('isOpen = ?');
      values.push(isOpen ? 1 : 0);
    }
    if (upiId !== undefined) {
      updates.push('upiId = ?');
      values.push(String(upiId).trim());
    }
    if (poster !== undefined) {
      updates.push('poster = ?');
      values.push(String(poster).trim());
    }

    let parsedTgIds = null;
    if (telegramIds !== undefined || telegramId !== undefined) {
      const raw = telegramIds !== undefined ? telegramIds : telegramId;
      if (Array.isArray(raw)) {
        parsedTgIds = raw.map(x => String(x).trim()).filter(Boolean);
      } else if (typeof raw === 'string') {
        parsedTgIds = raw.split(',').map(x => x.trim()).filter(Boolean);
      }
      if (parsedTgIds !== null) {
        updates.push('telegramIds = ?');
        values.push(JSON.stringify(parsedTgIds));
      }
    }

    if (telegramOrderNotify !== undefined) {
      updates.push('telegramOrderNotify = ?');
      values.push(telegramOrderNotify ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ code: 0, message: 'No valid fields provided for update.' });
    }

    conn = await db.getConnection();
    values.push(CanteenId);
    await conn.query(`UPDATE canteen SET ${updates.join(', ')} WHERE CanteenId = ?`, values);

    // Refresh telegram cache immediately if telegram settings changed
    if (parsedTgIds !== null || telegramOrderNotify !== undefined) {
      await refreshTelegramIdsCache().catch(() => {});
    }

    return res.status(200).json({
      code: 1,
      message: 'Canteen profile updated successfully'
    });
  } catch (err) {
    console.error('updateCanteenProfile error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

async function resetCanteenPassword(req, res) {
  let conn;
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ code: 0, message: 'Both current password and new password are required.' });
    }

    if (String(newPassword).trim().length < 6) {
      return res.status(400).json({ code: 0, message: 'New password must be at least 6 characters long.' });
    }

    conn = await db.getConnection();
    const [rows] = await conn.query('SELECT password FROM canteen WHERE CanteenId = ?', [CanteenId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ code: -1, message: 'Canteen not found.' });
    }

    const currentHash = rows[0].password;
    let matches = false;
    if (currentHash && (currentHash.startsWith('$2a$') || currentHash.startsWith('$2b$') || currentHash.startsWith('$2y$'))) {
      matches = await bcrypt.compare(currentPassword, currentHash);
    } else {
      matches = currentPassword === currentHash;
    }

    if (!matches) {
      return res.status(401).json({ code: 0, message: 'Current password does not match.' });
    }

    const newHash = await bcrypt.hash(String(newPassword).trim(), 10);
    await conn.query('UPDATE canteen SET password = ? WHERE CanteenId = ?', [newHash, CanteenId]);

    return res.status(200).json({
      code: 1,
      message: 'Password reset successfully!'
    });
  } catch (err) {
    console.error('resetCanteenPassword error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
}

async function uploadCanteenPhoto(req, res) {
  let conn;
  try {
    const CanteenId = req.payload?.CanteenId;
    if (!CanteenId) {
      return res.status(401).json({ code: -1, message: 'Unauthorized / CanteenId missing from token' });
    }

    let posterUrl = req.body?.poster;

    if (req.files && (req.files.photo || req.files.poster || req.files.file)) {
      const file = req.files.photo || req.files.poster || req.files.file;
      const ext = path.extname(file.name) || '.png';
      const fileName = `canteen_${CanteenId}_${Date.now()}${ext}`;
      const canteensDir = path.join(__dirname, '../../public/images/canteens');
      if (!fs.existsSync(canteensDir)) {
        fs.mkdirSync(canteensDir, { recursive: true });
      }
      const absPath = path.join(canteensDir, fileName);
      await file.mv(absPath);
      posterUrl = `/images/canteens/${fileName}`;
    }

    if (!posterUrl) {
      return res.status(400).json({ code: 0, message: 'No photo file or poster URL provided.' });
    }

    conn = await db.getConnection();
    await conn.query('UPDATE canteen SET poster = ? WHERE CanteenId = ?', [posterUrl, CanteenId]);

    return res.status(200).json({
      code: 1,
      message: 'Canteen photo updated successfully',
      poster: posterUrl
    });
  } catch (err) {
    console.error('uploadCanteenPhoto error:', err);
    return res.status(500).json({ code: -1, message: 'Failed to upload photo.' });
  } finally {
    if (conn) conn.release();
  }
}

module.exports = {
  getCanteenProfile,
  updateCanteenProfile,
  updateCanteenTimings: updateCanteenProfile, // alias for backward compatibility
  resetCanteenPassword,
  uploadCanteenPhoto
};
