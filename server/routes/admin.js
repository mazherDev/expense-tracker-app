const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

const router = express.Router();

// Every route in this file requires a logged-in ADMIN
router.use(authMiddleware, adminMiddleware);

const VALID_TYPES = ['Income', 'Expense'];

// -----------------------------------------------------
// GET /api/admin/stats
// Totals for the whole system
// -----------------------------------------------------
router.get('/stats', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM Users) AS totalUsers,
         (SELECT COUNT(*) FROM Transactions) AS totalTransactions,
         (SELECT COALESCE(SUM(Amount), 0) FROM Transactions WHERE Type = 'Income') AS totalIncome,
         (SELECT COALESCE(SUM(Amount), 0) FROM Transactions WHERE Type = 'Expense') AS totalExpense`
    );

    return res.json({
      totalUsers: Number(rows[0].totalUsers),
      totalTransactions: Number(rows[0].totalTransactions),
      totalIncome: Number(rows[0].totalIncome),
      totalExpense: Number(rows[0].totalExpense),
    });
  } catch (error) {
    console.error('Admin stats error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// GET /api/admin/users
// All users with their transaction counts
// -----------------------------------------------------
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.UserID, u.Name, u.Email, u.Role,
              COUNT(t.TransactionID) AS transactionCount
       FROM Users u
       LEFT JOIN Transactions t ON t.UserID = u.UserID
       GROUP BY u.UserID, u.Name, u.Email, u.Role
       ORDER BY u.UserID`
    );

    const users = rows.map((row) => ({
      id: row.UserID,
      name: row.Name,
      email: row.Email,
      role: row.Role,
      transactionCount: Number(row.transactionCount),
    }));

    return res.json({ users });
  } catch (error) {
    console.error('Admin users error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// DELETE /api/admin/users/:id
// Also deletes the user's transactions, categories and budgets (foreign key cascade)
// -----------------------------------------------------
router.delete('/users/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

        const [target] = await pool.query('SELECT Role FROM Users WHERE UserID = ?', [id]);
    if (target.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (target[0].Role === 'Admin') {
      return res.status(400).json({ message: 'Admin account cannot be deleted' });
    }

    const [result] = await pool.query('DELETE FROM Users WHERE UserID = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Admin delete user error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// GET /api/admin/categories
// Global (default) categories, with how many transactions use each
// -----------------------------------------------------
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.CategoryID, c.CategoryName, c.CategoryType,
              COUNT(t.TransactionID) AS usageCount
       FROM Categories c
       LEFT JOIN Transactions t ON t.CategoryID = c.CategoryID
       WHERE c.UserID IS NULL
       GROUP BY c.CategoryID, c.CategoryName, c.CategoryType
       ORDER BY c.CategoryType, c.CategoryName`
    );

    const categories = rows.map((row) => ({
      id: row.CategoryID,
      name: row.CategoryName,
      type: row.CategoryType,
      usageCount: Number(row.usageCount),
    }));

    return res.json({ categories });
  } catch (error) {
    console.error('Admin categories error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// POST /api/admin/categories
// Body: { categoryName, categoryType }  -> creates a global category (UserID = NULL)
// -----------------------------------------------------
router.post('/categories', async (req, res) => {
  try {
    const name = String(req.body?.categoryName ?? '').trim();
    const type = String(req.body?.categoryType ?? '').trim();

    if (!name) {
      return res.status(400).json({ message: 'Category name is required' });
    }
    if (name.length > 100) {
      return res.status(400).json({ message: 'Category name must be 100 characters or less' });
    }
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ message: 'Category type must be Income or Expense' });
    }

    const [existing] = await pool.query(
      'SELECT CategoryID FROM Categories WHERE UserID IS NULL AND CategoryName = ? AND CategoryType = ?',
      [name, type]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    const [insert] = await pool.query(
      'INSERT INTO Categories (CategoryName, CategoryType, UserID) VALUES (?, ?, NULL)',
      [name, type]
    );

    return res.status(201).json({
      message: 'Default category added successfully',
      category: { id: insert.insertId, name, type, usageCount: 0 },
    });
  } catch (error) {
    console.error('Admin add category error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// DELETE /api/admin/categories/:id
// Only global categories, and only if not used in transactions
// -----------------------------------------------------
router.delete('/categories/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid category id' });
    }

    const [rows] = await pool.query(
      'SELECT CategoryID FROM Categories WHERE CategoryID = ? AND UserID IS NULL',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Default category not found' });
    }

    const [usage] = await pool.query(
      'SELECT COUNT(*) AS total FROM Transactions WHERE CategoryID = ?',
      [id]
    );
    if (usage[0].total > 0) {
      return res.status(409).json({ message: 'Category is in use, cannot delete' });
    }

    await pool.query('DELETE FROM Categories WHERE CategoryID = ? AND UserID IS NULL', [id]);

    return res.json({ message: 'Default category deleted successfully' });
  } catch (error) {
    // Safety net: the database foreign key also blocks deleting a used category
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ message: 'Category is in use, cannot delete' });
    }
    console.error('Admin delete category error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;