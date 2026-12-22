// Anime that were recommended and saved on this device.
import { esc, externalLink, joined, plural } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { findAnime } from './anilist.js';

export const LINK = '#suggest=';
const MAX = 20;
const listeners = [];
export const onSuggestionsChange = (listener) => listeners.push(listener);
const store = (list) => { save(KEYS.suggestions, list); listeners.forEach((l) => l()); };
const saved = () => load(KEYS.suggestions, []);

/** Leaves out whatever has reached the AniList list since it was suggested. */
export function getSuggestions(entries = []) {
  const listed = new Set(entries.map((e) => e.media.id));
  return saved().filter((s) => !listed.has(s.id));
}
export const removeSuggestion = (id) => store(saved().filter((s) => s.id !== id));

const tidy = (text) => text.replace(/[*_`]+/g, '').replace(/^\s*(?:[-•]|\d+[.)])\s*/, '').trim();
const decode = (text) => { try { return decodeURIComponent(text); } catch { return text; } };

/** Reads a suggestion link, or an answer pasted from a chat. Returns [title, reason] pairs. */
export function parseSuggestions(text) {
  const link = text.match(/#suggest=([^\s)\]>"]+)/)?.[1];
  const pairs = link
    ? decode(link.replace(/\+/g, ' ')).split('|').map((item) => item.split('~'))
    : text.split('\n').filter((line) => line.includes('|') && !/^[\s|:-]+$/.test(line)).map((line) => line.replace(/^\s*\|/, '').split('|'));
  const seen = new Set();
  return pairs.map(([title = '', reason = '']) => [tidy(title).slice(0, 120), tidy(reason).slice(0, 240)])
    .filter(([title]) => title && !/^(title|anime)$/i.test(title) && !seen.has(title.toLowerCase()) && seen.add(title.toLowerCase()))
    .slice(0, MAX);
}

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
  const skipped = pairs.length - fresh.length - missing.length;
  return { added: fresh.length, message: joined([
    fresh.length ? `Added ${plural(fresh.length, 'suggestion')}` : 'Nothing new to add',
    skipped && `${skipped} already on your list`,
    missing.length && `not found: ${missing.join(', ')}`,
  ]) + '.' };
}

export const suggestionCard = (s) => `<li>${externalLink(s.url, `
    <img src="${esc(s.cover)}" alt="" loading="lazy" decoding="async">
    <h2>${esc(s.title)}</h2>
    <p>${esc(joined([s.year, s.episodes && plural(s.episodes, 'episode'), s.score && `${s.score}%`]))}</p>
    <p>${esc((s.genres ?? []).slice(0, 3).join(', '))}</p>
    ${s.reason ? `<p class="next">${esc(s.reason)}</p>` : ''}`)}
    <button type="button" class="quiet" data-forget="${s.id}" aria-label="Remove ${esc(s.title)}">Remove</button></li>`;
