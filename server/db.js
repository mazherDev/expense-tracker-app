const mysql = require('mysql2/promise');
require('dotenv').config();

// SSL is used only when DB_SSL=true (Render + TiDB).
// On your laptop with XAMPP, DB_SSL is not set, so no SSL is used.
const useSsl = process.env.DB_SSL === 'true';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'expense_tracker',
  ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  connectTimeout: 20000, // the online database can be slow to wake up
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
});

// Test the connection once at startup
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log(
      'MySQL connected to database:',
      process.env.DB_NAME || 'expense_tracker',
      useSsl ? '(SSL on)' : '(SSL off)'
    );
    connection.release();
    return true;
  } catch (error) {
    console.error('MySQL connection failed:', error.message);
    return false;
  }
}

module.exports = { pool, testConnection };