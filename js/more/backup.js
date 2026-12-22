// Everything worth keeping, as one object. The backup file and the copy link both use it.
import { addGames, allGames, cleanGames } from '../games/games.js';
import { plural, toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { addCollection, customCollections } from '../pops/collections.js';
import { collectionsChanged } from '../pops/index.js';
import { addMarks, cleanMarks, idsMarked } from '../pops/marks.js';

export const snapshot = () => ({ have: idsMarked('have'), want: idsMarked('want'), user: load(KEYS.user), suggestions: load(KEYS.suggestions, []), collections: customCollections().map((c) => c.name), games: allGames() });

const isSuggestion = (s) => Number.isInteger(s?.id) && typeof s.title === 'string' && /^https:\/\/anilist\.co\//.test(s.url) && /^https:\/\//.test(s.cover);

async function addMissingCollections(names) {
  const mine = customCollections().map((c) => c.name);
  const missing = (Array.isArray(names) ? names : []).filter((n) => typeof n === 'string' && !mine.includes(n)).slice(0, 30);
  for (const name of missing) await addCollection(name).catch(() => toast(`Could not add ${name}. Add it again from the Pops page.`));
  if (missing.length) collectionsChanged();
}

/** Adds what is missing after asking. Nothing already on this device is removed. */
export function restore(data) {
  const { have, want } = cleanMarks(data);
  const games = cleanGames(data.games);
  if (!confirm(`Add ${have.length} Have and ${want.length} Want marks${games.length ? ` and ${plural(games.length, 'game')}` : ''} to this device?`)) return;
  addMarks({ have, want });
  addGames(games);
  if (typeof data.user === 'string' && !load(KEYS.user)) save(KEYS.user, data.user.slice(0, 40));
  const mine = load(KEYS.suggestions, []);
  const others = (Array.isArray(data.suggestions) ? data.suggestions : []).filter((s) => isSuggestion(s) && !mine.some((m) => m.id === s.id));
  if (others.length) save(KEYS.suggestions, [...mine, ...others]);
  toast('Your shelf is on this device now.');
  addMissingCollections(data.collections);
}

export function saveFile() {
  const data = { app: 'shelf', version: 1, saved: new Date().toISOString(), ...snapshot() };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  link.download = `shelf-backup-${data.saved.slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  toast(`Backup saved with ${plural(data.have.length + data.want.length, 'mark')} and ${plural(data.games.length, 'game')}. Look in Downloads.`);
}

export async function loadFile(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'shelf') throw new Error('Not a backup');
    restore(data);
  } catch { toast('That file is not a shelf backup.'); }
}
