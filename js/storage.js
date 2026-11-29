/**
 * storage.js
 * Handles all browser LocalStorage persistence for portfolio data,
 * theme preference, demo admin session, and admin activity logs.
 */

const STORAGE_KEYS = {
  PORTFOLIO: 'portfolio_2026_data_v1',
  THEME: 'portfolio_2026_theme_v1',
  ADMIN_AUTH: 'portfolio_2026_admin_auth_v1',
  ACTIVITY: 'portfolio_2026_activity_v1',
};

/**
 * Safely reads and parses JSON from LocalStorage.
 * @param {string} key
 * @returns {any|null}
 */
function readStorage(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error(`Failed to read key "${key}" from LocalStorage:`, error);
    return null;
  }
}

/**
 * Safely serializes and writes a value to LocalStorage.
 * @param {string} key
 * @param {any} value
 * @returns {boolean}
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Failed to write key "${key}" to LocalStorage:`, error);
    throw new Error('Unable to save changes to LocalStorage (storage may be full or restricted).');
  }
}

export function getSavedPortfolioData() {
  return readStorage(STORAGE_KEYS.PORTFOLIO);
}

export function savePortfolioToStorage(data) {
  return writeStorage(STORAGE_KEYS.PORTFOLIO, data);
}

export function clearSavedPortfolioData() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.PORTFOLIO);
  } catch (error) {
    console.error('Failed to clear portfolio data from LocalStorage:', error);
  }
}

export function hasSavedPortfolioData() {
  return getSavedPortfolioData() !== null;
}

export function getSavedTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch (error) {
    console.error('Failed to save theme preference:', error);
  }
}

export function isAdminAuthenticated() {
  const session = readStorage(STORAGE_KEYS.ADMIN_AUTH);
  return Boolean(session && session.authenticated === true);
}

export function setAdminAuthenticated(username) {
  return writeStorage(STORAGE_KEYS.ADMIN_AUTH, {
    authenticated: true,
    username,
    loggedInAt: new Date().toISOString(),
  });
}

export function clearAdminAuthentication() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.ADMIN_AUTH);
  } catch (error) {
    console.error('Failed to clear admin auth:', error);
  }
}

export function getActivityLog() {
  const log = readStorage(STORAGE_KEYS.ACTIVITY);
  return Array.isArray(log) ? log : [];
}

export function recordActivity(action) {
  const current = getActivityLog();
  const next = [
    {
      action,
      timestamp: new Date().toISOString(),
    },
    ...current,
  ].slice(0, 25);

  try {
    writeStorage(STORAGE_KEYS.ACTIVITY, next);
  } catch {
    // Non-critical if activity log cannot be saved
  }
  return next;
}

export function clearActivityLog() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.ACTIVITY);
  } catch (error) {
    console.error('Failed to clear activity log:', error);
  }
}
