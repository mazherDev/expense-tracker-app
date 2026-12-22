require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { pool, testConnection } = require('./db');
const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const transactionRoutes = require('./routes/transactions');
const budgetRoutes = require('./routes/budgets');
const reportRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');


const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

app.use(helmet());

const allowedOrigins = [
  'https://expense-tracker-app-ten.vercel.app',
  'http://localhost:5173',
  'http://localhost:5000',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
];

app.use(
  cors({
    origin: function (origin, callback) {
      // Android app / Postman se origin nahi aata, us ko allow karo
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
  })
);

app.use(express.json({ limit: '10kb' }));

app.get('/', (req, res) => {
  res.json({ message: 'Expense Tracker API is running' });
});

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
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// Local / hotspot Android: listen chalega
// Vercel: listen nahi chalega, neeche wala export chalega
if (process.env.VERCEL !== '1') {
  app.listen(PORT, '0.0.0.0', async () => {
    console.log(`Server running on http://localhost:${PORT}`);
    await testConnection();
  });
}

module.exports = app;