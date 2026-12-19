const THEME_KEY = 'theme';

export function getStoredTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage not available: the theme just will not be remembered
  }
}

// Sets data-theme="light" or "dark" on the <html> tag. index.css reacts to it.
export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

// Runs once when the app starts, before the first page is drawn,
// so the saved theme is already applied after a refresh.
applyTheme(getStoredTheme());