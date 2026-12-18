import { NavLink, useNavigate } from 'react-router-dom';
import { clearSession, getStoredUser } from '../api';

function Navbar() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleLogout = () => {
    clearSession();
    navigate('/login', { replace: true });
  };

  const linkClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <span className="navbar-logo">Rs</span>
          <span className="navbar-title">Expense Tracker</span>
        </div>

        <div className="navbar-links">
          <NavLink to="/dashboard" className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/categories" className={linkClass}>
            Categories
          </NavLink>
          <button type="button" className="nav-link nav-logout" onClick={handleLogout}>
            Logout{user?.name ? ` (${user.name})` : ''}
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;