import { Capacitor } from '@capacitor/core';

// true only inside the Android app, false in the browser
export const IS_NATIVE_APP = Capacitor.isNativePlatform();

// Website: the backend runs on the same computer (this never changes)
const WEB_API_URL = 'http://localhost:5000';

// Android app: used ONLY until you save an address in "Server Settings"
const ANDROID_DEFAULT_API_URL = 'http://192.168.1.10:5000';

const SERVER_URL_KEY = 'server_url';

// Turns what the user typed into a clean address:
//   "192.168.43.7:5000"            -> "http://192.168.43.7:5000"
//   "http://192.168.43.7:5000/api/" -> "http://192.168.43.7:5000"
// Returns '' if the address is not valid.
export function cleanServerUrl(value) {
  let text = String(value || '').trim();
  if (!text) return '';

  if (!/^https?:\/\//i.test(text)) {
    text = `http://${text}`;
  }

  try {
    return new URL(text).origin;
  } catch {
    return '';
  }
}

// The address saved on this device ('' if none)
export function getSavedServerUrl() {
  try {
    return cleanServerUrl(localStorage.getItem(SERVER_URL_KEY));
  } catch {
    return '';
  }
}

export function saveServerUrl(url) {
  try {
    localStorage.setItem(SERVER_URL_KEY, url);
  } catch {
    // storage not available: the address just will not be remembered
  }
}

// Website  -> always http://localhost:5000
// Android  -> the saved address, or the default one if nothing is saved yet
export function getApiUrl() {
  if (!IS_NATIVE_APP) {
    return WEB_API_URL;
  }
  return getSavedServerUrl() || ANDROID_DEFAULT_API_URL;
}

export const API_URL = getApiUrl();
export const CURRENCY = 'PKR';