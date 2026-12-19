require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

const ADMIN = {
  name: 'Admin',
  email: 'admin@gmail.com',
  password: 'admin123',
};

async function createAdmin() {
  try {
    const [existing] = await pool.query(
      'SELECT UserID, Role FROM Users WHERE Email = ?',
      [ADMIN.email]
    );

    if (existing.length > 0) {
      if (existing[0].Role === 'Admin') {
        console.log(`Admin already exists (${ADMIN.email}). Nothing was created.`);
      } else {
        console.log(`A normal user with the email ${ADMIN.email} already exists.`);
        console.log('No new admin was created. To make that user an admin, run this in phpMyAdmin:');
        console.log(`UPDATE Users SET Role = 'Admin' WHERE Email = '${ADMIN.email}';`);
      }
      return;
    }

    // Password is hashed with bcrypt, never saved as plain text
    const passwordHash = await bcrypt.hash(ADMIN.password, 10);

    await pool.query(
      "INSERT INTO Users (Name, Email, PasswordHash, Role) VALUES (?, ?, ?, 'Admin')",
      [ADMIN.name, ADMIN.email, passwordHash]
    );

    console.log('Admin user created successfully.');
    console.log(`Email:    ${ADMIN.email}`);
    console.log(`Password: ${ADMIN.password}`);
  } catch (error) {
    console.error('Could not create admin:', error.message);
  } finally {
    await pool.end();
  }
}

createAdmin();