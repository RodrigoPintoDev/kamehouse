// The notification history, and the switch for notifications on the phone.
import { $, esc, segments, setMessage, toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { lastTab, rememberTab } from '../lib/tabs.js';
import { coverAddress } from '../games/card.js';
import { drawBundles } from './bundles.js';
import { ask, sendNow } from '../menu/sync.js';
import { PUSH_PUBLIC_KEY } from './key.js';
import { CATEGORIES, firstState, gameNews, nextState, popNews, premieres, releaseNews, waitingFor, withNews } from './news.js';

let category = Object.hasOwn(CATEGORIES, lastTab('alerts', '')) ? lastTab('alerts') : 'all';
const today = () => new Date().toISOString().slice(0, 10);
const stored = () => load(KEYS.notices, { list: [], read: null, state: null });
const dayText = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function drawUnread() {
  const { list } = stored();
  const count = list.filter((n) => !n.read).length;
  document.querySelectorAll('[data-unread]').forEach((b) => { b.hidden = !count; b.textContent = count > 99 ? '99+' : count; });
}

/** Adds news that is not in the history yet. */
function add(news, state = stored().state) {
  const { list } = stored();
  const next = withNews(list, news);
  if (JSON.stringify(next) === JSON.stringify(list) && JSON.stringify(state) === JSON.stringify(stored().state)) return;
  save(KEYS.notices, { list: next, state });
  drawUnread();
  if (!$('view-notices').hidden) showNotices();
}

/** Compares Pops and games with the last visit. */
export function checkNews(pops, games, isWanted) {
  if (!pops.length) return;
  const { state } = stored();
  const waiting = waitingFor(pops, isWanted);
  if (!state) return add([], firstState(pops, games, today(), waiting));
  add([...releaseNews(pops, isWanted, state, today()), ...popNews(pops, state), ...gameNews(games, state, today())], nextState(pops, games, state, today(), waiting));
}

export const checkDeals = (deals) => add(deals);

/** Anime and films on the list that came out lately. New episodes are left to AniList. */
export const checkPremieres = (entries) => add(premieres(entries, today()));

const row = (n) => `<li${n.read ? '' : ' class="new"'}><a href="${esc(n.link)}"${n.link.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"'}>
  ${n.image ? `<img src="${esc(coverAddress(n.image))}" alt="" loading="lazy" referrerpolicy="origin">` : '<span class="no-image"></span>'}
  <span><b>${esc(n.title)}</b>${esc(n.text)}</span><time>${dayText(n.at)}</time></a></li>`;

function drawList(all) {
  const list = category === 'all' ? all : all.filter((n) => CATEGORIES[category][1].test(n.id));
  $('notices').innerHTML = list.map(row).join('');
  setMessage('notices-empty', list.length ? '' : '<p>Nothing new yet.</p>');
  setMessage('bundles');
  if (category === 'deals') drawBundles().catch(() => '').then((html) => { if (category === 'deals') { setMessage('bundles', html); if (html) setMessage('notices-empty'); } });
}

export async function showNotices() {
  const saved = stored();
  $('notice-kinds').innerHTML = segments('notice-kind', [['all', 'All'], ...Object.entries(CATEGORIES).map(([key, [name]]) => [key, name])], category);
  drawList(saved.list);
  $('push').disabled = !('PushManager' in window) || !('Notification' in window);
  $('push').checked = Boolean(await currentDevice());
  if (saved.list.some((n) => !n.read)) save(KEYS.notices, { ...saved, list: saved.list.map((n) => ({ ...n, read: true })) });
  drawUnread();
}

const currentDevice = async () => (globalThis.Notification?.permission === 'granted' ? (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription() : null);

async function turnOn() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Blocked');
  const { pushManager } = await navigator.serviceWorker.ready;
  const device = await pushManager.getSubscription() ?? await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_PUBLIC_KEY });
  await sendNow(); // the server needs the games to watch their dates
  await ask('push', 'POST', { device });
}

async function turnOff() {
  const device = await currentDevice();
  if (!device) return;
  await ask('push', 'DELETE', { device }).catch(() => {});
  await device.unsubscribe();
}

export function initNotices() {
  drawUnread();
  $('notice-kinds').addEventListener('change', ({ target }) => { category = target.value; rememberTab('alerts', category); drawList(stored().list); });
  $('push').addEventListener('change', async ({ target }) => {
    target.disabled = true;
    try { await (target.checked ? turnOn() : turnOff()); } catch {
      target.checked = false;
      toast(Notification.permission === 'denied' ? 'Notifications are blocked. Allow them in the phone settings for this app.' : 'That did not work. Try again in a moment.');
    }
    target.disabled = false;
  });
}
