// Everything the site remembers in this browser.
export const KEYS = {
  marks: 'shelf:marks', collections: 'shelf:collections', user: 'shelf:anilist', suggestions: 'shelf:suggestions', games: 'shelf:games', timer: 'shelf:timer', notices: 'shelf:notices', owned: 'shelf:owned', shared: 'shelf:shared', alerts: 'shelf:alerts', refused: 'shelf:refused', // backed up
  franchise: 'shelf:franchise', lists: 'shelf:anilist-data', asked: 'shelf:asked', labels: 'shelf:labels', sync: 'shelf:sync', looked: 'shelf:looked', tabs: 'shelf:tabs', prices: 'shelf:prices', // only here
};
const listeners = [];
/** Calls `listener(key)` after something was saved on this device. */
export const onSave = (listener) => listeners.push(listener);

export function load(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
/** Returns false when the browser blocks storage or it is full. */
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { return false; }
  listeners.forEach((l) => l(key));
  return true;
}

/** Asks the browser not to clear this site's data when the phone runs low on space. */
export const keepStorage = () => navigator.storage?.persist?.().catch(() => false);
