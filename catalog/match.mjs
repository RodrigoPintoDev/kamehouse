// Decides whether a fresh record is something the catalogue already lists.
import { slug } from './text.mjs';
import { nameKey } from './title.mjs';
import { CHASE, isMainLine } from './traits.mjs';

export const IGNORE = Symbol('too vague to use');

// Main-line anime Pops share one run of box numbers. Every other line ("Pop Ride", "Pop Games") has its own.
const SHORT = { 'Pop Town': 'town', 'Pop Ride': 'ride', 'Live action': 'tv' };
const numbering = (p) => SHORT[p.line] ?? (p.line.startsWith('Pop ') ? slug(p.line.slice(4)) : 'pop');
const sameFinish = (a, b) => (a.finish ?? '') === (b.finish ?? '');
const isChase = (p) => p.finish === CHASE;

export const idFor = (p) => (p.number == null
  ? slug(`${p.line} ${p.series ?? ''} ${p.name} ${p.finish ?? ''}`)
  : `${numbering(p)}-${p.number}-${slug(p.finish ?? 'standard')}`);

/** "Miss Wednesday" and "Miss Wednesday (Nefertari Vivi)": every word of one is in the other. */
export function similarNames(a, b) {
  const [short, long] = [a, b].map((n) => nameKey(n).split(' ')).sort((x, y) => x.length - y.length);
  return short.every((word) => long.includes(word));
}

const tellingWords = (name) => nameKey(name).split(' ').filter((w) => w.length > 2 && w !== 'with');
const unrelated = (a, b) => !tellingWords(a).some((w) => tellingWords(b).includes(w));

function matchByNumber(items, p) {
  const id = idFor(p);
  const sameNumber = items.filter((i) => i.number === p.number && numbering(i) === numbering(p));
  // Now and then different figures share a box number, and then the name decides.
  const named = sameNumber.filter((i) => similarNames(i.name, p.name));
  const siblings = p.sharedNumber || (named.length && p.from !== 'wiki') ? named : sameNumber;
  if (p.sharedNumber && !siblings.length) return null;
  if (p.from !== 'wiki' && siblings.length && siblings.every((i) => unrelated(i.name, p.name))) {
    // The number belongs to someone else: a ride with its own numbers, or two neighbours a shop mixed up.
    return items.find((i) => i.number && Math.abs(i.number - p.number) <= 2 && sameFinish(i, p) && similarNames(i.name, p.name)) ?? IGNORE;
  }
  const exact = siblings.find((i) => i.id === id || idFor(i) === id);
  if (exact) return exact;
  if (!siblings.length) {
    // First time we see a box number: it may belong to something announced earlier by name,
    // or to a ride or live-action figure that this shop did not label as one.
    const alike = items.filter((i) => sameFinish(i, p) && similarNames(i.name, p.name));
    const sameName = alike.filter((i) => nameKey(i.name) === nameKey(p.name));
    return alike.find((i) => i.number === p.number) ?? sameName.find((i) => i.number == null && ([p.line, 'Live action'].includes(i.line) || (isMainLine(p.line) && isMainLine(i.line)))) ?? null;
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
    && (p.line === 'Pop' ? isChase(i) === isChase(p) : sameFinish(i, p)));
  const isNow = (i) => !i.year || i.year >= new Date().getFullYear();
  if (named.length) return p.premium && !isNow(named.at(-1)) ? null : named.at(-1);
  if (p.from === 'funko') {
    // Funko leaves out box numbers and shortens names. If just one recent Pop has all these words, it is that one.
    const words = key.split(' ');
    const recent = items.filter((i) => i.number && i.line === p.line && sameFinish(i, p) && (!i.year || i.year >= new Date().getFullYear() - 1)
      && words.every((word) => nameKey(i.name).split(' ').includes(word)));
    if (words.length > 1 && recent.length === 1) return recent[0];
  }
  if (isChase(p) && p.line === 'Pop') return IGNORE;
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
