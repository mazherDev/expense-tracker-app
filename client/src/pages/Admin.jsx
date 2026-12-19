import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { clearSession, getErrorMessage, getStoredUser } from '../api';
import Navbar from '../components/Navbar';
import { formatPKR } from '../utils/format';

function Admin() {
  const navigate = useNavigate();
  const currentUser = getStoredUser();

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalTransactions: 0,
    totalIncome: 0,
    totalExpense: 0,
  });
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState('Expense');
  const [message, setMessage] = useState({ type: '', text: '' });

  // 401 -> Login, 403 (not an admin) -> Dashboard
  const handleApiError = useCallback(
    (err) => {
      if (err.response && err.response.status === 401) {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      if (err.response && err.response.status === 403) {
        navigate('/dashboard', { replace: true });
        return;
      }
      setMessage({ type: 'error', text: getErrorMessage(err) });
    },
    [navigate]
  );

  const loadAll = useCallback(async () => {
    try {
      const [statsResponse, usersResponse, categoriesResponse] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/admin/categories'),
      ]);
      setStats(statsResponse.data);
      setUsers(usersResponse.data.users);
      setCategories(categoriesResponse.data.categories);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDeleteUser = async (user) => {
    const ok = window.confirm(
      `Delete user "${user.name}"? This also deletes all their transactions, categories and budgets.`
    );
    if (!ok) return;

    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/admin/users/${user.id}`);
      setMessage({ type: 'success', text: 'User deleted successfully.' });
      await loadAll();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!name.trim()) {
      setMessage({ type: 'error', text: 'Category name is required.' });
      return;
    }

    setSaving(true);
    try {
      await api.post('/admin/categories', {
        categoryName: name.trim(),
        categoryType: type,
      });
      setName('');
      setType('Expense');
      setMessage({ type: 'success', text: 'Default category added successfully.' });
      await loadAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    if (!window.confirm(`Delete default category "${category.name}"?`)) return;

    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/admin/categories/${category.id}`);
      setMessage({ type: 'success', text: 'Default category deleted successfully.' });
      await loadAll();
    } catch (err) {
      handleApiError(err);
    }
  };

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Admin Panel</h1>
        <p className="page-subtitle">Manage users and default categories for the whole system.</p>

        {message.text && (
          <div
            className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
          >
            {message.text}
          </div>
        )}

        {/* ---------- System stats ---------- */}
        <div className="summary-grid summary-grid-4">
          <div className="summary-card summary-balance">
            <div className="summary-label">Total Users</div>
            <div className="summary-value">{loading ? '...' : stats.totalUsers}</div>
          </div>

          <div className="summary-card">
            <div className="summary-label">Total Transactions</div>
            <div className="summary-value value-primary">
              {loading ? '...' : stats.totalTransactions}
            </div>
          </div>

          <div className="summary-card summary-income">
            <div className="summary-label">Total Income</div>
            <div className="summary-value">{loading ? '...' : formatPKR(stats.totalIncome)}</div>
          </div>

          <div className="summary-card summary-expense">
            <div className="summary-label">Total Expense</div>
            <div className="summary-value">{loading ? '...' : formatPKR(stats.totalExpense)}</div>
          </div>
        </div>

        {/* ---------- Users ---------- */}
        <div className="card">
          <h2 className="section-title">
            Users
            <span className="count">{users.length}</span>
          </h2>

          {loading ? (
            <p className="empty-text">Loading users...</p>
          ) : users.length === 0 ? (
            <p className="empty-text">No users found.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th className="col-amount">Transactions</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>
                        <span
                          className={`badge ${
                            user.role === 'Admin' ? 'badge-custom' : 'badge-default'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="col-amount">{user.transactionCount}</td>
                      <td className="col-actions">
                        {currentUser && user.id === currentUser.id ? (
                          <span className="muted">You</span>
                        ) : (
                          <button
                            type="button"
                            className="btn-sm btn-delete"
                            onClick={() => handleDeleteUser(user)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ---------- Global categories ---------- */}
        <div className="card">
          <h2 className="section-title">Add Default Category</h2>

          <form onSubmit={handleAddCategory} className="category-form" noValidate>
            <div className="form-group">
              <label htmlFor="adminCategoryName">Name</label>
              <input
                id="adminCategoryName"
                type="text"
                placeholder="e.g. Gifts"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
            </div>

            <div className="form-group">
              <label htmlFor="adminCategoryType">Type</label>
              <select
                id="adminCategoryType"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="Expense">Expense</option>
                <option value="Income">Income</option>
              </select>
            </div>

            <div className="form-buttons">
              <button type="submit" className="btn btn-inline" disabled={saving}>
                {saving ? 'Saving...' : 'Add'}
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <h2 className="section-title">
            Default Categories
            <span className="count">{categories.length}</span>
          </h2>

          {loading ? (
            <p className="empty-text">Loading categories...</p>
          ) : categories.length === 0 ? (
            <p className="empty-text">No default categories yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th className="col-amount">Used in</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td>{category.name}</td>
                      <td>
                        <span
                          className={`badge ${
                            category.type === 'Income' ? 'badge-income' : 'badge-expense'
                          }`}
                        >
                          {category.type}
                        </span>
                      </td>
                      <td className="col-amount">
                        {category.usageCount} {category.usageCount === 1 ? 'transaction' : 'transactions'}
                      </td>
                      <td className="col-actions">
                        <button
                          type="button"
                          className="btn-sm btn-delete"
                          onClick={() => handleDeleteCategory(category)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

export default Admin;