// Carries the shelf to another device in a link.
import { copyText, toast } from '../lib/dom.js';
import { restore, snapshot } from './backup.js';

const PREFIX = '#shelf=';
const pack = (data) => btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (text) => JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));

export async function sendShelf() {
  const { have, want, user, collections } = snapshot();
  if (!have.length && !want.length) return toast('Mark a Pop first, then copy your shelf across.');
  const url = `${location.origin}${location.pathname}${PREFIX}${pack({ h: have, w: want, a: user, c: collections })}`;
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
    const { h: have, w: want, a: user, c: collections } = unpack(packed);
    restore({ have, want, user, collections });
  } catch { toast('That link is incomplete. Copy it again from your other device.'); }
}
