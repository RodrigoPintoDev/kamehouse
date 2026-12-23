// What is written down about the Pops you have: how many and in what state.
import { currentId } from './renamed.js';
import { KEYS, load, save } from '../lib/storage.js';

export const CONDITIONS = { good: 'Good', damaged: 'Damaged', open: 'No box' };
const MAX_COUNT = 99;

const clean = ({ count, condition }) => ({
  condition: Object.hasOwn(CONDITIONS, condition) ? condition : null,
  count: Number.isInteger(Number(count)) && count > 1 && count <= MAX_COUNT ? Number(count) : 1,
});
const isBlank = (o) => !o.condition && o.count === 1;

const all = () => Object.fromEntries(Object.entries(load(KEYS.owned, {})).map(([id, o]) => [currentId(id), o]));
export const ownedDetails = all;
export const detailsOf = (id) => clean(all()[id] ?? {});

export function saveDetails(id, details) {
  const saved = all(), next = clean(details);
  if (isBlank(next)) delete saved[id]; else saved[id] = next;
  return save(KEYS.owned, saved);
}

/** Adds details from a backup file. What is already here stays. */
export function addDetails(byId) {
  const added = Object.entries(byId && typeof byId === 'object' ? byId : {}).filter(([id, o]) => /^[a-z0-9-]{1,120}$/.test(id) && o).map(([id, o]) => [id, clean(o)]);
  if (added.length) save(KEYS.owned, { ...Object.fromEntries(added), ...all() });
}

export const money = (n) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
