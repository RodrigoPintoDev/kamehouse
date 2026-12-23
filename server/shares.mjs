// A want list that friends can open. Its address holds a random code that says nothing about the owner's key.
import { randomBytes } from 'node:crypto';
import { del } from '@vercel/blob';
import { read, readFile, write, writeFile } from './store.mjs';

const pathOf = (code) => `shares/${code}.json`;
export const isCode = (code) => typeof code === 'string' && /^[\w-]{16}$/.test(code);

/** The code of this owner's list, made on the first call. */
export async function shareOf(id) {
  const saved = await read(id, 'share');
  if (saved) return saved.code;
  const code = randomBytes(12).toString('base64url');
  await writeFile(pathOf(code), { id });
  await write(id, 'share', { code });
  return code;
}

export async function stopSharing(id) {
  const saved = await read(id, 'share');
  if (saved) await del([pathOf(saved.code), `shelves/${id}/share.json`]);
}

/** What is wanted, and nothing else from the backup. Null when the list is not shared. */
export async function wantsOf(code) {
  const share = await readFile(pathOf(code));
  if (!share) return null;
  const values = (await read(share.id, 'data'))?.values ?? {};
  const want = Object.entries(values.marks?.value ?? {}).filter(([, mark]) => mark === 'want').map(([id]) => id);
  // Pops from added collections are not in the site's own list, so they come along.
  const items = (values.collections?.value ?? []).flatMap((c) => c.items ?? []).filter((p) => want.includes(p.id));
  return { want, items };
}
