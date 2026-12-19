import { useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import { clearSession, getStoredUser } from '../api';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const linksRef = useRef(null);
  const user = getStoredUser();
  const isAdmin = user?.role === 'Admin';

  const handleLogout = () => {
    clearSession();
    navigate('/login', { replace: true });
  };

  const linkClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');

  // On small screens the links scroll sideways: keep the active link visible
  useEffect(() => {
    const container = linksRef.current;
    if (!container) return;
    const active = container.querySelector('.nav-link.active');
    if (!active) return;
    container.scrollLeft = active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2;
  }, [location.pathname]);

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Logo variant="nav" />

        <div className="navbar-links" ref={linksRef}>
          <NavLink to="/dashboard" className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/transactions" className={linkClass}>
            Transactions
          </NavLink>
          <NavLink to="/categories" className={linkClass}>
            Categories
          </NavLink>
          <NavLink to="/budget" className={linkClass}>
            Budget
          </NavLink>
          <NavLink to="/reports" className={linkClass}>
            Reports
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}

          {/* Clicking the user's name opens the Profile page */}
          <NavLink to="/profile" className={linkClass} title="Profile">
            <User size={16} />
            <span className="nav-profile-name">{user?.name || 'Profile'}</span>
          </NavLink>

          <ThemeToggle />

          <button type="button" className="nav-link nav-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;