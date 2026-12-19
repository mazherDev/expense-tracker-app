import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { clearSession, getErrorMessage } from '../api';
import BudgetProgress from '../components/BudgetProgress';
import Navbar from '../components/Navbar';
import { formatPKR } from '../utils/format';

const emptyBudget = {
  month: '',
  hasBudget: false,
  budgetAmount: 0,
  spent: 0,
  remaining: 0,
  percentage: 0,
  status: 'none',
};

// "2026-12" -> "December 2026"
function monthLabel(month) {
  if (!month) return '';
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function Budget() {
  const navigate = useNavigate();

  const [budget, setBudget] = useState(emptyBudget);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // If the token expired, send the user back to Login
  const handleApiError = useCallback(
    (err) => {
      if (err.response && err.response.status === 401) {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setMessage({ type: 'error', text: getErrorMessage(err) });
    },
    [navigate]
  );

  const loadBudget = useCallback(async () => {
    try {
      const response = await api.get('/budgets/current');
      const data = response.data.budget;
      setBudget(data);
      if (data.hasBudget) {
        setAmount(String(data.budgetAmount));
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    loadBudget();
  }, [loadBudget]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const value = Number(amount);
    if (!amount || !Number.isFinite(value) || value <= 0) {
      setMessage({ type: 'error', text: 'Budget amount must be greater than 0.' });
      return;
    }

    setSaving(true);
    try {
      const response = await api.post('/budgets', { amount: value });
      setBudget(response.data.budget);
      setAmount(String(response.data.budget.budgetAmount));
      setMessage({ type: 'success', text: 'Budget saved successfully.' });
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const remainingClass = budget.remaining < 0 ? 'value-expense' : 'value-income';

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Monthly Budget</h1>
        <p className="page-subtitle">
          {budget.month ? `Budget for ${monthLabel(budget.month)}` : 'Set a spending limit for this month.'}
        </p>

        {message.text && (
          <div
            className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
          >
            {message.text}
          </div>
        )}

        {/* ---------- Set budget form ---------- */}
        <div className="card">
          <h2 className="section-title">
            {budget.hasBudget ? 'Update Monthly Budget' : 'Set Monthly Budget'}
          </h2>

          <form onSubmit={handleSubmit} className="budget-form" noValidate>
            <div className="form-group">
              <label htmlFor="budgetAmount">Amount (PKR)</label>
              <input
                id="budgetAmount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 50000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-inline" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </form>
        </div>

        {/* ---------- Budget numbers ---------- */}
        <div className="summary-grid">
          <div className="summary-card summary-balance">
            <div className="summary-label">Monthly Budget</div>
            <div className="summary-value">
              {loading ? '...' : budget.hasBudget ? formatPKR(budget.budgetAmount) : 'Not set'}
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-label">Spent This Month</div>
            <div className="summary-value value-expense">
              {loading ? '...' : formatPKR(budget.spent)}
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-label">Remaining Amount</div>
            <div className={`summary-value ${budget.hasBudget ? remainingClass : ''}`}>
              {loading ? '...' : budget.hasBudget ? formatPKR(budget.remaining) : '-'}
            </div>
          </div>
        </div>

        {/* ---------- Progress and alerts ---------- */}
        <div className="card">
          <h2 className="section-title">Budget Used</h2>

          {loading ? (
            <p className="empty-text">Loading...</p>
          ) : budget.hasBudget ? (
            <BudgetProgress budget={budget} showOkMessage />
          ) : (
            <p className="empty-text">
              No budget set for this month. Enter an amount above and press Save.
            </p>
          )}
        </div>
      </main>
    </>
  );
}

export default Budget;