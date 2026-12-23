// Shares the want list as a link that always shows the latest list.
import { $, sendLink, toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { ask, sendNow } from '../menu/sync.js';

export const isShared = () => Boolean(load(KEYS.shared));

async function share() {
  let code;
  try {
    await sendNow();
    ({ code } = await ask('wants', 'POST'));
  } catch { return toast('No connection. Try again in a moment.'); }
  save(KEYS.shared, code);
  sendLink('Funko Pops I want', `${location.origin}/wants.html#${code}`, 'Link copied.');
}

export async function stopSharing() {
  try { await ask('wants', 'DELETE'); } catch { return toast('No connection. Try again in a moment.'); }
  save(KEYS.shared, false);
  toast('The link no longer works.');
}

export const drawShare = (visible) => { $('share-wants').hidden = !visible; };
export const initShare = () => $('share-wants').addEventListener('click', share);
