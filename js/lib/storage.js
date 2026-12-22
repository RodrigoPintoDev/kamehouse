// Everything the site remembers in this browser.
export const KEYS = { marks: 'shelf:marks', franchise: 'shelf:franchise', collections: 'shelf:collections', user: 'shelf:anilist', lists: 'shelf:anilist-data', suggestions: 'shelf:suggestions', games: 'shelf:games', asked: 'shelf:asked', timer: 'shelf:timer', labels: 'shelf:labels' };

export function load(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
/** Returns false when the browser blocks storage. */
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

/** Asks the browser not to clear this site's data when the phone runs low on space. */
export const keepStorage = () => navigator.storage?.persist?.().catch(() => false);
