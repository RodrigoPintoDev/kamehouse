// Backs everything up online by itself, and keeps devices with the same key alike.
// Each part (marks, games, ...) carries the time it last changed, and the latest one wins.
import { $, sendLink, toast } from '../lib/dom.js';
import { KEYS, load, onSave, save } from '../lib/storage.js';

const LINK = '#sync=';
const PARTS = ['marks', 'collections', 'user', 'suggestions', 'games', 'timer', 'notices', 'owned', 'shared', 'alerts', 'refused'];
const partOf = (key) => PARTS.find((p) => KEYS[p] === key);
const WAIT_MS = 30_000; // several changes in a row are sent together
const BACK_AFTER_MS = 5 * 60_000;

// { key, changed: { part: time }, sent: time, pending: boolean }
let sync = load(KEYS.sync) ?? { key: null, changed: {}, sent: 0, pending: false };
let applying = false;
let timer, looked = 0;
let onReceived, onWatched;

const remember = () => save(KEYS.sync, sync);
const newKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

export async function ask(path, method = 'GET', body) {
  const res = await fetch(`/api/${path}`, { method, headers: { authorization: `Bearer ${sync.key}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

/** Takes over whatever changed more recently elsewhere. */
async function receive() {
  const { values, prices = {}, sales = {}, finds = [] } = await ask('shelf');
  looked = Date.now();
  const newer = PARTS.filter((p) => values?.[p] && values[p].at > (sync.changed[p] ?? 0));
  applying = true;
  for (const p of newer) if (save(KEYS[p], values[p].value)) sync.changed[p] = values[p].at;
  applying = false;
  if (newer.length) { remember(); onReceived(newer.map((p) => KEYS[p])); }
  onWatched({ prices, sales, finds });
  return values;
}

async function send() {
  clearTimeout(timer);
  timer = null;
  try {
    const there = await receive() ?? {};
    const values = { ...there };
    for (const p of PARTS) if (sync.changed[p] && load(KEYS[p]) != null) values[p] = { at: sync.changed[p], value: load(KEYS[p]) };
    sync.pending = false; // a change while sending sets it again
    await ask('shelf', 'PUT', { values });
    sync.sent = Date.now();
  } catch { sync.pending = true; }
  remember();
  drawSync();
}

/** Makes sure the server has this device's latest, for things that depend on it. */
export async function sendNow() {
  if (!sync.key) { sync.key = newKey(); for (const p of PARTS) if (load(KEYS[p]) != null) sync.changed[p] ??= Date.now(); }
  await send();
  if (sync.pending) throw new Error('Not saved');
}

export function drawSync() {
  const minutes = Math.round((Date.now() - sync.sent) / 60_000);
  $('sync-status').textContent = sync.pending && sync.sent ? 'Waiting for a connection'
    : !sync.sent ? 'Starts with your first change'
      : `Saved online ${minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : new Date(sync.sent).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
}

async function shareLink() {
  try { await sendNow(); } catch { return toast('No connection. Try again in a moment.'); }
  sendLink('Kame House', `${location.origin}/${LINK}${sync.key}`, 'Link copied. Open it on your other device, and keep it private.');
}

const HOME = 'https://mykamehouse.vercel.app';
/** At the old address, offers to take everything to the new one. */
function initMove() {
  if (location.host !== 'shelf-eight-lac.vercel.app') return;
  $('move').hidden = false;
  $('move').addEventListener('click', async () => {
    try {
      await sendNow();
      // Otherwise every notification would come twice.
      const push = (await navigator.serviceWorker?.getRegistration())?.pushManager;
      await (await push?.getSubscription())?.unsubscribe();
      location.href = `${HOME}/${LINK}${sync.key}`;
    } catch { toast('No connection. Try again in a moment.'); }
  });
}

/** Joins the shelf of another device when the page was opened with its link. */
export async function receiveSync() {
  if (!location.hash.startsWith(LINK)) return;
  const key = location.hash.slice(LINK.length);
  history.replaceState(null, '', `${location.pathname}#pops`);
  if (!/^[\w-]{43}$/.test(key) || key === sync.key) return;
  const isUsed = ['marks', 'games', 'collections'].some((p) => load(KEYS[p]) != null);
  if (isUsed && !confirm('Use the list from your other device here? It replaces what is on this one.')) return;
  const before = sync;
  sync = { key, changed: {}, sent: 0, pending: false };
  try {
    if (!await receive()) throw new Error('Empty');
    sync.sent = Date.now();
    remember();
    toast('Everything is here.');
  } catch { sync = before; toast('That did not work. Check your connection and open the link again.'); }
}

/** `received(keys)` is called when another device changed something, and `watched({ prices, sales, finds })` with what the daily check found. */
export function initSync(received, watched) {
  onReceived = received;
  onWatched = watched;
  $('sync-link').addEventListener('click', shareLink);
  initMove();
  onSave((key) => {
    const part = partOf(key);
    if (applying || !part) return;
    // Reading the news is not worth starting a backup for, on a device that has nothing else.
    if (!sync.key) {
      if (part === 'notices') return;
      sync.key = newKey();
      for (const p of PARTS) if (load(KEYS[p]) != null) sync.changed[p] ??= Date.now();
    }
    sync.changed[part] = Date.now();
    sync.pending = true;
    remember();
    timer ??= setTimeout(send, WAIT_MS);
  });
  // Phones stop a page soon after it is left, so send straight away.
  document.addEventListener('visibilitychange', () => {
    if (!sync.key) return;
    if (document.visibilityState === 'hidden') { if (sync.pending) send(); } else if (Date.now() - looked > BACK_AFTER_MS) receive().catch(() => {});
  });
  addEventListener('online', () => { if (sync.pending) send(); });
  // A shelf from before online backup existed is saved on the first visit.
  if (!sync.key && ['marks', 'games', 'collections', 'suggestions'].some((p) => load(KEYS[p]) != null)) sendNow().catch(() => {});
  else if (sync.pending) send();
  else if (sync.key) receive().catch(() => {});
}
