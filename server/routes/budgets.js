const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in user
router.use(authMiddleware);

const MAX_AMOUNT = 99999999.99; // DECIMAL(10,2) limit

// Current month as 'YYYY-MM' (example: '2026-12')
function getCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// First day of the month and first day of the next month (for date filtering)
function getMonthRange(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;

  return {
    start: `${year}-${String(monthNumber).padStart(2, '0')}-01`,
    end: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
  };
}

// Builds the budget summary for the current month
async function buildCurrentBudget(userId) {
  const month = getCurrentMonth();
  const { start, end } = getMonthRange(month);

  const [budgetRows] = await pool.query(
    'SELECT Amount FROM Budgets WHERE UserID = ? AND `Month` = ?',
    [userId, month]
  );

  // Only Expense transactions of the current month (not all time)
  const [spentRows] = await pool.query(
    `SELECT COALESCE(SUM(Amount), 0) AS spent
     FROM Transactions
     WHERE UserID = ? AND Type = 'Expense' AND \`Date\` >= ? AND \`Date\` < ?`,
    [userId, start, end]
  );

  const spent = Number(spentRows[0].spent);
  const hasBudget = budgetRows.length > 0;
  const budgetAmount = hasBudget ? Number(budgetRows[0].Amount) : 0;

  let remaining = 0;
  let percentage = 0;
  let status = 'none';

  if (hasBudget && budgetAmount > 0) {
    // Whole-number math in paisa avoids decimal rounding errors
    const spentPaisa = Math.round(spent * 100);
    const budgetPaisa = Math.round(budgetAmount * 100);

    remaining = (budgetPaisa - spentPaisa) / 100;
    percentage = Math.floor((spentPaisa * 100) / budgetPaisa);

    if (percentage >= 100) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    } else {
      status = 'safe';
    }
  }

  return { month, hasBudget, budgetAmount, spent, remaining, percentage, status };
}

// -----------------------------------------------------
// GET /api/budgets/current
// -----------------------------------------------------
router.get('/current', async (req, res) => {
  try {
    const budget = await buildCurrentBudget(req.user.id);
    return res.json({ budget });
  } catch (error) {
    console.error('Get budget error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// POST /api/budgets
// Body: { amount }
// Sets the budget for the current month, or updates it if it already exists
// -----------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Budget amount must be greater than 0' });
    }
    if (amount > MAX_AMOUNT) {
      return res.status(400).json({ message: 'Budget amount is too large' });
    }

    const month = getCurrentMonth();

    // The unique key (UserID, Month) from Step 2 prevents duplicate rows:
    // a new month inserts a row, an existing month updates the amount.
    await pool.query(
      `INSERT INTO Budgets (UserID, \`Month\`, Amount)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE Amount = VALUES(Amount)`,
      [req.user.id, month, amount]
    );

    const budget = await buildCurrentBudget(req.user.id);
    return res.json({ message: 'Budget saved successfully', budget });
  } catch (error) {
    console.error('Save budget error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;