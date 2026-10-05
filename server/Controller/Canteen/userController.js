const db=require('../../Config/mysqlDb');

async function getUserProfile(req, res) {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(400).json({ code: 0, message: 'Missing userId parameter' });
    }

    const [rows] = await db.query('SELECT * FROM users WHERE userId = ? LIMIT 1', [userId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ code: 0, message: 'User not found' });
    }

    const u = rows[0];
    const userProfile = {
      userId: u.userId,
      name: u.name,
      email: u.email,
      phoneNo: u.phoneNo,
      cId: u.cId,
      role: u.role,
      DayOrHos: u.DayOrHos
    };
    return res.status(200).json({ code: 1, data: userProfile });
  } catch (err) {
    console.error('getUserProfile error:', err);
    return res.status(500).json({ code: -1, message: 'Internal Server Error' });
  }
}

module.exports = {
  getUserProfile
};