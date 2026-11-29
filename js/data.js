/**
 * data.js
 * Manages loading portfolio data from LocalStorage or data/portfolio.json,
 * schema validation, JSON export/import, and resetting to default data.
 */

import {
  clearSavedPortfolioData,
  getSavedPortfolioData,
  savePortfolioToStorage,
} from './storage.js';

export const DEFAULT_PORTFOLIO_PATH = 'data/portfolio.json';

const REQUIRED_ARRAY_KEYS = [
  'skills',
  'projects',
  'experience',
  'education',
  'socialLinks',
];

/**
 * Validates that an object matches the expected portfolio JSON structure.
 * @param {unknown} data
 * @returns {{ valid: boolean, error?: string }}
 */
export function validatePortfolioSchema(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Root JSON value must be an object.' };
  }

  if (!data.profile || typeof data.profile !== 'object' || Array.isArray(data.profile)) {
    return { valid: false, error: 'Missing or invalid "profile" object.' };
  }

  if (!data.about || typeof data.about !== 'object' || Array.isArray(data.about)) {
    return { valid: false, error: 'Missing or invalid "about" object.' };
  }

  for (const key of REQUIRED_ARRAY_KEYS) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Missing or invalid "${key}" array.` };
    }
  }

  if (!data.profile.name || !data.profile.title) {
    return { valid: false, error: 'Profile must include at least "name" and "title".' };
  }

  return { valid: true };
}

/**
 * Fetches baseline portfolio data from data/portfolio.json.
 * @returns {Promise<object>}
 */
export async function fetchDefaultPortfolioData() {
  const response = await fetch(DEFAULT_PORTFOLIO_PATH, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${DEFAULT_PORTFOLIO_PATH} (HTTP ${response.status}).`);
  }

  const data = await response.json();
  const validation = validatePortfolioSchema(data);
  if (!validation.valid) {
    throw new Error(`Invalid portfolio.json schema: ${validation.error}`);
  }
  return data;
}

/**
 * Loads LocalStorage portfolio data first; falls back to data/portfolio.json.
 * @returns {Promise<{ data: object, source: 'localStorage' | 'json' }>}
 */
export async function loadPortfolioData() {
  const saved = getSavedPortfolioData();
  if (saved) {
    const validation = validatePortfolioSchema(saved);
    if (validation.valid) {
      return { data: saved, source: 'localStorage' };
    }
    console.warn('Saved LocalStorage portfolio data was invalid; falling back to JSON.', validation.error);
  }

  const defaultData = await fetchDefaultPortfolioData();
  return { data: defaultData, source: 'json' };
}

/**
 * Validates and persists portfolio data into LocalStorage.
 * @param {object} data
 * @returns {object}
 */
export function persistPortfolioData(data) {
  const validation = validatePortfolioSchema(data);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  savePortfolioToStorage(data);
  return data;
}

/**
 * Clears LocalStorage edits and reloads default data from data/portfolio.json.
 * @returns {Promise<object>}
 */
export async function resetPortfolioToDefault() {
  clearSavedPortfolioData();
  return fetchDefaultPortfolioData();
}

/**
 * Triggers a client-side download of the current portfolio JSON.
 * @param {object} data
 */
export function downloadPortfolioJson(data) {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'portfolio.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an uploaded JSON file, then saves it to LocalStorage.
 * @param {File} file
 * @returns {Promise<object>}
 */
export async function importPortfolioJsonFile(file) {
  if (!file) {
    throw new Error('No file selected.');
  }

  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Selected file does not contain valid JSON syntax.');
  }

  const validation = validatePortfolioSchema(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid portfolio JSON structure: ${validation.error}`);
  }

  savePortfolioToStorage(parsed);
  return parsed;
}
