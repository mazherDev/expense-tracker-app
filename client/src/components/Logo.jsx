import { Wallet } from 'lucide-react';

// variant "nav"  -> small logo for the Navbar
// variant "auth" -> bigger centered logo for Login / Register
function Logo({ variant = 'nav' }) {
  const iconSize = variant === 'auth' ? 26 : 20;

  return (
    <div className={`logo logo-${variant}`}>
      <span className="logo-icon">
        <Wallet size={iconSize} color="#ffffff" strokeWidth={2.2} />
      </span>
      <span className="logo-text">Expense Tracker</span>
    </div>
  );
}

export default Logo;