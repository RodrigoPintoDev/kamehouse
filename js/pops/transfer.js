// Marks live in this browser, so moving them to another device means carrying them in a link.
import { toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { addMarks, idsMarked } from './marks.js';

const PREFIX = '#shelf=';
const pack = (data) => btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (text) => JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
const validIds = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,90}$/.test(id)) : []);

export async function sendShelf() {
  const have = idsMarked('have'), want = idsMarked('want');
  if (!have.length && !want.length) return toast('Mark a Pop first, then copy your shelf across.');
  const url = `${location.origin}${location.pathname}${PREFIX}${pack({ h: have, w: want, a: load(KEYS.user) })}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'My shelf', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Open it on your other device.'); }
  catch { prompt('Open this link on your other device', url); }
}

/** Offers to add the marks when the page was opened through such a link. */
export function receiveShelf() {
  if (!location.hash.startsWith(PREFIX)) return;
  try {
    const { h, w, a: user } = unpack(location.hash.slice(PREFIX.length));
    const have = validIds(h), want = validIds(w);
    if (confirm(`Add ${have.length} Have and ${want.length} Want marks to this device?`)) {
      addMarks({ have, want });
      if (typeof user === 'string' && !load(KEYS.user)) save(KEYS.user, user.slice(0, 40));
      toast('Your shelf is on this device now.');
    }
  } catch { toast('That link is incomplete. Copy it again from your other device.'); }
  history.replaceState(null, '', location.pathname + '#pops');
}
