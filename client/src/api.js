import axios from 'axios';
import { getApiUrl } from './config';

// The ONLY place where the API base URL is built.
// Website: http://localhost:5000/api   |   Android app: the saved server address + /api
const api = axios.create({
  baseURL: `${getApiUrl()}/api`,
  timeout: 30000,
});

// ---------- Session helpers (token + user in localStorage) ----------
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isLoggedIn() {
  return Boolean(getToken() && getStoredUser());
}

// Turns any axios error into a readable message for the screen
export function getErrorMessage(error) {
  if (error.response && error.response.data && error.response.data.message) {
    return error.response.data.message;
  }
  if (error.code === 'ECONNABORTED') {
    return 'Request timed out. Please try again.';
  }
  return 'Cannot reach the server. Please check your connection.';
}

// Before every request: use the current server address and attach the token
api.interceptors.request.use((config) => {
  config.baseURL = `${getApiUrl()}/api`;

  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Used by the "Test Connection" button in Server Settings.
// Returns { ok: true }, or { ok: false, reason: 'server' | 'network' }
export async function testServerConnection(serverUrl) {
  try {
    const response = await axios.get(`${serverUrl}/api/health`, { timeout: 15000 });
    if (response.data && response.data.status === 'ok') {
      return { ok: true };
    }
    return { ok: false, reason: 'server' };
  } catch (error) {
    // The server answered, but with an error (for example database not connected)
    if (error.response) {
      return { ok: false, reason: 'server' };
    }
    return { ok: false, reason: 'network' };
  }
}

export default api;