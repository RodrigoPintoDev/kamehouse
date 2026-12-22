import { nameKey, tokens } from './parse.mjs';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idFor = (p) => (p.number == null
  ? slug(`${p.line} ${p.series ?? ''} ${p.name} ${p.finish ?? ''}`)
  : `${p.line === 'Pop Town' ? 'town' : 'pop'}-${p.number}-${slug(p.finish ?? 'standard')}`);
const sameNumber = (items, p) => items.filter((i) => i.number === p.number && (i.line === 'Pop Town') === (p.line === 'Pop Town'));

function findMatch(items, p) {
  if (p.number != null) {
    const id = idFor(p);
    const exact = items.find((i) => i.id === id || (i.number === p.number && idFor(i) === id));
    if (exact) return exact;
    const siblings = sameNumber(items, p);
    if (siblings.length) {
      // A chase is always its own entry, and so is each version the wiki lists separately.
      if (p.finish === 'Chase' || (p.wiki && !p.onlyVersion)) return null;
      // Shops often leave the finish out of the title when a box number only has one version.
      const regular = siblings.filter((i) => i.finish !== 'Chase');
      if (!regular.length) return null;
      return regular.length === 1 ? regular[0] : 'ignore';
    }
    // First time we see a box number: it may belong to something announced earlier by name.
    return items.find((i) => i.number == null && i.line === 'Pop' && nameKey(i) === nameKey(p)) ?? null;
  }
  if (p.itemNo) {
    const known = items.find((i) => i.itemNo === p.itemNo && (i.finish ?? '') === (p.finish ?? ''));
    if (known) return known;
  }
  const mine = tokens(p.name).join(' ');
  if (!mine) return 'ignore';
  const named = items.filter((i) => i.line === p.line && tokens(i.name).join(' ') === mine
    && (!i.series || !p.series || i.series === p.series) && (p.line === 'Pop' ? i.finish !== 'Chase' : (i.finish ?? '') === (p.finish ?? '')));
  if (named.length) return named.at(-1);
  // A shop listing without a box number is too vague to become a new entry. Funko's own page is not.
  return p.line === 'Moment' || (p.line === 'Pop' && !p.official) ? 'ignore' : null;
}

/**
 * Folds fresh records into the saved catalogue. Entries are never removed and
 * ids never change, because saved Have/Want marks point at them.
 */
export function merge(saved, incoming, today) {
  const items = saved.map((i) => ({ ...i, images: [...i.images] }));
  const firstRun = items.length === 0;
  const ids = new Set(items.map((i) => i.id));
  const listings = []; // [entry, is it a pre-order?] for everything on sale right now
  const ignored = [];

  for (const p of incoming) {
    let hit = findMatch(items, p);
    if (hit === 'ignore') { ignored.push(p); continue; }
    if (hit) {
      if (p.wiki) Object.assign(hit, { name: p.name, series: p.series });
      hit.number ??= p.number;
      hit.itemNo ??= p.itemNo;
      hit.series ??= p.series;
      hit.year ??= p.year ?? null;
      if (!hit.exclusive || hit.exclusive === 'Exclusive') hit.exclusive = p.exclusive ?? hit.exclusive;
      hit.url ??= p.url;
      // Same photo, new cache-busting query: keep the list stable between runs.
      for (const src of p.images) if (!hit.images.some((s) => s.split('?')[0] === src.split('?')[0]) && hit.images.length < 4) hit.images.push(src);
    } else {
      let id = idFor(p);
      while (ids.has(id)) id += '-2';
      ids.add(id);
      hit = {
        id, number: p.number, itemNo: p.itemNo, name: p.name, series: p.series, line: p.line, finish: p.finish,
        exclusive: p.exclusive, year: p.year ?? null, images: [...p.images], url: p.url, added: firstRun ? null : today,
      };
      items.push(hit);
    }
    if (p.preorder != null) listings.push([hit, p.preorder]);
  }
  // Still a pre-order only while nobody sells any version of that box number.
  const listed = new Map();
  for (const [i, pre] of listings) listed.set(i.number ?? i.id, (listed.get(i.number ?? i.id) ?? true) && pre);
  for (const i of items) {
    const state = listed.get(i.number ?? i.id);
    if (state != null) i.preorder = state;
  }
  items.sort((a, b) => (a.number ?? 1e6) - (b.number ?? 1e6) || a.id.localeCompare(b.id));
  return { items, ignored };
}
