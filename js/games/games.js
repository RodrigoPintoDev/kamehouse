// The saved games.
import { refuse } from '../lib/refused.js';
import { KEYS, load, save } from '../lib/storage.js';
import { consoleName } from './consoles.js';

export const STATUSES = { playing: 'Playing', want: 'Want', played: 'Played', dropped: 'Dropped' };
const MOVED = { check: 'want', later: 'want', wish: 'want', done: 'played' };
// There used to be other ones. For a while dropped games were kept as played, with a note.
const DROPPED = /^Dropped\.\s*/;
const upToDate = (g) => (g.status === 'played' && DROPPED.test(g.notes) ? { ...g, status: 'dropped', notes: g.notes.replace(DROPPED, '') } : MOVED[g.status] ? { ...g, status: MOVED[g.status], platform: consoleName(g.platform ?? '') } : g);
export const MAX_RATING = 10;
const listeners = [];
export const onGamesChange = (listener) => listeners.push(listener);

export const allGames = () => load(KEYS.games, []).map(upToDate);
/** After another device changed them. */
export const reloadGames = () => listeners.forEach((l) => l());
export const getGame = (id) => allGames().find((g) => g.id === id);

function store(games) {
  const saved = save(KEYS.games, games);
  listeners.forEach((l) => l());
  return saved;
}

/** Adds a game or updates it. The latest change comes first. */
export const putGame = (game) => store([{ ...game, changed: Date.now() }, ...allGames().filter((g) => g.id !== game.id)]);
export function removeGame(id) {
  const gone = getGame(id);
  if (gone?.reason && gone.status === 'want') refuse('games', gone); // a suggestion that was not for me
  store(allGames().filter((g) => g.id !== id));
}

/** Adds games that are not saved yet. Returns how many. */
export function addGames(games) {
  const mine = allGames();
  const fresh = games.filter((g) => !mine.some((m) => m.id === g.id));
  if (fresh.length) store([...fresh.map((g) => ({ ...g, changed: g.changed ?? Date.now() })), ...mine]);
  return fresh.length;
}

/** Fills in looked up details without counting as a change. */
export const updateDetails = (byId) => store(allGames().map((g) => (byId[g.id] ? { ...g, ...byId[g.id] } : g)));

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const number = (value, max) => (Number.isFinite(value) && value > 0 && value <= max ? value : null);
const words = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === 'string').slice(0, 20).map((v) => v.slice(0, 60)) : []);
const secure = (value) => (/^https:\/\//.test(value) ? text(value, 500) : null);

/** Keeps only what a game should have, for data that comes from a file or a link. */
export function cleanGames(list) {
  return (Array.isArray(list) ? list : []).map((g) => (g ? upToDate(g) : g)).filter((g) => /^[wcsm][\w-]{1,80}$/.test(g?.id) && text(g.title, 1)).slice(0, 5000).map((g) => ({
    id: g.id, title: text(g.title, 160), status: Object.hasOwn(STATUSES, g.status) ? g.status : 'want',
    hours: number(g.hours, 99999), rating: number(g.rating, MAX_RATING), platform: text(g.platform, 60), notes: text(g.notes, 2000), reason: text(g.reason, 240),
    cover: secure(g.cover), url: secure(g.url), about: text(g.about, 600), released: text(g.released, 10), genres: words(g.genres), platforms: words(g.platforms), developer: text(g.developer, 120),
    sale: g.sale === true || undefined, checked: text(g.checked, 10), changed: number(g.changed, 1e14) ?? undefined,
  }));
}
