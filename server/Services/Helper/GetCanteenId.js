const db = require('../../Config/mysqlDb');

async function getIds() {
    let conn;
    try {
        conn = await db.getConnection();
        const query = `SELECT CanteenId FROM canteen`;
        const [result] = await conn.query(query);
        return result.map(row => row.CanteenId);
    } catch (err) {
        console.error('getIds error:', err);
        throw new Error("Internal Server err.");
    } finally {
        if (conn) conn.release();
    }
}

module.exports = {
    getIds,
};
