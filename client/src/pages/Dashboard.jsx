import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { clearSession, getErrorMessage, getStoredUser } from '../api';
import BudgetProgress from '../components/BudgetProgress';
import Navbar from '../components/Navbar';
import { formatDate, formatPKR } from '../utils/format';

const emptyBudget = {
  month: '',
  hasBudget: false,
  budgetAmount: 0,
  spent: 0,
  remaining: 0,
  percentage: 0,
  status: 'none',
};

function Dashboard() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [summary, setSummary] = useState({
    totalBalance: 0,
    totalIncome: 0,
    totalExpense: 0,
  });
  const [recent, setRecent] = useState([]);
  const [budget, setBudget] = useState(emptyBudget);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const [summaryResponse, recentResponse, budgetResponse] = await Promise.all([
        api.get('/transactions/summary'),
        api.get('/transactions', { params: { limit: 5 } }),
        api.get('/budgets/current'),
      ]);
      setSummary(summaryResponse.data);
      setRecent(recentResponse.data.transactions);
      setBudget(budgetResponse.data.budget);
    } catch (err) {
      if (err.response && err.response.status === 401) {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <>
      <Navbar />
      <main className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-subtitle">Welcome, {user?.name}</p>
          </div>
          <button
            type="button"
            className="btn btn-inline"
            onClick={() => navigate('/transactions')}
          >
            + Add Transaction
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {/* ---------- Summary cards ---------- */}
        <div className="summary-grid">
          <div className="summary-card summary-balance">
            <div className="summary-label">Total Balance</div>
            <div className="summary-value">
              {loading ? '...' : formatPKR(summary.totalBalance)}
            </div>
          </div>

          <div className="summary-card summary-income">
            <div className="summary-label">Total Income</div>
            <div className="summary-value">
              {loading ? '...' : formatPKR(summary.totalIncome)}
            </div>
          </div>

          <div className="summary-card summary-expense">
            <div className="summary-label">Total Expense</div>
            <div className="summary-value">
              {loading ? '...' : formatPKR(summary.totalExpense)}
            </div>
          </div>
        </div>

        {/* ---------- Budget widget ---------- */}
        <div className="card">
          <div className="card-header">
            <h2 className="section-title">Monthly Budget</h2>
            <Link to="/budget" className="text-link">
              {budget.hasBudget ? 'Manage' : 'Set budget'}
            </Link>
          </div>

          {loading ? (
            <p className="empty-text">Loading...</p>
          ) : budget.hasBudget ? (
            <>
              <p className="budget-line">
                {formatPKR(budget.spent)} <span className="muted">spent of</span>{' '}
                {formatPKR(budget.budgetAmount)}
              </p>
              <BudgetProgress budget={budget} />
            </>
          ) : (
            <p className="empty-text">
              No budget set for this month.{' '}
              <Link to="/budget" className="text-link">
                Set one now
              </Link>
            </p>
          )}
        </div>

        {/* ---------- Recent transactions ---------- */}
        <div className="card">
          <div className="card-header">
            <h2 className="section-title">Recent Transactions</h2>
            <Link to="/transactions" className="text-link">
              View all
            </Link>
          </div>

          {loading ? (
            <p className="empty-text">Loading...</p>
          ) : recent.length === 0 ? (
            <p className="empty-text">No transactions yet. Click "Add Transaction" to start.</p>
          ) : (
            <ul className="recent-list">
              {recent.map((tx) => (
                <li key={tx.id} className="recent-item">
                  <div>
                    <div className="recent-title">{tx.categoryName}</div>
                    <div className="recent-meta">
                      {formatDate(tx.date)}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </div>
                  </div>
                  <div
                    className={`recent-amount ${
                      tx.type === 'Income' ? 'amount-income' : 'amount-expense'
                    }`}
                  >
                    {tx.type === 'Income' ? '+' : '-'} {formatPKR(tx.amount)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

export default Dashboard;