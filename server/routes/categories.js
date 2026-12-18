const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in user
router.use(authMiddleware);

const VALID_TYPES = ['Income', 'Expense'];

// Converts a database row into the object sent to the frontend
function formatCategory(row) {
  return {
    id: row.CategoryID,
    name: row.CategoryName,
    type: row.CategoryType,
    isDefault: row.UserID === null,
  };
}

// Validates and cleans the request body
function validateCategory(body) {
  const name = String(body?.categoryName ?? '').trim();
  const type = String(body?.categoryType ?? '').trim();

  if (!name) {
    return { error: 'Category name is required' };
  }
  if (name.length > 100) {
    return { error: 'Category name must be 100 characters or less' };
  }
  if (!VALID_TYPES.includes(type)) {
    return { error: 'Category type must be Income or Expense' };
  }
  return { name, type };
}

// Is there already a default or own category with this name and type?
async function categoryNameExists(name, type, userId, excludeId = 0) {
  const [rows] = await pool.query(
    `SELECT CategoryID FROM Categories
     WHERE CategoryName = ? AND CategoryType = ?
       AND (UserID IS NULL OR UserID = ?)
       AND CategoryID <> ?`,
    [name, type, userId, excludeId]
  );
  return rows.length > 0;
}

// How many transactions use this category?
async function countTransactions(categoryId) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS total FROM Transactions WHERE CategoryID = ?',
    [categoryId]
  );
  return rows[0].total;
}

// -----------------------------------------------------
// GET /api/categories
// Default (global) categories + the logged-in user's own categories
// -----------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT CategoryID, CategoryName, CategoryType, UserID
       FROM Categories
       WHERE UserID IS NULL OR UserID = ?
       ORDER BY CategoryType, CategoryName`,
      [req.user.id]
    );
    return res.json({ categories: rows.map(formatCategory) });
  } catch (error) {
    console.error('Get categories error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// POST /api/categories
// Body: { categoryName, categoryType }
// -----------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const result = validateCategory(req.body);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    const { name, type } = result;

    if (await categoryNameExists(name, type, req.user.id)) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    const [insert] = await pool.query(
      'INSERT INTO Categories (CategoryName, CategoryType, UserID) VALUES (?, ?, ?)',
      [name, type, req.user.id]
    );

    return res.status(201).json({
      message: 'Category added successfully',
      category: { id: insert.insertId, name, type, isDefault: false },
    });
  } catch (error) {
    console.error('Add category error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// PUT /api/categories/:id
// Only the user's own categories can be edited
// -----------------------------------------------------
router.put('/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid category id' });
    }

    const [rows] = await pool.query(
      'SELECT CategoryID, CategoryName, CategoryType, UserID FROM Categories WHERE CategoryID = ?',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const category = rows[0];

    if (category.UserID === null) {
      return res.status(403).json({ message: 'Default categories cannot be edited' });
    }
    if (category.UserID !== req.user.id) {
      // Another user's category: behave as if it does not exist
      return res.status(404).json({ message: 'Category not found' });
    }

    const result = validateCategory(req.body);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    const { name, type } = result;

    // Changing Income/Expense type would break existing transactions
    if (type !== category.CategoryType && (await countTransactions(id)) > 0) {
      return res.status(409).json({
        message: 'Category is in use, its type cannot be changed',
      });
    }

    if (await categoryNameExists(name, type, req.user.id, id)) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    await pool.query(
      'UPDATE Categories SET CategoryName = ?, CategoryType = ? WHERE CategoryID = ? AND UserID = ?',
      [name, type, id, req.user.id]
    );

    return res.json({
      message: 'Category updated successfully',
      category: { id, name, type, isDefault: false },
    });
  } catch (error) {
    console.error('Update category error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// DELETE /api/categories/:id
// Only the user's own categories, and only if not used in transactions
// -----------------------------------------------------
router.delete('/:id', async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid category id' });
    }

    const [rows] = await pool.query(
      'SELECT CategoryID, UserID FROM Categories WHERE CategoryID = ?',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const category = rows[0];

    if (category.UserID === null) {
      return res.status(403).json({ message: 'Default categories cannot be deleted' });
    }
    if (category.UserID !== req.user.id) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if ((await countTransactions(id)) > 0) {
      return res.status(409).json({ message: 'Category is in use, cannot delete' });
    }

    await pool.query('DELETE FROM Categories WHERE CategoryID = ? AND UserID = ?', [
      id,
      req.user.id,
    ]);

    return res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    // Safety net: the database foreign key also blocks deleting a used category
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ message: 'Category is in use, cannot delete' });
    }
    console.error('Delete category error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;