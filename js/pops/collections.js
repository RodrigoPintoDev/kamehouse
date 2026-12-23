// Collections added on this device. The server finds the Pops, and this keeps them, so ids and marks stay put.
import { arrangePhotos } from '../../catalog/arrange.mjs';
import { merge } from '../../catalog/merge.mjs';
import { KEYS, load, save } from '../lib/storage.js';

const today = () => new Date().toISOString().slice(0, 10);
const all = () => load(KEYS.collections, []);
export const customCollections = all;

async function lookUp(query) {
  const res = await fetch(`/api/collection${query}`);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

/** Reads a collection again and folds what is new into what is already saved. */
async function read(name, saved = [], known = {}) {
  const { slug, records, shapes: fresh = {} } = await lookUp(`?name=${encodeURIComponent(name)}`);
  const shapes = { ...known, ...fresh };
  return { name, slug, checked: today(), shapes, items: arrangePhotos(merge(saved, records, today(), `${slug}-`).items, shapes) };
}

/** Looks a collection up without adding it. */
export async function findCollection(name) {
  const found = await read(name);
  // They are only new to this device.
  return { ...found, items: found.items.map((p) => ({ ...p, added: null })) };
}

export function keepCollection(found) {
  const others = all().filter((c) => c.slug !== found.slug);
  return save(KEYS.collections, [...others, found]);
}

/** For a collection that is known to be right, such as one from a backup. */
export async function addCollection(name) {
  const found = await findCollection(name);
  if (!found.items.length || !keepCollection(found)) throw new Error('Not added');
}

export const removeCollection = (name) => save(KEYS.collections, all().filter((c) => c.name !== name));

/** Once a day, looks for new Pops in every added collection. Returns whether anything was read. */
export async function refreshCollections() {
  const due = all().filter((c) => c.checked !== today());
  const fresh = (await Promise.allSettled(due.map((c) => read(c.name, c.items, c.shapes)))).flatMap((r) => r.value ?? []);
  // Collections may have been added or removed while waiting.
  if (fresh.length) save(KEYS.collections, all().map((c) => fresh.find((f) => f.name === c.name) ?? c));
  return fresh.length > 0;
}

let titles;
export const suggestTitles = () => (titles ??= lookUp('').then((r) => r.titles).catch(() => { titles = null; return []; }));
