// Remembers which tabs were open, on this device only.
import { KEYS, load, save } from './storage.js';

export const lastTab = (name, fallback) => load(KEYS.tabs, {})[name] ?? fallback;
export function rememberTab(name, value) {
  if (lastTab(name) !== value) save(KEYS.tabs, { ...load(KEYS.tabs, {}), [name]: value });
}
