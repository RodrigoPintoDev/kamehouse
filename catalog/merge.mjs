import { findMatch, idFor, IGNORE } from './match.mjs';
import { applyPrices } from './prices.mjs';
import { ANY_EXCLUSIVE } from './traits.mjs';

const MAX_PHOTOS = 10;
const FILL_IF_MISSING = ['number', 'itemNo', 'finish', 'chaseFinish', 'size', 'series', 'year', 'url'];
const photoKey = (src) => src.split('?')[0]; // shops change the query without changing the photo
const isWikiPhoto = (src) => src.includes('nocookie.net') || src.startsWith('File:');
const saleKey = (i) => (i.number ? `${i.franchise} ${i.number}` : i.id);

function uniqueId(p, taken, prefix) {
  let id = prefix + idFor(p);
  while (taken.has(id)) id += '-2';
  taken.add(id);
  return id;
}

const createEntry = (p, id, added) => ({
  id, franchise: p.franchise, number: p.number, itemNo: p.itemNo, name: p.name, series: p.series, line: p.line, size: p.size ?? null, finish: p.finish, chaseFinish: p.chaseFinish,
  exclusive: p.exclusive, year: p.year, images: [...p.images], url: p.url, added,
});

function updateEntry(entry, p) {
  if (p.from === 'wiki') Object.assign(entry, { name: p.name, series: p.series });
  for (const field of FILL_IF_MISSING) entry[field] ??= p[field];
  if (!entry.exclusive || entry.exclusive === ANY_EXCLUSIVE) entry.exclusive = p.exclusive ?? entry.exclusive;
  for (const src of p.images) {
    const known = entry.images.some((s) => photoKey(s) === photoKey(src));
    if (!known && entry.images.length < MAX_PHOTOS) entry.images.push(src);
  }
}

/**
 * Shops show the item they sell, so their photos come first. When a box number has several
 * versions they sometimes show the wrong one, and the wiki, which has a photo per version, leads.
 */
function orderPhotos(items) {
  const versions = new Map();
  for (const i of items) versions.set(saleKey(i), (versions.get(saleKey(i)) ?? 0) + 1);
  for (const i of items) {
    const wikiFirst = versions.get(saleKey(i)) > 1 ? -1 : 1;
    i.images.sort((a, b) => wikiFirst * (isWikiPhoto(a) - isWikiPhoto(b)));
  }
}

/** A box number is a pre-order while Funko says so, or else while nobody sells any version of it. Some shops forget to say it. */
function applyPreorders(items, listings) {
  const state = new Map();
  for (const [entry, preorder] of listings) state.set(saleKey(entry), (state.get(saleKey(entry)) ?? true) && preorder);
  for (const [entry, preorder, from] of listings) if (from === 'funko' && preorder) state.set(saleKey(entry), true);
  for (const i of items) if (state.has(saleKey(i))) i.preorder = state.get(saleKey(i));
}

/**
 * Folds fresh records into the saved catalogue. Entries are never removed and
 * ids never change, because saved Have/Want marks point at them.
 * `prefix` keeps the ids of a separate catalogue apart from this one.
 */
export function merge(saved, incoming, today, prefix = '', rates = {}) {
  const items = saved.map((i) => ({ ...i, images: [...i.images] }));
  const known = new Set(saved.map((i) => i.franchise)); // nothing is "new" the first time a franchise is read
  // A figure from an earlier year is new to this list, not a new release.
  const addedOn = (p) => (known.has(p.franchise) && !(p.year && p.year < Number(today.slice(0, 4))) ? today : null);
  const taken = new Set(items.map((i) => i.id));
  const listings = [];
  const offers = [];
  const ignored = [];

  for (let p of incoming) {
    let entry = findMatch(items, p);
    if (entry === IGNORE) { ignored.push(p); continue; }
    // A shop that leaves out the box number may sell another figure with the same name.
    if (entry?.number && p.number == null && p.from === 'shop') {
      if (!entry.images.length) entry.images.push(...p.images);
      continue;
    }
    if (entry) updateEntry(entry, p);
    else {
      // Another version of a figure goes by the name it already has here.
      const sibling = p.from !== 'wiki' && p.number && items.find((i) => i.number === p.number && i.franchise === p.franchise && i.line === p.line);
      if (sibling) p = { ...p, name: sibling.name };
      items.push(entry = createEntry(p, uniqueId(p, taken, prefix), addedOn(p)));
    }
    if (p.price) offers.push([entry, p.price]);
    if (p.preorder != null) listings.push([entry, p.preorder, p.from]);
  }
  applyPreorders(items, listings);
  applyPrices(items, offers, rates);
  orderPhotos(items);
  items.sort((a, b) => (a.number ?? 1e6) - (b.number ?? 1e6) || a.id.localeCompare(b.id));
  return { items, ignored };
}
