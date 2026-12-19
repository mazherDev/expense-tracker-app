import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { applyTheme, getStoredTheme, saveTheme } from '../theme';

// Sun icon = light mode is active, Moon icon = dark mode is active
function ThemeToggle() {
  const [theme, setTheme] = useState(getStoredTheme);
  const isDark = theme === 'dark';

  const handleToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    applyTheme(nextTheme);
    saveTheme(nextTheme);
    setTheme(nextTheme);
  };

  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={handleToggle}
      aria-label={label}
      title={label}
    >
      {isDark ? (
        <Moon size={18} color="#a78bfa" />
      ) : (
        <Sun size={18} color="#f59e0b" />
      )}
    </button>
  );
}

export default ThemeToggle;