// The anime and manga views.
import { $, esc, externalLink, segments, setMessage } from '../lib/dom.js';
import { openRecommend } from '../lib/recommend.js';
import { KEYS, load, save } from '../lib/storage.js';
import { fetchLists, OWNER, ProfileNotFound, usernameFrom } from './anilist.js';
import { cover, MEDIA } from './cover.js';
import { offerAnime } from './recommend.js';
import { getSuggestions, onSuggestionsChange, removeSuggestion, suggestionCard } from './suggestions.js';

const SUGGESTED = 'SUGGESTED'; // a tab next to the AniList ones
const OTHER = { anime: 'manga', manga: 'anime' };
const FRESH_MS = 5 * 60 * 1000;
const LOADING = '<p>Loading your list from AniList.</p>';
const NO_ANSWER = '<p>AniList did not answer. Wait a minute, then try again.</p><button type="button" class="solid" id="retry">Try again</button>';
const currentUser = () => load(KEYS.user, OWNER);
let type = 'anime';
let latest = null;
const chosen = {}; // the status picked on each tab

function clearList(message = '') {
  $('list-status').hidden = true;
  $('covers').innerHTML = '';
  setMessage('list-empty', message);
}

function draw(data) {
  latest = data;
  const entries = data[type], { statuses } = MEDIA[type];
  const withStatus = (s) => entries.filter((e) => e.status === s);
  const present = Object.keys(statuses).filter((s) => withStatus(s).length);
  const suggestions = type === 'anime' ? getSuggestions(entries) : [];
  const tabs = present.map((s) => [s, `${statuses[s]} ${withStatus(s).length}`]);
  if (suggestions.length) tabs.unshift([SUGGESTED, `For you ${suggestions.length}`]);
  if (!tabs.some(([s]) => s === chosen[type])) chosen[type] = present[0] ?? tabs[0]?.[0];
  $('list-user').innerHTML = `${externalLink(data.user.siteUrl, `${esc(data.user.name)} on AniList`)} <button type="button" id="change-user">Change</button> <a class="quiet" href="#${OTHER[type]}">${MEDIA[OTHER[type]].title} list</a>`;
  $('list-status').hidden = !tabs.length;
  $('list-status').innerHTML = segments('list', tabs, chosen[type]);
  $('covers').innerHTML = (chosen[type] === SUGGESTED ? suggestions.map(suggestionCard) : withStatus(chosen[type]).map((e) => cover(e, type))).join('');
  setMessage('list-empty', tabs.length ? '' : `<p>There is no ${type} on this AniList profile yet.</p>`);
}

function askUser(note) {
  $('connect').hidden = false;
  $('user').value = currentUser();
  if (note) $('connect-note').textContent = note;
  $('list-user').textContent = '';
  clearList();
}

function cachedLists(user) {
  const cached = latest?.for === user ? latest : load(KEYS.lists);
  return cached?.for === user ? cached : null;
}

export async function showList(next = type) {
  type = next;
  $('list-title').textContent = MEDIA[type].title;
  $('recommend-open').hidden = type !== 'anime';
  const user = currentUser();
  $('connect').hidden = true;
  const cached = cachedLists(user);
  if (cached) draw(cached); else clearList(LOADING);
  if (cached?.anime[0]?.media.genres && Date.now() - cached.at < FRESH_MS) return;
  try {
    const data = { ...(await fetchLists(user)), for: user, at: Date.now() };
    save(KEYS.lists, data);
    if (currentUser() === user) draw(data);
  } catch (err) {
    if (err instanceof ProfileNotFound) return askUser(`AniList has no public profile called ${user}. Check the spelling, or make the profile public.`);
    if (!cached) setMessage('list-empty', NO_ANSWER);
  }
}

/** Opens the anime tab on what was just suggested. */
export function showSuggestions() {
  chosen.anime = SUGGESTED;
  if (type === 'anime' && latest) draw(latest);
}

export function initList() {
  offerAnime({ user: currentUser, lists: () => latest, onAdded: showSuggestions });
  onSuggestionsChange(() => { if (latest && type === 'anime') draw(latest); });
  $('connect').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = usernameFrom($('user').value);
    if (user) { save(KEYS.user, user); showList(); }
  });
  $('list-status').addEventListener('change', (e) => {
    chosen[type] = e.target.value;
    if (latest) { draw(latest); document.querySelector('[name=list]:checked')?.focus(); }
  });
  $('view-list').addEventListener('click', (e) => {
    if (e.target.id === 'change-user') { askUser(); $('user').select(); }
    if (e.target.id === 'retry') showList();
    if (e.target.id === 'recommend-open') openRecommend('anime');
    if (e.target.dataset.forget) removeSuggestion(Number(e.target.dataset.forget));
  });
}
