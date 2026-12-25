// The anime and manga views.
import { $, esc, externalLink, fold, segments, setMessage, showChosen, toast } from '../lib/dom.js';
import { openRecommend } from '../lib/recommend.js';
import { KEYS, load, save } from '../lib/storage.js';
import { lastTab, rememberTab } from '../lib/tabs.js';
import { fetchLists, OWNER, ProfileNotFound, usernameFrom } from './anilist.js';
import { checkPremieres } from '../notices/index.js';
import { cover, MEDIA } from './cover.js';
import { offerAnime } from './recommend.js';
import { getSuggestions, onSuggestionsChange, removeSuggestion, renameSuggestions, suggestionCard } from './suggestions.js';

const SUGGESTED = 'SUGGESTED'; // a tab next to the AniList ones
const FRESH_MS = 5 * 60 * 1000;
const STALE_MS = 3 * 36e5;
const LOADING = '<p>Loading.</p>';
const NO_ANSWER = '<p>AniList did not answer. Wait a minute, then try again.</p><button type="button" class="solid" id="retry">Try again</button>';
const currentUser = () => load(KEYS.user, OWNER);
let type = 'anime';
let latest = null;
const chosen = { anime: lastTab('anime'), manga: lastTab('manga') }; // the status picked on each tab

function clearList(message = '') {
  $('list-status').hidden = true;
  $('covers').innerHTML = '';
  setMessage('list-empty', message);
}

/** Everything whose title has the words, whatever its status. */
function drawFound(entries, suggestions, text) {
  const words = fold(text).split(/\s+/), { statuses } = MEDIA[type];
  const has = (...titles) => { const said = fold(titles.filter(Boolean).join(' ')); return words.every((w) => said.includes(w)); };
  const found = entries.filter(({ media }) => has(media.title.userPreferred, media.title.english));
  $('list-status').hidden = true;
  $('covers').innerHTML = [...found.map((e) => cover(e, type, statuses[e.status])), ...suggestions.filter((s) => has(s.title)).map(suggestionCard)].join('');
  setMessage('list-empty', $('covers').childElementCount ? '' : `<p>Not on your list.</p><p>${externalLink(`https://anilist.co/search/${type}?search=${encodeURIComponent(text)}`, 'Search AniList')}</p>`);
}

function draw(data) {
  latest = data;
  const entries = data[type], { statuses } = MEDIA[type], text = $('list-q').value.trim();
  if (text) return drawFound(entries, type === 'anime' ? getSuggestions(entries) : [], text);
  const withStatus = (s) => entries.filter((e) => e.status === s);
  const present = Object.keys(statuses).filter((s) => withStatus(s).length);
  const suggestions = type === 'anime' ? getSuggestions(entries) : [];
  const tabs = present.map((s) => [s, `${statuses[s]} ${withStatus(s).length}`]);
  if (suggestions.length) tabs.unshift([SUGGESTED, `For you ${suggestions.length}`]);
  if (!tabs.some(([s]) => s === chosen[type])) chosen[type] = tabs[0]?.[0]; // suggestions first, when there are any
  $('list-status').hidden = !tabs.length;
  $('list-status').innerHTML = segments('list', tabs, chosen[type]);
  showChosen('list-status');
  $('covers').innerHTML = (chosen[type] === SUGGESTED ? suggestions.map(suggestionCard) : withStatus(chosen[type]).map((e) => cover(e, type))).join('');
  setMessage('list-empty', tabs.length ? '' : `<p>No ${type} on this AniList profile.</p>`);
}

function cachedLists(user) {
  const cached = latest?.for === user ? latest : load(KEYS.lists);
  return cached?.for === user ? cached : null;
}

/** Reads AniList again and keeps the answer. */
async function updateLists() {
  const user = currentUser();
  const data = { ...(await fetchLists(user)), for: user, at: Date.now() };
  save(KEYS.lists, data);
  checkPremieres(data.anime);
  return data;
}

/** Notices what premiered, also when the anime page is not opened. */
export async function checkLists() {
  const cached = cachedLists(currentUser());
  if (!cached || Date.now() - cached.at < STALE_MS) return;
  await updateLists();
}

export async function showList(next = type) {
  if (next !== type) $('list-q').value = '';
  type = next;
  $('list-title').textContent = MEDIA[type].title;
  $('recommend-open').hidden = type !== 'anime';
  const user = currentUser();
  const cached = cachedLists(user);
  if (cached) draw(cached); else clearList(LOADING);
  if (cached?.anime[0]?.media.popularity != null && Date.now() - cached.at < FRESH_MS) return;
  try {
    const data = await updateLists();
    if (currentUser() === user) draw(data);
  } catch (err) {
    if (err instanceof ProfileNotFound) clearList(`<p>AniList has no public profile called ${esc(user)}.</p><p><a href="#settings">Change it in Settings</a></p>`);
    else if (!cached) setMessage('list-empty', NO_ANSWER);
  }
}

/** Opens the anime tab on what was just suggested. */
export function showSuggestions() {
  chosen.anime = SUGGESTED;
  $('list-q').value = '';
  if (type === 'anime' && latest) draw(latest);
}

export function initList() {
  renameSuggestions().catch(() => {});
  offerAnime({ user: currentUser, lists: () => latest, onAdded: showSuggestions });
  onSuggestionsChange(() => { if (latest && type === 'anime') draw(latest); });
  $('connect').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = usernameFrom($('user').value);
    if (user) { save(KEYS.user, user); latest = null; toast(`Now using ${user}.`); }
  });
  $('list-q').addEventListener('input', () => { if (latest) draw(latest); });
  $('list-status').addEventListener('change', (e) => {
    chosen[type] = e.target.value;
    rememberTab(type, chosen[type]);
    if (latest) { draw(latest); document.querySelector('[name=list]:checked')?.focus(); }
  });
  $('view-list').addEventListener('click', (e) => {
    if (e.target.id === 'retry') showList();
    if (e.target.id === 'recommend-open') openRecommend('anime');
    if (e.target.dataset.forget) removeSuggestion(Number(e.target.dataset.forget));
  });
}
