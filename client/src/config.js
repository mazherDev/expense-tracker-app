// Change ONLY this file when the API URL changes.

// Web (development): backend runs on your computer
const WEB_API_URL = 'http://localhost:5000';

// Android APK: replace with your computer's local IP (e.g. http://192.168.1.10:5000)
// or your deployed server URL. "localhost" will NOT work on a phone.
const ANDROID_API_URL = 'http://192.168.1.10:5000';

// Set to true when building the Android APK
const IS_ANDROID_BUILD = false;

export const API_URL = IS_ANDROID_BUILD ? ANDROID_API_URL : WEB_API_URL;
export const CURRENCY = 'PKR';