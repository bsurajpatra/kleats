const mysql=require("mysql2/promise")

const connection = mysql.createPool({
  host: process.env.mysql_host || '127.0.0.1',
  port: Number(process.env.mysql_port) || 3306,
  database: process.env.mysql_database,
  user: process.env.mysql_user,
  password: process.env.mysql_password,
  waitForConnections: true,
  connectionLimit: 25,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  timezone: '+05:30',
  connectTimeout: 20000
});

connection
  .getConnection()
  .then((connection) => {
    // Use the connection
    console.log("Connection ID:", connection.threadId);
    connection.release();
  })
  .catch((error) => {
    console.error("Error acquiring connection:", error.message);
    console.log(error);
  });

module.exports = connection;