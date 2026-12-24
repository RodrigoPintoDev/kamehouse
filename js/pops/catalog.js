// Loads the Pop list and knows how to describe a Pop in words.
import { fold, joined } from '../lib/dom.js';
import { customCollections } from './collections.js';
import { isMainLine } from '../../catalog/traits.mjs';
import { ALL, currentFranchise, seriesName } from './franchises.js';

// The daily update lands in the repo first, so read it there. The copy next to the page is the backup.
export const DATA = 'https://raw.githubusercontent.com/RodrigoPintoDev/kamehouse/main/data';
const LISTS = [`${DATA}/pops.json`, 'data/pops.json'];
const LIST_TIMEOUT_MS = 5000;
const NEW_FOR_MS = 45 * 864e5;
let listed = []; // the list that comes with the site
let pops = [];
let byId = new Map();

export const isLoaded = () => pops.length > 0;
/** The Pops of the collection on screen. */
export const currentPops = () => (currentFranchise() === ALL ? pops : pops.filter((p) => p.franchise === currentFranchise()));
export const allPops = () => pops;
/** When each collection last got a new Pop. */
export function lastAdded() {
  const last = {};
  for (const p of pops) if (p.added > (last[p.franchise] ?? '')) last[p.franchise] = p.added;
  return last;
}
export const getPop = (id) => byId.get(id);

export const versionOf = (p) => joined([!isMainLine(p.line) && p.line, p.finish, p.chaseFinish?.toLowerCase()]);
export const labelOf = (p) => joined([p.name, p.finish, p.chaseFinish?.toLowerCase()]);
export const seriesAndYear = (p) => joined([seriesName(p), p.year]);
export const exclusiveText = (p) => (!p.exclusive || /^Exclusive$|Edition$/.test(p.exclusive) ? p.exclusive ?? '' : `${p.exclusive} exclusive`);
export const flagOf = (p) => (p.preorder ? 'Pre-order' : p.added && Date.now() - Date.parse(p.added) < NEW_FOR_MS ? 'New' : '');

const searchText = (p) => fold(`${p.name} #${p.number ?? ''} ${p.finish ?? ''} ${p.chaseFinish ?? ''} ${p.exclusive ?? ''} ${seriesName(p)} ${p.line} ${p.year ?? ''}`)
  .replace(/super saiyan/g, 'super saiyan ssj ss').replace(/\bglow\b/g, 'glow in the dark gitd');

async function fetchList([url, ...backups]) {
  try {
    const res = await fetch(url, { cache: 'no-cache', signal: backups.length ? AbortSignal.timeout(LIST_TIMEOUT_MS) : undefined });
    if (!res.ok) throw new Error(res.status);
    const list = await res.json();
    // GitHub can serve an older list for a few minutes, from before the site changed how it reads them.
    if (!list.items?.[0]?.franchise) throw new Error('Unusable list');
    return list;
  } catch (err) {
    if (!backups.length) throw err;
    return fetchList(backups);
  }
}

/** Offers on second-hand sites. Nothing depends on them, so a failure is just no offers. */
export const loadDeals = () => fetch(`${DATA}/deals.json`, { cache: 'no-cache', signal: AbortSignal.timeout(LIST_TIMEOUT_MS) }).then((res) => (res.ok ? res.json() : [])).catch(() => []);

/** Box numbers go up over time, so a Pop with no known year is sorted with its neighbours. Only for sorting, never shown. */
function estimateRelease(list) {
  const lastYear = {}; // by line, because each has its own numbers
  for (const p of [...list].sort((a, b) => (a.number ?? 0) - (b.number ?? 0))) {
    if (p.year && p.number) lastYear[p.line] = Math.max(p.year, lastYear[p.line] ?? 0);
    p.released = p.year ?? (p.number ? lastYear[p.line] ?? 0 : p.added ? Number(p.added.slice(0, 4)) : 0);
  }
}

/** Combines the site's list with the collections added on this device. */
export function prepareCatalog() {
  const items = [...listed, ...customCollections().flatMap((c) => c.items)];
  const boxOf = (p) => `${p.franchise} ${p.number}`;
  const photosByNumber = new Map();
  for (const p of items) if (p.images.length && !photosByNumber.has(boxOf(p))) photosByNumber.set(boxOf(p), p);
  pops = items.map((p) => {
    // A version without its own photo borrows one from another version with the same box number.
    const borrowed = !p.images.length && p.number ? photosByNumber.get(boxOf(p)) : null;
    const { images: photos, crop } = borrowed ?? p;
    return { ...p, photos, crop, borrowedPhoto: Boolean(borrowed), text: searchText(p) };
  });
  estimateRelease(pops);
  byId = new Map(pops.map((p) => [p.id, p]));
}

/** `more` are Pops from someone else's added collections. Returns the date the list was last checked. */
export async function loadCatalog(more = []) {
  const { items, checked } = await fetchList(LISTS);
  listed = [...items, ...more];
  prepareCatalog();
  return checked;
}
