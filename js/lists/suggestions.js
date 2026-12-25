// Anime that were recommended and saved on this device.
import { esc, externalLink, joined, plural } from '../lib/dom.js';
import { outcome } from '../lib/recommend.js';
import { isRefused, refuse } from '../lib/refused.js';
import { KEYS, load, save } from '../lib/storage.js';
import { englishTitles, findAnime } from './anilist.js';
import { titleOf } from './taste.js';

const listeners = [];
export const onSuggestionsChange = (listener) => listeners.push(listener);
const store = (list) => { save(KEYS.suggestions, list); listeners.forEach((l) => l()); };
const saved = () => load(KEYS.suggestions, []);
export const savedSuggestions = saved;
/** After another device changed them. */
export const reloadSuggestions = () => listeners.forEach((l) => l());

/** Suggestions from before v1.2 were kept under their original title. */
export async function renameSuggestions() {
  const old = saved().filter((s) => !s.english);
  if (!old.length) return;
  const titles = await englishTitles(old.map((s) => s.id));
  store(saved().map((s) => ({ ...s, title: titles[s.id] ?? s.title, english: true })));
}

/** Leaves out whatever has reached the AniList list since it was suggested. */
export function getSuggestions(entries = []) {
  const listed = new Set(entries.map((e) => e.media.id));
  return saved().filter((s) => !listed.has(s.id));
}
/** Takes a suggestion away, and remembers not to bring it back. */
export function removeSuggestion(id) {
  const gone = saved().find((s) => s.id === id);
  if (gone) refuse('anime', gone);
  store(saved().filter((s) => s.id !== id));
}

const SAME_STORY = new Set(['PREQUEL', 'SEQUEL', 'PARENT', 'SIDE_STORY', 'SPIN_OFF', 'ALTERNATIVE', 'SUMMARY', 'COMPILATION']);
/** Another season or film of something on the list is not a new suggestion. */
const isKnown = (m, listed) => listed.has(m.id) || (m.relations?.edges ?? []).some((r) => SAME_STORY.has(r.relationType) && listed.has(r.node.id));

/** Looks the titles up, saves the new ones and says what happened. */
export async function addSuggestions(pairs, entries = []) {
  const found = await findAnime(pairs.map(([title]) => title));
  const listed = new Set([...entries.map((e) => e.media.id), ...saved().map((s) => s.id)]);
  const fresh = [], known = [], no = [], missing = [];
  found.forEach((m, i) => {
    if (!m) { missing.push(pairs[i][0]); return; }
    if (isKnown(m, listed)) { known.push(titleOf(m)); return; }
    if (isRefused('anime', m.id)) { no.push(titleOf(m)); return; }
    listed.add(m.id);
    fresh.push({ id: m.id, url: m.siteUrl, title: titleOf(m), english: true, cover: m.coverImage.large, genres: m.genres, year: m.seasonYear, episodes: m.episodes, score: m.averageScore, reason: pairs[i][1] });
  });
  if (fresh.length) store([...fresh, ...saved()]);
  return { added: fresh.length, message: outcome(fresh.length, { known, no, missing }) };
}

export const suggestionCard = (s) => `<li>${externalLink(s.url, `
    <img src="${esc(s.cover)}" alt="" loading="lazy" decoding="async">
    <h2>${esc(s.title)}</h2>
    <p>${esc(joined([s.year, s.episodes && plural(s.episodes, 'episode'), s.score && `${s.score}%`]))}</p>
    <p>${esc((s.genres ?? []).slice(0, 3).join(', '))}</p>
    ${s.reason ? `<p class="next">${esc(s.reason)}</p>` : ''}`)}
    <button type="button" class="quiet" data-forget="${s.id}" aria-label="Remove ${esc(s.title)}">Remove</button></li>`;
