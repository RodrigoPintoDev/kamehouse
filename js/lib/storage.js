// Everything the site remembers in this browser.
export const KEYS = { marks: 'shelf:marks', user: 'shelf:anilist', lists: 'shelf:anilist-data' };

export function load(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
/** Returns false when the browser blocks storage. */
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
