// The anime and manga views.
import { $, esc, externalLink, setMessage } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { fetchLists, ProfileNotFound, usernameFrom } from './anilist.js';
import { cover, MEDIA } from './cover.js';

const OWNER = 'Corsby'; // shown until someone picks another profile on this device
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
  if (!present.includes(chosen[type])) chosen[type] = present[0];
  $('list-user').innerHTML = `${externalLink(data.user.siteUrl, `${esc(data.user.name)} on AniList`)} <button type="button" id="change-user">Change</button>`;
  $('list-status').hidden = !present.length;
  $('list-status').innerHTML = present.map((s) => `<label><input type="radio" name="list" value="${s}"${s === chosen[type] ? ' checked' : ''}><span>${statuses[s]} ${withStatus(s).length}</span></label>`).join('');
  $('covers').innerHTML = withStatus(chosen[type]).map((e) => cover(e, type)).join('');
  setMessage('list-empty', present.length ? '' : `<p>There is no ${type} on this AniList profile yet.</p>`);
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
  const user = currentUser();
  $('connect').hidden = true;
  const cached = cachedLists(user);
  if (cached) draw(cached); else clearList(LOADING);
  if (cached && Date.now() - cached.at < FRESH_MS) return;
  try {
    const data = { ...(await fetchLists(user)), for: user, at: Date.now() };
    save(KEYS.lists, data);
    if (currentUser() === user) draw(data);
  } catch (err) {
    if (err instanceof ProfileNotFound) return askUser(`AniList has no public profile called ${user}. Check the spelling, or make the profile public.`);
    if (!cached) setMessage('list-empty', NO_ANSWER);
  }
}

export function initList() {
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
  });
}
