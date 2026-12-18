import axios from 'axios';
import { API_URL } from './config';

// The ONLY place where the API base URL is built.
// To change the server address (for Android etc.), edit src/config.js.
const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 10000,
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

// Automatically attach the token to every request (needed in later steps)
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;