const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in user
router.use(authMiddleware);

const VALID_PERIODS = ['daily', 'weekly', 'monthly'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// Date -> 'YYYY-MM-DD' using local time (no timezone shift)
function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Daily = today, Weekly = last 7 days (including today), Monthly = current month
function getPeriodRange(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === 'daily') {
    return { from: toISODate(today), to: toISODate(today) };
  }

  if (period === 'weekly') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    return { from: toISODate(start), to: toISODate(today) };
  }

  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  return { from: toISODate(first), to: toISODate(last) };
}

// Last 6 months (including the current month): income vs expense
async function buildMonthlyTrend(userId) {
  const now = new Date();
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(\`Date\`, '%Y-%m') AS ym,
            COALESCE(SUM(CASE WHEN Type = 'Income'  THEN Amount END), 0) AS income,
            COALESCE(SUM(CASE WHEN Type = 'Expense' THEN Amount END), 0) AS expense
     FROM Transactions
     WHERE UserID = ? AND \`Date\` >= ? AND \`Date\` <= ?
     GROUP BY ym`,
    [userId, toISODate(firstMonth), toISODate(lastDay)]
  );

  const byMonth = {};
  rows.forEach((row) => {
    byMonth[row.ym] = { income: Number(row.income), expense: Number(row.expense) };
  });

  // Always return 6 months, with 0 for months that have no transactions
  const trend = [];
  for (let i = 0; i < 6; i += 1) {
    const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + i, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const values = byMonth[key] || { income: 0, expense: 0 };

    trend.push({
      month: key,
      label: `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
      income: values.income,
      expense: values.expense,
    });
  }
  return trend;
}

// -----------------------------------------------------
// GET /api/reports?period=daily|weekly|monthly
// -----------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const period = req.query.period === undefined ? 'monthly' : String(req.query.period);

    if (!VALID_PERIODS.includes(period)) {
      return res
        .status(400)
        .json({ message: 'Period must be daily, weekly or monthly' });
    }

    const userId = req.user.id;
    const { from, to } = getPeriodRange(period);

    // Totals for the selected period
    const [totalRows] = await pool.query(
      `SELECT
         COUNT(*) AS transactionCount,
         COALESCE(SUM(CASE WHEN Type = 'Income'  THEN Amount END), 0) AS totalIncome,
         COALESCE(SUM(CASE WHEN Type = 'Expense' THEN Amount END), 0) AS totalExpense
       FROM Transactions
       WHERE UserID = ? AND \`Date\` >= ? AND \`Date\` <= ?`,
      [userId, from, to]
    );

    const totalIncome = Number(totalRows[0].totalIncome);
    const totalExpense = Number(totalRows[0].totalExpense);
    const transactionCount = Number(totalRows[0].transactionCount);
    const savings = (Math.round(totalIncome * 100) - Math.round(totalExpense * 100)) / 100;

    // Expense total per category (for the pie chart)
    const [categoryRows] = await pool.query(
      `SELECT c.CategoryName AS name, SUM(t.Amount) AS total
       FROM Transactions t
       JOIN Categories c ON c.CategoryID = t.CategoryID
       WHERE t.UserID = ? AND t.Type = 'Expense'
         AND t.\`Date\` >= ? AND t.\`Date\` <= ?
       GROUP BY c.CategoryID, c.CategoryName
       ORDER BY total DESC`,
      [userId, from, to]
    );

    const categoryWiseExpense = categoryRows.map((row) => ({
      name: row.name,
      total: Number(row.total),
    }));

    // Last 6 months (for the bar chart)
    const monthlyTrend = await buildMonthlyTrend(userId);

    return res.json({
      period,
      from,
      to,
      transactionCount,
      totalIncome,
      totalExpense,
      savings,
      categoryWiseExpense,
      monthlyTrend,
    });
  } catch (error) {
    console.error('Reports error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;