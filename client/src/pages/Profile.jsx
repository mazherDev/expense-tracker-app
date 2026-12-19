import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api, { clearSession, getErrorMessage, getStoredUser } from '../api';
import Navbar from '../components/Navbar';

// Password input with a show / hide eye button
function PasswordField({ id, label, value, onChange, placeholder, autoComplete }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function Profile() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    // Client-side validation (the server validates again)
    if (!currentPassword) {
      setMessage({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setMessage({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword === currentPassword) {
      setMessage({
        type: 'error',
        text: 'New password must be different from your current password.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }

    setSaving(true);
    try {
      await api.put('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage({ type: 'success', text: 'Password changed successfully' });
    } catch (err) {
      // Expired login token -> back to Login
      if (err.response && err.response.status === 401) {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Profile</h1>
        <p className="page-subtitle">Your account details and password.</p>

        {/* ---------- Account details (read only) ---------- */}
        <div className="card">
          <h2 className="section-title">Account Details</h2>

          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Name</div>
              <div className="info-value">{user?.name}</div>
            </div>

            <div className="info-item">
              <div className="info-label">Email</div>
              <div className="info-value">{user?.email}</div>
            </div>

            <div className="info-item">
              <div className="info-label">Role</div>
              <div className="info-value">
                <span
                  className={`badge ${user?.role === 'Admin' ? 'badge-custom' : 'badge-default'}`}
                >
                  {user?.role}
                </span>
              </div>
            </div>
          </div>

          <p className="info-note">Your name, email and role cannot be changed here.</p>
        </div>

        {/* ---------- Change password ---------- */}
        <div className="card">
          <h2 className="section-title">Change Password</h2>

          {message.text && (
            <div
              className={`alert ${message.type === 'success' ? 'alert-success' : 'alert-error'}`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="profile-form" noValidate>
            <PasswordField
              id="currentPassword"
              label="Current Password"
              placeholder="Enter your current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />

            <PasswordField
              id="newPassword"
              label="New Password"
              placeholder="At least 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />

            <PasswordField
              id="confirmNewPassword"
              label="Confirm New Password"
              placeholder="Re-enter the new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />

            <button type="submit" className="btn btn-inline" disabled={saving}>
              {saving ? 'Saving...' : 'Change Password'}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}

export default Profile;