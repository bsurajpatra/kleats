const jwt = require("jsonwebtoken");
const SECRET_KEY = process.env.SECRET_KEY;

const verifyToken = (req, res, next) => {
  let token = req.headers["authorization"];

  if (!token && req.cookies?.auth_token_lunchbox_admin) {
    token = req.cookies.auth_token_lunchbox_admin;
  }

  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  if (typeof token === 'string' && token.toLowerCase().startsWith('bearer ')) {
    token = token.slice(7).trim();
  }

  try {
    const secret = process.env.SECRET_KEY || SECRET_KEY || "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const decoded = jwt.verify(token, secret);
    req.payload = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ code: -1, message: "Invalid token." });
  }
};

// const verifyToken=(req,res,next)=>{
//   const token = req.headers["authorization"];
//   console.log("Middle Ware",token);
//   req.payload="Praneeth";
//   console.log(req);
//   next();
// }

module.exports = verifyToken