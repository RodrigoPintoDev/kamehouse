// Carries the shelf to another device in a link.
import { copyText, toast } from '../lib/dom.js';
import { restore, snapshot } from './backup.js';

const PREFIX = '#shelf=';
// Only what was typed in. Covers and details are looked up again on the other device.
const GAME_PARTS = ['id', 'title', 'status', 'hours', 'rating', 'platform', 'notes', 'reason'];
const packGame = (g) => GAME_PARTS.map((part) => g[part] ?? '');
const unpackGame = (parts) => Object.fromEntries(GAME_PARTS.map((part, i) => [part, parts[i]]));
const pack = (data) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

export async function sendShelf() {
  const { have, want, user, collections, games } = snapshot();
  if (!have.length && !want.length && !games.length) return toast('Mark a Pop or add a game first, then copy your shelf across.');
  const url = `${location.origin}${location.pathname}${PREFIX}${pack({ h: have, w: want, a: user, c: collections, g: games.map(packGame) })}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'My shelf', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copyText(url, 'Link copied. Open it on your other device.');
}

/** Offers to add the marks when the page was opened through such a link. */
export function receiveShelf() {
  if (!location.hash.startsWith(PREFIX)) return;
  const packed = location.hash.slice(PREFIX.length);
  history.replaceState(null, '', `${location.pathname}#pops`);
  try {
    const { h: have, w: want, a: user, c: collections, g: games = [] } = unpack(packed);
    restore({ have, want, user, collections, games: games.map(unpackGame) });
  } catch { toast('That link is incomplete. Copy it again from your other device.'); }
}
