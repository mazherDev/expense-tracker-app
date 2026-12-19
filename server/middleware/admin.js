const { pool } = require('../db');

// Must be used AFTER authMiddleware (it needs req.user)
async function adminMiddleware(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT Role FROM Users WHERE UserID = ?', [req.user.id]);

    if (rows.length === 0 || rows[0].Role !== 'Admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    next();
  } catch (error) {
    console.error('Admin check error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
}

module.exports = adminMiddleware;