// Decides whether a fresh record is something the catalogue already lists.
import { slug } from './text.mjs';
import { nameKey } from './title.mjs';
import { CHASE } from './traits.mjs';

export const IGNORE = Symbol('too vague to use');

const NUMBERED_APART = { 'Pop Town': 'town', 'Pop Ride': 'ride', 'Live action': 'tv' }; // these have their own box numbers
const numbering = (p) => NUMBERED_APART[p.line] ?? 'pop';
const sameFinish = (a, b) => (a.finish ?? '') === (b.finish ?? '');
const isChase = (p) => p.finish === CHASE;

export const idFor = (p) => (p.number == null
  ? slug(`${p.line} ${p.series ?? ''} ${p.name} ${p.finish ?? ''}`)
  : `${numbering(p)}-${p.number}-${slug(p.finish ?? 'standard')}`);

function matchByNumber(items, p) {
  const id = idFor(p);
  const siblings = items.filter((i) => i.number === p.number && numbering(i) === numbering(p));
  const exact = items.find((i) => i.id === id) ?? siblings.find((i) => idFor(i) === id);
  if (exact) return exact;
  if (!siblings.length) {
    // First time we see a box number: it may belong to something announced earlier by name,
    // or to a ride or live-action figure that this shop did not label as one.
    const key = nameKey(p.name);
    const sameName = items.filter((i) => sameFinish(i, p) && nameKey(i.name) === key);
    return sameName.find((i) => i.number === p.number) ?? sameName.find((i) => i.number == null && [p.line, 'Live action'].includes(i.line)) ?? null;
  }
  // A chase is always its own entry, and so is each version the wiki lists separately.
  if (isChase(p) || (p.from === 'wiki' && !p.onlyVersion)) return null;
  // Shops often leave the finish out of the title when a box number only has one version.
  const regular = siblings.filter((i) => !isChase(i));
  if (!regular.length) return null;
  if (regular.length === 1) return regular[0];
  // Several versions: a finish none of them has is one more version, anything else is a guess.
  const listed = regular.some((i) => i.finish?.toLowerCase().includes(p.finish?.toLowerCase()));
  return p.finish && !listed ? null : IGNORE;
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
export function findMatch(items, p) {
  const candidates = items.filter((i) => i.franchise === p.franchise);
  const match = (p.number == null ? matchByName : matchByNumber)(candidates, p);
  // Box numbers are never shared between franchises, so this one is a typo or a line we did not recognise.
  const taken = p.number != null && items.some((i) => i.number === p.number && i.franchise !== p.franchise && numbering(i) === numbering(p));
  return match ?? (taken && p.from !== 'wiki' ? IGNORE : null);
}
