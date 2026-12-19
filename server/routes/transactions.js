const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in user
router.use(authMiddleware);

const VALID_TYPES = ['Income', 'Expense'];
const MAX_AMOUNT = 99999999.99; // DECIMAL(10,2) limit

// The date is formatted by MySQL as 'YYYY-MM-DD' so there are no timezone shifts
const SELECT_FIELDS =
  "t.TransactionID, t.Type, t.Amount, t.CategoryID, " +
  "DATE_FORMAT(t.`Date`, '%Y-%m-%d') AS TxDate, t.Note, c.CategoryName";

// Converts a database row into the object sent to the frontend
function formatTransaction(row) {
  return {
    id: row.TransactionID,
    type: row.Type,
    amount: Number(row.Amount),
    categoryId: row.CategoryID,
    categoryName: row.CategoryName,
    date: row.TxDate,
    note: row.Note || '',
  };
}

// Checks that a string is a real date in YYYY-MM-DD format
function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// Validates the request body and the chosen category
async function validateTransaction(body, userId) {
  const type = String(body?.type ?? '').trim();
  const amount = Math.round(Number(body?.amount) * 100) / 100;
  const categoryId = Number.parseInt(body?.categoryId, 10);
  const date = String(body?.date ?? '').trim();
  const note = String(body?.note ?? '').trim();

  if (!VALID_TYPES.includes(type)) {
    return { error: 'Type must be Income or Expense' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Amount must be greater than 0' };
  }
  if (amount > MAX_AMOUNT) {
    return { error: 'Amount is too large' };
  }
  if (!Number.isInteger(categoryId)) {
    return { error: 'Category is required' };
  }
  if (!date) {
    return { error: 'Date is required' };
  }
  if (!isValidDate(date)) {
    return { error: 'Date must be a valid date' };
  }
  if (note.length > 255) {
    return { error: 'Note must be 255 characters or less' };
  }

  // Category must be a default category or the user's own, and match the type
  const [rows] = await pool.query(
    `SELECT CategoryID, CategoryType FROM Categories
     WHERE CategoryID = ? AND (UserID IS NULL OR UserID = ?)`,
    [categoryId, userId]
  );
  if (rows.length === 0) {
    return { error: 'Category not found' };
  }
  if (rows[0].CategoryType !== type) {
    return { error: 'Category does not match the transaction type' };
  }

  return { data: { type, amount, categoryId, date, note: note || null } };
}

// -----------------------------------------------------
// GET /api/transactions/summary
// MUST stay above the /:id routes
// -----------------------------------------------------
router.get('/summary', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN Type = 'Income'  THEN Amount END), 0) AS totalIncome,
         COALESCE(SUM(CASE WHEN Type = 'Expense' THEN Amount END), 0) AS totalExpense
       FROM Transactions
       WHERE UserID = ?`,
      [req.user.id]
    );

    const totalIncome = Number(rows[0].totalIncome);
    const totalExpense = Number(rows[0].totalExpense);
    const totalBalance = Math.round((totalIncome - totalExpense) * 100) / 100;

    return res.json({ totalIncome, totalExpense, totalBalance });
  } catch (error) {
    console.error('Summary error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// GET /api/transactions
// Optional: ?limit=5 (used by the Dashboard for recent transactions)
// -----------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const params = [req.user.id];
    let limitClause = '';

    if (req.query.limit !== undefined) {
      const limit = Number.parseInt(req.query.limit, 10);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ message: 'Invalid limit' });
      }
      limitClause = ' LIMIT ?';
      params.push(limit);
    }

    const [rows] = await pool.query(
      `SELECT ${SELECT_FIELDS}
       FROM Transactions t
       JOIN Categories c ON c.CategoryID = t.CategoryID
       WHERE t.UserID = ?
       ORDER BY t.\`Date\` DESC, t.TransactionID DESC${limitClause}`,
      params
    );

    return res.json({ transactions: rows.map(formatTransaction) });
  } catch (error) {
    console.error('Get transactions error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// POST /api/transactions
// Body: { type, amount, categoryId, date, note }
// -----------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const result = await validateTransaction(req.body, req.user.id);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    const { type, amount, categoryId, date, note } = result.data;

    const [insert] = await pool.query(
      `INSERT INTO Transactions (UserID, Type, Amount, CategoryID, \`Date\`, Note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, type, amount, categoryId, date, note]
    );

    return res.status(201).json({
      message: 'Transaction added successfully',
      transaction: { id: insert.insertId },
    });
  } catch (error) {
    console.error('Add transaction error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// PUT /api/transactions/:id
// Only the user's own transactions can be edited
// -----------------------------------------------------
router.put('/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid transaction id' });
    }

    const [existing] = await pool.query(
      'SELECT TransactionID FROM Transactions WHERE TransactionID = ? AND UserID = ?',
      [id, req.user.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const result = await validateTransaction(req.body, req.user.id);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    const { type, amount, categoryId, date, note } = result.data;

    await pool.query(
      `UPDATE Transactions
       SET Type = ?, Amount = ?, CategoryID = ?, \`Date\` = ?, Note = ?
       WHERE TransactionID = ? AND UserID = ?`,
      [type, amount, categoryId, date, note, id, req.user.id]
    );

    return res.json({ message: 'Transaction updated successfully' });
  } catch (error) {
    console.error('Update transaction error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// DELETE /api/transactions/:id
// Only the user's own transactions can be deleted
// -----------------------------------------------------
router.delete('/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid transaction id' });
    }

    const [result] = await pool.query(
      'DELETE FROM Transactions WHERE TransactionID = ? AND UserID = ?',
      [id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    return res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    console.error('Delete transaction error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;