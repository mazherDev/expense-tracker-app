const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing in server/.env');
}

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALT_ROUNDS = 10;

function createToken(user) {
  return jwt.sign(
    { userId: user.UserID, role: user.Role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// -----------------------------------------------------
// POST /api/auth/register
// -----------------------------------------------------
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    const cleanName = String(name ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanPassword = String(password ?? '');

    // Validation
    if (!cleanName) {
      return res.status(400).json({ message: 'Name is required' });
    }
    if (cleanName.length > 100) {
      return res.status(400).json({ message: 'Name must be 100 characters or less' });
    }
    if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 150) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (cleanPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }
    if (cleanPassword.length > 72) {
      return res.status(400).json({ message: 'Password must be 72 characters or less' });
    }

    // Check if email already exists
    const [existing] = await pool.query(
      'SELECT UserID FROM Users WHERE Email = ?',
      [cleanEmail]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    // Hash the password (plain password is never saved)
    const passwordHash = await bcrypt.hash(cleanPassword, SALT_ROUNDS);

    // Role is always 'User' here. Admins are created manually later.
    const [result] = await pool.query(
      "INSERT INTO Users (Name, Email, PasswordHash, Role) VALUES (?, ?, ?, 'User')",
      [cleanName, cleanEmail, passwordHash]
    );

    return res.status(201).json({
      message: 'Registration successful',
      user: {
        id: result.insertId,
        name: cleanName,
        email: cleanEmail,
        role: 'User',
      },
    });
  } catch (error) {
    // Two requests with the same email at the same moment
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already registered' });
    }
    console.error('Register error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

// -----------------------------------------------------
// POST /api/auth/login
// -----------------------------------------------------
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanPassword = String(password ?? '');

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const [rows] = await pool.query(
      'SELECT UserID, Name, Email, PasswordHash, Role FROM Users WHERE Email = ?',
      [cleanEmail]
    );

    // Same message for "no such email" and "wrong password" (more secure)
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(cleanPassword, user.PasswordHash);

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = createToken(user);

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.UserID,
        name: user.Name,
        email: user.Email,
        role: user.Role,
      },
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Server error. Please try again later.' });
  }
});

module.exports = router;