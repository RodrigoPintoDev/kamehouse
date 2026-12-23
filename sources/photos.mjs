// Looks for photos that no other source has, by searching shops that sell older Pops:
// any photo for Pops without one, and one that shows the glow for Pops that glow.
import { similarNames } from '../catalog/match.mjs';
import { finishOf } from '../catalog/traits.mjs';
import { figureName } from '../catalog/title.mjs';
import { getJson, pause } from './http.mjs';

const SHOPS = ['www.sweetsandgeeks.com', 'www.mypops.ca', 'www.undiscoveredrealm.com'];
const AT_MOST = 30; // Pops looked up in one run

// Found by hand, where the search does not lead to them. The best one comes first. `shape` is as in catalog/photo-shape.mjs.
const FILES = 'https://cdn.shopify.com/s/files/1';
const FIGURE = { kind: 'figure', crop: null }, BOX = { kind: 'box', crop: null };
const KNOWN = {
  'pop-14-standard': [[`${FILES}/0293/1857/8251/products/goku.png?v=1614756384`]],
  'pop-14-glow': [[`${FILES}/0269/1307/9380/products/dragon-ball-z-super-saiyan-goku-glow-in-the-dark-exclusive-funko-pop-14undiscovered-realm-541220.jpg?v=1708047044`]],
  'pop-156-metallic': [[`${FILES}/0293/1857/8251/products/SuperSaiyanGodSuperSaiyanVegeta.jpg?v=1615361174`]],
  'pop-518-glow': [[`${FILES}/0293/1857/8251/products/Super_Saiyan_2_Gohan_Vinyl_Art_Toys_large_a219aee3-0102-41ad-a64f-4d3b0fe483db.jpg?v=1628667270`]],
  'pop-1430-flocked': [[`${FILES}/0678/0721/5889/files/1430.png?v=1765660290`]],
  'pop-1999-standard': [[`${FILES}/0293/1857/8251/files/Super_Saiyan_Goku_Art_Toys_2__medium_d2a61252-4b7e-4e39-99e0-f0efc89a9ba4.png?v=1761233839`]],
  'pop-2500-standard': [[`${FILES}/0250/0077/1659/files/loungingBeerus_001.jpg?v=1793918762`, BOX]],
  'pop-2513-standard': [[`${FILES}/0250/0077/1659/files/monster.webp?v=1796222273`, FIGURE]],
  'pop-2646-chase': [[`${FILES}/0035/0253/8870/files/TT---WebProduct-2048x2048-6594.jpg?v=1796781892`]],
};

/** Adds the photos found by hand, and what they show where the pixels do not tell. */
export function addKnownPhotos(items, shapes) {
  for (const item of items) for (const [src, shape] of KNOWN[item.id] ?? []) {
    if (!item.images.includes(src)) item.images.push(src);
    if (shape) shapes[src] = shape;
  }
}

const isSame = (product, pop) => new RegExp(`#${pop.number}\\b`).test(product.title) && /funko/i.test(product.title)
  && finishOf(product.title) === pop.finish && similarNames(figureName(product.title) ?? '', pop.name);

async function search(pop, extra = '') {
  const words = encodeURIComponent(`${pop.name} ${pop.number}${extra}`);
  const found = await Promise.all(SHOPS.map((shop) => getJson(`https://${shop}/search/suggest.json?q=${words}&resources[type]=product&resources[limit]=6`).catch(() => null)));
  await pause(1000); // shops turn away anyone who asks too fast
  return found.flatMap((f) => f?.resources.results.products ?? []).filter((p) => p.image && isSame(p, pop)).map((p) => p.image);
}

/** Adds the photos to the items it is given. A failed search is tried again on the next run. */
export async function findPhotos(items) {
  for (const pop of items.filter((p) => !p.images.length && p.number).slice(0, AT_MOST)) {
    pop.images = (await search(pop)).slice(0, 1);
  }
}

const AGAIN_AFTER_DAYS = 30;
/**
 * Finds more photos for Pops that glow. `searched` remembers when each was last looked for.
 * Returns [pop, photos] pairs, because someone still has to check that they show the glow.
 */
export async function findGlowPhotos(pops, searched, today) {
  const due = pops.filter((p) => p.number && !(Date.parse(today) - Date.parse(searched[p.id]) < AGAIN_AFTER_DAYS * 864e5)).slice(0, AT_MOST);
  const found = [];
  for (const pop of due) {
    searched[pop.id] = today;
    const photos = (await search(pop, ' glow')).filter((src) => !pop.images.includes(src));
    if (photos.length) found.push([pop, photos]);
  }
  return found;
}
