// Anime that were recommended and saved on this device.
import { esc, externalLink, joined, plural } from '../lib/dom.js';
import { outcome } from '../lib/recommend.js';
import { KEYS, load, save } from '../lib/storage.js';
import { findAnime } from './anilist.js';

const listeners = [];
export const onSuggestionsChange = (listener) => listeners.push(listener);
const store = (list) => { save(KEYS.suggestions, list); listeners.forEach((l) => l()); };
const saved = () => load(KEYS.suggestions, []);
/** After another device changed them. */
export const reloadSuggestions = () => listeners.forEach((l) => l());

/** Leaves out whatever has reached the AniList list since it was suggested. */
export function getSuggestions(entries = []) {
  const listed = new Set(entries.map((e) => e.media.id));
  return saved().filter((s) => !listed.has(s.id));
}
export const removeSuggestion = (id) => store(saved().filter((s) => s.id !== id));

/** Looks the titles up, saves the new ones and says what happened. */
export async function addSuggestions(pairs, entries = []) {
  const found = await findAnime(pairs.map(([title]) => title));
  const known = new Set([...entries.map((e) => e.media.id), ...saved().map((s) => s.id)]);
  const fresh = [], missing = [];
  found.forEach((m, i) => {
    if (!m) { missing.push(pairs[i][0]); return; }
    if (known.has(m.id)) return;
    known.add(m.id);
    fresh.push({ id: m.id, url: m.siteUrl, title: m.title.userPreferred, cover: m.coverImage.large, genres: m.genres, year: m.seasonYear, episodes: m.episodes, score: m.averageScore, reason: pairs[i][1] });
  });
  if (fresh.length) store([...fresh, ...saved()]);
  return { added: fresh.length, message: outcome(fresh.length, pairs.length - fresh.length - missing.length, missing) };
}

export const suggestionCard = (s) => `<li>${externalLink(s.url, `
    <img src="${esc(s.cover)}" alt="" loading="lazy" decoding="async">
    <h2>${esc(s.title)}</h2>
    <p>${esc(joined([s.year, s.episodes && plural(s.episodes, 'episode'), s.score && `${s.score}%`]))}</p>
    <p>${esc((s.genres ?? []).slice(0, 3).join(', '))}</p>
    ${s.reason ? `<p class="next">${esc(s.reason)}</p>` : ''}`)}
    <button type="button" class="quiet" data-forget="${s.id}" aria-label="Remove ${esc(s.title)}">Remove</button></li>`;
