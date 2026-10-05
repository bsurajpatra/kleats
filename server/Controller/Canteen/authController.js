const db = require("../../Config/mysqlDb.js");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const isProduction = process.env.NODE_ENV === "production";

async function login(req, res) {
  let conn;
  try {
    const { CanteenId, username, identifier, Password, password } = req.body;
    const loginId = CanteenId || username || identifier;
    const loginPass = Password || password;
    console.log("Received login identifier:", loginId);

    // Basic checks
    if (!loginId || !loginPass) {
      return res.status(400).json({
        code: -1,
        message: "Canteen ID / Username and Password are required."
      });
    }

    conn = await db.getConnection();
    const query = "SELECT * FROM canteen WHERE CanteenId = ? OR username = ? OR LOWER(CanteenName) = LOWER(?)";
    const [result] = await conn.query(query, [loginId, loginId, loginId]);
    console.log("Query result:", result);

    if (result.length === 0) {
      return res.status(404).json({
        code: -1,
        message: "Canteen not found."
      });
    }

    const canteen = result[0];

    let passwordMatches = false;
    if (canteen.password && (canteen.password.startsWith('$2a$') || canteen.password.startsWith('$2b$') || canteen.password.startsWith('$2y$'))) {
      passwordMatches = await bcrypt.compare(loginPass, canteen.password);
    } else {
      passwordMatches = loginPass === canteen.password;
      if (passwordMatches) {
        const hashed = await bcrypt.hash(loginPass, 10);
        await conn.query('UPDATE canteen SET password = ? WHERE CanteenId = ?', [hashed, canteen.CanteenId]);
      }
    }

    if (!passwordMatches) {
      return res.status(401).json({
        code: 0,
        message: "Invalid Password."
      });
    }

    const token = jwt.sign(
      {
        CanteenId: canteen.CanteenId,
        role: 'admin',
      },
      process.env.SECRET_KEY,
      {
        algorithm: "HS512",
        expiresIn: "7d",
      }
    );

    return res.status(200).json({
      code: 1,
      message: "Login Successful",
      token
    });

  } catch (err) {
    console.error("Login Error:", err);
    return res.status(500).json({
      code: -1,
      message: "Internal Server Error"
    });
  } finally {
    if (conn) conn.release();
  }
}



async function logout(req, res) {
  try {
    res.clearCookie("auth_token_lunchbox_admin", {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "Strict" : "Lax",
    });

    return res.status(200).json({
      code: 1,
      message: "Logout successful."
    });

  } catch (err) {
    console.error("Logout error:", err);
    return res.status(500).json({
      code: -1,
      message: "Internal Server Error"
    });
  }
}


module.exports = {
  login,
  logout,
}