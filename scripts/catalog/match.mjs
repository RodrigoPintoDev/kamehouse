// Decides whether a fresh record is something the catalogue already lists.
import { slug } from './text.mjs';
import { nameKey } from './title.mjs';
import { CHASE } from './traits.mjs';

export const IGNORE = Symbol('too vague to use');

const isTown = (p) => p.line === 'Pop Town'; // numbered separately from other Pops
const sameFinish = (a, b) => (a.finish ?? '') === (b.finish ?? '');
const isChase = (p) => p.finish === CHASE;

export const idFor = (p) => (p.number == null
  ? slug(`${p.line} ${p.series ?? ''} ${p.name} ${p.finish ?? ''}`)
  : `${isTown(p) ? 'town' : 'pop'}-${p.number}-${slug(p.finish ?? 'standard')}`);

function matchByNumber(items, p) {
  const id = idFor(p);
  const siblings = items.filter((i) => i.number === p.number && isTown(i) === isTown(p));
  const exact = items.find((i) => i.id === id) ?? siblings.find((i) => idFor(i) === id);
  if (exact) return exact;
  if (!siblings.length) {
    // First time we see a box number: it may belong to something announced earlier by name.
    return items.find((i) => i.number == null && i.line === p.line && sameFinish(i, p) && nameKey(i.name) === nameKey(p.name)) ?? null;
  }
  // A chase is always its own entry, and so is each version the wiki lists separately.
  if (isChase(p) || (p.from === 'wiki' && !p.onlyVersion)) return null;
  // Shops often leave the finish out of the title when a box number only has one version.
  const regular = siblings.filter((i) => !isChase(i));
  if (!regular.length) return null;
  return regular.length === 1 ? regular[0] : IGNORE;
}

function matchByName(items, p) {
  const known = p.itemNo && items.find((i) => i.itemNo === p.itemNo && sameFinish(i, p));
  if (known) return known;
  const key = nameKey(p.name);
  if (!key) return IGNORE;
  const named = items.filter((i) => i.line === p.line && nameKey(i.name) === key
    && (!i.series || !p.series || i.series === p.series)
    && (p.line === 'Pop' ? !isChase(i) : sameFinish(i, p)));
  if (named.length) return named.at(-1);
  // Without a box number a shop listing is too vague to become a new Pop. Funko's own page is not.
  return p.line === 'Moment' || (p.line === 'Pop' && p.from !== 'funko') ? IGNORE : null;
}

/** Returns the matching entry, null when the record is new, or IGNORE. */
export const findMatch = (items, p) => (p.number == null ? matchByName : matchByNumber)(items, p);
