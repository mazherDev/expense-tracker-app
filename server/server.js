require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool, testConnection } = require('./db');
const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const transactionRoutes = require('./routes/transactions');
const budgetRoutes = require('./routes/budgets');
const reportRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors()); // allows requests from the React app and the Android (Capacitor) app
app.use(express.json());

// Root route: checks the server is running
app.get('/', (req, res) => {
  res.json({ message: 'Expense Tracker API is running' });
});

// Health route: checks server AND database
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS result');
    res.json({
      status: 'ok',
      server: 'running',
      database: 'connected',
      dbResult: rows[0].result,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      server: 'running',
      database: 'not connected',
      error: error.message,
    });
  }
});

// Auth routes: /api/auth/register and /api/auth/login
app.use('/api/auth', authRoutes);

// Category routes (protected): /api/categories
app.use('/api/categories', categoryRoutes);

// Transaction routes (protected): /api/transactions
app.use('/api/transactions', transactionRoutes);

// Budget routes (protected): /api/budgets
app.use('/api/budgets', budgetRoutes);

// Report routes (protected): /api/reports
app.use('/api/reports', reportRoutes);

// Admin routes (protected, admin only): /api/admin
app.use('/api/admin', adminRoutes);

// Listen on all network interfaces so a phone/emulator can reach it later
app.listen(PORT, '0.0.0.0', async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  await testConnection();
});