import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { clearSession, getErrorMessage } from '../api';
import Navbar from '../components/Navbar';

function Categories() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state (used for both Add and Edit)
  const [name, setName] = useState('');
  const [type, setType] = useState('Expense');
  const [editingId, setEditingId] = useState(null);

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

  const loadCategories = useCallback(async () => {
    try {
      const response = await api.get('/categories');
      setCategories(response.data.categories);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const resetForm = () => {
    setName('');
    setType('Expense');
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!name.trim()) {
      setMessage({ type: 'error', text: 'Category name is required.' });
      return;
    }

    const payload = { categoryName: name.trim(), categoryType: type };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/categories/${editingId}`, payload);
        setMessage({ type: 'success', text: 'Category updated successfully.' });
      } else {
        await api.post('/categories', payload);
        setMessage({ type: 'success', text: 'Category added successfully.' });
      }
      resetForm();
      await loadCategories();
    } catch (err) {
      handleApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (category) => {
    setMessage({ type: '', text: '' });
    setEditingId(category.id);
    setName(category.name);
    setType(category.type);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setMessage({ type: '', text: '' });
    resetForm();
  };

  const handleDelete = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) {
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/categories/${category.id}`);
      if (editingId === category.id) {
        resetForm();
      }
      setMessage({ type: 'success', text: 'Category deleted successfully.' });
      await loadCategories();
    } catch (err) {
      handleApiError(err);
    }
  };

  const incomeCategories = categories.filter((c) => c.type === 'Income');
  const expenseCategories = categories.filter((c) => c.type === 'Expense');

  const renderSection = (title, dotClass, list, emptyText) => (
    <div className="card">
      <h2 className="section-title">
        <span className={`dot ${dotClass}`}></span>
        {title}
        <span className="count">{list.length}</span>
      </h2>

      {list.length === 0 ? (
        <p className="empty-text">{emptyText}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Source</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((category) => (
                <tr key={category.id}>
                  <td>{category.name}</td>
                  <td>
                    {category.isDefault ? (
                      <span className="badge badge-default">Default</span>
                    ) : (
                      <span className="badge badge-custom">Mine</span>
                    )}
                  </td>
                  <td className="col-actions">
                    {category.isDefault ? (
                      <span className="muted">-</span>
                    ) : (
                      <div className="action-buttons">
                        <button
                          type="button"
                          className="btn-sm btn-edit"
                          onClick={() => handleEdit(category)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-sm btn-delete"
                          onClick={() => handleDelete(category)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Categories</h1>
        <p className="page-subtitle">
          Default categories are shared and cannot be changed. You can add your own.
        </p>

        {message.text && (
          <div
            className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
          >
            {message.text}
          </div>
        )}

        <div className="card">
          <h2 className="section-title">
            {editingId ? 'Edit Category' : 'Add Category'}
          </h2>

          <form onSubmit={handleSubmit} className="category-form" noValidate>
            <div className="form-group">
              <label htmlFor="categoryName">Name</label>
              <input
                id="categoryName"
                type="text"
                placeholder="e.g. Groceries"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
            </div>

            <div className="form-group">
              <label htmlFor="categoryType">Type</label>
              <select
                id="categoryType"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="Expense">Expense</option>
                <option value="Income">Income</option>
              </select>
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

        {loading ? (
          <p className="empty-text">Loading categories...</p>
        ) : (
          <div className="grid-2">
            {renderSection('Income', 'dot-income', incomeCategories, 'No income categories yet.')}
            {renderSection('Expense', 'dot-expense', expenseCategories, 'No expense categories yet.')}
          </div>
        )}
      </main>
    </>
  );
}

export default Categories;