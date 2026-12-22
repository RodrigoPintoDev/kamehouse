import { $, esc, load, save } from './util.js';

const QUERY = `query ($user: String) {
  anime: MediaListCollection(userName: $user, type: ANIME) { ...lists user { name siteUrl } }
  manga: MediaListCollection(userName: $user, type: MANGA) { ...lists }
}
fragment lists on MediaListCollection {
  lists { isCustomList entries { status score(format: POINT_10_DECIMAL) progress updatedAt
    media { id siteUrl title { userPreferred } episodes chapters coverImage { large } nextAiringEpisode { episode airingAt } } } }
}`;
const LABELS = {
  anime: { CURRENT: 'Watching', REPEATING: 'Rewatching', PLANNING: 'Planning', PAUSED: 'Paused', COMPLETED: 'Completed', DROPPED: 'Dropped' },
  manga: { CURRENT: 'Reading', REPEATING: 'Rereading', PLANNING: 'Planning', PAUSED: 'Paused', COMPLETED: 'Completed', DROPPED: 'Dropped' },
};
const FRESH_MS = 5 * 60 * 1000;
let type = 'anime';
const chosen = {};
let latest = null;

class NotFound extends Error {}
async function fetchLists(user) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { user } }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 404 || /not found|private/i.test(body.errors?.[0]?.message ?? '')) throw new NotFound();
  if (!res.ok || !body.data?.anime) throw new Error(`AniList answered ${res.status}`);
  const flat = (c) => {
    const seen = new Map(); // custom lists repeat entries
    for (const l of c?.lists ?? []) for (const e of l.entries) seen.set(e.media.id, e);
    return [...seen.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  };
  return { at: Date.now(), user: body.data.anime.user, anime: flat(body.data.anime), manga: flat(body.data.manga) };
}

const until = (airingAt) => {
  const hours = (airingAt * 1000 - Date.now()) / 36e5;
  if (hours < 0) return 'out now';
  if (hours < 1) return 'in under an hour';
  const [n, unit] = hours < 24 ? [Math.round(hours), 'hour'] : [Math.round(hours / 24), 'day'];
  return `in ${n} ${unit}${n === 1 ? '' : 's'}`;
};
function cover(e) {
  const m = e.media, total = type === 'anime' ? m.episodes : m.chapters;
  const unit = type === 'anime' ? 'Episode' : 'Chapter';
  const done = e.status === 'COMPLETED';
  const line = done ? '' : e.progress ? `${unit} ${e.progress}${total ? ` of ${total}` : ''}` : total ? `${total} ${unit.toLowerCase()}${total === 1 ? '' : 's'}` : '';
  return `<li><a href="${esc(m.siteUrl)}" target="_blank" rel="noopener noreferrer">
    <img src="${esc(m.coverImage.large)}" alt="" loading="lazy" decoding="async">
    <div class="bar"${total && e.progress && !done ? '' : ' style="visibility:hidden"'}><i style="width:${total ? Math.min(100, (e.progress / total) * 100) : 0}%"></i></div>
    <h2>${esc(m.title.userPreferred)}</h2>
    ${line ? `<p>${line}</p>` : ''}${e.score ? `<p>Scored ${e.score} out of 10</p>` : ''}
    ${m.nextAiringEpisode && ['CURRENT', 'REPEATING'].includes(e.status) ? `<p class="next">Episode ${m.nextAiringEpisode.episode} ${until(m.nextAiringEpisode.airingAt)}</p>` : ''}</a></li>`;
}

function draw(data) {
  latest = data;
  const entries = data[type], labels = LABELS[type];
  const present = Object.keys(labels).filter((s) => entries.some((e) => e.status === s));
  if (!present.includes(chosen[type])) chosen[type] = present[0];
  $('list-user').innerHTML = `<a href="${esc(data.user.siteUrl)}" target="_blank" rel="noopener noreferrer">${esc(data.user.name)} on AniList</a> <button type="button" id="change-user">Change</button>`;
  $('list-status').hidden = !present.length;
  $('list-status').innerHTML = present.map((s) => `<label><input type="radio" name="list" value="${s}"${s === chosen[type] ? ' checked' : ''}><span>${labels[s]} ${entries.filter((e) => e.status === s).length}</span></label>`).join('');
  $('covers').innerHTML = entries.filter((e) => e.status === chosen[type]).map(cover).join('');
  $('list-empty').hidden = present.length > 0;
  $('list-empty').innerHTML = present.length ? '' : `<p>There is no ${type} on this AniList profile yet.</p>`;
}
const message = (html) => { $('list-empty').hidden = !html; $('list-empty').innerHTML = html; };

function askUser(note) {
  $('connect').hidden = false;
  $('user').value = load('shelf:anilist', '') ?? '';
  if (note) $('connect-note').textContent = note;
  $('list-user').textContent = '';
  $('list-status').hidden = true;
  $('covers').innerHTML = '';
  message('');
}

export async function showList(next = type) {
  type = next;
  $('list-title').textContent = type === 'anime' ? 'Anime' : 'Manga';
  const user = load('shelf:anilist', null);
  if (!user) return askUser();
  $('connect').hidden = true;
  const cached = latest?.for === user ? latest : load('shelf:anilist-data', null);
  const usable = cached?.for === user;
  if (usable) { message(''); draw(cached); } else { $('list-status').hidden = true; $('covers').innerHTML = ''; message('<p>Loading your list from AniList.</p>'); }
  if (usable && Date.now() - cached.at < FRESH_MS) return;
  try {
    const data = { ...(await fetchLists(user)), for: user };
    save('shelf:anilist-data', data);
    if (load('shelf:anilist', null) === user) { message(''); draw(data); }
  } catch (err) {
    if (err instanceof NotFound) return askUser(`AniList has no public profile called ${user}. Check the spelling, or make the profile public.`);
    if (!usable) message('<p>AniList did not answer. Wait a minute, then try again.</p><button type="button" class="solid" id="retry">Try again</button>');
  }
}

export function initList() {
  $('connect').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = $('user').value.trim().replace(/^.*anilist\.co\/user\/([^/]+).*$/, '$1');
    if (user) { save('shelf:anilist', user); showList(); }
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
