// Keeps shelves in the private store. A shelf is found with a secret key that only its owner's devices have.
import { createHash } from 'node:crypto';
import { get, list, put } from '@vercel/blob';

const FOLDER = 'shelves/';
const MAX_SHELVES = 10; // this site is for one person, so nobody else can fill the store
const pathOf = (id, file) => `${FOLDER}${id}/${file}.json`;

/** The owner of a request, or null. The key itself is never stored, only its hash. */
export function shelfOf(req) {
  const key = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1];
  return key ? createHash('sha256').update(key).digest('hex') : null;
}

export async function readFile(path) {
  const found = await get(path, { access: 'private', useCache: false });
  return found?.stream ? new Response(found.stream).json() : null;
}

export const writeFile = (path, value) => put(path, JSON.stringify(value), { access: 'private', allowOverwrite: true, contentType: 'application/json' });

export const read = (id, file) => readFile(pathOf(id, file));
export const write = (id, file, value) => writeFile(pathOf(id, file), value);

/** Ids of the shelves that have this file. */
export async function shelvesWith(file) {
  const { blobs } = await list({ prefix: FOLDER });
  return blobs.filter((b) => b.pathname.endsWith(`/${file}.json`)).map((b) => b.pathname.slice(FOLDER.length).split('/')[0]);
}
export const isFull = async () => (await shelvesWith('data')).length >= MAX_SHELVES;
