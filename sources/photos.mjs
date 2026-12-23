// Looks for photos that no other source has, by searching a shop that sells older Pops:
// any photo for Pops without one, and one that shows the glow for Pops that glow.
import { similarNames } from '../catalog/match.mjs';
import { finishOf } from '../catalog/traits.mjs';
import { figureName } from '../catalog/title.mjs';
import { getJson, pause } from './http.mjs';

const SHOP = 'https://www.sweetsandgeeks.com';
const AT_MOST = 60; // searches in one run

// Found by hand, where the shop's search does not lead to them.
const KNOWN = {
  'pop-156-metallic': 'https://cdn.shopify.com/s/files/1/0293/1857/8251/products/SuperSaiyanGodSuperSaiyanVegeta.jpg?v=1615361174',
  'pop-1999-standard': 'https://cdn.shopify.com/s/files/1/0293/1857/8251/files/Super_Saiyan_Goku_Art_Toys_2__medium_d2a61252-4b7e-4e39-99e0-f0efc89a9ba4.png?v=1761233839',
};

const isSame = (product, pop) => new RegExp(`#${pop.number}\\b`).test(product.title) && /funko/i.test(product.title)
  && finishOf(product.title) === pop.finish && similarNames(figureName(product.title) ?? '', pop.name);

async function search(pop, extra = '') {
  const words = encodeURIComponent(`${pop.name} ${pop.number}${extra}`);
  const found = await getJson(`${SHOP}/search/suggest.json?q=${words}&resources[type]=product&resources[limit]=6`).catch(() => null);
  await pause(300);
  return found?.resources.results.products.filter((p) => p.image && isSame(p, pop)).map((p) => p.image) ?? [];
}

/** Adds the photos to the items it is given. A failed search is tried again on the next run. */
export async function findPhotos(items) {
  for (const pop of items.filter((p) => !p.images.length && p.number).slice(0, AT_MOST)) {
    if (KNOWN[pop.id]) { pop.images = [KNOWN[pop.id]]; continue; }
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
