// The notification history, and the switch for notifications on the phone.
import { $, esc, setMessage, toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { coverAddress } from '../games/card.js';
import { ask, sendNow } from '../menu/sync.js';
import { PUSH_PUBLIC_KEY } from './key.js';
import { firstState, gameNews, nextState, popNews, releaseNews, waitingFor } from './news.js';

const KEEP = 150;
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
  const fresh = news.filter((n) => !list.some((old) => old.id === n.id));
  if (!fresh.length && JSON.stringify(state) === JSON.stringify(stored().state)) return;
  save(KEYS.notices, { list: [...fresh, ...list].slice(0, KEEP), state });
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

/** Episodes of what is being watched that came out since AniList was last read. */
export const checkEpisodes = (entries) => add(entries.filter((e) => e.status === 'CURRENT' && e.media.nextAiringEpisode?.airingAt * 1000 < Date.now()).map(({ media }) => ({
  id: `ep:${media.id}:${media.nextAiringEpisode.episode}`, at: new Date(media.nextAiringEpisode.airingAt * 1000).toISOString().slice(0, 10),
  title: media.title.userPreferred, text: `Episode ${media.nextAiringEpisode.episode} is out`, image: media.coverImage.large, link: '#anime',
})));

const row = (n) => `<li${n.read ? '' : ' class="new"'}><a href="${esc(n.link)}">
  ${n.image ? `<img src="${esc(coverAddress(n.image))}" alt="" loading="lazy" referrerpolicy="origin">` : '<span class="no-image"></span>'}
  <span><b>${esc(n.title)}</b>${esc(n.text)}</span><time>${dayText(n.at)}</time></a></li>`;

export async function showNotices() {
  const saved = stored();
  $('notices').innerHTML = saved.list.map(row).join('');
  setMessage('notices-empty', saved.list.length ? '' : '<p>Nothing new yet.</p>');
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
  $('push').addEventListener('change', async ({ target }) => {
    target.disabled = true;
    try { await (target.checked ? turnOn() : turnOff()); } catch {
      target.checked = false;
      toast(Notification.permission === 'denied' ? 'Notifications are blocked. Allow them in the phone settings for this app.' : 'That did not work. Try again in a moment.');
    }
    target.disabled = false;
  });
}
