const mysql = require('mysql2/promise');
require('dotenv').config();

// SSL is used only when DB_SSL=true (Vercel + TiDB).
// On your laptop with XAMPP, DB_SSL is not set, so no SSL is used.
const useSsl = process.env.DB_SSL === 'true';
const isVercel = process.env.VERCEL === '1';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'expense_tracker',
  ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  connectTimeout: 20000,
  waitForConnections: true,
  connectionLimit: isVercel ? 2 : 10,
  maxIdle: isVercel ? 1 : 10,
  idleTimeout: 60000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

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