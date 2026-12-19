import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { clearSession, getErrorMessage } from '../api';
import Navbar from '../components/Navbar';
import { formatDate, formatPKR, todayISO } from '../utils/format';

const emptyForm = () => ({
  type: 'Expense',
  amount: '',
  categoryId: '',
  date: todayISO(),
  note: '',
});

function Transactions() {
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state (used for both Add and Edit)
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);

  // Search and filter
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');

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

  const loadData = useCallback(async () => {
    try {
      const [txResponse, catResponse] = await Promise.all([
        api.get('/transactions'),
        api.get('/categories'),
      ]);
      setTransactions(txResponse.data.transactions);
      setCategories(catResponse.data.categories);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Changing the type clears the category, because the list changes
  const handleTypeChange = (value) => {
    setForm((prev) => ({ ...prev, type: value, categoryId: '' }));
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      setMessage({ type: 'error', text: 'Amount must be greater than 0.' });
      return;
    }
    if (!form.categoryId) {
      setMessage({ type: 'error', text: 'Please select a category.' });
      return;
    }
    if (!form.date) {
      setMessage({ type: 'error', text: 'Please select a date.' });
      return;
    }

    const payload = {
      type: form.type,
      amount,
      categoryId: Number(form.categoryId),
      date: form.date,
      note: form.note.trim(),
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/transactions/${editingId}`, payload);
        setMessage({ type: 'success', text: 'Transaction updated successfully.' });
      } else {
        await api.post('/transactions', payload);
        setMessage({ type: 'success', text: 'Transaction added successfully.' });
      }
      resetForm();
      await loadData();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (tx) => {
    setMessage({ type: '', text: '' });
    setEditingId(tx.id);
    setForm({
      type: tx.type,
      amount: String(tx.amount),
      categoryId: String(tx.categoryId),
      date: tx.date,
      note: tx.note,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setMessage({ type: '', text: '' });
    resetForm();
  };

  const handleDelete = async (tx) => {
    const label = `${tx.type.toLowerCase()} of ${formatPKR(tx.amount)}`;
    if (!window.confirm(`Delete this ${label}?`)) {
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/transactions/${tx.id}`);
      if (editingId === tx.id) {
        resetForm();
      }
      setMessage({ type: 'success', text: 'Transaction deleted successfully.' });
      await loadData();
    } catch (err) {
      handleApiError(err);
    }
  };

  // Only categories matching the selected type
  const categoryOptions = categories.filter((c) => c.type === form.type);

  // Search by note or category name + filter by type
  const term = search.trim().toLowerCase();
  const visibleTransactions = transactions.filter((tx) => {
    const matchesType = filterType === 'All' || tx.type === filterType;
    const matchesSearch =
      !term ||
      tx.note.toLowerCase().includes(term) ||
      tx.categoryName.toLowerCase().includes(term);
    return matchesType && matchesSearch;
  });

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Transactions</h1>
        <p className="page-subtitle">Record your income and expenses in PKR.</p>

        {message.text && (
          <div
            className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
          >
            {message.text}
          </div>
        )}

        {/* ---------- Add / Edit form ---------- */}
        <div className="card">
          <h2 className="section-title">
            {editingId ? 'Edit Transaction' : 'Add Transaction'}
          </h2>

          <form onSubmit={handleSubmit} className="tx-form" noValidate>
            <div className="form-group">
              <label htmlFor="txType">Type</label>
              <select
                id="txType"
                value={form.type}
                onChange={(e) => handleTypeChange(e.target.value)}
              >
                <option value="Expense">Expense</option>
                <option value="Income">Income</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="txAmount">Amount (PKR)</label>
              <input
                id="txAmount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 1500"
                value={form.amount}
                onChange={(e) => updateField('amount', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="txCategory">Category</label>
              <select
                id="txCategory"
                value={form.categoryId}
                onChange={(e) => updateField('categoryId', e.target.value)}
              >
                <option value="">Select category</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="txDate">Date</label>
              <input
                id="txDate"
                type="date"
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
              />
            </div>

            <div className="form-group span-3">
              <label htmlFor="txNote">Note (optional)</label>
              <input
                id="txNote"
                type="text"
                placeholder="e.g. Lunch with friends"
                maxLength={255}
                value={form.note}
                onChange={(e) => updateField('note', e.target.value)}
              />
            </div>

            <div className="form-buttons">
              <button type="submit" className="btn btn-inline" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update' : 'Add'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={handleCancelEdit}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* ---------- Transactions list ---------- */}
        <div className="card">
          <h2 className="section-title">All Transactions</h2>

          <div className="toolbar">
            <input
              type="text"
              placeholder="Search by note or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="All">All</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
            </select>
          </div>

          {loading ? (
            <p className="empty-text">Loading transactions...</p>
          ) : transactions.length === 0 ? (
            <p className="empty-text">No transactions yet. Add your first one above.</p>
          ) : visibleTransactions.length === 0 ? (
            <p className="empty-text">No transactions match your search or filter.</p>
          ) : (
            <>
              <p className="results-info">
                Showing {visibleTransactions.length} of {transactions.length}
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Note</th>
                      <th>Type</th>
                      <th className="col-amount">Amount</th>
                      <th className="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{formatDate(tx.date)}</td>
                        <td>{tx.categoryName}</td>
                        <td>
                          {tx.note ? (
                            <span className="note-text" title={tx.note}>
                              {tx.note}
                            </span>
                          ) : (
                            <span className="muted">-</span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              tx.type === 'Income' ? 'badge-income' : 'badge-expense'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td
                          className={`col-amount amount-cell ${
                            tx.type === 'Income' ? 'amount-income' : 'amount-expense'
                          }`}
                        >
                          {tx.type === 'Income' ? '+' : '-'} {formatPKR(tx.amount)}
                        </td>
                        <td className="col-actions">
                          <div className="action-buttons">
                            <button
                              type="button"
                              className="btn-sm btn-edit"
                              onClick={() => handleEdit(tx)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-sm btn-delete"
                              onClick={() => handleDelete(tx)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}

export default Transactions;