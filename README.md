# Expense Tracker App

A full-stack personal finance app to record income and expenses, set monthly budgets, and view reports. All amounts are in Pakistani Rupees (PKR). It runs on the web and can be converted to an Android app using Capacitor.

Developed by Mazhar Lateef, BS Software Engineering, The Islamia University of Bahawalpur.

## Features

**For users**
- Register and log in (passwords hashed with bcrypt, JWT authentication)
- Add, edit, and delete income and expense transactions
- Search transactions by note or category, and filter by Income / Expense
- Default categories plus personal categories (add, edit, delete)
- Dashboard with Total Balance, Total Income, Total Expense, and the 5 most recent transactions
- Monthly budget with a progress bar, a warning at 80% and an alert at 100%
- Reports: Daily, Weekly, Monthly summary, category-wise expense pie chart, and a last 6 months income vs expense bar chart
- Each user can only see their own data

**For admins**
- System statistics (total users, transactions, income, expense)
- View and delete users
- Manage default (global) categories

## Tech Stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, React Router, Axios, Recharts, Lucide icons |
| Backend | Node.js, Express |
| Database | MySQL |
| Authentication | JWT, bcryptjs |
| Mobile (planned) | Capacitor (Android APK) |

## Project Structure

```
ExpenseTracker/
  client/                 React app
    src/
      api.js              Axios setup (all API calls go through this file)
      config.js           Server address (change this for Android)
      components/         Navbar, Logo, BudgetProgress
      pages/              Login, Register, Dashboard, Transactions,
                          Categories, Budget, Reports, Admin
      utils/format.js     PKR and date formatting
  server/                 Express API
    server.js
    db.js
    createAdmin.js        Creates the admin user (run once)
    middleware/           auth.js, admin.js
    routes/               auth, categories, transactions, budgets, reports, admin
  README.md
```

## Requirements

- Node.js 18 or newer
- MySQL (for example from XAMPP) and phpMyAdmin
- VS Code

## 1. Database Setup

1. Start MySQL.
2. Open phpMyAdmin and create a database named `expense_tracker`.
3. Select the database, open the **SQL** tab, paste the script below, and press **Go**.

```sql
USE expense_tracker;

CREATE TABLE IF NOT EXISTS Users (
  UserID        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  Name          VARCHAR(100) NOT NULL,
  Email         VARCHAR(150) NOT NULL,
  PasswordHash  VARCHAR(255) NOT NULL,
  Role          ENUM('User', 'Admin') NOT NULL DEFAULT 'User',
  CreatedAt     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (UserID),
  UNIQUE KEY uq_users_email (Email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Categories (
  CategoryID    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  CategoryName  VARCHAR(100) NOT NULL,
  CategoryType  ENUM('Income', 'Expense') NOT NULL,
  UserID        INT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (CategoryID),
  KEY idx_categories_user (UserID),
  CONSTRAINT fk_categories_user
    FOREIGN KEY (UserID) REFERENCES Users (UserID)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Transactions (
  TransactionID INT UNSIGNED NOT NULL AUTO_INCREMENT,
  UserID        INT UNSIGNED NOT NULL,
  Type          ENUM('Income', 'Expense') NOT NULL,
  Amount        DECIMAL(10,2) NOT NULL,
  CategoryID    INT UNSIGNED NOT NULL,
  `Date`        DATE NOT NULL,
  Note          VARCHAR(255) NULL DEFAULT NULL,
  CreatedAt     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (TransactionID),
  KEY idx_transactions_user_date (UserID, `Date`),
  KEY idx_transactions_category (CategoryID),
  CONSTRAINT chk_transactions_amount CHECK (Amount > 0),
  CONSTRAINT fk_transactions_user
    FOREIGN KEY (UserID) REFERENCES Users (UserID)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_transactions_category
    FOREIGN KEY (CategoryID) REFERENCES Categories (CategoryID)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Budgets (
  BudgetID      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  UserID        INT UNSIGNED NOT NULL,
  `Month`       CHAR(7) NOT NULL,
  Amount        DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (BudgetID),
  UNIQUE KEY uq_budgets_user_month (UserID, `Month`),
  CONSTRAINT chk_budgets_amount CHECK (Amount > 0),
  CONSTRAINT fk_budgets_user
    FOREIGN KEY (UserID) REFERENCES Users (UserID)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default categories (run this INSERT only once)
INSERT INTO Categories (CategoryName, CategoryType, UserID) VALUES
  ('Salary',        'Income',  NULL),
  ('Business',      'Income',  NULL),
  ('Freelancing',   'Income',  NULL),
  ('Food',          'Expense', NULL),
  ('Transport',     'Expense', NULL),
  ('Rent',          'Expense', NULL),
  ('Shopping',      'Expense', NULL),
  ('Health',        'Expense', NULL),
  ('Entertainment', 'Expense', NULL),
  ('Bills',         'Expense', NULL),
  ('Education',     'Expense', NULL);
```

## 2. Run the Server

```bash
cd server
npm install
```

Create a file `server/.env` with:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=expense_tracker

JWT_SECRET=put_a_long_random_string_here
JWT_EXPIRES_IN=7d
```

Generate a random secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start the server:

```bash
npm run dev
```

You should see `Server running on http://localhost:5000` and `MySQL connected to database: expense_tracker`.

Health check: open http://localhost:5000/api/health in the browser.

## 3. Create the Admin User (once)

With the database ready, run this from the `server` folder:

```bash
node createAdmin.js
```

If the admin already exists, the script says so and does not create a duplicate.

## 4. Run the Client

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Admin Login

| Field | Value |
|---|---|
| Email | admin@gmail.com |
| Password | admin123 |

These are default details for development and demos only. Change the password before using the project anywhere real.

## API Overview

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Public |
| GET, POST, PUT, DELETE | /api/categories | Logged-in user |
| GET, POST, PUT, DELETE | /api/transactions, GET /api/transactions/summary | Logged-in user |
| GET, POST | /api/budgets/current, /api/budgets | Logged-in user |
| GET | /api/reports?period=daily, weekly, or monthly | Logged-in user |
| GET, POST, DELETE | /api/admin/users, /api/admin/categories, GET /api/admin/stats | Admin only |

## Android (Capacitor)

The same React code is used for Android. The server address is kept in one file, `client/src/config.js`. For the APK, set the Android address there (your computer's local IP or a deployed server URL), because `localhost` does not work on a phone.

## Limitations (Version 1.0)

- Only Pakistani Rupees (PKR) are supported.
- No automatic bank or SMS synchronization, and no online payments.
- An internet connection is required.