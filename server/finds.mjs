// Looks through the latest second-hand ads of whole collections for very cheap Pops, and for packs with a wanted one.
import { nameKey } from '../catalog/title.mjs';
import { classifiedsFor, finishFits, holdsUp, isLoose, isSamePop, isSound, latestOnVinted, NOT_A_POP, onOlx, titleWithNumber, vintedAbout, wordsOf } from './market.mjs';

const CHEAP = 0.5; // of what shops ask
const LEAST = 2.5; // below this the price is only there to get attention
const NORMAL = 12; // a new Pop, for those no shop sells any more
const PAGES = 10, PAUSE_MS = 500, LATE_MS = 6000;
const PACK_TITLE = /\blotes?\b|\bpacks?\b|\bfunkos\b|\bpops\b|cole[cç]|conjunto|\blot\b|bundle|\+|&/i;
const EACH = /\bcada\b|\beach\b|unit[aá]ri|\bunidade\b|\bunidad\b|\buno\b|l['’ ]unit|\bla pi[eè]ce\b|a partir|\b(?:desde|from|ab) \d|cadauno|separad|suelt[oa]s|\/\s?un/i;
const SOLD = /\b(?:vendid[oa]|sold|vendue?|reservad[oa]|venduto)\b/i;
const PRICE = String.raw`(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:€|eur)`;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The Pops one line names with both character and box number. A name belongs to the nearest number. */
function numberedIn(line, pops) {
  const numbers = [...line.matchAll(/(?<![\d.,€])\d{1,4}(?!\d|[.,]\d|\s?(?:€|eur|cm|%|"))/gi)];
  const priceFirst = line.match(new RegExp(`^\\W*${PRICE}`, 'i'))?.[1];
  return numbers.flatMap((match, i) => {
    const last = numbers[i - 1], end = match.index + match[0].length;
    const before = line.slice(last ? last.index + last[0].length : 0, match.index), after = line.slice(end, numbers[i + 1]?.index);
    if (SOLD.test(after) || (!i && SOLD.test(before))) return [];
    const named = (p, text) => { const said = new Set(nameKey(text).split(' ')), general = wordsOf(p.franchise); return wordsOf(p.name).some((w) => !general.includes(w) && said.has(w)); };
    const same = pops.filter((p) => p.number === Number(match[0]));
    const near = same.filter((p) => named(p, before)), beside = near.length ? before : after;
    const pop = (near.length ? near : same.filter((p) => named(p, after))).find((p) => finishFits(numbers.length > 1 ? beside : line, p));
    const price = numbers.length === 1 && priceFirst ? priceFirst : after.match(new RegExp(`^[^\\d€]{0,60}${PRICE}`, 'i'))?.[1];
    return pop ? [{ pop, price: price ? Number(price.replace(',', '.')) : null }] : [];
  });
}

/** Pops named in full without a number, when only one Pop has that name. */
function namedIn(line, pops) {
  if (SOLD.test(line)) return [];
  return line.split(/[,;+•*]| - | e | y | et | and /).flatMap((part) => {
    const key = nameKey(part), same = key && key !== nameKey(pops[0]?.franchise ?? '') ? pops.filter((p) => nameKey(p.name) === key) : [];
    return same.length === 1 ? [{ pop: same[0], price: null }] : [];
  });
}

/** Everything an ad names, as [{ pop, price }]. `price` is set when each has its own. */
export function popsIn(text, pops, isPack = true) {
  const found = new Map();
  const lines = text.split('\n'), numbered = lines.flatMap((line) => numberedIn(line, pops));
  for (const f of numbered.length ? numbered : isPack ? lines.flatMap((line) => namedIn(line, pops)) : []) {
    if (!found.get(f.pop.id)?.price) found.set(f.pop.id, f);
  }
  return [...found.values()];
}

/** What a Pop costs in shops: the lowest price, or else the price in the catalog. */
export const usualPrices = (pops, inShops) => Object.fromEntries(pops.flatMap((p) => {
  const usual = Math.min(...(inShops[p.id] ?? []).filter((o) => !o.preorder).map((o) => o.total), p.price ?? Infinity);
  return Number.isFinite(usual) ? [[p.id, usual]] : [];
}));

const isCheap = (price, usual = NORMAL) => price >= LEAST && price <= usual * CHEAP;

/**
 * What an ad is good for: [{ pops, total, wanted }]. `have` and `want` are sets of ids, `usual` maps ids to shop prices.
 * A pack with a wanted Pop only has to cost less than its missing Pops in shops. Anything else has to be very cheap.
 */
export function judge(ad, pops, { have, want, usual }) {
  const text = `${ad.title}\n${ad.about ?? ''}`;
  if (NOT_A_POP.test(ad.title) || !isSound(ad.title)) return [];
  const inside = popsIn(text, pops, PACK_TITLE.test(ad.title)), priced = inside.filter((i) => i.price);
  if (priced.length) return priced.filter(({ pop, price }) => !have.has(pop.id) && isCheap(price, usual[pop.id])).map(({ pop, price }) => ({ pops: [pop], total: price }));
  if (inside.length > 1) {
    if (EACH.test(text) || (text.match(new RegExp(PRICE, 'gi')) ?? []).length > 1) return [];
    const missing = inside.map((i) => i.pop).filter((p) => !have.has(p.id));
    const worth = missing.reduce((sum, p) => sum + (usual[p.id] ?? NORMAL), 0), wanted = missing.filter((p) => want.has(p.id));
    if (!isSound(text)) return [];
    if (ad.total < LEAST * inside.length || !(wanted.length ? ad.total < worth : ad.total <= worth * CHEAP)) return [];
    return [{ pops: inside.map((i) => i.pop), total: ad.total, wanted }];
  }
  const same = pops.filter((p) => isSamePop(titleWithNumber(ad, p), p)).sort((a, b) => (usual[a.id] ?? 0) - (usual[b.id] ?? 0))[0];
  return same && !have.has(same.id) && isCheap(ad.total, usual[same.id]) && !EACH.test(text) ? [{ pops: [same], total: ad.total }] : [];
}

const euros = (n) => `€${n.toFixed(2)}`;
const label = (p) => `${p.name}${p.finish ? `, ${p.finish}` : ''}${p.number ? ` #${p.number}` : ''}`;

/** A find as a notice. The price is part of the id, so a lower one is news again. */
export function findNews({ site, url, title, about = '', loose = isLoose(`${title} ${about}`) }, { pops, total, wanted = [] }, usual, today, boxed) {
  const sorted = [...wanted, ...pops.filter((p) => !wanted.includes(p))], [first] = sorted, pack = pops.length > 1;
  const inShops = pops.every((p) => usual[p.id]) ? `, ${euros(pops.reduce((sum, p) => sum + usual[p.id], 0))} in shops` : '';
  return { id: `deal:find:${url}:${first.id}:${total}`, at: today, image: first.images?.[0] ?? null, link: url,
    title: `${pack ? 'Pack with ' : ''}${label(first)} for ${euros(total)}`,
    text: `${site}${inShops}. ${loose ? `No box${boxed ? `, with box from ${euros(boxed.total)} on ${boxed.site}` : ''}. ` : ''}Shipping not included.${pack ? ` ${wanted.length ? `${wanted.length} of ${pops.length} wanted` : `${pops.length} Pops`}: ${sorted.map(label).join(', ')}` : ''}` };
}

/** Boxes do not matter, so ads for figures without one are searched too. */
const vintedSearches = (words) => ['funko pop', 'lote funko', 'pack funko', 'funko loose', 'funko sin caja'].map((start) => () => latestOnVinted(`${start} ${words}`));

/** One site gets one question at a time. */
async function inTurn(reads, end) {
  const ads = [];
  for (const read of reads) {
    if (Date.now() > end) break;
    try { ads.push(...await read()); } catch (err) { console.warn('finds:', err.message); }
    await pause(PAUSE_MS);
  }
  return ads;
}
const adsOf = async (franchise, end) => {
  const words = franchise.toLowerCase();
  return (await Promise.all([inTurn(vintedSearches(words), end), inTurn([() => onOlx(`funko ${words}`)], end), inTurn([() => classifiedsFor(words)], end)])).flat();
};

/** The cheapest other ad for the same Pop that has a box. Its page can still say that there is none. */
async function withBox(pop, ads, not) {
  const others = ads.filter((a) => a.url !== not.url && a.total >= LEAST && !a.loose && !isLoose(`${a.title} ${a.about ?? ''}`) && !EACH.test(a.title) && isSamePop(titleWithNumber(a, pop), pop));
  for (const ad of others.sort((a, b) => a.total - b.total).slice(0, 2)) if (await holdsUp(ad, pop) && !ad.loose) return ad;
  return null;
}

/** Reads the latest ads until time is up. `seen` are the pages opened and the finds told before. Returns { news, seen }. */
export async function findCheap(pops, marks, seen, today, budgetMs, read = adsOf) {
  const end = Date.now() + budgetMs, known = new Set(seen), news = new Map();
  const byFranchise = Map.groupBy(pops.filter((p) => p.number && !p.preorder), (p) => p.franchise);
  let pages = 0;
  // The franchises take turns going first, in case time runs out.
  const names = [...byFranchise.keys()], first = new Date(`${today}T00:00Z`).getUTCDate() % Math.max(1, names.length);
  for (const franchise of [...names.slice(first), ...names.slice(0, first)]) {
    if (Date.now() > end) break;
    const own = byFranchise.get(franchise);
    const ads = [...new Map((await read(franchise, end)).map((a) => [a.url, a])).values()];
    for (const ad of ads) {
      if (Date.now() > end + LATE_MS) break;
      const key = `${ad.url} ${ad.total}`;
      if (known.has(key)) continue;
      let full = ad;
      const promising = ad.about == null && PACK_TITLE.test(ad.title) && !NOT_A_POP.test(ad.title) && ad.total >= 2 * LEAST;
      if (promising) {
        if (pages >= PAGES || Date.now() > end) continue; // next time
        pages += 1;
        const about = await vintedAbout(ad.url).catch(() => undefined);
        await pause(PAUSE_MS);
        if (about === undefined) continue;
        known.add(key);
        if (about === null) continue; // sold
        full = { ...ad, about };
      }
      for (const find of judge(full, own, marks)) {
        const [only, ...others] = find.pops;
        // The page of the ad can still say that it is something else, or that there is no box.
        if (known.has(findNews(full, find, marks.usual, today).id) || (!others.length && !await holdsUp(full, only))) continue;
        const boxed = !others.length && full.loose ? await withBox(only, ads, full) : null;
        if (boxed && boxed.total <= find.total) continue; // that one is told by itself when it is cheap
        const notice = findNews(full, find, marks.usual, today, boxed);
        known.add(notice.id);
        news.set(notice.id, notice);
      }
    }
  }
  return { news: [...news.values()], seen: [...known].slice(-1500) };
}
