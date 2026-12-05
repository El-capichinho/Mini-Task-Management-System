const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "mini_task_management",
  allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
    (process.env.DB_HOST || "localhost").toLowerCase()
  ),
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE columns as "YYYY-MM-DD" strings instead of JS Date objects,
  // which would shift by timezone when serialised to JSON.
  dateStrings: true
});

module.exports = pool;